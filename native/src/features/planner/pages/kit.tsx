import React, { useState } from 'react';
import { Pressable, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { Card } from '@native/components/Surfaces';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * Reflections.css primitives shared by Planner → Intentions and Reflections: the toolbar with its period title, the
 * kicker, pills, square icon buttons, the dashed "add" controls, confirm panels, the section library and the
 * "ink on the page" inputs that read as writing until the page is being edited.
 */
export const useRGrad = () => { const { theme } = useTheme(); return [theme.c.primary, theme.c.pop ?? theme.c.secondary] as const; };

/** .muse-reflections-toolbar: the period title (opens a day picker), the period segmented control and ‹ This … ›. */
export function PageToolbar<P extends string>({ title, date, onDate, periods, period, onPeriod, noun, onStep, onToday, todayLabel }: { title: string; date: string; onDate: (d: string) => void; periods: readonly { id: P; label: string }[]; period: P; onPeriod: (p: P) => void; noun: string; onStep: (by: -1 | 1) => void; onToday: () => void; todayLabel?: string }) {
  const { theme } = useTheme();
  const c = theme.c, [picking, setPicking] = useState(false);
  return <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}. Choose a day`} onPress={() => setPicking(!picking)} style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 27, color: c.text }}>{title}</Text>
      </Pressable>
      <MuseButton height={32} accessibilityLabel={`Previous ${noun}`} onPress={() => onStep(-1)} style={{ width: 32, paddingHorizontal: 0 }}><Text style={{ fontSize: 18, color: c.text }}>‹</Text></MuseButton>
      <MuseButton height={32} label={todayLabel ?? `This ${noun}`} onPress={onToday} style={{ paddingHorizontal: 10 }} textStyle={{ fontSize: 12.5 }} />
      <MuseButton height={32} accessibilityLabel={`Next ${noun}`} onPress={() => onStep(1)} style={{ width: 32, paddingHorizontal: 0 }}><Text style={{ fontSize: 18, color: c.text }}>›</Text></MuseButton>
    </View>
    {picking && <DateField label="Day" value={date} onChange={(d) => { if (d) { onDate(d); setPicking(false); } }} />}
    <View style={{ flexDirection: 'row', padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      {periods.map((p) => { const on = p.id === period; return <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPeriod(p.id); }}
        style={{ flex: 1, height: 30, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.surface : 'transparent', shadowColor: '#000', shadowOpacity: on ? 0.08 : 0, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } }}>
        <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13, color: on ? c.text : c.muted }}>{p.label}</Text></Pressable>; })}
    </View>
  </View>;
}

/** .muse-reflections-kicker (+ prismatic star, + an optional badge). */
export function Kicker({ children, badge, star = true }: { children: React.ReactNode; badge?: string; star?: boolean }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: theme.c.muted }}>{children}</Text>
    {star && <MuseStar size={13} />}
    {badge ? <View style={{ marginLeft: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: mixColor(theme.c.success ?? theme.c.secondary, 0.2) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: theme.c.text }}>{badge}</Text></View> : null}
  </View>;
}
export function Quiet({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const { theme } = useTheme();
  return <Text style={[{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }, style]}>{children}</Text>;
}
/** .muse-reflections-pill */
export function Pill({ label, icon, onPress, disabled, children }: { label?: string; icon?: string; onPress: () => void; disabled?: boolean; children?: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tap(); onPress(); }}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 32, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.primary, 0.35, c.border), backgroundColor: pressed ? mixColor(c.primary, 0.18, c.surfaceSubtle) : mixColor(c.primary, 0.1, c.surfaceSubtle), opacity: disabled ? 0.5 : 1 })}>
    {icon ? <Icon name={icon} size={13} color={c.text} /> : null}
    {children ?? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{label}</Text>}
  </Pressable>;
}
/** .muse-reflections-icon: a 30px square button. */
export function IconBtn({ label, icon, glyph, onPress, disabled, pressed }: { label: string; icon?: string; glyph?: string; onPress: () => void; disabled?: boolean; pressed?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={4} onPress={() => { tap(); onPress(); }}
    style={{ width: 30, height: 30, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
    {icon ? <Icon name={icon} size={15} color={pressed ? c.muted : c.text} /> : <Text style={{ fontSize: 15, color: c.text }}>{glyph}</Text>}
  </Pressable>;
}
/** .muse-reflections-additem: the gradient-ringed "＋ Add" pill. */
export function AddItem({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useTheme();
  const g = useRGrad();
  return <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={{ alignSelf: 'flex-start', borderRadius: 999, padding: 1.5, overflow: 'hidden' }}>
    <CssGradient css={`linear-gradient(110deg, ${g[0]}, ${theme.c.secondary})`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 31, paddingHorizontal: 13, borderRadius: 999, backgroundColor: theme.c.surface }}>
      <Icon name="plus" size={13} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.text }}>{label}</Text>
    </View>
  </Pressable>;
}
/** .muse-reflections-add-trigger: the dashed full-width "Add a section". */
export function AddTrigger({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.c.border, backgroundColor: pressed ? theme.c.surfaceSubtle : 'transparent', opacity: disabled ? 0.5 : 1 })}>
    <Icon name="plus" size={16} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: theme.c.text }}>{label}</Text>
  </Pressable>;
}
/** .muse-reflections-confirm */
export function Confirm({ title, children, actions }: { title: string; children?: React.ReactNode; actions: { label: string; onPress: () => void; destructive?: boolean }[] }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View accessibilityRole="alert" style={{ gap: 10, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: mixColor(c.pop ?? c.primary, 0.4, c.border), backgroundColor: c.surfaceSubtle }}>
    <Text style={{ fontSize: 14, lineHeight: 20, color: c.text }}><Text style={{ fontFamily: fonts.uiBold }}>{title}</Text>{children ? ' ' : ''}{children}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {actions.map((a, i) => a.destructive ? <MuseButton key={i} height={34} label={a.label} onPress={a.onPress} textStyle={{ color: c.urgency, fontSize: 13 }} style={{ paddingHorizontal: 12 }} /> : <Pill key={i} label={a.label} onPress={a.onPress} />)}
    </View>
  </View>;
}
/** .muse-reflections-library: emoji, title and hint, two to a row on a phone. */
export function Library({ items, onPick }: { items: { key: string; emoji: string; title: string; hint: string }[]; onPick: (key: string) => void }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    {items.map((k) => <Pressable key={k.key} accessibilityRole="button" onPress={() => { tap(); onPick(k.key); }}
      style={({ pressed }) => ({ width: '48.6%', flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: pressed ? theme.c.selectedBorder ?? theme.c.primary : theme.c.border, backgroundColor: theme.c.surfaceSubtle })}>
      <Text style={{ fontSize: 22 }}>{k.emoji}</Text>
      <View style={{ flex: 1, gap: 1 }}><Text numberOfLines={2} style={{ fontFamily: fonts.uiBold, fontSize: 13, lineHeight: 16, color: theme.c.text }}>{k.title}</Text><Text numberOfLines={2} style={{ fontSize: 11.5, lineHeight: 15, color: theme.c.muted }}>{k.hint}</Text></View>
    </Pressable>)}
  </View>;
}
/** .muse-reflections-empty */
export function EmptyPage({ text, action }: { text: string; action?: { label: string; onPress: () => void } }) {
  const { theme } = useTheme();
  return <View style={{ alignItems: 'center', gap: 10, paddingVertical: 32 }}>
    <MuseStar size={20} />
    <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18, color: theme.c.text, textAlign: 'center' }}>{text}</Text>
    {action ? <MuseButton primary height={38} label={action.label} onPress={action.onPress} style={{ paddingHorizontal: 14 }} /> : null}
  </View>;
}
/** The glass page every Intentions/Reflections period sits on (.muse-intentions-page / .muse-reflections-page). */
export function PagePanel({ children, gap = 14, pad = 14 }: { children: React.ReactNode; gap?: number; pad?: number }) {
  return <Card pad={0}><View style={{ padding: pad, gap }}>{children}</View></Card>;
}

// ---------- Ink on the page ----------
type InkProps = { value: string; onChange: (v: string) => void; placeholder?: string; label: string; max?: number; reading: boolean; style?: StyleProp<TextStyle>; center?: boolean; onSubmit?: () => void };
/**
 * .muse-intentions-line: a single line that reads as writing (a soft rule under it while editing). Reading hides an
 * empty line entirely (`:placeholder-shown{display:none}`).
 */
export function Line({ value, onChange, placeholder, label, max = 300, reading, style, onSubmit }: InkProps) {
  const { theme } = useTheme();
  if (reading) return value ? <Text style={[{ fontSize: 15, lineHeight: 21, color: theme.c.text, paddingVertical: 4, paddingHorizontal: 2 }, style]}>{value}</Text> : null;
  return <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.85)} maxLength={max} onSubmitEditing={onSubmit} blurOnSubmit={!onSubmit}
    style={[{ flex: 1, minHeight: 36, paddingHorizontal: 8, paddingVertical: 6, fontFamily: fonts.ui, fontSize: 15, color: theme.c.text, borderBottomWidth: 1, borderColor: theme.c.border, borderTopLeftRadius: 10, borderTopRightRadius: 10 }, style]} />;
}
/** .muse-intentions-writing: editorial writing on faint ruled lines (1.75 line height), ink until touched. */
export function Writing({ value, onChange, placeholder, label, max = 8000, reading, rows = 4, size = 16.5, italic, center }: InkProps & { rows?: number; size?: number; italic?: boolean }) {
  const { theme } = useTheme();
  const [h, setH] = useState(0), lh = Math.round(size * 1.75), font = italic ? fonts.editorialItalic : fonts.editorial;
  const text: TextStyle = { fontFamily: font, fontSize: size, lineHeight: lh, color: theme.c.text, textAlign: center ? 'center' : 'left' };
  if (reading) return value ? <Text style={[text, { paddingHorizontal: 4 }]}>{value}</Text> : null;
  const lines = Math.max(rows, Math.floor(h / lh));
  return <View onLayout={(e) => setH(e.nativeEvent.layout.height)} style={{ borderRadius: 12 }}>
    <View pointerEvents="none" style={{ position: 'absolute', left: 10, right: 10, top: 8 }}>{Array.from({ length: lines }, (_, i) => <View key={i} style={{ height: lh, borderBottomWidth: 1, borderColor: mixColor(theme.c.border, 0.8) }} />)}</View>
    <TextInput accessibilityLabel={label} multiline value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.85)} maxLength={max}
      style={[text, { minHeight: lh * rows + 16, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 8, textAlignVertical: 'top' }]} />
  </View>;
}
export const sectionPalette = ['#b57cff', '#2fc7e8', '#ff9f3d', '#ff5fae', '#7bd957', '#5b8dff'];
export const hairline: ViewStyle = { height: 1 };
