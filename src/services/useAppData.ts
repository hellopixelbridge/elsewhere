import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialData } from '../domain/model';
import type { AppData } from '../domain/types';
import { createRepository } from './repository';

const repository = createRepository(AsyncStorage);

export function useAppData() {
  const [data, setData] = useState<AppData>(initialData);
  const dataRef = useRef(data);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState<string[]>([]);
  const blocked = useRef(true);
  const revision = useRef(0);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [storageError, setStorageError] = useState('');
  const mounted = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    blocked.current = true;
    try {
      const result = await repository.load();
      if (!mounted.current) return;
      dataRef.current = result.data;
      setData(result.data);
      setRecovery(result.needsRecovery ? result.warnings : []);
      blocked.current = result.needsRecovery;
      setStorageError('');
      setSaveState('saved');
    } catch {
      if (!mounted.current) return;
      setRecovery(['Your saved data could not be opened. Your original data has been kept.']);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; };
  }, [load]);

  const save = useCallback((next: AppData) => {
    const version = ++revision.current;
    setSaveState('saving');
    setStorageError('');
    void repository.save(next).then(() => {
      if (mounted.current && version === revision.current) setSaveState('saved');
    }).catch(() => {
      if (mounted.current && version === revision.current) {
        setSaveState('error');
        setStorageError('Your latest changes could not be saved. Keep the app open and retry.');
      }
    });
  }, []);

  const apply = useCallback((change: (current: AppData) => AppData): AppData => {
    if (blocked.current) throw new Error('Open your saved data before making changes.');
    const next = change(dataRef.current);
    if (next === dataRef.current) return next;
    dataRef.current = next;
    setData(next);
    save(next);
    return next;
  }, [save]);

  const clear = useCallback(async () => {
    const previouslyBlocked = blocked.current;
    // Close the mutation gate before awaiting queued writes or removal. A timer
    // expiry must never queue the old dataset behind an explicit reset.
    blocked.current = true;
    ++revision.current;
    setLoading(true);
    try {
      await repository.clear();
      const next = initialData();
      dataRef.current = next;
      blocked.current = false;
      setData(next);
      setRecovery([]);
      setStorageError('');
      setSaveState('saved');
    } catch (error) {
      blocked.current = previouslyBlocked;
      setSaveState('error');
      setStorageError('Your data could not be removed. Please try again.');
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const retrySave = useCallback(() => {
    if (!blocked.current) save(dataRef.current);
  }, [save]);

  return { data, loading, recovery, apply, clear, reload:load, saveState, storageError, retrySave };
}
