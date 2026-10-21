import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Activity, ActivityCategory } from '../domain/types';
import { AppText, Chip, EmptyState, PaperCard, TextButton } from '../ui/primitives';
import { colors, radii, space } from '../ui/theme';

export interface IdeasScreenProps {
  activities: readonly Activity[];
  onChoose: (activity: Activity) => void;
  onAddGoal: () => void;
}

type CategoryFilter = ActivityCategory | 'all';

const categories: readonly { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All ideas' },
  { id: 'create', label: 'Create' },
  { id: 'learn', label: 'Learn' },
  { id: 'move', label: 'Move' },
  { id: 'connect', label: 'Connect' },
  { id: 'rest', label: 'Rest' },
];

const categoryNames: Record<ActivityCategory, string> = {
  create: 'Create', learn: 'Learn', move: 'Move', connect: 'Connect', rest: 'Rest',
};

export function IdeasScreen({ activities, onChoose, onAddGoal }: IdeasScreenProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const visible = category === 'all' ? activities : activities.filter((activity) => activity.category === category);

  return (
    <View style={styles.screen}>
      <View style={styles.intro}>
        <AppText variant="caption" style={styles.kicker}>A CHANGE OF SCENE</AppText>
        <AppText variant="hero" accessibilityRole="header" style={styles.heading}>{'Find your\nnext thing.'}</AppText>
        <AppText variant="accent" style={styles.accent}>Start small.</AppText>
        <AppText style={styles.introCopy}>A few possibilities. Pick what feels doable.</AppText>
      </View>

      <View style={styles.filters} accessibilityLabel="Filter activity ideas">
        {categories.map((filter) => (
          <Chip
            key={filter.id}
            selected={category === filter.id}
            onPress={() => setCategory(filter.id)}
            accessibilityLabel={filter.id === 'all' ? 'Show all activity ideas' : `Show ${filter.label.toLowerCase()} ideas`}
          >
            {filter.label}
          </Chip>
        ))}
      </View>

      <AppText variant="caption" accessibilityLiveRegion="polite" style={styles.resultCount}>
        {visible.length} {visible.length === 1 ? 'idea' : 'ideas'}{category === 'all' ? ' to try' : ` · ${categoryNames[category]}`}
      </AppText>

      <View style={styles.activityList}>
        {visible.map((activity) => (
          <Pressable
            key={activity.id}
            onPress={() => onChoose(activity)}
            accessibilityRole="button"
            accessibilityLabel={`${activity.title}. ${activity.minutes} minute suggestion. First step: ${activity.firstStep}`}
            accessibilityHint="Make a plan for this activity"
            style={({ pressed }) => [styles.activityPressable, pressed && styles.activityPressed]}
          >
            <PaperCard style={styles.activityCard}>
              <View style={styles.cardTop}>
                <AppText variant="caption" style={styles.category}>{categoryNames[activity.category]}</AppText>
                <View style={styles.duration}>
                  <AppText variant="caption" style={styles.durationText}>{activity.minutes} min</AppText>
                </View>
              </View>
              <View style={styles.cardTitleRow}>
                <AppText variant="heading" style={styles.cardTitle}>{activity.title}</AppText>
                <AppText accessible={false} importantForAccessibility="no" style={styles.arrow}>↗</AppText>
              </View>
              <AppText style={styles.description}>{activity.description}</AppText>
              <View style={styles.firstStep}>
                <AppText variant="caption" style={styles.firstStepLabel}>FIRST STEP</AppText>
                <AppText style={styles.firstStepText}>{activity.firstStep}</AppText>
              </View>
            </PaperCard>
          </Pressable>
        ))}

        {visible.length === 0 ? (
          <EmptyState title="Make room for your own idea." description="A small next step is a good place to begin.">
            {category !== 'all' ? <TextButton onPress={() => setCategory('all')}>See all ideas</TextButton> : null}
            <TextButton onPress={onAddGoal}>Add my own goal</TextButton>
          </EmptyState>
        ) : null}
      </View>

      {visible.length > 0 ? (
        <PaperCard tone="lime" style={styles.ownIdea}>
          <AppText variant="heading">Something else in mind?</AppText>
          <AppText style={styles.ownIdeaCopy}>Your own idea belongs here, too.</AppText>
          <TextButton onPress={onAddGoal} style={styles.ownIdeaButton}>Make it a personal goal ↗</TextButton>
        </PaperCard>
      ) : null}
    </View>
  );
}

export default IdeasScreen;

const styles = StyleSheet.create({
  screen: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.lg },
  intro: { gap: space.sm, paddingTop: space.sm },
  kicker: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: colors.deepGreen },
  heading: { fontSize: 50, lineHeight: 53, letterSpacing: -2.1 },
  accent: { fontSize: 42, lineHeight: 48, letterSpacing: -1.1 },
  introCopy: { color: colors.muted },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  resultCount: { marginBottom: -space.sm },
  activityList: { gap: space.md },
  activityPressable: { borderRadius: radii.lg, minHeight: 44 },
  activityPressed: { transform: [{ translateY: 2 }], opacity: 0.86 },
  activityCard: { gap: space.sm, padding: space.md },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  category: { textTransform: 'uppercase', fontSize: 10, fontWeight: '700', letterSpacing: 1.6, color: colors.deepGreen },
  duration: { paddingVertical: space.xxs, paddingHorizontal: space.sm, backgroundColor: colors.card, borderRadius: radii.pill },
  durationText: { color: colors.deepGreen, fontWeight: '600' },
  cardTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  cardTitle: { flex: 1, fontSize: 23, lineHeight: 28, letterSpacing: -0.6 },
  arrow: { fontSize: 26, lineHeight: 30, color: colors.deepGreen },
  description: { fontSize: 14, lineHeight: 21, color: colors.muted },
  firstStep: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.sm, gap: space.xxs },
  firstStepLabel: { fontSize: 9, lineHeight: 14, letterSpacing: 1.4, fontWeight: '700' },
  firstStepText: { fontSize: 14, lineHeight: 21 },
  ownIdea: { gap: space.sm, borderColor: colors.lime },
  ownIdeaCopy: { color: colors.deepGreen, fontSize: 14, lineHeight: 21 },
  ownIdeaButton: { alignSelf: 'flex-start', paddingHorizontal: 0 },
});
