import type { Paint } from "@/lib/planner-customization";
import type { Pomodoro, RitualRef, Routine, RoutineLink, Step, StepImage, StepType, TimerMode } from "./model";

/**
 * One timer engine for everything Routines runs: a countdown, a stopwatch, a Pomodoro and a twenty-step routine are all
 * a list of steps. Time is never counted by ticks: each step keeps saved start/stop instants, and elapsed time is their
 * sum, so a reload, a locked phone or a closed app loses nothing. Pure: every function takes the moment (`now`, epoch ms).
 *
 * - A running timer counts wall-clock time, also while Muse is in the background. Paused time never counts.
 * - A countdown stops counting exactly at its target. Nothing after it starts while nobody is looking.
 * - Rest and break time is kept apart from practice. Waiting between steps is neither.
 */
export type Segment = { s: number; e: number | null };
export type RunStep = { key: string; stepId: string | null; name: string; type: StepType; emoji?: string; side?: "left" | "right"; set?: number; sets?: number; target?: number; reps?: number; instructions?: string; image?: StepImage; required: boolean; ritual?: RitualRef; /** Pomodoro only. */ phase?: "focus" | "break" };
export type Outcome = "todo" | "done" | "skipped";
export type Track = { segments: Segment[]; /** Seconds added to the target ("+1 min"). */ extra: number; outcome: Outcome };
export type RunMode = "sequence" | TimerMode;
export type Run = { v: 1; id: string; routineId: string | null; name: string; emoji: string | null; paint: Paint | null; mode: RunMode; date: string; timeZone: string; startedAt: number; steps: RunStep[]; index: number; tracks: Record<string, Track>; autoAdvance: boolean; links: RoutineLink[]; pauses: Segment[]; /** Set once the last step is behind you or you ended it; the session waits to be saved or discarded. */ endedAt: number | null; /** Long stretches already confirmed (their start instants). */ confirmed: number[]; notes?: string };
export type ResultStatus = Outcome | "partial";
/** A step as it was and what happened: the session's own snapshot. */
export type StepResult = { key: string; stepId: string | null; name: string; type: StepType; emoji?: string; side?: "left" | "right"; set?: number; sets?: number; target?: number; reps?: number; required: boolean; phase?: "focus" | "break"; seconds: number; status: ResultStatus; ritual?: RitualRef };

export const LONG_STRETCH = 3 * 3600;
const emptyTrack = (): Track => ({ segments: [], extra: 0, outcome: "todo" });
export const isTimed = (s: Pick<RunStep, "type">) => s.type === "countdown" || s.type === "stopwatch" || s.type === "rest";

/** Sides and repetitions become their own steps (tracked apart, same movement); a hold's rest follows each of them. */
export function expandSteps(steps: Step[]): RunStep[] {
  const out: RunStep[] = [];
  for (const s of steps) {
    const c = s.config, base = { stepId: s.id, name: s.name, type: s.type, required: !c.optional && s.type !== "note" && s.type !== "rest", ...(c.emoji ? { emoji: c.emoji } : {}), ...(c.instructions ? { instructions: c.instructions } : {}), ...(c.image ? { image: c.image } : {}), ...(c.ritual ? { ritual: c.ritual } : {}) };
    if (s.type !== "countdown") { out.push({ ...base, key: s.id, ...(c.seconds ? { target: c.seconds } : {}), ...(c.reps ? { reps: c.reps } : {}) }); continue; }
    const sets = c.reps ?? 1, sides: ("left" | "right" | undefined)[] = c.bothSides ? ["left", "right"] : [undefined];
    for (let set = 1; set <= sets; set++) for (const side of sides) {
      const tag = `${sets > 1 ? `:${set}` : ""}${side ? `:${side[0]}` : ""}`;
      out.push({ ...base, key: `${s.id}${tag}`, target: c.seconds, ...(side ? { side } : {}), ...(sets > 1 ? { set, sets } : {}) });
      if (c.restSeconds) out.push({ key: `${s.id}${tag}:rest`, stepId: s.id, name: side === "left" ? "Switch sides" : "Rest", type: "rest", target: c.restSeconds, required: false });
    }
  }
  // A rest after the very last hold has nothing to rest for.
  while (out.length > 1 && out.at(-1)!.type === "rest" && out.at(-1)!.key.endsWith(":rest")) out.pop();
  return out;
}
export function pomodoroSteps(p: Pomodoro, name: string): RunStep[] {
  return Array.from({ length: p.rounds }, (_, i): RunStep[] => [{ key: `focus:${i + 1}`, stepId: null, name, type: "countdown", target: p.focus * 60, required: true, phase: "focus", set: i + 1, sets: p.rounds },
    { key: `break:${i + 1}`, stepId: null, name: i + 1 === p.rounds ? "Long break" : "Short break", type: "rest", target: (i + 1 === p.rounds ? p.long : p.short) * 60, required: false, phase: "break" }]).flat();
}
type Begin = { id: string; now: number; date: string; timeZone: string };
const begin = (b: Begin, rest: Pick<Run, "routineId" | "name" | "emoji" | "paint" | "mode" | "steps" | "autoAdvance" | "links">): Run => ({ v: 1, id: b.id, ...rest, date: b.date, timeZone: b.timeZone, startedAt: b.now, index: 0, tracks: {}, pauses: [], endedAt: null, confirmed: [] });
export const startRoutine = (r: Routine, b: Begin): Run => r.kind === "activity" ? startTimer({ name: r.name, emoji: r.emoji, paint: r.paint, routineId: r.id, links: r.links, mode: r.timer.mode, seconds: r.timer.seconds, pomodoro: r.timer.pomodoro, autoAdvance: r.autoAdvance }, b)
  : begin(b, { routineId: r.id, name: r.name, emoji: r.emoji, paint: r.paint, mode: "sequence", steps: expandSteps(r.steps), autoAdvance: r.autoAdvance, links: r.links });
export function startTimer(t: { name: string; emoji?: string | null; paint?: Paint | null; routineId?: string | null; links?: RoutineLink[]; mode: TimerMode; seconds?: number; pomodoro?: Pomodoro; autoAdvance?: boolean }, b: Begin): Run {
  const steps: RunStep[] = t.mode === "pomodoro" && t.pomodoro ? pomodoroSteps(t.pomodoro, t.name) : [{ key: "main", stepId: null, name: t.name, type: t.mode === "stopwatch" ? "stopwatch" : "countdown", required: true, ...(t.mode === "stopwatch" ? {} : { target: t.seconds ?? 1500 }) }];
  return act(begin(b, { routineId: t.routineId ?? null, name: t.name, emoji: t.emoji ?? null, paint: t.paint ?? null, mode: t.mode, steps, autoAdvance: t.autoAdvance ?? false, links: t.links ?? [] }), { type: "start" }, b.now);
}

export const track = (run: Run, key: string): Track => run.tracks[key] ?? emptyTrack();
export const current = (run: Run): RunStep | null => run.endedAt === null ? run.steps[run.index] ?? null : null;
export const targetOf = (run: Run, step: RunStep) => step.target === undefined ? null : step.target + track(run, step.key).extra;
const raw = (t: Track, now: number) => t.segments.reduce((n, g) => n + Math.max(0, (g.e ?? Math.max(now, g.s)) - g.s), 0) / 1000;
/** Seconds recorded for a step; a countdown (or rest) never counts past its target. */
export function elapsed(run: Run, step: RunStep, now: number): number { const t = targetOf(run, step), s = raw(track(run, step.key), now); return t === null ? s : Math.min(s, t); }
export const isRunning = (run: Run) => { const s = current(run); return !!s && track(run, s.key).segments.at(-1)?.e === null; };
export const isPaused = (run: Run) => run.pauses.at(-1)?.e === null;
/** The countdown reached its target (whether or not anyone was looking). */
export const isDue = (run: Run, now: number) => { const s = current(run), t = s ? targetOf(run, s) : null; return !!s && t !== null && raw(track(run, s.key), now) >= t; };
export const hasStarted = (run: Run) => { const s = current(run); return !!s && track(run, s.key).segments.length > 0; };
/** How long ago the current countdown finished, in seconds (0 when it hasn't). */
export const overdue = (run: Run, now: number) => { const s = current(run), t = s ? targetOf(run, s) : null; return s && t !== null && isRunning(run) ? Math.max(0, raw(track(run, s.key), now) - t) : 0; };

export type Action = { type: "start" | "pause" | "resume" | "complete" | "skip" | "previous" | "restart" | "end" | "reopen" } | { type: "extend"; seconds: number } | { type: "goto"; index: number } | { type: "trim"; seconds: number } | { type: "keep" } | { type: "notes"; notes: string };
const setTrack = (run: Run, key: string, t: Track): Run => ({ ...run, tracks: { ...run.tracks, [key]: t } });
/** Stops the current step's clock. A countdown is closed at the instant it reached its target, not when someone noticed. */
function stop(run: Run, now: number): Run {
  const s = current(run); if (!s) return run;
  const t = track(run, s.key), last = t.segments.at(-1); if (!last || last.e !== null) return run;
  const target = targetOf(run, s), before = raw({ ...t, segments: t.segments.slice(0, -1) }, now), cap = target === null ? Infinity : last.s + Math.max(0, target - before) * 1000;
  return setTrack(run, s.key, { ...t, segments: [...t.segments.slice(0, -1), { s: last.s, e: Math.max(last.s, Math.min(now, cap)) }] });
}
const go = (run: Run, now: number): Run => { const s = current(run); if (!s || !isTimed(s) || isRunning(run)) return run; const t = track(run, s.key); return setTrack(run, s.key, { ...t, outcome: "todo", segments: [...t.segments, { s: now, e: null }] }); };
const closePause = (run: Run, now: number): Run => isPaused(run) ? { ...run, pauses: [...run.pauses.slice(0, -1), { s: run.pauses.at(-1)!.s, e: Math.max(run.pauses.at(-1)!.s, now) }] } : run;
/** Past the last step the session is over; a rest starts by itself, anything else waits to be started. */
function land(run: Run, index: number, now: number): Run { if (index >= run.steps.length) return { ...run, index: run.steps.length - 1, endedAt: now }; const next = { ...run, index }; return next.steps[index].type === "rest" && !track(next, next.steps[index].key).segments.length ? go(next, now) : next; }
export function act(run: Run, a: Action, now: number): Run {
  if (a.type === "notes") return { ...run, notes: a.notes };
  // The long-stretch answer is also given after a session has ended, before it can be saved.
  if (a.type === "trim" || a.type === "keep") {
    const step = run.steps[run.index], r = stop(run, now), t = track(a.type === "trim" ? r : run, step.key), last = t.segments.at(-1); if (!last) return run;
    if (a.type === "keep") return { ...run, confirmed: [...run.confirmed, last.s] };
    const e = Math.min(last.e ?? now, last.s + Math.max(0, a.seconds) * 1000);
    return { ...setTrack(r, step.key, { ...t, segments: [...t.segments.slice(0, -1), { s: last.s, e }] }), confirmed: [...r.confirmed, last.s] };
  }
  if (run.endedAt !== null) return a.type === "reopen" ? { ...run, endedAt: null, pauses: run.endedAt < now ? [...run.pauses, { s: run.endedAt, e: now }] : run.pauses } : run;
  const s = current(run); if (!s) return run;
  switch (a.type) {
    case "start": return go(closePause(run, now), now);
    case "resume": { const r = closePause(run, now); return hasStarted(r) && !isDue(r, now) ? go(r, now) : r; }
    case "pause": return isPaused(run) ? run : { ...stop(run, now), pauses: [...run.pauses, { s: now, e: null }] };
    case "complete": { const r = stop(closePause(run, now), now); return land(setTrack(r, s.key, { ...track(r, s.key), outcome: "done" }), run.index + 1, now); }
    case "skip": { const r = stop(closePause(run, now), now); return land(setTrack(r, s.key, { ...track(r, s.key), outcome: "skipped" }), run.index + 1, now); }
    // Looking back changes nothing: a finished step stays finished unless it's started again.
    case "previous": return run.index ? { ...stop(closePause(run, now), now), index: run.index - 1 } : run;
    case "goto": { if (a.index < 0 || a.index >= run.steps.length || a.index === run.index) return run; return { ...stop(closePause(run, now), now), index: a.index }; }
    case "restart": { const r = closePause(run, now); return setTrack(r, s.key, { ...emptyTrack(), segments: isTimed(s) ? [{ s: now, e: null }] : [] }); }
    case "extend": { if (s.target === undefined) return run; const r = stop(run, now), t = track(r, s.key); return go(closePause(setTrack(r, s.key, { ...t, extra: t.extra + a.seconds }), now), now); }
    case "end": { const r = stop(closePause(run, now), now); return { ...r, endedAt: now }; }
    default: return run;
  }
}
/** An unbroken stopwatch stretch over three hours is never saved without an answer (the rule Books already uses). */
export function longStretch(run: Run, now: number): { start: number; seconds: number } | null {
  const s = run.steps[run.index]; if (!s || s.type !== "stopwatch") return null;
  const g = track(run, s.key).segments.at(-1); if (!g || run.confirmed.includes(g.s)) return null;
  const seconds = ((g.e ?? now) - g.s) / 1000; return seconds > LONG_STRETCH ? { start: g.s, seconds } : null;
}

export function results(run: Run, now: number): StepResult[] {
  return run.steps.map((s) => { const t = track(run, s.key), seconds = Math.round(elapsed(run, s, now)), status: ResultStatus = t.outcome === "todo" && seconds > 0 ? "partial" : t.outcome;
    return { key: s.key, stepId: s.stepId, name: s.name, type: s.type, required: s.required, seconds, status, ...(s.emoji ? { emoji: s.emoji } : {}), ...(s.side ? { side: s.side } : {}), ...(s.set ? { set: s.set, sets: s.sets } : {}), ...(s.target !== undefined ? { target: s.target } : {}), ...(s.reps ? { reps: s.reps } : {}), ...(s.phase ? { phase: s.phase } : {}), ...(s.ritual ? { ritual: s.ritual } : {}) }; });
}
export const activeSeconds = (rs: Pick<StepResult, "type" | "seconds">[]) => rs.reduce((n, r) => n + (r.type === "rest" ? 0 : r.seconds), 0);
export const restSeconds = (rs: Pick<StepResult, "type" | "seconds">[]) => rs.reduce((n, r) => n + (r.type === "rest" ? r.seconds : 0), 0);
export const pausedSeconds = (run: Run, now: number) => Math.round(run.pauses.reduce((n, p) => n + Math.max(0, (p.e ?? Math.max(now, p.s)) - p.s), 0) / 1000);
/** Complete means every step that counts was done. Ending early never completes what was left. */
export const isComplete = (rs: StepResult[]) => { const need = rs.filter((r) => r.required); return need.length ? need.every((r) => r.status === "done") : rs.some((r) => r.status === "done"); };
export const progress = (run: Run) => run.steps.length ? run.steps.filter((s) => track(run, s.key).outcome !== "todo").length / run.steps.length : 0;
/** Nothing done and nothing timed: there is no session to keep. */
export const isEmptyRun = (run: Run, now: number) => results(run, now).every((r) => r.status === "todo" || (r.status === "skipped" && !r.seconds));
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
/** A saved run is read defensively: anything malformed is refused rather than half-restored. */
export function parseRun(v: unknown): Run | null {
  const r = v as Run; if (!r || typeof r !== "object" || r.v !== 1 || typeof r.id !== "string" || !Array.isArray(r.steps) || !r.steps.length || !num(r.startedAt) || !num(r.index) || r.index < 0 || r.index >= r.steps.length || !r.tracks || !Array.isArray(r.pauses) || !Array.isArray(r.confirmed)) return null;
  const seg = (g: Segment) => g && num(g.s) && (g.e === null || num(g.e));
  return Object.values(r.tracks).every((t) => t && Array.isArray(t.segments) && t.segments.every(seg) && num(t.extra)) && r.pauses.every(seg) ? r : null;
}
