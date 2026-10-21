import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getGoalProgress, validateGoalInput } from '../domain/model';
import type { AppData, FocusSession, Goal, GoalInput, GoalUnit, ProgressEntry } from '../domain/types';
import { AppText, Chip, EmptyState, Field, PaperCard, PrimaryButton, TextButton } from '../ui/primitives';
import { colors, radii, space } from '../ui/theme';

const UNITS: readonly GoalUnit[] = ['sessions', 'pages', 'minutes'];
const numberLabel = (value: number) => value.toLocaleString();
const unitLabel = (unit: GoalUnit, amount: number) => amount === 1 ? unit.slice(0, -1) : unit;
const messageFor = (error: unknown) => error instanceof Error ? error.message : 'That could not be saved. Please try again.';

function ErrorMessage({ message }: { message: string }) {
  return message ? <AppText accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{message}</AppText> : null;
}

function ProgressBar({ total, target, percentage }: { total: number; target: number | null; percentage: number | null }) {
  if (target === null || percentage === null) return null;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Goal progress"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(percentage), text: `${numberLabel(total)} of ${numberLabel(target)}` }}
      style={styles.progressTrack}
    >
      <View style={[styles.progressFill, { width: `${percentage}%` }]} />
    </View>
  );
}

function GoalCard({ data, goal, onPress }: { data: AppData; goal: Goal; onPress: () => void }) {
  const progress = getGoalProgress(data, goal.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${goal.title}. ${numberLabel(progress.total)} ${goal.unit} recorded. ${goal.status}. Open goal.`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <PaperCard tone={goal.status === 'active' ? 'lime' : 'paper'} style={styles.goalCard}>
        <View style={styles.cardMeta}>
          <AppText variant="caption" style={styles.eyebrow}>{goal.status === 'paused' ? 'ON PAUSE' : goal.status === 'archived' ? 'ARCHIVED' : 'YOUR NEXT CHAPTER'}</AppText>
          <AppText accessible={false} style={styles.arrow}>↗</AppText>
        </View>
        <AppText variant="heading" style={styles.goalTitle}>{goal.title}</AppText>
        <View style={styles.progressSummary}>
          <AppText variant="title" style={styles.progressNumber}>{numberLabel(progress.total)}</AppText>
          <AppText variant="caption" style={styles.progressUnit}>{progress.target === null ? `${goal.unit} recorded` : `of ${numberLabel(progress.target)} ${goal.unit}`}</AppText>
        </View>
        <ProgressBar {...progress} />
        <AppText variant="caption">Confirmed by you</AppText>
        {goal.nextStep ? <View style={styles.nextStepRow}><AppText variant="caption" style={styles.nextStepLabel}>NEXT</AppText><AppText style={styles.nextStepText}>{goal.nextStep}</AppText></View> : null}
      </PaperCard>
    </Pressable>
  );
}

export function GoalsScreen({ data, onOpen, onAdd }: {
  data: AppData;
  onOpen: (goal: Goal) => void;
  onAdd: () => void;
}) {
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const goals = data.goals.filter((goal) => tab === 'archived' ? goal.status === 'archived' : goal.status !== 'archived');
  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.eyebrow}>A LITTLE LESS SCROLL. A LITTLE MORE YOU.</AppText>
        <AppText variant="title" accessibilityRole="header">Make room for{ '\n' }your thing.</AppText>
        <AppText style={styles.muted}>A book. A skill. A fresh start. Give the things you care about a place to grow.</AppText>
      </View>
      <PrimaryButton onPress={onAdd} label="＋  Add a goal" />
      <View style={styles.chips}>
        <Chip selected={tab === 'active'} onPress={() => setTab('active')} label={`Active (${data.goals.filter((goal) => goal.status !== 'archived').length})`} />
        <Chip selected={tab === 'archived'} onPress={() => setTab('archived')} label={`Archived (${data.goals.filter((goal) => goal.status === 'archived').length})`} />
      </View>
      {goals.length ? goals.map((goal) => <GoalCard key={goal.id} data={data} goal={goal} onPress={() => onOpen(goal)} />) : (
        <EmptyState
          title={tab === 'archived' ? 'Nothing tucked away.' : 'Start with something small.'}
          description={tab === 'archived' ? 'Goals you archive will live here. Your progress stays with them.' : 'What would you like to make time for? One goal is a good beginning.'}
        >
          {tab === 'active' ? <TextButton label="Create your first goal" onPress={onAdd} /> : null}
        </EmptyState>
      )}
    </View>
  );
}

export function GoalFormScreen({ goal, hasEntries, onSave, onCancel }: {
  goal?: Goal;
  hasEntries: boolean;
  onSave: (input: GoalInput) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [nextStep, setNextStep] = useState(goal?.nextStep ?? '');
  const [target, setTarget] = useState(goal?.target === null || goal?.target === undefined ? '' : String(goal.target));
  const [unit, setUnit] = useState<GoalUnit>(goal?.unit ?? 'sessions');
  const [error, setError] = useState('');
  const save = () => {
    setError('');
    try {
      const trimmedTarget = target.trim();
      if (trimmedTarget && !/^\d+$/.test(trimmedTarget)) throw new Error('Target must be a whole number from 1 to 1,000,000, or left blank.');
      const input = validateGoalInput({ title, nextStep, target: trimmedTarget ? Number(trimmedTarget) : null, unit });
      onSave(input);
    } catch (caught) {
      setError(messageFor(caught));
    }
  };
  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.eyebrow}>{goal ? 'ROOM TO CHANGE' : 'SOMETHING TO COME BACK TO'}</AppText>
        <AppText variant="title" accessibilityRole="header">{goal ? 'Shape your goal.' : 'What’s your thing?'}</AppText>
        <AppText style={styles.muted}>Choose something that matters to you. Small counts.</AppText>
      </View>
      <Field label="Your goal" value={title} onChangeText={setTitle} placeholder="Read the book on my shelf" maxLength={80} helperText={`${title.length}/80 characters`} autoCapitalize="sentences" returnKeyType="next" />
      <Field label="One small next step (optional)" value={nextStep} onChangeText={setNextStep} placeholder="Open the book and read one page" maxLength={120} helperText={`${nextStep.length}/120 characters · Make it easy to begin.`} multiline autoCapitalize="sentences" />
      <View style={styles.fieldGroup}>
        <AppText variant="label">How will you track it?</AppText>
        <View style={styles.chips}>
          {UNITS.map((value) => <Chip key={value} selected={unit === value} disabled={hasEntries} onPress={() => setUnit(value)} label={value.charAt(0).toUpperCase() + value.slice(1)} />)}
        </View>
        <AppText variant="caption">{hasEntries ? 'This unit stays fixed because you have recorded progress. Create a new goal to use a different unit.' : 'You’ll confirm your own progress after doing the activity.'}</AppText>
      </View>
      <Field label={`Target in ${unit} (optional)`} value={target} onChangeText={setTarget} placeholder="Leave blank for an open-ended goal" keyboardType="number-pad" maxLength={7} helperText="A whole number from 1 to 1,000,000. No deadline needed." />
      <ErrorMessage message={error} />
      <PrimaryButton onPress={save} label={goal ? 'Save changes' : 'Make room for it'} />
      <TextButton onPress={onCancel} label="Cancel" />
    </View>
  );
}

export function GoalDetailScreen({ data, goal, onStart, onRecord, onEdit, onTogglePause, onArchive, onEditEntry, onRemoveEntry }: {
  data: AppData;
  goal: Goal;
  onStart: () => void;
  onRecord: () => void;
  onEdit: () => void;
  onTogglePause: () => void;
  onArchive: () => void;
  onEditEntry: (entry: ProgressEntry) => void;
  onRemoveEntry: (entry: ProgressEntry) => void;
}) {
  const progress = getGoalProgress(data, goal.id);
  const entries = progress.entries.slice(0, 10);
  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.eyebrow}>{goal.status === 'archived' ? 'ARCHIVED GOAL' : goal.status === 'paused' ? 'TAKING A BREATHER' : 'YOUR NEXT CHAPTER'}</AppText>
        <AppText variant="title" accessibilityRole="header">{goal.title}</AppText>
      </View>
      <PaperCard tone="lime" style={styles.progressCard}>
        <AppText variant="caption" style={styles.eyebrow}>PROGRESS YOU CONFIRMED</AppText>
        <View style={styles.progressSummary}>
          <AppText variant="hero" style={styles.detailNumber}>{numberLabel(progress.total)}</AppText>
          <AppText style={styles.progressUnit}>{progress.target === null ? unitLabel(goal.unit, progress.total) : `/ ${numberLabel(progress.target)} ${goal.unit}`}</AppText>
        </View>
        <ProgressBar {...progress} />
        <AppText variant="caption">{progress.target !== null && progress.total >= progress.target ? 'You reached your target. Every step stays part of your story.' : progress.target === null ? 'An open-ended goal. Keep going at your own pace.' : 'One step at a time. Every bit you record counts.'}</AppText>
      </PaperCard>
      <PaperCard style={styles.nextActionCard}>
        <AppText variant="caption" style={styles.eyebrow}>YOUR NEXT SMALL STEP</AppText>
        <AppText variant="heading">{goal.nextStep || 'Choose one small thing you can do now.'}</AppText>
        {goal.status === 'active' ? <PrimaryButton onPress={onStart} label="Make time for this  ↗" /> : <PrimaryButton onPress={onTogglePause} label={goal.status === 'archived' ? 'Restore this goal' : 'Resume this goal'} />}
      </PaperCard>
      {goal.status !== 'archived' ? <TextButton onPress={onRecord} label="＋  Record progress" /> : <AppText variant="caption">Restore this goal to add progress or start a focus session.</AppText>}
      <View style={styles.sectionHeader}>
        <AppText variant="heading" accessibilityRole="header">Little steps, logged.</AppText>
        <AppText variant="caption">{progress.entries.length} {progress.entries.length === 1 ? 'update' : 'updates'}</AppText>
      </View>
      {entries.length ? entries.map((entry) => (
        <PaperCard key={entry.id} style={styles.entryCard}>
          <View style={styles.entryTop}>
            <AppText variant="heading">+{numberLabel(entry.amount)} {unitLabel(entry.unit, entry.amount)}</AppText>
            <AppText variant="caption">{new Date(entry.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</AppText>
          </View>
          <AppText variant="caption">{entry.sessionId ? 'Confirmed after a focus session' : 'Added by you'}</AppText>
          <View style={styles.entryActions}>
            <TextButton label="Edit" accessibilityLabel={`Edit progress of ${entry.amount} ${entry.unit}`} onPress={() => onEditEntry(entry)} />
            <TextButton label="Remove" accessibilityLabel={`Remove progress of ${entry.amount} ${entry.unit}`} onPress={() => onRemoveEntry(entry)} />
          </View>
        </PaperCard>
      )) : <EmptyState title="Your first step is waiting." description="When you’ve done something, record it here. A timer never adds progress on its own." />}
      {progress.entries.length > 10 ? <AppText variant="caption">Showing your 10 most recent updates.</AppText> : null}
      <View style={styles.management}>
        <TextButton onPress={onEdit} label="Edit goal" />
        {goal.status !== 'archived' ? <TextButton onPress={onTogglePause} label={goal.status === 'paused' ? 'Resume goal' : 'Pause goal'} /> : null}
        {goal.status !== 'archived' ? <TextButton onPress={onArchive} label="Archive goal" /> : null}
      </View>
    </View>
  );
}

export function ProgressEntryScreen({ goal, entry, session, onSave, onSkip }: {
  goal: Goal;
  entry?: ProgressEntry;
  session?: FocusSession;
  onSave: (amount: number) => void;
  onSkip: () => void;
}) {
  const [amount, setAmount] = useState(entry ? String(entry.amount) : goal.unit === 'sessions' ? '1' : '');
  const [error, setError] = useState('');
  const save = () => {
    setError('');
    try {
      const text = amount.trim();
      const value = Number(text);
      if (!/^\d+$/.test(text) || !Number.isInteger(value) || value < 1 || value > 1_000_000) throw new Error('Enter a whole number from 1 to 1,000,000.');
      onSave(value);
    } catch (caught) {
      setError(messageFor(caught));
    }
  };
  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.eyebrow}>{entry ? 'MAKE IT ACCURATE' : 'THE REAL THING COUNTS'}</AppText>
        <AppText variant="title" accessibilityRole="header">{entry ? 'Edit your update.' : 'What did you do?'}</AppText>
        <AppText style={styles.muted}>Progress is what you actually did. Confirm the amount that feels accurate.</AppText>
      </View>
      <PaperCard tone="lime" style={styles.nextActionCard}>
        <AppText variant="caption" style={styles.eyebrow}>FOR YOUR GOAL</AppText>
        <AppText variant="heading">{goal.title}</AppText>
        {session ? <AppText variant="caption">From your focus session. The timer doesn’t add goal progress automatically.</AppText> : null}
      </PaperCard>
      <Field label={`How many ${goal.unit} did you complete?`} value={amount} onChangeText={setAmount} keyboardType="number-pad" maxLength={7} placeholder={goal.unit === 'sessions' ? '1' : `Number of ${goal.unit}`} helperText="Enter a whole number from 1 to 1,000,000." autoFocus />
      <ErrorMessage message={error} />
      <PrimaryButton label={entry ? 'Save update' : 'Confirm progress'} onPress={save} />
      <TextButton label={entry ? 'Cancel' : 'Skip for now'} onPress={onSkip} />
      {!entry ? <AppText variant="caption" style={styles.centered}>No update is okay too. You can add one later.</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  intro: { gap: space.sm, paddingBottom: space.xs },
  eyebrow: { fontWeight: '700', letterSpacing: 1.05, fontSize: 11, lineHeight: 17, color: colors.deepGreen },
  muted: { color: colors.muted },
  chips: { flexDirection: 'row', gap: space.xs, flexWrap: 'wrap' },
  fieldGroup: { gap: space.sm },
  goalCard: { gap: space.sm, borderColor: colors.ink, borderWidth: 1, borderBottomWidth: 3 },
  cardMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  arrow: { fontSize: 24, lineHeight: 28 },
  goalTitle: { fontSize: 27, lineHeight: 32, letterSpacing: -0.9 },
  progressSummary: { flexDirection: 'row', gap: space.xs, alignItems: 'baseline', flexWrap: 'wrap', paddingTop: space.xs },
  progressNumber: { fontSize: 36, lineHeight: 42 },
  progressUnit: { color: colors.muted, flexShrink: 1 },
  progressTrack: { height: 8, borderRadius: radii.pill, backgroundColor: colors.paper, overflow: 'hidden', marginVertical: space.xxs },
  progressFill: { backgroundColor: colors.deepGreen, height: '100%', borderRadius: radii.pill },
  nextStepRow: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: space.xs, paddingTop: space.md, gap: space.xxs },
  nextStepLabel: { fontWeight: '700', letterSpacing: 1, fontSize: 10 },
  nextStepText: { fontSize: 15, lineHeight: 22 },
  pressed: { opacity: 0.78, transform: [{ translateY: 1 }] },
  error: { color: colors.ink, fontWeight: '600' },
  progressCard: { gap: space.sm, borderColor: colors.ink, borderBottomWidth: 3 },
  detailNumber: { fontSize: 62, lineHeight: 68 },
  nextActionCard: { gap: space.md },
  sectionHeader: { gap: space.xxs, paddingTop: space.sm },
  entryCard: { gap: space.xxs, padding: space.md },
  entryTop: { gap: space.xxs },
  entryActions: { flexDirection: 'row', gap: space.md, paddingTop: space.xxs },
  management: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md, gap: space.xxs },
  centered: { textAlign: 'center' },
});
