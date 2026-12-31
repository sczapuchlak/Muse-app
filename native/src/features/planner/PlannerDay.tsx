import { CardSky } from '@native/components/CardSky';
import React, { useState } from 'react';
import { Platform, Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';
import type { PlannedTask, DayEvent } from '@/lib/models';
import type { PlannerState, PlannerAction } from '@/lib/planner';
import { createTask, formatPlannedMinutes } from '@/lib/planner';
import { dateLabel } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { ClipStar, EdgeTop, GradientText, MuseStar, TOUCH, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { PlannerTaskCard } from './PlannerTaskCard';
import { useTaskDensity } from './taskDensity';

const weekdayShort = (d: string) => new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

/** Mix two #rrggbb colors like color-mix(in srgb, a p, b) — enough for the theme's hex accents. */
function mixHex(a: string, b: string, p: number) {
  const h = (x: string) => { const m = x.match(/^#([\da-f]{6})$/i); return m ? [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16)) : null; };
  const A = h(a), B = h(b);
  if (!A || !B) return a;
  return `#${A.map((v, i) => Math.round(v * p + B[i]! * (1 - p)).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * One Scheduled Board day (components/planner/Planner.tsx, the focused day shown on a phone): the planner card surface,
 * its gradient top edge when selected or today, the editorial date heading with its star, the count line, the row of
 * day stars, Schedule, Tasks, the crescent empty state and the quick add anchored to the bottom.
 * The card grows to the bottom navigation and keeps growing with its tasks (native/src/web/mobile-layout.ts).
 */
export function PlannerDay({ day, today, selected, tasks, canonical, events, state, dispatch, onOpen, priorityIds, workspaceId, groupId, tagIds, bottomInset }: {
  day: string; today: string; selected: boolean; tasks: PlannedTask[]; canonical: PlannedTask[]; events: DayEvent[]; state: PlannerState; dispatch: (a: PlannerAction) => void;
  onOpen: (t: PlannedTask) => void; priorityIds: ReadonlySet<string>; workspaceId?: string; groupId?: string; tagIds: string[]; bottomInset: number;
}) {
  const { theme } = useTheme();
  const c = theme.c;
  const { height: screen } = useWindowDimensions();
  const density = useTaskDensity();
  const [width, setWidth] = useState(0);
  const [top, setTop] = useState(0);
  const minHeight = top > 0 ? Math.max(360, Math.round(screen - top - bottomInset)) : 360;
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  const isToday = day === today;
  const estimated = tasks.reduce((t, task) => t + (task.estimatedMinutes ?? 0), 0);
  const done = canonical.filter((t) => t.complete).length;
  const label = dateLabel(day);
  return (
    <View ref={ref} accessibilityLabel={`${label}${selected ? ', focused day' : ''}${isToday ? ', today' : ''}`}
      onLayout={(e) => { setWidth(e.nativeEvent.layout.width); ref.current?.measureInWindow((_x, y) => { if (y > 0) setTop(y); }); }}
      style={{ minHeight, padding: 12, borderRadius: webRadius.card, borderWidth: 1, borderColor: c.border, borderTopColor: selected ? c.selectedBorder : c.edge, backgroundColor: c.planningContainer,
        shadowColor: theme.dark ? '#000' : '#4d4482', shadowOpacity: theme.dark ? 0.22 : 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }}><CardSky radius={webRadius.card} />
      {selected || isToday ? <EdgeTop width={width} /> : null}
      {/* .muse-planner-day-heading */}
      <View style={{ paddingTop: 4, paddingHorizontal: 4, paddingBottom: 8, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: c.divider }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.72), letterSpacing: rem(0.72) * 0.14, textTransform: 'uppercase', color: c.text }}>{weekdayShort(day)}</Text>
            <GradientText fontFamily={fonts.editorial} fontSize={rem(2.1)} letterSpacing={rem(2.1) * -0.03} height={rem(2.1) * 1.05}
              colors={isToday ? [c.secondary, c.primary] : [c.text, mixHex(c.primary, c.text, 0.7)]}>{String(Number(day.slice(8)))}</GradientText>
          </View>
          {selected || isToday ? <MuseStar size={30} color={isToday ? 'aqua' : 'purple'} /> : null}
        </View>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>
          {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}{estimated > 0 ? ` · ${formatPlannedMinutes(estimated)} planned` : ''}{isToday ? ' · Today' : selected ? ' · Focused' : ''}
        </Text>
        {canonical.length > 0 ? (
          <View accessibilityLabel={`${done} of ${canonical.length} done`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 8 }}>
            {canonical.slice(0, 14).map((t) => (
              <View key={t.id} style={{ transform: [{ scale: t.complete ? 1.18 : 1 }] }}>
                {t.complete ? <ClipStar size={13} gradient={[c.secondary, c.primary]} /> : <ClipStar size={13} fill={withAlpha(c.muted, 0.34)} />}
              </View>
            ))}
            {canonical.length > 14 ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.7), color: c.muted }}>+{canonical.length - 14}</Text> : null}
          </View>
        ) : null}
      </View>
      {/* .muse-day-content */}
      <View style={{ flexGrow: 1, paddingHorizontal: 2 }}>
        {events.length > 0 ? (
          <View accessibilityLabel={`Schedule for ${label}`} style={{ marginBottom: 16 }}>
            <SmallHead>Schedule</SmallHead>
            {events.map((e) => (
              <View key={e.id} style={{ flexDirection: 'row', gap: 8, marginVertical: 8, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: c.secondary }}>
                <Text style={{ width: 50, fontFamily: fonts.ui, fontSize: rem(0.7), color: c.muted }}>{e.time}</Text>
                <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.7), color: c.text }}>{e.title}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <SmallHead>Tasks</SmallHead>
        <View style={{ gap: density === 'spacious' ? 8 : 5, marginVertical: 8 }}>
          {tasks.map((t) => <PlannerTaskCard key={t.id} task={t} state={state} dispatch={dispatch} onOpen={onOpen} today={today} priority={priorityIds.has(t.id)} />)}
        </View>
        {!tasks.length ? <EmptyCrescent text="A little breathing room." /> : null}
      </View>
      <QuickAdd date={day} state={state} dispatch={dispatch} workspaceId={workspaceId} groupId={groupId} tagIds={tagIds} />
    </View>
  );
}

/** .muse-planner-events h3 / .muse-planner-task-label */
export function SmallHead({ children }: { children: string }) {
  const { theme } = useTheme();
  return <Text accessibilityRole="header" style={{ marginBottom: 8, fontFamily: fonts.uiSemibold, fontSize: rem(0.6), letterSpacing: rem(0.6) * 0.1, textTransform: 'uppercase', color: theme.c.muted }}>{children}</Text>;
}

/**
 * .muse-planner-empty: the sentence in italic editorial type under a drawn crescent (a 50px disc whose lit edge is an
 * inset 13px/-6px shadow in secondary·primary, rotated -18deg, with a soft primary glow) and one twinkle star.
 */
export function EmptyCrescent({ text }: { text: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const moon = mixHex(c.secondary, c.primary, 0.65);
  const id = React.useId().replace(/:/g, '');
  return (
    <View style={{ alignItems: 'center', paddingTop: 76, paddingHorizontal: 8, paddingBottom: 20 }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 8, width: 50, height: 50, transform: [{ rotate: '-18deg' }], ...(Platform.OS === 'web' ? { filter: `drop-shadow(0 6px 7px ${withAlpha(c.primary, 0.45)})` } as object : { shadowColor: c.primary, shadowOpacity: 0.45, shadowRadius: 7, shadowOffset: { width: 0, height: 6 } }) }}>
        <Svg width={50} height={50}>
          <Defs><Mask id={id}><Rect width={50} height={50} fill="#fff" /><Circle cx={25 + 13} cy={25 - 6} r={25} fill="#000" /></Mask></Defs>
          <Circle cx={25} cy={25} r={25} fill={moon} mask={`url(#${id})`} />
        </Svg>
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', top: 6, left: '50%', marginLeft: 26 }}><ClipStar size={14} fill={c.secondary} /></View>
      <Text style={{ textAlign: 'center', fontFamily: fonts.displayRegular, fontSize: rem(0.98), color: c.muted }}>{text}</Text>
    </View>
  );
}

/** components/planner/TaskQuickAdd.tsx: the transparent input and the 36px + button, anchored at the card's bottom. */
export function QuickAdd({ date, state, dispatch, workspaceId, groupId, tagIds = [], canEdit = true }: { date?: string; state: PlannerState; dispatch: (a: PlannerAction) => void; workspaceId?: string; groupId?: string; tagIds?: string[]; canEdit?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [title, setTitle] = useState('');
  const ready = canEdit && state.workspaces.length > 0;
  const submit = () => {
    if (!title.trim() || !ready) return;
    tap();
    const ws = workspaceId ?? state.groups.find((g) => g.id === groupId)?.workspaceId ?? state.workspaces[0]?.id ?? '';
    dispatch({ type: 'task/add', task: { ...createTask(title, ws, crypto.randomUUID(), new Date().toISOString(), date), groupId, tagIds } });
    setTitle('');
  };
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginTop: 'auto', paddingTop: 12 }}>
      <TextInput accessibilityLabel={date ? `New task for ${date}` : 'New Inbox task'} maxLength={160} editable={ready} value={title} onChangeText={setTitle} onSubmitEditing={submit} returnKeyType="done" submitBehavior="submit"
        placeholder={state.workspaces.length ? 'Add a task…' : 'Create a workspace first'} placeholderTextColor={c.muted}
        style={{ flex: 1, minWidth: 0, minHeight: TOUCH, padding: 8, borderWidth: 1, borderColor: c.divider, borderRadius: webRadius.control, backgroundColor: 'transparent', color: c.text, fontFamily: fonts.ui, fontSize: rem(0.8) }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Add task" disabled={!title.trim() || !ready} onPress={submit}
        style={({ pressed }) => ({ width: 36, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, backgroundColor: pressed ? c.washSecondary : c.surfaceControl, opacity: !title.trim() || !ready ? 0.6 : 1 })}>
        <Icon name="plus" size={16} color={c.selectedText} />
      </Pressable>
    </View>
  );
}
