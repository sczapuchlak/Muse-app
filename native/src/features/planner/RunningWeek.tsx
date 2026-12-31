import { CardSky } from '@native/components/CardSky';
import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { PlannedTask } from '@/lib/models';
import type { PlannerState, PlannerAction } from '@/lib/planner';
import { completionDays, runningSections, weekStrip, weekSummary, markSpan } from '@/lib/running-list';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { success, tap } from '@native/components/Controls';
import { rem, webRadius } from '@native/components/MusePrimitives';
import { currentProfile } from '@native/data/stores';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { QuickAdd } from './PlannerDay';

const DAY = 24, LINE_Y = 16;
const letter = (d: string) => new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

/**
 * components/planner/RunningList.tsx at its narrow (≤640px) geometry: the seven-day tracker (24px days, line at 16px)
 * beside each task; ○ planned, × done, today's column washed; Active then Completed this week.
 */
export function RunningWeek({ week, today, tasks, state, dispatch, onOpen, priorityIds }: { week: string[]; today: string; tasks: PlannedTask[]; state: PlannerState; dispatch: (a: PlannerAction) => void; onOpen: (t: PlannedTask) => void; priorityIds: ReadonlySet<string> }) {
  const { theme } = useTheme();
  const c = theme.c;
  const timeZone = currentProfile().timeZone;
  const done = useMemo(() => completionDays(state.tasks, state.completionHistory, timeZone), [state.tasks, state.completionHistory, timeZone]);
  const { active, completed } = runningSections(tasks, done, week[0]!, { scope: 'both', sort: 'manual' });
  const summary = weekSummary(done, week, today);
  const todayIndex = week.indexOf(today);
  const section = (label: string, count: number, kind: 'active' | 'completed') => (
    <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: kind === 'completed' ? 24 : 16, marginBottom: 4, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: c.divider }}>
      <View style={{ width: 4, height: 16, borderRadius: 3, backgroundColor: kind === 'completed' ? c.success : c.selectedText }} />
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.95), color: c.text }}>{label}</Text>
      <View style={{ minWidth: 26, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: c.selectedBorder, overflow: 'hidden', alignItems: 'center' }}>
        {theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.74), color: c.selectedText }}>{count}</Text>
      </View>
    </View>
  );
  return (
    <View style={{ padding: 12, borderRadius: webRadius.card, borderWidth: 1, borderColor: c.border, borderTopColor: c.edge, backgroundColor: c.planningContainer }}><CardSky radius={webRadius.card} />
      <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.3), color: c.text }}>Running List</Text>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted, marginTop: 2, marginBottom: 10 }}>{summary.week} completed this week{todayIndex >= 0 ? ` · ${summary.today} today` : ''}</Text>
      <View style={{ flexDirection: 'row', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: c.divider }} importantForAccessibility="no-hide-descendants">
        {week.map((d) => (
          <View key={d} style={{ width: DAY, alignItems: 'center', gap: 1, paddingTop: 6, borderTopLeftRadius: 10, borderTopRightRadius: 10, backgroundColor: d === today ? withAlpha(c.selectedBorder, 0.14) : 'transparent' }}>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(1.12) * 0.8, color: d === today ? c.selectedText : c.text }}>{letter(d)}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78) * 0.85, color: d === today ? c.selectedText : c.muted }}>{Number(d.slice(8))}</Text>
          </View>
        ))}
        <Text style={{ flex: 1, paddingLeft: 8, paddingTop: 6, fontFamily: fonts.uiSemibold, fontSize: rem(0.72), color: c.muted }}>To do</Text>
      </View>
      {section('Active', active.length, 'active')}
      {active.map((t) => <RunningRow key={t.id} task={t} week={week} done={done} today={today} state={state} dispatch={dispatch} onOpen={onOpen} priority={priorityIds.has(t.id)} />)}
      {!active.length ? (
        <View accessibilityRole="text" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 10 }}>
          <Icon name="sparkle" size={22} color={c.secondary} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.9), color: c.text }}>All clear{completed.length ? ` · ${completed.length} done this week` : ''}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>Nothing open right now. Jot the next thing below; it doesn’t need a date.</Text>
          </View>
        </View>
      ) : null}
      <QuickAdd state={state} dispatch={dispatch} />
      {section('Completed this week', completed.length, 'completed')}
      {completed.map((t) => <RunningRow key={t.id} task={t} week={week} done={done} today={today} state={state} dispatch={dispatch} onOpen={onOpen} priority={priorityIds.has(t.id)} />)}
      {!completed.length ? <Text style={{ paddingVertical: 8, fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>Nothing completed this week yet.</Text> : null}
    </View>
  );
}

function RunningRow({ task, week, done, today, state, dispatch, onOpen, priority }: { task: PlannedTask; week: string[]; done: Map<string, string>; today: string; state: PlannerState; dispatch: (a: PlannerAction) => void; onOpen: (t: PlannedTask) => void; priority: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const cells = weekStrip(task, week, done.get(task.id), today, state.occurrences);
  const span = markSpan(cells);
  const toggle = () => { if (!task.complete) success(); else tap(); dispatch({ type: 'task/toggle', id: task.id, now: new Date().toISOString() }); };
  const lineStart = span ? span.first * DAY + DAY / 2 : 6;
  return (
    <View style={{ flexDirection: 'row', minHeight: 40, alignItems: 'flex-start' }}>
      {/* .muse-running-line: from the first mark (dotted when there is none) to the checkbox */}
      <View pointerEvents="none" style={{ position: 'absolute', top: LINE_Y - 1.5, left: lineStart, right: 0, height: 3, borderRadius: 2, opacity: span ? 1 : 0.75,
        backgroundColor: task.complete ? withAlpha(c.success, 0.7) : span ? withAlpha(c.text, 0.42) : 'transparent', borderTopWidth: span ? 0 : 3, borderStyle: 'dotted', borderColor: withAlpha(c.text, 0.42), maxWidth: 7 * DAY - lineStart + 8 }} />
      {cells.map((cell) => (
        <View key={cell.date} accessibilityLabel={cell.label} style={{ width: DAY, minHeight: 40, alignItems: 'center', paddingTop: LINE_Y - 13, backgroundColor: cell.today ? withAlpha(c.selectedBorder, 0.14) : 'transparent' }}>
          {cell.completed ? (
            <View style={{ width: 18, height: 18, marginTop: 4, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c.success, shadowColor: c.success, shadowOpacity: 0.45, shadowRadius: 5 }}><Icon name="close" size={11} color={c.onAccent} strokeWidth={3} /></View>
          ) : cell.planned ? (
            <View style={{ width: 16, height: 16, marginTop: 5, borderRadius: 8, borderWidth: 2.5, borderColor: c.selectedText, backgroundColor: c.planningContainer }} />
          ) : null}
        </View>
      ))}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 6, paddingLeft: 6, minWidth: 0 }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: task.complete }} accessibilityLabel={`Complete task: ${task.title}`} onPress={toggle} hitSlop={8}
          style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: task.complete ? c.success : c.selectedBorder, backgroundColor: task.complete ? c.success : c.surfaceSubtle }}>
          {task.complete ? <Icon name="check" size={13} color={c.onAccent} strokeWidth={2.4} /> : null}
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => onOpen(task)} style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), lineHeight: rem(0.9) * 1.5, color: task.complete ? c.muted : c.text, textDecorationLine: task.complete ? 'line-through' : 'none' }}>{task.title}</Text>
          {priority ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.66), color: c.warm }}>★ Priority</Text> : null}
        </Pressable>
      </View>
    </View>
  );
}
