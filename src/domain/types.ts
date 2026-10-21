export type GoalUnit = 'sessions' | 'pages' | 'minutes';
export type GoalStatus = 'active' | 'paused' | 'archived';
export type ActivityCategory = 'create' | 'learn' | 'move' | 'connect' | 'rest';
export type Reflection = 'yes' | 'some' | 'no' | 'skipped';

export interface Goal {
  id: string;
  title: string;
  nextStep: string;
  target: number | null;
  unit: GoalUnit;
  status: GoalStatus;
  createdAt: number;
  updatedAt: number;
}

export interface GoalInput {
  title: string;
  nextStep: string;
  target: number | null;
  unit: GoalUnit;
}

export type GoalUpdate = Partial<GoalInput & { status: GoalStatus }>;
export type GoalPatch = GoalUpdate;

export interface ProgressEntry {
  id: string;
  goalId: string;
  amount: number;
  unit: GoalUnit;
  createdAt: number;
  sessionId?: string;
}

export interface ProgressInput {
  goalId: string;
  amount: number;
  sessionId?: string;
}

export interface Activity {
  id: string;
  title: string;
  firstStep: string;
  description: string;
  category: ActivityCategory;
  minutes: number;
  icon: string;
}

export interface FocusSession {
  id: string;
  goalId?: string;
  activityId?: string;
  title: string;
  firstStep: string;
  unitSnapshot?: GoalUnit;
  startedAt: number;
  endsAt: number;
  plannedMinutes: number;
  endedAt?: number;
  status: 'active' | 'completed' | 'ended-early';
  reflection?: Reflection;
}

export interface SessionInput {
  goalId?: string;
  activityId?: string;
  title: string;
  firstStep: string;
  plannedMinutes: number;
}

export interface AppData {
  schemaVersion: 1;
  goals: Goal[];
  entries: ProgressEntry[];
  sessions: FocusSession[];
  onboardingComplete: boolean;
}

export interface GoalProgress {
  total: number;
  target: number | null;
  percentage: number | null;
  entries: ProgressEntry[];
}

/** Warnings must be surfaced before recovered data replaces persisted data. */
export interface RestoreResult {
  data: AppData;
  warnings: string[];
}
