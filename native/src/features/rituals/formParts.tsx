import React from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '@native/components/Text';
import { tap } from '@native/components/Controls';
import { TOUCH, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/** .choice-button: a pill on the subtle surface; pressed = the theme's selected background and border. */
export function ChoicePill({ label, selected, onPress, disabled, children, minWidth, dot }: { label?: string; selected?: boolean; onPress: () => void; disabled?: boolean; children?: React.ReactNode; minWidth?: number; dot?: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!selected, disabled: !!disabled }} disabled={disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ minHeight: TOUCH, minWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: selected ? c.selectedBorder : c.border, backgroundColor: selected && !theme.selected ? c.washSecondary : pressed ? c.washSecondary : c.surfaceSubtle, overflow: 'hidden', opacity: disabled ? 0.5 : 1 })}>
      {selected && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
      {dot ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dot }} /> : null}
      {children ?? <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: selected ? c.selectedText : c.text }}>{label}</Text>}
    </Pressable>
  );
}

/** fieldset legend / form label in .muse-ritual-form: muted .78rem. */
export function Legend({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <Text style={{ marginBottom: 8, fontFamily: fonts.ui, fontSize: rem(0.78), color: theme.c.muted }}>{children}</Text>;
}

/** .small-label: muted .72rem. */
export function Small({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), lineHeight: rem(0.72) * 1.45, color: theme.c.muted }}>{children}</Text>;
}

/** A form input on --surface-control with the glass border and control radius. */
export function FormInput({ label, style, ...props }: TextInputProps & { label?: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const input = <TextInput accessibilityLabel={label} placeholderTextColor={c.muted} {...props}
    style={[{ minHeight: TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16, opacity: props.editable === false ? 0.6 : 1 }, style]} />;
  if (!label) return input;
  return <View style={{ gap: 8 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>{label}</Text>{input}</View>;
}

/** .muse-form-choice-list: wrapping row, 8px gaps. */
export function ChoiceRow({ children, gap = 8 }: { children: React.ReactNode; gap?: number }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>{children}</View>;
}
