import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { PrivatePhoto } from '@native/features/mindspace/media';
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Modal, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Paint } from '@/lib/planner-customization';
import { current, overdue, elapsed, isDue, isPaused, isRunning, hasStarted, targetOf, results, isComplete, activeSeconds, restSeconds, pausedSeconds, longStretch, track, type Run, type RunStep, type StepResult } from '@/lib/routines/engine';
import { clockText, parseSpan, span, stepMark, stepTypeLabel, type Routine } from '@/lib/routines/model';
import { planMarks, type Session } from '@/lib/routines/stats';
import { Text } from '@native/components/Text';
import { IconButton, tap } from '@native/components/Controls';
import { Icon, IconTile } from '@native/components/Icon';
import { MuseButton, MuseStar, mixColor, rem } from '@native/components/MusePrimitives';
import { useCelebrate } from '@native/components/NativeCelebrations';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { useProfile } from '@native/data/session';
import { stores, useModule } from '@native/data/stores';
import { dispatchRun, discardRun, finishRun, openRun, runIsEmpty, saveRoutine, sessionOf, updateSession, useRoutines, now as clock } from './store';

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

// ── The guided session (components/routines/RoutineRunner.tsx + Runner.css at phone width) ──

const READY = 5;
const hash = (t: string) => [...t].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
/** A routine's two inks (parts.tsx `inks`): its own paint, else a pair of theme chart inks that stays put for that routine. */
export function useInks(paint: Paint | null | undefined, seed: string): [string, string] {
  const { theme } = useTheme();
  const chart = theme.c as unknown as Record<string, string>;
  if (!paint) { const n = (hash(seed) % 3) + 1; return [chart[`chart${n}`] ?? theme.c.primary, chart[`chart${(n % 3) + 1}`] ?? theme.c.secondary]; }
  if (paint.kind === 'solid') { const a = accentColor(theme, paint.color); return [a, mixColor(a, 0.55, theme.c.secondary)]; }
  const stops = paint.gradient.colors.filter(Boolean) as string[];
  return [stops[0] ?? theme.c.primary, stops.at(-1) ?? theme.c.secondary];
}
/** Quiet mode (parts.tsx useQuiet): no cues or vibration. Remembered on this device. */
const QUIET_KEY = 'muse.routines.quiet';
let quietNow = false;
const quietListeners = new Set<() => void>();
void AsyncStorage.getItem(QUIET_KEY).then((v) => { quietNow = v === '1'; quietListeners.forEach((l) => l()); }).catch(() => undefined);
export function useQuiet(): [boolean, (v: boolean) => void] {
  const quiet = useSyncExternalStore((l) => { quietListeners.add(l); return () => { quietListeners.delete(l); }; }, () => quietNow);
  return [quiet, (v) => { quietNow = v; void AsyncStorage.setItem(QUIET_KEY, v ? '1' : '0').catch(() => undefined); quietListeners.forEach((l) => l()); }];
}
/** Cues: the web plays a soft sound and vibrates; the phone gives the matching haptic (sounds wait for an audio module). */
const cueTick = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
const cueDone = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

export const stepTitle = (x: Pick<RunStep, 'name' | 'side' | 'phase'>) => x.side ? `${x.name} · ${x.side}` : x.name;
const detail = (x: RunStep) => [x.sets ? x.phase ? `Round ${x.set} of ${x.sets}` : `Hold ${x.set} of ${x.sets}` : '', x.reps ? `× ${x.reps}` : ''].filter(Boolean).join(' · ');
const isTimedStep = (x: RunStep) => x.type === 'countdown' || x.type === 'stopwatch' || x.type === 'rest';

/** RoutineTile / StepGlyph: the app's one icon style, the emoji or glyph on its own gradient. */
function Glyph({ emoji, icon, tone, size }: { emoji?: string | null; icon: string; tone: number; size: number }) {
  if (!emoji) return <IconTile name={icon} size={size} tone={tone as MuseTone} />;
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: size * 0.72, lineHeight: size * 0.9 }}>{emoji}</Text></View>;
}
const StepGlyph = ({ step, size = 26 }: { step: { type: RunStep['type']; emoji?: string }; size?: number }) => <Glyph emoji={step.emoji} icon={stepMark[step.type].icon} tone={stepMark[step.type].tone} size={size} />;

/** .muse-rt-round */
function Round({ icon, label, onPress, disabled, size = 46, rotate, pressed }: { icon: string; label: string; onPress: () => void; disabled?: boolean; size?: number; rotate?: string; pressed?: boolean }) {
  const { theme: { c } } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected: pressed }} disabled={disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed: p }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: p ? c.selectedBorder : c.border, backgroundColor: c.surfaceControl, opacity: disabled ? 0.3 : 1 })}>
      <View style={rotate ? { transform: [{ rotate }] } : undefined}><Icon name={icon} size={17} color={c.text} /></View>
    </Pressable>
  );
}

/** The ring: an outer thread with one bead per step, and the current step's time filling inside, led by a star. */
function Dial({ run, fill, due, inks, size, star = true, stroke = 12 }: { run: Run; fill: number; due: boolean; inks: [string, string]; size: number; star?: boolean; stroke?: number }) {
  const { theme: { c } } = useTheme();
  const n = run.steps.length, R = 132, f = Math.max(0, Math.min(1, fill)), a = f * Math.PI * 2 - Math.PI / 2;
  return (
    <Svg width={size} height={size} viewBox="-12 -12 344 344" style={{ position: 'absolute' }}>
      <Defs>
        <SvgLinearGradient id="rt-ring" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={inks[0]} /><Stop offset="1" stopColor={inks[1]} /></SvgLinearGradient>
        <RadialGradient id="rt-core" cx="160" cy="160" r={R} gradientUnits="userSpaceOnUse"><Stop offset="0.55" stopColor={inks[0]} stopOpacity={0} /><Stop offset="1" stopColor={inks[0]} stopOpacity={0.2} /></RadialGradient>
      </Defs>
      <Circle cx={160} cy={160} r={R} fill="url(#rt-core)" />
      <Circle cx={160} cy={160} r={R} fill="none" stroke={mixColor(c.text, 0.1)} strokeWidth={stroke} />
      {f > 0 ? <Circle cx={160} cy={160} r={R} fill="none" stroke={due ? inks[1] : 'url(#rt-ring)'} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${f * 2 * Math.PI * R} ${2 * Math.PI * R + 1}`} transform="rotate(-90 160 160)" /> : null}
      {star && n > 1 && n <= 60 ? run.steps.map((x, i) => {
        const t = (i / n) * Math.PI * 2 - Math.PI / 2, o = track(run, x.key).outcome, on = i === run.index;
        return <Circle key={x.key} cx={160 + Math.cos(t) * 152} cy={160 + Math.sin(t) * 152} r={on ? 5 : x.type === 'rest' ? 2 : 3.4}
          fill={o === 'skipped' ? 'none' : on ? c.text : o === 'done' ? inks[0] : mixColor(c.text, 0.26)} stroke={o === 'skipped' ? mixColor(c.text, 0.4) : undefined} strokeWidth={o === 'skipped' ? 1.4 : 0} />;
      }) : null}
      {star && f > 0 ? <Path d="M0 -15Q2.6 -2.6 15 0Q2.6 2.6 0 15Q-2.6 2.6 -15 0Q-2.6 -2.6 0 -15Z" fill="#fff" stroke={inks[0]} strokeWidth={1.2} transform={`translate(${160 + Math.cos(a) * R} ${160 + Math.sin(a) * R})`} /> : null}
    </Svg>
  );
}

/** The sixteen drifting points of .muse-rt-runner-sky (static here; Quiet magic keeps them still on the web too). */
function Sky({ ink }: { ink: string }) {
  const { width, height } = useWindowDimensions();
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
    {Array.from({ length: 16 }, (_, i) => <View key={i} style={{ position: 'absolute', left: ((i * 37) % 100) / 100 * width, top: ((i * 61 + 7) % 100) / 100 * height, width: 3, height: 3, borderRadius: 1.5, backgroundColor: mixColor(ink, 0.5, '#ffffff'), opacity: 0.35 }} />)}
  </View>;
}

/** The runner's header (.muse-rt-runner-top): keep running ‹, the routine's tile and name, step count, Quiet, End. */
function Top({ run, inks }: { run: Run; inks: [string, string] }) {
  const { theme: { c } } = useTheme();
  const s = useRoutines(), [quiet, setQuiet] = useQuiet();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Round icon="chevron" rotate="90deg" size={42} label="Keep it running and go back to Muse" onPress={() => openRun(false)} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <Glyph emoji={run.emoji} icon={run.mode === 'sequence' ? 'hourglass' : 'clock'} tone={(hash(run.routineId ?? run.name) % 6) + 1} size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.3) * 0.85, lineHeight: rem(1.3) * 1.1, color: c.text }}>{run.name}</Text>
          <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: 13, color: c.muted }}>{run.endedAt !== null ? 'Session ended' : run.steps.length > 1 ? `Step ${run.index + 1} of ${run.steps.length}` : 'One activity'}{s.unsynced && !s.saving ? ' · not synced yet' : ''}</Text>
        </View>
      </View>
      <Round icon={quiet ? 'moon' : 'music'} size={42} pressed={quiet} label={quiet ? 'Quiet mode is on' : 'Turn on quiet mode'} onPress={() => setQuiet(!quiet)} />
      {run.endedAt === null ? <MuseButton label="End" height={42} style={{ paddingHorizontal: 14 }} onPress={() => dispatchRun({ type: 'end' })} /> : null}
    </View>
  );
}

/** Full-screen guided runner: one step at a time, then a summary to save. Closing only tucks it away. */
export function RunnerModal() {
  const s = useRoutines();
  const run = s.run;
  return (
    <Modal visible={!!run && s.open} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => openRun(false)}>
      {run ? <RunnerBody run={run} /> : null}
    </Modal>
  );
}
function RunnerBody({ run }: { run: Run }) {
  const insets = useSafeAreaInsets();
  const { theme: { c } } = useTheme();
  const inks = useInks(run.paint, run.routineId ?? run.name);
  const step = current(run), live = isRunning(run), t = useNow(live);
  const rest = step?.type === 'rest' && run.endedAt === null;
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 12, paddingHorizontal: 16, gap: 8 }}>
      {rest ? <LinearGradient pointerEvents="none" colors={[mixColor((c as unknown as Record<string, string>).chart6 ?? c.secondary, 0.2), 'transparent']} start={{ x: 0.34, y: 0.46 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
      <Sky ink={inks[0]} />
      <Top run={run} inks={inks} />
      {run.endedAt !== null || !step ? <Summary key={String(run.endedAt)} run={run} inks={inks} /> : <Stage run={run} step={step} now={t} inks={inks} />}
    </View>
  );
}

function Stage({ run, step, now, inks }: { run: Run; step: RunStep; now: number; inks: [string, string] }) {
  const { theme } = useTheme();
  const c = theme.c;
  const { width, height } = useWindowDimensions();
  const [quiet] = useQuiet();
  const live = isRunning(run), due = isDue(run, now), paused = isPaused(run), late = overdue(run, now);
  const target = targetOf(run, step), spent = elapsed(run, step, now), timed = isTimedStep(step), started = hasStarted(run), next = run.steps[run.index + 1], wasDone = track(run, step.key).outcome === 'done';
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => { const sub = AppState.addEventListener('change', (st) => setForeground(st === 'active')); return () => sub.remove(); }, []);
  // The screen stays awake while a step is timing (the web's wake lock).
  useEffect(() => { if (!live || due || !foreground) return; let alive = true; const tag = `muse-routine:${run.id}`; void activateKeepAwakeAsync(tag).then(() => { if (!alive) void deactivateKeepAwake(tag); }).catch(() => undefined); return () => { alive = false; void deactivateKeepAwake(tag); }; }, [live, due, foreground, run.id]);
  // Cues belong to the moment they happen: 3-2-1 taps, then the finish. Returning to a timer that ended long ago is silent.
  const left = target !== null && live && !due ? Math.ceil(target - spent) : null, counted = useRef(0), cue = useRef('');
  useEffect(() => { if (left !== null && left <= 3 && left > 0 && counted.current !== left) { counted.current = left; if (!quiet && foreground) cueTick(); } if (left === null || left > 3) counted.current = 0; }, [left, quiet, foreground]);
  const dueKey = due ? `${step.key}/${track(run, step.key).segments.length}/${track(run, step.key).extra}` : '';
  useEffect(() => { if (!dueKey || cue.current === dueKey) return; cue.current = dueKey; if (late < 3 && !quiet && foreground) cueDone(); }, [dueKey, late, quiet, foreground]);
  // Auto-advance: a visible, cancellable count of five, only when the finish was seen. Back from a locked phone, it waits.
  const key = `${step.key}/${track(run, step.key).extra}`;
  const [ready, setReady] = useState<number | null>(null), [cancelled, setCancelled] = useState(''), armed = useRef('');
  const eligible = run.autoAdvance && due && live && late < 3 && !!next && cancelled !== key && foreground;
  useEffect(() => { if (eligible && armed.current !== key) { armed.current = key; setReady(READY); } }, [eligible, key]);
  useEffect(() => { if (!foreground) setReady(null); }, [foreground]);
  useEffect(() => {
    if (ready === null) return;
    const id = setTimeout(() => {
      if (AppState.currentState !== 'active') { setReady(null); return; }
      if (ready > 1) setReady(ready - 1);
      else { setReady(null); dispatchRun({ type: 'complete' }); if (next && isTimedStep(next) && next.type !== 'rest') dispatchRun({ type: 'start' }); }
    }, 1000);
    return () => clearTimeout(id);
  }, [ready, next]);
  const advance = () => { setReady(null); dispatchRun({ type: 'complete' }); };
  const shown = timed ? target === null ? spent : Math.max(0, Math.ceil(target - spent - 0.02)) : 0;
  const fill = target ? Math.min(1, spent / target) : step.type === 'stopwatch' ? (spent % 60) / 60 : wasDone ? 1 : 0;
  const primary = !timed ? { label: step.type === 'note' ? next ? 'Continue' : 'Finish' : 'Done', icon: 'check', run: advance }
    : due ? { label: next ? 'Next step' : 'Finish', icon: 'check', run: advance }
      : live ? { label: 'Pause', icon: 'pause', run: () => dispatchRun({ type: 'pause' }) }
        : { label: started ? 'Resume' : 'Start', icon: 'play', run: () => dispatchRun({ type: 'start' }) };
  const dial = Math.min(width * 0.76, height * 0.38, 320);
  const long = shown >= 3600;
  const digits = Math.min(Math.max(rem(long ? 2.6 : 3.4), width * (long ? 0.13 : 0.18)), rem(long ? 3.6 : 5)) * (dial / 320);
  const kicker = due ? 'Time’s up' : paused ? 'Paused' : step.type === 'rest' ? step.phase ? 'Break' : 'Rest' : step.phase ? 'Focus' : live ? target === null ? 'Time' : 'Remaining' : 'Ready when you are';
  const pauseLook = live && !due;
  const minor = (label: string, onPress: () => void) => <Pressable key={label} accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: pressed ? c.surfaceSubtle : 'transparent' })}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), color: c.muted }}>{label}</Text></Pressable>;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View style={{ width: dial, height: dial, alignItems: 'center', justifyContent: 'center' }}>
          <Dial run={run} fill={fill} due={due} inks={inks} size={dial} />
          <View style={{ position: 'absolute', top: dial * 0.16, bottom: dial * 0.16, left: dial * 0.16, right: dial * 0.16, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            {timed ? <>
              <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.78) * 0.9, letterSpacing: 1.8, textTransform: 'uppercase', color: mixColor(inks[0], 0.68, c.text) }}>{kicker}</Text>
              <Text accessibilityRole="timer" style={{ fontFamily: fonts.editorial, fontSize: digits, lineHeight: digits * 1.08, letterSpacing: -0.4, color: c.text, fontVariant: ['tabular-nums', 'lining-nums'] }}>{clockText(shown)}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), color: c.muted }}>{target === null ? 'counting up' : `of ${span(target)}`}</Text>
            </> : <>
              {step.emoji ? <Text style={{ fontSize: dial * 0.22 }}>{step.emoji}</Text> : <MuseStar size={dial * 0.22} />}
              <Text center style={{ fontFamily: fonts.ui, fontSize: rem(0.9), color: c.muted, maxWidth: 180 }}>{paused ? 'Paused' : step.type === 'note' ? 'Read, then continue' : wasDone ? 'Already done' : 'Tap Done when it’s finished'}</Text>
            </>}
          </View>
        </View>
        <View style={{ alignItems: 'center', gap: 6, maxWidth: 640 }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: c.muted }}>{detail(step) || (step.type === 'rest' ? 'Between steps' : stepTypeLabel(step.type))}</Text>
          <Text center style={{ fontFamily: fonts.editorialItalic, fontSize: Math.min(rem(2.8), Math.max(rem(1.8), height * 0.042)), lineHeight: Math.min(rem(2.8), Math.max(rem(1.8), height * 0.042)) * 1.14, color: c.text }}>{stepTitle(step)}</Text>
          {step.instructions ? <ScrollView style={{ maxHeight: 7.6 * 24 }} nestedScrollEnabled><Text center style={{ fontFamily: fonts.ui, fontSize: 16, lineHeight: 24, color: mixColor(c.text, 0.8) }}>{step.instructions}</Text></ScrollView> : null}
          {step.image ? <View style={{ marginTop: 6, borderRadius: 18, overflow: 'hidden', maxWidth: Math.min(320, width * 0.8) }}><PrivatePhoto path={step.image.path} alt={`Reference for ${step.name}`} height={Math.max(80, height * 0.2)} /></View> : null}
        </View>
        {ready !== null && next ? (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', minHeight: 64, paddingLeft: 16, paddingRight: 6, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: inks[0], backgroundColor: c.background }}>
            <Text style={{ fontFamily: fonts.editorial, fontSize: rem(2), color: c.text, minWidth: 18 }}>{ready}</Text>
            <View style={{ flex: 1, minWidth: 0 }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.76), color: c.muted }}>Coming up</Text><Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.88), color: c.text }}>{stepTitle(next)}</Text></View>
            <MuseButton label="Wait" height={44} style={{ paddingHorizontal: 12 }} onPress={() => { setReady(null); setCancelled(key); }} />
            <MuseButton primary label="Go now" height={44} style={{ paddingHorizontal: 12 }} onPress={() => { setReady(null); dispatchRun({ type: 'complete' }); if (isTimedStep(next) && next.type !== 'rest') dispatchRun({ type: 'start' }); }} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'stretch', justifyContent: 'space-between' }}>
            <Round icon="chevron" rotate="90deg" label="Previous step" disabled={!run.index} onPress={() => dispatchRun({ type: 'previous' })} />
            <Round icon="undo" label="Restart this step" disabled={!timed || !started} onPress={() => dispatchRun({ type: 'restart' })} />
            <Pressable accessibilityRole="button" accessibilityLabel={primary.label} onPress={() => { tap(); primary.run(); }}
              style={({ pressed }) => ({ flex: 1, minHeight: 62, borderRadius: 999, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 12, borderWidth: pauseLook ? 2 : 0, borderColor: inks[0], backgroundColor: pauseLook ? mixColor(inks[0], 0.15, c.background) : c.action, opacity: pressed ? 0.9 : 1, shadowColor: c.action, shadowOpacity: pauseLook ? 0 : 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 14 } })}>
              <Icon name={primary.icon} size={20} color={pauseLook ? c.text : c.onAccent} />
              <Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: rem(1.14), color: pauseLook ? c.text : c.onAccent }}>{primary.label}</Text>
            </Pressable>
            <Round icon="arrow" label="Skip this step" onPress={() => dispatchRun({ type: 'skip' })} />
            <Round icon="chevron" rotate="-90deg" label="Next step without marking this one" disabled={!next} onPress={() => dispatchRun({ type: 'goto', index: run.index + 1 })} />
          </View>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4, minHeight: 40 }}>
          {timed && !due && started ? minor(step.type === 'rest' ? 'Skip the rest' : 'Finish this step', advance) : null}
          {timed && target !== null && started ? minor('+1 min', () => dispatchRun({ type: 'extend', seconds: 60 })) : null}
          {!timed ? minor(paused ? 'Resume' : 'Pause', () => dispatchRun({ type: paused ? 'resume' : 'pause' })) : null}
          {timed && !started ? minor('Mark done without timing', advance) : null}
        </View>
      </View>
      {run.steps.length > 1 ? <Rail run={run} next={next} inks={inks} /> : null}
    </ScrollView>
  );
}

/** .muse-rt-rail at phone width: "Up next" and its title; tap to see every step and jump to one. */
function Rail({ run, next, inks }: { run: Run; next?: RunStep; inks: [string, string] }) {
  const { theme: { c } } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ alignSelf: 'stretch', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.background, 0.58), gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Hide all steps' : 'Show all steps'} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.72), letterSpacing: 1.6, textTransform: 'uppercase', color: c.muted }}>{next ? 'Up next' : 'Last one'}</Text>
        <Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontFamily: fonts.editorial, fontSize: rem(1.16), color: c.text }}>{next ? stepTitle(next) : 'You’re almost there'}</Text>
      </Pressable>
      {open ? run.steps.map((x, i) => {
        const o = track(run, x.key).outcome, on = i === run.index, restStep = x.type === 'rest';
        const len = x.type === 'stopwatch' ? 'open' : x.target !== undefined && isTimedStep(x) ? span(x.target) : '';
        return (
          <Pressable key={x.key} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${stepTitle(x)}${o === 'done' ? ', done' : o === 'skipped' ? ', skipped' : ''}`} onPress={() => dispatchRun({ type: 'goto', index: i })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: restStep ? 30 : 40, paddingHorizontal: 8, borderRadius: 12, backgroundColor: on ? mixColor(inks[0], 0.17) : 'transparent' }}>
            <View style={{ width: 22, alignItems: 'center' }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: o === 'done' ? 0 : on ? 2 : 1.5, borderColor: on ? inks[0] : mixColor(c.text, 0.3), transform: [{ scale: restStep ? 0.6 : 1 }] }}>
                {o === 'done' ? <LinearGradient colors={inks} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
                {o === 'done' ? <Icon name="check" size={12} color="#fff" strokeWidth={2.4} /> : o === 'skipped' ? <Icon name="arrow" size={11} color={c.muted} /> : null}
              </View>
            </View>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: on ? fonts.uiSemibold : fonts.ui, fontSize: restStep ? rem(0.82) : rem(0.92), color: restStep || ((o === 'done' || o === 'skipped') && !on) ? c.muted : c.text }}>{stepTitle(x)}</Text>
            {len ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted, fontVariant: ['tabular-nums'] }}>{len}</Text> : null}
          </Pressable>
        );
      }) : null}
    </View>
  );
}

const statusWord: Record<StepResult['status'], string> = { done: 'Done', partial: 'Started', skipped: 'Skipped', todo: 'Not reached' };
const pomodoroOf = (run: Run) => { const f = run.steps.filter((x) => x.phase === 'focus'), b = run.steps.filter((x) => x.phase === 'break'), m = (x?: RunStep) => Math.round((x?.target ?? 300) / 60); return { focus: m(f[0]), short: f.length > 1 ? m(b[0]) : 5, long: m(b.at(-1)), rounds: f.length }; };

/** Before anything is saved: what happened, what it will mark, and a place for a note. */
function Summary({ run, inks }: { run: Run; inks: [string, string] }) {
  const { theme: { c } } = useTheme();
  const profile = useProfile();
  const s = useRoutines();
  const celebrate = useCelebrate();
  const [ritualsView] = useModule(stores.rituals);
  const [notes, setNotes] = useState(run.notes ?? ''), [busy, setBusy] = useState(false), [confirming, setConfirming] = useState(false), [minutes, setMinutes] = useState(''), [keepName, setKeepName] = useState(run.name);
  const at = run.endedAt ?? run.startedAt, rs = results(run, at), done = isComplete(rs), active = activeSeconds(rs), rest = restSeconds(rs), paused = pausedSeconds(run, at), long = longStretch(run, at), empty = runIsEmpty(run);
  const marks = planMarks({ results: rs, mode: run.mode, status: done ? 'complete' : 'partial' }, run.links, ritualsView.state.rituals);
  const groups = rs.filter((r) => r.type !== 'rest'), count = (x: StepResult['status']) => groups.filter((r) => r.status === x).length;
  const trimmed = parseSpan(minutes, 'm');
  const keepable = !run.routineId && run.mode !== 'sequence' && !empty;
  async function save(reuse: boolean) {
    if (busy) return; setBusy(true);
    dispatchRun({ type: 'notes', notes });
    const x: Session = { ...sessionOf(run, marks, notes), ...(reuse ? { name: keepName.trim() || run.name } : {}) };
    const ok = await finishRun(x);
    if (ok && reuse) {
      const id = crypto.randomUUID(), stamp = new Date().toISOString();
      const timer = run.mode === 'pomodoro' ? { mode: 'pomodoro' as const, pomodoro: pomodoroOf(run) } : run.mode === 'stopwatch' ? { mode: 'stopwatch' as const } : { mode: 'countdown' as const, seconds: run.steps[0].target };
      if (await saveRoutine({ id, kind: 'activity', name: x.name, emoji: null, description: null, paint: null, timer, links: run.links, autoAdvance: false, position: s.routines.length, archivedAt: null, createdAt: stamp, updatedAt: stamp, steps: [] } as Routine)) await updateSession(x.id, { routineId: id });
    }
    if (ok && done) celebrate({ kind: 'starburst', message: run.mode === 'sequence' ? 'Routine complete' : 'Time well spent', detail: `${run.name}${active ? ` · ${span(active)}` : ''}`, key: `routine:${run.id}` });
    setBusy(false);
  }
  const fact = (value: React.ReactNode, label: string, first = false) => (
    <View key={label} style={{ paddingHorizontal: 12, paddingLeft: first ? 0 : 12, borderLeftWidth: first ? 0 : 1, borderColor: c.divider }}>
      <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.5), lineHeight: rem(1.8), color: c.text, fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{label}</Text>
    </View>
  );
  const facts = [
    fact(span(active), run.mode === 'pomodoro' ? 'Focus' : 'Practice', true),
    rest > 0 ? fact(span(rest), run.mode === 'pomodoro' ? 'Breaks' : 'Rest') : null,
    paused > 0 ? fact(span(paused), 'Paused') : null,
    fact(span((at - run.startedAt) / 1000), 'Start to finish'),
    groups.length > 1 ? fact(<>{count('done')}<Text style={{ fontSize: rem(0.9), color: c.muted }}>/{groups.length}</Text></>, 'Steps done') : null,
  ].filter(Boolean);
  const input = { minHeight: 44, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.background, 0.55), fontFamily: fonts.ui, fontSize: 16, color: c.text };
  const label = (t: string) => <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.84), color: c.text }}>{t}</Text>;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 16, paddingVertical: 12 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ width: 84, height: 84, alignItems: 'center', justifyContent: 'center' }}>
          <Dial run={run} fill={done ? 1 : groups.length ? count('done') / groups.length : 0} due={done} inks={inks} size={84} star={false} stroke={16} />
          <MuseStar size={34} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: c.muted }}>{run.name}</Text>
          <Text style={{ fontFamily: fonts.editorialItalic, fontSize: rem(2), lineHeight: rem(2.2), color: c.text }}>{empty ? 'Nothing recorded yet' : done ? 'Beautifully done' : 'You made time for it'}</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: 15, color: c.muted }}>{empty ? 'There’s nothing to save. Go back to it, or let it go.' : done ? 'Everything you set out to do.' : `${count('done')} of ${groups.length} step${groups.length === 1 ? '' : 's'} done. What you did still counts.`}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>{facts}</View>
      {long ? (
        <View style={{ gap: 10, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: inks[0], backgroundColor: mixColor(inks[0], 0.1) }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: 15, color: c.text }}><Text style={{ fontFamily: fonts.uiSemibold }}>Were you at it the whole time?</Text> This stopwatch ran for {span(long.seconds)} without a pause.</Text>
          <MuseButton primary label={`Yes, keep ${span(long.seconds)}`} onPress={() => dispatchRun({ type: 'keep' })} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <View style={{ gap: 2 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted }}>I stopped after</Text><TextInput accessibilityLabel="How long you were at it" value={minutes} onChangeText={setMinutes} placeholder="45 min" placeholderTextColor={c.muted} style={[input, { width: 110, minHeight: 42 }]} /></View>
            <MuseButton label="Correct it" disabled={!trimmed || trimmed > long.seconds} onPress={() => { if (trimmed) dispatchRun({ type: 'trim', seconds: trimmed }); }} />
          </View>
        </View>
      ) : null}
      {rs.length > 1 ? <View>
        {groups.map((r, i) => (
          <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: mixColor(c.text, 0.08) }}>
            <StepGlyph step={{ type: r.type, emoji: r.emoji }} size={26} />
            <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: 15, color: c.text }}>{stepTitle(r)}{r.set ? <Text style={{ fontSize: 12, color: c.muted }}> {r.phase ? 'round' : 'hold'} {r.set}</Text> : null}</Text>
            {r.seconds > 0 ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text, fontVariant: ['tabular-nums'] }}>{span(r.seconds)}{r.target ? <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}> / {span(r.target)}</Text> : null}</Text> : null}
            <Text style={{ width: 76, textAlign: 'right', fontFamily: fonts.ui, fontSize: 13, color: r.status === 'done' ? c.text : c.muted }}>{statusWord[r.status]}</Text>
          </View>
        ))}
      </View> : null}
      {marks.length ? <View style={{ gap: 4, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, backgroundColor: mixColor(inks[0], 0.12) }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.74), color: c.muted }}>Saving this will also</Text>
        {marks.map((m) => <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="check" size={13} color={c.text} /><Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.92), color: c.text }}>{m.effect === 'check' ? <>check off <Text style={{ fontFamily: fonts.uiBold }}>{m.name}</Text></> : m.effect === 'minutes' ? <>add {m.amount} min to <Text style={{ fontFamily: fonts.uiBold }}>{m.name}</Text></> : <>count one toward <Text style={{ fontFamily: fonts.uiBold }}>{m.name}</Text></>}</Text></View>)}
      </View> : null}
      <View style={{ gap: 6 }}>{label('A note, if you like')}<TextInput multiline value={notes} maxLength={2000} placeholder="How it felt, what to change next time…" placeholderTextColor={c.muted} onChangeText={setNotes} onBlur={() => dispatchRun({ type: 'notes', notes })} style={[input, { minHeight: 84, textAlignVertical: 'top' }]} /></View>
      {keepable ? <View style={{ gap: 6 }}>{label('Keep it for next time as')}<TextInput value={keepName} maxLength={120} onChangeText={setKeepName} style={input} /></View> : null}
      {s.notice ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: 13, color: c.urgency }}>{s.notice}</Text> : null}
      {confirming ? <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: 15, color: c.text }}>Discard this session? It can’t be brought back.</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}><MuseButton label="Keep it" style={{ flex: 1 }} onPress={() => setConfirming(false)} /><MuseButton label="Discard session" style={{ flex: 1 }} textStyle={{ color: c.urgency }} onPress={() => void discardRun()} /></View>
      </View> : <View style={{ gap: 10 }}>
        <MuseButton primary height={48} label={busy ? 'Saving…' : 'Save session'} disabled={busy || empty || !!long} onPress={() => void save(false)} />
        {keepable ? <MuseButton height={48} label={`Save and keep “${(keepName.trim() || run.name).slice(0, 24)}”`} disabled={busy || !!long || !keepName.trim()} onPress={() => void save(true)} /> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <MuseButton height={48} label="Discard" style={{ flex: 1 }} onPress={() => (empty ? void discardRun() : setConfirming(true))} />
          <MuseButton height={48} label="Back to it" style={{ flex: 1 }} onPress={() => dispatchRun({ type: 'reopen' })} />
        </View>
      </View>}
      <Text style={{ textAlign: 'right', fontFamily: fonts.uiMedium, fontSize: 12, color: c.muted }}>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: profile.timeZone }).format(new Date(run.startedAt))}</Text>
    </ScrollView>
  );
}
