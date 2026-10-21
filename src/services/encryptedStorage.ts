import { validateAndRestoreData } from '../domain/model';
import { STORAGE_KEY } from './repository';
import type { KeyValueStorage } from './repository';

export interface CipherProvider {
  /** A fresh 256-bit key encoded as exactly 64 hexadecimal characters. */
  generateKey(): Promise<string>;
  /** Authenticated encryption with a fresh random nonce for every invocation. */
  encrypt(plaintext: string, key: string): Promise<string>;
  decrypt(ciphertext: string, key: string): Promise<string>;
}

export interface StorageSecrets {
  getKey(): Promise<string | null>;
  setKey(key: string): Promise<void>;
}

export interface EncryptedStorage extends KeyValueStorage {
  /** Only for a validated, user-confirmed replacement of the whole dataset. */
  replaceItem(key: string, value: string): Promise<void>;
}

export const MAX_LOCAL_PLAINTEXT_BYTES = 16 * 1024 * 1024;
export const MAX_LOCAL_ENVELOPE_BYTES = 32 * 1024 * 1024;

interface EncryptedEnvelope {
  app: 'elsewhere';
  storageVersion: 1;
  algorithm: 'AES-256-GCM';
  ciphertext: string;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireStorageKey(key: string): void {
  if (key !== STORAGE_KEY) throw new Error('This storage adapter only accepts Elsewhere app data.');
}

function boundedText(value: unknown, maximum: number, label: string): asserts value is string {
  if (typeof value !== 'string' || value.length > maximum) throw new Error(`${label} is too large or invalid.`);
  let bytes = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length && value.charCodeAt(index + 1) >= 0xdc00 && value.charCodeAt(index + 1) <= 0xdfff) {
      bytes += 4;
      index += 1;
    } else bytes += 3;
    if (bytes > maximum) throw new Error(`${label} is too large or invalid.`);
  }
}

function parseRaw(raw: string): unknown {
  boundedText(raw, MAX_LOCAL_ENVELOPE_BYTES, 'Saved data');
  try { return JSON.parse(raw); } catch { throw new Error('Saved data has an unreadable format.'); }
}

function validatePlaintext(raw: unknown): asserts raw is string {
  boundedText(raw, MAX_LOCAL_PLAINTEXT_BYTES, 'App data');
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('App data has an unreadable format.'); }
  try {
    const validated = validateAndRestoreData(value);
    if (validated.warnings.length > 0) throw new Error('Incomplete records');
  } catch {
    throw new Error('App data must be fully valid before it can be encrypted.');
  }
}

function envelopeCandidate(value: unknown): boolean {
  return record(value) && ['app', 'storageVersion', 'algorithm', 'ciphertext'].some(field => Object.prototype.hasOwnProperty.call(value, field));
}

function parseEnvelope(value: unknown): EncryptedEnvelope {
  if (!record(value) || value.app !== 'elsewhere' || value.storageVersion !== 1 || value.algorithm !== 'AES-256-GCM' || typeof value.ciphertext !== 'string' || !value.ciphertext.length || Object.keys(value).length !== 4) {
    throw new Error('Saved encryption data has an unsupported or damaged format.');
  }
  boundedText(value.ciphertext, MAX_LOCAL_ENVELOPE_BYTES, 'Encrypted data');
  return { app: 'elsewhere', storageVersion: 1, algorithm: 'AES-256-GCM', ciphertext: value.ciphertext };
}

function validKey(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value);
}

/**
 * One logical app record, authenticated at rest. This wrapper never falls back
 * to plaintext or clears unreadable bytes. Its own queue also serializes key
 * creation/migration when called outside the repository's operation queue.
 */
export function createEncryptedStorage(rawStorage: KeyValueStorage, cipher: CipherProvider, secrets: StorageSecrets): EncryptedStorage {
  let operationTail: Promise<void> = Promise.resolve();

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = operationTail.then(operation);
    operationTail = result.then(() => undefined, () => undefined);
    return result;
  }

  async function readKey(): Promise<string | null> {
    let key: unknown;
    try { key = await secrets.getKey(); } catch { throw new Error('The device encryption key could not be read.'); }
    if (key !== null && !validKey(key)) throw new Error('The device encryption key is invalid.');
    return key === null ? null : key.toLowerCase();
  }

  async function createKey(): Promise<string> {
    let generated: unknown;
    try { generated = await cipher.generateKey(); } catch { throw new Error('A device encryption key could not be created.'); }
    if (!validKey(generated)) throw new Error('A valid device encryption key could not be created.');
    const key = generated.toLowerCase();
    try { await secrets.setKey(key); } catch { throw new Error('The device encryption key could not be saved.'); }
    const persisted = await readKey();
    if (persisted !== key) throw new Error('The saved device encryption key could not be verified.');
    return key;
  }

  async function decrypt(envelope: EncryptedEnvelope, key: string): Promise<string> {
    let plaintext: unknown;
    try { plaintext = await cipher.decrypt(envelope.ciphertext, key); } catch { throw new Error('Saved data could not be authenticated or decrypted.'); }
    boundedText(plaintext, MAX_LOCAL_PLAINTEXT_BYTES, 'App data');
    return plaintext;
  }

  async function encryptedValue(plaintext: string, key: string): Promise<string> {
    let ciphertext: unknown;
    try { ciphertext = await cipher.encrypt(plaintext, key); } catch { throw new Error('App data could not be encrypted.'); }
    if (typeof ciphertext !== 'string' || !ciphertext.length) throw new Error('App data could not be encrypted.');
    boundedText(ciphertext, MAX_LOCAL_ENVELOPE_BYTES, 'Encrypted data');
    const envelope: EncryptedEnvelope = { app: 'elsewhere', storageVersion: 1, algorithm: 'AES-256-GCM', ciphertext };
    if (await decrypt(envelope, key) !== plaintext) throw new Error('Encrypted app data could not be verified.');
    const serialized = JSON.stringify(envelope);
    boundedText(serialized, MAX_LOCAL_ENVELOPE_BYTES, 'Saved encryption data');
    return serialized;
  }

  async function existingValue(key: string): Promise<string | null> {
    const value: unknown = await rawStorage.getItem(key);
    if (value !== null && typeof value !== 'string') throw new Error('Saved data has an invalid storage value.');
    return value;
  }

  async function keyForWrite(existing: string | null): Promise<string> {
    if (existing === null) {
      // No dataset remains after an explicit reset (or on a fresh install), so
      // replacing an invalid retained key cannot strand any saved ciphertext.
      // A keystore read failure still fails closed rather than guessing loss.
      let retained: unknown;
      try { retained = await secrets.getKey(); } catch { throw new Error('The device encryption key could not be read.'); }
      return validKey(retained) ? retained.toLowerCase() : await createKey();
    }
    const parsed = parseRaw(existing);
    if (envelopeCandidate(parsed)) {
      const envelope = parseEnvelope(parsed);
      const key = await readKey();
      if (key === null) throw new Error('The device encryption key is missing. Import a backup to replace this data.');
      validatePlaintext(await decrypt(envelope, key));
      return key;
    }
    validatePlaintext(existing);
    return await readKey() ?? await createKey();
  }

  return {
    getItem(key) {
      return enqueue(async () => {
        requireStorageKey(key);
        const existing = await existingValue(key);
        if (existing === null) return null;
        const parsed = parseRaw(existing);
        if (envelopeCandidate(parsed)) {
          const envelope = parseEnvelope(parsed);
          const secret = await readKey();
          if (secret === null) throw new Error('The device encryption key is missing. Import a backup to replace this data.');
          const plaintext = await decrypt(envelope, secret);
          validatePlaintext(plaintext);
          return plaintext;
        }
        // Validate every legacy record before migration. Encrypt the exact
        // original bytes; a failed key/cipher/write operation never deletes it.
        validatePlaintext(existing);
        const secret = await readKey() ?? await createKey();
        const encrypted = await encryptedValue(existing, secret);
        await rawStorage.setItem(key, encrypted);
        return existing;
      });
    },

    setItem(key, value) {
      return enqueue(async () => {
        requireStorageKey(key);
        validatePlaintext(value);
        const existing = await existingValue(key);
        const secret = await keyForWrite(existing);
        await rawStorage.setItem(key, await encryptedValue(value, secret));
      });
    },

    replaceItem(key, value) {
      return enqueue(async () => {
        requireStorageKey(key);
        validatePlaintext(value);
        await existingValue(key);
        // A confirmed whole-dataset replacement may recover a missing/invalid
        // key, but a keystore read failure is not treated as a missing key.
        let existingKey: unknown;
        try { existingKey = await secrets.getKey(); } catch { throw new Error('The device encryption key could not be read.'); }
        const secret = validKey(existingKey) ? existingKey.toLowerCase() : await createKey();
        await rawStorage.setItem(key, await encryptedValue(value, secret));
      });
    },

    removeItem(key) {
      return enqueue(async () => {
        requireStorageKey(key);
        await rawStorage.removeItem(key);
        // Retain the protected key for the next dataset. Logical app reset is
        // not a promise of forensic erasure or deletion of OS/framework copies.
      });
    },
  };
}
