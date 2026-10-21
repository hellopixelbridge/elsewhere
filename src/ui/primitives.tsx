import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { colors, radii, space } from './theme';

export type AppTextVariant =
  | 'hero'
  | 'title'
  | 'heading'
  | 'body'
  | 'label'
  | 'caption'
  | 'accent';

export interface AppTextProps extends TextProps {
  variant?: AppTextVariant;
}

export function AppText({ variant = 'body', style, ...props }: AppTextProps) {
  return <Text {...props} style={[styles.text, textVariants[variant], style]} />;
}

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  children?: React.ReactNode;
  label?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

function ButtonContent({ children, label, textStyle }: Pick<ButtonProps, 'children' | 'label' | 'textStyle'>) {
  const content = children ?? label;
  return typeof content === 'string' || typeof content === 'number' ? (
    <AppText variant="label" style={textStyle}>{content}</AppText>
  ) : <>{content}</>;
}

export function PrimaryButton({
  children,
  label,
  style,
  textStyle,
  disabled = false,
  accessibilityState,
  ...props
}: ButtonProps) {
  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed && !disabled && styles.primaryPressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <ButtonContent label={label} textStyle={[styles.primaryText, textStyle]}>{children}</ButtonContent>
    </Pressable>
  );
}

export function TextButton({
  children,
  label,
  style,
  textStyle,
  disabled = false,
  accessibilityState,
  ...props
}: ButtonProps) {
  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        styles.textButton,
        pressed && !disabled && styles.subtlePressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <ButtonContent label={label} textStyle={[styles.textButtonText, textStyle]}>{children}</ButtonContent>
    </Pressable>
  );
}

export interface PaperCardProps extends ViewProps {
  tone?: 'paper' | 'card' | 'lime';
}

export function PaperCard({ tone = 'paper', style, ...props }: PaperCardProps) {
  return <View {...props} style={[styles.paperCard, { backgroundColor: colors[tone] }, style]} />;
}

export interface FieldProps extends TextInputProps {
  label: string;
  containerStyle?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  helperText?: string;
  error?: string;
}

export function Field({
  label,
  containerStyle,
  labelStyle,
  helperText,
  error,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  placeholderTextColor = colors.muted,
  editable = true,
  ...props
}: FieldProps) {
  return (
    <View style={[styles.fieldContainer, containerStyle]}>
      <AppText variant="label" style={[styles.fieldLabel, labelStyle]}>{label}</AppText>
      <TextInput
        {...props}
        editable={editable}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint ?? error ?? helperText}
        accessibilityState={{ ...accessibilityState, disabled: !editable }}
        placeholderTextColor={placeholderTextColor}
        style={[
          styles.input,
          props.multiline && styles.multilineInput,
          !!error && styles.inputError,
          !editable && styles.readOnlyInput,
          style,
        ]}
      />
      {error ? (
        <AppText variant="caption" accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.errorText}>
          {error}
        </AppText>
      ) : helperText ? <AppText variant="caption">{helperText}</AppText> : null}
    </View>
  );
}

export interface EmptyStateProps extends ViewProps {
  title: string;
  description?: string;
}

export function EmptyState({ title, description, children, style, ...props }: EmptyStateProps) {
  return (
    <View {...props} style={[styles.emptyState, style]}>
      <View accessible={false} importantForAccessibility="no" style={styles.emptyMark} />
      <AppText variant="heading" accessibilityRole="header">{title}</AppText>
      {description ? <AppText style={styles.emptyDescription}>{description}</AppText> : null}
      {children ? <View style={styles.emptyActions}>{children}</View> : null}
    </View>
  );
}

export interface ChipProps extends ButtonProps {
  selected?: boolean;
}

export function Chip({
  children,
  label,
  selected = false,
  disabled = false,
  onPress,
  onLongPress,
  style,
  textStyle,
  accessibilityState,
  ...props
}: ChipProps) {
  const content = <ButtonContent label={label} textStyle={[styles.chipText, selected && styles.selectedChipText, textStyle]}>{children}</ButtonContent>;
  const chipStyle = [styles.chip, selected && styles.selectedChip, disabled && styles.disabled, style];

  if (!onPress && !onLongPress) {
    return (
      <View
        style={chipStyle}
        accessible={props.accessible ?? !!props.accessibilityLabel}
        accessibilityLabel={props.accessibilityLabel}
        accessibilityHint={props.accessibilityHint}
        testID={props.testID}
        nativeID={props.nativeID}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      {...props}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, selected, disabled: Boolean(disabled) }}
      style={({ pressed }) => [chipStyle, pressed && !disabled && styles.subtlePressed]}
    >
      {content}
    </Pressable>
  );
}

const textVariants = StyleSheet.create({
  hero: { fontSize: 58, lineHeight: 60, fontWeight: '800', letterSpacing: -2.8 },
  title: { fontSize: 36, lineHeight: 40, fontWeight: '700', letterSpacing: -1.4 },
  heading: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.65 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 19, color: colors.muted },
  accent: {
    fontSize: 46,
    lineHeight: 52,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontStyle: 'italic',
    fontWeight: '400',
    letterSpacing: -1.2,
  },
});

const styles = StyleSheet.create({
  text: { color: colors.ink, fontFamily: Platform.OS === 'ios' ? 'System' : undefined },
  primaryButton: {
    minHeight: 56,
    minWidth: 44,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radii.md,
    backgroundColor: colors.deepGreen,
    borderWidth: 1,
    borderColor: colors.deepGreen,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 0,
    elevation: 2,
  },
  primaryText: { color: colors.paper, textAlign: 'center', fontWeight: '700' },
  primaryPressed: { transform: [{ translateY: 2 }], shadowOpacity: 0, elevation: 0 },
  textButton: {
    minHeight: 44,
    minWidth: 44,
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
    borderRadius: radii.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textButtonText: { color: colors.deepGreen, textAlign: 'center', textDecorationLine: 'underline' },
  subtlePressed: { backgroundColor: colors.card },
  disabled: { opacity: 0.45 },
  paperCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: space.lg,
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.055,
    shadowRadius: 10,
    elevation: 1,
  },
  fieldContainer: { gap: space.xs },
  fieldLabel: { fontSize: 14, lineHeight: 20 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.muted,
    borderRadius: radii.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    backgroundColor: colors.paper,
    color: colors.ink,
    fontSize: 16,
    lineHeight: 23,
    fontFamily: Platform.OS === 'ios' ? 'System' : undefined,
  },
  multilineInput: { minHeight: 104, textAlignVertical: 'top' },
  inputError: { borderColor: colors.ink, borderWidth: 2 },
  readOnlyInput: { backgroundColor: colors.card },
  errorText: { color: colors.ink, fontWeight: '600' },
  emptyState: { paddingVertical: space.lg, gap: space.sm, alignItems: 'flex-start' },
  emptyMark: { height: 12, width: 56, backgroundColor: colors.lime, borderRadius: 2, transform: [{ rotate: '-4deg' }] },
  emptyDescription: { color: colors.muted },
  emptyActions: { alignSelf: 'stretch', paddingTop: space.xs, gap: space.xs },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedChip: { backgroundColor: colors.lime, borderColor: colors.deepGreen },
  chipText: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  selectedChipText: { color: colors.deepGreen, fontWeight: '700' },
});
