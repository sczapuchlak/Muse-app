import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { glancePeriods, glanceRange, shiftGlance, glanceTitle, pastDays, dailyGlance, waterGlance, movementGlance, readingGlance, readingDuration, type GlancePeriod } from '@/lib/insights/glance';
import { emotionalRecords } from '@/lib/data/daily-store';
import { emotionCatalog } from '@/lib/emotions';
import { quadrantEmoji } from '@/lib/feelings';
import { ritualDayProgress } from '@/lib/rituals';
import { spendingTotal, categorySpending, formatMoney } from '@/lib/money';
import type { EmotionQuadrant } from '@/lib/models';
import { Screen, Section, DateStepper } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Progress, Segmented } from '@native/components/Controls';
import { Loading } from '@native/components/Feedback';
import { stores, useModule } from '@native/data/stores';
import { useToday, monthDay } from '@native/data/hooks';
import { useBooks } from '@native/features/books/BooksScreen';
import { useTheme } from '@native/theme/ThemeProvider';

/**
 * Insights at a glance on iPhone. Every number is the web's own (lib/insights/glance.ts, lib/rituals.ts,
 * lib/money.ts) over the same records, so the two never disagree; only the layout is native and compact.
 */
export function InsightsScreen() {
  const today = useToday();
  const [period, setPeriod] = useState<GlancePeriod>('week');
  const [anchor, setAnchor] = useState(today);
  const range = glanceRange(period, anchor);
  const daily = stores.daily();
  const snapshot = useSyncExternalStore(daily.subscribe, daily.getSnapshot);
  const [wellness] = useModule(stores.wellness);
  const [rituals] = useModule(stores.rituals);
  const [money] = useModule(stores.money);
  const books = useBooks();
  const { theme } = useTheme();
  useEffect(() => { void daily.loadRange(range.start, range.end); }, [daily, range.start, range.end]);
  const checkIns = useMemo(() => emotionalRecords(snapshot.days), [snapshot.days]);
  const g = useMemo(() => dailyGlance(snapshot.days, checkIns, emotionCatalog, range), [snapshot.days, checkIns, range.start, range.end]); // eslint-disable-line react-hooks/exhaustive-deps
  const water = waterGlance(wellness.state.water, range, wellness.state.waterSettings?.unit ?? 'oz')[0];
  const movement = movementGlance(wellness.state.activities, wellness.state.types, range);
  const reading = books.records ? readingGlance(books.records.books, books.records.sessions, range) : null;
  const days = pastDays(range, today);
  const ritualDays = days.map((d) => ritualDayProgress(rituals.state, d, today)).filter((p) => p.total > 0);
  const ritualRate = ritualDays.length ? ritualDays.reduce((n, p) => n + p.completed, 0) / ritualDays.reduce((n, p) => n + p.total, 0) : null;
  const spent = money.loaded ? spendingTotal(money.state, { start: range.start, end: range.end, label: '' }) : null;
  const topCats = money.loaded ? categorySpending(money.state, { start: range.start, end: range.end, label: '' }).sort((a, b) => b.amount - a.amount).slice(0, 3) : [];
  const families = Object.entries(g.families) as [EmotionQuadrant, number][];
  const familyTotal = families.reduce((n, [, v]) => n + v, 0);
  const qColor: Record<EmotionQuadrant, string> = { red: theme.c.moodRed, yellow: theme.c.moodYellow, blue: theme.c.moodBlue, green: theme.c.moodGreen };
  const loading = snapshot.ranges[`${range.start}:${range.end}`] === undefined && !Object.keys(snapshot.days).length;
  return (
    <Screen title="Insights" eyebrow={glanceTitle(range)} back
      toolbar={<View style={{ gap: 8 }}>
        <Segmented value={period} onChange={setPeriod} options={glancePeriods.map((p) => ({ value: p.id, label: p.label }))} />
        <DateStepper label={glanceTitle(range)} isToday={range.start <= today && today <= range.end} onPrev={() => setAnchor(shiftGlance(period, anchor, -1))} onNext={() => setAnchor(shiftGlance(period, anchor, 1))} onToday={() => setAnchor(today)} />
      </View>}>
      {loading ? <Loading label="Gathering your patterns…" /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="Day rating" value={g.rating.average !== null ? g.rating.average.toFixed(1) : '—'} detail={`${g.rating.days} rated day${g.rating.days === 1 ? '' : 's'}`} />
        <Stat label="Energy" value={g.energy.average !== null ? g.energy.average.toFixed(1) : '—'} detail={g.stress.average !== null ? `Stress ${g.stress.average.toFixed(1)}` : 'Stress —'} />
      </View>
      <Card>
        <Section title="Feelings" detail={`${g.checkIns} check-in${g.checkIns === 1 ? '' : 's'}`}>
          {familyTotal ? (
            <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden' }} accessibilityLabel={families.map(([k, v]) => `${k} ${v}`).join(', ')}>
              {families.filter(([, v]) => v > 0).map(([k, v]) => <View key={k} style={{ flex: v, backgroundColor: qColor[k] }} />)}
            </View>
          ) : <Text variant="meta" tone="muted">No check-ins in this period.</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {families.filter(([, v]) => v > 0).map(([k, v]) => <Text key={k} variant="meta" tone="muted">{quadrantEmoji[k]} {Math.round((v / familyTotal) * 100)}%</Text>)}
          </View>
          {g.emotions.slice(0, 6).map((e) => <Text key={e.id} variant="body">{e.emoji ?? ''} {e.name} <Text variant="meta" tone="muted">× {e.count}</Text></Text>)}
          {g.dayInThree.length ? <Text variant="title" style={{ letterSpacing: 2 }}>{g.dayInThree.slice(0, 8).map((d) => d.emoji).join(' ')}</Text> : null}
        </Section>
      </Card>
      <Card>
        <Section title="Plans & priorities">
          <Text variant="body">{g.priorities.completed} of {g.priorities.planned} priorities done{g.priorities.unknown ? ` · ${g.priorities.unknown} not known` : ''}</Text>
          {g.priorities.planned ? <Progress value={g.priorities.completed / g.priorities.planned} /> : null}
          {ritualRate !== null ? <><Text variant="body">Rituals: {Math.round(ritualRate * 100)}% of scheduled check-ins</Text><Progress value={ritualRate} /></> : null}
        </Section>
      </Card>
      <Card>
        <Section title="Body">
          {water ? <Text variant="body">💧 {water.average} {water.unit} a day on average · goal met {water.goalMet} of {water.goalDays} days</Text> : <Text variant="meta" tone="muted">No water logged.</Text>}
          <Text variant="body">🏃 {movement.sessions} movement session{movement.sessions === 1 ? '' : 's'} on {movement.days} day{movement.days === 1 ? '' : 's'}{movement.minutes ? ` · ${movement.minutes} min` : ''}</Text>
          {movement.top.length ? <Text variant="meta" tone="muted">{movement.top.map((t) => `${t.name} × ${t.count}`).join(' · ')}</Text> : null}
        </Section>
      </Card>
      {reading ? (
        <Card>
          <Section title="Reading">
            <Text variant="body">📚 {readingDuration(reading.seconds)} · {reading.pages} pages · {reading.readingDays} reading day{reading.readingDays === 1 ? '' : 's'}</Text>
            {reading.completed.map((c) => <Text key={`${c.book.id}-${c.finishedOn}`} variant="meta" tone="muted">Finished {c.book.title} · {monthDay(c.finishedOn)}{c.reread ? ' (reread)' : ''}</Text>)}
          </Section>
        </Card>
      ) : null}
      {spent !== null ? (
        <Card>
          <Section title="Spending" detail={formatMoney(spent)}>
            {topCats.map((c) => <View key={c.id || 'none'} style={{ gap: 3 }}><Text variant="label">{c.name} · {formatMoney(c.amount)}</Text><Progress value={spent ? c.amount / spent : 0} height={4} /></View>)}
          </Section>
        </Card>
      ) : null}
      {g.intentions.length ? (
        <Card>
          <Section title="Intentions">
            {g.intentions.slice(0, 7).map((x) => <Text key={x.date} variant="quote" tone="muted">{x.emoji ?? '✨'} {x.text} <Text variant="meta" tone="muted">· {monthDay(x.date)}</Text></Text>)}
          </Section>
        </Card>
      ) : null}
    </Screen>
  );
}
function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Card pad={12}>
        <Text variant="eyebrow" tone="muted">{label}</Text>
        <Text variant="numeric" color={theme.c.cardInk}>{value}</Text>
        <Text variant="meta" tone="muted">{detail}</Text>
      </Card>
    </View>
  );
}
