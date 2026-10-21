import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import test from 'node:test';
import { createGoal, initialData } from '../domain/model';
import { createEncryptedStorage, MAX_LOCAL_PLAINTEXT_BYTES } from './encryptedStorage';
import type { CipherProvider, StorageSecrets } from './encryptedStorage';
import { createRepository, STORAGE_KEY } from './repository';
import type { KeyValueStorage } from './repository';

function appData(title = 'Read π, හෙලෝ 🌱') {
  return createGoal(initialData(), { title, nextStep: 'Open my book', target: 20, unit: 'pages' }, 1_800_000_000_000);
}

class RawStorage implements KeyValueStorage {
  value: string | null = null;
  calls: string[] = [];
  failWrite = false;
  failRead = false;
  async getItem(key: string) {
    this.calls.push(`get:${key}`);
    if (this.failRead) throw new Error('Read failed');
    return this.value;
  }
  async setItem(key: string, value: string) {
    this.calls.push(`set:${key}`);
    if (this.failWrite) throw new Error('Write failed');
    this.value = value;
  }
  async removeItem(key: string) { this.calls.push(`remove:${key}`); this.value = null; }
}

class Secrets implements StorageSecrets {
  key: string | null = null;
  getCalls = 0;
  setCalls = 0;
  failRead = false;
  failWrite = false;
  failReadback = false;
  async getKey() {
    this.getCalls += 1;
    if (this.failRead) throw new Error('Secure storage unavailable');
    if (this.failReadback && this.setCalls) return 'cc'.repeat(32);
    return this.key;
  }
  async setKey(key: string) {
    this.setCalls += 1;
    if (this.failWrite) throw new Error('Secure storage write failed');
    this.key = key;
  }
}

// Exercise the wrapper with real authenticated encryption and random nonces.
// Production's platform codec uses the native Expo Crypto AES implementation.
class Cipher implements CipherProvider {
  generated = 0;
  encryptions = 0;
  failGenerate = false;
  failEncrypt = false;
  failDecrypt = false;
  wrongRoundtrip = false;
  async generateKey() {
    this.generated += 1;
    if (this.failGenerate) throw new Error('Random unavailable');
    return randomBytes(32).toString('hex');
  }
  async encrypt(plaintext: string, key: string) {
    this.encryptions += 1;
    if (this.failEncrypt) throw new Error('Encrypt failed');
    const nonce = randomBytes(12);
    const encryptor = createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), nonce);
    const encrypted = Buffer.concat([encryptor.update(plaintext, 'utf8'), encryptor.final()]);
    return Buffer.concat([nonce, encryptor.getAuthTag(), encrypted]).toString('base64');
  }
  async decrypt(ciphertext: string, key: string) {
    if (this.failDecrypt) throw new Error('Decrypt failed');
    if (this.wrongRoundtrip) return JSON.stringify(initialData());
    const sealed = Buffer.from(ciphertext, 'base64');
    const decryptor = createDecipheriv('aes-256-gcm', Buffer.from(key, 'hex'), sealed.subarray(0, 12));
    decryptor.setAuthTag(sealed.subarray(12, 28));
    return Buffer.concat([decryptor.update(sealed.subarray(28)), decryptor.final()]).toString('utf8');
  }
}

function setup() {
  const raw = new RawStorage();
  const cipher = new Cipher();
  const secrets = new Secrets();
  const storage = createEncryptedStorage(raw, cipher, secrets);
  return { raw, cipher, secrets, storage };
}

test('an empty read creates no key and first write stores only authenticated ciphertext', async () => {
  const { raw, cipher, secrets, storage } = setup();
  assert.equal(await storage.getItem(STORAGE_KEY), null);
  assert.equal(secrets.getCalls, 0);
  assert.equal(cipher.generated, 0);
  const plaintext = JSON.stringify(appData());
  await storage.setItem(STORAGE_KEY, plaintext);
  const encrypted = JSON.parse(raw.value!);
  assert.deepEqual(Object.keys(encrypted).sort(), ['algorithm', 'app', 'ciphertext', 'storageVersion']);
  assert.equal(encrypted.app, 'elsewhere');
  assert.equal(encrypted.algorithm, 'AES-256-GCM');
  assert.equal(encrypted.storageVersion, 1);
  assert.equal(raw.value!.includes('Open my book'), false);
  assert.equal(cipher.generated, 1);
  assert.equal(secrets.setCalls, 1);
  assert.equal(await storage.getItem(STORAGE_KEY), plaintext);
  const reopened = createEncryptedStorage(raw, new Cipher(), secrets);
  assert.equal(await reopened.getItem(STORAGE_KEY), plaintext);
});

test('writing identical data uses distinct ciphertext/nonces and retains the protected key', async () => {
  const { raw, cipher, secrets, storage } = setup();
  const plaintext = JSON.stringify(appData());
  await storage.setItem(STORAGE_KEY, plaintext);
  const first = raw.value;
  const key = secrets.key;
  await storage.setItem(STORAGE_KEY, plaintext);
  assert.notEqual(raw.value, first);
  assert.equal(secrets.key, key);
  assert.equal(cipher.generated, 1);
  assert.equal(await storage.getItem(STORAGE_KEY), plaintext);
});

test('valid legacy data migrates byte-for-byte after key persistence and roundtrip verification', async () => {
  const { raw, secrets, storage } = setup();
  const original = `\n${JSON.stringify(appData(), null, 2)}\n`;
  raw.value = original;
  assert.equal(await storage.getItem(STORAGE_KEY), original);
  assert.notEqual(raw.value, original);
  assert.equal(secrets.setCalls, 1);
  assert.equal(await storage.getItem(STORAGE_KEY), original);
  assert.equal(raw.calls.some(call => call.startsWith('remove:')), false);
});

test('legacy migration failures preserve original bytes and never remove data', async t => {
  const stages: Array<[string, (fixture: ReturnType<typeof setup>) => void]> = [
    ['key generation', fixture => { fixture.cipher.failGenerate = true; }],
    ['key persistence', fixture => { fixture.secrets.failWrite = true; }],
    ['key readback mismatch', fixture => { fixture.secrets.failReadback = true; }],
    ['encryption', fixture => { fixture.cipher.failEncrypt = true; }],
    ['authentication check', fixture => { fixture.cipher.failDecrypt = true; }],
    ['roundtrip mismatch', fixture => { fixture.cipher.wrongRoundtrip = true; }],
    ['ciphertext persistence', fixture => { fixture.raw.failWrite = true; }],
  ];
  for (const [stage, configure] of stages) {
    await t.test(stage, async () => {
      const fixture = setup();
      const original = JSON.stringify(appData(), null, 2);
      fixture.raw.value = original;
      configure(fixture);
      await assert.rejects(fixture.storage.getItem(STORAGE_KEY));
      assert.equal(fixture.raw.value, original);
      assert.equal(fixture.raw.calls.some(call => call.startsWith('remove:')), false);
    });
  }
});

test('damaged or partially recoverable legacy records cannot be migrated or overwritten normally', async () => {
  for (const original of ['{bad json', JSON.stringify({ ...appData(), sessions: [{ id: 'broken' }] }), JSON.stringify({ schemaVersion: 9 })]) {
    const { raw, cipher, secrets, storage } = setup();
    raw.value = original;
    await assert.rejects(storage.getItem(STORAGE_KEY));
    await assert.rejects(storage.setItem(STORAGE_KEY, JSON.stringify(initialData())));
    assert.equal(raw.value, original);
    assert.equal(cipher.generated, 0);
    assert.equal(secrets.getCalls, 0);
  }
});

test('tampering ciphertext fails authentication without plaintext fallback or overwrite', async () => {
  const { raw, cipher, storage } = setup();
  const plaintext = JSON.stringify(appData());
  await storage.setItem(STORAGE_KEY, plaintext);
  const envelope = JSON.parse(raw.value!);
  const sealed = Buffer.from(envelope.ciphertext, 'base64');
  sealed[sealed.length - 1] = sealed[sealed.length - 1]! ^ 1;
  envelope.ciphertext = sealed.toString('base64');
  raw.value = JSON.stringify(envelope);
  const damaged = raw.value;
  await assert.rejects(storage.getItem(STORAGE_KEY), /authenticated or decrypted/);
  await assert.rejects(storage.setItem(STORAGE_KEY, plaintext), /authenticated or decrypted/);
  assert.equal(raw.value, damaged);
  assert.equal(cipher.generated, 1);
});

test('unsupported envelope metadata is rejected before any key lookup', async () => {
  const variants = [
    { app: 'another-app', storageVersion: 1, algorithm: 'AES-256-GCM', ciphertext: 'abc' },
    { app: 'elsewhere', storageVersion: 2, algorithm: 'AES-256-GCM', ciphertext: 'abc' },
    { app: 'elsewhere', storageVersion: 1, algorithm: 'AES-CBC', ciphertext: 'abc' },
    { app: 'elsewhere', storageVersion: 1, algorithm: 'AES-256-GCM', ciphertext: '' },
    { app: 'elsewhere', storageVersion: 1, algorithm: 'AES-256-GCM', ciphertext: 'abc', extra: true },
    { app: 'elsewhere', storageVersion: 1, algorithm: 'AES-256-GCM' },
  ];
  for (const envelope of variants) {
    const { raw, secrets, storage } = setup();
    raw.value = JSON.stringify(envelope);
    await assert.rejects(storage.getItem(STORAGE_KEY), /unsupported or damaged/);
    assert.equal(secrets.getCalls, 0);
    assert.equal(raw.value, JSON.stringify(envelope));
  }
});

test('missing or invalid keys never regenerate over existing ciphertext during normal reads/writes', async () => {
  for (const missingKey of [null, 'not-a-key']) {
    const { raw, cipher, secrets, storage } = setup();
    const plaintext = JSON.stringify(appData());
    await storage.setItem(STORAGE_KEY, plaintext);
    const original = raw.value;
    secrets.key = missingKey;
    await assert.rejects(storage.getItem(STORAGE_KEY), /key is missing|key is invalid/);
    await assert.rejects(storage.setItem(STORAGE_KEY, plaintext), /key is missing|key is invalid/);
    assert.equal(raw.value, original);
    assert.equal(cipher.generated, 1);
  }
});

test('keystore read errors are not interpreted as key loss, including explicit restoration', async () => {
  const { raw, cipher, secrets, storage } = setup();
  const plaintext = JSON.stringify(appData());
  await storage.setItem(STORAGE_KEY, plaintext);
  const original = raw.value;
  secrets.failRead = true;
  await assert.rejects(storage.getItem(STORAGE_KEY), /key could not be read/);
  await assert.rejects(storage.setItem(STORAGE_KEY, plaintext), /key could not be read/);
  await assert.rejects(storage.replaceItem(STORAGE_KEY, plaintext), /key could not be read/);
  assert.equal(cipher.generated, 1);
  assert.equal(raw.value, original);
});

test('an explicit reset permits replacing an invalid retained key only after removing its ciphertext', async () => {
  const { raw, cipher, secrets, storage } = setup();
  await storage.setItem(STORAGE_KEY, JSON.stringify(appData('Old goal')));
  const original = raw.value;
  secrets.key = 'invalid-retained-key';
  const fresh = JSON.stringify(appData('A fresh start'));
  await assert.rejects(storage.getItem(STORAGE_KEY), /key is invalid/);
  await assert.rejects(storage.setItem(STORAGE_KEY, fresh), /key is invalid/);
  assert.equal(raw.value, original);
  assert.equal(cipher.generated, 1);

  await storage.removeItem(STORAGE_KEY);
  assert.equal(raw.value, null);
  assert.equal(secrets.key, 'invalid-retained-key');
  await storage.setItem(STORAGE_KEY, fresh);
  assert.equal(cipher.generated, 2);
  assert.match(secrets.key!, /^[a-f0-9]{64}$/);
  assert.equal(await storage.getItem(STORAGE_KEY), fresh);
});

test('an empty dataset never turns a keystore read failure into automatic key replacement', async () => {
  const { raw, cipher, secrets, storage } = setup();
  secrets.key = 'invalid-retained-key';
  secrets.failRead = true;
  await assert.rejects(storage.setItem(STORAGE_KEY, JSON.stringify(initialData())), /key could not be read/);
  assert.equal(raw.value, null);
  assert.equal(cipher.generated, 0);
  assert.equal(secrets.setCalls, 0);
});

test('explicit validated replacement recovers missing keys without deleting ciphertext first', async () => {
  const { raw, cipher, secrets, storage } = setup();
  await storage.setItem(STORAGE_KEY, JSON.stringify(appData('Old goal')));
  const original = raw.value;
  secrets.key = null;
  const repository = createRepository(storage);
  assert.equal((await repository.load()).needsRecovery, true);
  await assert.rejects(repository.save(initialData()), /needs recovery/);
  assert.equal(raw.value, original);
  const imported = appData('Restored goal');
  await repository.replace(imported);
  assert.equal(cipher.generated, 2);
  assert.deepEqual((await repository.load()).data, imported);
  assert.equal(raw.calls.some(call => call.startsWith('remove:')), false);
});

test('explicit replacement reuses a valid protected key when replacing damaged ciphertext', async () => {
  const { raw, cipher, secrets, storage } = setup();
  await storage.setItem(STORAGE_KEY, JSON.stringify(appData()));
  const key = secrets.key;
  raw.value = '{damaged envelope';
  const plaintext = JSON.stringify(appData('Restored safely'));
  await storage.replaceItem(STORAGE_KEY, plaintext);
  assert.equal(secrets.key, key);
  assert.equal(cipher.generated, 1);
  assert.equal(await storage.getItem(STORAGE_KEY), plaintext);
});

test('concurrent first writes create one key and logical reset follows queued writes', async () => {
  const { raw, cipher, secrets, storage } = setup();
  let releaseEncryption!: () => void;
  let markStarted!: () => void;
  const release = new Promise<void>(resolve => { releaseEncryption = resolve; });
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  const originalEncrypt = cipher.encrypt.bind(cipher);
  let encryptCalls = 0;
  cipher.encrypt = async (plaintext, key) => {
    encryptCalls += 1;
    if (encryptCalls === 1) { markStarted(); await release; }
    return originalEncrypt(plaintext, key);
  };
  const first = storage.setItem(STORAGE_KEY, JSON.stringify(appData('First')));
  const second = storage.setItem(STORAGE_KEY, JSON.stringify(appData('Second')));
  const reset = storage.removeItem(STORAGE_KEY);
  const afterReset = storage.getItem(STORAGE_KEY);
  await started;
  assert.equal(cipher.generated, 1);
  assert.equal(raw.value, null);
  releaseEncryption();
  await first;
  await second;
  await reset;
  assert.equal(await afterReset, null);
  assert.equal(secrets.setCalls, 1);
  assert.equal(cipher.generated, 1);
  const retainedKey = secrets.key;
  await storage.setItem(STORAGE_KEY, JSON.stringify(initialData()));
  assert.equal(secrets.key, retainedKey);
  assert.equal(cipher.generated, 1);
});

test('failed key persistence on first write leaves raw storage empty and retry can succeed', async () => {
  const { raw, secrets, storage } = setup();
  const plaintext = JSON.stringify(appData());
  secrets.failWrite = true;
  await assert.rejects(storage.setItem(STORAGE_KEY, plaintext), /key could not be saved/);
  assert.equal(raw.value, null);
  secrets.failWrite = false;
  await storage.setItem(STORAGE_KEY, plaintext);
  assert.equal(await storage.getItem(STORAGE_KEY), plaintext);
});

test('invalid, oversized Unicode, and unrelated-key inputs never change existing bytes', async () => {
  const { raw, cipher, secrets, storage } = setup();
  const original = JSON.stringify(appData());
  raw.value = original;
  await assert.rejects(storage.setItem(STORAGE_KEY, '{}'), /fully valid/);
  await assert.rejects(storage.replaceItem(STORAGE_KEY, '{}'), /fully valid/);
  const unicode = '🌱'.repeat(Math.floor(MAX_LOCAL_PLAINTEXT_BYTES / 4) + 1);
  await assert.rejects(storage.setItem(STORAGE_KEY, unicode), /too large/);
  await assert.rejects(storage.getItem('unrelated'));
  await assert.rejects(storage.setItem('unrelated', original));
  await assert.rejects(storage.replaceItem('unrelated', original));
  await assert.rejects(storage.removeItem('unrelated'));
  assert.equal(raw.value, original);
  assert.equal(raw.calls.length, 0);
  assert.equal(cipher.generated, 0);
  assert.equal(secrets.getCalls, 0);
});
