import { validateAndRestoreData } from './model';
import type { AppData, FocusSession } from './types';

export const BACKUP_APP = 'elsewhere';
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const MAX_TIMESTAMP = 8_640_000_000_000_000;

/** Version 1 stores export time as Unix milliseconds, independently of app schemaVersion. */
export interface BackupEnvelope {
  app: typeof BACKUP_APP;
  formatVersion: typeof BACKUP_FORMAT_VERSION;
  exportedAt: number;
  data: AppData;
}

export interface BackupImportPreview {
  data: AppData;
  exportedAt: number;
  counts: { goals: number; entries: number; sessions: number };
  activeSessionsClosed: number;
}

const DATA_KEYS = ['schemaVersion', 'goals', 'entries', 'sessions', 'onboardingComplete'];
const GOAL_KEYS = ['id', 'title', 'nextStep', 'target', 'unit', 'status', 'createdAt', 'updatedAt'];
const ENTRY_KEYS = ['id', 'goalId', 'amount', 'unit', 'createdAt', 'sessionId'];
const SESSION_KEYS = ['id', 'goalId', 'activityId', 'title', 'firstStep', 'unitSnapshot', 'startedAt', 'endsAt', 'plannedMinutes', 'endedAt', 'status', 'reflection'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function knownFields(value: unknown, keys: readonly string[]): void {
  if (isRecord(value) && Object.keys(value).some(key => !keys.includes(key))) {
    throw new Error('This backup contains unsupported fields. Use a compatible version of Elsewhere.');
  }
}

function exportTime(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > MAX_TIMESTAMP) {
    throw new Error('This backup has an invalid export date.');
  }
  return value;
}

/** Counts UTF-8 bytes without depending on Buffer or TextEncoder in the native runtime. */
export function backupByteLength(text: string): number {
  let bytes = 0;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length && text.charCodeAt(index + 1) >= 0xdc00 && text.charCodeAt(index + 1) <= 0xdfff) {
      bytes += 4;
      index += 1;
    } else bytes += 3;
  }
  return bytes;
}

function assertSize(text: string): void {
  // Each UTF-16 code unit needs at least one UTF-8 byte. Reject very large input
  // before walking it or parsing JSON; the byte check also covers Unicode text.
  if (text.length > MAX_BACKUP_BYTES || backupByteLength(text) > MAX_BACKUP_BYTES) {
    throw new Error('This backup is larger than the 5 MB limit. Nothing has been imported.');
  }
}

function strictData(value: unknown): AppData {
  knownFields(value, DATA_KEYS);
  if (isRecord(value)) {
    for (const [key, fields] of [['goals', GOAL_KEYS], ['entries', ENTRY_KEYS], ['sessions', SESSION_KEYS]] as const) {
      const records = value[key];
      if (Array.isArray(records)) for (const record of records) knownFields(record, fields);
    }
  }
  const restored = validateAndRestoreData(value);
  // Storage recovery can salvage individual records. A user-selected backup
  // must be complete: never replace their data with a partial recovery.
  if (restored.warnings.length) throw new Error('This backup contains invalid or conflicting records. Nothing has been imported.');
  return restored.data;
}

/** Captures a normalized snapshot; it does not change the app or stop its timer. */
export function serializeBackup(data: AppData, exportedAt = Date.now()): string {
  const envelope: BackupEnvelope = {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: exportTime(exportedAt),
    data: strictData(data),
  };
  const serialized = JSON.stringify(envelope, null, 2);
  assertSize(serialized);
  return serialized;
}

/**
 * Returns a replacement preview only; persistence requires a separate explicit
 * confirmation. A backed-up timer never starts running on the receiving device.
 * Its history ends at export time, bounded to its start/deadline, with no credit.
 */
export function parseBackup(text: string): BackupImportPreview {
  if (typeof text !== 'string') throw new Error('Choose an Elsewhere JSON backup.');
  assertSize(text);
  let envelope: unknown;
  try {
    envelope = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('This file is not a readable JSON backup. Nothing has been imported.');
  }
  if (!isRecord(envelope) || envelope.app !== BACKUP_APP) throw new Error('This file is not an Elsewhere backup.');
  if (envelope.formatVersion !== BACKUP_FORMAT_VERSION) throw new Error('This backup version is not supported. Use a compatible version of Elsewhere.');
  knownFields(envelope, ['app', 'formatVersion', 'exportedAt', 'data']);
  const exportedAt = exportTime(envelope.exportedAt);
  const restored = strictData(envelope.data);
  let activeSessionsClosed = 0;
  const sessions = restored.sessions.map((session): FocusSession => {
    if (session.status !== 'active') return session;
    activeSessionsClosed += 1;
    const endedAt = Math.max(session.startedAt, Math.min(exportedAt, session.endsAt));
    return { ...session, status: endedAt === session.endsAt ? 'completed' : 'ended-early', endedAt };
  });
  const data = { ...restored, sessions };
  return {
    data,
    exportedAt,
    counts: { goals: data.goals.length, entries: data.entries.length, sessions: data.sessions.length },
    activeSessionsClosed,
  };
}
