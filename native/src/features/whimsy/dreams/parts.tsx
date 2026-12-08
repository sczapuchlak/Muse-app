import React from 'react';
import { Pressable, View } from 'react-native';
import { emotionCatalog } from '@/lib/emotions';
import { dateLabel, shiftDate, weekDates } from '@/lib/dates';
import type { DreamEntry } from '@/lib/whimsy/models';
import { dreamTypeMeta, pageWindow, type DreamSymbol, type Page } from '@/lib/whimsy/dreams';
import { Text } from '@native/components/Text';
import { mixColor } from '@native/components/MusePrimitives';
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
  return <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl ?? theme.c.surfaceSubtle }}><Text style={{ fontSize: 12.5, color: theme.c.text }}>{label}</Text></View>;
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
  return <View style={{ padding: 18, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border }}>{typeof children === 'string' ? <Text style={{ textAlign: 'center', fontStyle: 'italic', fontSize: 14, lineHeight: 20, color: theme.c.muted }}>{children}</Text> : children}</View>;
}
/** DreamPager: numbered pages with gaps, ‹ ›, and "1–12 of 62". Hidden when everything fits. */
export function DreamPager({ page, onPage, label }: { page: Page<unknown>; onPage: (n: number) => void; label: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  if (page.pages <= 1) return page.total ? <Text style={{ textAlign: 'right', fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{page.total} shown</Text> : null;
  const btn = (key: string, text: string, n: number, opts: { disabled?: boolean; current?: boolean; a11y: string }) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={opts.a11y} accessibilityState={{ disabled: opts.disabled, selected: opts.current }} disabled={opts.disabled} onPress={() => onPage(n)}
    style={{ minWidth: 36, height: 36, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: opts.current ? c.selectedBorder ?? c.primary : c.border, backgroundColor: opts.current ? mixColor(c.primary, 0.14, c.surfaceSubtle) : c.surfaceSubtle, opacity: opts.disabled ? 0.35 : 1 }}>
    <Text style={{ fontFamily: opts.current ? fonts.uiBold : fonts.ui, fontSize: 13.5, color: c.text }}>{text}</Text></Pressable>;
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
