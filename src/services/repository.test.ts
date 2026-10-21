import assert from 'node:assert/strict';
import test from 'node:test';
import { createGoal, initialData } from '../domain/model';
import { createRepository, STORAGE_KEY } from './repository';
import type { AppData } from '../domain/types';
import type { KeyValueStorage } from './repository';

const NOW = 1_800_000_000_000;
// Indexed assertions below refer to records explicitly created by each fixture.
function exampleData(): AppData {
  return createGoal(initialData(), { title: 'Read more', nextStep: 'Open my book', target: 20, unit: 'pages' }, NOW);
}

class MemoryStorage implements KeyValueStorage {
  values = new Map<string, string>();
  calls: string[] = [];
  writes: string[] = [];
  failRead = false;
  failWrite = false;
  failRemove = false;
  async getItem(key: string): Promise<string | null> {
    this.calls.push(`get:${key}`);
    if (this.failRead) throw new Error('Read unavailable');
    return this.values.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.calls.push(`set:${key}`);
    if (this.failWrite) throw new Error('Storage full');
    this.writes.push(value);
    this.values.set(key, value);
  }
  async removeItem(key: string): Promise<void> {
    this.calls.push(`remove:${key}`);
    if (this.failRemove) throw new Error('Storage unavailable');
    this.values.delete(key);
  }
}

test('a new installation loads without a write and valid data round trips', async () => {
  const storage = new MemoryStorage();
  const repository = createRepository(storage);
  assert.deepEqual(await repository.load(), { data: initialData(), warnings: [], needsRecovery: false });
  assert.deepEqual(storage.calls, [`get:${STORAGE_KEY}`]);
  const data = exampleData();
  await repository.save(data);
  assert.deepEqual(JSON.parse(storage.values.get(STORAGE_KEY)!), data);
  const nextRepository = createRepository(storage);
  assert.deepEqual(await nextRepository.load(), { data, warnings: [], needsRecovery: false });
});

test('saving before a first read is blocked so existing data cannot be overwritten', async () => {
  const storage = new MemoryStorage();
  storage.values.set(STORAGE_KEY, '{unread data');
  const repository = createRepository(storage);
  await assert.rejects(repository.save(initialData()), /Load your saved data/);
  assert.equal(storage.values.get(STORAGE_KEY), '{unread data');
  assert.equal(storage.calls.length, 0);
});

test('invalid JSON stays untouched and all saves stay blocked until an explicit successful reset', async () => {
  const storage = new MemoryStorage();
  const original = '{damaged';
  storage.values.set(STORAGE_KEY, original);
  const repository = createRepository(storage);
  const loaded = await repository.load();
  assert.equal(loaded.needsRecovery, true);
  assert.ok(loaded.warnings.length > 0);
  assert.deepEqual(loaded.data, initialData());
  await assert.rejects(repository.save(exampleData()), /needs recovery/);
  assert.equal(storage.values.get(STORAGE_KEY), original);
  assert.equal(storage.calls.some((call) => call.startsWith('set:')), false);
  await repository.clear();
  assert.equal(storage.values.has(STORAGE_KEY), false);
  await repository.save(exampleData());
  assert.equal((await repository.load()).data.goals[0]!.title, 'Read more');
});

test('partially recoverable data also requires an explicit decision and preserves original bytes', async () => {
  const storage = new MemoryStorage();
  const valid = exampleData();
  const original = JSON.stringify({ ...valid, goals: [...valid.goals, { id: 'broken-goal' }] });
  storage.values.set(STORAGE_KEY, original);
  const repository = createRepository(storage);
  const result = await repository.load();
  assert.equal(result.needsRecovery, true);
  assert.ok(result.warnings.some((message) => message.includes('damaged goal')));
  assert.deepEqual(result.data, initialData());
  await assert.rejects(repository.save(valid), /needs recovery/);
  assert.equal(storage.values.get(STORAGE_KEY), original);
});

test('unsupported schemas cannot be overwritten and a clean retry unlocks saving', async () => {
  const storage = new MemoryStorage();
  const original = JSON.stringify({ schemaVersion: 9 });
  storage.values.set(STORAGE_KEY, original);
  const repository = createRepository(storage);
  assert.equal((await repository.load()).needsRecovery, true);
  await assert.rejects(repository.save(initialData()), /needs recovery/);
  assert.equal(storage.values.get(STORAGE_KEY), original);
  storage.values.set(STORAGE_KEY, JSON.stringify(exampleData()));
  const retried = await repository.load();
  assert.equal(retried.needsRecovery, false);
  assert.deepEqual(retried.warnings, []);
  await repository.save({ ...retried.data, onboardingComplete: true });
  assert.equal((await repository.load()).data.onboardingComplete, true);
});

test('a failed storage read locks saving and retry can succeed without resetting anything', async () => {
  const storage = new MemoryStorage();
  const original = JSON.stringify(exampleData());
  storage.values.set(STORAGE_KEY, original);
  storage.failRead = true;
  const repository = createRepository(storage);
  const failure = await repository.load();
  assert.equal(failure.needsRecovery, true);
  assert.match(failure.warnings[0]!, /could not be read/);
  await assert.rejects(repository.save(initialData()), /needs recovery/);
  storage.failRead = false;
  const result = await repository.load();
  assert.equal(result.needsRecovery, false);
  assert.equal(result.data.goals.length, 1);
  assert.equal(storage.values.get(STORAGE_KEY), original);
});

test('a failed write rejects honestly and a subsequent write can still succeed', async () => {
  const storage = new MemoryStorage();
  const repository = createRepository(storage);
  await repository.load();
  storage.failWrite = true;
  await assert.rejects(repository.save(exampleData()), /Storage full/);
  assert.equal(storage.values.has(STORAGE_KEY), false);
  storage.failWrite = false;
  await repository.save(exampleData());
  assert.equal((await repository.load()).data.goals.length, 1);
});

test('a failed explicit reset retains the recovery lock and original saved data', async () => {
  const storage = new MemoryStorage();
  storage.values.set(STORAGE_KEY, '{broken');
  const repository = createRepository(storage);
  await repository.load();
  storage.failRemove = true;
  await assert.rejects(repository.clear(), /Storage unavailable/);
  await assert.rejects(repository.save(initialData()), /needs recovery/);
  assert.equal(storage.values.get(STORAGE_KEY), '{broken');
  storage.failRemove = false;
  await repository.clear();
  await repository.save(initialData());
  assert.equal((await repository.load()).needsRecovery, false);
});

test('invalid current data rejects without changing storage or poisoning a future valid save', async () => {
  const storage = new MemoryStorage();
  const repository = createRepository(storage);
  await repository.load();
  const valid = exampleData();
  await repository.save(valid);
  const saved = storage.values.get(STORAGE_KEY);
  const invalid = { ...valid, goals: [{ ...valid.goals[0]!, target: NaN }] };
  await assert.rejects(repository.save(invalid), /current app data is invalid/);
  assert.equal(storage.values.get(STORAGE_KEY), saved);
  await repository.save({ ...valid, onboardingComplete: true });
  assert.equal((await repository.load()).data.onboardingComplete, true);
});

test('queued writes capture immutable snapshots and a later read waits for both writes', async () => {
  const storage = new MemoryStorage();
  const repository = createRepository(storage);
  await repository.load();
  const data = exampleData();
  const first = repository.save(data);
  data.goals[0]!.title = 'A later title';
  const second = repository.save(data);
  const loaded = repository.load();
  await first;
  await second;
  const result = await loaded;
  assert.equal(result.data.goals[0]!.title, 'A later title');
  assert.equal(JSON.parse(storage.writes[0]!).goals[0]!.title, 'Read more');
  assert.equal(JSON.parse(storage.writes[1]!).goals[0]!.title, 'A later title');
  assert.deepEqual(storage.calls, [`get:${STORAGE_KEY}`, `set:${STORAGE_KEY}`, `set:${STORAGE_KEY}`, `get:${STORAGE_KEY}`]);
});

test('writes do not overlap and a queued reset cannot be undone by an older pending save', async () => {
  const storage = new MemoryStorage();
  let releaseFirstWrite: (() => void) | undefined;
  let markStarted: (() => void) | undefined;
  const firstWriteStarted = new Promise<void>((resolve) => { markStarted = resolve; });
  const release = new Promise<void>((resolve) => { releaseFirstWrite = resolve; });
  const originalSet = storage.setItem.bind(storage);
  let writeNumber = 0;
  storage.setItem = async (key, value) => {
    writeNumber += 1;
    if (writeNumber === 1) {
      markStarted!();
      await release;
    }
    await originalSet(key, value);
  };
  const repository = createRepository(storage);
  await repository.load();
  const first = repository.save(exampleData());
  const second = repository.save(initialData());
  const reset = repository.clear();
  await firstWriteStarted;
  assert.equal(writeNumber, 1);
  assert.equal(storage.calls.includes(`remove:${STORAGE_KEY}`), false);
  releaseFirstWrite!();
  await first;
  await second;
  await reset;
  assert.equal(storage.values.has(STORAGE_KEY), false);
  assert.deepEqual(storage.calls, [`get:${STORAGE_KEY}`, `set:${STORAGE_KEY}`, `set:${STORAGE_KEY}`, `remove:${STORAGE_KEY}`]);
});

test('a first load can be queued before a save and a failed queued write does not block later operations', async () => {
  const storage = new MemoryStorage();
  const repository = createRepository(storage);
  const loaded = repository.load();
  const saved = repository.save(exampleData());
  await loaded;
  await saved;
  storage.failWrite = true;
  const failed = repository.save(initialData());
  const reset = repository.clear();
  await assert.rejects(failed, /Storage full/);
  await reset;
  assert.equal(storage.values.has(STORAGE_KEY), false);
  assert.equal((await repository.load()).needsRecovery, false);
});

test('replacement waits for durable storage and returns its captured normalized snapshot', async () => {
  const storage = new MemoryStorage();
  const original = JSON.stringify(exampleData());
  storage.values.set(STORAGE_KEY, original);
  const repository = createRepository(storage);
  await repository.load();
  let releaseWrite!: () => void;
  let markStarted!: () => void;
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  const release = new Promise<void>(resolve => { releaseWrite = resolve; });
  const originalSet = storage.setItem.bind(storage);
  storage.setItem = async (key, value) => {
    markStarted();
    await release;
    await originalSet(key, value);
  };
  const imported = exampleData();
  imported.goals[0]!.title = '  My imported goal  ';
  let completed = false;
  const replacement = repository.replace(imported).then(data => { completed = true; return data; });
  imported.goals[0]!.title = 'Changed while waiting';
  await started;
  assert.equal(completed, false);
  assert.equal(storage.values.get(STORAGE_KEY), original);
  assert.equal(storage.calls.some(call => call.startsWith('remove:')), false);
  releaseWrite();
  const saved = await replacement;
  assert.equal(saved.goals[0]!.title, 'My imported goal');
  assert.deepEqual(JSON.parse(storage.values.get(STORAGE_KEY)!), saved);
});

test('replacement follows older queued writes and later reads see only the imported snapshot', async () => {
  const storage = new MemoryStorage();
  const repository = createRepository(storage);
  await repository.load();
  let releaseFirstWrite!: () => void;
  let markStarted!: () => void;
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  const release = new Promise<void>(resolve => { releaseFirstWrite = resolve; });
  const originalSet = storage.setItem.bind(storage);
  let writeCount = 0;
  storage.setItem = async (key, value) => {
    writeCount += 1;
    if (writeCount === 1) {
      markStarted();
      await release;
    }
    await originalSet(key, value);
  };
  const olderSave = repository.save(exampleData());
  const imported = { ...initialData(), onboardingComplete: true };
  const replacement = repository.replace(imported);
  const laterRead = repository.load();
  await started;
  assert.equal(writeCount, 1);
  releaseFirstWrite();
  await olderSave;
  assert.deepEqual(await replacement, imported);
  assert.deepEqual((await laterRead).data, imported);
  assert.deepEqual(storage.calls, [`get:${STORAGE_KEY}`, `set:${STORAGE_KEY}`, `set:${STORAGE_KEY}`, `get:${STORAGE_KEY}`]);
});

test('a failed replacement keeps current stored data and ordinary saves remain retryable', async () => {
  const storage = new MemoryStorage();
  const original = JSON.stringify(exampleData());
  storage.values.set(STORAGE_KEY, original);
  const repository = createRepository(storage);
  await repository.load();
  storage.failWrite = true;
  await assert.rejects(repository.replace(initialData()), /Storage full/);
  assert.equal(storage.values.get(STORAGE_KEY), original);
  assert.equal(storage.calls.some(call => call.startsWith('remove:')), false);
  storage.failWrite = false;
  await repository.save({ ...exampleData(), onboardingComplete: true });
  assert.equal((await repository.load()).data.onboardingComplete, true);
});

test('only a successful explicit replacement unlocks damaged-data recovery', async () => {
  const storage = new MemoryStorage();
  const original = '{unreadable original';
  storage.values.set(STORAGE_KEY, original);
  const repository = createRepository(storage);
  assert.equal((await repository.load()).needsRecovery, true);
  storage.failWrite = true;
  await assert.rejects(repository.replace(exampleData()), /Storage full/);
  await assert.rejects(repository.save(initialData()), /needs recovery/);
  assert.equal(storage.values.get(STORAGE_KEY), original);
  storage.failWrite = false;
  const imported = await repository.replace(exampleData());
  await repository.save({ ...imported, onboardingComplete: true });
  assert.equal((await repository.load()).needsRecovery, false);
  assert.equal((await repository.load()).data.onboardingComplete, true);
  assert.equal(storage.calls.some(call => call.startsWith('remove:')), false);
});

test('invalid or partially recoverable replacement input never writes or unlocks recovery', async () => {
  const storage = new MemoryStorage();
  storage.values.set(STORAGE_KEY, '{broken');
  const repository = createRepository(storage);
  await repository.load();
  const invalid = { ...exampleData(), goals: [{ ...exampleData().goals[0]!, target: NaN }] };
  await assert.rejects(repository.replace(invalid), /backup data is invalid/);
  const partial = exampleData();
  partial.goals.push({ ...partial.goals[0]! });
  await assert.rejects(repository.replace(partial), /backup data is invalid/);
  await assert.rejects(repository.save(initialData()), /needs recovery/);
  assert.equal(storage.values.get(STORAGE_KEY), '{broken');
  assert.deepEqual(storage.calls, [`get:${STORAGE_KEY}`]);
});

test('replacement requires a prior read but can queue behind the first load', async () => {
  const storage = new MemoryStorage();
  storage.values.set(STORAGE_KEY, '{unread original');
  const repository = createRepository(storage);
  await assert.rejects(repository.replace(exampleData()), /Load your saved data/);
  assert.equal(storage.values.get(STORAGE_KEY), '{unread original');
  assert.deepEqual(storage.calls, []);
  const loaded = repository.load();
  const imported = exampleData();
  const replacement = repository.replace(imported);
  assert.equal((await loaded).needsRecovery, true);
  assert.deepEqual(await replacement, imported);
  assert.deepEqual((await repository.load()).data, imported);
});

test('a failed older queued save cannot prevent an explicit replacement', async () => {
  const storage = new MemoryStorage();
  const repository = createRepository(storage);
  await repository.load();
  const originalSet = storage.setItem.bind(storage);
  let writeCount = 0;
  storage.setItem = async (key, value) => {
    writeCount += 1;
    if (writeCount === 1) throw new Error('First write failed');
    await originalSet(key, value);
  };
  const olderSave = repository.save(exampleData());
  const imported = { ...initialData(), onboardingComplete: true };
  const replacement = repository.replace(imported);
  await assert.rejects(olderSave, /First write failed/);
  assert.deepEqual(await replacement, imported);
  assert.deepEqual((await repository.load()).data, imported);
});
