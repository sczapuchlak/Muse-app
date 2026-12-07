import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { resolveTask } from '@/lib/planner-occurrences';
import { ruleLabel } from '@/lib/recurrence';
import { formatPlannedMinutes, runningMinutes } from '@/lib/planner';
import type { PlannedTask } from '@/lib/models';
import { Screen, Section } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Check, Chip, Field, IconButton, Row } from '@native/components/Controls';
import { DateField, TimeField } from '@native/components/DateField';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule } from '@native/data/stores';

/** Task details: the same task/update, task/move, task/delete and timer actions as the web's TaskDetails. */
export function TaskDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [view, store] = useModule(stores.planner);
  const resolved = view.loaded ? resolveTask(view.state, id) : null;
  const [title, setTitle] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [subtask, setSubtask] = useState('');
  const [now, setNow] = useState(() => new Date().toISOString());
  const running = view.state.activeTimer?.taskId === (resolved?.series?.id ?? id);
  useEffect(() => { if (!running) return; const t = setInterval(() => setNow(new Date().toISOString()), 15000); return () => clearInterval(t); }, [running]);

  if (!view.loaded) return <Screen title="Task" back>{view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} /> : <Loading />}</Screen>;
  if (!resolved) return <Screen title="Task" back><Empty icon="check" title="This task is gone" detail="It was deleted or moved somewhere else." /></Screen>;
  const { task, series, occurrenceDate } = resolved;
  const update = (patch: Partial<PlannedTask>) => store.dispatch({ type: 'task/update', id: task.id, patch });
  const ts = () => new Date().toISOString();
  const minutes = task.actualMinutes + runningMinutes(view.state, series?.id ?? task.id, now);
  const rule = series && series.plannedDate && task.rule ? ruleLabel(task.rule, series.plannedDate) : null;

  return (
    <Screen title="Task" back actions={<SaveStatus view={view} />}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      <Card>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Check checked={task.complete} label={task.complete ? 'Reopen' : 'Complete'} onPress={() => store.dispatch({ type: 'task/toggle', id: task.id, now: ts() })} />
            <View style={{ flex: 1 }}>
              <Field value={title ?? task.title} onChangeText={setTitle} maxLength={160} accessibilityLabel="Title"
                onBlur={() => { if (title !== null && title.trim() && title.trim() !== task.title) update({ title: title.trim() }); setTitle(null); }} style={{ fontSize: 17 }} />
            </View>
          </View>
          {rule ? <Text variant="meta" tone="muted">Repeats {rule.toLowerCase()}{occurrenceDate ? ` · this is the ${occurrenceDate} occurrence. Changes to title, notes and details apply to the series.` : ''}</Text> : null}
          <DateField label="Planned for" value={task.plannedDate} optional emptyLabel="Task List (no day)" onChange={(d) => store.dispatch({ type: 'task/move', id: task.id, date: d })} />
          {!occurrenceDate ? <DateField label="Due" value={task.dueDate} optional emptyLabel="No due date" onChange={(d) => update({ dueDate: d })} /> : null}
          <TimeField label="Time" value={task.timeSlot} onChange={(t) => update({ timeSlot: t })} />
          <View style={{ gap: 6 }}>
            <Text variant="meta" tone="muted">Estimate</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {[15, 30, 45, 60, 90, 120].map((m) => <Chip key={m} label={formatPlannedMinutes(m)} selected={task.estimatedMinutes === m} onPress={() => update({ estimatedMinutes: task.estimatedMinutes === m ? undefined : m })} />)}
            </View>
          </View>
          {view.state.workspaces.length > 1 ? (
            <View style={{ gap: 6 }}>
              <Text variant="meta" tone="muted">Workspace</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{view.state.workspaces.map((w) => <Chip key={w.id} label={w.name} selected={task.workspaceId === w.id} onPress={() => update({ workspaceId: w.id, groupId: undefined })} />)}</View>
            </View>
          ) : null}
          {view.state.tags.length ? (
            <View style={{ gap: 6 }}>
              <Text variant="meta" tone="muted">Tags</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{view.state.tags.map((t) => { const on = task.tagIds.includes(t.id); return <Chip key={t.id} label={t.name} selected={on} onPress={() => update({ tagIds: on ? task.tagIds.filter((x) => x !== t.id) : [...task.tagIds, t.id] })} />; })}</View>
            </View>
          ) : null}
        </View>
      </Card>
      <Card>
        <Section title="Subtasks" detail={task.subtasks.length ? `${task.subtasks.filter((s) => s.complete).length} of ${task.subtasks.length}` : undefined}>
          {task.subtasks.map((s, i) => (
            <View key={s.id}>{i ? <Divider inset={34} /> : null}
              <Row title={s.title} strike={s.complete}
                leading={<Check size={20} checked={s.complete} label={s.title} onPress={() => update({ subtasks: task.subtasks.map((x) => x.id === s.id ? { ...x, complete: !x.complete } : x) })} />}
                trailing={<IconButton icon="close" size={14} label={`Remove ${s.title}`} onPress={() => update({ subtasks: task.subtasks.filter((x) => x.id !== s.id) })} />} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Field placeholder="Add a subtask…" value={subtask} onChangeText={setSubtask} maxLength={160} returnKeyType="done" onSubmitEditing={() => { if (subtask.trim()) { update({ subtasks: [...task.subtasks, { id: crypto.randomUUID(), title: subtask.trim(), complete: false }] }); setSubtask(''); } }} /></View>
          </View>
        </Section>
      </Card>
      <Card>
        <Section title="Notes">
          <Field multiline value={notes ?? task.notes ?? ''} onChangeText={setNotes} placeholder="Anything to remember…" onBlur={() => { if (notes !== null && notes !== (task.notes ?? '')) update({ notes: notes || undefined }); setNotes(null); }} />
        </Section>
      </Card>
      <Card>
        <Section title="Time" detail={`${formatPlannedMinutes(minutes) || '0m'} tracked${task.estimatedMinutes ? ` of ${formatPlannedMinutes(task.estimatedMinutes)}` : ''}`}>
          <Button kind={running ? 'secondary' : 'primary'} icon={running ? 'pause' : 'play'} label={running ? 'Pause timer' : 'Start timer'}
            onPress={() => store.dispatch(running ? { type: 'timer/pause', now: ts() } : { type: 'timer/start', id: task.id, now: ts() })} />
        </Section>
      </Card>
      <Button kind="danger" icon="trash" label={occurrenceDate ? 'Skip this occurrence' : 'Delete task'} onPress={() =>
        Alert.alert(occurrenceDate ? 'Skip this occurrence?' : 'Delete this task?', occurrenceDate ? 'The rest of the series stays.' : 'Its completion history is kept.', [
          { text: 'Cancel', style: 'cancel' },
          { text: occurrenceDate ? 'Skip' : 'Delete', style: 'destructive', onPress: () => { store.dispatch({ type: 'task/delete', id: task.id, now: ts() }); router.back(); } },
        ])} />
    </Screen>
  );
}
