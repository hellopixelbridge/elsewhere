import type {
  AppData, FocusSession, Goal, GoalInput, GoalProgress, GoalStatus, GoalUnit,
  GoalUpdate, ProgressEntry, ProgressInput, Reflection, RestoreResult, SessionInput,
} from './types';

export type { GoalInput, GoalPatch, GoalUpdate, ProgressInput, SessionInput } from './types';

const MAX_AMOUNT = 1_000_000;
const MAX_TIMESTAMP = 8_640_000_000_000_000;
const MAX_RECORDS = 10_000;
const UNITS: readonly GoalUnit[] = ['sessions', 'pages', 'minutes'];
const GOAL_STATUSES: readonly GoalStatus[] = ['active', 'paused', 'archived'];
const REFLECTIONS: readonly Reflection[] = ['yes', 'some', 'no', 'skipped'];
let idSequence = 0;

function makeId(prefix: string, now: number): string {
  idSequence = (idSequence + 1) % 1_000_000;
  return `${prefix}-${now.toString(36)}-${idSequence.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, label: string, max: number, required = true): string {
  if (typeof value !== 'string') throw new Error(`${label} must be text.`);
  const text = value.trim();
  if (required && !text) throw new Error(`${label} is required.`);
  if (text.length > max) throw new Error(`${label} must be ${max} characters or fewer.`);
  return text;
}

function positiveAmount(value: unknown, label = 'Progress'): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_AMOUNT) {
    throw new Error(`${label} must be a whole number from 1 to 1,000,000.`);
  }
  return value;
}

function timestamp(value: unknown, label = 'Time'): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > MAX_TIMESTAMP) {
    throw new Error(`${label} is invalid.`);
  }
  return value;
}

function unit(value: unknown): GoalUnit {
  if (!UNITS.includes(value as GoalUnit)) throw new Error('Choose sessions, pages, or minutes.');
  return value as GoalUnit;
}

function goalStatus(value: unknown): GoalStatus {
  if (!GOAL_STATUSES.includes(value as GoalStatus)) throw new Error('Choose an active, paused, or archived goal.');
  return value as GoalStatus;
}

function reflectionValue(value: unknown): Reflection {
  if (!REFLECTIONS.includes(value as Reflection)) throw new Error('Choose a valid reflection.');
  return value as Reflection;
}

function recordId(value: unknown, label = 'Record ID'): string {
  const id = cleanText(value, label, 160);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(id)) throw new Error(`${label} is invalid.`);
  return id;
}

function findGoal(data: AppData, goalId: string): Goal {
  const goal = data.goals.find((item) => item.id === goalId);
  if (!goal) throw new Error('This goal could not be found.');
  return goal;
}

function sessionMinutes(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 180) {
    throw new Error('Choose a focus time from 1 to 180 whole minutes.');
  }
  return value;
}

export function initialData(): AppData {
  return { schemaVersion: 1, goals: [], entries: [], sessions: [], onboardingComplete: false };
}

/** Returns trimmed, validated values. Optional targets remain null, including for open-ended goals. */
export function validateGoalInput(input: GoalInput): GoalInput {
  if (!isRecord(input)) throw new Error('Enter a goal.');
  return {
    title: cleanText(input.title, 'Goal title', 80),
    nextStep: cleanText(input.nextStep, 'Next step', 120, false),
    target: input.target === null ? null : positiveAmount(input.target, 'Target'),
    unit: unit(input.unit),
  };
}

export function createGoal(data: AppData, input: GoalInput, now = Date.now()): AppData {
  const values = validateGoalInput(input);
  timestamp(now);
  if (data.goals.length >= MAX_RECORDS) throw new Error('There are too many goals to save another.');
  const goal: Goal = { ...values, id: makeId('goal', now), status: 'active', createdAt: now, updatedAt: now };
  return { ...data, goals: [...data.goals, goal] };
}

export function updateGoal(data: AppData, goalId: string, patch: GoalUpdate, now = Date.now()): AppData {
  const previous = findGoal(data, goalId);
  if (!isRecord(patch)) throw new Error('Enter a goal update.');
  const values = validateGoalInput({ ...previous, ...patch });
  const status = patch.status === undefined ? previous.status : goalStatus(patch.status);
  timestamp(now);
  if (now < previous.createdAt) throw new Error('Goal update time is earlier than its creation.');
  if (values.unit !== previous.unit && data.entries.some((entry) => entry.goalId === goalId)) {
    throw new Error('Keep the same unit for a goal with progress. Create a new goal to track a different unit.');
  }
  if (values.unit !== previous.unit && data.sessions.some((session) => session.goalId === goalId && session.status === 'active')) {
    throw new Error('Finish the active focus session before changing this goal’s unit.');
  }
  return { ...data, goals: data.goals.map((goal) => goal.id === goalId ? { ...goal, ...values, status, updatedAt: now } : goal) };
}

function validateSessionCredit(data: AppData, goal: Goal, sessionId: string, excludeEntryId?: string): void {
  const session = data.sessions.find((item) => item.id === sessionId);
  if (!session || session.goalId !== goal.id) throw new Error('This focus session does not belong to the goal.');
  if (session.status === 'active') throw new Error('Finish the focus session before recording its progress.');
  if (session.unitSnapshot !== goal.unit) throw new Error('The goal’s unit changed since this session. Add a manual update in the current unit.');
  if (data.entries.some((entry) => entry.sessionId === sessionId && entry.id !== excludeEntryId)) {
    throw new Error('This session already has a progress update. Edit that update to correct it.');
  }
}

export function addProgressEntry(data: AppData, input: ProgressInput, now = Date.now()): AppData {
  if (!isRecord(input)) throw new Error('Enter a progress update.');
  const goal = findGoal(data, input.goalId);
  if (goal.status === 'archived') throw new Error('Restore this goal before adding progress.');
  const amount = positiveAmount(input.amount);
  timestamp(now);
  if (now < goal.createdAt) throw new Error('Progress time is earlier than the goal.');
  if (data.entries.length >= MAX_RECORDS) throw new Error('There are too many progress updates to save another.');
  if (input.sessionId !== undefined) {
    validateSessionCredit(data, goal, recordId(input.sessionId, 'Session ID'));
    const session = data.sessions.find((item) => item.id === input.sessionId)!;
    if (now < session.endedAt!) throw new Error('Progress time is earlier than the session’s finish.');
  }
  const entry: ProgressEntry = {
    id: makeId('entry', now), goalId: goal.id, amount, unit: goal.unit, createdAt: now,
    ...(input.sessionId === undefined ? {} : { sessionId: input.sessionId }),
  };
  return { ...data, entries: [...data.entries, entry] };
}

export function editProgressEntry(data: AppData, entryId: string, amount: number): AppData {
  const previous = data.entries.find((entry) => entry.id === entryId);
  if (!previous) throw new Error('This progress update could not be found.');
  positiveAmount(amount);
  return { ...data, entries: data.entries.map((entry) => entry.id === entryId ? { ...entry, amount } : entry) };
}

export function removeProgressEntry(data: AppData, entryId: string): AppData {
  if (!data.entries.some((entry) => entry.id === entryId)) throw new Error('This progress update could not be found.');
  return { ...data, entries: data.entries.filter((entry) => entry.id !== entryId) };
}

export function getGoalProgress(data: AppData, goalId: string): GoalProgress {
  const goal = findGoal(data, goalId);
  const entries = data.entries.filter((entry) => entry.goalId === goalId).sort((a, b) => b.createdAt - a.createdAt);
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  return { total, target: goal.target, percentage: goal.target === null ? null : Math.min(100, total / goal.target * 100), entries };
}

export function startSession(data: AppData, input: SessionInput, now = Date.now()): AppData {
  if (!isRecord(input)) throw new Error('Choose something to focus on.');
  timestamp(now);
  const reconciled = reconcileSession(data, now);
  if (reconciled.sessions.some((session) => session.status === 'active')) throw new Error('Finish the current focus session before starting another.');
  if (reconciled.sessions.length >= MAX_RECORDS) throw new Error('There are too many sessions to save another.');
  const plannedMinutes = sessionMinutes(input.plannedMinutes);
  const title = cleanText(input.title, 'Session title', 80);
  const firstStep = cleanText(input.firstStep, 'First step', 120, false);
  const goal = input.goalId === undefined ? undefined : findGoal(data, input.goalId);
  if (goal && goal.status !== 'active') throw new Error('Resume this goal before starting a focus session.');
  if (goal && now < goal.createdAt) throw new Error('Session time is earlier than the goal.');
  const endsAt = timestamp(now + plannedMinutes * 60_000);
  const session: FocusSession = {
    id: makeId('session', now), title, firstStep, plannedMinutes, startedAt: now, endsAt, status: 'active',
    ...(goal ? { goalId: goal.id, unitSnapshot: goal.unit } : {}),
    ...(input.activityId === undefined ? {} : { activityId: recordId(input.activityId, 'Activity ID') }),
  };
  return { ...reconciled, sessions: [...reconciled.sessions, session] };
}

/** Finishing time never implies that the user completed their planned activity. */
export function finishSession(data: AppData, sessionId: string, reflection?: Reflection, now = Date.now()): AppData {
  const previous = data.sessions.find((session) => session.id === sessionId);
  if (!previous) throw new Error('This focus session could not be found.');
  timestamp(now);
  if (now < previous.startedAt) throw new Error('Session finish time is earlier than its start.');
  if (reflection !== undefined) reflectionValue(reflection);
  const next: FocusSession = previous.status === 'active'
    ? { ...previous, status: now >= previous.endsAt ? 'completed' : 'ended-early', endedAt: Math.min(now, previous.endsAt) }
    : { ...previous };
  if (reflection !== undefined) next.reflection = reflection;
  return { ...data, sessions: data.sessions.map((session) => session.id === sessionId ? next : session) };
}

/** Use on app resume and periodically while visible. Deadlines survive background suspension. */
export function reconcileSession(data: AppData, now = Date.now()): AppData {
  timestamp(now);
  let changed = false;
  const sessions = data.sessions.map((session): FocusSession => {
    if (session.status !== 'active' || now < session.endsAt) return session;
    changed = true;
    return { ...session, status: 'completed', endedAt: session.endsAt };
  });
  return changed ? { ...data, sessions } : data;
}

export function remainingMs(session: FocusSession, now = Date.now()): number {
  timestamp(now);
  return session.status === 'active' ? Math.max(0, session.endsAt - now) : 0;
}

function restoreGoal(value: unknown): Goal {
  if (!isRecord(value)) throw new Error('Invalid goal.');
  const values = validateGoalInput(value as unknown as GoalInput);
  const createdAt = timestamp(value.createdAt);
  const updatedAt = timestamp(value.updatedAt);
  if (updatedAt < createdAt) throw new Error('Invalid goal dates.');
  return { ...values, id: recordId(value.id), status: goalStatus(value.status), createdAt, updatedAt };
}

function restoreSession(value: unknown, goals: Goal[]): FocusSession {
  if (!isRecord(value)) throw new Error('Invalid session.');
  const startedAt = timestamp(value.startedAt);
  const endsAt = timestamp(value.endsAt);
  const plannedMinutes = sessionMinutes(value.plannedMinutes);
  if (endsAt !== startedAt + plannedMinutes * 60_000) throw new Error('Invalid session deadline.');
  if (value.status !== 'active' && value.status !== 'completed' && value.status !== 'ended-early') throw new Error('Invalid session status.');
  const session: FocusSession = {
    id: recordId(value.id), title: cleanText(value.title, 'Session title', 80),
    firstStep: cleanText(value.firstStep, 'First step', 120, false), startedAt, endsAt, plannedMinutes, status: value.status,
  };
  if (value.goalId !== undefined) {
    session.goalId = recordId(value.goalId, 'Goal ID');
    const goal = goals.find((item) => item.id === session.goalId);
    if (!goal || startedAt < goal.createdAt) throw new Error('Session goal is missing or invalid.');
    session.unitSnapshot = unit(value.unitSnapshot);
    if (session.status === 'active' && session.unitSnapshot !== goal.unit) throw new Error('Active session unit no longer matches the goal.');
  } else if (value.unitSnapshot !== undefined) {
    throw new Error('Session unit has no associated goal.');
  }
  if (value.activityId !== undefined) session.activityId = recordId(value.activityId, 'Activity ID');
  if (value.status === 'active') {
    if (value.endedAt !== undefined || value.reflection !== undefined) throw new Error('Active session has already ended.');
  } else {
    session.endedAt = timestamp(value.endedAt);
    if (session.endedAt < startedAt || session.endedAt > endsAt) throw new Error('Invalid session finish time.');
    if (value.status === 'completed' && session.endedAt !== endsAt) throw new Error('Completed session has an invalid finish time.');
    if (value.status === 'ended-early' && session.endedAt >= endsAt) throw new Error('Early session has an invalid finish time.');
    if (value.reflection !== undefined) session.reflection = reflectionValue(value.reflection);
  }
  return session;
}

function restoreEntry(value: unknown, data: AppData): ProgressEntry {
  if (!isRecord(value)) throw new Error('Invalid progress update.');
  const goalId = recordId(value.goalId, 'Goal ID');
  const goal = findGoal(data, goalId);
  const entry: ProgressEntry = {
    id: recordId(value.id), goalId, amount: positiveAmount(value.amount), unit: unit(value.unit), createdAt: timestamp(value.createdAt),
  };
  if (entry.unit !== goal.unit || entry.createdAt < goal.createdAt) throw new Error('Progress goal is invalid.');
  if (value.sessionId !== undefined) {
    entry.sessionId = recordId(value.sessionId, 'Session ID');
    validateSessionCredit(data, goal, entry.sessionId);
    const session = data.sessions.find((item) => item.id === entry.sessionId)!;
    if (entry.createdAt < session.endedAt!) throw new Error('Progress was recorded before the session ended.');
  }
  return entry;
}

/**
 * Accepts parsed JSON, validates every field, and salvages independent valid records.
 * An unreadable envelope throws so storage can retain the original file and offer recovery.
 * A partial recovery returns explicit warnings; the caller must display them.
 */
export function validateAndRestoreData(value: unknown): RestoreResult {
  if (!isRecord(value) || value.schemaVersion !== 1) throw new Error('Saved data has an unsupported or damaged format. Your original data has been kept.');
  if (!Array.isArray(value.goals) || !Array.isArray(value.entries) || !Array.isArray(value.sessions) || typeof value.onboardingComplete !== 'boolean') {
    throw new Error('Saved data is incomplete. Your original data has been kept.');
  }
  if ([value.goals, value.entries, value.sessions].some((records) => records.length > MAX_RECORDS)) {
    throw new Error('Saved data is too large to restore safely. Your original data has been kept.');
  }
  const data = initialData();
  data.onboardingComplete = value.onboardingComplete;
  const warnings: string[] = [];
  const usedIds = new Set<string>();
  const append = <T extends { id: string }>(records: unknown[], target: T[], parse: (record: unknown) => T, label: string): void => {
    let rejected = 0;
    for (const record of records) {
      try {
        const restored = parse(record);
        if (usedIds.has(restored.id)) throw new Error('Duplicate record ID.');
        target.push(restored);
        usedIds.add(restored.id);
      } catch {
        rejected += 1;
      }
    }
    if (rejected) warnings.push(`${rejected} damaged ${label}${rejected === 1 ? '' : 's'} could not be restored.`);
  };
  append(value.goals, data.goals, restoreGoal, 'goal');
  append(value.sessions, data.sessions, (record) => restoreSession(record, data.goals), 'session');
  // Multiple simultaneous active sessions cannot result from normal use. Preserve the
  // newest active session and end older ones at its start without claiming activity.
  const active = data.sessions.filter((session) => session.status === 'active').sort((a, b) => b.startedAt - a.startedAt);
  const latestActive = active[0];
  if (active.length > 1 && latestActive) {
    for (const previous of active.slice(1)) {
      const end = Math.min(previous.endsAt, latestActive.startedAt);
      previous.status = end >= previous.endsAt ? 'completed' : 'ended-early';
      previous.endedAt = end;
      previous.reflection = 'skipped';
    }
    warnings.push('Overlapping active sessions were closed. No progress was added.');
  }
  append(value.entries, data.entries, (record) => restoreEntry(record, data), 'progress update');
  return { data, warnings };
}
