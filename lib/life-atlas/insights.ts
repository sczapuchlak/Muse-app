/**
 * Your Year in Motion / Your Year in Review (Life Atlas): what a month, quarter or year adds up to, worked out from records
 * other sections own. Pure; nothing is stored, scored or guessed, and no AI is involved.
 *
 * - Every result carries the records behind it, so anything Muse says can be opened and checked.
 * - "Keeps coming up" means the same words or the same linked record. It never claims two different sentences mean the same.
 * - A month's intention and a week inside it that hold the same thing are one focus, not two (see `spread`).
 * - A Level 10 rating is how an area felt. It is never read as a goal met or missed.
 */
import { buildStory, type StoryItem, type StorySources } from "./story";
import type { Aspiration } from "../aspirations/models";
import type { Progress } from "../aspirations/progress";
import { belongsIn, intentionRange, intentionTitle, periodHome, type IntentionPeriod, type IntentionRange } from "../intentions/periods";
import { intentionHeadline, pageHasContent, type IntentionSection, type Ref, type SectionContent } from "../intentions/model";
import { reviewExcerpt, reviewHasWords, type ReflectionModule, type ModuleContent } from "../reflections/model";
import { level10History, level10Year, spansOf, weekHome, type HistoryEntry, type RatingRow } from "../reflections/level10";
import { growthHref } from "../envision";

/** The saved record something was read from. */
export type Source = { id: string; kind: "intention" | "reflection"; period: IntentionPeriod; start: string; when: string; text: string; href: string };
export type RepeatKind = "theme" | "priority" | "matters" | "area" | "growth" | "aspiration" | "ritual" | "bucket";
export type Repeat = { key: string; label: string; kind: RepeatKind; /** Separate times it came up; a week inside a month that says the same is one. */ times: number; months: number[]; sources: Source[] };
export type Focus = { key: string; label: string; own: Source | null; weeks: Source[]; felt: Source | null };
export type Quote = { id: string; text: string; from: Source };
export type Carried = Quote & { /** The intention that followed, when there is one. */ next: Source | null; /** Its words, or the record it names, are in that intention. */ kept: boolean };
export type AreaTrend = { id: string; label: string; average: number; count: number; first: number; last: number; change: number | null; low: number; high: number; /** 1–12 → that month's average. */ months: (number | null)[] };
export type Line = { id: "focus" | "done" | "areas" | "learned" | "toward"; text: string };
export type Insights = {
  range: IntentionRange; intentions: Source[]; reflections: Source[]; repeats: Repeat[]; focus: Focus[]; learned: Quote[]; wins: Quote[]; carried: Carried[];
  done: StoryItem[]; doneCounts: { milestones: number; aspirations: number; experiences: number }; areas: AreaTrend[]; patterns: { areaId: string; text: string }[];
  ratings: HistoryEntry[]; toward: { aspiration: Aspiration; percent: number | null; next: string | null; left: number }[]; lines: Line[]; story: StoryItem[];
};

const squash = (t: string) => t.replace(/\s+/g, " ").trim(), clip = (t: string, max: number) => { const x = squash(t); return x.length > max ? `${x.slice(0, max - 1).trimEnd()}…` : x; };
/** Same words, ignoring capitals, emoji and punctuation. */
export const sameWords = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
const round = (n: number) => Math.round(n * 10) / 10, mean = (xs: number[]) => round(xs.reduce((a, b) => a + b, 0) / xs.length);
const monthName = (m: number, style: "long" | "short" = "long") => new Intl.DateTimeFormat("en-US", { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2024, m - 1, 15)));
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const listed = (xs: string[]) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
const titleOf = (p: IntentionPeriod, s: string) => intentionTitle(intentionRange(p, s));
const sizes: Record<IntentionPeriod, number> = { week: 0, month: 1, quarter: 2, year: 3 };

/** What a page says it is focusing on: words the person typed, or records they linked. */
function focuses(sections: IntentionSection[]): { kind: RepeatKind; text: string; ref?: Ref }[] {
  const out: { kind: RepeatKind; text: string; ref?: Ref }[] = [];
  for (const s of sections) {
    if (s.hidden) continue;
    if (s.type === "theme") out.push({ kind: "theme", text: (s.content as SectionContent["theme"]).word });
    else if (s.type === "priorities") for (const i of (s.content as SectionContent["priorities"]).items) out.push({ kind: "priority", text: i.text || i.ref?.label || "", ...(i.ref && i.ref.kind !== "task" ? { ref: i.ref } : {}) });
    else if (s.type === "list") { const c = s.content as SectionContent["list"], kind = c.prompt === "matters" ? "matters" : c.prompt === "areas" ? "area" : c.prompt === "growth" ? "growth" : null; if (kind) for (const i of c.items) out.push({ kind, text: i.text }); }
    else if (s.type === "aspirations" || s.type === "rituals" || s.type === "bucket") for (const i of (s.content as SectionContent["aspirations"]).items) out.push({ kind: s.type === "aspirations" ? "aspiration" : s.type === "rituals" ? "ritual" : "bucket", text: i.ref.label, ref: i.ref });
  }
  return out.filter((f) => sameWords(f.text));
}
/** Separate times something came up: an entry that contains a smaller one saying the same isn't counted again. */
const spread = (xs: Source[]) => xs.filter((big) => !xs.some((small) => sizes[small.period] < sizes[big.period] && belongsIn(small.period, small.start, intentionRange(big.period, big.start))));

export function repeatsIn(pages: { source: Source; sections: IntentionSection[] }[]): Repeat[] {
  // A typed priority with an aspiration's exact name is the same focus as the linked aspiration.
  const linked = new Map<string, string>(); for (const p of pages) for (const f of focuses(p.sections)) if (f.ref) linked.set(sameWords(f.text), `${f.ref.kind}:${f.ref.id}`);
  const m = new Map<string, Repeat>();
  for (const p of [...pages].sort((a, b) => a.source.start.localeCompare(b.source.start))) for (const f of focuses(p.sections)) {
    const key = f.ref ? `${f.ref.kind}:${f.ref.id}` : linked.get(sameWords(f.text)) ?? `words:${sameWords(f.text)}`, r = m.get(key) ?? { key, label: squash(f.text), kind: f.kind, times: 0, months: [], sources: [] };
    if (f.ref) { r.label = squash(f.text); r.kind = f.kind === "priority" ? f.ref.kind === "aspiration" ? "aspiration" : f.ref.kind === "ritual" ? "ritual" : r.kind : f.kind; }
    if (!r.sources.some((s) => s.id === p.source.id)) r.sources.push(p.source);
    m.set(key, r);
  }
  return [...m.values()].map((r) => { const apart = spread(r.sources); return { ...r, times: apart.length, months: [...new Set(apart.filter((s) => sizes[s.period] < 2).map((s) => Number(periodHome(s.period, s.start).slice(5, 7))))].sort((a, b) => a - b), sources: [...r.sources].reverse() }; })
    .filter((r) => r.times > 1).sort((a, b) => b.times - a.times || b.months.length - a.months.length || a.label.localeCompare(b.label));
}

const answers = (modules: ReflectionModule[], prompts: string[]) => modules.flatMap((m) => { if (m.hidden || m.type !== "guided") return []; const c = m.content as ModuleContent["guided"]; return prompts.includes(c.prompt) ? c.entries.filter((e) => e.text.trim()).map((e) => ({ id: e.id, text: clip(e.text, 240) })) : []; });
const winsOf = (modules: ReflectionModule[]) => modules.flatMap((m) => m.hidden || m.type !== "highlights" ? [] : (m.content as ModuleContent["highlights"]).items.filter((i) => i.text.trim()).map((i) => ({ id: i.id, text: clip(i.text, 200) })));

/** Each area's ratings inside a range. Weekly ratings lead a year; someone who only rates months still sees theirs. */
export function areaTrends(rows: RatingRow[], areas: { id: string; label: string; archived?: boolean }[], r: IntentionRange): AreaTrend[] {
  const year = Number(r.start.slice(0, 4)), y = level10Year(rows, areas.filter((a) => !a.archived).map((a) => a.id), year), lead = y.latest?.period; if (!lead) return [];
  const home = (s: string) => lead === "week" ? weekHome(s) : s, inside = (s: string) => r.period === "year" || (lead !== "year" && home(s) >= r.start && home(s) <= r.end) || (r.period === "week" && s === r.start);
  return areas.flatMap((a) => { const points = (y.areas.find((x) => x.id === a.id)?.points ?? []).filter((p) => inside(p.start)); if (!points.length) return []; const v = points.map((p) => p.value);
    return [{ id: a.id, label: a.label, average: mean(v), count: v.length, first: v[0], last: v[v.length - 1], change: v.length > 1 ? v[v.length - 1] - v[0] : null, low: Math.min(...v), high: Math.max(...v), months: spansOf(points, lead).months }]; });
}
/** Plain observations about ratings, only where there are enough to say so. Never a judgement about goals. */
export function areaPatterns(trends: AreaTrend[], period: IntentionPeriod): { areaId: string; text: string }[] {
  const out: { areaId: string; text: string }[] = [], said = new Set<string>(), say = (t: AreaTrend | undefined, text: (t: AreaTrend) => string) => { if (t && !said.has(t.id)) { said.add(t.id); out.push({ areaId: t.id, text: text(t) }); } };
  const held = trends.filter((t) => t.count >= 3), months = (t: AreaTrend) => t.months.filter((m) => m !== null).length, over = (t: AreaTrend) => period === "year" && months(t) > 1 ? `across ${months(t)} months` : `across ${many(t.count, "rating")}`, span = (t: AreaTrend) => t.low === t.high ? `${t.low}` : `between ${t.low} and ${t.high}`;
  say([...held].filter((t) => t.high <= 4).sort((a, b) => a.average - b.average)[0], (t) => `${t.label} has stayed ${t.low === t.high ? "at " : ""}${span(t)} out of 10 ${over(t)}.`);
  say([...held].filter((t) => (t.change ?? 0) >= 2).sort((a, b) => b.change! - a.change!)[0], (t) => `${t.label} rose from ${t.first} to ${t.last}.`);
  say([...held].filter((t) => (t.change ?? 0) <= -2).sort((a, b) => a.change! - b.change!)[0], (t) => `${t.label} went from ${t.first} to ${t.last}.`);
  say([...held].filter((t) => t.low >= 8).sort((a, b) => b.average - a.average)[0], (t) => `${t.label} has stayed ${t.low === t.high ? "at " : ""}${span(t)} out of 10 ${over(t)}.`);
  return out;
}

export function yearInsights(src: StorySources, r: IntentionRange, o: { today: string; areas: { id: string; label: string; archived?: boolean }[]; /** The aspirations chosen for this year. */ aspirations: Aspiration[]; progressOf: (a: Aspiration) => Progress }): Insights {
  const pages = src.pages.filter((p) => belongsIn(p.period, p.start, r) && pageHasContent(p.sections)).map((p) => ({ sections: p.sections, source: { id: `i:${p.id}`, kind: "intention" as const, period: p.period, start: p.start, when: titleOf(p.period, p.start), text: intentionHeadline(p.sections, 140) || "Your intentions", href: growthHref("intentions", p.period, p.start, "open") } })).sort((a, b) => a.source.start.localeCompare(b.source.start) || sizes[a.source.period] - sizes[b.source.period]);
  const reviews = src.reviews.filter((v) => belongsIn(v.period, v.start, r) && reviewHasWords(v)).map((v) => ({ modules: v.modules, end: v.end, source: { id: `r:${v.id}`, kind: "reflection" as const, period: v.period, start: v.start, when: titleOf(v.period, v.start), text: v.title.trim() || reviewExcerpt(v.modules, 140) || "Your reflection", href: growthHref("reflections", v.period, v.start, "open") } })).sort((a, b) => b.end.localeCompare(a.end) || sizes[a.source.period] - sizes[b.source.period]);
  const repeats = repeatsIn(pages);

  // Focus over time: months across a quarter or year, weeks across a month. Weeks fill in for a month that has no page of its own.
  const slots: { key: string; label: string; period: IntentionPeriod; start: string }[] = r.period === "year" || r.period === "quarter"
    ? Array.from({ length: r.period === "year" ? 12 : 3 }, (_, i) => { const m = Number(r.start.slice(5, 7)) + i, start = `${r.start.slice(0, 4)}-${String(m).padStart(2, "0")}-01`; return { key: start, label: monthName(m), period: "month" as const, start }; })
    : r.period === "month" ? [...new Set([...pages, ...reviews].filter((p) => p.source.period === "week").map((p) => p.source.start))].sort().map((start) => ({ key: start, label: titleOf("week", start).replace(/, \d{4}$/, ""), period: "week" as const, start })) : [];
  const focus = slots.map((s): Focus => ({ key: s.key, label: s.label, own: pages.find((p) => p.source.period === s.period && p.source.start === s.start)?.source ?? null,
    weeks: s.period === "month" ? pages.filter((p) => p.source.period === "week" && belongsIn("week", p.source.start, intentionRange("month", s.start))).map((p) => p.source) : [],
    felt: reviews.find((v) => v.source.period === s.period && v.source.start === s.start)?.source ?? null })).filter((f) => f.own || f.weeks.length || f.felt);

  // The same line written in a week and again in its month is quoted once.
  const quotes = (get: (m: ReflectionModule[]) => { id: string; text: string }[]) => { const seen = new Set<string>(); return reviews.flatMap((v) => get(v.modules).map((e): Quote => ({ id: `${v.source.id}:${e.id}`, text: e.text, from: v.source }))).filter((q) => { const k = sameWords(q.text) || q.text; return seen.has(k) ? false : !!seen.add(k); }); };
  const all = src.pages.filter((p) => pageHasContent(p.sections));
  const carried = quotes((m) => answers(m, ["intentions"])).map((q): Carried => { const next = intentionRange(q.from.period, q.from.start), after = all.filter((p) => p.period === q.from.period && p.start > next.end).sort((a, b) => a.start.localeCompare(b.start))[0], words = sameWords(q.text);
    const near = after && after.start === new Date(Date.parse(`${next.end}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10) ? after : undefined;
    return { ...q, next: near ? { id: `i:${near.id}`, kind: "intention", period: near.period, start: near.start, when: titleOf(near.period, near.start), text: intentionHeadline(near.sections, 120), href: growthHref("intentions", near.period, near.start, "open") } : null, kept: !!near && words.length > 2 && focuses(near.sections).some((f) => sameWords(f.text) === words) }; });
  const learned = [...quotes((m) => answers(m, ["lessons", "growth"]))], wins = quotes(winsOf);

  const story = buildStory(src, r), done = story.filter((i) => i.kind === "milestone" || i.kind === "aspiration" || i.kind === "experience"), count = (k: string) => done.filter((i) => i.kind === k).length, doneCounts = { milestones: count("milestone"), aspirations: count("aspiration"), experiences: count("experience") };
  const areas = areaTrends(src.ratings, o.areas, r), patterns = areaPatterns(areas, r.period), year = Number(r.start.slice(0, 4));
  const ratings = level10History(src.ratings, year).filter((h) => r.period === "year" || (h.period === r.period && h.start === r.start) || (h.period !== "year" && belongsIn(h.period, h.start, r)));
  const toward = o.aspirations.filter((a) => a.status === "active").map((aspiration) => { const p = o.progressOf(aspiration), open = aspiration.milestones.filter((m) => !m.completedOn); return { aspiration, percent: aspiration.showProgress !== false && p.available ? p.percent : null, next: open[0]?.title ?? null, left: open.length }; }).sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1));

  const now = r.end >= o.today && r.start <= o.today, lines: Line[] = [], top = repeats[0], saved = pages.length;
  if (top) lines.push({ id: "focus", text: `“${clip(top.label, 60)}” came up in ${top.times} of your ${saved} intentions${repeats[1] && repeats[1].times === top.times ? `, and so did “${clip(repeats[1].label, 60)}”` : ""}.` });
  else if (pages.length) lines.push({ id: "focus", text: `You set ${many(saved, "intention")}. ${saved === 1 ? "It was" : "The latest was"} “${clip(pages[pages.length - 1].source.text, 80)}”.` });
  const got = [doneCounts.aspirations && `achieved ${many(doneCounts.aspirations, "aspiration")}`, doneCounts.milestones && `reached ${many(doneCounts.milestones, "milestone")}`, doneCounts.experiences && `lived ${many(doneCounts.experiences, "Bucket List experience")}`].filter(Boolean) as string[];
  if (got.length) lines.push({ id: "done", text: `You ${listed(got)}.` });
  if (patterns.length) lines.push({ id: "areas", text: patterns.slice(0, 2).map((p) => p.text).join(" ") });
  else if (areas.length) { const best = [...areas].sort((a, b) => b.average - a.average)[0]; lines.push({ id: "areas", text: areas.length > 1 && areas.some((a) => a.average !== best.average) ? `${best.label} is your highest-rated area, averaging ${best.average} out of 10.` : `You rated ${many(areas.length, "life area")}.` }); }
  if (learned.length) lines.push({ id: "learned", text: `You wrote: “${clip(learned[0].text, 110)}”` });
  if (now && toward.length) lines.push({ id: "toward", text: `${many(toward.length, "aspiration")} ${toward.length === 1 ? "is" : "are"} still under way.` });
  return { range: r, intentions: pages.map((p) => p.source), reflections: reviews.map((v) => v.source), repeats, focus, learned, wins, carried, done, doneCounts, areas, patterns, ratings, toward, lines, story };
}
/** The months a range has reached, without ratings: said out loud, so a gap is never mistaken for a score. */
export function unratedMonths(ratings: HistoryEntry[], r: IntentionRange, today: string): string[] {
  if (r.period !== "year" && r.period !== "quarter") return [];
  const have = new Set(ratings.filter((h) => h.period !== "year").map((h) => (h.period === "week" ? weekHome(h.start) : h.start).slice(0, 7))), first = Number(r.start.slice(5, 7)), y = r.start.slice(0, 4);
  return Array.from({ length: r.period === "year" ? 12 : 3 }, (_, i) => first + i).filter((m) => { const k = `${y}-${String(m).padStart(2, "0")}`; return k <= today.slice(0, 7) && !have.has(k); }).map((m) => monthName(m, "short"));
}
export const repeatWhere = (r: Repeat) => { const n = (p: IntentionPeriod) => r.sources.filter((s) => s.period === p).length; return listed(([["week", "weekly"], ["month", "monthly"], ["quarter", "quarterly"], ["year", "yearly"]] as const).filter(([p]) => n(p)).map(([p, w]) => `${n(p)} ${w}`)) + (r.sources.length === 1 ? " intention" : " intentions"); };
/** "Your Year in Motion" while a year is being lived (or is still ahead); "Your Year in Review" once it's over. */
export const yearTitle = (year: number, today: string) => year < Number(today.slice(0, 4)) ? "Your Year in Review" : "Your Year in Motion";
