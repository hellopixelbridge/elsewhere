import { initialData, validateAndRestoreData } from '../domain/model';
import type { AppData } from '../domain/types';

export const STORAGE_KEY = 'elsewhere.app.v1';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface LoadResult {
  data: AppData;
  warnings: string[];
  needsRecovery: boolean;
}

export interface AppRepository {
  load(): Promise<LoadResult>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

/**
 * Storage operations run in order. Reading never repairs or replaces saved bytes.
 * Damaged data locks saving until the user clears it or a clean retry succeeds.
 */
export function createRepository(storage: KeyValueStorage): AppRepository {
  let operationTail: Promise<void> = Promise.resolve();
  let hasLoaded = false;
  let recoveryRequired = false;

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = operationTail.then(operation);
    // A failed operation must not poison subsequent retries or explicit resets.
    operationTail = result.then(() => undefined, () => undefined);
    return result;
  }

  function recovery(warnings: string[]): LoadResult {
    hasLoaded = true;
    recoveryRequired = true;
    return { data: initialData(), warnings, needsRecovery: true };
  }

  return {
    load() {
      return enqueue(async () => {
        let raw: string | null;
        try {
          raw = await storage.getItem(STORAGE_KEY);
        } catch {
          return recovery(['Your saved data could not be read. Retry to open it safely. Your original data has not been changed.']);
        }
        if (raw === null) {
          hasLoaded = true;
          recoveryRequired = false;
          return { data: initialData(), warnings: [], needsRecovery: false };
        }
        let parsed: unknown;
        try {
          if (typeof raw !== 'string') throw new Error('Invalid storage response.');
          parsed = JSON.parse(raw);
        } catch {
          return recovery(['Your saved data could not be opened. Your original data has been kept. Retry or choose to start fresh.']);
        }
        try {
          const restored = validateAndRestoreData(parsed);
          if (restored.warnings.length > 0) {
            return recovery([...restored.warnings, 'Your original data has been kept. Retry or choose to start fresh.']);
          }
          hasLoaded = true;
          recoveryRequired = false;
          return { data: restored.data, warnings: [], needsRecovery: false };
        } catch (error) {
          return recovery([error instanceof Error ? error.message : 'Your saved data could not be restored. Your original data has been kept.']);
        }
      });
    },

    save(data) {
      // Capture a validated snapshot now so a later UI change cannot alter a
      // previously queued write. Normalize to plain fields before stringifying.
      let serialized: string;
      try {
        const validated = validateAndRestoreData(data);
        if (validated.warnings.length > 0) throw new Error(validated.warnings.join(' '));
        serialized = JSON.stringify(validated.data);
      } catch {
        return Promise.reject(new Error('The current app data is invalid and was not saved.'));
      }
      return enqueue(async () => {
        if (!hasLoaded) throw new Error('Load your saved data before saving changes.');
        if (recoveryRequired) throw new Error('Your saved data needs recovery. Retry loading it or explicitly start fresh before saving.');
        await storage.setItem(STORAGE_KEY, serialized);
      });
    },

    clear() {
      return enqueue(async () => {
        await storage.removeItem(STORAGE_KEY);
        // Only a successful explicit reset unlocks saving. A failed reset keeps
        // the prior recovery state and saved data available for another retry.
        hasLoaded = true;
        recoveryRequired = false;
      });
    },
  };
}
