/**
 * Mindspace Spaces (Lists evolved): a space's sections hold content blocks. A block is one of a few generic kinds;
 * information cards are ONE reusable record shape (labelled, typed fields) with presets that only choose starting
 * fields, an icon and how the card reads (a route, a stay, a place…). Nothing here is a travel system: no live data.
 */
import type { JSONContent } from "@tiptap/react";
import type { Paint } from "../planner-customization";

export const blockKinds = ["checklist", "note", "images", "link", "heading", "card", "mirror", "widget"] as const;
export type BlockKind = typeof blockKinds[number];
export type BlockWidth = "full" | "half";

/** A private image in the shared board bucket (`<owner>/<block or space id>/<hash>.<ext>`). */
export type SpaceImage = { id: string; path: string; thumbnailPath: string; width: number; height: number; mime: string; caption?: string; alpha?: boolean };
export type CardFieldType = "text" | "longtext" | "date" | "time" | "number" | "money" | "url" | "choice" | "checkbox" | "rating" | "tags" | "location" | "phone" | "email" | "aspiration";
export const cardFieldTypes: CardFieldType[] = ["text", "longtext", "date", "time", "number", "money", "url", "choice", "checkbox", "rating", "tags", "location", "phone", "email", "aspiration"];
/**
 * Spaces 2.0 field roles: what a field MEANS, so widgets can find it on any card (an itinerary reads `date`, a budget
 * reads `cost`, a board reads `status`) without knowing the card's preset. Unset = inferred from the field (roleOf).
 */
export type FieldRole = "date" | "end" | "time" | "location" | "status" | "cost" | "person";
export const fieldRoles: { id: FieldRole; label: string; detail: string }[] = [
  { id: "date", label: "Date", detail: "Itinerary, calendar and timeline" }, { id: "end", label: "End date", detail: "Where a stay or trip ends" },
  { id: "time", label: "Time", detail: "Orders a day" }, { id: "location", label: "Location", detail: "An address or place" },
  { id: "status", label: "Status", detail: "Project board columns and progress" }, { id: "cost", label: "Cost", detail: "Budgets and totals" },
  { id: "person", label: "Person", detail: "Who it's with or for" }];
/**
 * `width` arranges the expanded card: "half" fields pair up side by side; unset keeps the automatic layout.
 * `sensitive` hides the field from shared links (true), or shows one Muse would hide by itself (false; lib/lists/share.ts). `colors` paints status and tag options (any colour or gradient).
 */
export type CardField = { id: string; label: string; type: CardFieldType; value: string; options?: string[]; width?: "half" | "full"; role?: FieldRole; sensitive?: boolean; colors?: Record<string, Paint>; /** The record an `aspiration` field points at; `value` is only its name when linked. Life Atlas owns the record. */ ref?: string };
export type CardShape = "route" | "stay" | "place" | "item" | "measure" | "event" | "info";
export type CardPreset = "flight" | "transit" | "stay" | "place" | "reservation" | "shopping" | "gift" | "measurement" | "info";

/**
 * Dec 30: every tile shares one header (components/lists/TileHead.tsx): an icon and a name. That's the default; `head`
 * is the person's own choice for one tile, and `icon` a Muse icon, an emoji, an illustration or "none".
 */
export type HeadStyle = "standard" | "plain" | "large" | "none";
export const headStyles: { id: HeadStyle; label: string; detail: string }[] = [
  { id: "standard", label: "Icon + name", detail: "The same as every other tile" },
  { id: "plain", label: "Name only", detail: "No icon" },
  { id: "large", label: "Large title", detail: "The name in Muse's editorial lettering" },
  { id: "none", label: "Hidden", detail: "Just what's inside" },
];
/** The header choices to keep: the default is simply absent, so everything stays alike until someone changes it. */
const headData = (d: Record<string, unknown>): { icon?: string; head?: HeadStyle } => ({ ...(validIcon(d.icon) ? { icon: d.icon } : {}), ...(d.head === "plain" || d.head === "large" || d.head === "none" ? { head: d.head } : {}) });
export type ChecklistData = { title?: string; icon?: string; head?: HeadStyle };
export type NoteData = { title?: string; icon?: string; head?: HeadStyle; doc?: JSONContent; text?: string };
export type ImagesData = { title?: string; icon?: string; head?: HeadStyle; images: SpaceImage[] };
export type LinkData = { url: string; title?: string; note?: string; image?: SpaceImage };
export type HeadingData = { text: string; style: "title" | "text" | "divider" };
export type CardDisplay = "card" | "collapsible" | "row";
export const cardDisplays: { id: CardDisplay; label: string; detail: string }[] = [
  { id: "card", label: "Full card", detail: "Every field, always" },
  { id: "collapsible", label: "Collapsible", detail: "Preview fields; expand for the rest" },
  { id: "row", label: "Compact row", detail: "One line; expand for the rest" }];
export const PREVIEW_MAX = 6;
/**
 * One information card. `fields` are this card's own snapshot (a template never rewrites them). `display` shows it as a
 * full card, a collapsible card or a compact row (same record); `preview` lists, in order, the fields shown while
 * collapsed (empty = sensible ones for the card's shape). `template` is a reference with a
 * name snapshot, kept only so the card can say where it came from.
 */
/**
 * How a card looks (all optional; unset = the theme's card). Background and border are independent paints from Muse's
 * shared paint picker (theme colour, custom colour or gradient). `strength` softens the background (a callout tint).
 */
export type CardLook = { preset?: LookPreset; bg?: Paint; strength?: number; border?: Paint; placement?: "left" | "full" | "none"; iconBg?: Paint; title?: "standard" | "editorial" };
export const lookPresets = ["minimal", "callout", "outline", "gradient", "editorial"] as const;
export type LookPreset = typeof lookPresets[number];
export type CardData = { preset: CardPreset; title: string; fields: CardField[]; /** Spaces 2.0 body parts (rich text, tables, checklists, galleries) below the fields. */ parts?: CardPart[]; image?: SpaceImage; icon?: string; head?: HeadStyle; display?: CardDisplay; preview?: string[]; /** A field shown on the right of the header (date, time, price…). */ aside?: string; look?: CardLook; template?: { id: string; name: string };
  /** The collection it is a row of (lib/lists/collections.ts). A row is an ordinary card, shown by that collection's widgets instead of on the page. */ collection?: string };
/** A reusable card structure the person saved (Spaces → My templates): field definitions without values. */
export type CardTemplate = { id: string; name: string; preset: CardPreset; icon: string | null; fields: Omit<CardField, "value">[]; display: CardDisplay; preview: string[]; aside: string | null; look: CardLook | null; /** Spaces 2.0: starting body parts (no photos, nothing ticked). */ parts?: CardPart[]; position: number; createdAt: string; updatedAt: string };
/** Icons a card or card template can wear (the one gradient-tile style). */
export const cardIcons = ["info", "home", "key", "plane", "compass", "map-pin", "calendar", "shopping", "gift", "columns", "utensils", "gem", "heart", "sparkle", "checklist", "quill", "camera", "palette", "wallet", "receipt", "music", "film", "leaf", "briefcase"] as const;
/**
 * Spaces 2.0: a card is header + fields + body. The body holds parts in any order, each full or half width. A table here
 * is a small grid of text cells inside one card (not the data-table widget, which lists many cards).
 */
export type TableCol = { id: string; label: string };
export type TableRow = { id: string; cells: Record<string, string> };
export type CardPart =
  | { id: string; kind: "text"; width?: BlockWidth; title?: string; doc?: JSONContent }
  | { id: string; kind: "table"; width?: BlockWidth; title?: string; columns: TableCol[]; rows: TableRow[] }
  | { id: string; kind: "checklist"; width?: BlockWidth; title?: string; items: { id: string; text: string; done: boolean }[] }
  | { id: string; kind: "gallery"; width?: BlockWidth; title?: string; images: SpaceImage[] }
  | { id: string; kind: "compare"; width?: BlockWidth; title?: string; columns: CompareCol[] };
/** One side of a side-by-side comparison (In / Out, Pros / Cons): its own heading, colour and lines. */
export type CompareCol = { id: string; label: string; paint?: Paint; items: { id: string; text: string }[] };
export const PART_LIMITS = { parts: 12, columns: 8, rows: 60, cell: 500, items: 60, compare: 4 } as const;
/** A mirror shows another card (`ListBlock.sourceId`); it keeps no card data of its own. */
export type MirrorData = Record<string, never>;
/**
 * `collection` shows its own rows (ordinary cards) as a table, tiles or a table with the chosen row's details under it.
 * `weekly` is a short entry form over the weekly Reflections, and `connect` a live look at a Vision Board or a Life
 * Atlas year: both read records that belong to Envision and keep nothing of theirs here.
 */
export const widgetTypes = ["itinerary", "budget", "countdown", "table", "board", "collection", "weekly", "connect"] as const;
export type WidgetType = typeof widgetTypes[number];
export type CollectionView = "table" | "detail" | "tiles";
export const collectionViews: { id: CollectionView; label: string; detail: string }[] = [
  { id: "table", label: "Table", detail: "One line each, edited in place" },
  { id: "detail", label: "Table + details", detail: "Pick a row to see everything about it underneath" },
  { id: "tiles", label: "Small cards", detail: "Compact cards you open to read" }];
/** What a `connect` widget points at. `name` is a snapshot, shown only if the record can't be read. */
export type ConnectRef = { kind: "vision-board" | "life-atlas"; id?: string; name?: string; year?: number };
/** A Project Board column: its label is the status value cards in it carry. */
export type BoardColumn = { id: string; label: string; paint?: Paint };
/**
 * A widget reads the cards around it by their field roles and stores only its own settings: which cards (this page or
 * the whole space), board columns and order, table columns, a budget target, a countdown date. Never card values.
 */
export type WidgetData = { type: WidgetType; title?: string; icon?: string; head?: HeadStyle; scope?: "page" | "space"; columns?: BoardColumn[]; order?: string[]; fields?: string[]; target?: string; budget?: string;
  /** Collections: which rows, how they show, and the empty row a new one starts from. */ collection?: string; view?: CollectionView; numbered?: boolean; /** An entry form above the rows. */ form?: boolean; row?: CardData; /** What one row is called ("trip"). */ noun?: string; /** The first column's heading ("Destination"). */ nameLabel?: string;
  /** A page with the full version, and what its link says. */ page?: string; pageLabel?: string;
  /** `connect`: the Envision record shown. */ ref?: ConnectRef; /** `weekly`: the year whose weeks are listed. */ year?: number };
export type BlockData = ChecklistData | NoteData | ImagesData | LinkData | HeadingData | CardData | MirrorData | WidgetData;

export type ListBlock = {
  id: string; listId: string; /** Spaces 2.0: the page it's on (null = main page). Undefined on an older database. */ pageId?: string | null; sectionId: string | null; kind: BlockKind;
  /** A mirror's original card. */ sourceId?: string | null; position: number; width: BlockWidth; data: BlockData;
  createdAt: string; updatedAt: string;
  /** A checklist shown for older items that were written before blocks existed; it becomes real when arranged. */
  virtual?: boolean;
};
export type SpaceCover = { image: SpaceImage; /** Vertical framing, 0 (top) to 100 (bottom). */ focus: number };

export const BLOCK_LIMITS = { noteJson: 200000, fieldValue: 1000, longValue: 4000, fieldLabel: 40, fields: 24, images: 40, caption: 300, url: 2048, title: 200, heading: 500 } as const;

type PresetField = { id: string; label: string; type: CardFieldType; placeholder?: string; options?: string[] };
export type PresetDef = { id: CardPreset; label: string; add: string; icon: string; tone: number; shape: CardShape; titleLabel: string; titlePlaceholder: string; fields: PresetField[]; width: BlockWidth; detail: string };

/** Card presets: starting fields only. Every card can rename, remove or add fields afterwards. */
export const cardPresets: PresetDef[] = [
  { id: "flight", label: "Flight", add: "Flight", icon: "plane", tone: 2, shape: "route", width: "half", detail: "Route, times, airline, confirmation", titleLabel: "Label", titlePlaceholder: "Whose flight, or a nickname", fields: [
    { id: "from", label: "From", type: "text", placeholder: "LAX" }, { id: "fromPlace", label: "From city", type: "text", placeholder: "Los Angeles" },
    { id: "to", label: "To", type: "text", placeholder: "CDG" }, { id: "toPlace", label: "To city", type: "text", placeholder: "Paris" },
    { id: "date", label: "Date", type: "date" }, { id: "departs", label: "Departs", type: "time" }, { id: "arrives", label: "Arrives", type: "time" },
    { id: "carrier", label: "Airline & flight", type: "text", placeholder: "Delta DL 8725" }, { id: "confirmation", label: "Confirmation", type: "text" },
    { id: "seat", label: "Seat", type: "text" }, { id: "cost", label: "Cost", type: "money" }, { id: "notes", label: "Notes", type: "longtext" }] },
  { id: "transit", label: "Transportation", add: "Ride", icon: "compass", tone: 5, shape: "route", width: "half", detail: "Any ride from A to B", titleLabel: "Label", titlePlaceholder: "Eurostar, the night bus…", fields: [
    { id: "from", label: "From", type: "text", placeholder: "London" }, { id: "fromPlace", label: "From detail", type: "text", placeholder: "Victoria Coach Station" },
    { id: "to", label: "To", type: "text", placeholder: "Cardiff" }, { id: "toPlace", label: "To detail", type: "text", placeholder: "Central Station" },
    { id: "date", label: "Date", type: "date" }, { id: "departs", label: "Departs", type: "time" }, { id: "arrives", label: "Arrives", type: "time" },
    { id: "carrier", label: "Carrier", type: "text", placeholder: "National Express" }, { id: "confirmation", label: "Confirmation", type: "text" },
    { id: "cost", label: "Cost", type: "money" }, { id: "notes", label: "Notes", type: "longtext" }] },
  { id: "stay", label: "Accommodation", add: "Stay", icon: "key", tone: 4, shape: "stay", width: "half", detail: "Hotel, hostel, rental, a friend's sofa", titleLabel: "Name", titlePlaceholder: "The Z Hotel Bath", fields: [
    { id: "address", label: "Address", type: "text" }, { id: "checkin", label: "Check-in", type: "date" }, { id: "checkout", label: "Check-out", type: "date" },
    { id: "confirmation", label: "Confirmation", type: "text" }, { id: "cost", label: "Cost", type: "money" }, { id: "link", label: "Link", type: "url" }, { id: "notes", label: "Notes", type: "longtext" }] },
  { id: "place", label: "Place", add: "Place", icon: "map-pin", tone: 1, shape: "place", width: "half", detail: "Somewhere to see, eat or wander", titleLabel: "Name", titlePlaceholder: "Sky Garden", fields: [
    { id: "about", label: "About", type: "longtext", placeholder: "Why it's on the list" }, { id: "address", label: "Address", type: "text" },
    { id: "when", label: "When", type: "date" }, { id: "link", label: "Link", type: "url" }] },
  { id: "reservation", label: "Reservation", add: "Reservation", icon: "calendar", tone: 3, shape: "event", width: "half", detail: "A table, tickets, a tour, an appointment", titleLabel: "What", titlePlaceholder: "Dinner at Dishoom", fields: [
    { id: "date", label: "Date", type: "date" }, { id: "time", label: "Time", type: "time" }, { id: "address", label: "Where", type: "text" },
    { id: "confirmation", label: "Confirmation", type: "text" }, { id: "cost", label: "Cost", type: "money" }, { id: "link", label: "Link", type: "url" }, { id: "notes", label: "Notes", type: "longtext" }] },
  { id: "shopping", label: "Shopping item", add: "Shopping item", icon: "shopping", tone: 6, shape: "item", width: "half", detail: "A product to buy, with price and status", titleLabel: "Product", titlePlaceholder: "Rattan floor lamp", fields: [
    { id: "price", label: "Price", type: "money" }, { id: "status", label: "Status", type: "choice", options: ["Idea", "To buy", "Ordered", "Bought"] },
    { id: "store", label: "Store", type: "text" }, { id: "link", label: "Link", type: "url" }, { id: "notes", label: "Notes", type: "longtext" }] },
  { id: "gift", label: "Gift idea", add: "Gift idea", icon: "gift", tone: 1, shape: "item", width: "half", detail: "Who it's for, price and status", titleLabel: "Gift", titlePlaceholder: "Silk pillowcase", fields: [
    { id: "for", label: "For", type: "text" }, { id: "price", label: "Price", type: "money" }, { id: "status", label: "Status", type: "choice", options: ["Idea", "Bought", "Wrapped", "Given"] },
    { id: "link", label: "Link", type: "url" }, { id: "notes", label: "Notes", type: "longtext" }] },
  { id: "measurement", label: "Measurement", add: "Measurement", icon: "columns", tone: 7, shape: "measure", width: "half", detail: "Room, wall or furniture sizes", titleLabel: "What", titlePlaceholder: "Living room window", fields: [
    { id: "width", label: "Width", type: "text", placeholder: "84 in" }, { id: "height", label: "Height", type: "text", placeholder: "60 in" },
    { id: "depth", label: "Depth", type: "text" }, { id: "notes", label: "Notes", type: "longtext" }] },
  { id: "info", label: "Custom card", add: "Card", icon: "info", tone: 8, shape: "info", width: "half", detail: "Build a card with your own fields and layout", titleLabel: "Title", titlePlaceholder: "Wi-Fi & door codes", fields: [
    { id: "detail", label: "Detail", type: "text" }, { id: "notes", label: "Notes", type: "longtext" }] },
];
export const presetOf = (id: string | undefined) => cardPresets.find((p) => p.id === id) ?? cardPresets[cardPresets.length - 1];

export function newCard(preset: CardPreset, title = ""): CardData {
  const p = presetOf(preset);
  return { preset: p.id, title, fields: p.fields.map((f) => ({ id: f.id, label: f.label, type: f.type, value: "", ...(f.options ? { options: f.options } : {}) })) };
}
export const placeholderFor = (preset: CardPreset, fieldId: string) => presetOf(preset).fields.find((f) => f.id === fieldId)?.placeholder;
export const fieldValue = (card: CardData, id: string) => card.fields.find((f) => f.id === id)?.value?.trim() ?? "";
/** A card that has nothing written in it yet reads as an invitation to fill it in. */
export const cardIsEmpty = (card: CardData) => !card.title.trim() && card.fields.every((f) => !f.value.trim()) && !card.image && !card.parts?.length;

export function blockFromRow(r: Record<string, unknown>): ListBlock {
  const kind = (blockKinds as readonly string[]).includes(String(r.kind)) ? r.kind as BlockKind : "note";
  return { id: String(r.id), listId: String(r.list_id), ...("page_id" in r ? { pageId: (r.page_id as string) ?? null } : {}), sectionId: (r.section_id as string) ?? null, ...(r.source_block_id ? { sourceId: String(r.source_block_id) } : {}), kind, position: Number(r.position ?? 0), width: r.width === "half" ? "half" : "full",
    data: normalizeData(kind, r.data), createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? "") };
}
/** Defensive: whatever is stored, the screen gets a well-formed payload for the kind. */
export function normalizeData(kind: BlockKind, raw: unknown): BlockData {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => typeof v === "string" ? v.slice(0, max) : "";
  const img = (v: unknown): SpaceImage | undefined => { const o = v as SpaceImage; return o && typeof o === "object" && typeof o.path === "string" && typeof o.thumbnailPath === "string" ? o : undefined; };
  switch (kind) {
    case "checklist": return { title: str(d.title, BLOCK_LIMITS.title) || undefined, ...headData(d) };
    case "note": return { title: str(d.title, BLOCK_LIMITS.title) || undefined, ...headData(d), doc: d.doc && typeof d.doc === "object" && (d.doc as JSONContent).type === "doc" ? d.doc as JSONContent : undefined, text: str(d.text, 20000) };
    case "images": return { title: str(d.title, BLOCK_LIMITS.title) || undefined, ...headData(d), images: Array.isArray(d.images) ? d.images.map(img).filter((x): x is SpaceImage => !!x).slice(0, BLOCK_LIMITS.images) : [] };
    case "link": return { url: safeHref(str(d.url, BLOCK_LIMITS.url)) ?? "", title: str(d.title, BLOCK_LIMITS.title) || undefined, note: str(d.note, BLOCK_LIMITS.longValue) || undefined, image: img(d.image) };
    case "heading": return { text: str(d.text, BLOCK_LIMITS.heading), style: d.style === "text" || d.style === "divider" ? d.style : "title" };
    case "mirror": return {};
    case "widget": return normalizeWidget(d);
    case "card": {
      const preset = presetOf(typeof d.preset === "string" ? d.preset : "info").id;
      // Forward compatible (Spaces 2.0): keys and field types this version doesn't know are KEPT, so an older app
      // editing a newer card never strips what it can't show (an unknown type reads as text but is saved as it was).
      const fields = Array.isArray(d.fields) ? (d.fields as CardField[]).filter((f) => f && typeof f.id === "string").slice(0, BLOCK_LIMITS.fields).map((f) => ({ ...f, id: f.id.slice(0, 40), label: str(f.label, BLOCK_LIMITS.fieldLabel) || "Detail",
        type: (cardFieldTypes.includes(f.type) || (typeof f.type === "string" && /^[a-z]{2,20}$/.test(f.type)) ? f.type : "text") as CardFieldType, value: str(f.value, f.type === "longtext" ? BLOCK_LIMITS.longValue : BLOCK_LIMITS.fieldValue),
        ...(Array.isArray(f.options) ? { options: f.options.filter((o) => typeof o === "string").slice(0, 24).map((o) => o.slice(0, 40)) } : {}),
        ...(f.width === "half" || f.width === "full" ? { width: f.width } : {}),
        ...(typeof f.ref === "string" ? { ref: f.ref.slice(0, 60) } : {}),
        ...(fieldRoles.some((r) => r.id === f.role) ? { role: f.role } : {}), ...(typeof f.sensitive === "boolean" ? { sensitive: f.sensitive } : {}),
        ...(f.colors && typeof f.colors === "object" ? { colors: Object.fromEntries(Object.entries(f.colors).map(([k, v]) => [k.slice(0, 40), validPaint(v)]).filter((e): e is [string, Paint] => !!e[1]).slice(0, 24)) } : {}) })) : newCard(preset).fields;
      const ids = new Set(fields.map((f) => f.id)), t = d.template as CardData["template"];
      const known = new Set(["preset", "title", "fields", "image", "icon", "head", "aside", "look", "display", "preview", "template", "parts", "collection"]);
      const extra = Object.fromEntries(Object.entries(d).filter(([k]) => !known.has(k)));
      return { ...extra, preset, title: str(d.title, BLOCK_LIMITS.title), fields, image: img(d.image),
        ...(Array.isArray(d.parts) ? { parts: (d.parts as unknown[]).map((x) => validPart(x, img)).filter((x): x is CardPart => !!x).slice(0, PART_LIMITS.parts) } : {}),
        ...headData(d),
        ...(typeof d.aside === "string" && ids.has(d.aside) ? { aside: d.aside } : {}),
        ...(validLook(d.look) ? { look: validLook(d.look)! } : {}),
        ...(d.display === "row" || d.display === "collapsible" ? { display: d.display as CardDisplay } : {}),
        ...(Array.isArray(d.preview) ? { preview: [...new Set((d.preview as unknown[]).filter((x): x is string => typeof x === "string" && ids.has(x)))].slice(0, PREVIEW_MAX) } : {}),
        ...(t && typeof t.id === "string" ? { template: { id: t.id, name: str(t.name, 80) } } : {}),
        ...(isKey(d.collection) ? { collection: d.collection } : {}) };
    }
  }
}

function normalizeWidget(d: Record<string, unknown>): WidgetData {
  const s = (v: unknown, max: number) => typeof v === "string" ? v.slice(0, max) : "";
  // Like cards: a widget or setting from a newer version is kept as it is, so an older app can't strip it by saving.
  const type = typeof d.type === "string" && /^[a-z]{2,20}$/.test(d.type) ? d.type as WidgetType : "table";
  const extra = Object.fromEntries(Object.entries(d).filter(([k]) => !WIDGET_KEYS.has(k)));
  const columns = Array.isArray(d.columns) ? (d.columns as BoardColumn[]).filter((c) => c && typeof c.id === "string" && typeof c.label === "string" && c.label.trim()).slice(0, 12)
    .map((c) => ({ id: c.id.slice(0, 40), label: c.label.trim().slice(0, 40), ...(validPaint(c.paint) ? { paint: validPaint(c.paint)! } : {}) })) : undefined;
  const ref = d.ref as ConnectRef | undefined, yr = (v: unknown) => Number.isInteger(v) && (v as number) > 1900 && (v as number) < 2200;
  return { ...extra, type, ...(s(d.title, 120) ? { title: s(d.title, 120) } : {}), ...headData(d), ...(d.scope === "space" ? { scope: "space" as const } : {}),
    ...(columns?.length ? { columns } : {}),
    ...(Array.isArray(d.order) ? { order: (d.order as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 400) } : {}),
    ...(Array.isArray(d.fields) ? { fields: (d.fields as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 8).map((x) => x.slice(0, 40)) } : {}),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(s(d.target, 10)) ? { target: s(d.target, 10) } : {}),
    ...(s(d.budget, 20) ? { budget: s(d.budget, 20) } : {}),
    ...(isKey(d.collection) ? { collection: d.collection } : {}), ...(d.view === "detail" || d.view === "tiles" ? { view: d.view } : {}), ...(d.numbered === true ? { numbered: true } : {}), ...(d.form === true ? { form: true } : {}),
    ...(d.row && typeof d.row === "object" ? { row: normalizeData("card", d.row) as CardData } : {}), ...(s(d.noun, 30) ? { noun: s(d.noun, 30) } : {}), ...(s(d.nameLabel, 40) ? { nameLabel: s(d.nameLabel, 40) } : {}),
    ...(isKey(d.page) ? { page: d.page } : {}), ...(s(d.pageLabel, 60) ? { pageLabel: s(d.pageLabel, 60) } : {}), ...(yr(d.year) ? { year: d.year as number } : {}),
    ...(ref && typeof ref === "object" && (ref.kind === "vision-board" || ref.kind === "life-atlas") ? { ref: { kind: ref.kind, ...(isKey(ref.id) ? { id: ref.id } : {}), ...(s(ref.name, 120) ? { name: s(ref.name, 120) } : {}), ...(yr(ref.year) ? { year: ref.year } : {}) } } : {}) };
}
const WIDGET_KEYS = new Set(["type", "title", "icon", "head", "scope", "columns", "order", "fields", "target", "budget", "collection", "view", "numbered", "form", "row", "noun", "nameLabel", "page", "pageLabel", "ref", "year"]);
const isKey = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9:_-]{1,60}$/.test(v);

/** One body part, well formed (unknown kinds are dropped by this version's reader, never by an older one: see above). */
function validPart(raw: unknown, img: (v: unknown) => SpaceImage | undefined): CardPart | null {
  const o = raw as Record<string, unknown>; if (!o || typeof o !== "object" || typeof o.id !== "string") return null;
  const base = { id: o.id.slice(0, 40), ...(o.width === "half" || o.width === "full" ? { width: o.width as BlockWidth } : {}), ...(typeof o.title === "string" && o.title.trim() ? { title: o.title.slice(0, BLOCK_LIMITS.title) } : {}) };
  const s = (v: unknown, max: number) => typeof v === "string" ? v.slice(0, max) : "";
  if (o.kind === "text") return { ...base, kind: "text", ...(o.doc && typeof o.doc === "object" && (o.doc as JSONContent).type === "doc" ? { doc: o.doc as JSONContent } : {}) };
  if (o.kind === "table") {
    const columns = (Array.isArray(o.columns) ? o.columns as TableCol[] : []).filter((c) => c && typeof c.id === "string").slice(0, PART_LIMITS.columns).map((c) => ({ id: c.id.slice(0, 40), label: s(c.label, 60) }));
    const ids = new Set(columns.map((c) => c.id));
    const rows = (Array.isArray(o.rows) ? o.rows as TableRow[] : []).filter((r) => r && typeof r.id === "string").slice(0, PART_LIMITS.rows).map((r) => ({ id: r.id.slice(0, 40), cells: Object.fromEntries(Object.entries(r.cells && typeof r.cells === "object" ? r.cells : {}).filter(([k]) => ids.has(k)).map(([k, v]) => [k, s(v, PART_LIMITS.cell)])) }));
    return { ...base, kind: "table", columns, rows };
  }
  if (o.kind === "checklist") return { ...base, kind: "checklist", items: (Array.isArray(o.items) ? o.items as { id: string; text: string; done: boolean }[] : []).filter((i) => i && typeof i.id === "string").slice(0, PART_LIMITS.items).map((i) => ({ id: i.id.slice(0, 40), text: s(i.text, 300), done: i.done === true })) };
  if (o.kind === "gallery") return { ...base, kind: "gallery", images: (Array.isArray(o.images) ? o.images : []).map(img).filter((x): x is SpaceImage => !!x).slice(0, BLOCK_LIMITS.images) };
  if (o.kind === "compare") return { ...base, kind: "compare", columns: (Array.isArray(o.columns) ? o.columns as CompareCol[] : []).filter((c) => c && typeof c.id === "string").slice(0, PART_LIMITS.compare).map((c) => ({ id: c.id.slice(0, 40), label: s(c.label, 60), ...(validPaint(c.paint) ? { paint: validPaint(c.paint)! } : {}),
    items: (Array.isArray(c.items) ? c.items : []).filter((i) => i && typeof i.id === "string").slice(0, PART_LIMITS.items).map((i) => ({ id: i.id.slice(0, 40), text: s(i.text, 300) })) })) };
  // A part kind from a newer version is kept as it is (this version doesn't show it), so saving never removes it.
  return typeof o.kind === "string" && /^[a-z]{2,20}$/.test(o.kind) ? o as unknown as CardPart : null;
}

/** A template keeps a card's parts as a starting point: no photos, nothing ticked, new ids each time it's used. */
export function templateParts(parts: CardPart[]): CardPart[] {
  return parts.map((p) => p.kind === "gallery" ? { ...p, images: [] } : p.kind === "checklist" ? { ...p, items: p.items.map((i) => ({ ...i, done: false })) } : structuredClone(p));
}
const pid = () => Math.random().toString(36).slice(2, 10);
export function freshParts(parts: CardPart[]): CardPart[] {
  return templateParts(parts).map((p) => p.kind === "checklist" ? { ...p, id: pid(), items: p.items.map((i) => ({ ...i, id: pid() })) } : p.kind === "compare" ? { ...p, id: pid(), columns: p.columns.map((c) => ({ ...c, id: pid(), items: c.items.map((i) => ({ ...i, id: pid() })) })) } : { ...p, id: pid() });
}

/** The role a field plays: the one chosen, else read from its type and name. */
export function roleOf(f: Pick<CardField, "id" | "type" | "role" | "label">): FieldRole | null {
  if (f.role) return f.role;
  const name = `${f.id} ${f.label}`.toLowerCase();
  if (f.type === "date") return /check-?out|end|until|return/.test(name) ? "end" : "date";
  if (f.type === "time") return "time";
  if (f.type === "money") return "cost";
  if (f.type === "location" || /\baddress\b/.test(name)) return "location";
  if (f.type === "choice" && /status|stage|state/.test(name)) return "status";
  return null;
}

/** Only web and mail links ever become clickable; anything else is shown as plain text. */
export function safeHref(raw: string | undefined | null): string | null {
  const v = (raw ?? "").trim(); if (!v) return null;
  try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`); return ["http:", "https:"].includes(u.protocol) && u.hostname.includes(".") ? u.href : null; } catch { return null; }
}
export const siteOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
/** A friendly name for well-known sites, so a saved Instagram or Pinterest link reads as such. */
export function siteName(url: string) {
  const host = siteOf(url), known: Record<string, string> = { "instagram.com": "Instagram", "pinterest.com": "Pinterest", "pin.it": "Pinterest", "tiktok.com": "TikTok", "youtube.com": "YouTube", "youtu.be": "YouTube",
    "airbnb.com": "Airbnb", "booking.com": "Booking.com", "amazon.com": "Amazon", "etsy.com": "Etsy", "google.com": "Google", "maps.google.com": "Google Maps", "tripadvisor.com": "Tripadvisor", "opentable.com": "OpenTable", "substack.com": "Substack" };
  const hit = Object.keys(known).find((k) => host === k || host.endsWith(`.${k}`));
  return hit ? known[hit] : host;
}

export function money(value: string) {
  const n = Number(String(value).replace(/[^0-9.-]/g, ""));
  if (!value.trim() || !Number.isFinite(n)) return value;
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
}
export const moneyNumber = (value: string) => { const n = Number(String(value).replace(/[^0-9.-]/g, "")); return value.trim() && Number.isFinite(n) ? n : 0; };
/** Every amount written on the space's cards (a sum to glance at; Money keeps the real records). */
export function cardCosts(blocks: ListBlock[]) {
  let total = 0, count = 0;
  for (const b of blocks) if (b.kind === "card") for (const f of (b.data as CardData).fields) if (f.type === "money" && f.value.trim()) { total += moneyNumber(f.value); count++; }
  return { total, count };
}

/** "3:15 PM"; "+1" when an arrival is earlier than its departure (it lands the next day). */
export function clock(t: string) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t); if (!m) return t;
  const h = Number(m[1]); return `${(h % 12) || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}
export const nextDay = (departs: string, arrives: string) => !!departs && !!arrives && arrives < departs;
export const nightsBetween = (a: string, b: string) => a && b ? Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000) : 0;
export const dayLabel = (d: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`)) : d;

/**
 * Grid placement inside a section: full blocks take the row; half blocks pair up. A half block left without a partner
 * (an odd one at the end of a run) fills its row, so the grid never leaves a hole.
 */
export function placeBlocks<T extends { width: BlockWidth }>(blocks: T[]): (T & { span: 1 | 2 })[] {
  const out: (T & { span: 1 | 2 })[] = [];
  let run: T[] = [];
  const flush = () => { run.forEach((b, i) => out.push({ ...b, span: run.length % 2 === 1 && i === run.length - 1 ? 2 : 1 })); run = []; };
  for (const b of blocks) { if (b.width === "half") run.push(b); else { flush(); out.push({ ...b, span: 2 }); } }
  flush();
  return out;
}

/** The glyph a section is known by in the section tiles: what it mostly holds. */
export function sectionGlyph(blocks: ListBlock[], itemCount: number): string {
  const tally = new Map<string, number>();
  const bump = (k: string, n = 1) => tally.set(k, (tally.get(k) ?? 0) + n);
  for (const b of blocks) {
    if (b.kind === "card") bump(presetOf((b.data as CardData).preset).icon, 2);
    else if (b.kind === "note") bump("quill"); else if (b.kind === "images") bump("photo", 2); else if (b.kind === "link") bump("link");
  }
  if (itemCount) bump("checklist", Math.min(3, itemCount));
  return [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "sparkle";
}

/** Plain words of a note (for search and previews). */
export function docText(doc: JSONContent | undefined): string {
  if (!doc) return "";
  const out: string[] = [];
  const walk = (n: JSONContent) => { if (n.text) out.push(n.text); n.content?.forEach(walk); if (n.type && /paragraph|heading|listItem|taskItem|tableCell|tableHeader/.test(n.type)) out.push("\n"); };
  walk(doc);
  return out.join("").replace(/\n{3,}/g, "\n\n").trim();
}

/** Images referenced anywhere (blocks and covers), so a file is only removed once nothing uses it. */
export function imagesOfBlock(b: ListBlock): SpaceImage[] {
  const d = b.data as Partial<ImagesData & LinkData & CardData>;
  // A card's galleries count too: a photo in one must never be cleared away as unused.
  const parts = b.kind === "card" ? (d.parts ?? []).flatMap((p) => p.kind === "gallery" ? p.images : []) : [];
  return b.kind === "images" ? d.images ?? [] : [...((b.kind === "link" || b.kind === "card") && d.image ? [d.image] : []), ...parts];
}

/* ---------- Card looks ---------- */

/** A Muse icon name, a material drawing ("art:<key>:<category>"), an emoji (up to a few characters), or "none". */
export function validIcon(v: unknown): v is string {
  return typeof v === "string" && ((cardIcons as readonly string[]).includes(v) || v === "none" || /^art:[a-z0-9-]{0,60}:[a-z0-9-]{0,40}$/.test(v) || (v.length <= 16 && /\p{Extended_Pictographic}/u.test(v) && !/[<>"'`]/.test(v)));
}
const hex = (v: unknown): v is `#${string}` => typeof v === "string" && /^#[\da-f]{6}$/i.test(v);
/** A paint from the shared picker: a theme accent or #hex, or a 2–3 stop gradient. Anything else is dropped. */
export function validPaint(v: unknown): Paint | undefined {
  const p = v as Paint; if (!p || typeof p !== "object") return undefined;
  if (p.kind === "solid") return hex(p.color) || ["primary", "secondary", "pop", "warm", "info"].includes(p.color as string) ? { kind: "solid", color: p.color } : undefined;
  if (p.kind === "gradient" && p.gradient && Array.isArray(p.gradient.colors)) {
    const colors = p.gradient.colors.filter(hex).slice(0, 3);
    return colors.length >= 2 ? { kind: "gradient", gradient: { colors: colors as [`#${string}`, `#${string}`, `#${string}`?], angle: Number.isFinite(p.gradient.angle) ? Math.round(p.gradient.angle) % 360 : 135 } } : undefined;
  }
  return undefined;
}
export function validLook(v: unknown): CardLook | undefined {
  const l = v as CardLook; if (!l || typeof l !== "object") return undefined;
  const out: CardLook = {};
  if ((lookPresets as readonly string[]).includes(l.preset as string)) out.preset = l.preset;
  const bg = validPaint(l.bg), border = validPaint(l.border), iconBg = validPaint(l.iconBg);
  if (bg) out.bg = bg; if (border) out.border = border; if (iconBg) out.iconBg = iconBg;
  if (Number.isFinite(l.strength)) out.strength = Math.max(8, Math.min(100, Math.round(l.strength!)));
  if (l.placement === "left" || l.placement === "full" || l.placement === "none") out.placement = l.placement;
  if (l.title === "editorial") out.title = "editorial";
  return Object.keys(out).length ? out : undefined;
}
/**
 * Appearance presets: visual starting points, every part changeable afterwards. They keep any colours already chosen
 * and only fill in what's missing, so switching preset never throws away a colour you picked.
 */
export function applyLookPreset(preset: LookPreset, cur: CardLook = {}): CardLook {
  const accent: Paint = cur.border ?? cur.bg ?? { kind: "solid", color: "primary" };
  switch (preset) {
    case "minimal": return { preset };
    case "callout": return { preset, bg: cur.bg ?? accent, strength: cur.bg ? cur.strength ?? 22 : 22, border: cur.border ?? accent, placement: "left" };
    case "outline": return { preset, border: cur.border ?? accent, placement: "full" };
    case "gradient": return { preset, bg: cur.bg?.kind === "gradient" ? cur.bg : { kind: "gradient", gradient: { colors: ["#ff7eb3", "#ff9f5a"], angle: 135 } }, strength: 100, border: cur.border, placement: cur.border ? cur.placement ?? "full" : "none" };
    case "editorial": return { preset, border: cur.border ?? accent, placement: "left", title: "editorial" };
  }
}

/* ---------- Card templates and compact rows ---------- */

/** A new, empty card from a saved template (its own snapshot of the fields; nothing personal comes along). */
export function cardFromTemplate(t: CardTemplate): CardData {
  return { preset: t.preset, title: "", fields: t.fields.map((f) => ({ ...f, value: "" })), ...(t.icon ? { icon: t.icon } : {}), ...(t.display !== "card" ? { display: t.display } : {}),
    ...(t.preview.length ? { preview: t.preview } : {}), ...(t.aside ? { aside: t.aside } : {}), ...(t.look ? { look: structuredClone(t.look) } : {}),
    ...(t.parts?.length ? { parts: freshParts(t.parts) } : {}), template: { id: t.id, name: t.name } };
}
/** A template from a card: its structure (preset, icon, field definitions and order, display), never its values or photo. */
export function templateFields(card: CardData) {
  return { preset: card.preset, icon: card.icon ?? null, fields: card.fields.map(({ value: _v, ...def }) => structuredClone(def)),
    display: card.display ?? "card", preview: card.preview ?? [], aside: card.aside ?? null, look: card.look ? structuredClone(card.look) : null,
    ...(card.parts?.length ? { parts: templateParts(card.parts) } : {}) };
}
export function templateFromRow(r: Record<string, unknown>): CardTemplate {
  const card = normalizeData("card", { preset: r.preset, title: "", fields: Array.isArray(r.fields) ? (r.fields as object[]).map((f) => ({ ...f, value: "" })) : [], icon: r.icon ?? undefined,
    display: (r.display as { mode?: string })?.mode, preview: (r.display as { preview?: string[] })?.preview, aside: (r.display as { aside?: string })?.aside, look: (r.display as { look?: unknown })?.look, parts: (r.display as { parts?: unknown })?.parts }) as CardData;
  return { id: String(r.id), name: String(r.name ?? "Card"), preset: card.preset, icon: card.icon ?? null, fields: card.fields.map(({ value: _v, ...def }) => def), display: card.display ?? "card", preview: card.preview ?? [], aside: card.aside ?? null, look: card.look ?? null,
    ...(card.parts?.length ? { parts: card.parts } : {}),
    position: Number(r.position ?? 0), createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? "") };
}

/** What a collapsed card or row shows: the chosen preview fields in order, or sensible ones for the card's shape. */
export function previewFields(card: CardData): { id: string; label: string; field?: CardField; text?: string }[] {
  const p = presetOf(card.preset), v = (id: string) => fieldValue(card, id), filled = (f: CardField) => !!f.value.trim();
  if (card.preview?.length) return card.preview.map((id) => card.fields.find((f) => f.id === id)).filter((f): f is CardField => !!f && filled(f)).map((f) => ({ id: f.id, label: f.label, field: f }));
  const pick = (...ids: string[]) => ids.map((id) => card.fields.find((f) => f.id === id)).filter((f): f is CardField => !!f && filled(f)).map((f) => ({ id: f.id, label: f.label, field: f }));
  if (p.shape === "route") return [...(v("from") || v("to") ? [{ id: "route", label: "Route", text: `${v("from") || "?"} → ${v("to") || "?"}` }] : []), ...pick("date", "departs")];
  if (p.shape === "stay") return pick("address", "checkin");
  if (p.shape === "event") return pick("date", "time");
  if (p.shape === "item") return pick("price", "status");
  if (p.shape === "measure") return pick("width", "height");
  if (p.shape === "place") return pick("when", "address");
  return card.fields.filter((f) => f.type !== "longtext" && filled(f)).slice(0, 3).map((f) => ({ id: f.id, label: f.label, field: f }));
}
