import { shiftDate, weekDates } from "@/lib/dates";
import type { Paint } from "@/lib/planner-customization";
import { ritualOpportunity, type RitualDefinition, type RitualState } from "@/lib/rituals";
import { activeSeconds, restSeconds, type RunMode, type StepResult } from "./engine";
import type { RoutineLink } from "./model";

/**
 * What a session did to a Ritual, kept with the session so it can be undone exactly once.
 * pending: not added yet · applied: this session added `amount` · already: the Ritual was done without it ·
 * unavailable: it couldn't be added · reversed: taken back when the session was removed or corrected.
 */
export type RitualMark = { kind: "ritual"; id: string; name: string; effect: "check" | "minutes" | "count"; amount: number; state: "pending" | "applied" | "already" | "unavailable" | "reversed" };
export type SessionLink = RitualMark | (RoutineLink & { kind: "goal" | "aspiration" });
export type Session = { id: string; routineId: string | null; name: string; emoji: string | null; paint: Paint | null; mode: RunMode; date: string; timeZone: string; startedAt: string; endedAt: string; pausedSeconds: number; status: "complete" | "partial"; results: StepResult[]; links: SessionLink[]; notes: string | null };

export const practised = (s: Pick<Session, "results">) => activeSeconds(s.results);
export const rested = (s: Pick<Session, "results">) => restSeconds(s.results);
export const elapsedOf = (s: Session) => Math.max(0, Math.round((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 1000));
export const doneCount = (s: Pick<Session, "results">) => { const real = s.results.filter((r) => r.type !== "rest"); return { done: real.filter((r) => r.status === "done").length, skipped: real.filter((r) => r.status === "skipped").length, total: real.length }; };
/** One saved activity, whatever lengths it was done for. A one-off groups with others of the same name. */
export const activityKey = (s: Pick<Session, "routineId" | "name">) => s.routineId ?? `name:${s.name.trim().toLocaleLowerCase("en-US")}`;
const inDays = (ss: Session[], days: readonly string[]) => { const set = new Set(days); return ss.filter((s) => set.has(s.date)); };
export const total = (ss: Session[]) => ss.reduce((n, s) => n + practised(s), 0);

export type WeekSummary = { days: { date: string; seconds: number; before: number; sessions: number }[]; seconds: number; before: number; /** Last week up to the same weekday, so a Monday is compared with a Monday. */ beforeByNow: number; sessions: number; sessionsBefore: number; activeDays: number };
/** This week beside last week, weekday by weekday. A day that hasn't come yet is simply empty. */
export function weekSummary(ss: Session[], date: string): WeekSummary {
  const week = weekDates(date), last = week.map((d) => shiftDate(d, -7)), now = inDays(ss, week), then = inDays(ss, last);
  return { days: week.map((d, i) => ({ date: d, seconds: total(now.filter((s) => s.date === d)), before: total(then.filter((s) => s.date === last[i])), sessions: now.filter((s) => s.date === d).length })),
    seconds: total(now), before: total(then), beforeByNow: total(then.filter((s) => s.date <= shiftDate(date, -7))), sessions: now.length, sessionsBefore: then.length, activeDays: new Set(now.map((s) => s.date)).size };
}
export type Share = { key: string; name: string; emoji: string | null; paint: Paint | null; seconds: number; sessions: number };
/** Where the time went, most first. Names and looks come from the latest session, so nothing needs the routine to exist. */
export function shares(ss: Session[]): Share[] {
  const m = new Map<string, Share>();
  for (const s of [...ss].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) { const k = activityKey(s), p = m.get(k); m.set(k, { key: k, name: s.name, emoji: s.emoji, paint: s.paint, seconds: (p?.seconds ?? 0) + practised(s), sessions: (p?.sessions ?? 0) + 1 }); }
  return [...m.values()].sort((a, b) => b.seconds - a.seconds || b.sessions - a.sessions || a.name.localeCompare(b.name));
}
export const rangeOf = (ss: Session[], date: string, range: "week" | "last" | "month" | "all") => { const w = weekDates(date); return range === "all" ? ss : range === "week" ? inDays(ss, w) : range === "last" ? inDays(ss, w.map((d) => shiftDate(d, -7))) : ss.filter((s) => s.date > shiftDate(date, -30) && s.date <= date); };
export function weeklyTotals(ss: Session[], date: string, weeks = 8) {
  const monday = weekDates(date)[0];
  return Array.from({ length: weeks }, (_, i) => { const start = shiftDate(monday, -7 * (weeks - 1 - i)), end = shiftDate(start, 6), hit = ss.filter((s) => s.date >= start && s.date <= end); return { start, end, seconds: total(hit), sessions: hit.length }; });
}
export type Hold = { key: string; name: string; emoji?: string; points: { date: string; at: string; left: number | null; right: number | null; both: number | null; target?: number }[]; best: number };
/** A movement's holds, session by session: each point is that session's longest hold per side. Skipped holds don't count. */
export function holds(ss: Session[]): Hold[] {
  const m = new Map<string, Hold>();
  for (const s of [...ss].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const by = new Map<string, StepResult[]>();
    for (const r of s.results) if (r.type === "countdown" && !r.phase && r.seconds > 0 && r.status !== "skipped" && s.mode === "sequence") by.set(r.name.trim().toLocaleLowerCase("en-US"), [...(by.get(r.name.trim().toLocaleLowerCase("en-US")) ?? []), r]);
    for (const [k, rs] of by) { const max = (side?: "left" | "right") => { const x = rs.filter((r) => r.side === side).map((r) => r.seconds); return x.length ? Math.max(...x) : null; };
      const h = m.get(k) ?? { key: k, name: rs[0].name, points: [], best: 0 }; h.name = rs[0].name; if (rs[0].emoji) h.emoji = rs[0].emoji;
      h.points.push({ date: s.date, at: s.startedAt, left: max("left"), right: max("right"), both: max(undefined), ...(rs[0].target ? { target: rs[0].target } : {}) }); h.best = Math.max(h.best, ...rs.map((r) => r.seconds)); m.set(k, h); }
  }
  return [...m.values()].sort((a, b) => b.points.length - a.points.length || a.name.localeCompare(b.name));
}
/** Kind words, never a score. */
export const practiceTitle = (w: WeekSummary) => !w.sessions ? "A quiet, open week" : w.activeDays >= 5 ? "A week with a rhythm" : w.seconds >= 3 * 3600 ? "Time well loved" : w.activeDays >= 3 ? "Finding your rhythm" : "A gentle beginning";

/** Rituals a session can add to: ones you tick, time or count yourself. A connected Ritual reads its own source. */
export const linkable = (r: RitualDefinition) => !r.connection && r.status !== "archived" && (r.type === "checkbox" || r.type === "duration" || r.type === "weekly-target");
/**
 * What saving this session should add to Rituals. A Ritual linked to the whole routine is marked once for the session (a
 * sequence only when it's complete); a step's Ritual only when that step was done. Never twice for the same Ritual.
 */
export function planMarks(s: Pick<Session, "results" | "mode" | "status">, links: RoutineLink[], rituals: RitualDefinition[]): RitualMark[] {
  const out = new Map<string, RitualMark>(), find = (id: string) => rituals.find((r) => r.id === id && linkable(r));
  const put = (id: string, name: string, seconds: number) => { const r = find(id); if (!r || out.has(id)) return; const minutes = Math.max(1, Math.round(seconds / 60));
    if (r.type === "duration" && !(seconds > 0)) return;
    out.set(id, { kind: "ritual", id, name: r.name || name, effect: r.type === "duration" ? "minutes" : r.type === "weekly-target" ? "count" : "check", amount: r.type === "duration" ? minutes : 1, state: "pending" }); };
  const worth = s.mode === "sequence" ? s.status === "complete" : practised(s) > 0;
  if (worth) for (const l of links) if (l.kind === "ritual") put(l.id, l.name, practised(s));
  const steps = new Map<string, { ref: NonNullable<StepResult["ritual"]>; seconds: number }>();
  for (const r of s.results) if (r.ritual && r.status === "done") { const p = steps.get(r.ritual.id); steps.set(r.ritual.id, { ref: r.ritual, seconds: (p?.seconds ?? 0) + r.seconds }); }
  for (const { ref, seconds } of steps.values()) put(ref.id, ref.name, seconds);
  return [...out.values()];
}
/** The entry value that adds this mark, or why there's nothing to add. */
export function addMark(m: RitualMark, date: string, state: RitualState): { value: number } | "already" | "unavailable" {
  const r = state.rituals.find((x) => x.id === m.id); if (!r || !linkable(r) || !ritualOpportunity(state, r, date)) return "unavailable";
  const now = state.entries.find((e) => e.ritualId === m.id && e.date === date), value = now && !now.outcome ? now.value : 0;
  if (m.effect === "check") return value >= 1 ? "already" : { value: 1 };
  return { value: value + m.amount };
}
/** The entry value after taking this mark back (null clears it), or undefined when there's nothing of ours to take. */
export function removeMark(m: RitualMark, date: string, state: RitualState): { value: number | null } | undefined {
  if (m.state !== "applied") return undefined;
  const now = state.entries.find((e) => e.ritualId === m.id && e.date === date); if (!now || now.outcome) return undefined;
  if (m.effect === "check") return { value: null };
  const v = Math.round((now.value - m.amount) * 100) / 100; return { value: v > 0 ? v : null };
}
