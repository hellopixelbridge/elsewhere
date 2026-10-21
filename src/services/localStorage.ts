import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { backupByteLength } from '../domain/backup';
import { createEncryptedStorage, type CipherProvider, type StorageSecrets } from './encryptedStorage';
import type { KeyValueStorage } from './repository';

const SECURE_KEY_NAME = 'elsewhere.storage.key.v1';
const KEYCHAIN_SERVICE = 'com.pixbie.elsewhere.local-storage';
const AUTHENTICATED_CONTEXT = 'com.pixbie.elsewhere.storage.v1:AES-256-GCM';

type CryptoModule = typeof import('expo-crypto');
type SecretsModule = typeof import('expo-secure-store');
let cryptoModule: Promise<CryptoModule> | undefined;
let secretsModule: Promise<SecretsModule> | undefined;
let protectionReady: Promise<void> | undefined;

// Load native modules inside storage operations. If a standalone binary is
// missing a module, its read rejects into recovery instead of crashing at import.
function crypto(): Promise<CryptoModule> {
  return cryptoModule ??= import('expo-crypto');
}

function secureStore(): Promise<SecretsModule> {
  return secretsModule ??= import('expo-secure-store');
}

function ensureProtection(): Promise<void> {
  return protectionReady ??= Promise.all([crypto(), secureStore()]).then(async ([encryption, secrets]) => {
    if (typeof encryption.AESEncryptionKey?.generate !== 'function' || typeof encryption.AESSealedData?.fromCombined !== 'function' || typeof encryption.aesEncryptAsync !== 'function' || typeof encryption.aesDecryptAsync !== 'function' || !(await secrets.isAvailableAsync())) {
      throw new Error('Secure local storage is unavailable on this device. Your saved data has not been changed.');
    }
  });
}

// Hermes does not have to supply TextEncoder/TextDecoder. The encoder matches
// UTF-8 replacement semantics; the decoder rejects malformed authenticated text.
function encodeUtf8(text: string): Uint8Array {
  const bytes = new Uint8Array(backupByteLength(text));
  let offset = 0;
  for (let index = 0; index < text.length; index += 1) {
    let point = text.codePointAt(index)!;
    if (point > 0xffff) index += 1;
    else if (point >= 0xd800 && point <= 0xdfff) point = 0xfffd;
    if (point <= 0x7f) bytes[offset++] = point;
    else if (point <= 0x7ff) {
      bytes[offset++] = 0xc0 | (point >> 6);
      bytes[offset++] = 0x80 | (point & 0x3f);
    } else if (point <= 0xffff) {
      bytes[offset++] = 0xe0 | (point >> 12);
      bytes[offset++] = 0x80 | ((point >> 6) & 0x3f);
      bytes[offset++] = 0x80 | (point & 0x3f);
    } else {
      bytes[offset++] = 0xf0 | (point >> 18);
      bytes[offset++] = 0x80 | ((point >> 12) & 0x3f);
      bytes[offset++] = 0x80 | ((point >> 6) & 0x3f);
      bytes[offset++] = 0x80 | (point & 0x3f);
    }
  }
  return bytes;
}

function decodeUtf8(bytes: Uint8Array): string {
  const chunks: string[] = [];
  let chunk = '';
  const invalid = () => new Error('Encrypted data could not be decoded safely.');
  for (let index = 0; index < bytes.length;) {
    const first = bytes[index++]!;
    let point: number;
    if (first <= 0x7f) point = first;
    else {
      const count = first >= 0xc2 && first <= 0xdf ? 1 : first >= 0xe0 && first <= 0xef ? 2 : first >= 0xf0 && first <= 0xf4 ? 3 : 0;
      if (!count || index + count > bytes.length) throw invalid();
      const second = bytes[index]!;
      if ((first === 0xe0 && second < 0xa0) || (first === 0xed && second > 0x9f) || (first === 0xf0 && second < 0x90) || (first === 0xf4 && second > 0x8f)) throw invalid();
      point = first & (count === 1 ? 0x1f : count === 2 ? 0x0f : 0x07);
      for (let continuation = 0; continuation < count; continuation += 1) {
        const next = bytes[index++]!;
        if ((next & 0xc0) !== 0x80) throw invalid();
        point = (point << 6) | (next & 0x3f);
      }
    }
    chunk += String.fromCodePoint(point);
    if (chunk.length >= 4096) { chunks.push(chunk); chunk = ''; }
  }
  chunks.push(chunk);
  return chunks.join('');
}

const additionalData = encodeUtf8(AUTHENTICATED_CONTEXT);

const cipher: CipherProvider = {
  async generateKey() {
    const encryption = await crypto();
    const key = await encryption.AESEncryptionKey.generate(256);
    return key.encoded('hex');
  },
  async encrypt(plaintext, keyHex) {
    const encryption = await crypto();
    const key = await encryption.AESEncryptionKey.import(keyHex, 'hex');
    const sealed = await encryption.aesEncryptAsync(encodeUtf8(plaintext), key, {
      nonce: { length: 12 },
      tagLength: 16,
      additionalData,
    });
    return sealed.combined('base64');
  },
  async decrypt(ciphertext, keyHex) {
    const encryption = await crypto();
    const key = await encryption.AESEncryptionKey.import(keyHex, 'hex');
    const sealed = encryption.AESSealedData.fromCombined(ciphertext, { ivLength: 12, tagLength: 16 });
    const plaintext = await encryption.aesDecryptAsync(sealed, key, { output: 'bytes', additionalData });
    return decodeUtf8(plaintext);
  },
};

const secrets: StorageSecrets = {
  async getKey() {
    const store = await secureStore();
    return store.getItemAsync(SECURE_KEY_NAME, {
      keychainService: KEYCHAIN_SERVICE,
      keychainAccessible: store.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      requireAuthentication: false,
    });
  },
  async setKey(key) {
    const store = await secureStore();
    await store.setItemAsync(SECURE_KEY_NAME, key, {
      keychainService: KEYCHAIN_SERVICE,
      keychainAccessible: store.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      requireAuthentication: false,
    });
  },
};

const encryptedStorage = createEncryptedStorage(AsyncStorage, cipher, secrets);
const protectedStorage: KeyValueStorage & { replaceItem(key: string, value: string): Promise<void> } = {
  async getItem(key) { await ensureProtection(); return encryptedStorage.getItem(key); },
  async setItem(key, value) { await ensureProtection(); await encryptedStorage.setItem(key, value); },
  async replaceItem(key, value) { await ensureProtection(); await encryptedStorage.replaceItem(key, value); },
  // An explicit reset can remove unreadable bytes even when their key is lost.
  removeItem(key) { return encryptedStorage.removeItem(key); },
};

// Preserve Expo Go's existing test data until the user explicitly exports it.
// No failure in a standalone build can switch this choice to plaintext storage.
export const localStorageProtection: 'encrypted' | 'preview-unencrypted' = Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? 'preview-unencrypted' : 'encrypted';
export const localStorage: KeyValueStorage = localStorageProtection === 'encrypted' ? protectedStorage : AsyncStorage;
