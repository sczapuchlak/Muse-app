import { openModule } from '@native/navigation/openModule';
import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { weekDates } from '@/lib/dates';
import { monthGrid } from '@/lib/agenda';
import { Pressable } from 'react-native';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { createTask } from '@/lib/planner';
import { Screen, DateStepper, Section, Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Chip, Field, IconButton, Segmented, Button } from '@native/components/Controls';
import { DateField, TimeField } from '@native/components/DateField';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule, refresh } from '@native/data/stores';
import { useSelectedDate, relativeDay, shortDate, longDate } from '@native/data/hooks';
import { dayAgenda, TaskRow, EventRow } from './items';
import { clockLabel } from '@/lib/data/planner';

type Mode = 'day' | 'week' | 'month' | 'list';
type PlannerStoreT = ReturnType<typeof stores.planner>;

/** Planner on iPhone: Day, Week and the Task List (unplanned tasks), one add sheet for tasks and events. */
export function PlannerScreen() {
  const sel = useSelectedDate();
  const [mode, setMode] = useState<Mode>('day');
  const [view, store] = useModule(stores.planner);
  const [adding, setAdding] = useState<null | 'task' | 'event'>(null);
  const toggle = (id: string) => store.dispatch({ type: 'task/toggle', id, now: new Date().toISOString() });

  return (
    <Screen
      eyebrow={mode === 'list' ? 'Tasks without a day' : longDate(sel.date)}
      title="Planner"
      actions={<><SaveStatus view={view} /><IconButton icon="plus" label="Add" filled onPress={() => setAdding('task')} /></>}
      toolbar={
        <View style={{ gap: 8 }}>
          <Segmented<Mode> value={mode} onChange={setMode} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'list', label: 'Tasks' }]} />
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Chip icon="envision" label="Intentions" onPress={() => openModule('/intentions')} />
            <Chip icon="journal" label="Reflections" onPress={() => openModule('/reflections')} />
          </View>
          {mode !== 'list' ? <DateStepper label={mode === 'week' ? `Week of ${shortDate(weekDates(sel.date)[0]!)}` : mode === 'month' ? new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${sel.date.slice(0, 7)}-15T12:00:00Z`)) : relativeDay(sel.date, sel.today)} isToday={sel.isToday}
            onPrev={() => mode === 'week' ? sel.set(shift(weekDates(sel.date)[0]!, -7)) : mode === 'month' ? sel.set(shift(`${sel.date.slice(0, 7)}-01`, -1)) : sel.prev()}
            onNext={() => mode === 'week' ? sel.set(shift(weekDates(sel.date)[0]!, 7)) : mode === 'month' ? sel.set(shift(`${sel.date.slice(0, 7)}-28`, 7).slice(0, 8) + '01') : sel.next()} onToday={sel.goToday} /> : null}
        </View>
      }
      refreshing={!!view.refreshing}
      onRefresh={() => refresh(store)}
    >
      {!view.loaded && !view.error ? <Loading label="Opening your plans…" /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {view.loaded && mode === 'day' ? <DayCard date={sel.date} view={view} toggle={toggle} onAdd={setAdding} /> : null}
      {view.loaded && mode === 'week' ? weekDates(sel.date).map((d) => <DayCard key={d} date={d} view={view} toggle={toggle} compact title={relativeDay(d, sel.today)} />) : null}
      {view.loaded && mode === 'month' ? <><MonthGrid date={sel.date} today={sel.today} view={view} onPick={sel.set} /><DayCard date={sel.date} view={view} toggle={toggle} title={relativeDay(sel.date, sel.today)} onAdd={setAdding} /></> : null}
      {view.loaded && mode === 'list' ? <TaskList view={view} toggle={toggle} /> : null}
      <AddSheet kind={adding} date={mode === 'list' ? undefined : sel.date} store={store} view={view} onClose={() => setAdding(null)} onKind={setAdding} />
    </Screen>
  );
}
/** Month at a glance (lib/agenda.ts monthGrid, Monday first): dots for events and open tasks, tap a day for its plan. */
function MonthGrid({ date, today, view, onPick }: { date: string; today: string; view: ReturnType<PlannerStoreT['getSnapshot']>; onPick: (d: string) => void }) {
  const { theme } = useTheme();
  const weeks = monthGrid(date);
  return (
    <Card pad={8}>
      <View style={{ flexDirection: 'row' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} variant="meta" tone="muted" center style={{ flex: 1 }}>{d}</Text>)}</View>
      {weeks.map((w, wi) => (
        <View key={wi} style={{ flexDirection: 'row' }}>
          {w.map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, height: 44 }} />;
            const { tasks, events } = dayAgenda(view.state, d);
            const open = tasks.filter((t) => !t.complete).length, on = d === date;
            return (
              <Pressable key={d} accessibilityLabel={`${d}: ${events.length} events, ${open} open tasks`} onPress={() => onPick(d)}
                style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.18) : 'transparent' }}>
                <Text variant="label" color={d === today ? theme.c.cardAccent : undefined} style={{ fontFamily: d === today ? fonts.uiBold : fonts.uiMedium }}>{Number(d.slice(8))}</Text>
                <View style={{ flexDirection: 'row', gap: 2, height: 5 }}>
                  {events.length ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: theme.c.cardIcon1 }} /> : null}
                  {open ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: theme.c.cardIcon2 }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Card>
  );
}
const shift = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

function DayCard({ date, view, toggle, compact, title, onAdd }: { date: string; view: ReturnType<PlannerStoreT['getSnapshot']>; toggle: (id: string) => void; compact?: boolean; title?: string; onAdd?: (k: 'task' | 'event') => void }) {
  const { tasks, events } = dayAgenda(view.state, date);
  const open = tasks.filter((t) => !t.complete), done = tasks.filter((t) => t.complete);
  if (compact && !tasks.length && !events.length) return <Text variant="meta" tone="muted" style={{ paddingHorizontal: 4 }}>{title} · nothing planned</Text>;
  return (
    <Card>
      <Section title={title ?? 'Tasks & events'} detail={tasks.length ? `${done.length} of ${tasks.length} done` : undefined}>
        {events.map((e) => <EventRow key={e.id} event={e} />)}
        {events.length && tasks.length ? <Divider /> : null}
        {open.map((t) => <TaskRow key={t.id} task={t} state={view.state} onToggle={() => toggle(t.id)} />)}
        {done.length ? <Text variant="eyebrow" tone="muted" style={{ marginTop: 4 }}>Done</Text> : null}
        {done.map((t) => <TaskRow key={t.id} task={t} state={view.state} onToggle={() => toggle(t.id)} />)}
        {!tasks.length && !events.length ? <Empty icon="calendar" title="Nothing planned" action={onAdd ? { label: 'Add a task', onPress: () => onAdd('task') } : undefined} /> : null}
      </Section>
    </Card>
  );
}

function TaskList({ view, toggle }: { view: ReturnType<PlannerStoreT['getSnapshot']>; toggle: (id: string) => void }) {
  const [workspace, setWorkspace] = useState<string>('');
  const unplanned = view.state.tasks.filter((t) => !t.plannedDate && !t.complete && (!workspace || t.workspaceId === workspace));
  return (
    <>
      {view.state.workspaces.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip label="All" selected={!workspace} onPress={() => setWorkspace('')} />
          {view.state.workspaces.map((w) => <Chip key={w.id} label={w.name} selected={workspace === w.id} onPress={() => setWorkspace(w.id)} />)}
        </View>
      ) : null}
      <Card>
        <Section title="Task List" detail={`${unplanned.length} open`}>
          {unplanned.map((t, i) => <View key={t.id}>{i ? <Divider inset={34} /> : null}<TaskRow task={t} state={view.state} onToggle={() => toggle(t.id)} /></View>)}
          {!unplanned.length ? <Empty icon="check" title="All clear" detail="Tasks without a day land here." /> : null}
        </Section>
      </Card>
    </>
  );
}

function AddSheet({ kind, date, store, view, onClose, onKind }: { kind: null | 'task' | 'event'; date?: string; store: PlannerStoreT; view: ReturnType<PlannerStoreT['getSnapshot']>; onClose: () => void; onKind: (k: 'task' | 'event') => void }) {
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<string | undefined>(date);
  const [time, setTime] = useState<string | undefined>();
  const [endTime, setEndTime] = useState<string | undefined>();
  const [location, setLocation] = useState('');
  const firstWorkspace = view.state.workspaces[0]?.id ?? '';
  const [workspaceId, setWorkspaceId] = useState('');
  const ws = workspaceId || firstWorkspace;
  useEffect(() => { if (kind) { setDay(date); setTitle(''); setTime(undefined); setEndTime(undefined); setLocation(''); } }, [kind, date]);
  const valid = !!title.trim() && title.length <= 160 && (kind === 'event' ? !!day : !!ws);
  function save() {
    if (!valid) return;
    const id = crypto.randomUUID();
    if (kind === 'task') {
      const task = createTask(title, ws, id, new Date().toISOString(), day);
      store.dispatch({ type: 'task/add', task: time ? { ...task, timeSlot: time } : task });
    } else if (day) {
      store.dispatch({ type: 'event/add', event: { id, kind: 'event', title: title.trim(), date: day, dateTime: `${day}T${time ?? '00:00'}`, time: time ? clockLabel(time) : 'All day', ...(time ? {} : { allDay: true }), ...(time && endTime && endTime > time ? { endTime } : {}), ...(location.trim() ? { location: location.trim() } : {}), status: 'confirmed' } });
    }
    onClose();
  }
  return (
    <Sheet visible={!!kind} title={kind === 'event' ? 'New event' : 'New task'} onClose={onClose} onDone={save} doneLabel="Add" doneDisabled={!valid}>
      <Segmented value={kind ?? 'task'} onChange={(k) => onKind(k)} options={[{ value: 'task', label: 'Task' }, { value: 'event', label: 'Event' }]} />
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={160} autoFocus returnKeyType="done" onSubmitEditing={save} placeholder={kind === 'event' ? 'Dinner with…' : 'What needs doing?'} />
      <DateField label={kind === 'event' ? 'Date' : 'Planned for'} value={day} onChange={setDay} optional={kind === 'task'} emptyLabel="Task List (no day)" />
      <TimeField label={kind === 'event' ? 'Starts (leave empty for all day)' : 'Time'} value={time} onChange={setTime} />
      {kind === 'event' && time ? <TimeField label="Ends" value={endTime} onChange={setEndTime} /> : null}
      {kind === 'event' ? <Field label="Location" value={location} onChangeText={setLocation} maxLength={200} /> : null}
      {kind === 'task' && view.state.workspaces.length > 1 ? (
        <View style={{ gap: 6 }}>
          <Text variant="meta" tone="muted">Workspace</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{view.state.workspaces.map((w) => <Chip key={w.id} label={w.name} selected={ws === w.id} onPress={() => setWorkspaceId(w.id)} />)}</View>
        </View>
      ) : null}
      {kind === 'task' && !ws ? <Text variant="meta" tone="urgency">Create a workspace on the web first.</Text> : null}
      <Button kind="secondary" label={kind === 'event' ? 'Add event' : 'Add task'} onPress={save} disabled={!valid} />
    </Sheet>
  );
}
