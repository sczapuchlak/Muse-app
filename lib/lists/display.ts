/**
 * What a page can be grouped and sorted by, and what it actually shows (Dec 30). Pure, shared by web and iPhone.
 *
 * Grouping and sorting only ever rearrange checklist items on screen. Cards, notes, photos and widgets always stay where
 * they are, so no choice can hide them. A saved choice this page can't use is ignored here, never rewritten.
 */
import type { ListBlock } from "./blocks";
import type { ListItem, ListSection, MuseList, SpacePage } from "./model";
import { itemGroups, itemSorts, type ItemGroup, type ItemSort } from "./order";

export type Display = { group: ItemGroup; sort: ItemSort; groups: typeof itemGroups; sorts: typeof itemSorts; /** Items show as a table (the list's own setting). */ table: boolean };

export function displayFor(list: Pick<MuseList, "itemGroup" | "itemSort" | "tableView" | "fields">, items: ListItem[]): Display {
  const table = list.tableView && list.fields.length > 0 && items.length > 0, many = items.length > 1 && !table;
  const repeats = items.some((i) => i.schedule), dated = repeats || items.some((i) => i.dueDate);
  const groups = itemGroups.filter((g) => g.id === "section" || (many && (g.id !== "frequency" || repeats)));
  const sorts = itemSorts.filter((s) => s.id === "manual" || (many && (s.id === "name" || (s.id === "due" ? dated : repeats))));
  const group = groups.some((g) => g.id === list.itemGroup) ? list.itemGroup : "section", sort = sorts.some((s) => s.id === list.itemSort) ? list.itemSort : "manual";
  return { group, sort, groups, sorts, table };
}

/** Everything that isn't a checklist, which a regrouped (or table) page still shows in its own place. */
export const standing = (blocks: ListBlock[]) => blocks.filter((b) => b.kind !== "checklist");
/** Sections still drawn when items are regrouped: any that hold more than checklist items, or nothing at all. */
export function standingSections(sections: ListSection[], blocks: ListBlock[], items: ListItem[]) {
  const rest = standing(blocks);
  return sections.filter((s) => rest.some((b) => b.sectionId === s.id) || !items.some((i) => i.sectionId === s.id));
}

/**
 * The heading over a space's pages: the owner's own words, else a word its page names share ("December Gathering",
 * "January Gathering" → "Gatherings"), else "Pages".
 */
export function pagesHeading(list: Pick<MuseList, "title" | "pagesTitle">, pages: Pick<SpacePage, "title">[]): string {
  if (list.pagesTitle?.trim()) return list.pagesTitle.trim();
  const counts = new Map<string, number>();
  for (const p of pages) for (const w of new Set(p.title.toLowerCase().match(/[a-z]{4,}/g) ?? [])) if (!common.has(w)) counts.set(w.replace(/s$/, ""), (counts.get(w.replace(/s$/, "")) ?? 0) + 1);
  const [word, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  if (n >= 2 && n * 2 >= pages.length) return `${word[0].toUpperCase()}${word.slice(1).replace(/([^aeiou])y$/, "$1ie")}${/(s|x|ch|sh)$/.test(word) ? "es" : "s"}`;
  return /\bcoven\b/i.test(list.title) ? "Gatherings" : "Pages";
}
const common = new Set(["page", "untitled", "with", "from", "copy", "january", "february", "march", "april", "june", "july", "august", "september", "october", "november", "december", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "this", "that", "your", "list", "note", "notes"]);
/** "2 pages", the way every tile and selector counts them: the pages you made, not the overview. */
export const pageCountLabel = (n: number) => `${n} page${n === 1 ? "" : "s"}`;
