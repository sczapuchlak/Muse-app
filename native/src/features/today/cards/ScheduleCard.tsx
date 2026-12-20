import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import type { DayEvent, PlannedTask } from '@/lib/models';
import { projectEvents, projectTasks } from '@/lib/planner-occurrences';
import { planPreview } from '@/lib/plan-preview';
import { createTask } from '@/lib/planner';
import { clockLabel } from '@/lib/data/planner';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { success, tap, Field } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { TimeField } from '@native/components/DateField';
import { ChoiceMenu, TOUCH, rem } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { openModule } from '@native/navigation/openModule';
import { useGoogleEvents } from '@native/data/google';
import { SpacesDueLine } from './SpacesDueLine';
import { Linking } from 'react-native';
import { CardDescription, CardHeading, DailyCard, GhostButton, chartOf } from '../DailyCard';
import { DailyArt } from '../DailyArt';

const WORKSPACE_KEY = 'muse.daily.workspace';

/** .muse-plan-heading h3 */
function PlanHead({ title, children }: { title: string; children?: React.ReactNode }) {
  const theme = cardColors(useTheme().theme);
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.67), letterSpacing: rem(0.67) * 0.1, textTransform: 'uppercase', color: theme.c.muted }}>{title}</Text>{children}</View>;
}

/**
 * components/ScheduleCard.tsx: Today's plan. Schedule (events, time column + aqua rule) and Tasks (20px check), each
 * capped by lib/plan-preview with "View all", the workspace this device follows, + Add event / + Add task, and the
 * drawn sun-and-moon empty state. Same Planner store and recurrence projection as Muse Web.
 */
export function ScheduleCard({ date, priorityTaskIds }: { date: string; priorityTaskIds: string[] }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view, store] = useModule(stores.planner);
  const state = view.state;
  const [workspace, setWorkspace] = useState('');
  useEffect(() => { void AsyncStorage.getItem(WORKSPACE_KEY).then((v) => setWorkspace(v ?? '')).catch(() => undefined); }, []);
  const choose = (id: string) => { setWorkspace(id); void (id ? AsyncStorage.setItem(WORKSPACE_KEY, id) : AsyncStorage.removeItem(WORKSPACE_KEY)).catch(() => undefined); };
  const wsValid = state.workspaces.some((w) => w.id === workspace) ? workspace : '';
  const priorities = new Set(priorityTaskIds);
  const dayTasks = projectTasks(state.tasks, state.occurrences, date, date).filter((t) => !wsValid || t.workspaceId === wsValid || priorities.has(t.id));
  // Google Calendar (#35): the day's read-only events from visible calendars, from the same synced cache as Agenda.
  const google = useGoogleEvents(date, date);
  const [googleEvent, setGoogleEvent] = useState<DayEvent | null>(null);
  const items = [...dayTasks, ...projectEvents(state.events, state.eventExceptions, date, date), ...google];
  const preview = planPreview(items, date, undefined, priorities);
  const [adding, setAdding] = useState<'task' | 'event' | null>(null);
  const more = (kind: 'task' | 'event', total: number) => (
    <Pressable accessibilityRole="link" onPress={() => { tap(); openModule('/planner'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH, marginTop: 4, alignSelf: 'flex-start', paddingHorizontal: 10 }}>
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>View all {total} {kind === 'task' ? 'tasks' : 'events'}</Text><Icon name="arrow" size={14} color={c.text} />
    </Pressable>
  );
  return (
    <DailyCard tone={2}>
      <CardHeading title="Today’s plan" icon="calendar" actions={<GhostButton label="Open Planner" href="/planner" />} />
      {!preview.events.length && !preview.tasks.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><DailyArt kind="plan" ink={chartOf(theme, 2)} /><View style={{ flex: 1 }}><CardDescription>A clear day so far. Add an event or a task when something comes up.</CardDescription></View></View>
      ) : null}
      <View style={{ marginTop: 8 }}>
        <PlanHead title="Schedule"><GhostButton label="+ Add event" onPress={() => setAdding('event')} /></PlanHead>
        {preview.visibleEvents.map((e, i) => <EventLine key={e.id} event={e} first={i === 0} onGoogle={setGoogleEvent} />)}
        {!preview.events.length ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>No events.</Text> : null}
        {preview.hiddenEvents > 0 ? more('event', preview.events.length) : null}
        <SpacesDueLine date={date} />
      </View>
      <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.divider }}>
        <PlanHead title="Tasks">
          {state.workspaces.length > 1 ? <ChoiceMenu label="Workspace shown in Today’s plan" value={wsValid} options={[{ id: '', label: 'All workspaces' }, ...state.workspaces.map((w) => ({ id: w.id, label: w.name }))]} onSelect={choose} style={{ flexShrink: 1, maxWidth: '55%', marginRight: 'auto' }} /> : null}
          <GhostButton label="+ Add task" onPress={() => setAdding('task')} />
        </PlanHead>
        {preview.visibleTasks.map((t, i) => <TaskLine key={t.id} task={t} first={i === 0} onToggle={() => store.dispatch({ type: 'task/toggle', id: t.id, now: new Date().toISOString() })} />)}
        {!preview.tasks.length ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>No tasks planned.</Text> : null}
        {preview.hiddenTasks > 0 ? more('task', preview.tasks.length) : null}
      </View>
      <Sheet popover visible={!!googleEvent} title="Google Calendar event" onClose={() => setGoogleEvent(null)} onDone={() => setGoogleEvent(null)} doneLabel="Done">
        {googleEvent ? <>
          <Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.2), color: c.text }}>{googleEvent.title}</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.88), color: c.muted }}>{googleEvent.allDay ? 'All day' : `${googleEvent.time}${googleEvent.endTime ? ` – ${clockLabel(googleEvent.endTime)}` : ''}`}{googleEvent.calendarName ? ` · ${googleEvent.calendarName}` : ''}{googleEvent.status === 'tentative' ? ' · Tentative' : ''}</Text>
          {googleEvent.location ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.88), color: c.text }}>{googleEvent.location}</Text> : null}
          {googleEvent.detail ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.85), lineHeight: rem(0.85) * 1.5, color: c.muted }}>{googleEvent.detail}</Text> : null}
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.75), color: c.muted }}>From Google Calendar. Change it in Google Calendar.</Text>
          {googleEvent.link ? <GhostButton label="Open in Google Calendar ↗" onPress={() => void Linking.openURL(googleEvent.link!)} /> : null}
        </> : null}
      </Sheet>
      <PlanEntrySheet kind={adding} date={date} onClose={() => setAdding(null)} workspaceId={wsValid || state.workspaces[0]?.id || ''}
        onAdd={(item) => { if (item.kind === 'task') store.dispatch({ type: 'task/add', task: item }); else store.dispatch({ type: 'event/add', event: item }); setAdding(null); }} />
    </DailyCard>
  );
}

function EventLine({ event, first, onGoogle }: { event: DayEvent; first: boolean; onGoogle: (e: DayEvent) => void }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const canceled = event.status === 'canceled', tentative = event.status === 'tentative';
  return (
    <Pressable accessibilityRole="button" onPress={() => { if (event.source === 'google') onGoogle(event); else router.push({ pathname: '/event/[id]', params: { id: event.seriesId ?? event.id } }); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6, borderTopWidth: first ? 0 : 1, borderTopColor: c.divider }}>
      <Text style={{ width: 70, fontFamily: fonts.uiSemibold, fontSize: rem(0.75), color: c.text, fontVariant: ['tabular-nums'] }}>{event.time}</Text>
      <View style={{ flex: 1, minWidth: 0, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: event.source === 'google' && event.color ? event.color : c.primary }}>
        <Text numberOfLines={2} style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.87), color: c.text, opacity: canceled ? 0.7 : 1, textDecorationLine: canceled ? 'line-through' : 'none', fontStyle: tentative ? 'italic' : 'normal' }}>{event.source === 'google' ? <Text style={{ color: event.color ?? c.secondary }}>● </Text> : null}{event.title}{event.seriesId ? <Text style={{ color: c.muted }}> ↻</Text> : null}</Text>
        {canceled ? <Sub>Canceled</Sub> : tentative ? <Sub>Tentative</Sub> : event.source === 'google' ? (event.location ? <Sub>{event.location}</Sub> : event.calendarName ? <Sub>{event.calendarName}</Sub> : null) : event.detail ? <Sub>{event.detail}</Sub> : null}
      </View>
    </Pressable>
  );
}
function Sub({ children }: { children: string }) { const theme = cardColors(useTheme().theme); return <Text numberOfLines={2} style={{ marginTop: 2, fontFamily: fonts.ui, fontSize: rem(0.75), color: theme.c.muted }}>{children}</Text>; }

function TaskLine({ task, first, onToggle }: { task: PlannedTask; first: boolean; onToggle: () => void }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: task.complete }} accessibilityLabel={`Complete task: ${task.title}`} onPress={() => { if (!task.complete) success(); else tap(); onToggle(); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH, borderTopWidth: first ? 0 : 1, borderTopColor: c.divider }}>
      <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: task.complete ? c.success : c.selectedBorder, backgroundColor: task.complete ? c.success : c.surfaceSubtle }}>
        {task.complete ? <Icon name="check" size={13} color={c.onAccent} strokeWidth={2.4} /> : null}
      </View>
      <Text numberOfLines={2} style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.87), lineHeight: rem(0.87) * 1.5, color: task.complete ? c.muted : c.text, textDecorationLine: task.complete ? 'line-through' : 'none' }}>{task.title}</Text>
    </Pressable>
  );
}

/** PlanEntryForm in a sheet: a task (title, optional time) or an event (title, start, end, location) on this day. */
function PlanEntrySheet({ kind, date, workspaceId, onAdd, onClose }: { kind: 'task' | 'event' | null; date: string; workspaceId: string; onAdd: (item: PlannedTask | DayEvent) => void; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState<string | undefined>();
  const [end, setEnd] = useState<string | undefined>();
  const [location, setLocation] = useState('');
  useEffect(() => { if (kind) { setTitle(''); setTime(undefined); setEnd(undefined); setLocation(''); } }, [kind]);
  const valid = !!title.trim() && (kind === 'event' || !!workspaceId);
  const save = () => {
    if (!valid || !kind) return;
    const id = crypto.randomUUID();
    if (kind === 'task') { const t = createTask(title, workspaceId, id, new Date().toISOString(), date); onAdd(time ? { ...t, timeSlot: time } : t); }
    else onAdd({ id, kind: 'event', title: title.trim(), date, dateTime: `${date}T${time ?? '00:00'}`, time: time ? clockLabel(time) : 'All day', ...(time ? {} : { allDay: true }), ...(time && end && end > time ? { endTime: end } : {}), ...(location.trim() ? { location: location.trim() } : {}), status: 'confirmed' });
  };
  return (
    <Sheet popover visible={!!kind} title={kind === 'event' ? 'Add event' : 'Add task'} onClose={onClose} onDone={save} doneLabel="Add" doneDisabled={!valid}>
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={160} autoFocus returnKeyType="done" onSubmitEditing={save} />
      <TimeField label={kind === 'event' ? 'Starts (leave empty for all day)' : 'Time'} value={time} onChange={setTime} />
      {kind === 'event' && time ? <TimeField label="Ends" value={end} onChange={setEnd} /> : null}
      {kind === 'event' ? <Field label="Location" value={location} onChangeText={setLocation} maxLength={200} /> : null}
    </Sheet>
  );
}
