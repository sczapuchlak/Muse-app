import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PlannedTask } from '@/lib/models';
import type { PlannerState, PlannerAction } from '@/lib/planner';
import { parseTaskListScope, taskListCount, taskListGroups, taskListScopes, type TaskListScope } from '@/lib/task-list';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { Atmosphere, AuraLine } from '@native/components/Surfaces';
import { ChoiceMenu, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts, layout } from '@native/theme/tokens';
import { PlannerTaskCard } from './PlannerTaskCard';
import { useTaskDensity } from './taskDensity';
import { QuickAdd } from './PlannerDay';

const SCOPE_KEY = 'muse.planner.taskList';

/**
 * The phone's Task List drawer (MuseDrawer "Task List" around components/planner/PlannerRail.tsx): title + count pill,
 * workspace menu, search, the To plan / Overdue / Scheduled / All scopes, grouped tasks and the bottom quick add.
 */
export function TaskListSheet({ visible, onClose, tasks, state, dispatch, onOpen, today, priorityIds, workspaceId, onWorkspace, search, onSearch, groupId, tagIds }: {
  visible: boolean; onClose: () => void; tasks: PlannedTask[]; state: PlannerState; dispatch: (a: PlannerAction) => void; onOpen: (t: PlannedTask) => void;
  today: string; boardDays: string[]; priorityIds: ReadonlySet<string>; workspaceId: string; onWorkspace: (id: string) => void; search: string; onSearch: (s: string) => void; groupId?: string; tagIds: string[];
}) {
  const { theme } = useTheme();
  const density = useTaskDensity();
  const c = theme.c;
  const insets = useSafeAreaInsets();
  const [scope, setScope] = useState<TaskListScope>('plan');
  useEffect(() => { void AsyncStorage.getItem(SCOPE_KEY).then((v) => setScope(parseTaskListScope(v))).catch(() => undefined); }, []);
  const choose = (s: TaskListScope) => { tap(); setScope(s); void AsyncStorage.setItem(SCOPE_KEY, s).catch(() => undefined); };
  const groups = taskListGroups(tasks, scope, today), count = taskListCount(groups);
  const empty = search ? 'Nothing matches your search and filters.' : scope === 'plan' ? 'Nothing waiting to be planned. Add a task when it comes to you.' : 'Nothing here right now.';
  const workspaces = [{ id: '', label: 'All workspaces' }, ...state.workspaces.map((w) => ({ id: w.id, label: w.name }))];
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <Atmosphere />
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.gutter, paddingTop: 14, paddingBottom: 8 }}>
          <View style={{ minWidth: 70 }} />
          <View style={{ flex: 1, alignItems: 'center', gap: 4 }}><Text variant="heading">Task List</Text><AuraLine width={24} height={2} /></View>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} style={{ minWidth: 70, alignItems: 'flex-end' }}><Text variant="heading" tone="link">Done</Text></Pressable>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ flex: 1, marginHorizontal: layout.gutter, marginBottom: insets.bottom + 8, borderRadius: webRadius.card, borderWidth: 1, borderColor: c.border, backgroundColor: c.planningContainer, overflow: 'hidden' }}><CardSky />
            {/* .muse-task-list-head */}
            <View style={{ gap: 8, paddingTop: 16, paddingRight: 16, paddingBottom: 12, paddingLeft: 19, borderBottomWidth: 1, borderBottomColor: c.divider, backgroundColor: withAlpha(c.surfaceControl, 0.55) }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.3), lineHeight: rem(1.3) * 1.1, color: c.text }}>Task List</Text>
                <View accessibilityLabel={`${count} shown`} style={{ minWidth: 30, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: c.selectedBorder, overflow: 'hidden', alignItems: 'center' }}>
                  {theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
                  <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.72), color: c.selectedText, fontVariant: ['tabular-nums'] }}>{count} shown</Text>
                </View>
              </View>
              {state.workspaces.length > 1 ? <ChoiceMenu label="Workspace" value={workspaceId} options={workspaces} onSelect={onWorkspace} /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, backgroundColor: c.surfaceControl }}>
                <Icon name="search" size={15} color={c.muted} />
                <TextInput accessibilityLabel="Search tasks (list and days)" value={search} onChangeText={onSearch} placeholder="Search…" placeholderTextColor={c.muted} returnKeyType="search"
                  style={{ flex: 1, minHeight: 34, paddingHorizontal: 4, color: c.text, fontFamily: fonts.ui, fontSize: rem(0.78) }} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4, padding: 3 }} style={{ margin: -3 }} accessibilityLabel="Show in the Task List">
                {taskListScopes.map((s) => {
                  const on = scope === s.id;
                  return (
                    <Pressable key={s.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityHint={s.hint} onPress={() => choose(s.id)}
                      style={{ minHeight: 28, justifyContent: 'center', paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? undefined : c.surfaceSubtle, overflow: 'hidden' }}>
                      {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
                      <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.72), color: on ? c.selectedText : c.text }}>{s.label}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 12 }} keyboardShouldPersistTaps="handled">
              {groups.map((g) => (
                <View key={g.id} style={{ gap: density === 'spacious' ? 8 : 5 }}>
                  {groups.length > 1 || g.id !== 'unscheduled' ? (
                    <Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.6), letterSpacing: rem(0.6) * 0.1, textTransform: 'uppercase', color: c.muted }}>{g.label}<Text style={{ color: c.muted }}> · {g.tasks.length}</Text></Text>
                  ) : null}
                  {g.tasks.map((t) => <PlannerTaskCard key={t.id} task={t} state={state} dispatch={dispatch} onOpen={onOpen} today={today} priority={priorityIds.has(t.id)} showDueDate />)}
                </View>
              ))}
              {!count ? <IndexCardsEmpty text={empty} /> : null}
            </ScrollView>
            <View style={{ paddingHorizontal: 16, paddingBottom: 12, borderTopWidth: 1, borderTopColor: c.divider }}>
              <QuickAdd state={state} dispatch={dispatch} workspaceId={workspaceId || undefined} groupId={groupId} tagIds={tagIds} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/** The Task List empty state (aside .muse-planner-empty): three tilted index cards with two ruled lines, then the sentence. */
function IndexCardsEmpty({ text }: { text: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const card = (dx: number, dy: number, color: string, z: number) => (
    <View style={{ position: 'absolute', left: dx, top: dy, width: 64, height: 46, borderRadius: 8, backgroundColor: color, zIndex: z }} />
  );
  return (
    <View style={{ alignItems: 'center', paddingTop: 86, paddingBottom: 20 }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 8, width: 64, height: 46, transform: [{ rotate: '-6deg' }] }}>
        {card(20, 12, withAlpha(c.secondary, 0.25), 0)}
        {card(10, 6, withAlpha(c.primary, 0.3), 1)}
        <LinearGradient colors={[c.secondary, c.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0, borderRadius: 8, padding: 2, zIndex: 2 }}>
          <View style={{ flex: 1, borderRadius: 6, backgroundColor: c.surface, alignItems: 'center', paddingTop: 12, gap: 5 }}>
            <View style={{ width: 30, height: 3, borderRadius: 3, backgroundColor: withAlpha(c.text, 0.25) }} />
            <View style={{ width: 30, height: 3, borderRadius: 3, backgroundColor: withAlpha(c.text, 0.18) }} />
          </View>
        </LinearGradient>
      </View>
      <Text style={{ textAlign: 'center', fontFamily: fonts.displayRegular, fontSize: rem(0.98), color: c.muted }}>{text}</Text>
    </View>
  );
}
