import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import test from 'node:test';
import { addProgressEntry, createGoal, finishSession, getGoalProgress, initialData, startSession } from '../domain/model';
import { createEncryptedStorage, type StorageSecrets } from './encryptedStorage';
import { createNativeCipher } from './nativeCipher';
import { createRepository, STORAGE_KEY, type KeyValueStorage } from './repository';

type CryptoModule = typeof import('expo-crypto');
const CONTEXT = 'com.pixbie.elsewhere.storage.v1:AES-256-GCM';
const NOW = 1_800_000_000_000;

// Uses real Node AES-GCM, but models Android's exact ByteArray-only constructor
// instead of the more permissive public TypeScript signature. It is not a phone.
function androidCrypto() {
  const counts = { generated: 0, byteConstructors: 0 };
  class Key {
    constructor(readonly hex: string) {}
    static async generate(bits: number) {
      assert.equal(bits, 256);
      counts.generated += 1;
      return new Key(randomBytes(32).toString('hex'));
    }
    static async import(hex: string, encoding: string) {
      assert.equal(encoding, 'hex');
      assert.match(hex, /^[0-9a-f]{64}$/);
      return new Key(hex);
    }
    async encoded(encoding: string) { assert.equal(encoding, 'hex'); return this.hex; }
  }
  class Sealed {
    constructor(readonly bytes: Uint8Array) {}
    static fromCombined(input: unknown, config: { ivLength: number; tagLength: number }) {
      assert.ok(input instanceof Uint8Array, 'Android fromCombined requires a Uint8Array, not a base64 string');
      assert.deepEqual(config, { ivLength: 12, tagLength: 16 });
      assert.ok(input.length >= 28, 'Sealed data is shorter than its nonce and authentication tag');
      counts.byteConstructors += 1;
      return new Sealed(new Uint8Array(input));
    }
    async combined(format: string) {
      assert.equal(format, 'base64');
      return Buffer.from(this.bytes).toString('base64');
    }
  }
  const crypto = {
    AESEncryptionKey: Key,
    AESSealedData: Sealed,
    async aesEncryptAsync(plaintext: Uint8Array, key: Key, options: { nonce: { length: number }; tagLength: number; additionalData: Uint8Array }) {
      assert.ok(plaintext instanceof Uint8Array);
      assert.ok(options.additionalData instanceof Uint8Array);
      assert.equal(options.nonce.length, 12);
      assert.equal(options.tagLength, 16);
      const nonce = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', Buffer.from(key.hex, 'hex'), nonce);
      cipher.setAAD(options.additionalData);
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      // Native Expo combines IV || ciphertext || tag, in this order.
      return new Sealed(Buffer.concat([nonce, ciphertext, cipher.getAuthTag()]));
    },
    async aesDecryptAsync(sealed: Sealed, key: Key, options: { output: string; additionalData: Uint8Array }) {
      assert.equal(options.output, 'bytes');
      const bytes = sealed.bytes;
      const cipher = createDecipheriv('aes-256-gcm', Buffer.from(key.hex, 'hex'), bytes.subarray(0, 12));
      cipher.setAAD(options.additionalData);
      cipher.setAuthTag(bytes.subarray(-16));
      return new Uint8Array(Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]));
    },
  };
  return { module: crypto as unknown as CryptoModule, counts };
}

function persistence() {
  let raw: string | null = null;
  let key: string | null = null;
  const storage: KeyValueStorage = {
    async getItem(name) { assert.equal(name, STORAGE_KEY); return raw; },
    async setItem(name, value) { assert.equal(name, STORAGE_KEY); raw = value; },
    async removeItem(name) { assert.equal(name, STORAGE_KEY); raw = null; },
  };
  const secrets: StorageSecrets = { async getKey() { return key; }, async setKey(value) { key = value; } };
  return { storage, secrets, getRaw: () => raw, setRaw: (value: string) => { raw = value; }, getKey: () => key };
}

function sampleData() {
  let data = createGoal(initialData(), { title: 'Read π හෙලෝ 📚', nextStep: 'Open a page', target: 20, unit: 'pages' }, NOW);
  const goalId = data.goals[0]!.id;
  data = startSession(data, { goalId, title: 'Read a page', firstStep: '', plannedMinutes: 1 }, NOW + 1_000);
  const sessionId = data.sessions[0]!.id;
  data = finishSession(data, sessionId, 'yes', NOW + 61_000);
  data = addProgressEntry(data, { goalId, sessionId, amount: 5 }, NOW + 62_000);
  return { ...data, onboardingComplete: true };
}

test('native cipher passes sealed bytes to Android and round trips Unicode without changing the envelope layout', async () => {
  const android = androidCrypto();
  const cipher = createNativeCipher(async () => android.module, CONTEXT);
  const key = await cipher.generateKey();
  const text = 'Saved π, හෙලෝ, தமிழ், 🌱 and \u0000';
  const ciphertext = await cipher.encrypt(text, key);
  assert.equal(Buffer.from(ciphertext, 'base64').length, Buffer.byteLength(text, 'utf8') + 12 + 16);
  assert.equal(await cipher.decrypt(ciphertext, key), text);
  assert.equal(android.counts.byteConstructors, 1);
});

test('first encrypted save and a fresh repository/cipher restore goals, progress and sessions across restart', async () => {
  const saved = persistence();
  const firstAndroid = androidCrypto();
  const first = createRepository(createEncryptedStorage(saved.storage, createNativeCipher(async () => firstAndroid.module, CONTEXT), saved.secrets));
  assert.equal((await first.load()).needsRecovery, false);
  const data = sampleData();
  await first.save(data);
  const raw = saved.getRaw()!;
  const envelope = JSON.parse(raw);
  assert.deepEqual(Object.keys(envelope).sort(), ['algorithm', 'app', 'ciphertext', 'storageVersion']);
  assert.equal(envelope.storageVersion, 1);
  assert.equal(envelope.algorithm, 'AES-256-GCM');
  assert.ok(!raw.includes(data.goals[0]!.title));
  const protectedKey = saved.getKey();
  const restartedAndroid = androidCrypto();
  const restarted = createRepository(createEncryptedStorage(saved.storage, createNativeCipher(async () => restartedAndroid.module, CONTEXT), saved.secrets));
  const loaded = await restarted.load();
  assert.deepEqual(loaded, { data, warnings: [], needsRecovery: false });
  assert.equal(getGoalProgress(loaded.data, data.goals[0]!.id).total, 5);
  assert.equal(loaded.data.sessions[0]!.status, 'completed');
  assert.equal(saved.getRaw(), raw);
  assert.equal(saved.getKey(), protectedKey);
  assert.equal(firstAndroid.counts.generated, 1);
  assert.equal(restartedAndroid.counts.generated, 0);
});

test('all canonical base64 padding lengths decode to native bytes and nonces remain fresh', async () => {
  const android = androidCrypto();
  const cipher = createNativeCipher(async () => android.module, 'Authenticated π 🌱');
  const key = await cipher.generateKey();
  const padding = new Set<number>();
  for (const text of ['', 'a', 'ab', 'abc', 'hello', 'தமிழ்', '\ud800', 'Saved π 🌱\n'.repeat(1_000)]) {
    const ciphertext = await cipher.encrypt(text, key);
    padding.add(ciphertext.endsWith('==') ? 2 : ciphertext.endsWith('=') ? 1 : 0);
    assert.equal(await cipher.decrypt(ciphertext, key), Buffer.from(text, 'utf8').toString('utf8'));
  }
  assert.deepEqual([...padding].sort(), [0, 1, 2]);
  assert.notEqual(await cipher.encrypt('same', key), await cipher.encrypt('same', key));
});

test('malformed and noncanonical base64 is rejected before the Android byte constructor', async () => {
  const android = androidCrypto();
  const cipher = createNativeCipher(async () => android.module, CONTEXT);
  const key = await cipher.generateKey();
  for (const malformed of ['', 'A', 'AAA', '%%%%', 'AA=A', 'A===', '====', 'AAAA====', 'AAAA\nAAA', 'AA-_', 'AB==', 'AAB=']) {
    await assert.rejects(cipher.decrypt(malformed, key), /base64/);
  }
  assert.equal(android.counts.byteConstructors, 0);
  await assert.rejects(cipher.decrypt('AA==', key), /shorter/);
});

test('tampered authenticated ciphertext blocks reload without replacing saved bytes', async () => {
  const saved = persistence();
  const android = androidCrypto();
  const cipher = createNativeCipher(async () => android.module, CONTEXT);
  const repository = createRepository(createEncryptedStorage(saved.storage, cipher, saved.secrets));
  await repository.load();
  await repository.save(sampleData());
  const envelope = JSON.parse(saved.getRaw()!);
  const bytes = Buffer.from(envelope.ciphertext, 'base64');
  bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 1;
  envelope.ciphertext = bytes.toString('base64');
  const damaged = JSON.stringify(envelope);
  saved.setRaw(damaged);
  const restarted = createRepository(createEncryptedStorage(saved.storage, createNativeCipher(async () => android.module, CONTEXT), saved.secrets));
  assert.equal((await restarted.load()).needsRecovery, true);
  assert.equal(saved.getRaw(), damaged);
  await assert.rejects(restarted.save(sampleData()), /recovery/);
  assert.equal(saved.getRaw(), damaged);
});

test('a different authentication context cannot open the same ciphertext', async () => {
  const android = androidCrypto();
  const cipher = createNativeCipher(async () => android.module, CONTEXT);
  const key = await cipher.generateKey();
  const ciphertext = await cipher.encrypt('Private Unicode 🌱', key);
  const differentContext = createNativeCipher(async () => android.module, `${CONTEXT}:other`);
  await assert.rejects(differentContext.decrypt(ciphertext, key));
});
