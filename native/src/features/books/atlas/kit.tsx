import React from 'react';
import { CoverImage } from '@native/components/CoverImage';
import { SectionBoundary } from '@native/components/SectionBoundary';
import { Image, Platform, Pressable, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Book } from '@/lib/whimsy/models';
import { dateLabel } from '@/lib/dates';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';

/** Formatters from components/whimsy/atlas/parts.tsx (web-only file), unchanged. */
export const duration = (seconds: number) => (seconds ? (seconds < 60 ? 'Less than a minute' : `${Math.round(seconds / 60)} min`) : 'Time not recorded');
export const compactTime = (sec: number) => (!sec ? '—' : sec < 60 ? '<1 min' : sec < 3600 ? `${Math.round(sec / 60)} min` : `${(sec / 3600).toFixed(1)} h`);
export const hours = (seconds: number) => (seconds < 3600 ? duration(seconds) : `${(seconds / 3600).toFixed(seconds < 36000 ? 1 : 0)} h`);
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const monthLabel = (month: string) => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T12:00:00Z`));
export const shortMonth = (start: string) => new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(`${start.slice(0, 7)}-01T12:00:00Z`));
export const yearDate = (date: string) => `${dateLabel(date)}, ${date.slice(0, 4)}`;

/** Graphics.tsx PALETTE: one colour per genre, format or time of day across the whole Atlas. */
export const PALETTE = ['#b57cff', '#2fc7e8', '#ff9f3d', '#ff5fae', '#7bd957', '#5b8dff', '#f2c230', '#f08a5d'] as const;
export const paletteAt = (i: number) => PALETTE[i % PALETTE.length]!;

/** parts.tsx atlasMarks: the coloured mark beside every Atlas panel title, chosen by subject. */
const atlasMarks: [RegExp, string, MuseTone][] = [[/goal|challenge/i, 'target', 1], [/top rated|rating/i, 'ribbon', 4], [/favorite/i, 'heart', 6], [/vibe|emoji/i, 'smile', 8], [/highlight|superlative/i, 'sparkle', 3], [/milestone/i, 'milestone', 7], [/pages/i, 'openbook', 2], [/time|rhythm|today|speed/i, 'clock', 5], [/month|year|period|finished|completed/i, 'calendar', 2], [/genre/i, 'palette', 3], [/habit|streak/i, 'streak', 4], [/format/i, 'journal', 5], [/author/i, 'quill', 6], [/series/i, 'series', 1]];
export function AtlasMark({ title, size = 24 }: { title: string; size?: number }) {
  const found = atlasMarks.find(([test]) => test.test(title));
  return <IconTile name={found?.[1] ?? 'bookshelf'} tone={found?.[2] ?? 1} size={size} />;
}

/** .muse-books-panel with .muse-books-panel-head: the mark, an editorial title, and anything on the right. */
export function Panel({ title, mark, right, children, gap = 12 }: { title: string; /** the web's AtlasMark title, when it differs from the heading */ mark?: string; right?: React.ReactNode; children: React.ReactNode; gap?: number }) {
  const { theme } = useTheme();
  return <Card><View style={{ gap }}>
    {/* .muse-books-panel-head: flex-wrap, space-between — what sits on the right drops under the title when both don't fit */}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 }}>
        <AtlasMark title={mark ?? title} />
        <Text style={{ flexShrink: 1, fontFamily: fonts.editorial, fontSize: 18.24, lineHeight: 21, color: theme.c.text }}>{title}</Text>
      </View>
      {right}
    </View>
    <SectionBoundary name={title}>{children}</SectionBoundary>
  </View></Card>;
}

/** .muse-yir2-seeall: a small pill on the control surface, in a panel head. */
export function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress}
    style={({ pressed }) => ({ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: pressed ? theme.c.selectedBorder : theme.c.border, backgroundColor: theme.c.surfaceControl })}>
    <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: theme.c.text }}>{label}</Text>
  </Pressable>;
}

/** Muted small text (.small-label / panel empty states). */
export function Muted({ children, center, size = 13 }: { children: React.ReactNode; center?: boolean; size?: number }) {
  const { theme } = useTheme();
  return <Text style={{ fontSize: size, lineHeight: size * 1.4, color: theme.c.muted, textAlign: center ? 'center' : undefined }}>{children}</Text>;
}

/** .muse-dna-pager: previous / next for a card that holds more than it shows. */
export function Pager({ at, pages, onAt, label }: { at: number; pages: number; onAt: (n: number) => void; label: string }) {
  const { theme } = useTheme();
  if (pages < 2) return null;
  const btn = (dir: -1 | 1) => <Pressable accessibilityRole="button" accessibilityLabel={`${dir < 0 ? 'Previous' : 'Next'} ${label}`} disabled={dir < 0 ? at === 0 : at >= pages - 1} hitSlop={6} onPress={() => onAt(at + dir)}
    style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, alignItems: 'center', justifyContent: 'center', opacity: (dir < 0 ? at === 0 : at >= pages - 1) ? 0.35 : 1 }}>
    <View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={13} color={theme.c.text} /></View>
  </Pressable>;
  return <View style={{ flexDirection: 'row', gap: 5 }}>{btn(-1)}{btn(1)}</View>;
}

export type Slice = { key: string; label: string; value: number; detail?: string; extra?: React.ReactNode };
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
};
/** Graphics.tsx Donut: a conic ring of palette slices (11px thick), the total in the middle. */
export function Donut({ slices, main, sub, label, size = 148 }: { slices: Slice[]; main: React.ReactNode; sub?: string; label: string; size?: number }) {
  const { theme } = useTheme();
  const total = slices.reduce((n, s) => n + Math.max(0, s.value), 0), r = size / 2 - 5.5;
  let at = 0;
  return <View accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      {total ? slices.map((s, i) => { const a0 = (at / total) * Math.PI * 2; at += Math.max(0, s.value); const a1 = (at / total) * Math.PI * 2;
        return a1 - a0 >= Math.PI * 2 - 1e-6 ? <Circle key={s.key} cx={size / 2} cy={size / 2} r={r} stroke={paletteAt(i)} strokeWidth={11} fill="none" /> : <Path key={s.key} d={arc(size / 2, size / 2, r, a0, a1)} stroke={paletteAt(i)} strokeWidth={11} fill="none" />; })
        : <Circle cx={size / 2} cy={size / 2} r={r} stroke={mixColor(theme.c.border, 0.7)} strokeWidth={11} fill="none" />}
    </Svg>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: size * 0.26, lineHeight: size * 0.3, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{main}</Text>
    {sub ? <Text style={{ fontSize: 11, color: theme.c.muted }}>{sub}</Text> : null}
  </View>;
}
/** Graphics.tsx ValueRing: a single-value ring from the accent to the pop colour; dashed when there's no value. */
export function ValueRing({ value, max, main, sub, label, size = 120 }: { value: number | null; max: number; main: React.ReactNode; sub?: string; label: string; size?: number }) {
  const { theme } = useTheme();
  const r = size / 2 - 5.5, k = value === null ? 0 : Math.min(1, value / max);
  return <View accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={mixColor(theme.c.border, 0.7)} strokeWidth={11} fill="none" strokeDasharray={value === null ? '6 6' : undefined} />
      <Defs><LinearGradient id="atlas-ring" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={theme.c.primary} /><Stop offset="1" stopColor={theme.c.pop ?? theme.c.secondary} /></LinearGradient></Defs>
      {k > 0 ? (k >= 0.9999 ? <Circle cx={size / 2} cy={size / 2} r={r} stroke="url(#atlas-ring)" strokeWidth={11} fill="none" /> : <Path d={arc(size / 2, size / 2, r, 0, k * Math.PI * 2)} stroke="url(#atlas-ring)" strokeWidth={11} fill="none" />) : null}
    </Svg>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: size * 0.26, lineHeight: size * 0.3, color: theme.c.text }}>{main}</Text>
    {sub ? <Text style={{ fontSize: 11, color: theme.c.muted }}>{sub}</Text> : null}
  </View>;
}

/** Graphics.tsx SegBar + .muse-segkey: a segmented bar with a dotted legend; empty segments left out. */
export function SegBar({ slices, label, note, height = 14 }: { slices: Slice[]; label: string; note?: string; height?: number }) {
  const { theme } = useTheme();
  const live = slices.filter((s) => s.value > 0), total = live.reduce((n, s) => n + s.value, 0);
  return <View style={{ gap: 10 }}>
    <View accessibilityRole="image" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 3, height, borderRadius: 999, overflow: 'hidden' }}>
      {live.map((s) => <View key={s.key} style={{ flexGrow: s.value, flexBasis: 0, minWidth: 10, backgroundColor: paletteAt(slices.indexOf(s)), borderRadius: 4 }} />)}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
      {live.map((s) => <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: paletteAt(slices.indexOf(s)) }} />
        <Text style={{ fontSize: 13, color: theme.c.muted }}>{s.label}</Text>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 13, color: theme.c.text }}>{s.detail ?? `${Math.round((100 * s.value) / total)}%`}</Text>
        {s.extra}
      </View>)}
    </View>
    {note ? <Muted>{note}</Muted> : null}
  </View>;
}

/** The covers' drop shadow (3px 8px 18px, .45): a filter on web, where an RN shadow paints a box behind the cover. */
export const coverShadow: ViewStyle = Platform.OS === 'web' ? ({ filter: 'drop-shadow(3px 7px 9px rgba(0,0,0,.4))' } as ViewStyle) : { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 9, shadowOffset: { width: 3, height: 8 } };

/** CoverCalendar Cover inside a fixed box: the cover image, or the title card when there is none. */
export function BookCover({ book, width, radius = 4 }: { book: Pick<Book, 'title' | 'coverUrl'> | undefined; width: number; radius?: number }) {
  const { theme } = useTheme();
  // A blank cover as Production lays it out: the title in Fraunces at 0.62rem, at the top, 4px in.
  return <CoverImage uri={book?.coverUrl} style={{ width, height: width * 1.5, borderRadius: radius }} fallback={<View style={{ width, height: width * 1.5, borderRadius: radius, backgroundColor: theme.c.surfaceControl, alignItems: 'center', justifyContent: 'flex-start', padding: 4, overflow: 'hidden' }}><Text numberOfLines={4} style={{ fontFamily: fonts.editorial, fontSize: width < 40 ? 7 : 9.92, lineHeight: width < 40 ? 7.7 : 10.91, textAlign: 'center', color: theme.c.cardInk }}>{book?.title?.slice(0, 22) ?? 'Book'}</Text></View>} />;
}
