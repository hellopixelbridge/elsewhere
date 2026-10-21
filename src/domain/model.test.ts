import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addProgressEntry, createGoal, editProgressEntry, finishSession, getGoalProgress,
  initialData, reconcileSession, remainingMs, removeProgressEntry, startSession,
  updateGoal, validateAndRestoreData, validateGoalInput,
} from './model';
import type { AppData, GoalInput } from './types';

const NOW = 1_800_000_000_000;
// Indexed assertions below refer to records explicitly created by each fixture.
const goalInput: GoalInput = { title: 'Learn guitar', nextStep: 'Try one chord', target: 12, unit: 'sessions' };
function withGoal(input: GoalInput = goalInput): AppData { return createGoal(initialData(), input, NOW); }
function withSession(data = withGoal(), minutes = 10): AppData {
  return startSession(data, { goalId: data.goals[0]!.id, title: 'One chord', firstStep: 'Pick up my guitar', plannedMinutes: minutes }, NOW);
}

test('goals are trimmed, optional targets stay open ended, and updates are immutable', () => {
  const original = initialData();
  Object.freeze(original.goals);
  const created = createGoal(original, { ...goalInput, title: '  Learn guitar  ', nextStep: '  Try one chord  ' }, NOW);
  assert.equal(original.goals.length, 0);
  assert.equal(created.goals[0]!.title, 'Learn guitar');
  assert.equal(created.goals[0]!.nextStep, 'Try one chord');
  assert.equal(created.goals[0]!.createdAt, NOW);
  Object.freeze(created.goals[0]!);
  const updated = updateGoal(created, created.goals[0]!.id, { title: 'Play guitar', target: null, status: 'paused' }, NOW + 1);
  assert.equal(created.goals[0]!.title, 'Learn guitar');
  assert.equal(updated.goals[0]!.title, 'Play guitar');
  assert.equal(updated.goals[0]!.updatedAt, NOW + 1);
  assert.equal(updated.goals[0]!.createdAt, NOW);
  assert.equal(updated.goals[0]!.status, 'paused');
  assert.deepEqual(getGoalProgress(updated, created.goals[0]!.id), { total: 0, target: null, percentage: null, entries: [] });
});

test('validation rejects empty and overlong titles, invalid units, and unbounded numeric input', () => {
  for (const title of ['', '   ', 'x'.repeat(81)]) assert.throws(() => validateGoalInput({ ...goalInput, title }), /title/i);
  assert.throws(() => validateGoalInput({ ...goalInput, nextStep: 'x'.repeat(121) }), /Next step/);
  for (const target of [0, -1, 0.5, NaN, Infinity, 1_000_001]) {
    assert.throws(() => validateGoalInput({ ...goalInput, target }), /whole number/);
  }
  assert.throws(() => validateGoalInput({ ...goalInput, unit: 'likes' as GoalInput['unit'] }), /sessions, pages, or minutes/);
  assert.equal(validateGoalInput({ ...goalInput, target: 1_000_000, nextStep: '' }).target, 1_000_000);
});

test('manual progress can be corrected or removed and never mutates prior history', () => {
  const original = withGoal({ ...goalInput, target: 10 });
  const goalId = original.goals[0]!.id;
  const first = addProgressEntry(original, { goalId, amount: 3 }, NOW + 100);
  const second = addProgressEntry(first, { goalId, amount: 2 }, NOW + 200);
  const edited = editProgressEntry(second, first.entries[0]!.id, 4);
  const progress = getGoalProgress(edited, goalId);
  assert.equal(progress.total, 6);
  assert.equal(progress.percentage, 60);
  assert.equal(progress.entries[0]!.createdAt, NOW + 200);
  assert.equal(second.entries[0]!.amount, 3);
  assert.equal(original.entries.length, 0);
  const removed = removeProgressEntry(edited, edited.entries[1]!.id);
  assert.equal(getGoalProgress(removed, goalId).total, 4);
  assert.equal(edited.entries.length, 2);
  assert.throws(() => editProgressEntry(second, 'missing', 1), /could not be found/);
  assert.throws(() => removeProgressEntry(second, 'missing'), /could not be found/);
  for (const amount of [0, -1, 0.2, NaN, Infinity, 1_000_001]) {
    assert.throws(() => addProgressEntry(original, { goalId, amount }), /whole number/);
    assert.throws(() => editProgressEntry(first, first.entries[0]!.id, amount), /whole number/);
  }
});

test('target progress keeps the real total after the visual percentage reaches 100', () => {
  const original = withGoal({ ...goalInput, target: 2 });
  const added = addProgressEntry(original, { goalId: original.goals[0]!.id, amount: 3 }, NOW + 1);
  assert.equal(getGoalProgress(added, original.goals[0]!.id).total, 3);
  assert.equal(getGoalProgress(added, original.goals[0]!.id).percentage, 100);
});

test('goal units cannot mix historical progress or change during an active session', () => {
  const original = withGoal();
  const goalId = original.goals[0]!.id;
  const added = addProgressEntry(original, { goalId, amount: 1 }, NOW + 1);
  assert.throws(() => updateGoal(added, goalId, { unit: 'pages' }, NOW + 2), /same unit/);
  assert.throws(() => updateGoal(withSession(original), goalId, { unit: 'minutes' }, NOW + 2), /active focus session/);
  const changed = updateGoal(original, goalId, { unit: 'minutes' }, NOW + 2);
  assert.equal(changed.goals[0]!.unit, 'minutes');
});

test('the timer uses its timestamp deadline across suspension and credits no progress', () => {
  const started = withSession();
  const session = started.sessions[0]!;
  assert.equal(session.endsAt, NOW + 600_000);
  assert.equal(remainingMs(session, NOW + 100_000), 500_000);
  const beforeDeadline = reconcileSession(started, NOW + 599_999);
  assert.strictEqual(beforeDeadline, started);
  const resumed = reconcileSession(started, NOW + 3_600_000);
  assert.equal(resumed.sessions[0]!.status, 'completed');
  assert.equal(resumed.sessions[0]!.endedAt, session.endsAt);
  assert.equal(remainingMs(resumed.sessions[0]!, NOW + 3_600_000), 0);
  assert.equal(remainingMs(session, NOW + 3_600_000), 0);
  assert.equal(resumed.entries.length, 0);
  assert.equal(started.sessions[0]!.status, 'active');
  const reflected = finishSession(resumed, session.id, 'some', NOW + 3_600_001);
  assert.equal(reflected.sessions[0]!.reflection, 'some');
  assert.equal(reflected.sessions[0]!.endedAt, session.endsAt);
  assert.equal(reflected.entries.length, 0);
});

test('an early end is permanent and self-reported activity is separate from elapsed time', () => {
  const started = withSession();
  const ended = finishSession(started, started.sessions[0]!.id, 'no', NOW + 30_000);
  assert.equal(ended.sessions[0]!.status, 'ended-early');
  assert.equal(ended.sessions[0]!.endedAt, NOW + 30_000);
  assert.equal(ended.entries.length, 0);
  assert.equal(reconcileSession(ended, NOW + 3_600_000).sessions[0]!.status, 'ended-early');
  assert.equal(finishSession(ended, started.sessions[0]!.id, 'some', NOW + 3_600_000).sessions[0]!.endedAt, NOW + 30_000);
});

test('session-linked progress is explicitly confirmed once and can then be corrected', () => {
  const started = withSession();
  const goalId = started.goals[0]!.id;
  const sessionId = started.sessions[0]!.id;
  assert.throws(() => addProgressEntry(started, { goalId, sessionId, amount: 1 }, NOW + 1), /Finish the focus session/);
  const finished = finishSession(started, sessionId, 'yes', NOW + 600_000);
  const credited = addProgressEntry(finished, { goalId, sessionId, amount: 1 }, NOW + 600_001);
  assert.equal(credited.entries[0]!.sessionId, sessionId);
  assert.equal(credited.entries[0]!.unit, 'sessions');
  assert.throws(() => addProgressEntry(credited, { goalId, sessionId, amount: 1 }, NOW + 600_002), /already has a progress update/);
  assert.equal(editProgressEntry(credited, credited.entries[0]!.id, 2).entries[0]!.amount, 2);
  assert.throws(() => addProgressEntry(finished, { goalId, sessionId, amount: 1 }, NOW + 1), /earlier than/);
  const otherGoal = createGoal(finished, { ...goalInput, title: 'Read' }, NOW + 600_001);
  assert.throws(() => addProgressEntry(otherGoal, { goalId: otherGoal.goals[1]!.id, sessionId, amount: 1 }, NOW + 600_002), /does not belong/);
});

test('a completed session keeps its unit snapshot after a goal changes unit', () => {
  const started = withSession();
  const finished = finishSession(started, started.sessions[0]!.id, 'yes', NOW + 600_000);
  const changed = updateGoal(finished, finished.goals[0]!.id, { unit: 'minutes' }, NOW + 600_001);
  assert.equal(changed.sessions[0]!.unitSnapshot, 'sessions');
  assert.throws(() => addProgressEntry(changed, { goalId: changed.goals[0]!.id, sessionId: changed.sessions[0]!.id, amount: 10 }, NOW + 600_002), /unit changed/);
  assert.equal(addProgressEntry(changed, { goalId: changed.goals[0]!.id, amount: 10 }, NOW + 600_002).entries[0]!.unit, 'minutes');
});

test('sessions enforce duration, single active session, and resumed goals', () => {
  const original = withGoal();
  const input = { title: 'Practice', firstStep: '', plannedMinutes: 1, goalId: original.goals[0]!.id };
  for (const plannedMinutes of [0, -1, 0.5, 181, NaN, Infinity]) {
    assert.throws(() => startSession(original, { ...input, plannedMinutes }, NOW), /focus time/);
  }
  const started = startSession(original, input, NOW);
  assert.throws(() => startSession(started, input, NOW + 1), /current focus session/);
  const next = startSession(started, input, NOW + 60_000);
  assert.equal(next.sessions[0]!.status, 'completed');
  assert.equal(next.sessions[1]!.status, 'active');
  assert.equal(next.entries.length, 0);
  const paused = updateGoal(original, input.goalId, { status: 'paused' }, NOW + 1);
  assert.throws(() => startSession(paused, input, NOW + 2), /Resume this goal/);
  const resumed = updateGoal(paused, input.goalId, { status: 'active' }, NOW + 2);
  assert.equal(startSession(resumed, input, NOW + 3).sessions[0]!.status, 'active');
});

test('archiving preserves all history and prevents new progress until restored', () => {
  const started = withSession();
  const finished = finishSession(started, started.sessions[0]!.id, 'yes', NOW + 600_000);
  const credited = addProgressEntry(finished, { goalId: finished.goals[0]!.id, amount: 1, sessionId: finished.sessions[0]!.id }, NOW + 600_001);
  const archived = updateGoal(credited, credited.goals[0]!.id, { status: 'archived' }, NOW + 600_002);
  assert.equal(archived.entries.length, 1);
  assert.equal(archived.sessions.length, 1);
  assert.equal(getGoalProgress(archived, archived.goals[0]!.id).total, 1);
  assert.throws(() => addProgressEntry(archived, { goalId: archived.goals[0]!.id, amount: 1 }), /Restore this goal/);
  const restored = validateAndRestoreData(JSON.parse(JSON.stringify(archived)));
  assert.deepEqual(restored.data, archived);
  assert.deepEqual(restored.warnings, []);
  assert.equal(editProgressEntry(archived, archived.entries[0]!.id, 2).entries[0]!.amount, 2);
});

test('restoration rejects an unreadable envelope rather than silently resetting it', () => {
  for (const value of [null, [], '{}', { schemaVersion: 2 }, { ...initialData(), goals: null }, { ...initialData(), onboardingComplete: 'yes' }]) {
    assert.throws(() => validateAndRestoreData(value), /original data has been kept/);
  }
  assert.throws(() => validateAndRestoreData({ ...initialData(), goals: new Array(10_001).fill(null) }), /too large/);
});

test('restoration salvages valid records and reports invalid IDs, values, and references', () => {
  const valid = withGoal();
  const corrupt = {
    ...valid,
    goals: [...valid.goals, { ...valid.goals[0]! }, { ...valid.goals[0]!, id: '__proto__' }, { ...valid.goals[0]!, id: 'bad-target', target: Infinity }],
    entries: [
      { id: 'good-entry', goalId: valid.goals[0]!.id, unit: 'sessions', amount: 2, createdAt: NOW + 1 },
      { id: 'orphan', goalId: 'missing', unit: 'sessions', amount: 2, createdAt: NOW + 1 },
      { id: 'wrong-unit', goalId: valid.goals[0]!.id, unit: 'pages', amount: 2, createdAt: NOW + 1 },
      { id: 'nan', goalId: valid.goals[0]!.id, unit: 'sessions', amount: NaN, createdAt: NOW + 1 },
    ],
  };
  const restored = validateAndRestoreData(corrupt);
  assert.equal(restored.data.goals.length, 1);
  assert.equal(restored.data.entries.length, 1);
  assert.equal(restored.data.entries[0]!.amount, 2);
  assert.equal(restored.warnings.length, 2);
  assert.match(restored.warnings[0]!, /3 damaged goals/);
  assert.match(restored.warnings[1]!, /3 damaged progress updates/);
});

test('restoration rejects forged deadlines and duplicate credit against one session', () => {
  const started = withSession();
  const finished = finishSession(started, started.sessions[0]!.id, 'yes', NOW + 600_000);
  const credited = addProgressEntry(finished, { goalId: finished.goals[0]!.id, sessionId: finished.sessions[0]!.id, amount: 1 }, NOW + 600_001);
  const corrupt = {
    ...credited,
    sessions: [...credited.sessions, { ...credited.sessions[0]!, id: 'forged', endsAt: NOW + 999_999 }],
    entries: [...credited.entries, { ...credited.entries[0]!, id: 'double-credit' }],
  };
  const restored = validateAndRestoreData(corrupt);
  assert.equal(restored.data.sessions.length, 1);
  assert.equal(restored.data.entries.length, 1);
  assert.equal(restored.warnings.length, 2);
});

test('restoration resolves overlapping active sessions with an explicit notice and no credit', () => {
  const started = withSession();
  const corrupt = { ...started, sessions: [started.sessions[0]!, { ...started.sessions[0]!, id: 'newer-session', startedAt: NOW + 30_000, endsAt: NOW + 630_000 }] };
  const restored = validateAndRestoreData(corrupt);
  assert.equal(restored.data.sessions.filter((session) => session.status === 'active').length, 1);
  assert.equal(restored.data.sessions[0]!.status, 'ended-early');
  assert.equal(restored.data.sessions[0]!.endedAt, NOW + 30_000);
  assert.equal(restored.data.entries.length, 0);
  assert.match(restored.warnings[0]!, /Overlapping active sessions/);
});

test('invalid and backwards timestamps cannot create impossible transitions', () => {
  const data = withSession();
  assert.throws(() => createGoal(initialData(), goalInput, NaN), /Time is invalid/);
  assert.throws(() => updateGoal(data, data.goals[0]!.id, { title: 'Test' }, NOW - 1), /earlier/);
  assert.throws(() => finishSession(data, data.sessions[0]!.id, 'yes', NOW - 1), /earlier/);
  assert.throws(() => addProgressEntry(data, { goalId: data.goals[0]!.id, amount: 1 }, NOW - 1), /earlier/);
  assert.throws(() => reconcileSession(data, Infinity), /Time is invalid/);
});
