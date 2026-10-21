import React, { useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { remainingMs } from '../domain/model';
import type { FocusSession, Reflection, SessionInput } from '../domain/types';
import { BookCollage } from '../ui/BookCollage';
import { AppText, Chip, Field, PaperCard, PrimaryButton, TextButton } from '../ui/primitives';
import { colors, radii, space } from '../ui/theme';

export interface SetupScreenProps {
  plan: SessionInput;
  onStart: (minutes: number) => void;
  onCancel: () => void;
}

export interface FocusScreenProps {
  session: FocusSession;
  now: number;
  onFinish: () => void;
  onLeave: () => void;
}

export interface ReflectionScreenProps {
  session: FocusSession;
  onAnswer: (answer: Reflection) => void;
}

const quickDurations: readonly number[] = [5, 10, 20];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Your session could not start. Please try again.';
}

function ProtectionNotice() {
  return (
    <PaperCard tone="card" style={styles.protectionCard}>
      <View style={styles.protectionTop}>
        <AppText variant="label" style={styles.protectionTitle}>App protection</AppText>
        <AppText variant="caption" style={styles.offLabel}>OFF</AppText>
      </View>
      <AppText style={styles.protectionCopy}>
        Protection is unavailable in this build. No apps will be blocked; your plan and timer still work.
      </AppText>
    </PaperCard>
  );
}

export function SetupScreen({ plan, onStart, onCancel }: SetupScreenProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<number | null>(
    quickDurations.includes(plan.plannedMinutes) ? plan.plannedMinutes : null,
  );
  const [customMinutes, setCustomMinutes] = useState(
    quickDurations.includes(plan.plannedMinutes) ? '' : String(plan.plannedMinutes),
  );
  const [durationError, setDurationError] = useState<string>();
  const [startError, setStartError] = useState<string>();

  function start() {
    setDurationError(undefined);
    setStartError(undefined);
    const raw = customMinutes.trim();
    const minutes = selectedMinutes ?? Number(raw);
    if ((selectedMinutes === null && !/^\d+$/.test(raw)) || !Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
      setDurationError('Choose a whole number from 1 to 180 minutes.');
      return;
    }
    try {
      onStart(minutes);
    } catch (error) {
      setStartError(errorMessage(error));
    }
  }

  function chooseDuration(minutes: number | null) {
    setSelectedMinutes(minutes);
    setDurationError(undefined);
    setStartError(undefined);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.kicker}>A SMALL PLAN</AppText>
        <AppText variant="hero" accessibilityRole="header" style={styles.headline}>{'Make a\nlittle room.'}</AppText>
        <AppText variant="accent" style={styles.accent}>For you.</AppText>
      </View>

      <PaperCard style={styles.planCard}>
        <AppText variant="caption" style={styles.kicker}>YOUR NEXT STEP</AppText>
        <AppText variant="heading">{plan.title}</AppText>
        {plan.firstStep ? <AppText style={styles.mutedCopy}>{plan.firstStep}</AppText> : null}
      </PaperCard>

      <View style={styles.durationSection}>
        <AppText variant="label">How much time feels right?</AppText>
        <View style={styles.durationChoices}>
          {quickDurations.map((minutes) => (
            <Chip
              key={minutes}
              selected={selectedMinutes === minutes}
              onPress={() => chooseDuration(minutes)}
              accessibilityLabel={`${minutes} minutes`}
            >
              {minutes} min
            </Chip>
          ))}
          <Chip selected={selectedMinutes === null} onPress={() => chooseDuration(null)}>Custom</Chip>
        </View>
        {selectedMinutes === null ? (
          <Field
            label="Minutes"
            value={customMinutes}
            onChangeText={(value) => { setCustomMinutes(value); setDurationError(undefined); setStartError(undefined); }}
            keyboardType="number-pad"
            returnKeyType="done"
            placeholder="e.g. 15"
            helperText="From 1 to 180 whole minutes."
            error={durationError}
            onSubmitEditing={start}
          />
        ) : durationError ? (
          <AppText variant="caption" accessibilityRole="alert" accessibilityLiveRegion="polite">{durationError}</AppText>
        ) : null}
      </View>

      <ProtectionNotice />

      <View style={styles.actions}>
        {startError ? <AppText accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.inlineError}>{startError}</AppText> : null}
        <PrimaryButton onPress={start}>Start my time ↗</PrimaryButton>
        <TextButton onPress={onCancel}>Change of plan? Go back</TextButton>
      </View>
    </View>
  );
}

function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}

function spokenTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  if (seconds === 0) return 'Your planned time has finished.';
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  const parts = [
    minutes ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` : '',
    remainder ? `${remainder} ${remainder === 1 ? 'second' : 'seconds'}` : '',
  ].filter(Boolean);
  return `${parts.join(' and ')} remaining.`;
}

export function FocusScreen({ session, now, onFinish, onLeave }: FocusScreenProps) {
  const remaining = remainingMs(session, Math.max(now, session.startedAt));
  const running = session.status === 'active' && remaining > 0;
  const endedEarly = session.status === 'ended-early';
  const status = running ? 'Session in progress' : endedEarly ? 'Finished for now' : 'Planned time finished';

  function checkTime() {
    AccessibilityInfo.announceForAccessibility(endedEarly ? 'You finished this session for now.' : spokenTime(remaining));
  }

  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.kicker}>THIS TIME IS YOURS</AppText>
        <AppText variant="hero" accessibilityRole="header" style={styles.headline}>
          {running ? 'Go be\nelsewhere.' : 'Finish at\nyour pace.'}
        </AppText>
        {!running ? <AppText style={styles.mutedCopy}>Check in only if you would like to.</AppText> : null}
      </View>

      <PaperCard tone="card" style={styles.focusCard}>
        <BookCollage compact style={styles.focusArt} />
        <AppText variant="heading" style={styles.centered}>{session.title}</AppText>
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppText style={styles.clock} accessibilityLiveRegion="none" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.55}>{clock(remaining)}</AppText>
        </View>
        <AppText variant="caption" style={styles.centered}>{session.plannedMinutes} {session.plannedMinutes === 1 ? 'minute' : 'minutes'} planned</AppText>
        <AppText variant="caption" accessibilityLiveRegion="polite" style={styles.status}>{status}</AppText>
        {running ? <TextButton onPress={checkTime} textStyle={styles.checkTimeText}>Check time remaining</TextButton> : null}
        {session.firstStep ? (
          <View style={styles.focusStep}>
            <AppText variant="caption" style={styles.kicker}>YOUR FIRST STEP</AppText>
            <AppText style={styles.centered}>{session.firstStep}</AppText>
          </View>
        ) : null}
      </PaperCard>

      <AppText variant="caption" style={styles.protectionFootnote}>App protection off · this timer does not block other apps.</AppText>

      <View style={styles.actions}>
        <PrimaryButton
          onPress={onFinish}
          accessibilityHint={running ? 'Finish before the planned end. A confirmation will follow.' : 'Choose whether to reflect on your activity.'}
        >
          {running ? 'End early' : 'Optional check-in'}
        </PrimaryButton>
        <TextButton onPress={onLeave}>Back to my day</TextButton>
        <AppText variant="caption" style={styles.centered}>
          {running ? 'You can leave this screen. Your planned end time stays saved.' : 'Your timer does not add goal progress automatically.'}
        </AppText>
      </View>
    </View>
  );
}

const reflectionOptions: readonly { answer: Reflection; label: string; detail: string }[] = [
  { answer: 'yes', label: 'Yes, I did', detail: 'Some time for what I chose.' },
  { answer: 'some', label: 'A little', detail: 'Small counts, too.' },
  { answer: 'no', label: 'Not this time', detail: 'Plans can change.' },
];

export function ReflectionScreen({ session, onAnswer }: ReflectionScreenProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.kicker}>AT YOUR OWN PACE</AppText>
        <AppText variant="hero" accessibilityRole="header" style={styles.headline}>{'Did you get to\ndo your thing?'}</AppText>
        <AppText variant="accent" style={styles.accent}>A little counts.</AppText>
        <AppText style={styles.mutedCopy}>{session.title}</AppText>
      </View>

      <View style={styles.reflectionOptions}>
        {reflectionOptions.map((option) => (
          <Pressable
            key={option.answer}
            accessibilityRole="button"
            accessibilityLabel={`${option.label}. ${option.detail}`}
            onPress={() => onAnswer(option.answer)}
            style={({ pressed }) => [styles.reflectionOption, pressed && styles.reflectionPressed]}
          >
            <View style={styles.reflectionText}>
              <AppText variant="label" style={styles.reflectionLabel}>{option.label}</AppText>
              <AppText variant="caption">{option.detail}</AppText>
            </View>
            <AppText accessible={false} importantForAccessibility="no" style={styles.optionArrow}>↗</AppText>
          </Pressable>
        ))}
      </View>

      <TextButton onPress={() => onAnswer('skipped')}>Skip for now</TextButton>
      <AppText variant="caption" style={styles.centered}>You choose whether to keep a reflection.</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.lg },
  intro: { paddingTop: space.sm, gap: space.sm },
  kicker: { fontSize: 10, letterSpacing: 1.7, fontWeight: '700', color: colors.deepGreen },
  headline: { fontSize: 46, lineHeight: 50, letterSpacing: -1.9 },
  accent: { fontSize: 39, lineHeight: 46, letterSpacing: -1 },
  mutedCopy: { color: colors.muted },
  planCard: { gap: space.sm },
  durationSection: { gap: space.md },
  durationChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  protectionCard: { gap: space.xs, padding: space.md, shadowOpacity: 0, elevation: 0 },
  protectionTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  protectionTitle: { fontSize: 14 },
  offLabel: { letterSpacing: 1.3, fontSize: 10, fontWeight: '700' },
  protectionCopy: { fontSize: 13, lineHeight: 20, color: colors.muted },
  actions: { gap: space.xs },
  inlineError: { fontSize: 14, lineHeight: 21, fontWeight: '600' },
  focusCard: { gap: space.xs, padding: space.md, overflow: 'hidden' },
  focusArt: { height: 170, marginTop: -space.md, marginBottom: -space.xs },
  centered: { textAlign: 'center' },
  clock: { fontSize: 68, lineHeight: 80, fontWeight: '800', letterSpacing: -2.8, textAlign: 'center', fontVariant: ['tabular-nums'] },
  status: { textAlign: 'center', color: colors.deepGreen, fontWeight: '600' },
  checkTimeText: { fontSize: 13 },
  focusStep: { alignItems: 'center', gap: space.xs, paddingTop: space.md, paddingBottom: space.xs },
  protectionFootnote: { textAlign: 'center', fontSize: 12 },
  reflectionOptions: { gap: space.sm },
  reflectionOption: {
    minHeight: 88, padding: space.lg, borderWidth: 1, borderColor: colors.line,
    borderRadius: radii.md, backgroundColor: colors.paper,
    flexDirection: 'row', alignItems: 'center', gap: space.sm,
  },
  reflectionPressed: { backgroundColor: colors.card, transform: [{ translateY: 2 }] },
  reflectionText: { flex: 1, gap: space.xxs },
  reflectionLabel: { fontSize: 19, lineHeight: 25 },
  optionArrow: { fontSize: 25, lineHeight: 30, color: colors.deepGreen },
});
