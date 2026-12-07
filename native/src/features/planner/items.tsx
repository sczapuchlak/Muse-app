import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { PlannedTask, DayEvent } from '@/lib/models';
import type { PlannerState } from '@/lib/planner';
import { projectTasks, projectEvents } from '@/lib/planner-occurrences';
import { dayItems } from '@/lib/agenda';
import { formatPlannedMinutes } from '@/lib/planner';
import { clockLabel } from '@/lib/data/planner';
import { Check, Row } from '@native/components/Controls';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk } from '@native/theme/ink';
import { accentColor } from '@native/theme/accent';

/** One day's projected tasks and events: recurring series expand exactly as on the web. */
export function dayAgenda(state: PlannerState, date: string, showCompleted = true) {
  const tasks = projectTasks(state.tasks, state.occurrences, date, date);
  const events = projectEvents(state.events, state.eventExceptions, date, date);
  return dayItems(tasks, events, date, { showCompleted, showCanceled: true });
}

export function TaskRow({ task, state, onToggle, onPress }: { task: PlannedTask; state: PlannerState; onToggle: () => void; onPress?: () => void }) {
  const { theme } = useTheme();
  const ink = useInk();
  const workspace = state.workspaces.find((w) => w.id === task.workspaceId);
  const bits = [
    task.timeSlot ? clockLabel(task.timeSlot) : null,
    task.estimatedMinutes ? formatPlannedMinutes(task.estimatedMinutes) : null,
    task.subtasks.length ? `${task.subtasks.filter((s) => s.complete).length}/${task.subtasks.length}` : null,
    task.rule || task.seriesId ? 'Repeats' : null,
    task.dueDate ? `Due ${task.dueDate.slice(5).replace('-', '/')}` : null,
  ].filter(Boolean);
  return (
    <Row
      title={task.title}
      detail={bits.join(' · ') || undefined}
      strike={task.complete}
      leading={<Check checked={task.complete} onPress={onToggle} label={`${task.complete ? 'Reopen' : 'Complete'} ${task.title}`} />}
      trailing={workspace ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accentColor(theme, workspace.accent, ink.inCard) }} accessibilityLabel={workspace.name} /> : null}
      onPress={onPress ?? (() => router.push({ pathname: '/task/[id]', params: { id: task.id } }))}
    />
  );
}

export function EventRow({ event, onPress }: { event: DayEvent; onPress?: () => void }) {
  const ink = useInk();
  const canceled = event.status === 'canceled';
  const time = event.allDay ? 'All day' : `${event.time}${event.endTime ? ` – ${clockLabel(event.endTime)}` : ''}`;
  return (
    <Row
      title={event.title}
      detail={[event.location, event.status === 'tentative' ? 'Tentative' : canceled ? 'Canceled' : null].filter(Boolean).join(' · ') || undefined}
      strike={canceled}
      leading={<View style={{ width: 52 }}><Text variant="meta" color={ink.accent} numberOfLines={2}>{time}</Text></View>}
      onPress={onPress ?? (event.id.startsWith('google:') ? undefined : () => router.push({ pathname: '/event/[id]', params: { id: event.seriesId ?? event.id } }))}
    />
  );
}
