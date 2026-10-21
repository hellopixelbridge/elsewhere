import assert from 'node:assert/strict';
import test from 'node:test';
import { BACKUP_APP, BACKUP_FORMAT_VERSION, MAX_BACKUP_BYTES, backupByteLength, parseBackup, serializeBackup } from './backup';
import { addProgressEntry, createGoal, finishSession, getGoalProgress, initialData, startSession, updateGoal, validateAndRestoreData } from './model';
import type { AppData } from './types';

const NOW = 1_800_000_000_000;

function fixture(): AppData {
  let data = createGoal(initialData(), { title: 'Read 📚 தமிழ்', nextStep: 'Open chapter one', target: 200, unit: 'pages' }, NOW);
  data = startSession(data, { goalId: data.goals[0]!.id, title: 'A few pages', firstStep: 'Pick up the book', plannedMinutes: 10 }, NOW + 1);
  data = finishSession(data, data.sessions[0]!.id, 'some', NOW + 60_001);
  data = addProgressEntry(data, { goalId: data.goals[0]!.id, sessionId: data.sessions[0]!.id, amount: 5 }, NOW + 60_002);
  data = updateGoal(data, data.goals[0]!.id, { status: 'archived' }, NOW + 60_003);
  return { ...data, onboardingComplete: true };
}

function envelope(data: unknown = fixture(), overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({ app: BACKUP_APP, formatVersion: BACKUP_FORMAT_VERSION, exportedAt: NOW + 100_000, data, ...overrides });
}

test('backup round trip preserves Unicode, archived goals, reflections, and session-linked progress', () => {
  const original = fixture();
  const snapshot = JSON.stringify(original);
  const text = serializeBackup(original, NOW + 100_000);
  const parsed = parseBackup(text);
  assert.deepEqual(parsed.data, original);
  assert.deepEqual(parsed.counts, { goals: 1, entries: 1, sessions: 1 });
  assert.equal(parsed.exportedAt, NOW + 100_000);
  assert.equal(parsed.activeSessionsClosed, 0);
  assert.equal(getGoalProgress(parsed.data, original.goals[0]!.id).total, 5);
  assert.equal(JSON.stringify(original), snapshot);
  assert.notStrictEqual(parsed.data.goals[0], original.goals[0]);
  assert.notStrictEqual(parsed.data.entries[0], original.entries[0]);
  assert.equal(JSON.parse(text).formatVersion, 1);
});

test('an empty backup is valid and does not invent records or onboarding consent', () => {
  const result = parseBackup(serializeBackup(initialData(), 0));
  assert.deepEqual(result.data, initialData());
  assert.deepEqual(result.counts, { goals: 0, entries: 0, sessions: 0 });
  assert.equal(result.exportedAt, 0);
});

test('active timers close at export time without changing the original or adding progress', () => {
  let data = createGoal(initialData(), { title: 'Practice', nextStep: '', target: null, unit: 'sessions' }, NOW);
  data = startSession(data, { goalId: data.goals[0]!.id, title: 'One chord', firstStep: '', plannedMinutes: 10 }, NOW + 10);
  Object.freeze(data.sessions[0]!);
  Object.freeze(data.sessions);
  const text = serializeBackup(data, NOW + 60_010);
  const result = parseBackup(text);
  assert.equal(result.activeSessionsClosed, 1);
  assert.equal(result.data.sessions[0]!.status, 'ended-early');
  assert.equal(result.data.sessions[0]!.endedAt, NOW + 60_010);
  assert.equal(result.data.sessions[0]!.reflection, undefined);
  assert.equal(result.data.entries.length, 0);
  assert.equal(data.sessions[0]!.status, 'active');
  assert.equal(data.sessions[0]!.endedAt, undefined);
  assert.deepEqual(validateAndRestoreData(result.data).warnings, []);
  assert.deepEqual(parseBackup(text), result);
});

test('active history clamps export dates to its start/deadline and never resumes', () => {
  const data = startSession(initialData(), { title: 'Rest', firstStep: '', plannedMinutes: 1 }, NOW);
  const early = parseBackup(serializeBackup(data, NOW - 1));
  assert.equal(early.data.sessions[0]!.endedAt, NOW);
  assert.equal(early.data.sessions[0]!.status, 'ended-early');
  for (const exportedAt of [NOW + 60_000, NOW + 600_000]) {
    const result = parseBackup(serializeBackup(data, exportedAt));
    assert.equal(result.data.sessions[0]!.status, 'completed');
    assert.equal(result.data.sessions[0]!.endedAt, NOW + 60_000);
    assert.equal(result.data.entries.length, 0);
    assert.deepEqual(validateAndRestoreData(result.data).warnings, []);
  }
});

test('malformed JSON, unrelated files, unsupported versions, and invalid dates are rejected', () => {
  for (const text of ['', '{', '<script>alert(1)</script>', 'null', '[]', '{}']) assert.throws(() => parseBackup(text));
  for (const app of ['other-app', null, 1]) assert.throws(() => parseBackup(envelope(undefined, { app })), /Elsewhere backup/);
  for (const formatVersion of [0, 2, '1', null]) assert.throws(() => parseBackup(envelope(undefined, { formatVersion })), /version/);
  for (const exportedAt of [-1, 0.5, '2026-10-21', null, 8_640_000_000_000_001]) {
    assert.throws(() => parseBackup(envelope(undefined, { exportedAt })), /export date/);
  }
  for (const exportedAt of [NaN, Infinity, -1, 0.5]) assert.throws(() => serializeBackup(initialData(), exportedAt), /export date/);
  assert.throws(() => parseBackup(envelope({ ...initialData(), schemaVersion: 2 })), /unsupported/);
});

test('imports reject partial recovery, invalid references, duplicate credit, and overlapping timers', () => {
  const valid = fixture();
  const invalid = [
    { ...valid, goals: [...valid.goals, { ...valid.goals[0]! }] },
    { ...valid, entries: [{ ...valid.entries[0]!, goalId: 'missing-goal' }] },
    { ...valid, entries: [...valid.entries, { ...valid.entries[0]!, id: 'duplicate-credit' }] },
    { ...valid, sessions: [{ ...valid.sessions[0]!, endsAt: NOW + 100 }] },
    { ...valid, goals: [{ ...valid.goals[0]!, target: 0 }] },
  ];
  const active = startSession(initialData(), { title: 'Rest', firstStep: '', plannedMinutes: 10 }, NOW);
  invalid.push({ ...active, sessions: [active.sessions[0]!, { ...active.sessions[0]!, id: 'overlapping-session' }] });
  for (const data of invalid) {
    assert.throws(() => parseBackup(envelope(data)), /invalid or conflicting/);
    assert.throws(() => serializeBackup(data, NOW + 100_000), /invalid or conflicting/);
  }
});

test('unsupported fields are rejected instead of silently discarding future data', () => {
  const valid = fixture();
  assert.throws(() => parseBackup(envelope(valid, { cloudSync: {} })), /unsupported fields/);
  for (const data of [
    { ...valid, reminders: [] },
    { ...valid, goals: [{ ...valid.goals[0]!, milestones: [] }] },
    { ...valid, entries: [{ ...valid.entries[0]!, note: 'Keep this' }] },
    { ...valid, sessions: [{ ...valid.sessions[0]!, encryptedReflection: 'Keep this' }] },
  ]) {
    assert.throws(() => parseBackup(envelope(data)), /unsupported fields/);
    assert.throws(() => serializeBackup(data, NOW + 100_000), /unsupported fields/);
  }
  const prototypeKey = envelope().replace('"data":', '"__proto__":{"polluted":true},"data":');
  assert.throws(() => parseBackup(prototypeKey), /unsupported fields/);
  assert.equal(({} as { polluted?: boolean }).polluted, undefined);
});

test('UTF-8 byte accounting handles multibyte text and lone surrogates like the platform encoder', () => {
  for (const text of ['', 'abc', 'தமிழ்', '📚', 'a📚b', '\ud800', '\udc00', '\ud800x']) {
    assert.equal(backupByteLength(text), Buffer.byteLength(text, 'utf8'));
  }
  const text = ' '.repeat(MAX_BACKUP_BYTES - 2) + '{}';
  // Exactly the size limit proceeds to format validation, while another byte
  // or a multibyte character is rejected before JSON parsing.
  assert.throws(() => parseBackup(text), /Elsewhere backup/);
  assert.throws(() => parseBackup(text + ' '), /5 MB/);
  assert.throws(() => parseBackup('é'.repeat(Math.floor(MAX_BACKUP_BYTES / 2) + 1)), /5 MB/);
});

test('a BOM-prefixed UTF-8 backup is readable and export normalizes supported values', () => {
  const valid = fixture();
  const data = { ...valid, goals: [{ ...valid.goals[0]!, title: '  Read 📚 தமிழ்  ' }] };
  const text = serializeBackup(data, NOW + 100_000);
  assert.equal(parseBackup('\uFEFF' + text).data.goals[0]!.title, 'Read 📚 தமிழ்');
  assert.equal(data.goals[0]!.title, '  Read 📚 தமிழ்  ');
});
