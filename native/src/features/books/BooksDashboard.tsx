import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { readPlanEntries, planEntries, periodOf, addToPlan, type PlanEntry } from '@/lib/books/reading-plans';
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
import { Sheet } from '@native/components/Screen';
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
import { GoalSheet } from './BooksEditors';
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
function AlsoReading({ books, onSeeAll }: { books: Book[]; onSeeAll: () => void }) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const pctOf = (b: Book) => (b.totalPages ? Math.round(((b.currentPage ?? 0) / b.totalPages) * 100) : null);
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
      style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: withAlpha(c.cardMuted, 0.3), opacity: off ? 0.4 : 1 }}>
      <View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={15} /></View>
    </Pressable>); };
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <IconTile name="clock" size={30} tone={3} />
        <Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 22, color: c.cardInk }}>Recent activity</Text>
        {pages > 1 ? <View style={{ flexDirection: 'row', gap: 6 }}>{pagerBtn(-1)}{pagerBtn(1)}</View> : null}
      </View>
      {all.length ? all.slice(page * PER, page * PER + PER).map((a) => (
        <View key={a.key} style={{ marginBottom: 7, paddingVertical: 6, paddingLeft: 6, paddingRight: 10, borderRadius: 14, borderWidth: 1, borderColor: withAlpha(c.cardMuted, 0.22), backgroundColor: withAlpha(c.cardInk, 0.04) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable onPress={() => a.book && open(a.book.id)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {a.book ? <View style={{ borderRadius: 3, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 1, height: 2 } }}><Cover book={a.book} size={30} /></View> : <View style={{ width: 30, height: 45 }} />}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.editorial, fontSize: 15.5, color: c.cardInk }} numberOfLines={1}>{a.book?.title ?? 'A book'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  {a.kind === 'finished' ? <View style={{ width: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffa23d' }}><Icon name="check" size={10} strokeWidth={3} color="#3f1d00" /></View> : null}
                  <Text variant="meta" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{a.line}</Text>
                </View>
              </View>
              <Text variant="label" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{monthDay(a.date)}</Text>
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
  const total = book.totalPages ?? 0, at = book.currentPage ?? 0, pct = total ? Math.round((at / total) * 100) : null;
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
          <Icon name="play" size={15} color={inkOn(theme.c.primary)} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15.5, color: inkOn(theme.c.primary) }}>{running ? 'Reading now' : 'Continue reading'}</Text>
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
  const [goalSheet, setGoalSheet] = useState<null | 'year' | 'month' | 'daily'>(null);
  const timer = useReadingTimer();
  const { timeZone } = useProfile();
  const live = books.filter((b) => !b.archivedAt);
  const streak = useMemo(() => streakDetail(sessions, today), [sessions, today]);
  const celebrate = streakCelebration(streak, today);
  const upNext = upNextQueue(plans.entries, live, today, 8);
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

      {/* 3 · Goals — the web's Goals card: one row per goal, the year's cover shelf, the month's gradient bar, Today nested */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <IconTile name="target" size={30} tone={1} />
          <Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 22, color: theme.c.cardInk }}>Goals</Text>
          <Pressable onPress={() => setGoalSheet('year')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: withAlpha(theme.c.cardInk, 0.08) }}><Icon name="plus" size={14} /><Text variant="label">Add goal</Text></Pressable>
        </View>
        {yearP ? (
          <Pressable onPress={() => setGoalSheet('year')}>
            <GoalRow icon="journal" title={`${year} reading goal`} sub={`${yearP.done} of ${yearP.target} books`} pct={Math.round((yearP.done / Math.max(1, yearP.target)) * 100)} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 8, paddingLeft: 2 }}>
              {yearP.reads.map((r) => books.find((b) => b.id === r.bookId)).filter((b): b is Book => !!b).map((b, i) => <Pressable key={`${b.id}-${i}`} onPress={() => open(b.id)}><Cover book={b} size={34} /></Pressable>)}
              {Array.from({ length: Math.max(0, Math.min(3, yearP.target - yearP.done)) }, (_, i) => <View key={i} style={{ width: 34, height: 51, borderRadius: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: withAlpha(theme.c.cardMuted, 0.5), alignItems: 'center', justifyContent: 'center' }}><Text variant="meta" tone="muted">{yearP.done + i + 1}</Text></View>)}
            </ScrollView>
          </Pressable>
        ) : <Pressable onPress={() => setGoalSheet('year')}><GoalRow icon="journal" title={`${year} reading goal`} sub="Set a challenge for the year" pct={null} /></Pressable>}
        <View style={{ height: 1, backgroundColor: withAlpha(theme.c.cardMuted, 0.18), marginVertical: 10 }} />
        <Pressable onPress={() => setGoalSheet('month')}>
          <GoalRow icon="calendar" title={monthLong(month)} sub={monthP.target ? `${monthP.done} of ${monthP.target} books` : 'Plan or set a goal for the month'} pct={monthP.target ? Math.round((monthP.done / monthP.target) * 100) : null} />
          {monthP.target ? <View style={{ marginLeft: 46, marginTop: 6 }}><GlowBar value={monthP.done / monthP.target} /></View> : null}
        </Pressable>
        <Pressable onPress={() => setGoalSheet('daily')} style={{ marginTop: 10, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: withAlpha(theme.c.selectedBorder, 0.6), backgroundColor: withAlpha(theme.c.selectedBorder, 0.07) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <IconSquare icon="timer" />
            <Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 16, color: theme.c.cardInk }}>Today</Text>
            {dailyGoal && dailyTarget ? <Text><Text style={{ fontFamily: fonts.editorialNumeric, fontSize: 30, lineHeight: 38, color: theme.c.cardIcon3 }}>{todayMinutes}</Text><Text variant="label" tone="muted"> / {dailyTarget} min</Text></Text> : <Text variant="meta" tone="link">Set a daily goal</Text>}
          </View>
          {dailyGoal && dailyTarget ? <View style={{ marginTop: 8 }}><GlowBar value={todayMinutes / dailyTarget} /></View> : null}
        </Pressable>
      </Card>

      {/* 4 · Currently reading — the web's Reading Desk: the current read featured, the rest below */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
          <View style={{ alignSelf: 'center' }}><IconTile name="openbook" size={30} tone={5} /></View>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 22, color: theme.c.cardInk }}>Currently reading</Text>
          {reading.length ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 15, color: theme.c.cardMuted }}>{reading.length} {reading.length === 1 ? 'book' : 'books'}</Text> : null}
        </View>
        <ReadingTimerCard books={books} sessions={sessions} onBooks={reload} />
        {reading[0] ? <FeaturedRead book={reading[0]} sessions={sessions} running={timer.timer?.bookId === reading[0].id} onStart={() => { if (!timer.timer && timer.loaded) void startTimer(reading[0]!, sessions, today, timeZone, reload); }} onLog={() => setLogBook(reading[0]!)} onMore={() => setMoveBook(reading[0]!)} /> : null}
        {reading.length > 1 ? <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: theme.c.cardInk, marginTop: 14, marginBottom: 8, paddingTop: 12, borderTopWidth: 1, borderColor: withAlpha(theme.c.cardMuted, 0.15) }}>Also reading</Text> : null}
        {reading.length > 1 ? <AlsoReading books={reading.slice(1)} onSeeAll={() => onTab('library')} /> : null}
        {!reading.length ? (
          <View style={{ gap: 6, alignItems: 'flex-start' }}>
            <Text variant="title">Your next chapter is waiting.</Text>
            <Text variant="meta" tone="muted">{live.some((b) => b.status === 'planned') ? 'Your To Be Read shelf has possibilities. Choose one when you are ready to begin.' : 'Add something you are reading, or save a book to To Be Read for later.'}</Text>
            {live.some((b) => b.status === 'planned') ? <Button compact label="Choose your next read" onPress={() => setNextRead(true)} /> : <Button compact kind="secondary" label="Open library" onPress={() => onTab('library')} />}
          </View>
        ) : null}
      </Card>

      {/* Up next — the web's shelf: four slots, NEXT badge, dashed "Plan a book" slots, glowing Spin a book pill */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <IconTile name="sparkle" size={30} tone={2} />
          <Pressable onPress={() => onTab('plan')}><Text style={{ fontFamily: fonts.editorial, fontSize: 22, color: theme.c.cardInk }}>Up next</Text></Pressable>
          <Pressable onPress={() => setRoulette(true)} style={{ borderRadius: 18, overflow: 'hidden', shadowColor: theme.c.primary, shadowOpacity: 0.55, shadowRadius: 8 }}>
            <ExpoGradient colors={[theme.c.primary, theme.c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 34 }}>
              <Icon name="sparkle" size={13} color={inkOn(theme.c.primary)} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: inkOn(theme.c.primary) }}>Spin a book</Text>
            </ExpoGradient>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {Array.from({ length: 4 }, (_, n) => upNext[n]).map((item, n) => item ? (
            <Pressable key={item.book.id} onPress={() => open(item.book.id)} style={{ flex: 1, gap: 4 }}>
              <View style={{ aspectRatio: 0.66, borderRadius: 6, overflow: 'hidden', backgroundColor: withAlpha(theme.c.cardMuted, 0.12) }}>
                <Cover book={item.book} size={120} />
                {n === 0 ? <View style={{ position: 'absolute', top: 6, left: 6, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 8, backgroundColor: theme.c.pop }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 0.8, color: '#fff' }}>NEXT</Text></View> : null}
              </View>
              <Text style={{ fontFamily: fonts.editorial, fontSize: 13.5, color: theme.c.cardInk }} numberOfLines={1}>{item.book.title}</Text>
            </Pressable>
          ) : (
            <Pressable key={`open${n}`} onPress={() => onTab('plan')} style={{ flex: 1, gap: 4 }} accessibilityLabel="Plan a book">
              <View style={{ aspectRatio: 0.66, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: withAlpha(theme.c.cardMuted, 0.45), alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={18} color={theme.c.cardMuted} /></View>
              <Text style={{ fontFamily: fonts.editorial, fontSize: 13.5, color: theme.c.cardMuted }} numberOfLines={1}>{n === upNext.length ? 'Plan a book' : ' '}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {/* Your last 30 days — header with the range pill, stat tiles, then the daily bars */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <IconTile name="trend" size={30} tone={6} />
          <Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 21, color: theme.c.cardInk }} numberOfLines={1}>Your last 30 days</Text>
          <View style={{ paddingHorizontal: 10, height: 28, borderRadius: 14, justifyContent: 'center', backgroundColor: withAlpha(theme.c.cardInk, 0.08) }}><Text variant="label">{monthDay(last30[0]!.date)} – {monthDay(today)}</Text></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
          {[['PAGES READ', String(last30.reduce((n, d) => n + d.pages, 0))], ['BOOKS FINISHED', String(completionEvents(books).filter((e) => e.completion.finishedOn >= last30[0]!.date).length)], ['TIME READING', (() => { const m = Math.round(last30.reduce((n, d) => n + d.seconds, 0) / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; })()]].map(([l, v]) => (
            <View key={l} style={{ flex: 1, padding: 8, borderRadius: 14, borderWidth: 1, borderColor: withAlpha(theme.c.cardMuted, 0.25) }}>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 9.5, letterSpacing: 1, color: theme.c.cardMuted }} numberOfLines={1}>{l}</Text>
              <Text style={{ fontFamily: fonts.uiBold, fontSize: 20, color: theme.c.cardInk }}>{v}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 46 }} accessibilityLabel="Minutes read per day, last 30 days">
          {last30.map((d) => <View key={d.date} style={{ flex: 1, height: Math.max(2, (d.seconds / max30) * 44), borderRadius: 2, backgroundColor: d.seconds ? theme.c.cardIcon1 : withAlpha(theme.c.cardMuted, 0.15) }} />)}
        </View>
      </Card>

      {/* 6 · Recent activity (HomeV3 RecentActivity): sittings and finished books together, newest first */}
      <RecentActivity books={books} sessions={sessions} />

      {logBook ? <LogSheet visible book={logBook} sessions={sessions} onClose={() => { setLogBook(null); reload(); }} /> : null}
      <Roulette visible={roulette} books={books} plans={plans.entries} today={today} taken={new Set(planned.map((b) => b.id))} hint={`Spin to add a book to ${monthLong(month)}. Nothing is saved until you keep it.`} keepLabel={`Add to ${monthLong(month)}`}
        onKeep={(id) => { setRoulette(false); void addToPlan(supabase(), 'month', month, [id]).then(() => plans.reload()); }} onClose={() => setRoulette(false)} />
      <GoalSheet visible={!!goalSheet} goals={goals} today={today} initial={goalSheet ?? 'year'} onClose={() => setGoalSheet(null)} onSaved={reload} />
      <BookEditor book={moveBook} visible={!!moveBook} onClose={() => setMoveBook(null)} onSaved={reload} />
      <Sheet visible={nextRead} title="Choose your next read" onClose={() => setNextRead(false)}>
        <Text variant="meta" tone="muted">Move a book from To Be Read to Currently Reading. Its notes, progress and sessions stay with the same book.</Text>
        {live.filter((b) => b.status === 'planned').map((b) => (
          <View key={b.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Cover book={b} size={40} />
            <View style={{ flex: 1 }}><Text variant="heading" numberOfLines={2}>{b.title}</Text>{b.author ? <Text variant="meta" tone="muted">{b.author}</Text> : null}</View>
            <IconButton icon="play" filled label={`Start ${b.title}`} onPress={() => { setNextRead(false); setMoveBook(b); }} />
          </View>
        ))}
      </Sheet>
    </View>
  );
}
