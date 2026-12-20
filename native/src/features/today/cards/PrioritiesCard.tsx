import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DailyPriority, PriorityInput } from '@/lib/data/daily';
import { dailyTextDisplay, priorityCompletion } from '@/lib/data/daily-projections';
import { todayInTimeZone } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { SparkPressable, useCelebrateOnCrossing } from '@native/components/NativeCelebrations';
import { pickLine } from '@/lib/celebration-copy';
import { success, tap } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { MuseButton, MuseStar, TOUCH, rem, webRadius } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { useDay } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { CardDescription, CardHeading, DailyCard, chartOf } from '../DailyCard';
import { DailyArt } from '../DailyArt';
import { EditableText, EmojiButton, TextButton } from '../controls';

/** Three stars that light with each completed priority and connect (gold line) when all three are done. */
function PriorityStars({ lit, aligned }: { lit: number; aligned: boolean }) {
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 8, paddingHorizontal: 4 }}>
      {aligned ? <Svg width="100%" height="100%" viewBox="0 0 60 20" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0 }}><Path d="M8 13 L30 6 L52 12" fill="none" stroke="#f5b52e" strokeWidth={1} strokeLinecap="round" opacity={0.85} /></Svg> : null}
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ opacity: i < lit ? 1 : 0.28, transform: [{ scale: i < lit ? 1.08 : 1 }], shadowColor: '#f5b52e', shadowOpacity: aligned ? 0.7 : 0, shadowRadius: 4 }}>
          <MuseStar size={i === 1 ? 15 : 12} />
        </View>
      ))}
    </View>
  );
}

/**
 * components/PrioritiesCard.tsx: Today's priorities. The intention (emoji + line), up to three priorities (standalone
 * or linked to a Planner task, which owns completion), link / reorder / remove actions, the drawn empty state, and
 * the add form. Saves through the Daily store and the Planner store exactly as the web does.
 */
export function PrioritiesCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const profile = useProfile();
  const { day, store, patch, status } = useDay(date);
  const [plannerView, planner] = useModule(stores.planner);
  const [title, setTitle] = useState('');
  const capture = useRef<{ id: string; date: string; text: string } | null>(null);
  const [linking, setLinking] = useState<DailyPriority | null>(null);
  const [intentDraft, setIntentDraft] = useState<string | null>(null);
  useEffect(() => store.subscribe(() => { const p = capture.current; if (p && store.getSnapshot().days[p.date]?.priorities.some((i) => i.id === p.id)) { capture.current = null; if (p.date === date) setTitle((v) => (v === p.text ? '' : v)); } }), [store, date]);
  const today = todayInTimeZone(profile.timeZone);
  const tasks = plannerView.state.tasks;
  const canEdit = plannerView.loaded && !plannerView.error;
  const priorities = day.priorities.map((item) => { const task = tasks.find((t) => t.id === item.task_id); return task ? { ...item, text: task.title } : item; });
  const inputs: PriorityInput[] = priorities.map((i) => ({ id: i.id, text: i.text, complete: i.task_id ? null : i.standalone_complete, taskId: i.task_id }));
  const save = (items: PriorityInput[]) => store.edit(date, { kind: 'priorities', items, plannerRevision: plannerView.revision });
  const historical = date < today;
  const completedOnOrBefore = (taskId: string) => { const t = tasks.find((x) => x.id === taskId); return !!t?.complete && !!t.completedAt && todayInTimeZone(profile.timeZone, new Date(t.completedAt)) <= date; };
  const values = priorities.map((i) => i.task_id && !historical ? tasks.find((t) => t.id === i.task_id)?.complete ?? priorityCompletion(i) : i.task_id && historical && priorityCompletion(i) !== true && completedOnOrBefore(i.task_id) ? true : priorityCompletion(i));
  const completed = values.filter((v) => v === true).length, unknown = values.filter((v) => v === null).length;
  const aligned = day.priorities.length === 3 && completed === 3;
  useCelebrateOnCrossing(aligned, !!status?.loaded && !status.pending && !status.saving && !status.error && plannerView.loaded && !plannerView.pending && !plannerView.error, date, () => ({kind:'constellation',stars:3,key:`priorities:${date}`,message:pickLine('priorities')}));
  const shimmer = useRef(new Animated.Value(0)).current;
  const wasAligned = useRef(aligned);
  useEffect(() => { if (aligned && !wasAligned.current && status?.loaded && !status.pending) { shimmer.setValue(0); Animated.timing(shimmer, { toValue: 1, duration: 1100, useNativeDriver: true }).start(); success(); } wasAligned.current = aligned; }, [aligned, status, shimmer]);
  function complete(p: DailyPriority, value: boolean) {
    if (p.task_id) {
      const task = tasks.find((t) => t.id === p.task_id); if (!task) return;
      const now = new Date().toISOString();
      if (historical && value && !task.complete) { planner.dispatch({ type: 'task/completeOn', id: task.id, date, now }); return; }
      if (task.complete !== value) planner.dispatch({ type: 'task/toggle', id: task.id, now });
    } else save(inputs.map((i) => (i.id === p.id ? { ...i, complete: value } : i)));
  }
  const add = () => { if (!title.trim() || !canEdit || plannerView.pending || capture.current) return; const id = crypto.randomUUID(); capture.current = { id, date, text: title }; planner.dispatch({ type: 'priority/create', id, date, title: title.trim() }); };
  const ink = chartOf(theme, 1);
  return (
    <DailyCard tone={1}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -20, bottom: -20, width: '40%', opacity: shimmer.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.4, 0] }), backgroundColor: '#fff4c2', transform: [{ translateX: shimmer.interpolate({ inputRange: [0, 1], outputRange: [-200, 420] }) }, { rotate: '10deg' }] }} />
      <CardHeading title="Today’s priorities" actions={<>
        <PriorityStars lit={Math.min(3, completed)} aligned={aligned} />
        <Text accessibilityRole="text" accessibilityLabel={`${completed} of ${day.priorities.length} priorities complete${unknown ? `, ${unknown} not known` : ''}`} style={{ fontFamily: fonts.ui, fontSize: rem(0.85), color: c.inkSecondary, fontVariant: ['tabular-nums'] }}>
          <Text style={{ fontFamily: fonts.uiSemibold, color: c.inkSecondary }}>{completed}</Text> / {day.priorities.length}
        </Text>
      </>} />
      {/* .daily-intention at phone width: label + emoji on one row, the intention line full width below */}
      <View style={{ paddingVertical: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.75), color: c.muted }}>Today’s intention</Text>
          <EmojiButton value={day.record?.intention_emoji ?? null} label="Intention emoji" onChange={(v) => patch({ intention_emoji: v })} />
        </View>
        <TextInput accessibilityLabel="Today’s intention" value={dailyTextDisplay(day.record?.intention_text ?? '', intentDraft)} maxLength={1000} onBlur={() => setIntentDraft(null)}
          onChangeText={(v) => { setIntentDraft(v); patch({ intention_text: v || null }); }} placeholder="What matters today?" placeholderTextColor={c.muted}
          style={{ minHeight: TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderRadius: webRadius.control, borderWidth: 1, borderColor: 'transparent', color: c.text, fontFamily: fonts.ui, fontSize: rem(1) }} />
      </View>
      <View style={{ marginVertical: 8 }}>
        {priorities.map((p, index) => {
          const value = values[index]!;
          const unavailable = p.task_unavailable === true || !p.task_id;
          const disabled = !!p.task_id && (!canEdit || !!status?.pending);
          return (
            <View key={p.id} style={index ? { paddingTop: 4, marginTop: 4, borderTopWidth: 1, borderTopColor: c.divider } : undefined}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <SparkPressable sparkWhen={value !== true} accessibilityRole="checkbox" accessibilityState={{ checked: value === null ? 'mixed' : value }} accessibilityLabel={`${historical && p.task_id ? 'Close out priority for that day' : 'Complete priority'}: ${p.text}`}
                  disabled={disabled || (!!p.task_id && historical && priorityCompletion(p) === true) || (p.task_unavailable === true)} onPress={() => { if (value !== true) success(); else tap(); complete(p, value !== true); }}
                  style={{ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: value === true ? c.success : c.secondary, backgroundColor: value === true ? c.success : c.surfaceSubtle }}>
                    {value === true ? <Icon name="check" size={15} color={c.onAccent} strokeWidth={2.2} /> : value === null ? <Text style={{ color: c.muted, fontSize: 12 }}>?</Text> : null}
                  </View>
                </SparkPressable>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {unavailable && !p.task_id ? <EditableText value={p.text} label="Edit priority" maxLength={160} strike={value === true} onSave={() => undefined} disabled /> : unavailable ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.88), color: c.text, paddingHorizontal: 8 }}>{p.text}</Text>
                    : <EditableText value={p.text} label="Edit priority" maxLength={160} strike={value === true} disabled={disabled} onSave={(t) => { if (p.task_id) planner.dispatch({ type: 'priority/title', id: p.id, taskId: p.task_id, priorityRevision: p.revision, title: t }); }} />}
                  {p.task_unavailable ? <Text style={{ paddingHorizontal: 8, fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Kept for history</Text> : null}
                  {historical && p.task_id ? <Text style={{ paddingHorizontal: 8, fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Day-end status{value === null ? ' · not known' : ''}</Text> : null}
                </View>
              {/* .priority-actions on the item's own row (the wide arrangement fits a phone) */}
              <View style={{ flexDirection: 'row' }}>
                <TextButton label={`${p.task_id ? 'Manage linked task' : 'Link Planner task'} for priority: ${p.text}`} disabled={!!status?.pending || !canEdit} onPress={() => setLinking(p)} minWidth={32}><Icon name="link" size={16} color={p.task_id ? c.selectedText : c.muted} /></TextButton>
                <TextButton label={`Move priority ${index + 1} earlier`} disabled={index === 0} minWidth={28} onPress={() => { const n = [...inputs]; [n[index - 1], n[index]] = [n[index]!, n[index - 1]!]; save(n); }}>↑</TextButton>
                <TextButton label={`Move priority ${index + 1} later`} disabled={index === inputs.length - 1} minWidth={28} onPress={() => { const n = [...inputs]; [n[index + 1], n[index]] = [n[index]!, n[index + 1]!]; save(n); }}>↓</TextButton>
                <TextButton label={`Remove priority: ${p.text}`} minWidth={32} onPress={() => save(inputs.filter((i) => i.id !== p.id))}><Icon name="close" size={14} color={c.muted} /></TextButton>
              </View>
              </View>
            </View>
          );
        })}
      </View>
      {!inputs.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><DailyArt kind="priorities" ink={ink} /><View style={{ flex: 1 }}><CardDescription>No priorities for this day.</CardDescription></View></View> : null}
      {inputs.length < 3 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <TextInput accessibilityLabel="New priority" placeholder="Add a priority…" placeholderTextColor={c.muted} maxLength={160} value={title} onChangeText={setTitle} onSubmitEditing={add} returnKeyType="done"
            style={{ flexGrow: 1, flexBasis: '60%', minWidth: 0, minHeight: TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: rem(0.88) }} />
          <MuseButton label="Add priority" onPress={add} disabled={!title.trim() || !canEdit || plannerView.pending} />
        </View>
      ) : null}
      <LinkSheet priority={linking} linkedIds={day.priorities.flatMap((i) => (i.task_id ? [i.task_id] : []))} onClose={() => setLinking(null)}
        onLink={(taskId) => { if (linking) save(inputs.map((i) => (i.id === linking.id ? { ...i, taskId, complete: null } : i))); setLinking(null); }}
        onComplete={(v) => { if (linking) complete(linking, v); }} busy={!!status?.pending} />
    </DailyCard>
  );
}

/** PriorityTaskLink's popover as a native sheet: linked task status, complete/reopen, search and pick a Planner task. */
function LinkSheet({ priority, linkedIds, onClose, onLink, onComplete, busy }: { priority: DailyPriority | null; linkedIds: string[]; onClose: () => void; onLink: (id: string) => void; onComplete: (v: boolean) => void; busy: boolean }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view] = useModule(stores.planner);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(20);
  const task = priority ? view.state.tasks.find((t) => t.id === priority.task_id) : undefined;
  const results = view.state.tasks.filter((t) => t.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const disabled = busy || !view.loaded || view.pending;
  return (
    <Sheet popover visible={!!priority} title="Link a Planner task" onClose={onClose} onDone={onClose} doneLabel="Done">
      <Text variant="meta" tone="muted">Planner keeps the details. This priority stays on its date.</Text>
      {task ? <View style={{ gap: 8 }}><Text variant="meta" tone="muted">Linked: {task.title} · {task.complete ? 'currently complete' : 'currently open'}</Text><MuseButton label={task.complete ? 'Reopen linked task' : 'Complete linked task'} disabled={disabled} onPress={() => onComplete(!task.complete)} /></View> : null}
      <TextInput accessibilityLabel="Search Planner tasks to link" value={query} onChangeText={(v) => { setQuery(v); setLimit(20); }} placeholder="Search your Planner tasks…" placeholderTextColor={c.muted}
        style={{ minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontFamily: fonts.ui, fontSize: rem(1) }} />
      <View style={{ gap: 4 }}>
        {results.slice(0, limit).map((t) => {
          const on = t.id === priority?.task_id;
          return (
            <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: on }} disabled={disabled || (linkedIds.includes(t.id) && !on)} onPress={() => onLink(t.id)}
              style={({ pressed }) => ({ minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent', backgroundColor: pressed ? c.washSecondary : on ? withAlpha(c.selectedBorder, 0.1) : 'transparent', opacity: linkedIds.includes(t.id) && !on ? 0.5 : 1 })}>
              <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.88), color: c.text }}>{t.title}<Text style={{ color: c.muted, fontSize: rem(0.72) }}> · {view.state.workspaces.find((w) => w.id === t.workspaceId)?.name}</Text></Text>
              {on ? <Icon name="check" size={14} color={c.selectedText} /> : null}
            </Pressable>
          );
        })}
      </View>
      {view.loaded && !results.length ? <Text variant="meta" tone="muted">No matching saved tasks. You can keep this priority standalone.</Text> : null}
      {results.length > limit ? <MuseButton label="Show more tasks" onPress={() => setLimit((v) => v + 20)} /> : null}
    </Sheet>
  );
}
