import { CardSky } from '@native/components/CardSky';
import React from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { solidTag, solidTone } from '@native/features/mindspace/MindspaceArchive';

/* Shared bits of Profile.css / Friends.css: panels, kickers, hints, labelled fields, tone pills, icon buttons. */

/** .muse-panel */
export function Panel({ children, gap = 12, style }: { children: React.ReactNode; gap?: number; style?: object }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={[{ gap, padding: 16, ...theme.lift, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }, style]}><CardSky radius={20} />{children}</View>;
}
/** Her Dec 10 idea (not in Production): a Customize section whose kicker row expands and collapses it, chevron on the right. */
export function SectionPanel({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const { theme } = useTheme(), c = theme.c, [open, setOpen] = React.useState(defaultOpen);
  return <Panel>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${title}, ${open ? 'collapse' : 'expand'}`} onPress={() => setOpen(!open)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28, marginVertical: -4 }}>
      <Kicker>{title}</Kicker>
      <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={16} color={c.muted} /></View>
    </Pressable>
    {open ? children : null}
  </Panel>;
}
/** .muse-kicker */
export function Kicker({ children }: { children: React.ReactNode }) { const { theme } = useTheme(); return <Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: 11.2, lineHeight: 15, letterSpacing: 1.8, textTransform: 'uppercase', color: theme.c.secondary }}>{children}</Text>; }
/** .muse-atelier-hint */
export function Hint({ children, tone }: { children: React.ReactNode; tone?: 'ok' | 'error' }) { const { theme } = useTheme(), c = theme.c; return <Text style={{ fontSize: 12.8, lineHeight: 18.6, color: tone === 'ok' ? c.success ?? '#1f8a5b' : tone === 'error' ? c.urgency : c.muted, fontFamily: tone ? fonts.uiSemibold : fonts.ui }}>{children}</Text>; }
/** .small-label */
export function SmallLabel({ children }: { children: React.ReactNode }) { const { theme } = useTheme(); return <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.2, letterSpacing: 1.1, textTransform: 'uppercase', color: theme.c.muted }}>{children}</Text>; }
/** .muse-field-label: small label over an input (with an optional @ prefix for usernames). */
export function LabeledInput({ label, prefix, hint, ...props }: TextInputProps & { label: string; prefix?: string; hint?: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ gap: 6, width: '100%' }}><SmallLabel>{label}</SmallLabel>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>{prefix ? <Text style={{ fontFamily: fonts.uiSemibold, color: c.muted }}>{prefix}</Text> : null}
      <TextInput accessibilityLabel={label} placeholderTextColor={c.muted} {...props} style={[{ flex: 1, minHeight: 44, paddingHorizontal: 12, paddingVertical: props.multiline ? 10 : 0, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 15, textAlignVertical: props.multiline ? 'top' : 'center' }, props.multiline ? { minHeight: 104 } : null]} /></View>
    {hint}
  </View>;
}
/** .muse-tone-pill */
/** `.muse-tone-pill` under app/solid-tags.css: opaque, the tone 36% into the background with a 78% edge; the tone rotates by position. */
export function TonePill({ label, index = 0 }: { label: string; index?: number }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, ...solidTag(theme, solidTone(theme, index)) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, lineHeight: 15.6, color: c.text }}>{label}</Text></View>;
}
/** .muse-icon-button: 34px square with an arrow or ✕. */
export function SquareButton({ label, glyph, onPress, disabled }: { label: string; glyph: string; onPress: () => void; disabled?: boolean }) {
  const { theme } = useTheme(), c = theme.c;
  return <MuseButton accessibilityLabel={label} disabled={disabled} onPress={onPress} height={40} style={{ width: 40, paddingHorizontal: 0, borderRadius: 10, backgroundColor: c.surfaceControl, opacity: disabled ? 0.35 : 1 }}><Text style={{ fontSize: 15, color: c.text }}>{glyph}</Text></MuseButton>;
}
/** A muse-button with a leading icon. */
export function IconLabelButton({ icon, label, onPress, primary, selected, disabled, count, flip }: { icon?: string; label: string; onPress: () => void; primary?: boolean; selected?: boolean; disabled?: boolean; count?: number; flip?: boolean }) {
  const { theme } = useTheme(), c = theme.c, ink = primary ? c.onAccent ?? '#fff' : selected ? c.selectedText : c.text;
  return <MuseButton primary={primary} selected={selected} disabled={disabled} onPress={onPress} accessibilityLabel={count ? `${label}, ${count} waiting` : label}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{icon ? <View style={flip ? { transform: [{ rotate: '180deg' }] } : undefined}><Icon name={icon} size={16} color={ink} /></View> : null}<Text style={{ fontFamily: fonts.uiMedium, fontSize: 14, color: ink }}>{label}</Text>{count ? <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 999, backgroundColor: c.pop ?? c.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, color: c.onAccent ?? '#fff' }}>{count}</Text></View> : null}</View></MuseButton>;
}
/** .muse-empty-state[data-variant=editorial] */
export function EditorialEmpty({ title, children, action, star = 22 }: { title: string; children?: React.ReactNode; action?: React.ReactNode; star?: number }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border }}>
    <MuseStar size={star} /><Text accessibilityRole="header" center style={{ fontFamily: fonts.editorialTitle, fontSize: 22, lineHeight: 28, color: c.text }}>{title}</Text>
    {children ? <Text center style={{ fontSize: 14.4, lineHeight: 21.6, color: c.muted }}>{children}</Text> : null}{action}
  </View>;
}
