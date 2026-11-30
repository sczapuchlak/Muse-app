import { shiftDate, weekDates } from "./dates";
import type { DailyMovement, MovementType } from "./models";
import { movementRows, type MovementStatus } from "./movement-status";
import { movementCategory, type MovementCategory } from "./progress/movement";
import type { MovementRecord, WellnessState } from "./wellness";

/**
 * The wellness week: one view over the records Wellness already owns (planned movement, completed records, outcomes).
 * Pure reading rules; nothing here stores anything. Planned and completed stay separate, and a rest day is neither a
 * workout nor a miss.
 */
type Source = Pick<WellnessState, "movement" | "activities" | "types">;
export type WeekWorkout = { typeId: string; name: string; category: MovementCategory; planned: boolean; status: MovementStatus; rest: boolean; record?: MovementRecord };

export const isRestName = (name: string) => /^rest(\s*day)?$/i.test(name.trim());
const dayOf = (state: Source, date: string): DailyMovement => state.movement.find((d) => d.date === date) ?? { date, typeIds: [] };

const order: MovementCategory[] = ["strength", "cardio", "mobility", "other"];
/** A day's workouts, each on its own (planned and unplanned), in one steady order: strength, cardio, mobility, other, rest. */
export function workoutsOn(state: Source, date: string, types: readonly MovementType[] = state.types): WeekWorkout[] {
  return movementRows(dayOf(state, date), state.activities).map((row) => {
    const type = types.find((t) => t.id === row.typeId), name = type?.name ?? "Workout";
    return { ...row, name, category: movementCategory(type ?? { id: row.typeId }), rest: row.status !== "completed" && (row.status === "rest" || isRestName(name)), record: state.activities.find((a) => a.date === date && a.typeId === row.typeId) };
  }).sort((a, b) => Number(a.rest) - Number(b.rest) || order.indexOf(a.category) - order.indexOf(b.category) || a.name.localeCompare(b.name));
}

export type WeekSummary = { planned: number; plannedDone: number; extra: number; completed: number; restDays: number; minutes: number; untimed: number; byCategory: Record<MovementCategory, number> };
export function weekSummary(state: Source, dates: readonly string[], types: readonly MovementType[] = state.types): WeekSummary {
  const out: WeekSummary = { planned: 0, plannedDone: 0, extra: 0, completed: 0, restDays: 0, minutes: 0, untimed: 0, byCategory: { strength: 0, cardio: 0, mobility: 0, other: 0 } };
  for (const date of dates) {
    const rows = workoutsOn(state, date, types);
    if (rows.length && rows.every((r) => r.rest)) out.restDays++;
    for (const r of rows) {
      const done = r.status === "completed";
      if (r.planned && !r.rest) { out.planned++; if (done) out.plannedDone++; } else if (done) out.extra++;
      if (done) { out.completed++; out.byCategory[r.category]++; out.minutes += r.record?.durationMinutes ?? 0; if (r.record?.durationMinutes == null) out.untimed++; }
    }
  }
  return out;
}

/** Plans from the week before that this week doesn't have yet (the routine, without a second recurrence engine). */
export function plansToCopy(state: Source, dates: readonly string[], types: readonly MovementType[] = state.types): { date: string; typeIds: string[]; rest: string[] }[] {
  const usable = new Set(types.filter((t) => !t.archived).map((t) => t.id));
  return dates.map((date) => {
    const from = workoutsOn(state, shiftDate(date, -7), types).filter((r) => r.planned && usable.has(r.typeId)), have = new Set(workoutsOn(state, date, types).map((r) => r.typeId));
    const add = from.filter((r) => !have.has(r.typeId));
    return { date, typeIds: add.map((r) => r.typeId), rest: add.filter((r) => r.rest).map((r) => r.typeId) };
  }).filter((d) => d.typeIds.length);
}

/** Weeks in a row (Monday to Sunday) with at least one completed workout. This week counts once it has one, and never breaks a streak while it is still open. */
export function weekStreak(activities: readonly Pick<MovementRecord, "date">[], today: string): { current: number; best: number } {
  const weeks = new Set(activities.filter((a) => a.date <= today).map((a) => weekDates(a.date)[0]));
  const back = (start: string) => { let n = 0, w = start; while (weeks.has(w)) { n++; w = shiftDate(w, -7); } return n; };
  const here = weekDates(today)[0], current = weeks.has(here) ? back(here) : back(shiftDate(here, -7));
  let best = 0;
  for (const w of weeks) if (!weeks.has(shiftDate(w, 7))) best = Math.max(best, back(w));
  return { current, best };
}

/** Completed workouts per day for the last `weeks` weeks, Monday first; future days are null. */
export function consistency(activities: readonly Pick<MovementRecord, "date">[], today: string, weeks = 16): { date: string; count: number | null }[][] {
  const count = new Map<string, number>();
  for (const a of activities) count.set(a.date, (count.get(a.date) ?? 0) + 1);
  const monday = weekDates(today)[0];
  return Array.from({ length: weeks }, (_, i) => weekDates(shiftDate(monday, -7 * (weeks - 1 - i))).map((date) => ({ date, count: date > today ? null : count.get(date) ?? 0 })));
}

/** Recorded minutes by category between two dates; sessions without a time are counted, never guessed. */
export function minutesByCategory(state: Source, start: string, end: string): Record<MovementCategory, { minutes: number; untimed: number; sessions: number }> {
  const out = { strength: { minutes: 0, untimed: 0, sessions: 0 }, cardio: { minutes: 0, untimed: 0, sessions: 0 }, mobility: { minutes: 0, untimed: 0, sessions: 0 }, other: { minutes: 0, untimed: 0, sessions: 0 } };
  for (const a of state.activities) {
    if (a.date < start || a.date > end) continue;
    const c = out[movementCategory(state.types.find((t) => t.id === a.typeId) ?? { id: a.typeId })];
    c.sessions++; if (a.durationMinutes == null) c.untimed++; else c.minutes += a.durationMinutes;
  }
  return out;
}
