/**
 * Your Story (Life Atlas): what a week, month, quarter or year held, in order, from records that already exist. Pure.
 * Each line links to its own record, which stays the only copy. Nothing is scored, summarised by AI or made up.
 */
import type { Aspiration, AspirationUpdate } from "../aspirations/models";
import type { BucketEntry } from "../bucket-list/models";
import { belongsIn, intentionRange, intentionTitle, periodHome, type IntentionPeriod, type IntentionRange } from "../intentions/periods";
import { intentionDetail, intentionHeadline, pageHasContent } from "../intentions/model";
import type { IntentionPage } from "../intentions/persistence";
import { layoutById, reviewExcerpt, reviewHasWords, reviewSummary } from "../reflections/model";
import type { Review } from "../reflections/persistence";
import { noteIsEmpty, weeklyNote } from "../reflections/weekly-notes";
import type { RatingRow } from "../reflections/level10";
import { aspirationHref, growthHref } from "../envision";

export type StoryKind = "intention" | "reflection" | "milestone" | "aspiration" | "experience" | "progress";
export const storyKinds: { id: StoryKind; label: string; one: string; many: string; glyph: string; tone: number }[] = [
  { id: "intention", label: "Intentions", one: "intention", many: "intentions", glyph: "seedling", tone: 3 },
  { id: "reflection", label: "Reflections", one: "reflection", many: "reflections", glyph: "quill", tone: 7 },
  { id: "milestone", label: "Milestones", one: "milestone", many: "milestones", glyph: "milestone", tone: 1 },
  { id: "aspiration", label: "Achieved", one: "aspiration achieved", many: "aspirations achieved", glyph: "trophy", tone: 4 },
  { id: "experience", label: "Experiences", one: "experience", many: "experiences", glyph: "map", tone: 2 },
  { id: "progress", label: "Progress", one: "progress note", many: "progress notes", glyph: "trend", tone: 5 },
];
export const storyKind = (id: StoryKind) => storyKinds.find((k) => k.id === id)!;
export type StoryItem = { id: string; kind: StoryKind; /** Where it sits in time. */ date: string; when: string; title: string; text?: string; notes?: { label: string; text: string }[]; meta?: string; href: string };
export type StorySources = { pages: IntentionPage[]; reviews: Review[]; ratings: RatingRow[]; aspirations: Aspiration[]; updates: AspirationUpdate[]; dreams: BucketEntry[] };

const day = (d: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const clip = (t: string, max = 220) => { const x = t.replace(/\s+/g, " ").trim(); return x.length > max ? `${x.slice(0, max - 1).trimEnd()}…` : x; };
const titleFor = (period: IntentionPeriod, start: string) => intentionTitle(intentionRange(period, start));
const inside = (d: string | null | undefined, r: IntentionRange): d is string => !!d && d >= r.start && d <= r.end;

/** Newest first. A reflection sits at the end of its period and an intention at the start, as they were lived. */
export function buildStory(src: StorySources, r: IntentionRange): StoryItem[] {
  const out: StoryItem[] = [];
  for (const p of src.pages) if (belongsIn(p.period, p.start, r) && pageHasContent(p.sections)) {
    const text = intentionDetail(p.sections);
    out.push({ id: `i:${p.id}`, kind: "intention", date: p.start < r.start ? r.start : p.start, when: titleFor(p.period, p.start), title: intentionHeadline(p.sections) || "Your intentions", ...(text ? { text } : {}), href: growthHref("intentions", p.period, p.start, "open") });
  }
  for (const v of src.reviews) if (belongsIn(v.period, v.start, r) && reviewHasWords(v)) {
    const note = v.period === "week" ? weeklyNote(v.modules) : null, rated = src.ratings.filter((x) => x.period === v.period && x.start === v.start);
    const title = v.title.trim() || layoutById(v.layout)?.name || "Reflection", excerpt = note && !noteIsEmpty(note) ? "" : reviewExcerpt(v.modules, 220);
    out.push({ id: `r:${v.id}`, kind: "reflection", date: v.end > r.end ? r.end : v.end, when: titleFor(v.period, v.start), title,
      ...(excerpt && excerpt !== title ? { text: excerpt } : {}),
      ...(note && !noteIsEmpty(note) ? { notes: ([["Win", note.win], ["Memory", note.memory], ["Gratitude", note.gratitude]] as const).filter(([, t]) => t.trim()).map(([label, t]) => ({ label, text: clip(t, 160) })) } : {}),
      meta: [reviewSummary(v.modules), rated.length ? `Level 10 average ${Math.round(rated.reduce((n, x) => n + x.rating, 0) / rated.length * 10) / 10}` : ""].filter(Boolean).join(" · "), href: growthHref("reflections", v.period, v.start, "open") });
  }
  const known = new Map(src.aspirations.map((a) => [a.id, a]));
  for (const a of src.aspirations) {
    for (const m of a.milestones) if (inside(m.completedOn, r)) out.push({ id: `m:${a.id}:${m.id}`, kind: "milestone", date: m.completedOn, when: day(m.completedOn), title: m.title, meta: a.title, href: aspirationHref(a.id) });
    if (a.status === "completed" && inside(a.completedOn, r)) out.push({ id: `a:${a.id}`, kind: "aspiration", date: a.completedOn, when: day(a.completedOn), title: a.title, ...(a.completion?.meaningful || a.reflection ? { text: clip(a.completion?.meaningful || a.reflection || "") } : {}), href: aspirationHref(a.id) });
  }
  // A finished milestone already has its own line, so its automatic journal entry isn't repeated.
  for (const u of src.updates) { const a = known.get(u.aspirationId); if (!a || u.milestoneId || !inside(u.recordedOn, r) || (!u.note?.trim() && u.value === null)) continue;
    const amount = u.value === null ? "" : `${u.value}${a.progressKind === "manual" ? "%" : a.unit ? ` ${a.unit}` : ""}`;
    out.push({ id: `u:${u.id}`, kind: "progress", date: u.recordedOn, when: day(u.recordedOn), title: u.note?.trim() ? clip(u.note) : amount, meta: [a.title, u.note?.trim() ? amount : ""].filter(Boolean).join(" · "), href: aspirationHref(a.id) }); }
  for (const d of src.dreams) if (d.status === "completed" && inside(d.completedOn, r)) { const text = d.completion.story || d.completion.memory;
    out.push({ id: `b:${d.id}`, kind: "experience", date: d.completedOn, when: day(d.completedOn), title: d.title, ...(text ? { text: clip(text) } : {}), ...(d.completion.location ? { meta: d.completion.location } : {}), href: "/envision?view=bucket" }); }
  const rank: Record<StoryKind, number> = { reflection: 0, aspiration: 1, milestone: 2, experience: 3, progress: 4, intention: 5 };
  return out.sort((a, b) => b.date.localeCompare(a.date) || rank[a.kind] - rank[b.kind] || a.title.localeCompare(b.title));
}
/** The kinds a story holds, with how many of each. */
export const storyCounts = (items: StoryItem[]) => storyKinds.map((k) => ({ ...k, count: items.filter((i) => i.kind === k.id).length })).filter((k) => k.count);
/** Month headings for a quarter or a year; a week or month reads straight through. */
export function storyChapters(items: StoryItem[], period: IntentionPeriod): { key: string; label: string; items: StoryItem[] }[] {
  if (period === "week" || period === "month") return items.length ? [{ key: "all", label: "", items }] : [];
  const m = new Map<string, StoryItem[]>(); for (const i of items) m.set(i.date.slice(0, 7), [...(m.get(i.date.slice(0, 7)) ?? []), i]);
  return [...m].map(([key, xs]) => ({ key, label: new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(new Date(`${key}-15T12:00:00Z`)), items: xs }));
}
/** The days to read so that weeks crossing the edges are found too. */
export const storySpan = (r: IntentionRange) => ({ from: intentionRange("week", r.start).start, to: r.end });
export const homeYear = (period: IntentionPeriod, start: string) => Number(periodHome(period, start).slice(0, 4));
