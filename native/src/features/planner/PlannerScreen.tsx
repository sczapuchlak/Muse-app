import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useBarHeight } from '@native/navigation/barHeight';
import { shiftDate, weekDates } from '@/lib/dates';
import { visiblePlannerTabs, type PlannerTab } from '@/lib/agenda';
import { PLANNING_WINDOW_DAYS, emptyPlannerFilters, filterPlannerTasks, type PlannerFilters } from '@/lib/planner';
import { projectTasks } from '@/lib/planner-occurrences';
import { parseTasksView, tasksViews, type TasksView } from '@/lib/running-list';
import type { PlannedTask } from '@/lib/models';
import { Screen } from '@native/components/Screen';
import { ModuleNav } from '@native/components/ModuleNav';
import { ErrorState, Loading } from '@native/components/Feedback';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { WeekStrip } from '@native/components/WeekStrip';
import { ChoiceMenu, MuseButton, TOUCH, rem } from '@native/components/MusePrimitives';
import { stores, useModule, refresh } from '@native/data/stores';
import { useSelectedDate } from '@native/data/hooks';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { PlannerDay } from './PlannerDay';
import { TaskListSheet } from './TaskListSheet';
import { BoardSettings } from './BoardSettings';
import { RunningWeek } from './RunningWeek';
import { Intentions } from './pages/Intentions';
import { Reflections } from './pages/Reflections';

const TASKS_VIEW_KEY = 'muse.planner.tasksView';

/** Planner's section nav (MuseSectionNav "Planner views"): Tasks · Intentions · Reflections, with the web's glyphs. */
function PlannerNav({ tab, onTab }: { tab: PlannerTab; onTab: (t: PlannerTab) => void }) {
  return <ModuleNav ns="planner" value={tab} onChange={onTab} tabs={visiblePlannerTabs.map((t) => ({ id: t.id, label: t.label, icon: t.id === 'tasks' ? 'check' : t.id === 'intentions' ? 'envision' : 'journal' }))} />;
}

/** Daily priorities (★) for the visible range, read from the same Daily store as Today. */
function usePriorityIds(start: string, end: string) {
  const daily = stores.daily();
  const snap = useSyncExternalStore(daily.subscribe, daily.getSnapshot);
  useEffect(() => { void daily.loadRange(start, end); }, [daily, start, end]);
  return useMemo(() => new Set(Object.entries(snap.days).filter(([d]) => d >= start && d <= end).flatMap(([, day]) => day.priorities.map((p) => p.task_id)).filter((x): x is string => !!x)), [snap, start, end]);
}

/**
 * components/planner/Planner.tsx on iPhone. Same structure as Muse Web: header, section nav, the shared week strip and board toolbar
 * (Scheduled Board ⌄ · Task List · N · ⚙), with the focused day card or Running List below.
 */
export function PlannerScreen() {
  // Links from Intentions ↔ Reflections (and elsewhere) arrive as ?view=…&period=…&date=….
  const params = useLocalSearchParams<{ view?: string; period?: string; date?: string }>();
  const fromLink = (v?: string): PlannerTab | null => visiblePlannerTabs.some((t) => t.id === v) ? v as PlannerTab : null;
  const [tab, setTab] = useState<PlannerTab>(fromLink(params.view) ?? 'tasks');
  const sel = useSelectedDate();
  useEffect(() => { const v = fromLink(params.view); if (v) setTab(v); if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) sel.set(params.date); }, [params.view, params.date, params.period]); // eslint-disable-line react-hooks/exhaustive-deps
  // `?view=agenda` (hidden from the tabs, as on the web) opens the Agenda's Future Log, the part ported to native.
  useEffect(() => { if (params.view === 'agenda') router.replace(`/futurelog${params.date ? `?date=${params.date}` : ''}`); }, [params.view, params.date]);
  const nav = <PlannerNav tab={tab} onTab={setTab} />;
  /** Planner → Intentions / Reflections: the page sits under the Planner header and nav, like Muse Web. */
  if (tab === 'intentions') return <Screen title="Planner" toolbar={nav}><Intentions date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.view === 'intentions' ? params.period : null} /></Screen>;
  if (tab === 'reflections') return <Screen title="Planner" toolbar={nav}><Reflections date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.view === 'reflections' ? params.period : null} /></Screen>;
  return <TasksTab nav={nav} />;
}

function TasksTab({ nav }: { nav: React.ReactNode }) {
  const { theme } = useTheme();
  const barHeight = useBarHeight();
  const sel = useSelectedDate();
  const date = sel.date, today = sel.today;
  const [view, store] = useModule(stores.planner);
  const { state } = view;
  const dispatch = store.dispatch;
  const [tasksView, setTasksView] = useState<TasksView>('board');
  useEffect(() => { void AsyncStorage.getItem(TASKS_VIEW_KEY).then((v) => setTasksView(parseTasksView(v))).catch(() => undefined); }, []);
  const chooseView = (v: TasksView) => { setTasksView(v); void AsyncStorage.setItem(TASKS_VIEW_KEY, v).catch(() => undefined); };
  const [listOpen, setListOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workspaceId, setWorkspace] = useState('');
  const [filters, setFilters] = useState<PlannerFilters>(emptyPlannerFilters);
  const [search, setSearch] = useState('');

  const workspaceFilter = state.workspaces.some((w) => w.id === workspaceId) ? workspaceId : '';
  const groupFilter = state.groups.some((g) => g.id === filters.groupId && (!workspaceFilter || g.workspaceId === workspaceFilter)) ? filters.groupId : '';
  const activeTags = filters.tagIds.filter((id) => state.tags.some((t) => t.id === id));
  const activeFilters = { ...filters, groupId: groupFilter, tagIds: activeTags };
  const days = Array.from({ length: PLANNING_WINDOW_DAYS }, (_, i) => shiftDate(date, i));
  const week = weekDates(date);
  const priorityStart = [today, date, week[0]!].sort()[0]!, priorityEnd = [days[days.length - 1]!, week[6]!].sort()[1]!;
  const priorityIds = usePriorityIds(priorityStart, priorityEnd);
  const filtered = filterPlannerTasks(state.tasks, workspaceFilter, activeFilters, search).filter((t) => !filters.priorityOnly || priorityIds.has(t.id));
  const inbox = filtered.filter((t) => !t.plannedDate);
  const open = (task: PlannedTask) => router.push({ pathname: '/task/[id]', params: { id: task.seriesId ?? task.id } });
  const activeTimerTask = state.activeTimer ? state.tasks.find((t) => t.id === state.activeTimer?.taskId) : undefined;

  // The phone shows the focused day of the rolling window (data-mobile-visible = index 0).
  const day = days[0]!;
  const dayTasks = projectTasks(filtered, state.occurrences, day, day).filter((t) => t.plannedDate === day);
  const dayCanonical = projectTasks(state.tasks, state.occurrences, day, day).filter((t) => t.plannedDate === day);
  const dayEvents = state.events.filter((e) => e.date === day).sort((a, b) => a.dateTime.localeCompare(b.dateTime));

  // Board toolbar on a phone (Agenda.css [data-rows]): 44px | 4 equal columns | 44px, 8px gaps. Row 2 holds the view
  // menu (columns 1–3), Task List (4–5) and settings (6); with the week strip active the date row is removed.
  const [rowWidth, setRowWidth] = useState(0);
  const col = Math.max(0, (rowWidth - TOUCH * 2 - 8 * 5) / 4);

  return (
    <Screen title="Planner" toolbar={nav} refreshing={!!view.refreshing} onRefresh={() => refresh(store)} contentGap={8}>
      {!view.loaded && !view.error ? <Loading label="Opening your plans…" /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {view.loaded ? (
        <>
          <WeekStrip selectedDate={date} today={today} onChange={sel.set} onPrevious={() => sel.set(shiftDate(date, -1))} onNext={() => sel.set(shiftDate(date, 1))} previousLabel="Previous planning day" nextLabel="Next planning day" />
          <View onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', gap: 8, opacity: rowWidth ? 1 : 0 }}>
            <ChoiceMenu label="Tasks view" value={tasksView} options={tasksViews} onSelect={chooseView} style={{ width: tasksView === 'board' ? TOUCH + col * 2 + 16 : TOUCH + col * 4 + 32 }} />
            {tasksView === 'board' ? <MuseButton label={`Task List · ${inbox.length}`} style={{ width: col * 2 + 8 }} onPress={() => setListOpen(true)} accessibilityLabel={`Task List, ${inbox.length} tasks`} /> : null}
            <MuseButton accessibilityLabel="Board Settings" style={{ width: TOUCH, padding: 0 }} onPress={() => setSettingsOpen(true)}><Icon name="settings" size={16} color={theme.c.text} /></MuseButton>
          </View>
          {tasksView === 'board' ? (
            <>
              {activeTimerTask ? (
                <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.75), color: theme.c.muted }}>
                  Timer running: {activeTimerTask.title}. <Text onPress={() => open(activeTimerTask)} style={{ color: theme.c.link }}>Open timer</Text>
                </Text>
              ) : null}
              <PlannerDay day={day} today={today} selected tasks={dayTasks} canonical={dayCanonical} events={dayEvents} state={state} dispatch={dispatch} onOpen={open}
                priorityIds={priorityIds} workspaceId={workspaceFilter || undefined} groupId={groupFilter || undefined} tagIds={activeTags} bottomInset={barHeight + 12} />
            </>
          ) : (
            <RunningWeek week={week} today={today} tasks={filtered} state={state} dispatch={dispatch} onOpen={open} priorityIds={priorityIds} />
          )}
        </>
      ) : null}
      <BoardSettings visible={settingsOpen} onClose={() => setSettingsOpen(false)} state={state} dispatch={dispatch} />
      <TaskListSheet visible={listOpen} onClose={() => setListOpen(false)} tasks={filtered} state={state} dispatch={dispatch} onOpen={(t) => { setListOpen(false); open(t); }}
        today={today} boardDays={days} priorityIds={priorityIds} workspaceId={workspaceFilter} onWorkspace={(id) => { setWorkspace(id); setFilters((f) => ({ ...f, groupId: '' })); }}
        search={search} onSearch={setSearch} groupId={groupFilter || undefined} tagIds={activeTags} />
    </Screen>
  );
}

/** The standalone Intentions and Reflections routes show the same native pages as Planner, with a back button. */
function StandalonePage({ kind }: { kind: 'intentions' | 'reflections' }) {
  const params = useLocalSearchParams<{ period?: string; date?: string }>();
  const sel = useSelectedDate();
  useEffect(() => { if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) sel.set(params.date); }, [params.date]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Screen title={kind === 'intentions' ? 'Intentions' : 'Reflections'} back>
    {kind === 'intentions' ? <Intentions date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.period} /> : <Reflections date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.period} />}
  </Screen>;
}
export const IntentionsScreen = () => <StandalonePage kind="intentions" />;
export const ReflectionsScreen = () => <StandalonePage kind="reflections" />;
