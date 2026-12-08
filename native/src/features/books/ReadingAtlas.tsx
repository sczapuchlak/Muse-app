import React, { useMemo, useState } from 'react';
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
      {section === 'patterns' ? <Patterns books={records.books} sessions={records.sessions} range={periodRange(period, today)} label={period === 'all' ? 'all time' : PERIODS[period].toLowerCase()} series={collections.records.series} seriesMembers={collections.records.seriesMembers} media={collections.records.media} onOpenBook={openBook} /> : null}
      {section === 'dna' ? <ReadingDNA books={records.books} sessions={records.sessions} range={periodRange(period, today)} label={period === 'all' ? 'all time' : PERIODS[period].toLowerCase()} today={today} series={collections.records.series} seriesMembers={collections.records.seriesMembers} media={collections.records.media} onOpenBook={openBook} /> : null}
      {section === 'overview' ? <>
        <AtlasOverview records={records} today={today} reload={reload} period={period} />
      </> : section === 'streak' ? <AtlasStreaks sessions={records.sessions} today={today} /> : section === 'dna' || section === 'patterns' ? null : section === 'year' ? <YearInReview books={records.books} sessions={records.sessions} today={today} onOpenBook={openBook} /> : section === 'books' ? (() => {
        const summary = periodSummary(records.books, records.sessions, period, today), done = summary.completions;
        return <BooksMilestones books={records.books} sessions={records.sessions} range={periodRange(period, today)} label={period === 'all' ? 'all time' : PERIODS[period].toLowerCase()} today={today} onOpenBook={openBook}
          byYear={<BooksByYear years={completedBookSeries(records.books, 'year').slice(-10)} />}
          stats={[{ icon: 'book', value: String(done.count), label: 'Books finished' }, { icon: 'series', value: summary.sessions ? atlasNum(summary.pages) : '—', label: 'Pages read' }, { icon: 'timer', value: summary.seconds ? atlasHours(summary.seconds) : '—', label: 'Reading time' }, { icon: 'calendar', value: String(summary.readingDays || '—'), label: 'Reading days' }]} />;
      })() : (
        <Card><View style={{ gap: 6 }}><Text variant="section">{SECTIONS.find((x) => x.id === section)!.label}</Text><Text variant="meta" tone="muted">Not yet rebuilt for iPhone — open this section on Muse Web for now.</Text><Chip icon="arrow" label="Open on Muse Web" onPress={() => void Linking.openURL(`${webOrigin}/collections/reading-atlas?section=${section}`)} /></View></Card>
      )}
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
  const { theme } = useTheme();
  const { books, sessions, goals } = records;
  const summary = periodSummary(books, sessions, period, today);
  const range_ = periodRange(period, today);
  const label = period === 'all' ? 'all time' : PERIODS[period].toLowerCase();
  const c = summary.completions;
  const streakNow = streakDetail(sessions, today);
  const activeGoals = goals.filter((g) => goalWindow(g, today).end >= today);
  const range: Range = period === 'year' || period === 'all' ? 'year' : period === 'week' ? '30' : 'month';
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const [logBook, setLogBook] = useState<Book | null>(null);
  const [editing, setEditing] = useState<ReadingSession | null>(null);
  const [goalSheet, setGoalSheet] = useState(false);
  const byDay = useMemo(() => { try { return readingByDay(sessions); } catch { return []; } }, [sessions]);
  const [start, end] = range === 'month' ? [`${month}-01`, shiftDate(`${shiftDate(`${month}-28`, 7).slice(0, 7)}-01`, -1)] : range === 'year' ? [`${month.slice(0, 4)}-01-01`, `${month.slice(0, 4)}-12-31`] : [shiftDate(today, -29), today];
  const inRange = byDay.filter((d) => d.date >= start && d.date <= end);
  const done = completionEvents(books).filter((e) => e.completion.finishedOn >= start && e.completion.finishedOn <= end);
  const year = month.slice(0, 4), ch = challengeFor(goals, year), chP = ch ? challengeProgress(ch, books, year, today) : null;
  const daySessions = sessions.filter((s) => s.date === day);
  const coverFor = (d: string) => { const s = sessions.filter((x) => x.date === d).sort((a, b) => sessionSeconds(b) - sessionSeconds(a))[0]; return s ? books.find((b) => b.id === s.bookId) : undefined; };
  const finishedOn = (d: string) => done.some((e) => e.completion.finishedOn === d) || completionEvents(books).some((e) => e.completion.finishedOn === d);
  const stat = (label: string, value: string) => <View style={{ flex: 1, alignItems: 'center' }}><Text variant="numeric">{value}</Text><Text variant="meta" tone="muted">{label}</Text></View>;
  return (
    <View style={{ gap: 10 }}>
      <AtlasBand art="overview" kicker={`Your reading · ${label}`} title={c.count ? `${c.count} ${c.count === 1 ? 'book' : 'books'} finished` : 'A reading life, taking shape'}
        line={summary.sessions ? `${summary.sessions} sittings${summary.averageSessionSeconds !== null ? ` · about ${atlasCompact(summary.averageSessionSeconds)} each` : ''}${summary.pace.pagesPerHour !== null && summary.pace.sessions >= 2 ? ` · ${Math.round(summary.pace.pagesPerHour)} pages an hour` : ''}${c.rereads ? ` · ${c.rereads} reread${c.rereads === 1 ? '' : 's'}` : ''}` : undefined}
        stats={[{ icon: 'timer', value: atlasCompact(summary.seconds), label: 'Reading time' }, { icon: 'book', value: summary.sessions ? atlasNum(summary.pages) : '—', label: 'Pages' }, { icon: 'calendar', value: summary.readingDays ? String(summary.readingDays) : '—', label: 'Reading days' }, { icon: 'flame', value: atlasDays(streakNow.current), label: 'Streak' }]} />
      <OverviewHighlights books={books} sessions={sessions} range={range_} label={label} today={today} />
      {range !== '30' ? <DateStepper label={range === 'month' ? monthTitle(month) : year} isToday={month === today.slice(0, 7)}
        onPrev={() => setMonth(range === 'month' ? shiftDate(`${month}-01`, -1).slice(0, 7) : `${Number(year) - 1}${month.slice(4)}`)}
        onNext={() => setMonth(range === 'month' ? shiftDate(`${month}-28`, 7).slice(0, 7) : `${Number(year) + 1}${month.slice(4)}`)} onToday={() => setMonth(today.slice(0, 7))} /> : null}
      {range === 'month' ? (
        <Card pad={6}>
          <View style={{ flexDirection: 'row' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} variant="meta" tone="muted" center style={{ flex: 1 }}>{d}</Text>)}</View>
          {monthGrid(`${month}-01`).map((w, wi) => (
            <View key={wi} style={{ flexDirection: 'row', gap: 3, marginTop: 3 }}>
              {w.map((d, i) => {
                if (!d) return <View key={i} style={{ flex: 1, aspectRatio: 0.7 }} />;
                const b = coverFor(d), on = d === day;
                return (
                  <Pressable key={d} accessibilityLabel={`${longDate(d)}${b ? `, read ${b.title}` : ''}`} onPress={() => setDay(d)}
                    style={{ flex: 1, aspectRatio: 0.7, borderRadius: 6, overflow: 'hidden', borderWidth: on ? 2 : 0.5, borderColor: on ? theme.c.focus : withAlpha(theme.c.cardMuted, 0.25), backgroundColor: withAlpha(theme.c.cardMuted, 0.06), alignItems: 'center', justifyContent: 'center' }}>
                    {b?.coverUrl ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><Cover book={b} size={60} /></View> : b ? <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: withAlpha(theme.c.cardIcon2, 0.35) }} /> : null}
                    <Text variant="meta" style={{ fontSize: 10, fontFamily: d === today ? fonts.uiBold : fonts.uiMedium, color: b?.coverUrl ? '#fff' : theme.c.cardInk, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: b?.coverUrl ? 3 : 0 }}>{Number(d.slice(8))}{finishedOn(d) ? '★' : ''}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Card>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 52 }} accessibilityLabel="Minutes read per day">
            {(range === '30' ? Array.from({ length: 30 }, (_, i) => shiftDate(today, i - 29)) : Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)).map((k) => {
              const secs = range === '30' ? byDay.find((d) => d.date === k)?.seconds ?? 0 : byDay.filter((d) => d.date.startsWith(k)).reduce((n, d) => n + d.seconds, 0);
              const max = Math.max(60, ...(range === '30' ? inRange.map((d) => d.seconds) : Array.from({ length: 12 }, (_, i) => byDay.filter((d) => d.date.startsWith(`${year}-${String(i + 1).padStart(2, '0')}`)).reduce((n, d) => n + d.seconds, 0))));
              return <Pressable key={k} style={{ flex: 1, height: Math.max(2, (secs / max) * 50), borderRadius: 2, backgroundColor: secs ? theme.c.cardIcon1 : withAlpha(theme.c.cardMuted, 0.15) }} onPress={() => { if (range === 'year') setMonth(k); else setDay(k); }} />;
            })}
          </View>
        </Card>
      )}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}><IconTile name="calendar" size={22} tone={5} /><Text variant="section" style={{ flex: 1 }}>{longDate(day)}</Text></View>
        {daySessions.map((s) => { const b = books.find((x) => x.id === s.bookId); return (
          <Pressable key={s.id} onPress={() => setEditing(s)} onLongPress={() => b && router.push({ pathname: '/books/[id]', params: { id: b.id } })} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 4 }}>
            {b ? <Cover book={b} size={30} /> : null}
            <View style={{ flex: 1 }}><Text variant="label" numberOfLines={1}>{b?.title ?? 'A book'}</Text><Text variant="meta" tone="muted">{Math.round(sessionSeconds(s) / 60)} min{s.pages ? ` · ${s.pages} pages` : ''}{s.startingPage !== undefined && s.endingPage !== undefined ? ` · p. ${s.startingPage}–${s.endingPage}` : ''}{s.reread ? ' · reread' : ''}</Text></View>
          </Pressable>); })}
        {!daySessions.length ? <Text variant="meta" tone="muted">No reading recorded this day.</Text> : <Text variant="meta" tone="muted">Tap a session to edit or delete it; press and hold to open the book.</Text>}
      </Card>
      {done.length ? (
        <Card>
          <Text variant="section">Finished {range === 'year' ? `in ${year}` : range === 'month' ? `in ${monthTitle(month)}` : 'in the last 30 days'}</Text>
          {done.map((e) => <Pressable key={`${e.book.id}-${e.completion.id}`} onPress={() => router.push({ pathname: '/books/[id]', params: { id: e.book.id } })} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 4 }}><Cover book={e.book} size={30} /><Text variant="label" style={{ flex: 1 }} numberOfLines={1}>{e.book.title}</Text><Text variant="meta" tone="muted">{monthDay(e.completion.finishedOn)}{e.completion.rating ? ` · ${e.completion.rating}★` : ''}</Text></Pressable>)}
        </Card>
      ) : null}
      <Card>
        <Pressable onPress={() => setGoalSheet(true)}><Text variant="section">{year} reading challenge  <Text variant="meta" tone="link">Edit</Text></Text></Pressable>
        {chP ? <><GoalBar done={chP.done} target={chP.target} /><Text variant="meta" tone="muted">{chP.reached ? 'Reached — beautifully done.' : `${chP.remaining} to go`}</Text></> : <Text variant="meta" tone="muted">No challenge set for {year}.</Text>}
      </Card>
      <SessionSheet session={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <GoalSheet visible={goalSheet} goals={goals} today={today} onClose={() => setGoalSheet(false)} onSaved={reload} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}><Text variant="section" style={{ flex: 1 }}>Your goals</Text><IconButton icon="plus" filled size={15} label="Add a goal" onPress={() => setGoalSheet(true)} /></View>
        {activeGoals.map((g) => { const done = Math.round(goalProgress(g, books, sessions, today)); const w = goalWindow(g, today); return (
          <View key={g.id} style={{ gap: 3, paddingVertical: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text variant="label" style={{ flex: 1 }}>{g.target} {g.unit} · {({ day: 'a day', week: 'a week', month: 'a month', year: 'a year' } as Record<string, string>)[g.period]}</Text><Text variant="meta" tone="muted">{monthDay(w.start)} – {monthDay(w.end)}</Text>
              <IconButton icon="close" size={12} label="Remove goal" onPress={() => void deleteWhimsyRecord(supabase(), 'goals', g.id, g.revision, crypto.randomUUID()).then(reload)} /></View>
            <GoalBar done={done} target={g.target} unit={g.unit} />
          </View>); })}
        {!activeGoals.length ? <Text variant="meta" tone="muted">No goals running. Add one to see it here.</Text> : null}
      </Card>
      <TopRated books={books} range={range_} label={label} onOpenBook={openBook} />
      <Favorites books={books} range={range_} label={label} onOpenBook={openBook} />
      <EmojiBoard books={books} range={range_} label={label} title="Vibes" top={4} restSize={6} restCols={6} />
      {logBook ? <LogSheet visible book={logBook} sessions={sessions} onClose={() => { setLogBook(null); reload(); }} /> : null}
    </View>
  );
}
