import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import type { Book } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { addToPlan, movePlanBook, periodLabel, periodOf, planRows, removeFromPlan, savePlanOrder, shiftPeriod, statusDistribution, PLAN_STATUS_LABEL, type PlanKind } from '@/lib/books/reading-plans';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Segmented } from '@native/components/Controls';
import { DateStepper, Sheet } from '@native/components/Screen';
import { DraggableList, moved } from '@native/components/DraggableList';
import { IconTile } from '@native/components/Icon';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { supabase } from '@native/lib/supabase';
import { Cover } from './BooksScreen';
import { usePlanEntries, GoalBar } from './BooksDashboard';
import { SeasonMotif, monthInk } from './PlanArt';
import { Roulette } from './Roulette';

/**
 * Reading Plan (the web's ReadingPlans, full variant): a month or year shelf of planned books in your order, drag to
 * reorder, add from your library, move to the next period, remove, and Spin a book. Same RPCs as the web
 * (add_reading_plan_books, reorder_reading_plan, move_reading_plan_book) via lib/books/reading-plans.ts.
 */
export function ReadingPlan({ records, today }: { records: WhimsyRecords; today: string }) {
  const { theme } = useTheme();
  const plans = usePlanEntries();
  const [kind, setKind] = useState<PlanKind>('month');
  const [period, setPeriod] = useState(periodOf('month', today));
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [spin, setSpin] = useState<{ at: number; done: boolean } | null>(null);
  const [roulette, setRoulette] = useState(false);
  const spinTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(spinTimer.current), []);
  const byId = new Map(records.books.map((b) => [b.id, b]));
  const rows = planRows(plans.entries, kind, period).map((r) => ({ ...r, book: byId.get(r.bookId) })).filter((r): r is typeof r & { book: Book } => !!r.book && !r.book.archivedAt);
  const books = rows.map((r) => r.book);
  const dist = statusDistribution(books);
  const finished = books.filter((b) => b.status === 'finished').length;
  const run = (p: Promise<unknown>) => p.then(() => plans.reload()).catch((e) => { setError(e instanceof Error ? e.message : 'That change didn’t save.'); void plans.reload(); });
  const ownRows = rows.filter((r) => r.kind === kind && r.period === period);
  function doSpin() {
    const pool = rows.map((r, i) => ({ i, b: r.book })).filter((x) => x.b.status === 'planned');
    if (!pool.length) { setError('Nothing To Be Read in this plan to spin.'); return; }
    const land = pool[Math.floor(Math.random() * pool.length)]!.i;
    let step = 0; const total = 14 + Math.floor(Math.random() * 6);
    clearInterval(spinTimer.current);
    spinTimer.current = setInterval(() => {
      step++; const at = step >= total ? land : pool[step % pool.length]!.i;
      void Haptics.selectionAsync().catch(() => undefined);
      setSpin({ at, done: step >= total });
      if (step >= total) { clearInterval(spinTimer.current); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); }
    }, 70 + step * 6);
  }
  const candidates = records.books.filter((b) => !b.archivedAt && !books.some((x) => x.id === b.id) && (b.status === 'planned' || b.status === 'reading' || b.status === 'paused') && (!query.trim() || `${b.title} ${b.author ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <View style={{ gap: 10 }}>
      <Segmented value={kind} onChange={(k) => { setKind(k); setPeriod(periodOf(k, today)); setSpin(null); }} options={[{ value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
      <DateStepper label={periodLabel(kind, period)} isToday={period === periodOf(kind, today)} onPrev={() => { setPeriod(shiftPeriod(kind, period, -1)); setSpin(null); }} onNext={() => { setPeriod(shiftPeriod(kind, period, 1)); setSpin(null); }} onToday={() => setPeriod(periodOf(kind, today))} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          {kind === 'month' ? <SeasonMotif month={period} size={34} /> : <IconTile name="calendar" size={24} tone={1} />}
          <View style={{ flex: 1 }}><Text variant="section">{periodLabel(kind, period)}</Text><Text variant="meta" tone="muted">{books.length} planned · {finished} finished</Text></View>
          <Chip icon="sparkle" label="Spin a book" onPress={() => setRoulette(true)} />
        </View>
        {books.length ? <GoalBar done={finished} target={books.length} /> : null}
        {books.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>{dist.filter((d) => d.count).map((d) => <Text key={d.status} variant="meta" tone="muted">{PLAN_STATUS_LABEL[d.status]} {d.count}</Text>)}</View> : null}
        {spin ? <View style={{ marginTop: 8, padding: 8, borderRadius: 12, backgroundColor: withAlpha(theme.c.cardAccent, 0.1), flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Cover book={rows[spin.at]!.book} size={40} />
          <View style={{ flex: 1 }}><Text variant="eyebrow" tone="muted">{spin.done ? 'Your next read' : 'Spinning…'}</Text><Text variant="heading" numberOfLines={2}>{rows[spin.at]!.book.title}</Text></View>
          {spin.done ? <Button compact label="Open" onPress={() => router.push({ pathname: '/books/[id]', params: { id: rows[spin.at]!.book.id } })} /> : null}
        </View> : null}
      </Card>
      <Card pad={8}>
        {books.length ? (
          <DraggableList items={rows} keyOf={(r) => `${r.kind}:${r.period}:${r.bookId}`}
            onMove={(a, b) => { const next = moved(rows, a, b); if (kind === 'month') void run(savePlanOrder(supabase(), kind, period, next.map((r) => r.bookId))); else void run(savePlanOrder(supabase(), 'year', period, next.filter((r) => r.kind === 'year').map((r) => r.bookId))); }}
            render={(r, i) => (
              <Pressable onPress={() => router.push({ pathname: '/books/[id]', params: { id: r.book.id } })} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 5, backgroundColor: spin?.at === i ? withAlpha(theme.c.cardAccent, 0.12) : 'transparent', borderRadius: 10 }}>
                <Text variant="label" tone="muted" style={{ width: 18, textAlign: 'right' }}>{i + 1}</Text>
                <Cover book={r.book} size={36} />
                <View style={{ flex: 1 }}>
                  <Text variant="label" numberOfLines={2} style={r.book.status === 'finished' ? { textDecorationLine: 'line-through', opacity: 0.6 } : undefined}>{r.book.title}</Text>
                  <Text variant="meta" tone="muted" numberOfLines={1}>{r.book.author || 'Author not recorded'} · {PLAN_STATUS_LABEL[r.book.status]}{kind === 'year' && r.kind === 'month' ? <Text variant="meta" color={monthInk(theme.c, r.period).m}>{` · ${periodLabel('month', r.period)}`}</Text> : ''}</Text>
                </View>
                {r.kind === kind ? <IconButton icon="more" size={16} label={`Options for ${r.book.title}`} onPress={() => Alert.alert(r.book.title, undefined, [
                  { text: `Move to ${periodLabel(kind, shiftPeriod(kind, period, 1))}`, onPress: () => void run(movePlanBook(supabase(), kind, period, shiftPeriod(kind, period, 1), r.bookId)) },
                  { text: 'Remove from plan', style: 'destructive', onPress: () => void run(removeFromPlan(supabase(), kind, period, r.bookId)) },
                  { text: 'Cancel', style: 'cancel' }])} /> : null}
              </Pressable>
            )} />
        ) : plans.loaded ? (
          <View style={{ alignItems: 'flex-start', gap: 6, padding: 6 }}>
            <Text variant="title">Plan {periodLabel(kind, period)}</Text>
            <Text variant="meta" tone="muted">Choose books from your library; they line up on your Dashboard’s Up next, in this order.</Text>
          </View>
        ) : null}
        <Button compact kind="secondary" icon="plus" label="Add books" onPress={() => setAdding(true)} style={{ marginTop: 6 }} />
      </Card>
      {ownRows.length !== rows.length && kind === 'year' ? <Text variant="meta" tone="muted">Month plans in {period} are included here; reorder or move them in Month view.</Text> : null}
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Roulette visible={roulette} books={records.books} plans={plans.entries} today={today} taken={new Set(books.map((b) => b.id))} at={{ month: kind === 'month' ? period : `${period}-01`, year: period.slice(0, 4) }}
        hint={`Spin to add a book to ${periodLabel(kind, period)}. Nothing is saved until you keep it.`} keepLabel={`Add to ${periodLabel(kind, period)}`}
        onKeep={(id) => { setRoulette(false); void run(addToPlan(supabase(), kind, period, [id])); }} onClose={() => setRoulette(false)} />
      <Sheet visible={adding} title={`Add to ${periodLabel(kind, period)}`} onClose={() => setAdding(false)}>
        <Field placeholder="Search your library" value={query} onChangeText={setQuery} clearButtonMode="while-editing" />
        {candidates.slice(0, 60).map((b) => (
          <View key={b.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Cover book={b} size={34} />
            <View style={{ flex: 1 }}><Text variant="label" numberOfLines={2}>{b.title}</Text><Text variant="meta" tone="muted">{PLAN_STATUS_LABEL[b.status]}</Text></View>
            <IconButton icon="plus" filled label={`Add ${b.title}`} onPress={() => void run(addToPlan(supabase(), kind, period, [b.id]))} />
          </View>
        ))}
        {!candidates.length ? <Text variant="meta" tone="muted">No more To Be Read or current books to add.</Text> : null}
      </Sheet>
    </View>
  );
}
