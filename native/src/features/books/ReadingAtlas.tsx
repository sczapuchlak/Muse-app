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
import { IconTile } from '@native/components/Icon';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { longDate, monthDay } from '@native/data/hooks';
import { Cover, LogSheet } from './BooksScreen';
import { GoalBar } from './BooksDashboard';
import { GoalSheet, SessionSheet } from './BooksEditors';
import type { ReadingSession } from '@/lib/whimsy/models';

type Range = 'month' | 'year' | '30';
const monthTitle = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`));

/**
 * Reading Atlas (the web's components/whimsy/atlas): a range (month / last 30 days / year) with its totals, a calendar
 * of covers for the month, the selected day's sessions (tap to log another for that book), finished books in the range
 * and the year's reading challenge — all from the same sessions, completions and goals as the web.
 */
export function ReadingAtlas({ records, today, reload }: { records: WhimsyRecords; today: string; reload: () => void }) {
  const { theme } = useTheme();
  const { books, sessions, goals } = records;
  const [range, setRange] = useState<Range>('month');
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
      <Segmented value={range} onChange={setRange} options={[{ value: 'month', label: 'Month' }, { value: '30', label: 'Last 30 days' }, { value: 'year', label: 'Year' }]} />
      {range !== '30' ? <DateStepper label={range === 'month' ? monthTitle(month) : year} isToday={month === today.slice(0, 7)}
        onPrev={() => setMonth(range === 'month' ? shiftDate(`${month}-01`, -1).slice(0, 7) : `${Number(year) - 1}${month.slice(4)}`)}
        onNext={() => setMonth(range === 'month' ? shiftDate(`${month}-28`, 7).slice(0, 7) : `${Number(year) + 1}${month.slice(4)}`)} onToday={() => setMonth(today.slice(0, 7))} /> : null}
      <Card>
        <View style={{ flexDirection: 'row' }}>
          {stat('minutes', String(Math.round(inRange.reduce((n, d) => n + d.seconds, 0) / 60)))}
          {stat('pages', String(inRange.reduce((n, d) => n + d.pages, 0)))}
          {stat('reading days', String(inRange.filter((d) => d.seconds > 0 || d.pages > 0).length))}
          {stat('finished', String(done.length))}
        </View>
      </Card>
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
              return <Pressable key={k} style={{ flex: 1, height: Math.max(2, (secs / max) * 50), borderRadius: 2, backgroundColor: secs ? theme.c.cardIcon1 : withAlpha(theme.c.cardMuted, 0.15) }} onPress={() => { if (range === 'year') { setMonth(k); setRange('month'); } else setDay(k); }} />;
            })}
          </View>
        </Card>
      )}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}><IconTile name="calendar" size={22} tone={0} /><Text variant="section" style={{ flex: 1 }}>{longDate(day)}</Text></View>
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
      {logBook ? <LogSheet visible book={logBook} sessions={sessions} onClose={() => { setLogBook(null); reload(); }} /> : null}
    </View>
  );
}
