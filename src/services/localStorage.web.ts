import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KeyValueStorage } from './repository';

// The browser companion keeps its existing browser-local preview data. Native
// release storage uses OS-protected keys; this preview makes no encryption claim.
export const localStorageProtection: 'encrypted' | 'preview-unencrypted' = 'preview-unencrypted';
export const localStorage: KeyValueStorage = AsyncStorage;
