import type { Paint } from "@/lib/planner-customization";

/**
 * Rituals → Routines. "Rituals = did I do it? Routines = help me do it."
 * An Activity is what you're doing, a timer is how you usually time it, and a session is what you actually did.
 */
export type StepType = "check" | "countdown" | "stopwatch" | "note" | "rest";
export type TimerMode = "countdown" | "stopwatch" | "pomodoro";
export type StepImage = { id: string; path: string; thumbnailPath: string; width: number; height: number; mime: "image/webp" | "image/jpeg" | "image/png" };
export type RitualRef = { id: string; name: string };
export type StepConfig = {
  emoji?: string; instructions?: string; image?: StepImage;
  /** Target for a countdown or a rest. */ seconds?: number;
  /** Rest after each hold. */ restSeconds?: number;
  /** Left, then right, recorded separately. */ bothSides?: boolean;
  /** A countdown repeats this many times; anything else shows it as "× 12". */ reps?: number;
  /** Doesn't hold the session back from being complete. */ optional?: boolean;
  /** Checks off (or adds minutes to) an existing Ritual when this step is done. */ ritual?: RitualRef;
};
export type Step = { id: string; type: StepType; name: string; config: StepConfig };
export type Pomodoro = { focus: number; short: number; long: number; rounds: number };
export type RoutineTimer = { mode: TimerMode; seconds?: number; pomodoro?: Pomodoro; /** Reading a book is timed in Books, never twice. */ books?: boolean };
export type RoutineLink = { kind: "ritual" | "goal" | "aspiration"; id: string; name: string };
export type Routine = {
  id: string; kind: "sequence" | "activity"; name: string; emoji: string | null; description: string | null; paint: Paint | null;
  timer: RoutineTimer; links: RoutineLink[]; autoAdvance: boolean; position: number; archivedAt: string | null; createdAt: string; updatedAt: string; steps: Step[];
};
export type StepTemplate = { id: string; type: StepType; name: string; config: StepConfig };
export type RoutineSettings = { presets: number[]; pomodoro: Pomodoro };

export const defaultPomodoro: Pomodoro = { focus: 25, short: 5, long: 15, rounds: 4 };
export const defaultPresets = [5, 15, 25, 30];
export const LIMITS = { name: 120, step: 160, description: 600, instructions: 1200, notes: 2000, steps: 200, seconds: 86400, reps: 50, presets: 8 };

export const stepTypes: { id: StepType; label: string; hint: string }[] = [
  { id: "check", label: "Checkbox", hint: "Tick it when it’s done" }, { id: "countdown", label: "Countdown", hint: "A set amount of time" },
  { id: "stopwatch", label: "Stopwatch", hint: "Counts up until you stop" }, { id: "note", label: "Instruction", hint: "Something to read or set up" },
  { id: "rest", label: "Rest", hint: "A breath between steps, never counted as practice" }];
export const stepTypeLabel = (t: StepType) => stepTypes.find((x) => x.id === t)!.label;
/** Glyph and theme ink per step type, the same everywhere a step appears. */
export const stepMark: Record<StepType, { icon: "checkmark" | "hourglass" | "clock" | "scroll" | "leaf"; tone: 1 | 2 | 3 | 4 | 5 | 6 }> = {
  check: { icon: "checkmark", tone: 3 }, countdown: { icon: "hourglass", tone: 2 }, stopwatch: { icon: "clock", tone: 1 }, note: { icon: "scroll", tone: 5 }, rest: { icon: "leaf", tone: 6 } };

const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isFinite(v) && v >= min ? Math.min(max, Math.round(v)) : undefined;
const str = (v: unknown, max: number) => typeof v === "string" && v.trim() ? v.slice(0, max) : undefined;
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;

/** Reads a saved config defensively, and keeps only what this step type can use. */
export function cleanConfig(type: StepType, raw: unknown): StepConfig {
  const c = obj(raw), image = obj(c.image), ritual = obj(c.ritual), timed = type === "countdown" || type === "rest";
  const reps = int(c.reps, 2, LIMITS.reps), rest = int(c.restSeconds, 1, 3600);
  return {
    ...(str(c.emoji, 32) ? { emoji: str(c.emoji, 32) } : {}), ...(str(c.instructions, LIMITS.instructions) ? { instructions: str(c.instructions, LIMITS.instructions) } : {}),
    ...(image.path && image.thumbnailPath ? { image: { id: String(image.id), path: String(image.path), thumbnailPath: String(image.thumbnailPath), width: Number(image.width) || 1, height: Number(image.height) || 1, mime: image.mime === "image/jpeg" || image.mime === "image/png" ? image.mime : "image/webp" } } : {}),
    ...(timed ? { seconds: int(c.seconds, 1, LIMITS.seconds) ?? (type === "rest" ? 15 : 60) } : {}),
    ...(type === "countdown" && rest ? { restSeconds: rest } : {}), ...(type === "countdown" && c.bothSides === true ? { bothSides: true } : {}),
    ...(reps && type !== "rest" && type !== "stopwatch" ? { reps } : {}), ...(c.optional === true ? { optional: true } : {}),
    ...(ritual.id && type !== "rest" ? { ritual: { id: String(ritual.id), name: String(ritual.name ?? "Ritual") } } : {}),
  };
}
export function cleanPomodoro(raw: unknown): Pomodoro {
  const p = obj(raw);
  return { focus: int(p.focus, 1, 240) ?? defaultPomodoro.focus, short: int(p.short, 1, 120) ?? defaultPomodoro.short, long: int(p.long, 1, 240) ?? defaultPomodoro.long, rounds: int(p.rounds, 1, 12) ?? defaultPomodoro.rounds };
}
export function cleanTimer(raw: unknown): RoutineTimer {
  const t = obj(raw), mode = (["countdown", "stopwatch", "pomodoro"] as const).find((m) => m === t.mode) ?? "stopwatch";
  return { mode, ...(mode === "countdown" ? { seconds: int(t.seconds, 1, LIMITS.seconds) ?? 1800 } : {}), ...(mode === "pomodoro" ? { pomodoro: cleanPomodoro(t.pomodoro) } : {}), ...(t.books === true ? { books: true } : {}) };
}
export const newStep = (type: StepType, name: string, config: StepConfig = {}): Step => ({ id: crypto.randomUUID(), type, name, config: cleanConfig(type, config) });

/** Seconds a step is expected to take: holds count every side and repetition; rests are separate. */
export function stepPlan(step: Step): { active: number; rest: number } {
  const c = step.config;
  if (step.type === "rest") return { active: 0, rest: c.seconds ?? 0 };
  if (step.type !== "countdown") return { active: 0, rest: 0 };
  const holds = (c.reps ?? 1) * (c.bothSides ? 2 : 1);
  return { active: (c.seconds ?? 0) * holds, rest: (c.restSeconds ?? 0) * Math.max(0, holds) };
}
export function routinePlan(r: Pick<Routine, "kind" | "timer" | "steps">): { active: number; rest: number } {
  if (r.kind === "activity") { const p = r.timer.pomodoro; return r.timer.mode === "countdown" ? { active: r.timer.seconds ?? 0, rest: 0 } : r.timer.mode === "pomodoro" && p ? { active: p.focus * p.rounds * 60, rest: (p.short * (p.rounds - 1) + p.long) * 60 } : { active: 0, rest: 0 }; }
  return r.steps.map(stepPlan).reduce((a, b) => ({ active: a.active + b.active, rest: a.rest + b.rest }), { active: 0, rest: 0 });
}

/** "45s", "5 min", "1h 20m": the short way Muse writes a length everywhere in Routines. */
export function span(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  if (s < 3600) { const m = Math.floor(s / 60), r = s % 60; return r && m < 10 ? `${m}m ${r}s` : `${Math.round(s / 60)} min`; }
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return m === 60 ? `${h + 1}h` : m ? `${h}h ${m}m` : `${h}h`;
}
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`;
}
/** "90", "1:30", "90s", "5m", "1h 20m" → seconds. A bare number means `unit`. */
export function parseSpan(text: string, unit: "s" | "m" = "m"): number | null {
  const t = text.trim().toLowerCase(); let m: RegExpMatchArray | null;
  if ((m = t.match(/^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/))) { const v = m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]; return v > 0 && v <= LIMITS.seconds ? v : null; }
  let total = 0, any = false;
  const rest = t.replace(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/g, (_x, n, u) => { any = true; total += Number(n) * (u[0] === "h" ? 3600 : u[0] === "m" ? 60 : 1); return ""; }).trim();
  if (!any && /^\d+(\.\d+)?$/.test(t)) { total = Number(t) * (unit === "m" ? 60 : 1); any = true; } else if (rest) return null;
  const v = Math.round(total); return any && v > 0 && v <= LIMITS.seconds ? v : null;
}
/**
 * One typed line becomes a step: "Pigeon 60s each side" is a countdown on both sides, "Rest 15s" is a rest, "Gua sha 5
 * min" is a countdown and "Brush teeth" is a checkbox. Only a length at the end counts, so "7 minute abs" stays a name.
 */
export function parseStepLine(line: string): Step | null {
  let name = line.trim().replace(/\s+/g, " "); if (!name) return null;
  const config: StepConfig = {};
  const take = (re: RegExp) => { const m = name.match(re); if (m) name = name.slice(0, m.index).trim(); return m; };
  for (let i = 0; i < 3; i++) {
    if (!config.bothSides && take(/[\s,·(–-]*(?:on )?(?:each side|both sides|per side|l\/r|left (?:and|&|\+) right)\)?$/i)) { config.bothSides = true; continue; }
    const reps = config.reps ? null : take(/[\s,·]*[x×]\s?(\d{1,2})$/i); if (reps) { const n = +reps[1]; if (n >= 2 && n <= LIMITS.reps) config.reps = n; continue; }
    const dur = config.seconds ? null : name.match(/[\s,·(–-]*((?:\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\s*)+|\d{1,2}:[0-5]\d)\)?$/i);
    if (dur && dur.index! > 0) { const v = parseSpan(dur[1]); if (v) { config.seconds = v; name = name.slice(0, dur.index).trim(); } }
  }
  name = (name || line.trim()).slice(0, LIMITS.step);
  const type: StepType = /^(rest|breathe|switch sides|transition)\b/i.test(name) && (config.seconds || /^rest\b/i.test(name)) ? "rest" : config.seconds ? "countdown" : "check";
  return newStep(type, name, config);
}
/** An activity becomes a sequence in place: same id, same history; how it was timed becomes its first step. */
export function activityToSequence(r: Routine): Routine {
  const first = r.timer.mode === "countdown" ? newStep("countdown", r.name, { seconds: r.timer.seconds }) : r.timer.mode === "pomodoro" && r.timer.pomodoro ? newStep("countdown", r.name, { seconds: r.timer.pomodoro.focus * 60, reps: r.timer.pomodoro.rounds > 1 ? r.timer.pomodoro.rounds : undefined, restSeconds: r.timer.pomodoro.short * 60 }) : newStep("stopwatch", r.name);
  return { ...r, kind: "sequence", steps: r.steps.length ? r.steps : [first] };
}
/** Fresh ids throughout, so a copy never shares a step (or its history) with the original. */
export const duplicateRoutine = (r: Routine, now: string, position: number): Routine => ({ ...r, id: crypto.randomUUID(), name: `${r.name} copy`.slice(0, LIMITS.name), archivedAt: null, createdAt: now, updatedAt: now, position, steps: r.steps.map((s) => ({ ...s, id: crypto.randomUUID(), config: structuredClone(s.config) })) });
