/** Life Atlas → Overview: a year's numbers, counted from the records other sections own. Pure; nothing is stored. */
import type { Aspiration } from "../aspirations/models";
import { inLens, type Priority } from "../aspirations/atlas";
import type { Progress } from "../aspirations/progress";
import type { BucketEntry } from "../bucket-list/models";
import type { VisionBoard } from "../vision-boards/model";
import type { Review } from "../reflections/persistence";
import { reviewHasWords } from "../reflections/model";
import { homeYear } from "./story";

export type YearInMotion = {
  aspirations: Aspiration[]; /** The average of every aspiration that can be measured; null when none can. */ percent: number | null; measured: number;
  milestones: { done: number; /** The next step of each aspiration under way. */ inProgress: number; upcoming: number };
};
export function yearInMotion(all: Aspiration[], priorities: Priority[], year: number, progressOf: (a: Aspiration) => Progress): YearInMotion {
  const aspirations = all.filter((a) => a.status !== "archived" && inLens(a, { kind: "year", year }, priorities));
  const measurable = aspirations.filter((a) => a.status === "completed" || (a.showProgress !== false && a.planningStyle !== "practice" && a.planningStyle !== "exploration" && progressOf(a).available && progressOf(a).percent !== null));
  const steps = aspirations.map((a) => { const open = a.milestones.filter((m) => !m.completedOn).length, live = a.status === "active" && open > 0; return { done: a.milestones.length - open, now: live ? 1 : 0, later: a.status === "completed" ? 0 : open - (live ? 1 : 0) }; });
  const sum = (k: "done" | "now" | "later") => steps.reduce((n, s) => n + s[k], 0);
  return { aspirations, measured: measurable.length, percent: measurable.length ? Math.round(measurable.reduce((n, a) => n + (a.status === "completed" ? 100 : progressOf(a).percent!), 0) / measurable.length) : null,
    milestones: { done: sum("done"), inProgress: sum("now"), upcoming: sum("later") } };
}
/** Boards for a year: dated inside it, or named for it. Undated boards belong to every year, so they aren't counted. */
export const boardsInYear = (boards: Pick<VisionBoard, "title" | "period" | "periodStart">[], year: number) => boards.filter((b) => b.periodStart ? b.periodStart.startsWith(String(year)) : new RegExp(`(^|\\D)${year}(\\D|$)`).test(b.title)).length;
/** Dreams aimed at a year, or lived in it. */
export const dreamsInYear = (dreams: BucketEntry[], year: number) => { const mine = dreams.filter((d) => !d.archivedAt && (d.status === "completed" ? d.completedOn?.startsWith(String(year)) : d.targetYear === year)); return { total: mine.length, done: mine.filter((d) => d.status === "completed").length }; };
export const reviewsInYear = (reviews: Review[], year: number) => reviews.filter((r) => homeYear(r.period, r.start) === year && reviewHasWords(r)).length;
/** From Friday, a week without a reflection earns one gentle line. */
export const weekNearlyOver = (today: string, end: string) => { const left = Math.round((Date.parse(end) - Date.parse(today)) / 86_400_000); return left >= 0 && left <= 2; };
/** The Space made for a year: named for it, or holding that year's Life Atlas. */
export function yearSpace<T extends { id: string; title: string }>(spaces: T[], year: number, linked: string[]): T | undefined {
  const named = spaces.filter((s) => new RegExp(`(^|\\D)${year}(\\D|$)`).test(s.title));
  return named.find((s) => /year ahead/i.test(s.title)) ?? spaces.find((s) => linked.includes(s.id)) ?? undefined;
}
