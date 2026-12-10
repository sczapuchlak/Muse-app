import React, { useMemo, useState } from 'react';
import { SectionBoundary } from '@native/components/SectionBoundary';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import type { Book } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { readingByDay } from '@/lib/whimsy/integrations';
import { completionEvents, sessionSeconds } from '@/lib/whimsy/reading-stats';
import { challengeFor, challengeProgress } from '@/lib/whimsy/reading-challenge';
import { monthGrid } from '@/lib/agenda';
import { shiftDate } from '@/lib/dates';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Segmented } from '@native/components/Controls';
import { DateStepper } from '@native/components/Screen';
import { IconTile, Icon } from '@native/components/Icon';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { longDate, monthDay } from '@native/data/hooks';
import { Cover, LogSheet } from './shared';
import { GoalBar } from './BooksDashboard';
import { AtlasStreaks } from './AtlasStreaks';
import { periodSummary, periodRange, type ReadingPeriod } from '@/lib/whimsy/reading-stats';
import { readsIn, emojiRanking } from '@/lib/whimsy/reading-dna';
import { readOpinion, isFavoriteRead } from '@/lib/whimsy/reading-cycles';
import { goalProgress, goalWindow } from '@/lib/whimsy/books';
import { streakDetail } from '@/lib/whimsy/reading-streak';
import { deleteWhimsyRecord } from '@/lib/whimsy/persistence';
import { supabase } from '@native/lib/supabase';
import { ScrollView, Linking } from 'react-native';
import { webOrigin } from '@native/lib/supabase';
import { SubTabs } from '@native/components/SubTabs';
import { IconButton, Chip } from '@native/components/Controls';
import { GoalSheet, SessionSheet } from './BooksEditors';
import type { ReadingSession } from '@/lib/whimsy/models';
import { ReadingDNA } from './atlas/ReadingDNA';
import { CoverCalendar } from './atlas/calendar';
import { ChallengeCard } from './atlas/challenge';
import { ActivityBars, BooksAMonth, ChartCarousel, RatingsByMonth } from './atlas/charts';
import { ReadingByPeriod, SessionHistory } from './atlas/history';
import { duration, monthLabel, shortMonth } from './atlas/kit';
import { activitySeries } from '@/lib/whimsy/reading-stats';
import { dateLabel } from '@/lib/dates';
import { Patterns } from './atlas/Patterns';
import { useCollections } from './Library';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { LinearGradient } from 'expo-linear-gradient';
import { BooksMilestones } from './atlas/BooksMilestones';
import { BooksByYear, EmojiBoard } from './atlas/shelf';
import { hours as atlasHours, num as atlasNum, compactTime as atlasCompact, days as atlasDays } from './atlas/kit';
import { AtlasBand } from './atlas/band';
import { OverviewHighlights } from './atlas/Highlights';
import { YearInReview } from './atlas/YearInReview';
import { TopRated, Favorites } from './atlas/shelves';
import { completedBookSeries } from '@/lib/whimsy/books';

type Range = 'month' | 'year' | '30';
const openBook = (id: string) => router.push({ pathname: '/books/[id]', params: { id } });
const monthTitle = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`));

/**
 * Reading Atlas (the web's components/whimsy/atlas): a range (month / last 30 days / year) with its totals, a calendar
 * of covers for the month, the selected day's sessions (tap to log another for that book), finished books in the range
 * and the year's reading challenge — all from the same sessions, completions and goals as the web.
 */
/** Web sections (components/whimsy/ReadingAtlas.tsx) and overview periods. */
const SECTIONS = [{ id: 'overview', label: 'Overview' }, { id: 'streak', label: 'Streaks' }, { id: 'dna', label: 'Reading DNA' }, { id: 'patterns', label: 'Patterns' }, { id: 'books', label: 'Books & Milestones' }, { id: 'year', label: 'Year in Review' }] as const;
const PERIODS: Record<ReadingPeriod, string> = { today: 'Today', week: 'This week', month: 'This month', year: 'This year', all: 'All time' };
const compactTime = (s: number) => { const m = Math.round(s / 60); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim(); };

export function ReadingAtlas({ records, today, reload }: { records: WhimsyRecords; today: string; reload: () => void }) {
  const [section, setSection] = useState<(typeof SECTIONS)[number]['id']>('overview');
  const [period, setPeriod] = useState<ReadingPeriod>('all');
  const collections = useCollections();
  return (
    <View style={{ gap: 10 }}>
      <AtlasToolbar section={section} setSection={setSection} period={period} setPeriod={setPeriod} />
      <SectionBoundary key={section} name={SECTIONS.find((x) => x.id === section)?.label ?? 'This section'}>
      {section === 'patterns' ? <Patterns books={records.books} sessions={records.sessions} range={periodRange(period, today)} label={period === 'all' ? 'all time' : PERIODS[period].toLowerCase()} series={collections.records.series} seriesMembers={collections.records.seriesMembers} media={collections.records.media} onOpenBook={openBook} /> : null}
      {section === 'dna' ? <ReadingDNA books={records.books} sessions={records.sessions} range={periodRange(period, today)} label={period === 'all' ? 'all time' : PERIODS[period].toLowerCase()} today={today} series={collections.records.series} seriesMembers={collections.records.seriesMembers} media={collections.records.media} onOpenBook={openBook} /> : null}
      {section === 'overview' ? <>
        <AtlasOverview records={records} today={today} reload={reload} period={period} />
      </> : section === 'streak' ? <AtlasStreaks sessions={records.sessions} goals={records.goals} today={today} onSaved={reload} /> : section === 'dna' || section === 'patterns' ? null : section === 'year' ? <YearInReview books={records.books} sessions={records.sessions} today={today} onOpenBook={openBook} /> : section === 'books' ? (() => {
        const summary = periodSummary(records.books, records.sessions, period, today), done = summary.completions;
        return <BooksMilestones books={records.books} sessions={records.sessions} range={periodRange(period, today)} label={period === 'all' ? 'all time' : PERIODS[period].toLowerCase()} today={today} onOpenBook={openBook}
          byYear={<BooksByYear years={completedBookSeries(records.books, 'year').slice(-10)} />}
          stats={[{ icon: 'book', value: String(done.count), label: 'Books finished' }, { icon: 'series', value: summary.sessions ? atlasNum(summary.pages) : '—', label: 'Pages read' }, { icon: 'timer', value: summary.seconds ? atlasHours(summary.seconds) : '—', label: 'Reading time' }, { icon: 'calendar', value: String(summary.readingDays || '—'), label: 'Reading days' }]} />;
      })() : (
        <Card><View style={{ gap: 6 }}><Text variant="section">{SECTIONS.find((x) => x.id === section)!.label}</Text><Text variant="meta" tone="muted">Not yet rebuilt for iPhone — open this section on Muse Web for now.</Text><Chip icon="arrow" label="Open on Muse Web" onPress={() => void Linking.openURL(`${webOrigin}/collections/reading-atlas?section=${section}`)} /></View></Card>
      )}
      </SectionBoundary>
    </View>
  );
}

/**
 * .muse-atlas-toolbar below 640px: the period as a chip menu (calendar icon) on its own line, then the sections in one
 * glass pill bar that scrolls sideways; the current section in the selected border and background. Streaks and Year in
 * Review have no period.
 */
function AtlasToolbar({ section, setSection, period, setPeriod }: { section: (typeof SECTIONS)[number]['id']; setSection: (s: (typeof SECTIONS)[number]['id']) => void; period: ReadingPeriod; setPeriod: (p: ReadingPeriod) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ gap: 8 }}>
    {section !== 'year' && section !== 'streak' ? <ChoiceMenu chip icon="calendar" label="Statistics period" value={period} onSelect={setPeriod} style={{ alignSelf: 'flex-start' }}
      options={(['week', 'month', 'year', 'all'] as ReadingPeriod[]).map((id) => ({ id, label: PERIODS[id] }))} /> : null}
    <View style={{ padding: 4, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: withAlpha(c.surface, theme.dark ? 0.72 : 0.82) }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 2 }} accessibilityLabel="Reading Atlas section">
        {SECTIONS.map((x) => { const on = x.id === section;
          return <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setSection(x.id)}
            style={({ pressed }) => ({ minHeight: 34, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent', overflow: 'hidden', backgroundColor: pressed && !on ? c.washSecondary : 'transparent' })}>
            {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
            <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13, color: on ? c.selectedText : c.text }}>{x.label}</Text>
          </Pressable>; })}
      </ScrollView>
    </View>
  </View>;
}

/** Overview, in the web's order: band of stats, cover calendar (or week bars), challenge + your goals, Top rated, Favorites, Vibes, the day's sessions. */
function AtlasOverview({ records, today, reload, period }: { records: WhimsyRecords; today: string; reload: () => void; period: ReadingPeriod }) {
  const { books, sessions, goals } = records;
  const summary = periodSummary(books, sessions, period, today);
  const range_ = periodRange(period, today);
  const label = period === 'all' ? 'all time' : PERIODS[period].toLowerCase();
  const c = summary.completions;
  const streakNow = streakDetail(sessions, today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [logBook, setLogBook] = useState<Book | null>(null);
  const [editing, setEditing] = useState<ReadingSession | null>(null);
  const [goalSheet, setGoalSheet] = useState(false);
  const [goalInitial, setGoalInitial] = useState<'year' | 'ideas'>('ideas');
  const daily = useMemo(() => { try { return readingByDay(sessions); } catch { return []; } }, [sessions]);
  const weekly = activitySeries(sessions, 'week', 12, today), monthly = activitySeries(sessions, 'month', 12, today);
  const periodDays = range_ ? Array.from({ length: Math.min(62, (Date.parse(`${range_.end}T00:00:00Z`) - Date.parse(`${range_.start}T00:00:00Z`)) / 86400000 + 1) }, (_, i) => { const date = shiftDate(range_.start, i), d = daily.find((x) => x.date === date); return { date, seconds: d?.seconds ?? 0, pages: d?.pages ?? 0 }; }) : [];
  const weekItems = weekly.map((w) => ({ key: w.start, label: `${dateLabel(w.start)} – ${dateLabel(shiftDate(w.start, 6))}`, short: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${w.start}T12:00:00Z`)), value: w.seconds, text: duration(w.seconds) }));
  const yearMonths = Array.from({ length: 12 }, (_, i) => `${today.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`);
  return (
    <View style={{ gap: 10 }}>
      <AtlasBand art="overview" kicker={`Your reading · ${label}`} title={c.count ? `${c.count} ${c.count === 1 ? 'book' : 'books'} finished` : 'A reading life, taking shape'}
        line={summary.sessions ? `${summary.sessions} sittings${summary.averageSessionSeconds !== null ? ` · about ${atlasCompact(summary.averageSessionSeconds)} each` : ''}${summary.pace.pagesPerHour !== null && summary.pace.sessions >= 2 ? ` · ${Math.round(summary.pace.pagesPerHour)} pages an hour` : ''}${c.rereads ? ` · ${c.rereads} reread${c.rereads === 1 ? '' : 's'}` : ''}` : undefined}
        stats={[{ icon: 'timer', value: atlasCompact(summary.seconds), label: 'Reading time' }, { icon: 'book', value: summary.sessions ? atlasNum(summary.pages) : '—', label: 'Pages' }, { icon: 'calendar', value: summary.readingDays ? String(summary.readingDays) : '—', label: 'Reading days' }, { icon: 'flame', value: atlasDays(streakNow.current), label: 'Streak' }]} />
      <OverviewHighlights books={books} sessions={sessions} range={range_} label={label} today={today} />
      {period === 'week' ? (
        <ActivityBars unit="time" title="Reading time by day" sub="This week, Monday to Sunday" note="Pages stay on the session date" items={periodDays.map((d) => ({ key: d.date, label: dateLabel(d.date), short: new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`)), value: d.seconds, text: `${duration(d.seconds)} · ${d.pages} pages` }))} />
      ) : (
        <CoverCalendar books={books} sessions={sessions} month={month} setMonth={setMonth} today={today} onOpenBook={openBook} lockView={period === 'month' ? 'month' : period === 'year' ? 'year' : undefined} />
      )}
      <ChallengeCard books={books} sessions={sessions} goals={goals} today={today} onOpenBook={openBook}
        onEditChallenge={() => { setGoalInitial('year'); setGoalSheet(true); }} onAddGoal={() => { setGoalInitial('ideas'); setGoalSheet(true); }}
        onRemoveGoal={(g) => void deleteWhimsyRecord(supabase(), 'goals', g.id, g.revision, crypto.randomUUID()).then(reload)} />
      <SessionSheet session={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <GoalSheet visible={goalSheet} goals={goals} today={today} initial={goalInitial} onClose={() => setGoalSheet(false)} onSaved={reload} />
      <TopRated books={books} range={range_} label={label} onOpenBook={openBook} />
      <Favorites books={books} range={range_} label={label} onOpenBook={openBook} />
      <EmojiBoard books={books} range={range_} label={label} title="Vibes" top={4} restSize={6} restCols={6} />
      <ChartCarousel>{(w) => [
        <ActivityBars key="time" width={w} unit="time" variant="area" title="Reading time" sub="by week · last 12 weeks" note="Monday-to-Sunday weeks" items={weekItems.map((x, i) => ({ ...x, short: i % 3 === 0 ? x.short : '' }))} />,
        period === 'month'
          ? <ActivityBars key="pages" width={w} title="Pages read" sub="by day · this month" note="Each bar is a day" items={periodDays.map((d) => ({ key: d.date, label: dateLabel(d.date), short: Number(d.date.slice(-2)) % 5 === 1 ? String(Number(d.date.slice(-2))) : '', value: d.pages, text: `${d.pages} pages` }))} />
          : <ActivityBars key="pages" width={w} title="Pages read" sub={period === 'year' ? `by month · ${today.slice(0, 4)}` : 'by month · last 12 months'} note="Pages stay on the session date" items={(period === 'year' ? yearMonths.map((m) => { const pg = monthly.find((x) => x.start.startsWith(m))?.pages ?? 0; return { key: m, label: monthLabel(m), short: shortMonth(m), value: pg, text: `${pg} pages` }; }) : monthly.map((m) => ({ key: m.start, label: monthLabel(m.start.slice(0, 7)), short: shortMonth(m.start), value: m.pages, text: `${m.pages} pages` }))).map((x, i) => ({ ...x, short: i % 2 === 0 ? x.short : '' }))} />,
        <RatingsByMonth key="ratings" width={w} books={books} today={today} />,
        <BooksAMonth key="bam" width={w} books={books} year={today.slice(0, 4)} onOpenBook={openBook} />,
      ]}</ChartCarousel>
      <ReadingByPeriod sessions={sessions} />
      <SessionHistory sessions={sessions} books={books} onEdit={setEditing} onDelete={setEditing} />
      {logBook ? <LogSheet visible book={logBook} sessions={sessions} onClose={() => { setLogBook(null); reload(); }} /> : null}
    </View>
  );
}
