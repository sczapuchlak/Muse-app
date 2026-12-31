import type { JSONContent } from "@tiptap/react";
import { cardIsEmpty, docText, presetOf, roleOf, safeHref, type CardData, type CardField, type CardFieldType, type CardPart, type HeadingData, type ImagesData, type LinkData, type ListBlock, type NoteData, type SpaceCover, type SpaceImage, type WidgetData } from "./blocks";
import { DEFAULT_COLUMNS, boardColumns, recordsFor, tableColumns, valueFor } from "./widgets";
import { pageOf, type ListItem, type ListSection, type MuseList, type SpacePage } from "./model";
import { NAME, collectionOf, columnsOf, fieldNamed, heldRows, onlyPlaced, rowsOf } from "./collections";
import type { Paint } from "../planner-customization";

/**
 * Read-only sharing: the one place that decides what a visitor may receive. DENY BY DEFAULT: every object is rebuilt
 * from an explicit list of keys, so a new field, block kind, card part or note mark stays private until it's added
 * here on purpose. Ids are renamed (p1, s1, b1…), and photo paths are swapped for sealed links by `photo`, so no
 * database id, storage path or owner id ever leaves the server.
 */
export type ShareScope = { pageId: string | null; includeSubpages: boolean; showCosts: boolean };
export type ShareSource = { list: MuseList; pages: SpacePage[]; sections: ListSection[]; blocks: ListBlock[]; items: ListItem[]; /** Is this item done today? (repeating items need their history) */ done: (i: ListItem) => boolean };
export type ShareOptions = { /** Turn a stored photo into something a visitor may load. */ photo: (path: string) => string; /** Muse's own addresses: links back into the private app are removed. */ ownHosts?: string[] };
export type SharedItem = { id: string; blockId: string | null; sectionId: string | null; pageId: string | null; title: string; done: boolean };
export type SharedSpace = {
  list: MuseList; /** The page the link opens (null = the space's main page). */ root: string | null; pages: SpacePage[]; sections: ListSection[]; blocks: ListBlock[]; items: SharedItem[];
};
/** What was kept back, in words the owner sees before making a link. Never sent to a visitor. */
export type Withheld = { privateFields: string[]; costs: number; notes: number; mirrors: number; pages: string[]; other: number };

/* ---------- Private and cost fields ---------- */

const PRIVATE = /confirm|\bpnr\b|locator|^\s*(booking|reservation)\s*$|(booking|reservation|record|ticket|policy|account|passport|licen[cs]e|loyalty|member(ship)?|flyer|card)\s*(ref|reference|number|no\b|#|code|id\b)|booking ref|\bseats?\b|(door|gate|access|entry|alarm|lock ?box|key|security|pin)[ -]?code|lock ?box|pass ?(code|word|port)|\bpin\b|wi-?fi|\bssn\b|social security/i;
/** Kept off shared links: what the person marked Private, and (unless they marked it Shareable) details that usually are. */
export function isPrivateField(f: Pick<CardField, "id" | "label" | "sensitive">): boolean {
  if (typeof f.sensitive === "boolean") return f.sensitive;
  return PRIVATE.test(f.label) || /^(confirmation|seat|seats)$/.test(f.id);
}
/** Words that mean money in a label, for plain fields and table columns with no money type to go by. */
const COST_WORDS = /\b(costs?|prices?|total|subtotal|budget|amount|paid|spent|fees?|deposit|balance|owed|rent|salary|income)\b|[$€£¥]/i;
export const isCostField = (f: Pick<CardField, "id" | "type" | "role" | "label">) => f.type === "money" || f.role === "cost" || roleOf(f) === "cost" || (["text", "longtext", "number"].includes(f.type) && COST_WORDS.test(f.label));

/**
 * A photo's own address in storage, exactly as Muse writes it: owner/holder/id.ext (or .thumb.ext). Saved data is only
 * text, so anything else ("..", "?", another folder) is refused: this path is later read with the server's key.
 */
const PHOTO_PATH = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f-]{36}(?:\.thumb)?\.(?:webp|jpe?g|png|gif)$/;
export const isPhotoPath = (path: unknown, owner?: string): path is string => typeof path === "string" && PHOTO_PATH.test(path) && (owner === undefined || path.startsWith(`${owner}/`));

/* ---------- Which pages ---------- */

/** The pages a link opens, or null when it opens nothing (its page is gone, or kept out of links). */
export function sharedPages(pages: SpacePage[], scope: ShareScope): { root: string | null; ids: Set<string | null> } | null {
  const byId = new Map(pages.map((p) => [p.id, p]));
  // A page kept out of links keeps everything under it out too.
  const hidden = (id: string): boolean => { const seen = new Set<string>(); let cur = byId.get(id); while (cur && !seen.has(cur.id)) { if (cur.shareHidden) return true; seen.add(cur.id); cur = cur.parentId ? byId.get(cur.parentId) : undefined; } return false; };
  const under = (id: string, top: string) => { const seen = new Set<string>(); let cur = byId.get(id); while (cur && !seen.has(cur.id)) { if (cur.id === top) return true; seen.add(cur.id); cur = cur.parentId ? byId.get(cur.parentId) : undefined; } return false; };
  if (scope.pageId === null) return { root: null, ids: new Set<string | null>([null, ...(scope.includeSubpages ? pages.filter((p) => !hidden(p.id)).map((p) => p.id) : [])]) };
  if (!byId.has(scope.pageId) || hidden(scope.pageId)) return null;
  return { root: scope.pageId, ids: new Set<string | null>([scope.pageId, ...(scope.includeSubpages ? pages.filter((p) => under(p.id, scope.pageId!) && !hidden(p.id)).map((p) => p.id) : [])]) };
}

/* ---------- Writing ---------- */

const NODES: Record<string, string[]> = { doc: [], paragraph: [], text: [], heading: ["level"], bulletList: [], orderedList: ["start"], listItem: [], blockquote: [], codeBlock: [], hardBreak: [], horizontalRule: [],
  taskList: [], taskItem: ["checked"], table: [], tableRow: [], tableHeader: ["colspan", "rowspan"], tableCell: ["colspan", "rowspan"] };
const MARKS: Record<string, string[]> = { bold: [], italic: [], underline: [], strike: [], code: [], museTone: ["tone"], museGlow: ["tone"], link: ["href"] };
const plain = (v: unknown) => typeof v === "number" || typeof v === "boolean" || (typeof v === "string" && /^[\w-]{1,40}$/.test(v));
const keep = (attrs: unknown, keys: string[]) => { const o = (attrs ?? {}) as Record<string, unknown>, out: Record<string, unknown> = {}; for (const k of keys) if (plain(o[k])) out[k] = o[k]; return Object.keys(out).length ? { attrs: out } : {}; };

function publicHref(raw: unknown, own: string[]): string | null {
  const href = typeof raw === "string" ? safeHref(raw) : null; if (!href) return null;
  try { const h = new URL(href).hostname.toLowerCase(); return own.some((o) => h === o) ? null : href; } catch { return null; }
}
function cleanDoc(n: JSONContent, own: string[], depth = 0): JSONContent | null {
  if (!n || typeof n !== "object" || typeof n.type !== "string" || !Object.hasOwn(NODES, n.type) || depth > 40) return null;
  if (n.type === "text") {
    if (typeof n.text !== "string" || !n.text) return null;
    const marks = (Array.isArray(n.marks) ? n.marks : []).flatMap((m) => {
      if (!m || typeof m.type !== "string" || !Object.hasOwn(MARKS, m.type)) return [];
      if (m.type === "link") { const href = publicHref(m.attrs?.href, own); return href ? [{ type: "link", attrs: { href } }] : []; }
      return [{ type: m.type, ...keep(m.attrs, MARKS[m.type]) }];
    });
    return { type: "text", text: n.text, ...(marks.length ? { marks } : {}) };
  }
  const content = (Array.isArray(n.content) ? n.content : []).map((c) => cleanDoc(c, own, depth + 1)).filter((c): c is JSONContent => !!c);
  return { type: n.type, ...keep(n.attrs, NODES[n.type]), ...(content.length ? { content } : {}) };
}

/* ---------- The filter ---------- */

const FIELD_TYPES = new Set<CardFieldType>(["text", "longtext", "date", "time", "number", "money", "url", "choice", "checkbox", "rating", "tags", "location", "phone", "email"]);

export function shareSnapshot(src: ShareSource, scope: ShareScope, opts: ShareOptions): { shared: SharedSpace; withheld: Withheld } | null {
  const { list } = src;
  if (list.archivedAt || list.isTemplate) return null;
  const open = sharedPages(src.pages, scope); if (!open) return null;
  const own = (opts.ownHosts ?? []).map((h) => h.toLowerCase());
  const withheld: Withheld = { privateFields: [], costs: 0, notes: 0, mirrors: 0, pages: [], other: 0 };
  // What's in a section is on that section's page, whatever the row itself says (older apps don't fill in the page).
  const sectionPage = new Map(src.sections.filter((s) => s.listId === list.id).map((s) => [s.id, pageOf(s)]));
  const pageFor = (x: { pageId?: string | null; sectionId?: string | null }): string | null | undefined => x.sectionId ? sectionPage.get(x.sectionId) : pageOf(x);
  const on = (x: { pageId?: string | null; sectionId?: string | null }) => { const p = pageFor(x); return p !== undefined && open.ids.has(p); };

  // New names for everything: a visitor never sees a database id.
  const names = new Map<string, string>(), counts = new Map<string, number>();
  const rename = (prefix: string, id: string) => { const k = `${prefix}:${id}`, known = names.get(k); if (known) return known; const n = (counts.get(prefix) ?? 0) + 1; counts.set(prefix, n); names.set(k, `${prefix}${n}`); return `${prefix}${n}`; };
  const pid = (id: string | null) => id === null ? null : rename("p", id);

  const image = (im: SpaceImage | undefined): SpaceImage | undefined => im && isPhotoPath(im.path) && isPhotoPath(im.thumbnailPath) ? { id: rename("i", im.id), path: opts.photo(im.path), thumbnailPath: opts.photo(im.thumbnailPath), width: Number(im.width) || 0, height: Number(im.height) || 0, mime: "", ...(im.caption ? { caption: im.caption } : {}) } : undefined;
  const images = (xs: SpaceImage[] | undefined) => (xs ?? []).map(image).filter((x): x is SpaceImage => !!x);
  const cover = (c: SpaceCover | null | undefined): SpaceCover | null => { const im = image(c?.image); return c && im ? { image: im, focus: c.focus } : null; };
  const paint = (p: Paint | null | undefined) => p ? structuredClone(p) : null;
  const doc = (d: JSONContent | undefined) => { const c = d ? cleanDoc(d, own) : null; return c?.type === "doc" && (docText(c).trim() || JSON.stringify(c).includes('"table"')) ? c : undefined; };
  const headKeys = (d: { icon?: string; head?: NoteData["head"] }) => ({ ...(d.icon ? { icon: d.icon } : {}), ...(d.head ? { head: d.head } : {}) });

  const part = (p: CardPart): CardPart | null => {
    const base = { id: rename("x", p.id), ...(p.width ? { width: p.width } : {}), ...(p.title ? { title: p.title } : {}) };
    switch (p.kind) {
      case "text": { const d = doc(p.doc); return d ? { ...base, kind: "text", doc: d } : null; }
      case "table": {
        const columns = p.columns.filter((c) => {
          if (isPrivateField({ id: "", label: c.label })) { if (!withheld.privateFields.includes(c.label)) withheld.privateFields.push(c.label); return false; }
          if (!scope.showCosts && COST_WORDS.test(c.label)) { withheld.costs++; return false; }
          return true;
        });
        return columns.length ? { ...base, kind: "table", columns: columns.map((c) => ({ id: c.id, label: c.label })), rows: p.rows.map((r) => ({ id: r.id, cells: Object.fromEntries(columns.map((c) => [c.id, String(r.cells[c.id] ?? "")])) })) } : null;
      }
      case "checklist": return { ...base, kind: "checklist", items: p.items.map((i) => ({ id: i.id, text: i.text, done: i.done })) };
      case "gallery": { const g = images(p.images); return g.length ? { ...base, kind: "gallery", images: g } : null; }
      case "compare": return p.columns.some((c) => c.items.some((i) => i.text.trim())) ? { ...base, kind: "compare", columns: p.columns.map((c) => ({ id: c.id, label: c.label, ...(c.paint ? { paint: structuredClone(c.paint) } : {}), items: c.items.filter((i) => i.text.trim()).map((i) => ({ id: i.id, text: i.text })) })) } : null;
      default: return null;
    }
  };
  const card = (c: CardData): CardData => {
    const fields = c.fields.flatMap((f): CardField[] => {
      const value = String(f.value ?? "").trim(); if (!value) return [];
      if (!FIELD_TYPES.has(f.type)) { withheld.other++; return []; }
      if (isPrivateField(f)) { if (!withheld.privateFields.includes(f.label)) withheld.privateFields.push(f.label); return []; }
      if (!scope.showCosts && isCostField(f)) { withheld.costs++; return []; }
      if (f.type === "url" && !publicHref(value, own)) { withheld.other++; return []; }
      return [{ id: f.id, label: f.label, type: f.type, value: f.value, ...(f.width ? { width: f.width } : {}), ...(f.role ? { role: f.role } : {}), ...(f.colors ? { colors: structuredClone(f.colors) } : {}) }];
    });
    const ids = new Set(fields.map((f) => f.id)), im = image(c.image), parts = (c.parts ?? []).map(part).filter((p): p is CardPart => !!p);
    return { preset: presetOf(c.preset).id, title: c.title, fields, ...(im ? { image: im } : {}), ...headKeys(c), ...(c.display ? { display: c.display } : {}), ...(parts.length ? { parts } : {}),
      ...(c.preview ? { preview: c.preview.filter((id) => ids.has(id)) } : {}), ...(c.aside && ids.has(c.aside) ? { aside: c.aside } : {}), ...(c.look ? { look: structuredClone(c.look) } : {}), ...(c.template ? { template: { id: "t", name: c.template.name } } : {}) };
  };

  // Rows go wherever a widget that shows them is open, whichever page they're kept on (a trip shown on a shared
  // Travel page may live on the overview), and only there: a row on an open page whose widget is private stays private.
  const space = src.blocks.filter((b) => b.listId === list.id), held = heldRows(space), sets = new Map<string, string>();
  for (const b of space) if (b.kind === "widget" && on(b)) { const w = b.data as WidgetData; if (w.type === "collection" && w.collection) sets.set(w.collection, rename("c", w.collection)); }
  const openRows = space.filter((b) => held.has(b.id) && sets.has(collectionOf(b)!));
  // Cards first: mirrors and widgets may only ever point at a card that is itself shared.
  const mine = onlyPlaced(space, space).filter(on), cards = new Map<string, CardData>();
  for (const b of mine) if (b.kind === "card") { const c = card(b.data as CardData); if (!cardIsEmpty(c)) cards.set(b.id, c); }
  for (const b of openRows) { const { collection, ...rest } = b.data as CardData, c = card(rest as CardData); if (!cardIsEmpty(c)) cards.set(b.id, { ...c, collection: sets.get(collection!)! }); }
  const frame = (b: ListBlock) => ({ id: rename("b", b.id), listId: "space", pageId: pid(pageFor(b) ?? null), sectionId: b.sectionId ? rename("s", b.sectionId) : null, position: b.position, width: b.width, createdAt: "", updatedAt: "" });
  const blocks: ListBlock[] = [];
  for (const b of mine) {
    if (b.kind === "widget") continue;
    const base = frame(b);
    switch (b.kind) {
      case "card": { const c = cards.get(b.id); if (c) blocks.push({ ...base, kind: "card", data: c }); break; }
      case "mirror": { const has = !!b.sourceId && cards.has(b.sourceId); if (!has) withheld.mirrors++; blocks.push({ ...base, kind: "mirror", sourceId: has ? rename("b", b.sourceId!) : null, data: {} }); break; }
      case "note": { const d = b.data as NoteData, body = doc(d.doc); if (body || d.title) blocks.push({ ...base, kind: "note", data: { ...(d.title ? { title: d.title } : {}), ...headKeys(d), ...(body ? { doc: body } : {}) } }); break; }
      case "images": { const d = b.data as ImagesData, xs = images(d.images); if (xs.length) blocks.push({ ...base, kind: "images", data: { ...(d.title ? { title: d.title } : {}), ...headKeys(d), images: xs } }); break; }
      case "link": { const d = b.data as LinkData, url = publicHref(d.url, own), im = image(d.image); if (url) blocks.push({ ...base, kind: "link", data: { url, ...(d.title ? { title: d.title } : {}), ...(d.note ? { note: d.note } : {}), ...(im ? { image: im } : {}) } }); else withheld.other++; break; }
      case "heading": { const d = b.data as HeadingData; blocks.push({ ...base, kind: "heading", data: { text: d.text, style: d.style } }); break; }
      case "checklist": { const d = b.data as { title?: string; icon?: string; head?: NoteData["head"] }; blocks.push({ ...base, kind: "checklist", data: { ...(d.title ? { title: d.title } : {}), ...headKeys(d) } }); break; }
      default: withheld.other++;
    }
  }
  // A row kept on a page that isn't shared arrives as if on the page that shows it, so that page is never named.
  const showing = (c: string) => pageFor(mine.find((b) => b.kind === "widget" && (b.data as WidgetData).collection === c)!) ?? null;
  for (const b of openRows) { const c = cards.get(b.id); if (c) blocks.push({ ...frame(b), ...(on(b) ? {} : { pageId: pid(showing(collectionOf(b)!)), sectionId: null }), kind: "card", data: c }); }
  // A board may have taken its columns from a card that isn't shared: only ones in use, or Muse's own, go out.
  const laneShown = (recs: ReturnType<typeof recordsFor>, label: string) => { const l = label.toLowerCase(); return DEFAULT_COLUMNS.some((d) => d.toLowerCase() === l) || recs.some((r) => valueFor(r.data, "status").toLowerCase() === l); };
  // Widgets are worked out from the filtered cards only, so nothing hidden can show up in a total, a column or a date.
  const cardsOnly = blocks.slice();
  for (const b of mine) {
    if (b.kind !== "widget") continue;
    const w = b.data as WidgetData; if (w.type === "budget" && !scope.showCosts) { withheld.costs++; continue; }
    // Weekly highlights are Reflections, and connected cards are Envision's own records: neither is ever shared from here.
    if (!["itinerary", "budget", "countdown", "table", "board", "collection"].includes(w.type)) { withheld.other++; continue; }
    if (w.type === "collection") {
      const raw = rowsOf(space, list.id, w.collection), rows = cardsOnly.filter((x) => collectionOf(x) === sets.get(w.collection ?? "")).sort((x, y) => x.position - y.position); if (!rows.length) continue;
      const all = columnsOf(raw, w).filter((c) => c.key !== NAME), fields = all.filter((c) => c.type === "dates" || c.type === "duration" || rows.some((x) => fieldNamed(x.data as CardData, c.key))).map((c) => c.key), to = w.page && open.ids.has(w.page) ? pid(w.page) : null;
      blocks.push({ ...frame(b), kind: "widget", data: { type: "collection", collection: sets.get(w.collection!)!, ...(w.title ? { title: w.title } : {}), ...headKeys(w), ...(w.view ? { view: w.view } : {}), ...(w.numbered ? { numbered: true } : {}), ...(w.noun ? { noun: w.noun } : {}), ...(w.nameLabel ? { nameLabel: w.nameLabel } : {}), ...(fields.length ? { fields } : {}), ...(to ? { page: to, ...(w.pageLabel ? { pageLabel: w.pageLabel } : {}) } : {}) } });
      continue;
    }
    const base = frame(b), recs = recordsFor(cardsOnly, base, w.scope), known = new Set(recs.map((r) => r.id));
    blocks.push({ ...base, kind: "widget", data: { type: w.type, ...(w.title ? { title: w.title } : {}), ...headKeys(w), ...(w.scope === "space" ? { scope: "space" as const } : {}),
      ...(w.type === "board" ? { columns: boardColumns(recs, w.columns).filter((c) => laneShown(recs, c.label)).map((c) => ({ id: c.id, label: c.label, ...(c.paint ? { paint: structuredClone(c.paint) } : {}) })), order: (w.order ?? []).filter((id) => cards.has(id)).map((id) => rename("b", id)).filter((id) => known.has(id)) } : {}),
      ...(w.type === "table" ? { fields: tableColumns(recs, w.fields).filter((l) => recs.some((r) => r.data.fields.some((f) => f.label.toLowerCase() === l.toLowerCase()))) } : {}),
      ...(w.type === "countdown" && w.target ? { target: w.target } : {}), ...(w.type === "budget" && w.budget ? { budget: w.budget } : {}) } });
  }

  const root = open.root ? src.pages.find((p) => p.id === open.root)! : null;
  const pages = src.pages.filter((p) => p.listId === list.id && open.ids.has(p.id)).map((p): SpacePage => ({ id: pid(p.id)!, listId: "space", parentId: p.id === open.root ? null : pid(p.parentId), title: p.title, icon: p.icon, description: p.description, cover: cover(p.cover), paint: paint(p.paint), position: p.position, createdAt: "", updatedAt: "" }));
  withheld.pages = src.pages.filter((p) => p.listId === list.id && !open.ids.has(p.id)).map((p) => p.title);
  const sections = src.sections.filter((s) => s.listId === list.id && on(s)).map((s): ListSection => ({ id: rename("s", s.id), listId: "space", pageId: pid(pageOf(s)), title: s.title, description: s.description ?? null, icon: s.icon, accent: s.accent, position: s.position, collapsed: s.collapsed, ...(s.opensMonth ? { opensMonth: s.opensMonth } : {}), ...(s.width ? { width: s.width } : {}) }));
  const items = src.items.filter((i) => i.listId === list.id && on(i)).sort((a, b) => a.position - b.position).map((i): SharedItem => { if (i.notes?.trim()) withheld.notes++; return { id: rename("t", i.id), blockId: i.blockId ? rename("b", i.blockId) : null, sectionId: i.sectionId ? rename("s", i.sectionId) : null, pageId: pid(pageFor(i) ?? null), title: i.title, done: src.done(i) }; });
  // A page link says nothing about the space around it: only its colours.
  const shared: MuseList = { id: "space", title: root ? root.title : list.title, description: root ? null : list.description, icon: root ? root.icon : list.icon, accent: list.accent, preset: "project", isTemplate: false, pinned: false, archivedAt: null,
    startDate: root ? null : list.startDate, endDate: root ? null : list.endDate, fields: [], tableView: false, columns: list.columns, itemGroup: "section", itemSort: "manual", showInDaily: false, showInAgenda: false, aspirationId: null,
    cover: root ? null : cover(list.cover), paint: paint(list.paint), scene: root ? null : list.scene ?? null, sectionTiles: list.sectionTiles ?? null, pageView: list.pageView ?? null, pageTiles: list.pageTiles ?? null, pagesTitle: root ? null : list.pagesTitle ?? null, folderId: null, homeTitle: root ? null : list.homeTitle ?? null, position: 0, createdAt: "", updatedAt: "" };
  return { shared: { list: shared, root: pid(open.root), pages, sections, blocks, items }, withheld };
}
