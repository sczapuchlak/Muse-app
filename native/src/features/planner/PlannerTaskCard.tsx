import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { PlannedTask } from '@/lib/models';
import type { PlannerState, PlannerAction } from '@/lib/planner';
import { runningMinutes } from '@/lib/planner';
import { taskState, taskStateLabels } from '@/lib/agenda';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { success, tap } from '@native/components/Controls';
import { MuseButton, TOUCH, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { useTaskDensity } from './taskDensity';

type Dispatch = (action: PlannerAction) => void;

/**
 * components/planner/PlannerTaskCard.tsx in the web's default Compact density (Planner.css [data-task-density=compact]):
 * a 16px rounded-square check, the title, the inline timer; ★ Priority / › Overdue flags; then workspace icon + tags.
 * Spacious (Board Settings) is the base .muse-planner-task: a 28px check column with an 18px check, a 44px title row
 * at .8rem/1.35, flags indented 30px, the secondary row from the card edge and roomier chips.
 */
export function PlannerTaskCard({ task, state, dispatch, onOpen, today, priority = false, showDueDate = false }: { task: PlannedTask; state: PlannerState; dispatch: Dispatch; onOpen: (task: PlannedTask) => void; today?: string; priority?: boolean; showDueDate?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [timerOpen, setTimerOpen] = useState(false);
  const sp = useTaskDensity() === 'spacious', indent = sp ? 30 : 23;
  const workspace = state.workspaces.find((w) => w.id === task.workspaceId);
  const legacyTag = state.groups.find((g) => g.id === task.groupId);
  const tags = task.tagIds.flatMap((id) => state.tags.find((t) => t.id === id) ?? []);
  const overdue = !!today && taskState(task, today) === 'overdue';
  const toggle = () => { if (!task.complete) success(); else tap(); dispatch({ type: 'task/toggle', id: task.id, now: new Date().toISOString() }); };
  const chip = (key: string, name: string, accent: string | undefined, empty = false) => {
    const ink = empty ? c.muted : accentColor(theme, accent ?? 'primary');
    return (
      <Pressable key={key} accessibilityRole="button" accessibilityLabel={empty ? `Add tags to ${task.title}` : `Edit tags for ${task.title}: ${name}`} onPress={() => onOpen(task)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: sp ? 8 : 7, paddingVertical: sp ? 2 : 1, borderRadius: webRadius.pill, borderWidth: 1, opacity: empty ? 0.8 : 1,
          borderColor: empty ? withAlpha(c.muted, 0.3) : withAlpha(ink, 0.4), backgroundColor: empty ? 'transparent' : withAlpha(ink, 0.12) }}>
        <Icon name="tag" size={11} color={empty ? c.muted : ink} />
        <Text numberOfLines={1} style={{ fontFamily: fonts.uiMedium, fontSize: rem(sp ? 0.68 : 0.66), color: empty ? c.muted : c.text }}>{name}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ padding: 6, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.planningTaskBorder, backgroundColor: c.planningTask, gap: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp ? 2 : 7 }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: task.complete }} accessibilityLabel={`Complete task: ${task.title}`} onPress={toggle} hitSlop={12}
          style={{ width: sp ? 28 : 16, height: sp ? TOUCH : 26, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: sp ? 18 : 16, height: sp ? 18 : 16, borderRadius: 5, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: task.complete ? c.success : c.selectedBorder, backgroundColor: task.complete ? c.success : c.surfaceSubtle }}>
            {task.complete ? <Icon name="check" size={11} color={c.onAccent} strokeWidth={2.4} /> : null}
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => onOpen(task)} style={{ flex: 1, minWidth: 0, minHeight: sp ? TOUCH : 26, justifyContent: 'center', paddingVertical: sp ? 4 : 1, paddingHorizontal: sp ? 4 : 0 }}>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(sp ? 0.8 : 0.84), lineHeight: rem(sp ? 0.8 : 0.84) * (sp ? 1.35 : 1.3), color: task.complete ? c.muted : c.text, textDecorationLine: task.complete ? 'line-through' : 'none' }}>
            {task.title}{task.seriesId ? <Text accessibilityLabel=", repeats" style={{ color: c.muted }}>{' ↻'}</Text> : null}
          </Text>
        </Pressable>
        <TaskTimerButton task={task} state={state} open={timerOpen} onToggle={() => setTimerOpen((v) => !v)} />
      </View>
      {timerOpen ? <TaskTimerPanel task={task} state={state} dispatch={dispatch} onClose={() => setTimerOpen(false)} /> : null}
      {priority || overdue ? (
        <View style={{ flexDirection: 'row', gap: 8, paddingLeft: indent }}>
          {priority ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.68), lineHeight: rem(0.68) * 1.3, color: c.warm ?? c.selectedText }}>★ Priority</Text> : null}
          {overdue ? <Text accessibilityHint={taskStateLabels.overdue} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.68), lineHeight: rem(0.68) * 1.3, color: c.urgency }}>› Overdue</Text> : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: sp ? 4 : 3, paddingLeft: sp ? 0 : 23, overflow: 'hidden' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Workspace for ${task.title}: ${workspace?.name ?? 'none'}`} onPress={() => onOpen(task)} hitSlop={8}
          style={{ width: 34, paddingVertical: 5, alignItems: 'center', borderRadius: webRadius.control }}>
          <Icon name={workspace?.icon ?? 'home'} size={13} color={accentColor(theme, workspace?.accent)} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: sp ? 4 : 3, flexShrink: 1, overflow: 'hidden' }}>
          {legacyTag ? chip(legacyTag.id, legacyTag.name, legacyTag.accent ?? 'primary') : null}
          {tags.map((t) => chip(t.id, t.name, t.accent))}
          {!legacyTag && !tags.length ? chip('empty', 'Add tag', undefined, true) : null}
        </View>
      </View>
      {showDueDate && task.dueDate && !task.complete ? <Text style={{ paddingLeft: indent, fontFamily: fonts.uiMedium, fontSize: rem(0.68), color: c.muted }}>Due {task.dueDate}</Text> : null}
    </View>
  );
}

function useElapsed(task: PlannedTask, state: PlannerState) {
  const running = state.activeTimer?.taskId === task.id;
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => { if (!running) return; const t = setInterval(() => setNow(new Date().toISOString()), 1000); return () => clearInterval(t); }, [running]);
  const seconds = Math.floor((task.actualMinutes + runningMinutes(state, task.id, now)) * 60);
  return { running, seconds, time: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` };
}

/** .muse-task-inline-timer: timer glyph + m:ss in muted .64rem; aqua wash while running. */
function TaskTimerButton({ task, state, open, onToggle }: { task: PlannedTask; state: PlannerState; open: boolean; onToggle: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const { running, time } = useElapsed(task, state);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Timer for ${task.title}, ${time} elapsed${running ? ', running' : ''}`} accessibilityState={{ expanded: open }} onPress={() => { tap(); onToggle(); }} hitSlop={8}
      style={{ minWidth: 48, minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4, borderRadius: webRadius.control, backgroundColor: running ? c.washPrimary : 'transparent' }}>
      <Icon name="timer" size={14} color={running ? c.inkPrimary : c.muted} />
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.64), color: running ? c.inkPrimary : c.muted, fontVariant: ['tabular-nums'] }}>{time}</Text>
    </Pressable>
  );
}

function TaskTimerPanel({ task, state, dispatch, onClose }: { task: PlannedTask; state: PlannerState; dispatch: Dispatch; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const { running, seconds, time } = useElapsed(task, state);
  const cell = (label: string, value: string) => (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.64), color: c.muted }}>{label}</Text>
      <Text style={{ marginTop: 4, fontFamily: fonts.ui, fontSize: rem(0.85), color: c.text, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
  const link = (label: string, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.link }}>{label}</Text></Pressable>;
  return (
    <View accessibilityLabel={`Timing for ${task.title}`} style={{ padding: 12, marginVertical: 8, borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, backgroundColor: c.surfaceControl }}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>{cell('Tracked time', time)}{cell('Estimated duration', task.estimatedMinutes === undefined ? 'Not set' : `${task.estimatedMinutes}m`)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
        <MuseButton label={running ? 'Pause' : seconds ? 'Resume' : 'Start'} disabled={task.complete} onPress={() => dispatch(running ? { type: 'timer/pause', now: new Date().toISOString() } : { type: 'timer/start', id: task.id, now: new Date().toISOString() })} />
        {running ? link('Stop', () => dispatch({ type: 'timer/pause', now: new Date().toISOString() })) : null}
        {link('Close timer', onClose)}
      </View>
    </View>
  );
}
