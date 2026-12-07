import { openModule } from '@native/navigation/openModule';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { priorityCompletion, dailyTextDisplay } from '@/lib/data/daily-projections';
import type { DailyPriority, PriorityInput } from '@/lib/data/daily';
import { todayInTimeZone } from '@/lib/dates';
import { ritualCell, ritualOpportunity, ritualDayProgress, type RitualDefinition } from '@/lib/rituals';
import { defaultWaterSettings, formatWaterAmount } from '@/lib/water';
import { Screen, DateStepper, Section } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Check, Field, IconButton, Progress, Row, Chip, Button } from '@native/components/Controls';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { Icon, IconTile } from '@native/components/Icon';
import { stores, useModule, refresh } from '@native/data/stores';
import { useDay, useSelectedDate, longDate, relativeDay, greeting } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { dayAgenda, TaskRow, EventRow } from '@native/features/planner/items';
import { space } from '@native/theme/tokens';

/** Daily Edit on iPhone: priorities + intention, the day's plan, rituals and water — one compact scroll. */
export function TodayScreen() {
  const profile = useProfile();
  const sel = useSelectedDate();
  const [plannerView, planner] = useModule(stores.planner);
  const [ritualsView, rituals] = useModule(stores.rituals);
  const [wellnessView, wellness] = useModule(stores.wellness);
  const daily = useDay(sel.date);
  const refreshing = !!plannerView.refreshing;
  const name = profile.firstName ? `, ${profile.firstName}` : '';
  return (
    <Screen
      eyebrow={longDate(sel.date)}
      title={sel.isToday ? `${greeting(profile.timeZone)}${name}` : relativeDay(sel.date, sel.today)}
      actions={<IconButton icon="settings" label="Settings" onPress={() => openModule('/settings')} />}
      toolbar={<DateStepper label={relativeDay(sel.date, sel.today)} isToday={sel.isToday} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday} />}
      refreshing={refreshing}
      onRefresh={() => { refresh(planner); refresh(rituals); refresh(wellness); void daily.store.load(sel.date, true); }}
    >
      <PrioritiesCard date={sel.date} today={sel.today} daily={daily} plannerView={plannerView} planner={planner} />
      <AgendaCard date={sel.date} view={plannerView} planner={planner} />
      <RitualsCard date={sel.date} today={sel.today} view={ritualsView} store={rituals} />
      <WaterCard date={sel.date} view={wellnessView} store={wellness} />
      <Card onPress={() => openModule('/mood')} accessibilityLabel="Mood check-in"><Row title="How are you feeling?" detail={daily.day.checkins.length ? `${daily.day.checkins.length} check-in${daily.day.checkins.length === 1 ? '' : 's'} today` : 'Check in with your mood'} leading={<IconTile name="mood" size={30} tone={2} />} /></Card>
    </Screen>
  );
}

type DailyHook = ReturnType<typeof useDay>;
type PlannerStoreT = ReturnType<typeof stores.planner>;
type PlannerViewT = ReturnType<PlannerStoreT['getSnapshot']>;

function PrioritiesCard({ date, today, daily, plannerView, planner }: { date: string; today: string; daily: DailyHook; plannerView: PlannerViewT; planner: PlannerStoreT }) {
  const profile = useProfile();
  const [title, setTitle] = useState('');
  const [typing, setTyping] = useState<string | null>(null);
  const { day, status, store } = daily;
  const tasks = plannerView.state.tasks;
  const priorities = day.priorities.map((p) => { const t = tasks.find((x) => x.id === p.task_id); return t ? { ...p, text: t.title } : p; });
  const inputs: PriorityInput[] = priorities.map((p) => ({ id: p.id, text: p.text, complete: p.task_id ? null : p.standalone_complete, taskId: p.task_id }));
  const save = (items: PriorityInput[]) => store.edit(date, { kind: 'priorities', items, plannerRevision: plannerView.revision });
  const historical = date < today;
  const completedOnOrBefore = (taskId: string) => { const t = tasks.find((x) => x.id === taskId); return !!t?.complete && !!t.completedAt && todayInTimeZone(profile.timeZone, new Date(t.completedAt)) <= date; };
  // Same rule as components/PrioritiesCard.tsx: live task state today; end-of-day facts for past days.
  const values = priorities.map((p) => p.task_id && !historical ? tasks.find((t) => t.id === p.task_id)?.complete ?? priorityCompletion(p) : p.task_id && historical && priorityCompletion(p) !== true && completedOnOrBefore(p.task_id) ? true : priorityCompletion(p));
  const done = values.filter((v) => v === true).length;
  const canEdit = plannerView.loaded && !plannerView.error;

  function toggle(p: DailyPriority, value: boolean) {
    if (p.task_id) {
      const t = tasks.find((x) => x.id === p.task_id);
      if (!t) return;
      const now = new Date().toISOString();
      if (historical && value && !t.complete) { planner.dispatch({ type: 'task/completeOn', id: t.id, date, now }); return; }
      if (t.complete !== value) planner.dispatch({ type: 'task/toggle', id: t.id, now });
    } else save(inputs.map((i) => (i.id === p.id ? { ...i, complete: value } : i)));
  }
  function add() {
    if (!title.trim() || !canEdit || plannerView.pending) return;
    planner.dispatch({ type: 'priority/create', id: crypto.randomUUID(), date, title: title.trim() });
    setTitle('');
  }

  return (
    <Card>
      <Section title="Today’s priorities" action={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><SaveStatus view={status ?? {}} /><Stars lit={done} /><Text variant="label" tone="muted">{done}/{priorities.length}</Text></View>}>
        {!status?.loaded && !status?.error ? <Loading /> : null}
        {status?.error ? <ErrorState message={status.error} onRetry={() => store.retry(date)} onDiscard={status.conflict ? () => void store.discard(date) : undefined} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="heading" style={{ fontSize: 20 }}>{day.record?.intention_emoji ?? '✨'}</Text>
          <View style={{ flex: 1 }}>
            <Field
              placeholder="What matters today?"
              value={dailyTextDisplay(day.record?.intention_text ?? '', typing)}
              maxLength={1000}
              editable={!!status?.loaded && !status.error}
              onChangeText={(t) => { setTyping(t); daily.patch({ intention_text: t || null }); }}
              onBlur={() => setTyping(null)}
              accessibilityLabel="Today’s intention"
              style={{ minHeight: 38 }}
            />
          </View>
        </View>
        {priorities.map((p, i) => (
          <View key={p.id}>
            {i > 0 ? <Divider inset={34} /> : null}
            <Row
              title={p.text}
              detail={p.task_unavailable ? 'Kept for history' : historical && p.task_id ? (values[i] === null ? 'Day-end status not known' : 'Day-end status') : undefined}
              strike={values[i] === true}
              leading={<Check checked={values[i] === true} onPress={() => toggle(p, values[i] !== true)} label={`Priority ${i + 1}: ${p.text}`} />}
              trailing={<IconButton icon="close" size={14} label={`Remove priority: ${p.text}`} onPress={() => save(inputs.filter((x) => x.id !== p.id))} />}
            />
          </View>
        ))}
        {!priorities.length && status?.loaded ? <Text variant="meta" tone="muted">No priorities for this day.</Text> : null}
        {priorities.length < 3 && status?.loaded ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Field placeholder="Add a priority…" value={title} onChangeText={setTitle} maxLength={160} returnKeyType="done" onSubmitEditing={add} style={{ minHeight: 38 }} /></View>
            <IconButton icon="plus" label="Add priority" filled onPress={add} />
          </View>
        ) : null}
      </Section>
    </Card>
  );
}

/** Three small stars that light per completed priority (the web's Three-Star Alignment, quietly). */
function Stars({ lit }: { lit: number }) {
  return <View style={{ flexDirection: 'row', gap: 2 }} accessibilityElementsHidden>{[0, 1, 2].map((i) => <View key={i} style={{ opacity: i < lit ? 1 : 0.25 }}><Icon name="sparkle" size={12} /></View>)}</View>;
}

function AgendaCard({ date, view, planner }: { date: string; view: PlannerViewT; planner: PlannerStoreT }) {
  const { tasks, events } = dayAgenda(view.state, date);
  const done = tasks.filter((t) => t.complete).length;
  return (
    <Card>
      <Section title="The plan" detail={tasks.length ? `${done} of ${tasks.length} tasks done` : undefined} action={<Chip label="Planner" icon="calendar" onPress={() => openModule('/planner')} />}>
        {!view.loaded && !view.error ? <Loading /> : null}
        {view.error ? <ErrorState message={view.error} onRetry={() => planner.retry()} onDiscard={view.conflict ? () => void planner.discard() : undefined} /> : null}
        {events.map((e) => <EventRow key={e.id} event={e} />)}
        {events.length && tasks.length ? <Divider /> : null}
        {tasks.map((t) => <TaskRow key={t.id} task={t} state={view.state} onToggle={() => planner.dispatch({ type: 'task/toggle', id: t.id, now: new Date().toISOString() })} />)}
        {view.loaded && !tasks.length && !events.length ? <Empty icon="calendar" title="A clear day" detail="Nothing planned yet." action={{ label: 'Plan something', onPress: () => openModule('/planner') }} /> : null}
      </Section>
    </Card>
  );
}

type RitualsStoreT = ReturnType<typeof stores.rituals>;
function RitualsCard({ date, today, view, store }: { date: string; today: string; view: ReturnType<RitualsStoreT['getSnapshot']>; store: RitualsStoreT }) {
  const list = view.state.rituals.filter((r) => r.type !== 'weekly-target' && ritualOpportunity(view.state, r, date));
  const progress = ritualDayProgress(view.state, date, today);
  return (
    <Card>
      <Section title="Rituals" detail={list.length ? `${progress.completed} of ${progress.total} complete` : undefined} action={<Chip label="All" icon="flame" onPress={() => openModule('/rituals')} />}>
        {!view.loaded && !view.error ? <Loading /> : null}
        {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} /> : null}
        {list.length ? <Progress value={progress.total ? progress.completed / progress.total : 0} /> : null}
        {list.map((r) => <RitualLine key={r.id} ritual={r} date={date} today={today} view={view} store={store} />)}
        {view.loaded && !list.length ? <Text variant="meta" tone="muted">Nothing scheduled for this day.</Text> : null}
      </Section>
    </Card>
  );
}

export function RitualLine({ ritual, date, today, view, store }: { ritual: RitualDefinition; date: string; today: string; view: ReturnType<RitualsStoreT['getSnapshot']>; store: RitualsStoreT }) {
  const cell = ritualCell(view.state, ritual, date, today);
  const now = () => new Date().toISOString();
  const future = date > today;
  const connected = !!ritual.connection;
  const label = `${ritual.emoji ? `${ritual.emoji} ` : ''}${ritual.name}`;
  const open = () => router.push({ pathname: '/rituals/[id]', params: { id: ritual.id } });
  if (ritual.type === 'category') {
    const chosen = ritual.categories?.find((c) => c.id === view.state.entries.find((e) => e.ritualId === ritual.id && e.date === date)?.category);
    return <Row title={label} detail={chosen ? chosen.label : 'Choose one'} leading={<View style={{ width: 24, alignItems: 'center' }}><Icon name="tag" size={18} /></View>} onPress={open} />;
  }
  if (ritual.type === 'checkbox') {
    return (
      <Row
        title={label}
        detail={cell.status === 'missed' ? 'Missed' : connected ? 'Connected' : undefined}
        strike={false}
        leading={<Check checked={cell.status === 'complete'} label={label} onPress={() => { if (!future && !connected) store.dispatch({ type: 'entry/cycle', ritualId: ritual.id, date, today, now: now() }); }} />}
        onPress={() => router.push({ pathname: '/rituals/[id]', params: { id: ritual.id } })}
      />
    );
  }
  const value = cell.value ?? 0;
  return (
    <Row
      title={label}
      detail={`${value} / ${ritual.goal} ${ritual.unit}`.trim()}
      leading={<View style={{ width: 24, alignItems: 'center' }}><Icon name={ritual.type === 'duration' ? 'timer' : 'plus'} size={18} /></View>}
      trailing={future || connected ? null : <IconButton icon="plus" filled size={15} label={`Add one to ${ritual.name}`} onPress={() => store.dispatch({ type: 'entry/set', ritualId: ritual.id, date, value: value + (ritual.type === 'duration' ? 5 : 1), today, now: now() })} />}
      onPress={() => router.push({ pathname: '/rituals/[id]', params: { id: ritual.id } })}
    />
  );
}

type WellnessStoreT = ReturnType<typeof stores.wellness>;
function WaterCard({ date, view, store }: { date: string; view: ReturnType<WellnessStoreT['getSnapshot']>; store: WellnessStoreT }) {
  const settings = view.state.waterSettings ?? defaultWaterSettings;
  const day = view.state.water.find((d) => d.date === date);
  const total = day?.total ?? 0;
  const goal = day?.goal ?? settings.goal;
  const unit = day?.unit ?? settings.unit;
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <IconTile name="water" size={30} tone={1} />
          <View style={{ flex: 1 }}>
            <Text variant="heading">Water</Text>
            <Text variant="meta" tone="muted">{formatWaterAmount(total)} of {formatWaterAmount(goal)} {unit}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => openModule('/wellness')}><Text variant="label" tone="link">Wellness</Text></Pressable>
        </View>
        <Progress value={goal ? total / goal : 0} height={8} />
        {view.loaded ? (
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {settings.quickAdds.map((a) => <Chip key={a} label={`+${formatWaterAmount(a)}`} onPress={() => store.dispatch({ kind: 'water', date, mode: 'add', amount: a, settings })} />)}
            {total > 0 && settings.quickAdds[0] ? <Chip label={`−${formatWaterAmount(settings.quickAdds[0])}`} onPress={() => store.dispatch({ kind: 'water', date, mode: 'set', amount: Math.max(0, total - settings.quickAdds[0]!), settings })} /> : null}
          </View>
        ) : view.error ? <Button compact kind="secondary" label="Retry" onPress={() => store.retry()} /> : <Loading />}
      </View>
    </Card>
  );
}
