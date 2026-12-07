import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { PrivatePhoto } from '@native/features/mindspace/media';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import { current, overdue, elapsed, isDue, isPaused, isRunning, hasStarted, targetOf, results, isComplete, activeSeconds, restSeconds, pausedSeconds, longStretch, track, type Run } from '@/lib/routines/engine';
import { clockText, span, stepTypeLabel } from '@/lib/routines/model';
import { planMarks } from '@/lib/routines/stats';
import { Atmosphere, Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Field, IconButton } from '@native/components/Controls';
import { Icon } from '@native/components/Icon';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { stores, useModule } from '@native/data/stores';
import { dispatchRun, discardRun, finishRun, openRun, runIsEmpty, sessionOf, useRoutines, now as clock } from './store';

/** Ticks while something is timing; quiet otherwise. */
export function useNow(live: boolean) {
  const [t, setT] = useState(clock());
  useEffect(() => { setT(clock()); if (!live) return; const id = setInterval(() => setT(clock()), 250); return () => clearInterval(id); }, [live]);
  return t;
}

/** The small bar above the tabs while a session runs elsewhere in the app (the web's RoutineDock). */
export function RoutineDock() {
  const s = useRoutines();
  const { theme } = useTheme();
  const run = s.run, live = !!run && isRunning(run), t = useNow(live);
  if (!run) return s.notice ? <Pressable onPress={() => undefined} style={{ padding: 8, backgroundColor: theme.c.surfaceRaised }}><Text variant="meta" center>{s.notice}</Text></Pressable> : null;
  const step = current(run), target = step ? targetOf(run, step) : null, spent = step ? elapsed(run, step, t) : 0, due = isDue(run, t), ended = run.endedAt !== null;
  const text = ended ? 'Ready to save' : due ? 'Time’s up' : step && (step.type === 'check' || step.type === 'note') ? `${run.index + 1} of ${run.steps.length}` : clockText(target === null ? spent : Math.ceil(target - spent - 0.05));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Return to ${run.name}`} onPress={() => openRun()}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: theme.c.surfaceRaised, borderTopWidth: 1, borderColor: theme.c.border }}>
      <Icon name="timer" size={18} color={due || ended ? theme.c.pop : theme.c.navIcon} />
      <View style={{ flex: 1 }}>
        <Text variant="label" color={theme.c.cardInk} numberOfLines={1}>{run.emoji ? `${run.emoji} ` : ''}{run.name}{step && run.steps.length > 1 && !ended ? ` · ${step.name}` : ''}</Text>
        {s.unsynced && !s.saving ? <Text variant="meta" color={theme.c.cardMuted}>Not synced yet</Text> : null}
      </View>
      <Text variant="heading" color={theme.c.cardInk} style={{ fontVariant: ['tabular-nums'] }}>{text}</Text>
      {!ended && step && step.type !== 'check' && step.type !== 'note' && !due ? <IconButton icon={live ? 'pause' : 'play'} label={live ? 'Pause' : 'Resume'} color={theme.c.cardInk} onPress={() => dispatchRun({ type: live ? 'pause' : isPaused(run) ? 'resume' : 'start' })} /> : null}
    </Pressable>
  );
}

/** Full-screen guided runner (the web's RoutineRunner): one step at a time, then a summary to save. */
export function RunnerModal() {
  const s = useRoutines();
  const run = s.run;
  return (
    <Modal visible={!!run && s.open} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => openRun(false)}>
      {run ? (run.endedAt !== null ? <Summary run={run} /> : <Live run={run} />) : null}
    </Modal>
  );
}

function Ring({ fill, due, size = 230 }: { fill: number; due: boolean; size?: number }) {
  const { theme } = useTheme();
  const r = size / 2 - 10, c = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={withAlpha(theme.c.muted, 0.18)} strokeWidth={8} fill="none" />
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={due ? theme.c.pop : theme.c.primary} strokeWidth={8} fill="none" strokeLinecap="round"
        strokeDasharray={`${Math.max(0.001, Math.min(1, fill)) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </Svg>
  );
}

function Live({ run }: { run: Run }) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const step = current(run)!;
  const live = isRunning(run), t = useNow(live), target = targetOf(run, step), spent = elapsed(run, step, t), due = isDue(run, t);
  const timed = step.type === 'countdown' || step.type === 'stopwatch' || step.type === 'rest';
  const started = hasStarted(run), paused = isPaused(run);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(()=>{if(!live||!foreground)return;let alive=true;const tag=`muse-routine:${run.id}`;void activateKeepAwakeAsync(tag).then(()=>{if(!alive)void deactivateKeepAwake(tag);}).catch(()=>{});return()=>{alive=false;void deactivateKeepAwake(tag);};},[live,foreground,run.id]);
  const [ready, setReady] = useState<number | null>(null);
  const armed = useRef(''), cancelled = useRef(''), cue = useRef('');
  const key = `${step.key}/${track(run, step.key).extra}`, next = run.steps[run.index + 1];
  const late = overdue(run, t);
  useEffect(() => { const sub = AppState.addEventListener('change', state => { setForeground(state === 'active'); if (state !== 'active') { setReady(null); cancelled.current = key; } }); return () => sub.remove(); }, [key]);
  useEffect(() => { setReady(null); }, [key]);
  useEffect(() => {
    if (!due || !foreground || cue.current === key) return;
    cue.current = key;
    if (late < 3) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, [due, foreground, key, late]);
  useEffect(() => {
    if (run.autoAdvance && due && live && foreground && late < 3 && next && cancelled.current !== key && armed.current !== key) { armed.current = key; setReady(5); }
  }, [run.autoAdvance, due, live, foreground, late, next, key]);
  useEffect(() => {
    if (ready === null || !due || !live || !foreground) return;
    const id = setTimeout(() => {
      if (AppState.currentState !== 'active') { setReady(null); return; }
      if (ready > 1) setReady(ready - 1);
      else { setReady(null); dispatchRun({ type: 'complete' }); if (next && next.type !== 'rest' && (next.type === 'countdown' || next.type === 'stopwatch')) dispatchRun({ type: 'start' }); }
    }, 1000);
    return () => clearTimeout(id);
  }, [ready, due, live, foreground, next]);
  const big = timed ? clockText(target === null ? spent : Math.max(0, Math.ceil(target - spent - 0.05))) : `${run.index + 1}/${run.steps.length}`;
  const ring = timed ? (target ? spent / target : (spent % 60) / 60) : run.index / run.steps.length;
  return (
    <View style={{ flex: 1, paddingTop: insets.top + 6, paddingBottom: insets.bottom + 10 }}>
      <Atmosphere />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }}>
        <IconButton icon="chevron" label="Minimize" onPress={() => openRun(false)} />
        <Text variant="eyebrow" tone="muted" center style={{ flex: 1 }}>{run.emoji ? `${run.emoji} ` : ''}{run.name}</Text>
        <Button compact kind="ghost" label="End" onPress={() => dispatchRun({ type: 'end' })} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 20 }}>
        <Text variant="eyebrow" tone="muted">{stepTypeLabel(step.type)}{step.sets && step.sets > 1 ? ` · ${step.side ? `${step.side} · ` : ''}set ${step.set} of ${step.sets}` : step.side ? ` · ${step.side} side` : ''}</Text>
        <Text variant="display" center style={{ fontSize: 30, lineHeight: 36 }}>{step.emoji ? `${step.emoji} ` : ''}{step.name}</Text>
        <View style={{ width: 230, height: 230, alignItems: 'center', justifyContent: 'center' }}>
          <Ring fill={ring} due={due} />
          <Text variant="numeric" style={{ fontSize: 46, lineHeight: 52 }} accessibilityLiveRegion="polite">{due ? 'Done' : big}</Text>
          {step.reps ? <Text variant="label" tone="muted">× {step.reps}</Text> : null}
        </View>
        {step.image?<PrivatePhoto path={step.image.path} alt={step.name} height={180}/>:null}
        {step.instructions ? <Text variant="quote" tone="muted" center>{step.instructions}</Text> : null}
      </View>
      <View style={{ paddingHorizontal: 16, gap: 8 }}>
        {ready !== null && due && live ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text variant="label" style={{ flex: 1 }} accessibilityLiveRegion="polite">Next step in {ready}</Text><Button compact kind="secondary" label="Wait here" onPress={() => { cancelled.current = key; setReady(null); }} /></View> : null}
        {timed && !due ? (
          <Button label={live ? 'Pause' : paused || started ? 'Resume' : 'Start'} icon={live ? 'pause' : 'play'} onPress={() => dispatchRun({ type: live ? 'pause' : paused ? 'resume' : started ? 'resume' : 'start' })} />
        ) : <Button label={run.index === run.steps.length - 1 ? 'Finish' : 'Done, next'} icon="check" onPress={() => { setReady(null); dispatchRun({ type: 'complete' }); }} />}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button compact kind="secondary" label="Back" disabled={!run.index} onPress={() => dispatchRun({ type: 'previous' })} style={{ flex: 1 }} />
          {timed && target !== null ? <Button compact kind="secondary" label="+1 min" onPress={() => dispatchRun({ type: 'extend', seconds: 60 })} style={{ flex: 1 }} /> : null}
          {timed && due ? <Button compact kind="secondary" label="Next" onPress={() => { setReady(null); dispatchRun({ type: 'complete' }); }} style={{ flex: 1 }} /> : null}
          <Button compact kind="secondary" label="Skip" onPress={() => { setReady(null); dispatchRun({ type: 'skip' }); }} style={{ flex: 1 }} />
        </View>
        {run.steps.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {run.steps.map((x, i) => {
              const o = track(run, x.key).outcome;
              return <Pressable key={x.key} accessibilityLabel={`Go to ${x.name}`} onPress={() => dispatchRun({ type: 'goto', index: i })}
                style={{ paddingHorizontal: 10, height: 28, borderRadius: 14, justifyContent: 'center', borderWidth: 1, borderColor: i === run.index ? theme.c.focus : theme.c.border, backgroundColor: o === 'done' ? withAlpha(theme.c.primary, 0.2) : 'transparent', opacity: o === 'skipped' ? 0.5 : 1 }}>
                <Text variant="meta" numberOfLines={1}>{i + 1}. {x.name}</Text>
              </Pressable>;
            })}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

const statusWord = { done: 'Done', partial: 'Started', skipped: 'Skipped', todo: 'Not reached' } as const;
function Summary({ run }: { run: Run }) {
  const insets = useSafeAreaInsets();
  const s = useRoutines();
  const [ritualsView] = useModule(stores.rituals);
  const [notes, setNotes] = useState(run.notes ?? '');
  const [busy, setBusy] = useState(false);
  const [trim, setTrim] = useState('');
  const at = run.endedAt ?? run.startedAt, rs = results(run, at), done = isComplete(rs), active = activeSeconds(rs), rest = restSeconds(rs), paused = pausedSeconds(run, at), long = longStretch(run, at), empty = runIsEmpty(run);
  const marks = planMarks({ results: rs, mode: run.mode, status: done ? 'complete' : 'partial' }, run.links, ritualsView.state.rituals);
  const groups = rs.filter((r) => r.type !== 'rest');
  async function save() { if (busy || long) return; setBusy(true); dispatchRun({ type: 'notes', notes }); await finishRun(sessionOf(run, marks, notes)); setBusy(false); }
  return (
    <View style={{ flex: 1 }}>
      <Atmosphere />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 30, paddingHorizontal: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Text variant="eyebrow" tone="muted" center>{run.name}</Text>
        <Text variant="display" center>{empty ? 'Nothing recorded yet' : done ? 'Beautifully done' : 'You made time for it'}</Text>
        <Text variant="body" tone="muted" center>{empty ? 'There’s nothing to save. Go back to it, or let it go.' : done ? 'Everything you set out to do.' : `${groups.filter((r) => r.status === 'done').length} of ${groups.length} steps done. What you did still counts.`}</Text>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <Fact label={run.mode === 'pomodoro' ? 'Focus' : 'Practice'} value={span(active)} />
            {rest > 0 ? <Fact label={run.mode === 'pomodoro' ? 'Breaks' : 'Rest'} value={span(rest)} /> : null}
            {paused > 0 ? <Fact label="Paused" value={span(paused)} /> : null}
          </View>
        </Card>
        {long ? (
          <Card>
            <View style={{ gap: 8 }}>
              <Text variant="heading">Were you at it the whole time?</Text>
              <Text variant="meta" tone="muted">This stopwatch ran for {span(long.seconds)} without a pause.</Text>
              <Button compact label={`Yes, keep ${span(long.seconds)}`} onPress={() => dispatchRun({ type: 'keep' })} />
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                <View style={{ flex: 1 }}><Field label="I stopped after (minutes)" keyboardType="number-pad" value={trim} onChangeText={setTrim} /></View>
                <Button compact kind="secondary" label="Use this" disabled={!Number(trim)} onPress={() => dispatchRun({ type: 'trim', seconds: Number(trim) * 60 })} />
              </View>
            </View>
          </Card>
        ) : null}
        {rs.length > 1 ? (
          <Card pad={10}>
            {groups.map((r, i) => <View key={r.key}>{i ? <Divider /> : null}<View style={{ flexDirection: 'row', paddingVertical: 8, gap: 8 }}><Text variant="body" style={{ flex: 1 }}>{r.emoji ? `${r.emoji} ` : ''}{r.name}{r.set ? ` · ${r.set}` : ''}</Text><Text variant="meta" tone="muted">{r.seconds ? `${span(r.seconds)} · ` : ''}{statusWord[r.status]}</Text></View></View>)}
          </Card>
        ) : null}
        {marks.length ? <Card><View style={{ gap: 4 }}><Text variant="heading">Saving this will also</Text>{marks.map((m) => <Text key={m.id} variant="meta" tone="muted">✓ {m.effect === 'check' ? `check off ${m.name}` : m.effect === 'minutes' ? `add ${m.amount} min to ${m.name}` : `count one toward ${m.name}`}</Text>)}</View></Card> : null}
        <Field label="A note, if you like" multiline value={notes} onChangeText={setNotes} maxLength={2000} placeholder="How it felt, what to change next time…" />
        {s.notice ? <Text variant="meta" tone="urgency">{s.notice}</Text> : null}
        {!empty ? <Button label="Save session" onPress={save} busy={busy || !!s.finishing} disabled={!!long} /> : null}
        <Button kind="secondary" label="Go back to it" onPress={() => dispatchRun({ type: 'reopen' })} />
        <Button kind="danger" label="Discard" onPress={() => (empty ? void discardRun() : Alert.alert('Discard this session?', 'It can’t be brought back.', [{ text: 'Keep it', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => void discardRun() }]))} />
      </ScrollView>
    </View>
  );
}
function Fact({ label, value }: { label: string; value: string }) { return <View style={{ alignItems: 'center' }}><Text variant="numeric">{value}</Text><Text variant="meta" tone="muted">{label}</Text></View>; }
