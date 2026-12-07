import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { readPlanEntries, planEntries, periodOf, addToPlan, type PlanEntry } from '@/lib/books/reading-plans';
import { Roulette } from './Roulette';
import { upNextQueue } from '@/lib/books/up-next';
import { challengeFor, challengeProgress } from '@/lib/whimsy/reading-challenge';
import { monthProgress } from '@/lib/whimsy/reading-goals';
import { streakDetail, streakCelebration } from '@/lib/whimsy/reading-streak';
import Svg, { Path } from 'react-native-svg';
import { readingByDay } from '@/lib/whimsy/integrations';
import { completionEvents, sessionSeconds } from '@/lib/whimsy/reading-stats';
import { shiftDate, weekDates } from '@/lib/dates';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, IconButton } from '@native/components/Controls';
import { Icon, IconTile } from '@native/components/Icon';
import { Sheet } from '@native/components/Screen';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha, useInk } from '@native/theme/ink';
import { fonts, radius } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { monthDay } from '@native/data/hooks';
import { Cover, LogSheet } from './BooksScreen';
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
function Head({ icon, title, sub, onPress, tone = 0, right }: { icon: string; title: string; sub?: string; onPress?: () => void; tone?: 0 | 1 | 2; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
      <IconTile name={icon} size={24} tone={tone} />
      <Pressable style={{ flex: 1 }} onPress={onPress} disabled={!onPress}><Text variant="section">{title}</Text>{sub ? <Text variant="meta" tone="muted">{sub}</Text> : null}</Pressable>
      {right}
      {onPress ? <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={16} /></View> : null}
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
  const finished = completionEvents(books).sort((a, b) => b.completion.finishedOn.localeCompare(a.completion.finishedOn)).slice(0, 8);
  const recent = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const week = weekDates(today);
  return (
    <View style={{ gap: 10 }}>
      {/* 1 · Reading streak (components/whimsy/ReadingStreak.tsx): count, week of hearts, milestone / keep-it / best */}
      <Card onPress={() => onTab('atlas')} accessibilityLabel={`Reading streak: ${streak.current} days${streak.readToday ? '' : ', read today to keep it going'}. Personal best ${streak.longest} days.`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ alignItems: 'center', minWidth: 54 }}>
            <Text variant="display" style={{ fontSize: 32, lineHeight: 36, fontVariant: ['tabular-nums'] }}>{streak.current}</Text>
            <Text variant="meta" tone="muted">{streak.current === 1 ? 'day' : 'day streak'}</Text>
          </View>
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
            {streak.week.map((d) => (
              <View key={d.date} style={{ alignItems: 'center', gap: 2 }}>
                <Svg width={20} height={18} viewBox="0 0 24 22"><Path d="M12 21s-8.5-5.3-10.4-10.2C.3 7.4 2.4 3 6.6 3c2.4 0 4 1.4 5.4 3.3C13.4 4.4 15 3 17.4 3c4.2 0 6.3 4.4 5 7.8C20.5 15.7 12 21 12 21Z" fill={d.read ? theme.c.cardIcon1 : 'none'} stroke={d.today ? theme.c.cardAccent : withAlpha(theme.c.cardMuted, 0.5)} strokeWidth={d.today ? 2 : 1.4} /></Svg>
                <Text variant="meta" style={{ fontSize: 10, fontFamily: d.today ? fonts.uiBold : fonts.uiMedium }} tone={d.today ? 'accent' : 'muted'}>{new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`))}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 4 }}>
          {celebrate ? <Text variant="label" tone="accent" style={{ fontStyle: 'italic' }}>✦ {celebrate}-day streak!</Text> : streak.current > 0 && !streak.readToday ? <Text variant="label" tone="accent" style={{ fontStyle: 'italic' }}>Read today to keep it</Text> : <Text variant="label" tone="muted">Best <Text variant="label" style={{ fontFamily: fonts.uiBold }}>{streak.longest}</Text></Text>}
          <Text variant="label" tone="muted"> ›</Text>
        </View>
      </Card>

      {/* 2 · Up next, from the reading plan */}
      <Card>
        <Head icon="dice" title={`Up next${upNext.length ? ` · ${upNext.length}` : ''}`} sub="From your reading plan" tone={1} onPress={() => onTab('plan')}
          right={<Chip icon="sparkle" label="Spin a book" onPress={() => setRoulette(true)} />} />
        {upNext.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {upNext.map((i, n) => (
              <Pressable key={i.book.id} onPress={() => open(i.book.id)} accessibilityLabel={`${n + 1}. ${i.book.title}`} style={{ width: 78, gap: 2 }}>
                <View style={{ borderRadius: 6, borderWidth: spun === i.book.id ? 2 : 0, borderColor: theme.c.cardAccent }}>
                  <Cover book={i.book} size={78} />
                  {n === 0 ? <View style={{ position: 'absolute', top: 4, left: 4, paddingHorizontal: 5, borderRadius: 6, backgroundColor: theme.c.action }}><Text variant="meta" color={theme.c.onAccent} style={{ fontSize: 10 }}>Next</Text></View> : null}
                  {spun === i.book.id ? <View style={{ position: 'absolute', bottom: 4, right: 4 }}><IconTile name="sparkle" size={18} /></View> : null}
                </View>
                <Text variant="meta" numberOfLines={2} style={{ fontFamily: fonts.uiSemibold }}>{i.book.title}</Text>
                <Text variant="meta" tone="muted" numberOfLines={1} style={{ fontSize: 10 }}>{i.book.author || 'Author not recorded'}</Text>
                <Text variant="meta" color={i.kind === 'month' ? monthInk(theme.c, i.period).m : undefined} tone="accent" style={{ fontSize: 10, fontFamily: fonts.uiSemibold }}>{i.kind === 'month' ? monthShort(i.period) : 'Anytime'}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : plans.loaded ? (
          <Pressable onPress={() => onTab('plan')} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 8, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: withAlpha(theme.c.cardMuted, 0.4) }}>
            <Icon name="plus" size={18} /><View><Text variant="label">Plan {monthLong(month)}</Text><Text variant="meta" tone="muted">Your next reads line up here, in order.</Text></View>
          </Pressable>
        ) : null}
      </Card>

      {/* 3 · Goals */}
      <Card>
        <Head icon="favorite" title="Goals" tone={2} right={<Chip icon="edit" label="Edit" onPress={() => setGoalSheet('year')} />} />
        <View style={{ gap: 8 }}>
          {yearP ? <View style={{ gap: 4 }}><Text variant="label">{year} reading challenge</Text><GoalBar done={yearP.done} target={yearP.target} /><CoverRow books={yearP.reads.map((r) => books.find((b) => b.id === r.bookId)).filter((b): b is Book => !!b)} checks /></View>
            : <Pressable onPress={() => setGoalSheet('year')}><Text variant="meta" tone="link">Set a {year} reading challenge</Text></Pressable>}
          {monthP.target ? <View style={{ gap: 4 }}><Text variant="label">{monthLong(month)}{monthP.source === 'plan' ? ' · from your plan' : ''}</Text><GoalBar done={monthP.done} target={monthP.target} /><CoverRow books={planned} checks /></View> : null}
          {dailyGoal && dailyTarget ? <View style={{ gap: 4 }}><Text variant="label">Daily goal</Text><GoalBar done={todayMinutes} target={dailyTarget} unit="minutes" /></View> : <Pressable onPress={() => setGoalSheet('daily')}><Text variant="meta" tone="link">Set a daily reading goal</Text></Pressable>}
        </View>
      </Card>

      {/* 4 · Reading Desk (currently reading) */}
      <Card>
        <Head icon="bookshelf" title="Reading Desk" sub={reading.length ? `${reading.length} on the go` : undefined} tone={0} />
        <ReadingTimerCard books={books} sessions={sessions} onBooks={reload} />
        {reading.map((b) => {
          const total = b.totalPages ?? 0, at = b.currentPage ?? 0, pct = total ? Math.round((at / total) * 100) : null;
          const mins = Math.round(sessions.filter((s) => s.bookId === b.id).reduce((n, s) => n + sessionSeconds(s), 0) / 60);
          return (
            <View key={b.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
              <Pressable onPress={() => open(b.id)}><Cover book={b} size={46} /></Pressable>
              <View style={{ flex: 1, gap: 3 }}>
                <Text variant="heading" numberOfLines={1}>{b.title}</Text>
                {total ? <GoalBar done={at} target={total} label={`p. ${at} of ${total} · ${pct}%`} /> : <Text variant="meta" tone="muted">Page {at}</Text>}
                <Text variant="meta" tone="muted">{Math.floor(mins / 60)}h {mins % 60}m read{b.startedOn ? ` · since ${monthDay(b.startedOn)}` : ''}</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Chip icon="bookmark" label="Log" onPress={() => setLogBook(b)} />
                  <Chip icon="arrow" label="Move" onPress={() => setMoveBook(b)} />
                  <Chip icon="timer" label={timer.timer?.bookId === b.id ? 'Reading…' : 'Start'} selected={timer.timer?.bookId === b.id} onPress={() => { if (!timer.timer && timer.loaded) void startTimer(b, sessions, today, timeZone, reload); }} />
                </View>
              </View>
            </View>
          );
        })}
        {!reading.length ? (
          <View style={{ gap: 6, alignItems: 'flex-start' }}>
            <Text variant="title">Your next chapter is waiting.</Text>
            <Text variant="meta" tone="muted">{live.some((b) => b.status === 'planned') ? 'Your To Be Read shelf has possibilities. Choose one when you are ready to begin.' : 'Add something you are reading, or save a book to To Be Read for later.'}</Text>
            {live.some((b) => b.status === 'planned') ? <Button compact label="Choose your next read" onPress={() => setNextRead(true)} /> : <Button compact kind="secondary" label="Open library" onPress={() => onTab('library')} />}
          </View>
        ) : null}
      </Card>

      {/* 5 · Last 30 days */}
      <Card>
        <Head icon="chart" title="Last 30 days" sub={`${Math.round(last30.reduce((n, d) => n + d.seconds, 0) / 60)} min · ${last30.reduce((n, d) => n + d.pages, 0)} pages · ${last30.filter((d) => d.seconds > 0 || d.pages > 0).length} days`} tone={1} onPress={() => onTab('atlas')} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 46 }} accessibilityLabel="Minutes read per day, last 30 days">
          {last30.map((d) => <View key={d.date} style={{ flex: 1, height: Math.max(2, (d.seconds / max30) * 44), borderRadius: 2, backgroundColor: d.seconds ? theme.c.cardIcon1 : withAlpha(theme.c.cardMuted, 0.15) }} />)}
        </View>
      </Card>

      {/* 6 · Recently finished and recent reading sessions */}
      <Card>
        <Head icon="check" title="Recently finished" tone={2} onPress={() => onTab('library')} />
        {finished.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {finished.map((e) => <Pressable key={`${e.book.id}-${e.completion.id}`} onPress={() => open(e.book.id)} style={{ width: 62, gap: 2 }}><Cover book={e.book} size={62} /><Text variant="meta" tone="muted" style={{ fontSize: 10 }}>{monthDay(e.completion.finishedOn)}{e.completion.rating ? ` · ${e.completion.rating}★` : ''}</Text></Pressable>)}
          </ScrollView>
        ) : <Text variant="meta" tone="muted">Finished books land here.</Text>}
        <Text variant="label" style={{ marginTop: 10, marginBottom: 2 }}>Recent reading sessions</Text>
        {recent.map((s: ReadingSession) => { const b = books.find((x) => x.id === s.bookId); return <Pressable key={s.id} onPress={() => b && open(b.id)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}><Text variant="meta" numberOfLines={1} style={{ flex: 1 }}>{b?.title ?? 'A book'}</Text><Text variant="meta" tone="muted">{monthDay(s.date)} · {Math.round(sessionSeconds(s) / 60)} min{s.pages ? ` · ${s.pages} p` : ''}</Text></Pressable>; })}
        {!recent.length ? <Text variant="meta" tone="muted">No sessions yet.</Text> : null}
      </Card>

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
