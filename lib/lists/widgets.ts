import { moneyNumber, presetOf, roleOf, type BoardColumn, type CardData, type CardField, type FieldRole, type ListBlock, type WidgetData } from "./blocks";

/**
 * Spaces 2.0 widgets and mirrors, as pure functions (web and native share them). A widget never stores card values: it
 * reads the cards in its scope through their field roles (date, end, time, cost, status, location, person), so an edit
 * to a card, or to any mirror of it, shows in every widget at once.
 */

/** One card record as widgets see it: `id` is the original card's block id, `shownAt` every block that shows it. */
export type Rec = { id: string; data: CardData; listId: string; pageId: string | null; shownAt: string[] };
const pageOf = (b: { pageId?: string | null }) => b.pageId ?? null;

/** The original card behind a block (itself, or a mirror's source). Null when a mirror's original is gone. */
export function originalOf(blocks: ListBlock[], b: ListBlock): ListBlock | null {
  if (b.kind === "card") return b;
  if (b.kind === "mirror" && b.sourceId) { const s = blocks.find((x) => x.id === b.sourceId); return s?.kind === "card" ? s : null; }
  return null;
}
/** Every mirror of a card. */
export const mirrorsOf = (blocks: ListBlock[], cardId: string) => blocks.filter((b) => b.kind === "mirror" && b.sourceId === cardId);

/** The cards a widget reads: on its page, or across its whole space. A card mirrored twice counts once. */
export function recordsFor(blocks: ListBlock[], widget: Pick<ListBlock, "listId" | "pageId">, scope: WidgetData["scope"]): Rec[] {
  const page = pageOf(widget), byId = new Map<string, Rec>();
  const here = blocks.filter((b) => b.listId === widget.listId && (scope === "space" || pageOf(b) === page) && (b.kind === "card" || b.kind === "mirror"))
    .sort((a, b) => (pageOf(a) ?? "").localeCompare(pageOf(b) ?? "") || (a.sectionId ?? "").localeCompare(b.sectionId ?? "") || a.position - b.position);
  for (const b of here) {
    const o = originalOf(blocks, b); if (!o) continue;
    const r = byId.get(o.id);
    if (r) r.shownAt.push(b.id);
    else byId.set(o.id, { id: o.id, data: o.data as CardData, listId: o.listId, pageId: pageOf(o), shownAt: [b.id] });
  }
  return [...byId.values()];
}

/** The field playing a role: one marked for it first, then one whose name and type imply it. */
export function fieldFor(card: CardData, role: FieldRole): CardField | undefined {
  return card.fields.find((f) => f.role === role) ?? card.fields.find((f) => !f.role && roleOf(f) === role);
}
export const valueFor = (card: CardData, role: FieldRole) => fieldFor(card, role)?.value.trim() ?? "";
export const cardName = (card: CardData) => card.title.trim() || card.template?.name || presetOf(card.preset).label;
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

/* ── Itinerary: cards by their date (and end date), in time order ── */
export type Stop = { rec: Rec; day: string; time: string; kind: "start" | "end" | "day" };
export function itinerary(recs: Rec[]) {
  const stops: Stop[] = [];
  let undated = 0;
  for (const r of recs) {
    const start = valueFor(r.data, "date"), end = valueFor(r.data, "end"), time = valueFor(r.data, "time");
    if (!isDay(start)) { undated++; continue; }
    stops.push({ rec: r, day: start, time, kind: isDay(end) && end !== start ? "start" : "day" });
    if (isDay(end) && end > start) stops.push({ rec: r, day: end, time: "", kind: "end" });
  }
  stops.sort((a, b) => a.day.localeCompare(b.day) || (a.time || "99").localeCompare(b.time || "99") || cardName(a.rec.data).localeCompare(cardName(b.rec.data)));
  const days: { day: string; stops: Stop[] }[] = [];
  for (const s of stops) { const last = days[days.length - 1]; if (last?.day === s.day) last.stops.push(s); else days.push({ day: s.day, stops: [s] }); }
  return { days, undated };
}

/* ── Budget: one cost per card (the field marked Cost, or its first amount) ── */
export function budget(recs: Rec[], target?: string) {
  const lines = recs.map((r) => ({ rec: r, amount: moneyNumber(valueFor(r.data, "cost")) })).filter((l) => l.amount !== 0).sort((a, b) => b.amount - a.amount);
  const total = lines.reduce((n, l) => n + l.amount, 0), goal = target ? moneyNumber(target) : 0;
  const groups = new Map<string, number>();
  for (const l of lines) { const k = l.rec.data.template?.name || presetOf(l.rec.data.preset).label; groups.set(k, (groups.get(k) ?? 0) + l.amount); }
  return { lines, total, goal, left: goal ? goal - total : 0, groups: [...groups].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount) };
}

/* ── Countdown: to the widget's own date, or the next dated card ── */
export function countdownTo(recs: Rec[], today: string, target?: string) {
  if (target && isDay(target)) return { day: target, label: "", rec: null as Rec | null, days: daysBetween(today, target) };
  const next = recs.map((r) => ({ r, d: valueFor(r.data, "date") })).filter((x) => isDay(x.d) && x.d >= today).sort((a, b) => a.d.localeCompare(b.d))[0];
  return next ? { day: next.d, label: cardName(next.r.data), rec: next.r, days: daysBetween(today, next.d) } : null;
}
export function daysBetween(a: string, b: string) { return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000); }

/* ── Data table: one row per card, chosen columns by field name ── */
export function tableColumns(recs: Rec[], chosen?: string[]) {
  if (chosen?.length) return chosen;
  const count = new Map<string, number>();
  for (const r of recs) for (const f of r.data.fields) if (f.value.trim() && f.type !== "longtext") count.set(f.label, (count.get(f.label) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([l]) => l);
}
export const cellOf = (card: CardData, label: string) => card.fields.find((f) => f.label.toLowerCase() === label.toLowerCase());
export function sortRecs(recs: Rec[], label: string | null, dir: 1 | -1) {
  if (!label) return recs;
  const key = (r: Rec) => label === "__name" ? cardName(r.data) : cellOf(r.data, label)?.value ?? "";
  const num = (v: string) => /^[\s$€£¥-]*[\d.,]+\s*$/.test(v) ? moneyNumber(v) : NaN;
  return [...recs].sort((a, b) => { const x = key(a), y = key(b); if (!x && y) return 1; if (x && !y) return -1; const nx = num(x), ny = num(y);
    return (Number.isFinite(nx) && Number.isFinite(ny) ? nx - ny : x.localeCompare(y, undefined, { numeric: true })) * dir; });
}

/* ── Project Board: columns are status values; moving a card changes its status field ── */
export const DEFAULT_COLUMNS = ["To do", "In progress", "Done"];
const colId = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "col";
/** The board's columns: its own, or the status choices its cards already use. */
export function boardColumns(recs: Rec[], own?: BoardColumn[]): BoardColumn[] {
  if (own?.length) return own;
  const opts = recs.map((r) => fieldFor(r.data, "status")).find((f) => f?.options?.length)?.options;
  return (opts?.length ? opts : DEFAULT_COLUMNS).slice(0, 12).map((label) => ({ id: colId(label), label }));
}
export const NO_STATUS = "__none";
/** Cards per column, in the board's order (cards it hasn't placed yet go last). A status no column has goes in "No status". */
export function boardLanes(recs: Rec[], columns: BoardColumn[], order: string[] = []) {
  const rank = new Map(order.map((id, i) => [id, i]));
  const sorted = [...recs].sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6));
  const lanes = new Map<string, Rec[]>(columns.map((c) => [c.id, []])), loose: Rec[] = [];
  for (const r of sorted) {
    const v = valueFor(r.data, "status").toLowerCase(), c = columns.find((x) => x.label.toLowerCase() === v);
    if (c) lanes.get(c.id)!.push(r); else loose.push(r);
  }
  return { lanes, loose };
}
/**
 * A card moved to a column: its status field takes the column's label (a card without one gains a Status field, marked
 * as the status role, whose choices are the board's columns). Every other field is untouched.
 */
export function withStatus(card: CardData, label: string, columns: BoardColumn[]): CardData {
  const f = fieldFor(card, "status"), labels = columns.map((c) => c.label);
  if (!f) {
    let id = "status"; while (card.fields.some((x) => x.id === id)) id += "-2";
    return { ...card, fields: [...card.fields, { id, label: "Status", type: "choice", value: label, role: "status", options: labels }] };
  }
  return { ...card, fields: card.fields.map((x) => x.id !== f.id ? x : { ...x, value: label, ...(x.type === "choice" && !(x.options ?? []).includes(label) ? { options: [...(x.options ?? []), label].slice(0, 24) } : {}) }) };
}
/** The board's order after moving `id` to `index` within column `to` (other columns keep their order). */
export function reorder(order: string[], lanes: Map<string, Rec[]>, id: string, to: string, index: number) {
  const ids = (lane: string) => (lanes.get(lane) ?? []).map((r) => r.id).filter((x) => x !== id);
  const target = ids(to); target.splice(Math.max(0, Math.min(index, target.length)), 0, id);
  const out: string[] = [];
  for (const [lane] of lanes) out.push(...(lane === to ? target : ids(lane)));
  for (const x of order) if (!out.includes(x)) out.push(x);
  return out.slice(0, 400);
}
