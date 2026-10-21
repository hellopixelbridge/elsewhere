import React from 'react';
import { StyleSheet, View } from 'react-native';
import { getGoalProgress } from '../domain/model';
import type { Activity, ActivityCategory, AppData, Goal } from '../domain/types';
import { BookCollage } from '../ui/BookCollage';
import { AppText, Chip, PaperCard, PrimaryButton, TextButton } from '../ui/primitives';
import { colors, radii, space } from '../ui/theme';

export interface HomeScreenProps {
  data: AppData;
  activities: readonly Activity[];
  onStartActivity: (activity: Activity) => void;
  onStartGoal: (goal: Goal) => void;
  onAddGoal: () => void;
  onOpenProgress: () => void;
}

const quickChoices: readonly { category: ActivityCategory; label: string; hint: string }[] = [
  { category: 'create', label: 'Create', hint: 'Choose a creative activity' },
  { category: 'move', label: 'Move', hint: 'Choose a movement activity' },
  { category: 'rest', label: 'Rest', hint: 'Choose a restful activity' },
];

export function HomeScreen({
  data,
  activities,
  onStartActivity,
  onStartGoal,
  onAddGoal,
  onOpenProgress,
}: HomeScreenProps) {
  const goal = data.goals.find((item) => item.status === 'active');
  const progress = goal ? getGoalProgress(data, goal.id) : null;
  const fallback = activities.find((item) => item.id === 'read' || /read/i.test(item.title)) ?? activities[0];
  const nextStep = goal ? goal.nextStep.trim() || goal.title : fallback?.title ?? 'Something of your own';
  const progressLabel = goal && progress
    ? goal.target === null
      ? `${progress.total.toLocaleString()} ${goal.unit} recorded`
      : `${progress.total.toLocaleString()} of ${goal.target.toLocaleString()} ${goal.unit}`
    : '';

  function startFeatured() {
    if (goal) onStartGoal(goal);
    else if (fallback) onStartActivity(fallback);
    else onAddGoal();
  }

  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.kicker}>MAKE A LITTLE ROOM</AppText>
        <View accessibilityRole="header" accessible accessibilityLabel="Your day. Your way.">
          <AppText variant="hero">Your day.</AppText>
          <View style={styles.accentWrap}>
            <View accessible={false} importantForAccessibility="no" style={styles.highlight} />
            <AppText variant="accent" style={styles.heroAccent}>Your way.</AppText>
          </View>
        </View>
        <AppText style={styles.introCopy}>A little more time for what you choose.</AppText>
      </View>

      <PaperCard tone="card" style={styles.feature}>
        <View style={styles.featureTop}>
          <AppText variant="caption" style={styles.featureEyebrow}>YOUR NEXT STEP</AppText>
          <AppText accessible={false} importantForAccessibility="no" style={styles.cornerArrow}>↗</AppText>
        </View>
        <BookCollage compact style={styles.art} />
        {goal ? <AppText variant="caption" style={styles.goalLabel}>{goal.title}</AppText> : null}
        <AppText variant="heading" accessibilityRole="header" style={styles.featureTitle}>{nextStep}</AppText>
        {!goal && fallback ? <AppText style={styles.firstStep}>{fallback.firstStep}</AppText> : null}

        {goal && progress ? (
          <View style={styles.goalProgress}>
            {progress.percentage !== null && goal.target !== null ? (
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={`Progress toward ${goal.title}`}
                accessibilityValue={{
                  min: 0,
                  max: goal.target,
                  now: Math.min(progress.total, goal.target),
                  text: `${progressLabel}, reported by you`,
                }}
                style={styles.progressTrack}
              >
                <View style={[styles.progressFill, { width: `${progress.percentage}%` as `${number}%` }]} />
              </View>
            ) : null}
            <AppText variant="caption">{progressLabel} · reported by you</AppText>
          </View>
        ) : null}

        <PrimaryButton onPress={startFeatured} accessibilityLabel={`Make time for ${nextStep}`}>
          Make time  ↗
        </PrimaryButton>
      </PaperCard>

      <View style={styles.alternatives}>
        <AppText variant="label">Or change the scene.</AppText>
        <View style={styles.chips}>
          {quickChoices.map((choice) => {
            const activity = activities.find((item) => item.category === choice.category);
            return (
              <Chip
                key={choice.category}
                onPress={() => { if (activity) onStartActivity(activity); }}
                disabled={!activity}
                accessibilityLabel={choice.hint}
                style={styles.quickChip}
              >
                {choice.label}
              </Chip>
            );
          })}
        </View>
        <AppText variant="caption">Rest counts. So does starting small.</AppText>
      </View>

      <View style={styles.goalActions}>
        {data.goals.length > 0 ? <TextButton onPress={onOpenProgress}>My goals →</TextButton> : null}
        <TextButton onPress={onAddGoal}>+ Add a personal goal</TextButton>
      </View>
    </View>
  );
}

export default HomeScreen;

const styles = StyleSheet.create({
  screen: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.lg },
  intro: { gap: space.sm, paddingTop: space.sm },
  kicker: { fontSize: 10, letterSpacing: 2, fontWeight: '700', color: colors.deepGreen },
  accentWrap: { alignSelf: 'flex-start', paddingHorizontal: 2 },
  heroAccent: { fontSize: 60, lineHeight: 67, letterSpacing: -2.2 },
  highlight: {
    position: 'absolute', left: 0, right: 0, bottom: 7, height: 13,
    borderRadius: 2, backgroundColor: colors.lime, transform: [{ rotate: '-2deg' }],
  },
  introCopy: { color: colors.muted, maxWidth: 280 },
  feature: { padding: space.md, borderColor: colors.line, gap: space.sm, overflow: 'hidden' },
  featureTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  featureEyebrow: { fontSize: 10, letterSpacing: 1.6, fontWeight: '700', color: colors.deepGreen },
  cornerArrow: { fontSize: 26, lineHeight: 28, fontWeight: '600' },
  art: { height: 177, marginTop: -space.sm, marginBottom: -space.xs },
  goalLabel: { color: colors.deepGreen, fontWeight: '600' },
  featureTitle: { fontSize: 25, lineHeight: 30, letterSpacing: -0.8 },
  firstStep: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  goalProgress: { gap: space.xs, paddingVertical: space.xxs },
  progressTrack: { height: 6, borderRadius: radii.pill, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.deepGreen },
  alternatives: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  quickChip: { paddingHorizontal: space.lg, backgroundColor: colors.paper },
  goalActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.xs },
});
