import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, Download, ShieldOff, Upload } from 'lucide-react-native';
import { AppText, PaperCard, PrimaryButton, TextButton } from '../ui/primitives';
import { colors, space } from '../ui/theme';

interface SettingsScreenProps {
  onReset: () => void;
  onExport: () => void;
  onImport: () => void;
  backupBusy: boolean;
  hasActiveSession: boolean;
  backupMessage: string;
  encrypted: boolean;
}

export function SettingsScreen({ onReset, onExport, onImport, backupBusy, hasActiveSession, backupMessage, encrypted }: SettingsScreenProps) {
  return <View style={styles.page}>
    <AppText variant="caption" style={styles.kicker}>YOUR CHOICES</AppText>
    <AppText variant="title">Keep it{'\n'}comfortable.</AppText>
    <PaperCard style={styles.card}>
      <ShieldOff size={23} color={colors.deepGreen} />
      <AppText variant="heading">App blocking is unavailable</AppText>
      <AppText style={styles.muted}>This build gives you a real plan and timer. It does not restrict other apps.</AppText>
    </PaperCard>
    <PaperCard style={styles.card}>
      <Check size={23} color={colors.deepGreen} />
      <AppText variant="heading">Private by default</AppText>
      <AppText style={styles.muted}>{encrypted ? 'Goals, check-ins, and sessions are encrypted on this device, with the key protected by your device. No account, ads, or analytics.' : 'Goals and check-ins are saved locally. No account, ads, or analytics. Expo Go and browser previews do not encrypt local data.'}</AppText>
      <AppText variant="caption">Closing recent apps should keep saved progress. Wait for “Saved on this device” after making changes. Uninstalling or clearing app data removes local records.</AppText>
    </PaperCard>
    <PaperCard style={styles.card}>
      <Download size={23} color={colors.deepGreen} />
      <AppText variant="heading">Take your progress with you</AppText>
      <AppText style={styles.muted}>Save a backup of your goals, check-ins, sessions, and reflections. You can bring it into Elsewhere on another device.</AppText>
      <AppText variant="caption">Backup files are readable text, without encryption. Choose a private place to save them.</AppText>
      <PrimaryButton label={backupBusy ? 'Working…' : 'Export a backup'} onPress={onExport} disabled={backupBusy} />
      <TextButton onPress={onImport} disabled={backupBusy || hasActiveSession}>
        <Upload size={18} color={colors.deepGreen} />
        <AppText variant="label">Import a backup</AppText>
      </TextButton>
      <AppText variant="caption">You will review the file before importing. Import replaces this device's data; it does not combine backups.</AppText>
      {hasActiveSession ? <AppText variant="caption">Finish your running session before importing a backup.</AppText> : null}
      {backupMessage ? <AppText accessibilityLiveRegion="polite" variant="caption">{backupMessage}</AppText> : null}
    </PaperCard>
    <AppText variant="heading">Your data</AppText>
    <AppText style={styles.muted}>Start fresh whenever you want. This removes goals, progress, and sessions from this device.</AppText>
    <TextButton label="Delete all my app data" onPress={onReset} disabled={backupBusy} />
    <AppText variant="caption">Elsewhere · Android beta · 0.2.1 · build 4</AppText>
  </View>;
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.lg },
  card: { gap: space.md },
  kicker: { letterSpacing: 1.6, fontSize: 11, fontWeight: '700' },
  muted: { color: colors.muted },
});
