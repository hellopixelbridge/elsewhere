import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { createNativeCipher } from './nativeCipher';
import { createEncryptedStorage, type StorageSecrets } from './encryptedStorage';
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

const cipher = createNativeCipher(crypto, AUTHENTICATED_CONTEXT);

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
