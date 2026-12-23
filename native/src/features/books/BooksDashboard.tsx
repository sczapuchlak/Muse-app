import { bookPosition } from '@/lib/whimsy/books';
import { CoverImage } from '@native/components/CoverImage';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { mixColor, rem } from '@native/components/MusePrimitives';
import { router } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { readPlanEntries, planEntries, periodOf, addToPlan, type PlanEntry } from '@/lib/books/reading-plans';
import {Last30Panel} from './Last30Panel';
import { Roulette } from './Roulette';
import { StreakPanel } from './StreakPanel';
import { upNextQueue } from '@/lib/books/up-next';
import { challengeFor, challengeProgress } from '@/lib/whimsy/reading-challenge';
import { monthProgress } from '@/lib/whimsy/reading-goals';
import { streakDetail, streakCelebration } from '@/lib/whimsy/reading-streak';
import Svg, { Path } from 'react-native-svg';
import { readingByDay } from '@/lib/whimsy/integrations';
import { completionEvents, cycleSessions, sessionSeconds } from '@/lib/whimsy/reading-stats';
import { shiftDate, weekDates } from '@/lib/dates';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, IconButton } from '@native/components/Controls';
import { Icon, IconTile } from '@native/components/Icon';
import { MuseModal } from '@native/components/MuseModal';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha, useInk } from '@native/theme/ink';
import { fonts, radius } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { supabase } from '@native/lib/supabase';
import { monthDay } from '@native/data/hooks';
import { Cover, LogSheet } from './shared';
import { LinearGradient as ExpoGradient } from 'expo-linear-gradient';
import { BookEditor } from './BookEditor';
import { monthInk } from './PlanArt';
import { DailyGoalSheet, GoalSheet, GradientCount } from './BooksEditors';
import { ReadingTimerCard, startTimer, useReadingTimer } from './ReadingTimer';
import { useProfile } from '@native/data/session';
import { activeDailyGoal, targetOn } from '@/lib/whimsy/daily-goal';

const monthLong = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${m}-01T12:00:00Z`));
const monthShort = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(`${m}-01T12:00:00Z`));
const open = (id: string) => router.push({ pathname: '/books/[id]', params: { id } });

/** Reading plan entries (the web's useReadingPlans read), shared by Dashboard and Reading Plan. */
export function usePlanEntries() {
  const [entries, setEntries] = useState<PlanEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const reload = () => readPlanEntries(supabase()).then(setEntries).catch(() => undefined).finally(() => setLoaded(true));
  useEffect(() => { void reload(); }, []);
  return { entries, loaded, reload, setEntries };
}

/** The web's GoalBar: one pill with the count written inside it. */
export function GoalBar({ done, target, unit = 'books', label }: { done: number; target: number; unit?: string; label?: string }) {
  const { theme } = useTheme();
  const ink = useInk();
  const pct = target ? Math.min(100, Math.round((done / target) * 100)) : 0;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`${done} of ${target} ${unit}`} style={{ height: 22, borderRadius: 11, backgroundColor: ink.fill, borderWidth: 1, borderColor: ink.line, overflow: 'hidden', justifyContent: 'center' }}>
      {pct ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(pct, 4)}%`, borderRadius: 11, backgroundColor: done >= target && target > 0 ? theme.c.cardIcon3 : theme.c.cardIcon2 }} /> : null}
      <Text variant="meta" center color={pct > 55 ? '#fff' : ink.text} style={{ fontFamily: fonts.uiSemibold, fontVariant: ['tabular-nums'] }}>{label ?? `${done} of ${target} ${unit} · ${pct}%`}</Text>
    </View>
  );
}
function CoverRow({ books, checks }: { books: Book[]; checks?: boolean }) {
  if (!books.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {books.slice(0, 6).map((b, i) => <Pressable key={`${b.id}-${i}`} onPress={() => open(b.id)} accessibilityLabel={b.title}><Cover book={b} size={30} />{checks && b.status === 'finished' ? <View style={{ position: 'absolute', right: -3, bottom: -3 }}><Icon name="check" size={12} strokeWidth={3} /></View> : null}</Pressable>)}
      {books.length > 6 ? <Text variant="meta" tone="muted" style={{ alignSelf: 'center' }}>+{books.length - 6}</Text> : null}
    </View>
  );
}
function Head({ icon, title, sub, onPress, tone = 1, right }: { icon: string; title: string; sub?: string; onPress?: () => void; tone?: MuseTone; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
      <IconTile name={icon} size={24} tone={tone} />
      <Pressable style={{ flex: 1 }} onPress={onPress} disabled={!onPress}><Text variant="section">{title}</Text>{sub ? <Text variant="meta" tone="muted">{sub}</Text> : null}</Pressable>
      {right}
      {onPress ? <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={16} /></View> : null}
    </View>
  );
}

/** Dark ink on light fills, white on dark (WCAG relative luminance). */
const inkOn = (hex: string) => { const m = hex.match(/^#([0-9a-f]{6})/i); if (!m) return '#fff'; const n = parseInt(m[1]!, 16), ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]! > 0.45 ? '#10131f' : '#ffffff'; };
/** An outlined icon square (the web's goal-row icon). */
function IconSquare({ icon }: { icon: string }) {
  const { theme } = useTheme();
  return <View style={{ width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: withAlpha(theme.c.cardMuted, 0.3), backgroundColor: withAlpha(theme.c.cardIcon2, 0.08), alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} prismatic /></View>;
}
function GoalRow({ icon, title, sub, pct }: { icon: string; title: string; sub: string; pct: number | null }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <IconSquare icon={icon} />
      <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: theme.c.cardInk }}>{title}</Text><Text variant="meta" tone="muted">{sub}</Text></View>
      {pct !== null ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 16, color: theme.c.cardInk }}>{pct}%</Text> : null}
    </View>
  );
}
/** The web's luminous progress: a dark track, the theme's progress gradient, and a glowing knob at the end. */
export function GlowBar({ value }: { value: number }) {
  const { theme } = useTheme();
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: withAlpha(theme.c.cardMuted, 0.18), justifyContent: 'center' }}>
      {v > 0 ? <ExpoGradient colors={[theme.c.progress1, theme.c.progress2, theme.c.progress3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${v * 100}%`, height: 8, borderRadius: 4 }} /> : null}
      {v > 0 && v < 1 ? <View style={{ position: 'absolute', left: `${v * 100}%`, marginLeft: -6, width: 12, height: 12, borderRadius: 6, backgroundColor: theme.c.progress3, borderWidth: 2, borderColor: '#fff', shadowColor: theme.c.progress3, shadowOpacity: 0.9, shadowRadius: 5 }} /> : null}
    </View>
  );
}
/**
 * Also reading: one book shows as a full-width card; more show as three equal columns of covers that scroll
 * sideways as a carousel (the card never grows), up to 10 books, then a See all tile that opens the Library.
 */
const ALSO_MAX = 10;
function AlsoReading({ books, sessions, onSeeAll }: { books: Book[]; sessions: ReadingSession[]; onSeeAll: () => void }) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const pctOf = (b: Book) => (b.totalPages ? Math.min(100, Math.round((bookPosition(b, sessions) / b.totalPages) * 100)) : null);
  if (books.length === 1) {
    const b = books[0]!, pct = pctOf(b);
    return (
      <Pressable onPress={() => open(b.id)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 8, borderRadius: 16, borderWidth: 1, borderColor: withAlpha(theme.c.cardMuted, 0.25) }}>
        <Cover book={b} size={52} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: theme.c.cardInk }} numberOfLines={2}>{b.title}</Text>
          {b.author ? <Text variant="meta" tone="muted" numberOfLines={1}>{b.author}</Text> : null}
          {pct !== null ? <><GlowBar value={pct / 100} /><Text variant="meta" tone="muted">{pct}% read</Text></> : <Text variant="meta" tone="muted">Progress not recorded</Text>}
        </View>
      </Pressable>
    );
  }
  const gap = 10, col = width ? (width - gap * 2) / 3 : 0, coverH = col * 1.5;
  const shown = books.slice(0, ALSO_MAX), more = books.length > ALSO_MAX;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEnabled={books.length > 3} snapToInterval={col + gap} decelerationRate="fast" contentContainerStyle={{ gap }}>
          {shown.map((b) => { const pct = pctOf(b); return (
            <Pressable key={b.id} accessibilityLabel={`${b.title}${pct !== null ? `, ${pct}% read` : ''}`} onPress={() => open(b.id)} style={{ width: col, gap: 5 }}>
              <View style={{ width: col, height: coverH, borderRadius: 8, overflow: 'hidden' }}><Cover book={b} size={col} /></View>
              <Text style={{ fontFamily: fonts.editorial, fontSize: 13.5, lineHeight: 17, height: 34, color: theme.c.cardInk }} numberOfLines={2}>{b.title}</Text>
              {pct !== null ? <><GlowBar value={pct / 100} /><Text variant="meta" tone="muted" style={{ fontSize: 11 }}>{pct}% read</Text></> : <Text variant="meta" tone="muted" style={{ fontSize: 11 }}>No progress yet</Text>}
            </Pressable>); })}
          {more ? (
            <Pressable accessibilityRole="button" onPress={onSeeAll} style={{ width: col, height: coverH, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: withAlpha(theme.c.cardMuted, 0.5), alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <Text style={{ fontFamily: fonts.editorial, fontSize: 15, color: theme.c.cardInk }}>See all</Text>
              <Text variant="meta" tone="muted">{books.length} books</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      ) : null}
      {books.length > 3 ? <Text variant="meta" tone="muted" style={{ fontSize: 11, marginTop: 6, textAlign: 'right' }}>Swipe for {Math.min(books.length, ALSO_MAX) - 3} more{more ? ' · See all at the end' : ''}</Text> : null}
    </View>
  );
}

/** .muse-dv3-meter: an 8px track (foreground 10%) and the theme's progress gradient with a soft glow; no knob. */
function Meter({ value }: { value: number }) {
  const { theme } = useTheme();
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)), c = theme.c;
  return (
    <View style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: withAlpha(c.cardInk, 0.1) }}>
      {v > 0 ? <ExpoGradient colors={[c.progress1, c.progress2, c.progress3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(v * 100, 3)}%`, height: 8, borderRadius: 4 }} /> : null}
    </View>
  );
}
/** .muse-dv3-thumb: a 30×45 cover; a book without a cover is a plain control-surface block (no title text). */
function Thumb({ book, w = 30 }: { book?: Book; w?: number }) {
  const { theme } = useTheme();
  return (
    <View style={{ width: w, height: w * 1.5, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderTopRightRadius: 4, borderBottomRightRadius: 4, overflow: 'hidden', backgroundColor: theme.c.surfaceControl, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 1, height: 2 } }}>
      <CoverImage uri={book?.coverUrl} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}
/** .muse-dv3-goal-icon: 32px, radius 12, the accent at 14% behind an accent glyph. */
function GoalIcon({ icon }: { icon: string }) {
  const { theme } = useTheme();
  return <View style={{ width: 32, height: 32, borderRadius: 12, backgroundColor: withAlpha(theme.c.primary, 0.14), alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={17} color={theme.c.primary} /></View>;
}
/** .muse-dv3-head: a 26px mark and the 1.35rem editorial title. */
function DashHead({ icon, tone, title, onPress, children }: { icon: string; tone: MuseTone; title: string; onPress?: () => void; children?: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, minHeight: 32 }}>
      <Pressable onPress={onPress} disabled={!onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><IconTile name={icon} size={26} tone={tone} /><Text style={{ fontFamily: fonts.editorial, fontSize: 21.6, lineHeight: 24, color: theme.c.cardInk }}>{title}</Text></Pressable>
      {children}
    </View>
  );
}
type YearP = { done: number; target: number; percent: number; reads: { readId: string; bookId: string; title: string; coverUrl?: string | null }[] };
type MonthP = { done: number; target: number; percent: number; source: string };
/** HomeV3 GoalsCompact on a phone: three rows divided by hairlines; Today is a tinted box once a daily goal exists. */
function GoalsCompact({ year, month, yearP, monthP, daily, onNewGoal, onAddGoal, onSetDaily, onPlan }: { onAddGoal: () => void; year: string; month: string; yearP: YearP | null; monthP: MonthP; daily: { minutes: number; target: number } | null; onNewGoal: (v: 'year' | 'month' | 'daily') => void; onSetDaily: () => void; onPlan: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, name = monthLong(month);
  const copy = (title: string, sub?: string) => <View style={{ flex: 1, minWidth: 0, gap: 1 }}><Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 15.2, color: c.cardInk }}>{title}</Text>{sub ? <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.cardMuted }}>{sub}</Text> : null}</View>;
  const pct = (n: number) => <Text style={{ width: 40, textAlign: 'right', fontFamily: fonts.uiBold, fontSize: 13.8, color: c.cardInk, fontVariant: ['tabular-nums'] }}>{n}%</Text>;
  const empty = (text: string) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="plus" size={13} color={c.primary} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.1, color: c.primary }}>{text}</Text></View>;
  const rule = { borderTopWidth: 1, borderTopColor: withAlpha(c.cardInk, 0.1) };
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 };
  const reads = yearP ? [...yearP.reads].reverse() : [];
  return (
    <Card>
      <DashHead icon="target" tone={1} title="Goals" onPress={onPlan}>
        <Pressable accessibilityRole="button" onPress={onAddGoal} style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}><Icon name="plus" size={13} /><Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.cardInk }}>Add goal</Text></Pressable>
      </DashHead>
      {yearP ? (
        <View style={{ paddingVertical: 10, paddingHorizontal: 4, gap: 8 }}>
          <View style={row}><GoalIcon icon="book" />{copy(`${year} reading goal`, `${yearP.done} of ${yearP.target} books`)}{pct(yearP.percent)}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={`${yearP.done} of ${yearP.target} books finished in ${year}`} contentContainerStyle={{ gap: 6, paddingTop: 2, paddingBottom: 6 }}>
            {Array.from({ length: Math.min(Math.max(yearP.target, yearP.done), 60) }, (_, i) => { const r = reads[i]; return r
              ? <Pressable key={r.readId} accessibilityLabel={r.title} onPress={() => open(r.bookId)}><Thumb book={{ title: r.title, coverUrl: r.coverUrl } as Book} /></Pressable>
              : <View key={`slot${i}`} style={{ width: 30, height: 45, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 5, borderBottomRightRadius: 5, borderWidth: 1.2, borderStyle: 'dashed', borderColor: withAlpha(c.cardInk, 0.26), alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.ui, fontSize: 9.9, color: c.cardMuted }}>{i + 1}</Text></View>; })}
          </ScrollView>
        </View>
      ) : (
        <Pressable onPress={() => onNewGoal('year')} style={[row, { paddingVertical: 10, paddingHorizontal: 4 }]}><GoalIcon icon="book" />{copy(`${year} reading goal`, 'Not set yet')}{empty('Set a goal')}</Pressable>
      )}
      {monthP.source !== 'none' ? (
        <Pressable onPress={onPlan} style={[rule, { paddingVertical: 10, paddingHorizontal: 4, gap: 6 }]}>
          <View style={row}><GoalIcon icon="calendar" />{copy(name, `${monthP.done} of ${monthP.target} books${monthP.source === 'plan' ? ' · from your plan' : ''}`)}{pct(monthP.percent)}</View>
          <View style={{ marginLeft: 44 }}><Meter value={monthP.percent / 100} /></View>
        </Pressable>
      ) : (
        <Pressable onPress={() => onNewGoal('month')} style={[row, rule, { paddingVertical: 10, paddingHorizontal: 4 }]}><GoalIcon icon="calendar" />{copy(name, 'Nothing planned yet')}{empty('Plan or set a goal')}</Pressable>
      )}
      {daily ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Today: ${daily.minutes} of ${daily.target} minutes. Change the daily goal`} onPress={onSetDaily}
          style={{ marginTop: 6, gap: 6, paddingVertical: 10, paddingLeft: 10, paddingRight: 14, borderRadius: 16, borderWidth: 1, borderColor: mixColor(c.primary, 0.35, c.border), backgroundColor: withAlpha(c.primary, 0.06) }}>
          <View style={row}>
            <GoalIcon icon="timer" />{copy('Today')}
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>{/* DailyGoal.css .muse-daily-count: baseline row. The SVG count aligns by its box bottom; its digits sit 20% of the box (1.15 × 1.4rem) higher, so it moves down by that much. */}<View style={{ transform: [{ translateY: rem(1.4) * 1.15 * 0.2 }] }}><GradientCount n={daily.minutes} /></View><Text style={{ fontFamily: fonts.ui, fontSize: 13.4, color: c.cardMuted }}>/ {daily.target} min{daily.minutes >= daily.target ? ' ✦' : ''}</Text></View>
          </View>
          <View style={{ marginLeft: 44 }}><Meter value={daily.minutes / daily.target} /></View>
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Set a daily goal" onPress={onSetDaily} style={[row, rule, { paddingVertical: 10, paddingHorizontal: 4 }]}><GoalIcon icon="timer" />{copy('Today', 'No daily goal')}{empty('Daily goal')}</Pressable>
      )}
    </Card>
  );
}
type UpItem = ReturnType<typeof upNextQueue>[number];
/** HomeV3 UpNextCompact on a phone: four 2:3 covers a page (gap 8), a tag on each, the title only (12.8px). */
function UpNextCompact({ items, month, onPlan, onSpin }: { items: UpItem[]; month: string; onPlan: () => void; onSpin: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [at, setAt] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / 4)), page = Math.min(at, pages - 1), shown = items.slice(page * 4, page * 4 + 4);
  const pager = (dir: -1 | 1) => { const off = dir < 0 ? page === 0 : page >= pages - 1; return <Pressable key={dir} accessibilityLabel={dir < 0 ? 'Previous books' : 'Next books'} disabled={off} onPress={() => setAt(page + dir)} style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, opacity: off ? 0.35 : 1 }}><View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={15} /></View></Pressable>; };
  const corner = { borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 9, borderBottomRightRadius: 9 };
  const tag = (label: string, first: boolean) => first
    ? <ExpoGradient colors={[c.pop, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 7, left: 7, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999 }}><Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 9.6, letterSpacing: 0.8, color: '#fff' }}>{label.toUpperCase()}</Text></ExpoGradient>
    : <View style={{ position: 'absolute', top: 7, left: 7, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, backgroundColor: 'rgba(18,12,31,0.72)' }}><Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 9.6, letterSpacing: 0.8, color: '#fff' }}>{label.toUpperCase()}</Text></View>;
  return (
    <Card>
      <DashHead icon="sparkle" tone={2} title="Up next" onPress={onPlan}>
        <Pressable onPress={onSpin} style={{ borderRadius: 999, overflow: 'hidden', shadowColor: c.primary, shadowOpacity: 0.45, shadowRadius: 8 }}>
          <ExpoGradient colors={[c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 32 }}>
            <Icon name="sparkle" size={13} color={inkOn(c.primary)} /><Text style={{ fontFamily: fonts.ui, fontSize: 13.1, color: inkOn(c.primary) }}>Spin a book</Text>
          </ExpoGradient>
        </Pressable>
        {pages > 1 ? <View style={{ marginLeft: 'auto', flexDirection: 'row', gap: 6 }}>{pager(-1)}{pager(1)}</View> : null}
      </DashHead>
      {items.length ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {shown.map((i, n) => { const m = monthInk(c, i.kind === 'month' ? i.period : month).m; return (
            <Pressable key={i.book.id} accessibilityLabel={`${page * 4 + n + 1}. ${i.book.title}`} onPress={() => open(i.book.id)} style={{ flex: 1, gap: 3 }}>
              <View style={[corner, { aspectRatio: 2 / 3, marginBottom: 6, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 9, shadowOffset: { width: 3, height: 8 } }]}>
                <CoverImage uri={i.book.coverUrl} style={{ width: '100%', height: '100%' }}
                  fallback={<ExpoGradient colors={[mixColor(m, 0.32, c.surfaceControl), c.surfaceControl]} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8 }}><Text center numberOfLines={4} style={{ fontFamily: fonts.editorial, fontSize: 11.8, color: c.cardInk }}>{i.book.title}</Text></ExpoGradient>} />
                {tag(page === 0 && n === 0 ? 'Next' : i.kind === 'month' ? monthShort(i.period) : 'Anytime', page === 0 && n === 0)}
              </View>
              <Text numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 12.8, lineHeight: 15, color: c.cardInk }}>{i.book.title}</Text>
            </Pressable>); })}
          {Array.from({ length: 4 - shown.length }, (_, n) => (
            <Pressable key={`room${n}`} accessibilityLabel={n === 0 ? 'Plan a book' : undefined} onPress={onPlan} style={{ flex: 1, gap: 3 }}>
              <View style={[corner, { aspectRatio: 2 / 3, marginBottom: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: withAlpha(c.cardInk, 0.24), backgroundColor: withAlpha(c.primary, 0.05), alignItems: 'center', justifyContent: 'center' }]}><Icon name="plus" size={18} color={c.cardMuted} /></View>
              {n === 0 ? <Text numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 12.8, lineHeight: 15, color: c.cardMuted }}>Plan a book</Text> : null}
            </Pressable>))}
        </View>
      ) : (
        <Pressable onPress={onPlan} style={{ paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: withAlpha(c.cardInk, 0.2), borderRadius: 14 }}><Text style={{ fontFamily: fonts.ui, fontSize: 13.8, color: c.cardMuted }}>Plan {monthLong(month)} and your next reads line up here.</Text></Pressable>
      )}
    </Card>
  );
}

const spanOf = (seconds: number) => { if (seconds < 60) return seconds ? 'under a minute' : ''; const m = Math.round(seconds / 60), h = Math.floor(m / 60); return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`; };
type Activity = { key: string; date: string; book?: Book; kind: 'session' | 'finished'; line: string; note?: string };
/** Recent activity (components/whimsy/goals/HomeV3.tsx): sittings and finished books, newest first, six rows a page
 * with the round pager; a session's note opens only when asked. Same rows and wording as the web. */
function RecentActivity({ books, sessions }: { books: Book[]; sessions: ReadingSession[] }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [at, setAt] = useState(0);
  const [openNote, setOpenNote] = useState<string | null>(null);
  const all = useMemo(() => {
    const byId = new Map(books.map((b) => [b.id, b]));
    const finished: Activity[] = completionEvents(books).filter((e) => e.completion.finishedOn).map((e) => { const own = cycleSessions(e.book, sessions, e.completion), secs = own.reduce((n, x) => n + sessionSeconds(x), 0); return { key: `f:${e.book.id}:${e.completion.id}`, date: e.completion.finishedOn, book: e.book, kind: 'finished', line: `Finished${own.length ? ` · ${own.length} ${own.length === 1 ? 'session' : 'sessions'}${secs ? ` · ${spanOf(secs)}` : ''}` : ''}` }; });
    const sat: Activity[] = sessions.map((x) => ({ key: `s:${x.id}`, date: x.date, book: byId.get(x.bookId), kind: 'session', line: [spanOf(sessionSeconds(x)), `${x.pages} ${x.pages === 1 ? 'page' : 'pages'}`].filter(Boolean).join(' · '), note: x.notes?.trim() || undefined }));
    return [...finished, ...sat].sort((p, q) => q.date.localeCompare(p.date) || (p.kind === 'finished' ? -1 : 1)).slice(0, 24);
  }, [books, sessions]);
  const PER = 6, pages = Math.max(1, Math.ceil(all.length / PER)), page = Math.min(at, pages - 1);
  const pagerBtn = (dir: -1 | 1) => { const off = dir < 0 ? page === 0 : page >= pages - 1; return (
    <Pressable accessibilityLabel={dir < 0 ? 'Previous activity' : 'Next activity'} disabled={off} onPress={() => setAt(page + dir)}
      style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, opacity: off ? 0.35 : 1 }}>
      <View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={15} /></View>
    </Pressable>); };
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <IconTile name="clock" size={26} tone={3} />
        <Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 21.6, color: c.cardInk }}>Recent activity</Text>
        {pages > 1 ? <View style={{ flexDirection: 'row', gap: 6 }}>{pagerBtn(-1)}{pagerBtn(1)}</View> : null}
      </View>
      {all.length ? all.slice(page * PER, page * PER + PER).map((a) => (
        <View key={a.key} style={{ marginBottom: 8, paddingVertical: 6, paddingLeft: 6, paddingRight: 10, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable onPress={() => a.book && open(a.book.id)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Thumb book={a.book} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.editorial, fontSize: 15.2, color: c.cardInk }} numberOfLines={1}>{a.book?.title ?? 'A book'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  {a.kind === 'finished' ? <View style={{ width: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffa23d' }}><Icon name="check" size={10} strokeWidth={3} color="#3f1d00" /></View> : null}
                  <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.ui, fontSize: 11.8, color: c.cardMuted }}>{a.line}</Text>
                </View>
              </View>
              <Text style={{ fontFamily: fonts.ui, fontSize: 11.8, color: c.cardMuted, fontVariant: ['tabular-nums'] }}>{monthDay(a.date)}</Text>
            </Pressable>
            {a.note ? <Pressable accessibilityState={{ expanded: openNote === a.key }} onPress={() => setOpenNote(openNote === a.key ? null : a.key)} style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: withAlpha(c.cardMuted, 0.3), backgroundColor: withAlpha(c.cardInk, 0.06) }}><Text variant="meta">Note</Text></Pressable> : null}
          </View>
          {a.note && openNote === a.key ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 14, lineHeight: 20, color: c.cardInk, marginTop: 6, marginLeft: 40 }}>{a.note}</Text> : null}
        </View>
      )) : <Text variant="meta" tone="muted">Your sittings and finished books show up here.</Text>}
    </Card>
  );
}

/** The current read, featured as the web's Reading Desk does. */
function FeaturedRead({ book, sessions, running, onStart, onLog, onMore }: { book: Book; sessions: ReadingSession[]; running: boolean; onStart: () => void; onLog: () => void; onMore: () => void }) {
  const { theme } = useTheme();
  const total = book.totalPages ?? 0, at = bookPosition(book, sessions), pct = total ? Math.min(100, Math.round((at / total) * 100)) : null;
  const mins = Math.round(sessions.filter((s) => s.bookId === book.id).reduce((n, s) => n + sessionSeconds(s), 0) / 60);
  const roundBtn = (icon: string, label: string, onPress: () => void) => <Pressable accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(theme.c.cardInk, 0.08) }}><Icon name={icon} size={18} /></Pressable>;
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: theme.c.cardMuted }}>Current read</Text>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <Pressable onPress={() => open(book.id)} style={{ borderRadius: 8, borderWidth: 1.5, borderColor: theme.c.cardIcon1, shadowColor: theme.c.cardIcon1, shadowOpacity: 0.55, shadowRadius: 10 }}><Cover book={book} size={92} /></Pressable>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 20, lineHeight: 24, color: theme.c.cardInk }} numberOfLines={2}>{book.title}</Text>
          {book.author ? <Text style={{ fontSize: 15, color: theme.c.cardMuted, fontFamily: fonts.ui }}>{book.author}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            {book.startedOn ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="calendar" size={14} /><Text variant="meta" tone="muted">Started {monthDay(book.startedOn)}</Text></View> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="timer" size={14} /><Text variant="meta" tone="muted">{mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`} read</Text></View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: 26, lineHeight: 34, color: theme.c.cardInk }}>{pct !== null ? `${pct}%` : `p. ${at}`}</Text>
            {total ? <Text variant="meta" tone="muted">{at} of {total} pages</Text> : null}
          </View>
          {total ? <GlowBar value={at / total} /> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Pressable onPress={onStart} disabled={running} style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, backgroundColor: theme.c.primary, opacity: pressed || running ? 0.75 : 1 })}>
          <Icon name="play" size={15} color={inkOn(theme.c.primary)} /><Text style={{ fontFamily: fonts.ui, fontSize: 14, color: inkOn(theme.c.primary) }}>{running ? 'Reading now' : 'Continue reading'}</Text>
        </Pressable>
        {roundBtn('plus', 'Log reading', onLog)}
        {roundBtn('more', 'More actions', onMore)}
      </View>
    </View>
  );
}

/** Books Dashboard, in the web's order (components/whimsy/goals/BooksHome.tsx BooksHomeTop + ReadingDesk). */
export function BooksDashboard({ records, today, reload, onTab }: { records: WhimsyRecords; today: string; reload: () => void; onTab: (t: 'plan' | 'atlas' | 'library') => void }) {
  const { theme } = useTheme();
  const { books, sessions, goals } = records;
  const plans = usePlanEntries();
  const [logBook, setLogBook] = useState<Book | null>(null);
  const [moveBook, setMoveBook] = useState<Book | null>(null);
  const [nextRead, setNextRead] = useState(false);
  const [spun] = useState<string | null>(null);
  const [roulette, setRoulette] = useState(false);
  const [goalSheet, setGoalSheet] = useState<null | 'ideas' | 'year' | 'month' | 'daily'>(null);
  const [dailyOpen, setDailyOpen] = useState(false);
  const timer = useReadingTimer();
  const { timeZone } = useProfile();
  const live = books.filter((b) => !b.archivedAt);
  const streak = useMemo(() => streakDetail(sessions, today), [sessions, today]);
  const celebrate = streakCelebration(streak, today);
  const upNext = upNextQueue(plans.entries, live, today, 12);
  const year = today.slice(0, 4), month = periodOf('month', today);
  const challenge = challengeFor(goals, year);
  const yearP = challenge ? challengeProgress(challenge, books, year, today) : null;
  const planned = planEntries(plans.entries, 'month', month).map((e) => live.find((b) => b.id === e.bookId)).filter((b): b is Book => !!b);
  const monthP = monthProgress(goals, books, planned, month);
  // The web's daily goal: the active minutes-per-day goal and its target for today (target history kept).
  const dailyGoal = activeDailyGoal(goals), dailyTarget = dailyGoal ? targetOn(dailyGoal, today) : null;
  const byDay = useMemo(() => { try { return readingByDay(sessions); } catch { return []; } }, [sessions]);
  const todayMinutes = Math.round((byDay.find((d) => d.date === today)?.seconds ?? 0) / 60);
  const last30 = Array.from({ length: 30 }, (_, i) => shiftDate(today, i - 29)).map((d) => byDay.find((x) => x.date === d) ?? { date: d, seconds: 0, pages: 0 });
  const max30 = Math.max(60, ...last30.map((d) => d.seconds));
  const reading = live.filter((b) => b.status === 'reading');
  const week = weekDates(today);
  return (
    <View style={{ gap: 10 }}>
      {/* 1 · Reading streak — the web's ReadingStreak panel */}
      <StreakPanel detail={streak} celebrate={celebrate} onPress={() => onTab('atlas')} />

      {/* 3 · Goals — HomeV3 GoalsCompact (DashV3.css, phone): the year with its covers, the month, Today */}
      <GoalsCompact year={year} month={month} yearP={yearP} monthP={monthP} daily={dailyGoal && dailyTarget ? { minutes: todayMinutes, target: dailyTarget } : null}
        onNewGoal={(v) => setGoalSheet(v)} onAddGoal={() => setGoalSheet('ideas')} onSetDaily={() => setDailyOpen(true)} onPlan={() => onTab('plan')} />

      {/* 4 · Currently reading — the web's Reading Desk: the current read featured, the rest below */}
      <Card>
        {/* Title centred on its icon (her Dec 18 note: it sat high); the count keeps the title's baseline. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <IconTile name="openbook" size={30} tone={5} />
          <Text style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 26, color: theme.c.cardInk }}>Currently reading{reading.length ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 15, color: theme.c.cardMuted }}>{'  '}{reading.length} {reading.length === 1 ? 'book' : 'books'}</Text> : null}</Text>
        </View>
        <ReadingTimerCard books={books} sessions={sessions} onBooks={reload} />
        {reading[0] ? <FeaturedRead book={reading[0]} sessions={sessions} running={timer.timer?.bookId === reading[0].id} onStart={() => { if (!timer.timer && timer.loaded) void startTimer(reading[0]!, sessions, today, timeZone, reload); }} onLog={() => setLogBook(reading[0]!)} onMore={() => setMoveBook(reading[0]!)} /> : null}
        {reading.length > 1 ? <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: theme.c.cardInk, marginTop: 14, marginBottom: 8, paddingTop: 12, borderTopWidth: 1, borderColor: withAlpha(theme.c.cardMuted, 0.15) }}>Also reading</Text> : null}
        {reading.length > 1 ? <AlsoReading books={reading.slice(1)} sessions={sessions} onSeeAll={() => onTab('library')} /> : null}
        {!reading.length ? (
          <View style={{ gap: 6, alignItems: 'flex-start' }}>
            <Text variant="title">Your next chapter is waiting.</Text>
            <Text variant="meta" tone="muted">{live.some((b) => b.status === 'planned') ? 'Your To Be Read shelf has possibilities. Choose one when you are ready to begin.' : 'Add something you are reading, or save a book to To Be Read for later.'}</Text>
            {live.some((b) => b.status === 'planned') ? <Button compact label="Choose your next read" onPress={() => setNextRead(true)} /> : <Button compact kind="secondary" label="Open library" onPress={() => onTab('library')} />}
          </View>
        ) : null}
      </Card>

      {/* Up next — HomeV3 UpNextCompact: four places a page, month-tinted blank covers, Next / month tags, dashed Plan a book */}
      <UpNextCompact items={upNext} month={month} onPlan={() => onTab('plan')} onSpin={() => setRoulette(true)} />

      {/* Your last 30 days — header with the range pill, stat tiles, then the daily bars */}
      <Last30Panel books={books} sessions={sessions} today={today} onExplore={()=>onTab('atlas')}/>

      {/* 6 · Recent activity (HomeV3 RecentActivity): sittings and finished books together, newest first */}
      <RecentActivity books={books} sessions={sessions} />

      {logBook ? <LogSheet visible book={logBook} sessions={sessions} onClose={() => { setLogBook(null); reload(); }} /> : null}
      <Roulette visible={roulette} books={books} plans={plans.entries} today={today} taken={new Set(planned.map((b) => b.id))} hint={`Spin to add a book to ${monthLong(month)}. Nothing is saved until you keep it.`} keepLabel={`Add to ${monthLong(month)}`}
        onKeep={(id) => { setRoulette(false); void addToPlan(supabase(), 'month', month, [id]).then(() => plans.reload()); }} onClose={() => setRoulette(false)} />
      <GoalSheet visible={!!goalSheet} goals={goals} today={today} initial={goalSheet ?? 'ideas'} onClose={() => setGoalSheet(null)} onSaved={reload} />
      {dailyOpen ? <DailyGoalSheet goals={goals} today={today} onClose={() => setDailyOpen(false)} onSaved={reload} /> : null}
      <BookEditor book={moveBook} visible={!!moveBook} onClose={() => setMoveBook(null)} onSaved={reload} />
      <MuseModal visible={nextRead} title="Choose your next read" onClose={() => setNextRead(false)}>
        <Text variant="meta" tone="muted">Move a book from To Be Read to Currently Reading. Its notes, progress and sessions stay with the same book.</Text>
        {live.filter((b) => b.status === 'planned').map((b) => (
          <View key={b.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Cover book={b} size={40} />
            <View style={{ flex: 1 }}><Text variant="heading" numberOfLines={2}>{b.title}</Text>{b.author ? <Text variant="meta" tone="muted">{b.author}</Text> : null}</View>
            <IconButton icon="play" filled label={`Start ${b.title}`} onPress={() => { setNextRead(false); setMoveBook(b); }} />
          </View>
        ))}
      </MuseModal>
    </View>
  );
}
