import React from 'react';
import Svg, { Rect } from 'react-native-svg';
import { Pressable, TextInput, View } from 'react-native';
import { emotionCatalog } from '@/lib/emotions';
import { dateLabel, shiftDate, weekDates } from '@/lib/dates';
import type { DreamEntry } from '@/lib/whimsy/models';
import { dreamTypeMeta, pageWindow, type DreamSymbol, type Page } from '@/lib/whimsy/dreams';
import { Text } from '@native/components/Text';
import { mixColor } from '@native/components/MusePrimitives';
import { Icon, type IconName } from '@native/components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

export const emotionName = (id: string) => emotionCatalog.find((e) => e.id === id)?.name ?? id;
export const monthTitle = (month: string) => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T12:00:00Z`));
export const shortDate = (date: string) => new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
/** The symbol's own picture, or its category glyph when it has none (your own symbols). */
export const categoryGlyph: Record<string, string> = { 'Animals': '♞', 'Nature and Elements': '✿', 'Water': '≈', 'People and Relationships': '♡', 'Places and Buildings': '⌂', 'Objects': '◇', 'Transportation': '➶', 'Body and Health': '◌', 'Emotions': '☾', 'Actions and Events': '✦', 'Supernatural and Fantasy': '☽', 'Common Dream Scenarios': '✧', 'Your symbols': '✍' };
export const symbolGlyph = (s?: Pick<DreamSymbol, 'icon' | 'category'>) => s?.icon || categoryGlyph[s?.category ?? ''] || '✧';
export const dreamTypes = (d: DreamEntry) => d.classifications?.length ? d.classifications : d.lucid ? ['Lucid'] : [];

/** The theme ink behind a dream type's tone (dreamTypeMeta), and the night-sky ink of a dream card (--dream). */
export function useDreamInk() {
  const { theme } = useTheme();
  const c = theme.c as unknown as Record<string, string>;
  const tone = (t: string) => ({ primary: theme.c.primary, secondary: theme.c.secondary, pop: c.pop ?? c.chart2 ?? theme.c.primary, warm: c.warm ?? c.chart4 ?? theme.c.primary, neutral: theme.c.muted } as Record<string, string>)[t] ?? theme.c.muted;
  const chart = (n: number) => c[`chart${n}`] ?? theme.c.primary;
  const dream = (type?: string) => ({ vivid: chart(3), lucid: chart(6), nightmare: chart(2), recurring: chart(4), 'dream fragment': chart(5), fragment: chart(5), daydream: chart(7) } as Record<string, string>)[type?.toLowerCase() ?? ''] ?? chart(6);
  return { tone, chart, dream };
}

/** A dream type as a small theme-toned glyph and label (Lucid ◐, Nightmare ☾, Recurring ↻ …). */
export function DreamTypeBadge({ type, bare }: { type: string; bare?: boolean }) {
  const { theme } = useTheme();
  const meta = dreamTypeMeta[type] ?? { glyph: '✧', tone: 'neutral' }, tone = useDreamInk().tone(meta.tone);
  return <View accessibilityLabel={type} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: bare ? 0 : 2, paddingLeft: bare ? 0 : 6, paddingRight: bare ? 0 : 8, borderRadius: 999, borderWidth: bare ? 0 : 1, borderColor: mixColor(tone, 0.3), backgroundColor: bare ? 'transparent' : mixColor(tone, 0.12) }}>
    <Text style={{ fontSize: 13.5, lineHeight: 15, color: mixColor(tone, 0.8, theme.c.text) }}>{meta.glyph}</Text>
    <Text style={{ fontSize: 11.5, letterSpacing: 0.2, color: mixColor(tone, 0.8, theme.c.text) }}>{type}</Text>
  </View>;
}
/** .muse-dream-chip */
export function DreamChip({ label }: { label: string }) {
  const { theme } = useTheme();
  // .muse-dreamscapes .muse-dream-chip: 2px 9px, .74rem, no border, primary 9% into the control surface.
  return <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: 'transparent', backgroundColor: mixColor(theme.c.primary, 0.09, theme.c.surfaceControl ?? theme.c.surfaceSubtle) }}><Text style={{ fontSize: 11.84, lineHeight: 17.76, color: theme.c.text }}>{label}</Text></View>;
}
/** .muse-dream-artifact: a symbol link with its glyph (and an optional count). */
export function Artifact({ glyph, label, count, onPress }: { glyph: string; label: string; count?: number; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28, paddingVertical: 2, paddingLeft: 7, paddingRight: 10, borderRadius: 8, borderWidth: 1, borderColor: pressed ? c.selectedBorder ?? c.primary : mixColor(c.secondary, 0.3, c.border), backgroundColor: mixColor(c.secondary, 0.06, c.surfaceSubtle) })}>
    <Text style={{ fontSize: 13, color: c.secondary }}>{glyph}</Text><Text style={{ fontSize: 13, color: c.text }}>{label}</Text>{count !== undefined ? <Text style={{ fontSize: 11.5, color: c.muted, marginLeft: 2 }}>{count}</Text> : null}
  </Pressable>;
}
/** .muse-dream-type-chips > button / .muse-dream-chip-row > button: a pill toggle. */
export function PillToggle({ on, onPress, children, disabled, accessibilityLabel }: { on: boolean; onPress: () => void; children: React.ReactNode; disabled?: boolean; accessibilityLabel?: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ selected: on, disabled }} disabled={disabled} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingVertical: 4, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: on ? mixColor(c.primary, 0.12, c.surfaceSubtle) : c.surfaceSubtle, opacity: disabled ? 0.35 : 1 }}>
    {typeof children === 'string' ? <Text style={{ fontSize: 13, color: c.text }}>{children}</Text> : children}</Pressable>;
}
/** Intensity as five small dots, lit up to the value. */
export function Intensity({ value }: { value?: number }) {
  const { theme } = useTheme();
  if (value == null) return null;
  return <View accessibilityLabel={`Intensity ${value} of 5`} style={{ flexDirection: 'row', gap: 3, marginLeft: 4 }}>{[1, 2, 3, 4, 5].map((n) => <View key={n} style={{ width: 6, height: 6, borderRadius: 3, borderWidth: n <= value ? 0 : 1, borderColor: theme.c.border, backgroundColor: n <= value ? theme.c.secondary : theme.c.surfaceControl ?? theme.c.surfaceSubtle, shadowColor: theme.c.secondary, shadowOpacity: n <= value ? 0.6 : 0, shadowRadius: 3 }} />)}</View>;
}
/** .muse-dream-quiet: a dashed, italic note. */
export function Quiet({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  // .muse-dream-quiet: 1px dashed --glass-border, radius 14. Drawn as an SVG dash so it always shows on iOS.
  return <View onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (w !== box.w || h !== box.h) setBox({ w, h }); }} style={{ padding: 18, borderRadius: 14 }}>
    {box.w ? <Svg pointerEvents="none" width={box.w} height={box.h} style={{ position: 'absolute', left: 0, top: 0 }}><Rect x={0.5} y={0.5} width={box.w - 1} height={box.h - 1} rx={13.5} fill="none" stroke={theme.c.border} strokeWidth={1} strokeDasharray="4 3" /></Svg> : null}
    {typeof children === 'string' ? <Text style={{ textAlign: 'center', fontFamily: fonts.uiItalic, fontSize: 14, lineHeight: 20, color: theme.c.muted }}>{children}</Text> : children}</View>;
}
/** DreamPager: numbered pages with gaps, ‹ ›, and "1–12 of 62". Hidden when everything fits. */
export function DreamPager({ page, onPage, label }: { page: Page<unknown>; onPage: (n: number) => void; label: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  if (page.pages <= 1) return page.total ? <Text style={{ textAlign: 'right', fontSize: 11.52, lineHeight: 17.28, color: c.muted }}>{page.total} shown</Text> : null;
  const btn = (key: string, text: string, n: number, opts: { disabled?: boolean; current?: boolean; a11y: string }) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={opts.a11y} accessibilityState={{ disabled: opts.disabled, selected: opts.current }} disabled={opts.disabled} onPress={() => onPage(n)}
    style={{ minWidth: 36, height: 36, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: opts.current ? c.selectedBorder ?? c.primary : c.border, backgroundColor: opts.current ? mixColor(c.primary, 0.14, c.surfaceSubtle) : mixColor('#ffffff', 0.32), opacity: opts.disabled ? 0.35 : 1 }}>
    <Text style={{ fontFamily: opts.current ? fonts.uiBold : fonts.ui, fontSize: 14, color: c.text }}>{text}</Text></Pressable>;
  return <View accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 6 }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{page.start}–{page.end} of {page.total}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
      {btn('prev', '‹', page.page - 1, { disabled: page.page === 0, a11y: 'Previous page' })}
      {pageWindow(page.page, page.pages).map((p, i) => p === 'gap' ? <Text key={`g${i}`} style={{ color: c.muted }}>…</Text> : btn(String(p), String(p + 1), p, { current: p === page.page, a11y: `Page ${p + 1}` }))}
      {btn('next', '›', page.page + 1, { disabled: page.page >= page.pages - 1, a11y: 'Next page' })}
    </View>
  </View>;
}

/** A month of nights; each night shows a small glow per remembered dream. */
export function DreamCalendar({ month, setMonth, dreams, selected, today, onDate }: { month: string; setMonth: (m: string) => void; dreams: DreamEntry[]; selected: string; today: string; onDate: (d: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c, first = `${month}-01`, start = weekDates(first)[0]!, last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const offset = Math.round((Date.parse(first) - Date.parse(start)) / 864e5), days = Math.ceil((last + offset) / 7) * 7, counts = new Map<string, number>();
  for (const d of dreams) counts.set(d.date, (counts.get(d.date) ?? 0) + 1);
  const move = (n: number) => { const d = new Date(`${first}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const inMonth = dreams.filter((d) => d.date.startsWith(month)).length;
  const arrow = (t: string, n: number, a11y: string) => <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => move(n)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}><Text style={{ fontSize: 15, color: c.text }}>{t}</Text></Pressable>;
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      {arrow('‹', -1, 'Previous month')}
      <View style={{ alignItems: 'center' }}><Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>{monthTitle(month)}</Text><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{inMonth} {inMonth === 1 ? 'dream' : 'dreams'} remembered</Text></View>
      {arrow('›', 1, 'Next month')}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={{ width: `${100 / 7}%`, textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: 11, color: c.muted, marginBottom: 4 }}>{d}</Text>)}
      {Array.from({ length: days }, (_, i) => { const date = shiftDate(start, i), n = counts.get(date) ?? 0, on = selected === date, isToday = date === today;
        return <View key={date} style={{ width: `${100 / 7}%`, padding: 2.5 }}><Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${dateLabel(date)}, ${n} ${n === 1 ? 'dream' : 'dreams'}`} onPress={() => onDate(date)}
          style={{ minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : isToday ? mixColor(c.primary, 0.5, c.border) : c.border, backgroundColor: on ? mixColor(c.primary, 0.14, c.surfaceSubtle) : n ? mixColor(c.secondary, 0.06 * Math.min(n, 3), c.surfaceSubtle) : c.surfaceSubtle, opacity: date.slice(0, 7) !== month ? 0.45 : 1 }}>
          <Text style={{ fontSize: 13.5, color: c.text, fontVariant: ['tabular-nums'] }}>{Number(date.slice(8))}</Text>{n > 0 ? <Text style={{ fontSize: 10, lineHeight: 10, color: c.secondary }}>{'•'.repeat(Math.min(n, 3))}</Text> : null}</Pressable></View>; })}
    </View>
  </View>;
}

/** .muse-segmented.muse-dream-segmented: a pill group (pad 3, radius 999) of 36pt pills with a 14pt icon; the pressed
 * pill takes the theme's selected gradient, selected border and selected text at weight 600. 44pt tall overall. */
export function DreamSegmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string; icon: IconName }[]; onChange: (v: T) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: 'row', alignSelf: 'flex-start', gap: 3, padding: 3, borderWidth: 1, borderColor: c.border, borderRadius: 999, backgroundColor: c.surfaceSubtle }}>
    {options.map((o) => { const on = o.id === value; return <Pressable key={o.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.id)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent', overflow: 'hidden' }}>
      {on && theme.selected ? <LinearGradient {...theme.selected} style={{ position: 'absolute', inset: 0 }} /> : null}
      <Icon name={o.icon} size={14} color={on ? c.selectedText : c.muted} />
      <Text numberOfLines={1} style={{ fontFamily: on ? fonts.uiSemibold : fonts.ui, fontSize: 14, lineHeight: 21, color: on ? c.selectedText : c.muted }}>{o.label}</Text></Pressable>; })}
  </View>;
}

/** MuseSearch with the .muse-dream-search modifier: 46pt, radius 14, a 17pt glass, and a live "1 dream" count. */
export function DreamSearch({ label, value, onChange, placeholder, count, noun }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; count?: number; noun?: [string, string] }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
    <Icon name="search" size={17} color={c.muted} />
    <TextInput accessibilityLabel={label} value={value} placeholder={placeholder} placeholderTextColor={c.muted} onChangeText={onChange} clearButtonMode="while-editing" style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', paddingVertical: 0, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
    {count !== undefined ? <Text style={{ fontSize: 11.84, lineHeight: 17.76, color: c.muted, fontVariant: ['tabular-nums'] }}>{count} {noun ? (count === 1 ? noun[0] : noun[1]) : ''}</Text> : null}
  </View>;
}
