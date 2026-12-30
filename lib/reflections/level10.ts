/**
 * Level 10 Insights (Life Atlas): a year of Level 10 Life ratings, read from the same records Reflections writes.
 * Pure. Nothing is scored, filled in or guessed: a week without ratings is a gap, and averages only use what was rated.
 */
export type RatingRow = { areaId: string; period: "week" | "month" | "year"; start: string; rating: number; note: string };
export type Point = { start: string; /** 0–1 through the year. */ at: number; value: number };
export type AreaYear = { id: string; points: Point[]; latest: number | null; average: number | null; /** Latest minus the first of the year; null with fewer than two. */ change: number | null };
export type Level10Year = {
  weeks: (Point & { count: number })[]; months: { month: number; average: number | null; weeks: number; /** The month's own ratings, when you rated the month itself. */ own: number | null }[];
  areas: AreaYear[]; latest: { period: RatingRow["period"]; start: string; average: number; change: number | null } | null; average: number | null; change: number | null;
  notes: { areaId: string; period: RatingRow["period"]; start: string; rating: number; note: string }[];
};
const round = (n: number) => Math.round(n * 10) / 10;
const mean = (xs: number[]) => xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
const time = (d: string) => Date.parse(`${d}T12:00:00Z`);
/** A week belongs to the month and year that hold most of it (its fourth day). */
export const weekHome = (start: string) => new Date(time(start) + 3 * 86_400_000).toISOString().slice(0, 10);
const homeOf = (r: Pick<RatingRow, "period" | "start">) => r.period === "week" ? weekHome(r.start) : r.start;
export const throughYear = (date: string) => { const y = Number(date.slice(0, 4)), a = Date.UTC(y, 0, 1), b = Date.UTC(y + 1, 0, 1); return Math.max(0, Math.min(1, (time(date) - a) / (b - a))); };

export function level10Year(rows: RatingRow[], areaIds: string[], year: number): Level10Year {
  const mine = rows.filter((r) => Number(homeOf(r).slice(0, 4)) === year && r.rating >= 1 && r.rating <= 10).sort((a, b) => a.start.localeCompare(b.start));
  const groups = (period: RatingRow["period"]) => { const m = new Map<string, RatingRow[]>(); for (const r of mine) if (r.period === period) m.set(r.start, [...(m.get(r.start) ?? []), r]); return [...m]; };
  const weeks = groups("week").map(([start, rs]) => ({ start, at: throughYear(weekHome(start)), value: mean(rs.map((r) => r.rating))!, count: rs.length }));
  const own = new Map(groups("month").map(([start, rs]) => [Number(start.slice(5, 7)), mean(rs.map((r) => r.rating))]));
  const months = Array.from({ length: 12 }, (_, i) => { const inMonth = weeks.filter((w) => Number(weekHome(w.start).slice(5, 7)) === i + 1); return { month: i + 1, average: mean(inMonth.map((w) => w.value)), weeks: inMonth.length, own: own.get(i + 1) ?? null }; });
  const seen = [...areaIds, ...new Set(mine.map((r) => r.areaId).filter((id) => !areaIds.includes(id)))];
  // Weekly ratings lead; someone who only rates months (or the year) still sees their areas.
  const lead: RatingRow["period"] = weeks.length ? "week" : own.size ? "month" : "year";
  const areas = seen.map((id): AreaYear => { const points = mine.filter((r) => r.areaId === id && r.period === lead).map((r) => ({ start: r.start, at: throughYear(homeOf(r)), value: r.rating }));
    return { id, points, latest: points.at(-1)?.value ?? null, average: mean(points.map((p) => p.value)), change: points.length > 1 ? points.at(-1)!.value - points[0].value : null }; });
  const series = lead === "week" ? weeks : groups(lead).map(([start, rs]) => ({ start, value: mean(rs.map((r) => r.rating))! }));
  const last = series.at(-1), before = series.at(-2);
  return { weeks, months, areas, latest: last ? { period: lead, start: last.start, average: last.value, change: before ? round(last.value - before.value) : null } : null,
    average: mean(series.map((s) => s.value)), change: series.length > 1 ? round(last!.value - series[0].value) : null,
    notes: mine.filter((r) => r.note.trim()).map((r) => ({ areaId: r.areaId, period: r.period, start: r.start, rating: r.rating, note: r.note.trim() })).reverse() };
}
export const arrowFor = (change: number | null) => change === null ? "" : change > 0 ? "↑" : change < 0 ? "↓" : "→";

/** Averages by month and quarter, and the average of the year so far at each rating. Only what was rated counts; a quarter averages its ratings, not its months. */
export type Spans = { months: (number | null)[]; quarters: { average: number | null; count: number; /** Against the last quarter that has ratings. */ change: number | null }[]; running: Point[] };
export function spansOf(points: Point[], period: RatingRow["period"]): Spans {
  const month = (p: Point) => Number(homeOf({ period, start: p.start }).slice(5, 7)) - 1, dated = period === "year" ? [] : points;
  const months = Array.from({ length: 12 }, (_, i) => mean(dated.filter((p) => month(p) === i).map((p) => p.value)));
  let before: number | null = null, sum = 0;
  const quarters = Array.from({ length: 4 }, (_, q) => { const xs = dated.filter((p) => Math.floor(month(p) / 3) === q), average = mean(xs.map((p) => p.value)), change = average !== null && before !== null ? round(average - before) : null; if (average !== null) before = average; return { average, count: xs.length, change }; });
  return { months, quarters, running: points.map((p, i) => { sum += p.value; return { ...p, value: round(sum / (i + 1)) }; }) };
}
/** The average of every area, rating by rating, in the period that leads the year (weeks, else months, else the year). */
export const overallPoints = (y: Level10Year, rows: RatingRow[], year: number): Point[] => !y.latest || y.latest.period === "week" ? y.weeks
  : level10History(rows, year).filter((h) => h.period === y.latest!.period).map((h) => ({ start: h.start, at: throughYear(h.start), value: h.average })).reverse();
/** Everything you rated in a year, newest first: each week, month or year with its average and every area's rating and note. */
export type HistoryEntry = { period: RatingRow["period"]; start: string; average: number; ratings: { areaId: string; rating: number; note: string }[] };
export function level10History(rows: RatingRow[], year: number): HistoryEntry[] {
  const m = new Map<string, HistoryEntry>();
  for (const r of rows) {
    if (Number(homeOf(r).slice(0, 4)) !== year || r.rating < 1 || r.rating > 10) continue;
    const key = `${r.period}/${r.start}`, e = m.get(key) ?? { period: r.period, start: r.start, average: 0, ratings: [] };
    e.ratings.push({ areaId: r.areaId, rating: r.rating, note: r.note.trim() }); m.set(key, e);
  }
  const rank = { week: 0, month: 1, year: 2 };
  return [...m.values()].map((e) => ({ ...e, average: mean(e.ratings.map((r) => r.rating))! })).sort((a, b) => b.start.localeCompare(a.start) || rank[a.period] - rank[b.period]);
}
