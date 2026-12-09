import React, { forwardRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View, type TextInputProps, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Text } from './Text';
import { Icon, type IconName } from './Icon';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts, layout, radius, space } from '@native/theme/tokens';

export const tap = () => { void Haptics.selectionAsync().catch(() => undefined); };
export const success = () => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); };

type ButtonProps = { label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: IconName; disabled?: boolean; busy?: boolean; compact?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string };

/** Primary = Muse's progress gradient; secondary = outlined; ghost = text only. */
export function Button({ label, onPress, kind = 'primary', icon, disabled, busy, compact, style, accessibilityLabel }: ButtonProps) {
  const { theme } = useTheme();
  const ink = useInk();
  const h = compact ? 34 : layout.minTouch;
  const fg = kind === 'primary' ? theme.c.onAccent : kind === 'danger' ? theme.c.moodRed : ink.text;
  const content = (
    <View style={{ height: h, paddingHorizontal: compact ? space.md : space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      {busy ? <ActivityIndicator color={fg} size="small" /> : icon ? <Icon name={icon} size={compact ? 15 : 17} color={fg} strokeWidth={2} /> : null}
      <Text variant="label" color={fg} style={{ fontFamily: fonts.uiSemibold }}>{label}</Text>
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled || busy} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.8 : 1, borderRadius: radius.pill, overflow: 'hidden' }, style]}
    >
      {kind === 'primary' ? (
        <LinearGradient colors={[theme.c.action, theme.c.progress2, theme.c.progress3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>{content}</LinearGradient>
      ) : (
        <View style={{ borderRadius: radius.pill, borderWidth: kind === 'ghost' ? 0 : 1, borderColor: kind === 'danger' ? theme.c.moodRed : ink.line, backgroundColor: kind === 'ghost' ? 'transparent' : ink.fill }}>{content}</View>
      )}
    </Pressable>
  );
}

/** Round icon-only control with a 44pt hit area. */
export function IconButton({ icon, onPress, label, size = 20, color, filled,disabled=false }: { icon: IconName; onPress: () => void; label: string; size?: number; color?: string; filled?: boolean;disabled?:boolean }) {
  const ink = useInk();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} hitSlop={6} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? ink.fill : 'transparent', opacity: disabled?0.45:pressed ? 0.6 : 1 })}>
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

/** Filter / choice chip. */
export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
  const { theme } = useTheme();
  const ink = useInk();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress && (() => { tap(); onPress(); })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1,
        borderColor: selected ? (ink.inCard ? ink.accent : theme.c.selectedBorder) : ink.line, backgroundColor: selected ? withAlpha(ink.inCard ? ink.accent : theme.c.selectedBorder, theme.selected && !ink.inCard ? 0 : 0.14) : 'transparent', overflow: 'hidden', opacity: pressed ? 0.7 : 1 })}>
      {selected && theme.selected && !ink.inCard ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]} /> : null}
      {icon ? <Icon name={icon} size={14} /> : null}
      <Text variant="label" color={selected ? (ink.inCard ? ink.accent : theme.c.selectedText) : ink.text}>{label}</Text>
    </Pressable>
  );
}

/** Native-feeling segmented control (one row; scrolls if the labels don't fit). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { theme } = useTheme();
  const ink = useInk();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: ink.fill, borderRadius: radius.md, padding: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: ink.line }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (!on) { tap(); onChange(o.value); } }}
            style={{ flex: 1, minHeight: 30, borderRadius: radius.sm + 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: on ? theme.c.surfaceRaised : 'transparent',
              ...(on ? { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } } : null) }}>
            <Text variant="label" numberOfLines={1} color={on ? theme.c.cardInk : ink.muted} style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type FieldProps = TextInputProps & { label?: string; error?: string; multiline?: boolean };
/** Text input; labels sit above, compact. */
export type FieldRef = React.ComponentRef<typeof TextInput>;
export const Field = forwardRef<FieldRef, FieldProps>(function Field({ label, error, multiline, style, ...rest }, ref) {
  const { theme } = useTheme();
  const ink = useInk();
  return (
    <View style={{ gap: 4 }}>
      {label ? <Text variant="meta" tone="muted">{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={withAlpha(ink.muted, 0.7)}
        selectionColor={theme.c.focus}
        multiline={multiline}
        {...rest}
        accessibilityLabel={rest.accessibilityLabel??label}
        style={[{ fontFamily: fonts.ui, fontSize: 15, color: ink.text, minHeight: multiline ? 76 : 38, paddingHorizontal: 10, paddingVertical: multiline ? 8 : 0,
          borderRadius: radius.md, borderWidth: 1, borderColor: error ? theme.c.moodRed : ink.line, backgroundColor: ink.fill, textAlignVertical: multiline ? 'top' : 'center' }, style]}
      />
      {error ? <Text variant="meta" color={theme.c.moodRed}>{error}</Text> : null}
    </View>
  );
});

/** Completion circle: Muse's completion gradient when done. */
export function Check({ checked, onPress, label, size = 24 }: { checked: boolean; onPress: () => void; label: string; size?: number }) {
  const { theme } = useTheme();
  const ink = useInk();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} hitSlop={10}
      onPress={() => { if (!checked) success(); else tap(); onPress(); }}>
      {checked ? (
        <LinearGradient colors={[theme.c.progress1, theme.c.progress2, theme.c.progress3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={size * 0.62} color="#fff" strokeWidth={2.6} />
        </LinearGradient>
      ) : (
        <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.6, borderColor: withAlpha(ink.muted, 0.6) }} />
      )}
    </Pressable>
  );
}

/** Gradient progress bar (0–1). */
export function Progress({ value, height = 6, colors }: { value: number; height?: number; colors?: [string, string, ...string[]] }) {
  const { theme } = useTheme();
  const ink = useInk();
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }} style={{ height, borderRadius: height, backgroundColor: ink.fill, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: ink.line }}>
      {v > 0 ? <LinearGradient colors={colors ?? [theme.c.progress1, theme.c.progress2, theme.c.progress3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${v * 100}%`, height: '100%', borderRadius: height }} /> : null}
    </View>
  );
}

/** − value + stepper for counts (water glasses, pages). */
export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label, unit }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; unit?: string }) {
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <IconButton icon="minus" label={`Less ${label}`} filled onPress={() => onChange(Math.max(min, value - step))} size={16} />
      <Text variant="heading" style={{ minWidth: 40, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{value}{unit ? ` ${unit}` : ''}</Text>
      <IconButton icon="plus" label={`More ${label}`} filled onPress={() => onChange(Math.min(max, value + step))} size={16} />
    </View>
  );
}

/** A compact tappable list row: optional leading element, title, detail, trailing. */
export function Row({ title, detail, leading, trailing, onPress, onLongPress, strike, accessibilityLabel }: { title: string; detail?: string; leading?: React.ReactNode; trailing?: React.ReactNode; onPress?: () => void; onLongPress?: () => void; strike?: boolean; accessibilityLabel?: string }) {
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: layout.minTouch, paddingVertical: 2 }}>
      {leading}
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="body" numberOfLines={2} style={strike ? { textDecorationLine: 'line-through', opacity: 0.55 } : undefined}>{title}</Text>
        {detail ? <Text variant="meta" tone="muted" numberOfLines={2}>{detail}</Text> : null}
      </View>
      {trailing}
    </View>
  );
  if (!onPress && !onLongPress) return body;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress} onLongPress={onLongPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{body}</Pressable>;
}
