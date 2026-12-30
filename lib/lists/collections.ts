/**
 * Spaces collections (Dec 30): rows people add, edit and reorder in one place and see in several. A row is an ORDINARY
 * card carrying the collection's id, so everything a card can hold (fields, notes, photos, checklists) works in it, and
 * an app that doesn't know collections simply shows the cards. A `collection` widget shows the rows: as a table, as a
 * table with the chosen row's details under it, or as small cards. Any number of widgets, on any page of the space, may
 * show the same rows; there is only ever one copy. Pure: web and native share this.
 */
import { dayLabel, nightsBetween, normalizeData, type CardData, type CardField, type ConnectRef, type ListBlock, type WidgetData } from "./blocks";
import { cardName, fieldFor, type Rec } from "./widgets";

export const collectionOf = (b: Pick<ListBlock, "kind" | "data">) => b.kind === "card" ? (b.data as CardData).collection ?? null : null;
const viewed = (b: ListBlock) => b.kind === "widget" && (b.data as WidgetData).type === "collection" ? (b.data as WidgetData).collection ?? null : null;

/**
 * Rows some widget in their space shows. They don't also sit on the page as loose cards. When a collection's last
 * widget is removed its rows aren't held any more, so they reappear on the page: nothing can get lost out of sight.
 */
export function heldRows(blocks: ListBlock[]): Set<string> {
  const shown = new Set<string>();
  for (const b of blocks) { const c = viewed(b); if (c) shown.add(`${b.listId}|${c}`); }
  if (!shown.size) return new Set();
  return new Set(blocks.filter((b) => { const c = collectionOf(b); return !!c && shown.has(`${b.listId}|${c}`); }).map((b) => b.id));
}
/** The page's own blocks: everything except rows a widget holds. */
export function onlyPlaced(blocks: ListBlock[], everything: ListBlock[] = blocks): ListBlock[] {
  const held = heldRows(everything); return held.size ? blocks.filter((b) => !held.has(b.id)) : blocks;
}

/** A collection's rows, in the person's order. */
export function rowsOf(blocks: ListBlock[], listId: string, collection: string | undefined): ListBlock[] {
  return collection ? blocks.filter((b) => b.listId === listId && collectionOf(b) === collection).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)) : [];
}
export const recOf = (b: ListBlock): Rec => ({ id: b.id, data: b.data as CardData, listId: b.listId, pageId: b.pageId ?? null, shownAt: [b.id] });
/** The widgets showing a collection, and the other collections in a space (for "Show the same rows as"). */
export const viewsOf = (blocks: ListBlock[], listId: string, collection: string | undefined) => collection ? blocks.filter((b) => b.listId === listId && viewed(b) === collection) : [];
export function collectionsIn(blocks: ListBlock[], listId: string): { id: string; title: string; widget: ListBlock }[] {
  const out = new Map<string, { id: string; title: string; widget: ListBlock }>();
  for (const b of blocks) { const c = b.listId === listId ? viewed(b) : null; if (c && !out.has(c)) out.set(c, { id: c, title: (b.data as WidgetData).title || "Collection", widget: b }); }
  return [...out.values()];
}

/** The row a new collection starts from until the person shapes it. */
export const defaultRow = (): CardData => ({ preset: "info", title: "", fields: [
  { id: "date", label: "Date", type: "date", value: "", role: "date" }, { id: "status", label: "Status", type: "choice", value: "", role: "status", options: ["Idea", "Planning", "Done"] }, { id: "notes", label: "Notes", type: "longtext", value: "" }] });

const rid = () => Math.random().toString(36).slice(2, 10);
/** A card's structure with nothing written in it. */
export function emptyCard(c: CardData): CardData {
  const { image: _photo, ...rest } = structuredClone(c); void _photo;
  return { ...rest, title: "", fields: rest.fields.map(({ ref: _r, ...f }) => { void _r; return { ...f, value: "" }; }),
    ...(rest.parts ? { parts: rest.parts.map((p) => p.kind === "table" ? { ...p, id: rid(), rows: p.rows.slice(0, 1).map(() => ({ id: rid(), cells: {} })) } : p.kind === "checklist" ? { ...p, id: rid(), items: [] } : p.kind === "gallery" ? { ...p, id: rid(), images: [] }
      : p.kind === "compare" ? { ...p, id: rid(), columns: p.columns.map((x) => ({ ...x, items: [] })) } : p.kind === "text" ? { ...p, id: rid(), doc: undefined } : p) } : {}) };
}
/** A new, empty row: shaped like the last one (so a field added to a row carries on), or the collection's own start. */
export function newRow(rows: ListBlock[], w: WidgetData, title = ""): CardData {
  const last = rows[rows.length - 1]?.data as CardData | undefined;
  return { ...emptyCard(last ?? w.row ?? defaultRow()), title, collection: w.collection };
}

/* ── Columns ── */
export const NAME = "__name", DATES = "__dates", DURATION = "__duration";
export type Column = { key: string; label: string; type: CardField["type"] | "name" | "dates" | "duration"; options?: string[] };
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const fieldNamed = (c: CardData, label: string) => c.fields.find((f) => same(f.label, label));
/** Every column a collection could show: its fields, plus Dates and Duration when rows have a start and an end. */
export function allColumns(rows: ListBlock[], w: WidgetData): Column[] {
  const cards = [...(w.row ? [w.row] : []), ...rows.map((r) => r.data as CardData)], out: Column[] = [];
  if (!cards.length) cards.push(defaultRow());
  if (cards.some((c) => fieldFor(c, "date") && fieldFor(c, "end"))) out.push({ key: DATES, label: "Dates", type: "dates" }, { key: DURATION, label: "Duration", type: "duration" });
  for (const c of cards) for (const f of c.fields) { const has = out.find((x) => same(x.key, f.label)); if (!has) out.push({ key: f.label, label: f.label, type: f.type, ...(f.options ? { options: f.options } : {}) }); else if (f.options?.some((o) => !has.options?.includes(o))) has.options = [...new Set([...(has.options ?? []), ...f.options])]; }
  // A "Duration" someone typed is what the Duration column falls back to, not a second column.
  return out.some((x) => x.key === DURATION) ? out.filter((x) => x.key === DURATION || !same(x.label, "Duration")) : out;
}
/** The columns shown: the chosen ones, else the first few short ones. The name always leads. */
export function columnsOf(rows: ListBlock[], w: WidgetData): Column[] {
  const all = allColumns(rows, w), name: Column = { key: NAME, label: w.nameLabel || "Name", type: "name" };
  const chosen = w.fields?.length ? w.fields.map((k) => all.find((c) => same(c.key, k))).filter((c): c is Column => !!c) : all.filter((c) => c.type !== "longtext").slice(0, 4);
  return [name, ...chosen];
}

/** "Mar 3 – 11", "Mar 28 – Apr 4", "Dec 30, 2026 – Jan 2, 2027"; "" when undated. */
export function datesLabel(c: CardData): string {
  const a = fieldFor(c, "date")?.value ?? "", b = fieldFor(c, "end")?.value ?? "";
  const day = (d: string, year = false) => dayLabel(d, { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) });
  if (!a && !b) return ""; if (!a || !b || a === b) return b && !a ? `Until ${day(b)}` : day(a);
  if (a.slice(0, 4) !== b.slice(0, 4)) return `${day(a, true)} – ${day(b, true)}`;
  return a.slice(0, 7) === b.slice(0, 7) ? `${day(a)} – ${Number(b.slice(8))}` : `${day(a)} – ${day(b)}`;
}
/** Worked out from the dates; before there are any, whatever was typed in a "Duration" field ("about a week"). */
export function durationLabel(c: CardData): string {
  const a = fieldFor(c, "date")?.value ?? "", b = fieldFor(c, "end")?.value ?? "";
  if (a && b && b >= a) { const n = nightsBetween(a, b); return n === 0 ? "1 day" : `${n} night${n === 1 ? "" : "s"}`; }
  return fieldNamed(c, "Duration")?.value.trim() ?? "";
}
export const durationIsWorkedOut = (c: CardData) => { const a = fieldFor(c, "date")?.value, b = fieldFor(c, "end")?.value; return !!a && !!b && b >= a; };

/** One cell changed. A row missing that field gains it, shaped like the column. */
export function withCell(c: CardData, col: Column, value: string, ref?: string): CardData {
  if (col.type === "name") return { ...c, title: value.slice(0, 200) };
  const label = col.type === "duration" ? "Duration" : col.key, f = fieldNamed(c, label);
  if (!f) { let id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) || "field"; while (c.fields.some((x) => x.id === id)) id += "-2";
    return { ...c, fields: [...c.fields, { id, label, type: col.type === "duration" || col.type === "dates" ? "text" : col.type, value, ...(col.options ? { options: col.options } : {}), ...(ref ? { ref } : {}) }] }; }
  return { ...c, fields: c.fields.map((x) => { if (x.id !== f.id) return x; const { ref: _old, ...rest } = x; void _old; return { ...rest, value, ...(ref ? { ref } : {}) }; }) };
}
/** Start and end together. A row with no end field gains one, so any dated row can span days. */
export function withDates(c: CardData, start: string, end: string): CardData {
  const a = fieldFor(c, "date"), b = fieldFor(c, "end"), fields = c.fields.map((f) => f.id === a?.id ? { ...f, value: start } : f.id === b?.id ? { ...f, value: end } : f);
  if (!a) fields.push({ id: "start", label: "Start", type: "date", value: start, role: "date" }); if (!b) fields.push({ id: "end", label: "End", type: "date", value: end, role: "end" });
  return { ...c, fields };
}
/** New choices for a column: on every row and on the starting row. A renamed choice takes its rows with it. */
export function withOptions(c: CardData, key: string, options: string[], renamed?: { from: string; to: string }): CardData {
  return { ...c, fields: c.fields.map((f) => !same(f.label, key) || f.type !== "choice" ? f : { ...f, options, ...(renamed && f.value === renamed.from ? { value: renamed.to } : {}),
    ...(f.colors ? { colors: Object.fromEntries(Object.entries(f.colors).map(([k, v]) => [renamed && k === renamed.from ? renamed.to : k, v])) } : {}) }) };
}

/** Moving a row: the rows trade the places they already have, so nothing else on the page shifts. */
export function movedRows(rows: ListBlock[], id: string, to: number): { id: string; position: number }[] {
  const from = rows.findIndex((r) => r.id === id); if (from < 0) return [];
  const slots = rows.map((r) => r.position), next = [...rows], [row] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, row);
  // Places can tie after an older app wrote them: make them distinct again, going up.
  for (let i = 1; i < slots.length; i++) if (slots[i] <= slots[i - 1]) slots[i] = slots[i - 1] + 1;
  return next.map((r, i) => ({ id: r.id, position: slots[i] })).filter((p) => rows.find((r) => r.id === p.id)!.position !== p.position);
}
export function sortRows(rows: ListBlock[], col: Column | null, dir: 1 | -1): ListBlock[] {
  if (!col) return rows;
  const key = (b: ListBlock) => { const c = b.data as CardData; return col.type === "name" ? cardName(c) : col.type === "dates" ? fieldFor(c, "date")?.value ?? "" : col.type === "duration" ? durationLabel(c) : fieldNamed(c, col.key)?.value ?? ""; };
  // Choices sort in their own order (Idea, Planning, Done), everything else by value; empty cells always go last.
  const rank = (v: string) => { const i = col.options?.indexOf(v) ?? -1; return i < 0 ? 999 : i; };
  return [...rows].sort((a, b) => { const x = key(a), y = key(b); if (!x || !y) return x ? -1 : y ? 1 : 0; return (col.type === "choice" ? rank(x) - rank(y) : x.localeCompare(y, undefined, { numeric: true })) * dir; });
}

/* ── Copies ── */
/**
 * Blocks that were just copied (new block ids already given). Rows copied with their widget become a new collection, so
 * the copy never edits the original's rows. A widget copied WITHOUT its rows keeps showing the same rows inside the
 * same space, and starts empty anywhere else. `connect` widgets forget their board unless `keepLinks`.
 */
export function rekey(blocks: ListBlock[], opts: { pages: Map<string, string>; sameSpace: boolean; keepLinks: boolean; id?: () => string }): ListBlock[] {
  const id = opts.id ?? (() => crypto.randomUUID()), names = new Map<string, string>();
  const fresh = (c: string) => names.get(c) ?? (names.set(c, id()), names.get(c)!);
  for (const b of blocks) { const c = collectionOf(b); if (c) fresh(c); }
  return blocks.map((b) => {
    const own = collectionOf(b); if (own) return { ...b, data: { ...b.data, collection: fresh(own) } as CardData };
    if (b.kind !== "widget") return b;
    const w = b.data as WidgetData, { page, ref, ...rest } = w, to = page ? opts.pages.get(page) ?? (opts.sameSpace ? page : undefined) : undefined;
    const link: ConnectRef | undefined = !ref ? undefined : opts.keepLinks ? ref : { kind: ref.kind, ...(ref.year ? { year: ref.year } : {}) };
    return { ...b, data: { ...rest, ...(w.collection ? { collection: names.get(w.collection) ?? (opts.sameSpace ? w.collection : fresh(w.collection)) } : {}), ...(to ? { page: to } : {}), ...(link ? { ref: link } : {}) } as WidgetData };
  });
}
/** "Just the layout": a collection keeps its columns and its starting row, not the rows people wrote. */
export function withoutRows(blocks: ListBlock[]): ListBlock[] {
  const held = heldRows(blocks);
  return blocks.filter((b) => !held.has(b.id)).map((b) => { const c = viewed(b); if (!c || (b.data as WidgetData).row) return b;
    const first = rowsOf(blocks, b.listId, c)[0]; return first ? { ...b, data: { ...b.data, row: rowShape(first.data as CardData) } as WidgetData } : b; });
}
export const rowShape = (c: CardData): CardData => { const { collection: _c, ...rest } = emptyCard(c); void _c; return normalizeData("card", rest) as CardData; };
