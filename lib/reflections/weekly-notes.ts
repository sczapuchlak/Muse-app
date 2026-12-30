/**
 * One Win, One Memory, One Gratitude: a short way into the SAME weekly Reflection, never a second one. A win is that
 * week's highlight, a memory its memory, a gratitude its gratitude entry. What was written in Reflections shows here,
 * and what's written here is in Reflections. Everything else in the review (photos, longer lists, ratings, layout) is
 * left exactly as it was.
 */
import { shiftDate, weekDates } from "../dates";
import { weekHome } from "./level10";
import { newModule, seedModules, type Entry, type HighlightItem, type MemoryItem, type ModuleContent, type ReflectionModule } from "./model";
import type { Review } from "./persistence";

export type WeeklyNote = { win: string; memory: string; gratitude: string };
export type WeeklyKey = keyof WeeklyNote;
export const weeklyPrompts: { key: WeeklyKey; label: string; hint: string; max: number }[] = [
  { key: "win", label: "One Win", hint: "Something I accomplished or felt proud of", max: 400 },
  { key: "memory", label: "One Memory", hint: "Something I want to remember", max: 4000 },
  { key: "gratitude", label: "One Gratitude", hint: "Something I’m thankful for", max: 1000 }];
export const emptyNote = (): WeeklyNote => ({ win: "", memory: "", gratitude: "" });
export const noteIsEmpty = (n: WeeklyNote) => !n.win.trim() && !n.memory.trim() && !n.gratitude.trim();
const SLOT: Record<WeeklyKey, string> = { win: "one-win", memory: "one-memory", gratitude: "one-gratitude" };

/** The section each prompt lives in: the first one on show, else a hidden one that already holds it. */
function home(ms: ReflectionModule[], key: WeeklyKey): number {
  const fits = (m: ReflectionModule) => key === "win" ? m.type === "highlights" : key === "memory" ? m.type === "memories" : m.type === "guided" && (m.content as ModuleContent["guided"]).prompt === "gratitude";
  const shown = ms.findIndex((m) => fits(m) && !m.hidden); return shown >= 0 ? shown : ms.findIndex(fits);
}
type Item = { id: string; text: string; title?: string };
const itemsOf = (m: ReflectionModule): Item[] => m.type === "guided" ? (m.content as ModuleContent["guided"]).entries : (m.content as { items: Item[] }).items;
/** The item a prompt reads and writes: the one it made, else the first with words, else the first there is. */
function slotIn(m: ReflectionModule, key: WeeklyKey): number {
  const xs = itemsOf(m), own = xs.findIndex((x) => x.id === SLOT[key]); if (own >= 0) return own;
  const written = xs.findIndex((x) => x.text.trim() || x.title?.trim()); return written >= 0 ? written : xs.length ? 0 : -1;
}
export function weeklyNote(ms: ReflectionModule[]): WeeklyNote {
  const read = (key: WeeklyKey) => { const i = home(ms, key); if (i < 0) return ""; const x = itemsOf(ms[i])[slotIn(ms[i], key)]; return x ? x.text.trim() ? x.text : x.title ?? "" : ""; };
  return { win: read("win"), memory: read("memory"), gratitude: read("gratitude") };
}
/** How much more that week holds than these three, so the table can say "+2 in Reflections". */
export const moreInReview = (ms: ReflectionModule[]) => ms.reduce((n, m) => n + (["highlights", "memories"].includes(m.type) || (m.type === "guided" && (m.content as ModuleContent["guided"]).prompt === "gratitude") ? Math.max(0, itemsOf(m).filter((x) => x.text.trim() || x.title?.trim()).length - 1) : 0), 0);

export function withWeeklyNote(ms: ReflectionModule[], patch: Partial<WeeklyNote>, makeId: () => string = () => crypto.randomUUID()): ReflectionModule[] {
  let out = [...ms];
  for (const { key, max } of weeklyPrompts) {
    if (patch[key] === undefined || patch[key] === weeklyNote(out)[key]) continue;
    const text = patch[key]!.slice(0, max); let i = home(out, key);
    if (i < 0) { if (!text.trim()) continue; out = [...out, key === "win" ? newModule("highlights", makeId(), { title: "Weekly wins", size: "half" }) : key === "memory" ? newModule("memories", makeId(), { size: "full" }) : newModule("guided", makeId(), { prompt: "gratitude", size: "half" })] as ReflectionModule[]; i = out.length - 1; }
    const m = out[i], xs = itemsOf(m), at = slotIn(m, key);
    if (at < 0 && !text.trim()) continue;
    const fresh: HighlightItem | MemoryItem | Entry = key === "win" ? { id: SLOT.win, text, kind: "win" } : key === "memory" ? { id: SLOT.memory, title: "", text, caption: "", photos: [] } : { id: SLOT.gratitude, text };
    // A memory that only had a name was being shown by its name, so that is what gets edited.
    const byTitle = key === "memory" && at >= 0 && !xs[at].text.trim() && !!xs[at].title?.trim() && text.length <= 120;
    const next = at < 0 ? [...xs, fresh] : xs.map((x, k) => k === at ? { ...x, ...(byTitle ? { title: text } : { text }) } : x);
    out[i] = { ...m, content: m.type === "guided" ? { ...m.content, entries: next } : { ...m.content, items: next } } as ReflectionModule;
  }
  return out;
}

/* ── Weeks ── */
export const weekStart = (date: string) => weekDates(date)[0];
/** The Mondays of a year's weeks (a week belongs to the year that holds most of it, as everywhere in Reflections). */
export function weeksOf(year: number): string[] {
  const out: string[] = []; let d = weekStart(`${year}-01-01`); if (weekHome(d) < `${year}-01-01`) d = shiftDate(d, 7);
  while (weekHome(d) <= `${year}-12-31`) { out.push(d); d = shiftDate(d, 7); }
  return out;
}
/** Where the form starts: this week when it's in that year; otherwise the year's first week (ahead) or last (behind). */
export function openingWeek(year: number, today: string): string {
  const weeks = weeksOf(year), now = weekStart(today); return weeks.includes(now) ? now : now < weeks[0] ? weeks[0] : weeks[weeks.length - 1];
}

/** That week's review with the note written in, ready to save: the one there is, or a new Little Moments page. */
export function reviewWithNote(cur: Review | null, start: string, patch: Partial<WeeklyNote>, makeId: () => string = () => crypto.randomUUID()): Review {
  const base: Review = cur ?? { id: makeId(), period: "week", start, end: shiftDate(start, 6), layout: "little-moments", modules: seedModules("little-moments", makeId), status: "draft", title: "", revision: 0 };
  return { ...base, modules: withWeeklyNote(base.modules, patch, makeId) };
}
