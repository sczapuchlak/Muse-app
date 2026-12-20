import React, { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import type { DailyMovement, MovementType } from '@/lib/models';
import { MAX_QUICK_MOVEMENTS, promoteMovement, movementNameError, normalizeMovementName, toggleSelection } from '@/lib/selections';
import { movementRows, movementStatuses, type MovementStatus } from '@/lib/movement-status';
import { useHealthSync, withHealthSteps } from '@native/health/sync';
import { clearStepDay, readGoal, readStepDay, saveGoal, saveStepDay, stepsUnavailable } from '@/lib/steps-store';
import { DEFAULT_STEP_GOAL, formatSteps, goalMet, parseGoal, parseSteps, stepProgress, stepsLeft, type StepDay } from '@/lib/steps';
import { sampleMovementTypes } from '@/lib/sample-taxonomies';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { success, tap } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { ChoiceMenu, MuseButton, TOUCH, mixColor, rem, webRadius } from '@native/components/MusePrimitives';
import { LinearGradient } from 'expo-linear-gradient';
import { stores, useModule } from '@native/data/stores';
import { useProfile } from '@native/data/session';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardHeading, DailyCard } from '../DailyCard';
import { TextButton } from '../controls';

const starters = sampleMovementTypes.filter((t) => t.source === 'starter');

/**
 * components/MovementCard.tsx: Movement. Activity — Planned (count pill, chips with ×, Plan / Edit plan), How it went
 * (n of m done; each movement's status menu and optional minutes) — then Steps. Manage edits saved movement types.
 * Same Wellness store actions as the web, composed against the latest optimistic state.
 */
export function MovementCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view, store] = useModule(stores.wellness);
  const state = view.state;
  const types: MovementType[] = state.types.length ? state.types : starters;
  const quickIds = state.types.length ? state.quickIds : starters.slice(0, MAX_QUICK_MOVEMENTS).map((t) => t.id);
  const day: DailyMovement = state.movement.find((d) => d.date === date) ?? { date, typeIds: [] };
  const [panel, setPanel] = useState<null | 'plan' | 'manage' | 'add' | { rename: string }>(null);
  const update = <K extends 'types' | 'quickIds' | 'recentIds' | 'day'>(key: K, fn: (v: { types: MovementType[]; quickIds: string[]; recentIds: string[]; day: DailyMovement }[K]) => unknown) => {
    const cur = store.getSnapshot().state;
    const value = { types: cur.types.length ? cur.types : starters, quickIds: cur.types.length ? cur.quickIds : quickIds, recentIds: cur.recentIds, day: cur.movement.find((d) => d.date === date) ?? { date, typeIds: [] } };
    store.dispatch({ kind: 'movement', ...value, [key]: fn(value[key]) } as never);
  };
  const available = types.filter((t) => !t.archived);
  const quick = quickIds.map((id) => available.find((t) => t.id === id)).filter((t): t is MovementType => !!t);
  const others = available.filter((t) => !quickIds.includes(t.id));
  const locked = !view.loaded || !!view.error;
  const nameOf = (id: string) => types.find((t) => t.id === id)?.name ?? 'Movement';
  const rows = movementRows(day, state.activities);
  const statusOptions = movementStatuses.filter((o) => state.movementOutcomes || o.id === 'planned' || o.id === 'completed').map((o) => ({ id: o.id, label: o.label }));
  const supportsDetails = state.goals !== undefined;
  const toggleDay = (id: string, fromOverflow = false) => {
    if (!day.typeIds.includes(id)) {
      success();
      if (fromOverflow) { update('quickIds', (ids) => promoteMovement(ids as string[], id, state.recentIds, day.typeIds)); }
      update('recentIds', (ids) => [id, ...(ids as string[]).filter((v) => v !== id)]);
    }
    update('day', (d) => ({ ...(d as DailyMovement), typeIds: toggleSelection((d as DailyMovement).typeIds, id) }));
  };
  const saveName = (name: string, id?: string): string | null => {
    const error = movementNameError(name, types, id); if (error) return error;
    const n = normalizeMovementName(name);
    if (id) update('types', (items) => (items as MovementType[]).map((t) => (t.id === id ? { ...t, name: n } : t)));
    else { const newId = crypto.randomUUID(); update('types', (items) => [...(items as MovementType[]), { id: newId, name: n, source: 'custom', archived: false }]); update('day', (d) => ({ ...(d as DailyMovement), typeIds: [...(d as DailyMovement).typeIds, newId] })); }
    setPanel(null); return null;
  };
  const laneTitle = (t: string) => <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.74), letterSpacing: rem(0.74) * 0.1, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
  const count = (t: string | number) => <View style={{ minHeight: 22, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.secondary, 0.7, c.background), backgroundColor: mixColor(c.secondary, 0.3, c.background) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.72), color: c.text, fontVariant: ['tabular-nums'] }}>{t}</Text></View>;
  const renaming = panel && typeof panel === 'object' ? types.find((t) => t.id === panel.rename) : undefined;
  return (
    <DailyCard tone={3}>
      <CardHeading title="Movement" icon="movement" actions={<TextButton label="Manage" onPress={() => setPanel('manage')}>Manage</TextButton>} />
      <View style={{ gap: 12 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.72), letterSpacing: rem(0.72) * 0.08, textTransform: 'uppercase', color: c.muted }}>Activity</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {laneTitle('Planned')}{count(day.typeIds.length)}
          <Pressable accessibilityRole="button" disabled={locked} onPress={() => { tap(); setPanel('plan'); }} style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, opacity: locked ? 0.5 : 1 }}>
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>{day.typeIds.length ? 'Edit plan' : 'Plan movement'}</Text><Icon name="chevron" size={12} color={c.text} />
          </Pressable>
        </View>
        {day.typeIds.length ? (
          <View accessibilityLabel="Planned movement types" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {day.typeIds.map((id) => (
              <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32, paddingLeft: 12, paddingRight: 4, borderRadius: 999, borderWidth: 1, borderColor: c.selectedBorder, overflow: 'hidden' }}>
                {theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
                <Text numberOfLines={1} style={{ maxWidth: 150, fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.selectedText }}>{nameOf(id)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${nameOf(id)} from today’s plan`} disabled={locked} onPress={() => toggleDay(id)} style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={12} color={c.selectedText} /></Pressable>
              </View>
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: c.divider }}>{laneTitle('How it went')}{count(`${rows.filter((r) => r.status === 'completed').length} of ${rows.length} done`)}</View>
        {rows.length ? (
          <View accessibilityLabel="How it went">
            {rows.map((row) => {
              const record = state.activities.find((a) => a.date === date && a.typeId === row.typeId);
              const muted = ['skipped', 'rest', 'sick'].includes(row.status);
              return (
                <View key={row.typeId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingVertical: 4, borderTopWidth: 1, borderTopColor: c.divider }}>
                  <Text style={{ flex: 1, minWidth: 0, fontFamily: row.status === 'completed' ? fonts.uiSemibold : fonts.ui, fontSize: rem(0.86), color: muted ? c.muted : c.text }}>{nameOf(row.typeId)}{!row.planned ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}> · not planned</Text> : null}</Text>
                  {record && supportsDetails ? <Duration key={`${record.id}/${record.durationMinutes ?? ''}`} name={nameOf(row.typeId)} value={record.durationMinutes ?? null} disabled={locked} onSave={(v) => store.dispatch({ kind: 'activity/duration', id: record.id, durationMinutes: v } as never)} /> : null}
                  <ChoiceMenu label={`Status for ${nameOf(row.typeId)}`} value={row.status} options={statusOptions as { id: MovementStatus; label: string }[]} style={{ minWidth: 130 }}
                    onSelect={(s) => { if (locked) return; store.dispatch({ kind: 'movement/status', date, typeId: row.typeId, status: s, id: crypto.randomUUID() } as never); if (s === 'completed') success(); }} />
                </View>
              );
            })}
          </View>
        ) : <Text style={{ marginTop: 8, fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Nothing yet. Plan something, then mark how it went; only Completed counts.</Text>}
      </View>
      <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: c.border }}><StepsArea key={date} date={date} /></View>
      <Sheet popover visible={panel === 'plan'} title="Plan movement" onClose={() => setPanel(null)} onDone={() => setPanel(null)} doneLabel="Done">
        {[...quick, ...others].map((t) => { const on = day.typeIds.includes(t.id); return (
          <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => toggleDay(t.id, !quickIds.includes(t.id))} style={{ minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent' }}>
            <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.92), color: c.text }}>{t.name}</Text>{on ? <Icon name="check" size={15} color={c.selectedText} /> : null}
          </Pressable>); })}
        {!available.length ? <Text variant="meta" tone="muted">Add a movement type to start.</Text> : null}
        <MuseButton label="+ Add new movement" onPress={() => setPanel('add')} />
      </Sheet>
      <Sheet visible={panel === 'manage'} title="Saved movement types" onClose={() => setPanel(null)} onDone={() => setPanel(null)} doneLabel="Done">
        {available.map((t) => { const pinned = quickIds.includes(t.id); return (
          <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: TOUCH, borderBottomWidth: 1, borderBottomColor: c.divider }}>
            <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.92), color: c.text }}>{t.name}</Text>
            <TextButton label={`${pinned ? 'Remove' : 'Add'} ${t.name} ${pinned ? 'from' : 'to'} quick picks`} onPress={() => update('quickIds', (ids) => toggleSelection(ids as string[], t.id, MAX_QUICK_MOVEMENTS))} minWidth={44}><Icon name="favorite" size={15} color={pinned ? c.selectedText : c.muted} fill={pinned ? c.selectedText : 'none'} /></TextButton>
            <TextButton label={`Rename ${t.name}`} onPress={() => setPanel({ rename: t.id })} minWidth={44}><Icon name="edit" size={15} color={c.muted} /></TextButton>
            {t.source === 'custom' ? <TextButton label={`Delete ${t.name}`} minWidth={44} onPress={() => { update('types', (items) => (items as MovementType[]).map((x) => (x.id === t.id ? { ...x, archived: true } : x))); update('quickIds', (ids) => (ids as string[]).filter((v) => v !== t.id)); update('day', (d) => ({ ...(d as DailyMovement), typeIds: (d as DailyMovement).typeIds.filter((v) => v !== t.id) })); }}><Icon name="trash" size={15} color={c.muted} /></TextButton> : null}
          </View>); })}
        <MuseButton label="+ Add new movement" onPress={() => setPanel('add')} />
      </Sheet>
      <NameSheet visible={panel === 'add' || !!renaming} initial={renaming?.name ?? ''} title={renaming ? 'Rename movement' : 'New movement'} onClose={() => setPanel(null)} onSave={(n) => saveName(n, renaming?.id)} />
    </DailyCard>
  );
}

function NameSheet({ visible, initial, title, onSave, onClose }: { visible: boolean; initial: string; title: string; onSave: (n: string) => string | null; onClose: () => void }) {
  const theme = cardColors(useTheme().theme);
  const [name, setName] = useState(initial), [error, setError] = useState('');
  useEffect(() => { if (visible) { setName(initial); setError(''); } }, [visible, initial]);
  const save = () => { const e = onSave(name); if (e) setError(e); };
  return (
    <Sheet visible={visible} title={title} onClose={onClose} onDone={save} doneLabel={initial ? 'Save' : 'Add'}>
      <TextInput autoFocus value={name} onChangeText={setName} maxLength={40} onSubmitEditing={save} style={{ minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: theme.c.divider, backgroundColor: theme.c.surfaceSubtle, color: theme.c.text, fontFamily: fonts.ui, fontSize: rem(1) }} />
      {error ? <Text accessibilityRole="alert" variant="meta" tone="urgency">{error}</Text> : null}
    </Sheet>
  );
}

/** Optional minutes for one completed activity. Blank means unknown, never zero. */
function Duration({ name, value, disabled, onSave }: { name: string; value: number | null; disabled: boolean; onSave: (v: number | null) => void }) {
  const theme = cardColors(useTheme().theme);
  const [draft, setDraft] = useState(value === null ? '' : String(value));
  const parsed = draft.trim() === '' ? null : Number(draft), valid = parsed === null || (Number.isInteger(parsed) && parsed >= 1 && parsed <= 1440);
  const commit = () => { if (valid && parsed !== value) onSave(parsed); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <TextInput accessibilityLabel={`Minutes for ${name}`} keyboardType="number-pad" placeholder="min" placeholderTextColor={theme.c.muted} value={draft} editable={!disabled} onChangeText={setDraft} onBlur={commit} onSubmitEditing={commit}
        style={{ width: 52, minHeight: 34, paddingHorizontal: 8, borderRadius: webRadius.control, borderWidth: 1, borderColor: valid ? theme.c.divider : theme.c.urgency, color: theme.c.text, fontFamily: fonts.ui, fontSize: rem(0.8), textAlign: 'right' }} />
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: theme.c.muted }}>min</Text>
    </View>
  );
}

/** components/steps/StepsArea.tsx: type the day's steps, see them against the daily goal (editorial count, 10px bar). */
function StepsArea({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const profile = useProfile();
  const client = () => supabase() as never;
  const [day, setDay] = useState<StepDay | null>(null), [goal, setGoal] = useState(DEFAULT_STEP_GOAL), [phase, setPhase] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const health = useHealthSync();
  const [draft, setDraft] = useState(''), [goalDraft, setGoalDraft] = useState<string | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    if (PREVIEW) { setPhase('ready'); return; }
    Promise.all([readStepDay(client(), date), readGoal(client())]).then(([saved, g]) => { if (!live) return; setDay(saved); setGoal(g); setDraft(saved ? String(saved.steps) : ''); setPhase('ready'); })
      .catch((e) => { if (live) { if (stepsUnavailable(e)) setPhase('unavailable'); else { setPhase('ready'); setError('Steps couldn’t load. Try again in a moment.'); } } });
    return () => { live = false; };
  }, [date]); // eslint-disable-line react-hooks/exhaustive-deps
  const parsed = draft.trim() === '' ? null : parseSteps(draft);
  const problem = parsed && !parsed.ok ? parsed.reason : '';
  const dirty = parsed?.ok ? parsed.value !== day?.steps : false;
  const save = async () => { if (!parsed?.ok || busy) return; setBusy(true); setError(''); try { const saved = PREVIEW ? { date, steps: parsed.value, goal } as StepDay : await saveStepDay(client(), { date, steps: parsed.value, goal, timeZone: profile.timeZone }, day); setDay(saved); setDraft(String(saved.steps)); success(); } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t save. Your number is still here.'); } setBusy(false); };
  const clear = async () => { if (!day || busy) return; setBusy(true); setError(''); try { if (!PREVIEW) await clearStepDay(client(), date); setDay(null); setDraft(''); } catch (e) { setError(e instanceof Error ? e.message : 'That couldn’t be cleared.'); } setBusy(false); };
  const goalParsed = goalDraft === null ? null : parseGoal(goalDraft);
  const commitGoal = async () => { if (!goalParsed?.ok) return; setBusy(true); setError(''); try { if (!PREVIEW) await saveGoal(client(), goalParsed.value); setGoal(goalParsed.value); setGoalDraft(null); } catch (e) { setError(e instanceof Error ? e.message : 'The goal didn’t save.'); } setBusy(false); };
  if (phase === 'unavailable') return <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Steps aren’t available on this server yet.</Text>;
  // Apple Health's count wins when it's higher than the typed one; typing stays available.
  const counted = withHealthSteps(health, date, day, goal);
  const shown = counted ?? (parsed?.ok ? { date, steps: parsed.value, goal } : null);
  const pct = shown ? stepProgress(shown.steps, counted?.goal ?? goal) : 0, met = !!counted && goalMet(counted), target = counted?.goal ?? goal;
  const input = { minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontFamily: fonts.ui, fontSize: rem(1) } as const;
  return (
    <View accessibilityLabel="Steps" style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.72), letterSpacing: rem(0.72) * 0.08, textTransform: 'uppercase', color: c.muted }}>Steps</Text>
        {goalDraft === null ? (
          <Pressable accessibilityRole="button" disabled={phase !== 'ready'} onPress={() => setGoalDraft(String(goal))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 }}>
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.muted }}>{day && day.goal !== goal ? `Goal ${formatSteps(goal)} for new days` : `Goal ${formatSteps(goal)}`}</Text><Icon name="edit" size={12} color={c.muted} />
          </Pressable>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TextInput autoFocus accessibilityLabel="Daily step goal" keyboardType="number-pad" value={goalDraft} onChangeText={setGoalDraft} style={[input, { width: 96 }]} />
            <MuseButton label="Set goal" disabled={!goalParsed?.ok || busy} onPress={() => void commitGoal()} />
            <TextButton label="Cancel" onPress={() => setGoalDraft(null)}>Cancel</TextButton>
          </View>
        )}
      </View>
      {goalParsed && !goalParsed.ok ? <Text accessibilityRole="alert" style={{ color: c.urgency, fontSize: rem(0.75) }}>{goalParsed.reason}</Text> : null}
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10, rowGap: 4 }}>
        <Text style={{ fontFamily: fonts.editorial, fontSize: rem(2), lineHeight: rem(2), color: c.text, fontVariant: ['tabular-nums'] }}>{counted ? formatSteps(counted.steps) : '—'}</Text>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), color: c.muted }}>{counted ? `of ${formatSteps(target)}` : `Goal ${formatSteps(goal)}`}</Text>
        {counted ? <Text style={{ marginLeft: 'auto', fontFamily: fonts.uiSemibold, fontSize: rem(0.78), color: met ? c.success : c.muted }}>{met ? 'Goal reached' : `${formatSteps(stepsLeft(counted.steps, target))} to go`}</Text> : null}
      </View>
      {counted?.fromHealth ? <Text style={{ marginTop: -4, fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>From Apple Health</Text> : null}
      <View accessibilityRole="progressbar" accessibilityLabel="Steps toward today’s goal" accessibilityValue={{ min: 0, max: target, now: Math.min(counted?.steps ?? 0, target) }} style={{ height: 10, borderRadius: 999, backgroundColor: mixColor(c.text, 0.1), overflow: 'hidden' }}>
        <LinearGradient colors={[c.secondary, c.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.round(pct * 100)}%`, height: '100%', borderRadius: 999 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput accessibilityLabel="Steps for this day" keyboardType="number-pad" placeholder="Enter your steps" placeholderTextColor={c.muted} value={draft} editable={phase === 'ready'} onChangeText={setDraft} onSubmitEditing={() => void save()} style={[input, { flex: 1 }]} />
        <MuseButton label={day ? 'Update' : 'Save'} disabled={!dirty || busy} onPress={() => void save()} />
        {day ? <TextButton label="Clear" disabled={busy} onPress={() => void clear()}>Clear</TextButton> : null}
      </View>
      {problem || error ? <Text accessibilityRole="alert" style={{ color: c.urgency, fontSize: rem(0.75) }}>{problem || error}</Text> : null}
    </View>
  );
}
