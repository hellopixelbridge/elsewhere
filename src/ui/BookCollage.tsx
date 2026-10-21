import React from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from './theme';

export interface BookCollageProps {
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Decorative native-view artwork; the surrounding screen supplies its meaning. */
export function BookCollage({ compact = false, style }: BookCollageProps) {
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.frame, compact && styles.compactFrame, style]}
    >
      <View style={[styles.scene, compact && styles.compactScene]}>
        <View style={styles.circle} />
        <View style={[styles.paper, styles.backPaper]}>
          <View style={styles.paperLine} />
          <View style={[styles.paperLine, styles.shortLine]} />
          <View style={styles.paperLine} />
        </View>
        <View style={styles.pageEdges} />
        <View style={styles.book}>
          <View style={styles.spine} />
          <Text allowFontScaling={false} style={styles.bookTitle}>{'one\nmore\npage.'}</Text>
          <View style={styles.bookRule} />
        </View>
        <View style={styles.frontPaper}>
          <View style={styles.frontPaperLine} />
          <View style={[styles.frontPaperLine, styles.frontPaperShort]} />
        </View>
        <View style={styles.sticker}>
          <Text allowFontScaling={false} style={styles.stickerText}>{'your\npace'}</Text>
        </View>
        <View style={styles.spark}>
          <View style={styles.sparkHorizontal} />
          <View style={styles.sparkVertical} />
        </View>
        <View style={styles.dot} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 250, alignItems: 'center', justifyContent: 'center' },
  compactFrame: { height: 190 },
  scene: { width: 300, height: 250 },
  compactScene: { transform: [{ scale: 0.76 }] },
  circle: { position: 'absolute', width: 205, height: 205, top: 25, left: 48, borderRadius: 110, backgroundColor: colors.lime },
  paper: { position: 'absolute', backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, padding: 16 },
  backPaper: {
    top: 33,
    left: 131,
    width: 131,
    height: 158,
    transform: [{ rotate: '14deg' }],
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 1, height: 4 },
    elevation: 2,
  },
  paperLine: { height: 2, marginBottom: 9, backgroundColor: colors.line },
  shortLine: { width: '65%' },
  pageEdges: {
    position: 'absolute', top: 56, left: 71, width: 147, height: 172,
    borderRadius: 6, backgroundColor: colors.paper, borderWidth: 1,
    borderColor: colors.muted, transform: [{ rotate: '-12deg' }],
  },
  book: {
    position: 'absolute', top: 42, left: 68, width: 146, height: 176,
    backgroundColor: colors.deepGreen, borderRadius: 5,
    transform: [{ rotate: '-12deg' }],
    shadowColor: colors.ink, shadowOpacity: 0.22, shadowRadius: 8,
    shadowOffset: { width: 0, height: 7 }, elevation: 5,
    paddingTop: 13, paddingLeft: 22, paddingRight: 10,
  },
  spine: { position: 'absolute', top: 0, bottom: 0, left: 7, width: 2, backgroundColor: colors.muted },
  bookTitle: {
    color: colors.paper,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontStyle: 'italic', fontSize: 36, lineHeight: 39, letterSpacing: -1.3,
  },
  bookRule: { marginTop: 13, height: 2, width: 28, backgroundColor: colors.lime },
  frontPaper: {
    position: 'absolute', top: 211, left: 34, width: 192, height: 28,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
    paddingTop: 8, paddingHorizontal: 12, transform: [{ rotate: '4deg' }],
    shadowColor: colors.ink, shadowOffset: { width: 0, height: 2 },
    shadowRadius: 2, shadowOpacity: 0.08, elevation: 1,
  },
  frontPaperLine: { height: 1, width: '80%', backgroundColor: colors.line, marginBottom: 5 },
  frontPaperShort: { width: '55%' },
  sticker: {
    position: 'absolute', top: 158, left: 211, width: 62, height: 62,
    backgroundColor: colors.lime, borderColor: colors.deepGreen, borderWidth: 1,
    borderRadius: 31, alignItems: 'center', justifyContent: 'center',
    transform: [{ rotate: '11deg' }],
  },
  stickerText: {
    color: colors.ink, fontSize: 14, lineHeight: 15, fontWeight: '700',
    textAlign: 'center', fontFamily: Platform.OS === 'ios' ? 'System' : undefined,
  },
  spark: { position: 'absolute', top: 38, left: 29, width: 23, height: 23, transform: [{ rotate: '15deg' }] },
  sparkHorizontal: { position: 'absolute', top: 10, left: 0, width: 23, height: 3, borderRadius: 2, backgroundColor: colors.deepGreen },
  sparkVertical: { position: 'absolute', top: 0, left: 10, width: 3, height: 23, borderRadius: 2, backgroundColor: colors.deepGreen },
  dot: { position: 'absolute', top: 99, left: 264, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.deepGreen },
});
