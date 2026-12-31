/** Spaces `connect` widgets: which Vision Boards belong to a year. Pure. */
import type { VisionBoard } from "../vision-boards/model";
type Board = Pick<VisionBoard, "id" | "title" | "period" | "periodStart">;
/** Boards already made for a year: the one its Life Atlas uses first, then boards dated to that year, then ones named for it. */
export function boardsForYear<T extends Board>(boards: T[], year: number, atlasBoard?: string | null): T[] {
  const rank = (b: Board) => b.id === atlasBoard ? 0 : b.period === "year" && b.periodStart?.startsWith(String(year)) ? 1 : new RegExp(`(^|\\D)${year}(\\D|$)`).test(b.title) ? 2 : 9;
  return boards.filter((b) => rank(b) < 9).sort((a, b) => rank(a) - rank(b));
}
export const boardHref = (id: string) => `/envision?view=vision-boards&board=${id}`;
export const atlasHref = (year: number) => `/envision?view=aspirations&year=${year}`;
export const reflectionHref = (week: string) => `/envision?view=reflections&period=week&date=${week}&entry=open`;
