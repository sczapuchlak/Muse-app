/**
 * Mindspace Lists (#110): one flexible list system. A list has optional sections, items and (optionally) fields.
 * Presets are only starting configurations; any list can later gain scheduling or fields.
 */
import type { ListEvent, ListSchedule } from "./schedule";
import { scheduleState, validSchedule } from "./schedule";
import type { JSONContent } from "@tiptap/react";
import type { Paint } from "../planner-customization";
import { newCard, validPaint, type BlockWidth, type CardData, type CardPreset, type ListBlock, type SpaceCover } from "./blocks";
import { rekey } from "./collections";
import { yearAhead } from "./yearAhead";

export const listAccents = ["primary", "secondary", "pop", "warm", "info"] as const;
export type ListAccent = typeof listAccents[number];
export type ListPreset = "checklist" | "scheduled" | "project";
export type FieldType = "text" | "number" | "date" | "select" | "url" | "checkbox";
export type ListField = { id: string; name: string; type: FieldType; options?: string[] };
export type ItemLinkKind = "task" | "aspiration" | "bucket" | "media";

export type MuseList = {
  id: string; title: string; description: string | null; icon: string | null; accent: ListAccent; preset: ListPreset;
  isTemplate: boolean; pinned: boolean; archivedAt: string | null; startDate: string | null; endDate: string | null;
  fields: ListField[]; tableView: boolean; /** Section layout: 0 = auto, else 1–3 columns. */ columns: 0 | 1 | 2 | 3; itemGroup: import("./order").ItemGroup; itemSort: import("./order").ItemSort; showInDaily: boolean; showInAgenda: boolean; aspirationId: string | null;
  /** Optional cover photo (Spaces). Undefined when the database predates covers. */ cover?: SpaceCover | null;
  /** A custom colour or gradient for the space (shared paint picker); unset = `accent`. Undefined on an older database. */ paint?: Paint | null;
  /** Spaces 2.0: the drawn header scene ("vibe") the owner picked; null = chosen from what the space holds. Undefined on an older database. */ scene?: string | null;
  /** Section tiles at the top: null = automatic (three or more sections), true/false = always / never. Undefined on an older database. */ sectionTiles?: boolean | null;
  /** How page previews show on an overview; null = grid. Undefined on an older database. */ pageView?: PageView | null; /** Page tiles on the overview: null = automatic (only where the page list isn't beside the page), true/false = always/never. Undefined on an older database. */ pageTiles?: boolean | null; /** The owner's heading over those previews. */ pagesTitle?: string | null;
  /** Spaces 2.0: the folder it sits in, and the main page's name in the page tree (null = "Overview"). Undefined on an older database. */ folderId?: string | null; homeTitle?: string | null;
  position: number; createdAt: string; updatedAt: string;
};
export type PageView = "grid" | "list" | "compact";
export const pageViews: { id: PageView; label: string; detail: string }[] = [
  { id: "grid", label: "Grid", detail: "Two small tiles across on a phone" }, { id: "list", label: "List", detail: "One line each" }, { id: "compact", label: "Compact", detail: "Just icons and names" }];
/** Spaces 2.0: a page of a space. The main page is implicit (content whose `pageId` is null); these are the others. */
export type SpacePage = { id: string; listId: string; parentId: string | null; title: string; icon: string | null; description: string | null; cover: SpaceCover | null; paint: Paint | null; position: number; createdAt: string; updatedAt: string; /** Kept out of every shared link to its space. Undefined on an older database. */ shareHidden?: boolean };
/** Spaces 2.0: a folder of spaces in the library. */
export type SpaceFolder = { id: string; title: string; icon: string | null; paint: Paint | null; /** Undefined on a database before folder looks. */ cover?: SpaceCover | null; scene?: string | null; position: number; createdAt: string; updatedAt: string };
/** Pages nest at most this many levels below the main page (the database enforces the same). */
export const PAGE_DEPTH = 5;
export type ListSection = { id: string; listId: string; /** Spaces 2.0: the page it's on (null = main page). Undefined on an older database. */ pageId?: string | null; title: string; /** A short line under the name (Nov 25). */ description?: string | null; icon: string | null; accent: ListAccent | null; position: number; collapsed: boolean;
  /** A month section ("2027-03"): it opens by itself in that month, whatever was left open before. Undefined on an older database. */ opensMonth?: string | null;
  /** Its own width on the page: the whole row, or beside its neighbour. Null or undefined = automatic. */ width?: "half" | "full" | null };
export type ListItem = {
  id: string; listId: string; /** Spaces 2.0: the page it's on (null = main page). Undefined on an older database. */ pageId?: string | null; sectionId: string | null; /** The checklist block it belongs to; null for items written before blocks (they join their section's first checklist). Undefined when the database predates blocks. */ blockId?: string | null; title: string; notes: string | null; position: number;
  priority: "low" | "medium" | "high" | null; dueDate: string | null; completedAt: string | null; completedOn: string | null;
  schedule: ListSchedule | null; fieldValues: Record<string, string | number | boolean | null>;
  linkKind: ItemLinkKind | null; linkId: string | null; createdAt: string; updatedAt: string;
};

export const LIMITS = { title: 120, description: 500, sectionTitle: 80, sectionDescription: 200, itemTitle: 300, notes: 4000, fields: 8 } as const;
export const presetLabels: Record<ListPreset, { label: string; detail: string }> = {
  checklist: { label: "Checklist", detail: "Packing, shopping, ideas, supplies" },
  scheduled: { label: "Scheduled", detail: "Cleaning, maintenance, routines that repeat" },
  project: { label: "Project", detail: "Builds, trips, events with stages" },
};

/** Done/total for a list or section. Scheduled items count as done when this period is completed or skipped. */
export function progress(items: ListItem[], events: ListEvent[], today: string) {
  let done = 0;
  for (const item of items) if (isDone(item, events, today)) done++;
  return { done, total: items.length, pct: items.length ? Math.round((done / items.length) * 100) : 0 };
}

/** The actionable checkbox: one-off items use their own completion; scheduled items reset each new period. */
export function isDone(item: ListItem, events: ListEvent[], today: string) {
  if (!item.schedule) return !!item.completedAt;
  const st = scheduleState(item.schedule, events.filter((e) => e.itemId === item.id), today).status;
  return st === "completed" || st === "skipped";
}

export function validListTitle(title: string) { const t = title.trim(); return t.length > 0 && t.length <= LIMITS.title; }

export function itemFromRow(r: Record<string, unknown>): ListItem {
  return { id: String(r.id), listId: String(r.list_id), ...("page_id" in r ? { pageId: (r.page_id as string) ?? null } : {}), sectionId: (r.section_id as string) ?? null, ...("block_id" in r ? { blockId: (r.block_id as string) ?? null } : {}), title: String(r.title), notes: (r.notes as string) ?? null,
    position: Number(r.position ?? 0), priority: (r.priority as ListItem["priority"]) ?? null, dueDate: (r.due_date as string) ?? null,
    completedAt: (r.completed_at as string) ?? null, completedOn: (r.completed_on as string) ?? null,
    schedule: validSchedule(r.schedule) ? (r.schedule as ListSchedule) : null, fieldValues: (r.field_values as ListItem["fieldValues"]) ?? {},
    linkKind: (r.link_kind as ItemLinkKind) ?? null, linkId: (r.link_id as string) ?? null, createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? "") };
}
export function listFromRow(r: Record<string, unknown>): MuseList {
  return { id: String(r.id), title: String(r.title), description: (r.description as string) ?? null, icon: (r.icon as string) ?? null,
    accent: (listAccents as readonly string[]).includes(String(r.accent)) ? r.accent as ListAccent : "primary", preset: (r.preset as ListPreset) ?? "checklist",
    isTemplate: !!r.is_template, pinned: !!r.pinned, archivedAt: (r.archived_at as string) ?? null, startDate: (r.start_date as string) ?? null, endDate: (r.end_date as string) ?? null,
    fields: Array.isArray(r.fields) ? r.fields as ListField[] : [], tableView: !!r.table_view, columns: ([0, 1, 2, 3].includes(Number(r.section_columns)) ? Number(r.section_columns) : 0) as MuseList["columns"], itemGroup: (["section", "frequency", "none"].includes(String(r.item_group)) ? r.item_group : "section") as MuseList["itemGroup"], itemSort: (["manual", "frequency", "due", "name"].includes(String(r.item_sort)) ? r.item_sort : "manual") as MuseList["itemSort"], showInDaily: !!r.show_in_daily, showInAgenda: !!r.show_in_agenda,
    aspirationId: (r.aspiration_id as string) ?? null, ...("cover" in r ? { cover: validCover(r.cover) } : {}), ...("scene" in r ? { scene: validScene(r.scene) } : {}), ...("paint" in r ? { paint: validPaint(r.paint) ?? null } : {}), ...("section_tiles" in r ? { sectionTiles: typeof r.section_tiles === "boolean" ? r.section_tiles : null } : {}), ...("page_tiles" in r ? { pageTiles: typeof r.page_tiles === "boolean" ? r.page_tiles : null } : {}), ...("pages_title" in r ? { pagesTitle: (r.pages_title as string) ?? null } : {}), ...("page_view" in r ? { pageView: pageViews.some((v) => v.id === r.page_view) ? r.page_view as PageView : null } : {}), ...("folder_id" in r ? { folderId: (r.folder_id as string) ?? null } : {}), ...("home_title" in r ? { homeTitle: (r.home_title as string) ?? null } : {}), position: Number(r.position ?? 0), createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? "") };
}
export function sectionFromRow(r: Record<string, unknown>): ListSection {
  return { id: String(r.id), listId: String(r.list_id), ...("page_id" in r ? { pageId: (r.page_id as string) ?? null } : {}), title: String(r.title), ...("description" in r ? { description: (r.description as string) ?? null } : {}), icon: (r.icon as string) ?? null, accent: (r.accent as ListAccent) ?? null, position: Number(r.position ?? 0), collapsed: !!r.collapsed, ...("opens_month" in r ? { opensMonth: (r.opens_month as string) ?? null } : {}), ...("width" in r ? { width: r.width === "full" || r.width === "half" ? r.width : null } : {}) };
}

const validCover = (v: unknown): SpaceCover | null => { const c = v as SpaceCover; return c && typeof c === "object" && c.image && typeof c.image.path === "string" ? { image: c.image, focus: Number.isFinite(c.focus) ? Math.max(0, Math.min(100, c.focus)) : 50 } : null; };

export function pageFromRow(r: Record<string, unknown>): SpacePage {
  return { id: String(r.id), listId: String(r.list_id), parentId: (r.parent_id as string) ?? null, title: String(r.title), icon: (r.icon as string) ?? null, description: (r.description as string) ?? null,
    cover: validCover(r.cover), paint: validPaint(r.paint) ?? null, position: Number(r.position ?? 0), createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? ""),
    ...(typeof r.share_hidden === "boolean" ? { shareHidden: r.share_hidden } : {}) };
}
/** A scene name as the database allows it (lowercase word), else null. */
export const validScene = (v: unknown): string | null => typeof v === "string" && /^[a-z][a-z0-9-]{0,23}$/.test(v) ? v : null;
export function folderFromRow(r: Record<string, unknown>): SpaceFolder {
  return { id: String(r.id), title: String(r.title), icon: (r.icon as string) ?? null, paint: validPaint(r.paint) ?? null, ...("cover" in r ? { cover: validCover(r.cover) } : {}), ...("scene" in r ? { scene: validScene(r.scene) } : {}), position: Number(r.position ?? 0), createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? "") };
}

/* ---------- Spaces 2.0: pages ---------- */

/** The page a section, block or item is on (null = the main page). */
export const pageOf = (x: { pageId?: string | null }) => x.pageId ?? null;
/** A space's pages as a tree, in order: each with its depth (1 = directly under the main page). */
export function pageTree(pages: SpacePage[], listId: string) {
  const mine = pages.filter((p) => p.listId === listId), out: { page: SpacePage; depth: number }[] = [];
  const kids = (parent: string | null) => mine.filter((p) => p.parentId === parent).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
  const walk = (parent: string | null, depth: number, seen: Set<string>) => { for (const p of kids(parent)) { if (seen.has(p.id)) continue; seen.add(p.id); out.push({ page: p, depth }); walk(p.id, depth + 1, seen); } };
  walk(null, 1, new Set());
  return out;
}
/** A page's ancestors, from the top down (not including itself). */
export function pageTrail(pages: SpacePage[], pageId: string | null) {
  const trail: SpacePage[] = []; let cur = pageId ? pages.find((p) => p.id === pageId) : undefined; const seen = new Set<string>();
  while (cur?.parentId && !seen.has(cur.parentId)) { seen.add(cur.parentId); const parent = pages.find((p) => p.id === cur!.parentId); if (!parent) break; trail.unshift(parent); cur = parent; }
  return trail;
}
/** A page and everything below it. */
export function pageSubtree(pages: SpacePage[], pageId: string) {
  const out = new Set([pageId]); let grew = true;
  while (grew) { grew = false; for (const p of pages) if (p.parentId && out.has(p.parentId) && !out.has(p.id)) { out.add(p.id); grew = true; } }
  return out;
}
/** Depth of a page (1 = top level), and how many levels sit below it. */
export function pageDepth(pages: SpacePage[], pageId: string) { return pageTrail(pages, pageId).length + 1; }
export function pageHeight(pages: SpacePage[], pageId: string): number { const kids = pages.filter((p) => p.parentId === pageId); return kids.length ? 1 + Math.max(...kids.map((k) => pageHeight(pages, k.id))) : 0; }
/** Where a page may move: anywhere in its space except inside itself, and never deeper than PAGE_DEPTH. `null` = top level. */
export function canMovePage(pages: SpacePage[], pageId: string, parentId: string | null) {
  if (parentId === null) return 1 + pageHeight(pages, pageId) <= PAGE_DEPTH;
  if (pageSubtree(pages, pageId).has(parentId)) return false;
  return pageDepth(pages, parentId) + 1 + pageHeight(pages, pageId) <= PAGE_DEPTH;
}

export type ListBundle = { list: MuseList; sections: ListSection[]; items: ListItem[]; blocks: ListBlock[]; /** Spaces 2.0 (absent on an older database). */ pages?: SpacePage[] };

/**
 * An independent copy (template → list, list → template, duplicate). Structure, sections, items, fields and schedules
 * come along; completion state, history and cross-module links do not. Schedules restart from `today`.
 */
export function copyBundle(src: ListBundle, opts: { title: string; isTemplate: boolean; today: string; id?: () => string }): ListBundle {
  const id = opts.id ?? (() => crypto.randomUUID());
  const listId = id(), pageIds = new Map((src.pages ?? []).map((p) => [p.id, id()])), sectionIds = new Map(src.sections.map((s) => [s.id, id()])), srcBlocks = (src.blocks ?? []).filter((b) => !b.virtual), blockIds = new Map(srcBlocks.map((b) => [b.id, id()]));
  const now = new Date().toISOString();
  return {
    list: { ...src.list, id: listId, title: opts.title, isTemplate: opts.isTemplate, pinned: false, archivedAt: null, aspirationId: null, showInDaily: false, showInAgenda: false, createdAt: now, updatedAt: now },
    ...(src.pages ? { pages: src.pages.map((p) => ({ ...p, id: pageIds.get(p.id)!, listId, parentId: p.parentId ? pageIds.get(p.parentId) ?? null : null, createdAt: now, updatedAt: now })) } : {}),
    sections: src.sections.map((s) => ({ ...s, id: sectionIds.get(s.id)!, listId, ...(s.pageId !== undefined ? { pageId: s.pageId ? pageIds.get(s.pageId) ?? null : null } : {}) })),
    // Blocks come along with their writing, cards and photo references (files are shared, never duplicated, and only
    // removed once nothing refers to them any more).
    blocks: rekey(srcBlocks.map((b) => ({ ...b, id: blockIds.get(b.id)!, listId, ...(b.sourceId ? { sourceId: blockIds.get(b.sourceId) ?? b.sourceId } : {}), sectionId: b.sectionId ? sectionIds.get(b.sectionId) ?? null : null, data: structuredClone(b.data), ...(b.pageId !== undefined ? { pageId: b.pageId ? pageIds.get(b.pageId) ?? null : null } : {}), createdAt: now, updatedAt: now })), { pages: pageIds, sameSpace: false, keepLinks: false, id }),
    items: src.items.map((i) => ({ ...i, id: id(), listId, ...(i.pageId !== undefined ? { pageId: i.pageId ? pageIds.get(i.pageId) ?? null : null } : {}), sectionId: i.sectionId ? sectionIds.get(i.sectionId) ?? null : null, blockId: i.blockId === undefined ? undefined : i.blockId ? blockIds.get(i.blockId) ?? null : null, completedAt: null, completedOn: null,
      linkKind: null, linkId: null, schedule: i.schedule ? { ...i.schedule, anchor: opts.today, since: opts.today } : null, createdAt: now, updatedAt: now })),
  };
}


export type StarterItem = string | { title: string; repeat?: string; mode?: ListSchedule["mode"]; /** Preferred weekday, 0 = Sunday. */ day?: number; fields?: Record<string, string> };
export type StarterBlock =
  | { kind: "checklist"; title?: string; items: StarterItem[] }
  | { kind: "note"; title?: string; doc?: JSONContent; width?: BlockWidth }
  | { kind: "card"; preset: CardPreset; title?: string; labels?: string[]; width?: BlockWidth }
  | { kind: "images"; title?: string; width?: BlockWidth }
  | { kind: "link"; width?: BlockWidth }
  | { kind: "heading"; text: string; style?: "title" | "text" | "divider" }
  /** Anything else a page can hold, already shaped; `rows` are a collection's first rows. A page is named as "page:<key>". */
  | { kind: "block"; block: Pick<ListBlock, "kind" | "data"> & { width?: BlockWidth }; rows?: CardData[] };
/** `items` is the section's own checklist (the original Lists shape); `blocks` adds anything else, in order. */
export type StarterPage = { key: string; title: string; icon: string; description?: string; paint?: Paint; root?: StarterBlock[]; sections?: StarterSection[] };
export type StarterSection = { title: string; /** Opens by itself in this month ("2027-03"). */ month?: string; icon?: string; description?: string; items?: StarterItem[]; blocks?: StarterBlock[] };
export type Starter = {
  id: string; title: string; /** The space's own icon. */ icon: string; /** Gallery tile glyph (one icon style). */ mark: string; tone: number; accent: ListAccent; preset: ListPreset; description: string;
  fields?: ListField[]; columns?: MuseList["columns"]; sections: StarterSection[]; /** A checklist above the sections (simple lists have no sections). */ rootItems?: StarterItem[];
  /** The header art it starts with (components/lists/spaceArt). */ scene?: string; paint?: Paint; sectionTiles?: boolean;
  /** Pages it starts with. */ pages?: StarterPage[];
  /** Asks for a year first; everything in it is written for that year. */ forYear?: (year: number) => { title: string; description: string; root: StarterBlock[]; pages: StarterPage[] };
};

const h = (level: 2 | 3, text: string): JSONContent => ({ type: "heading", attrs: { level }, content: [{ type: "text", text }] });
const p = (text?: string): JSONContent => text ? { type: "paragraph", content: [{ type: "text", text }] } : { type: "paragraph" };
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });

/**
 * Starting configurations offered in "New space", never created automatically and never permanent types: everything
 * can be added, renamed, rearranged or removed afterwards. Ids `blank`, `travel`, `home` and `project` are the original
 * Lists starters (kept so nothing that refers to them breaks).
 */
export const starters: Starter[] = [
  { id: "blank", title: "Untitled space", icon: "✦", mark: "sparkle", tone: 1, accent: "primary", preset: "project", description: "An empty page. Add sections, notes, cards and checklists as you go.", columns: 1, sections: [] },
  yearAhead,
  { id: "checklist", title: "Checklist", icon: "☑️", mark: "checklist", tone: 2, accent: "info", preset: "checklist", scene: "list-paper", description: "Just boxes to tick. Type and press Enter.", sections: [], rootItems: [] },
  { id: "grocery", title: "Groceries", icon: "🧺", mark: "basket", tone: 4, accent: "warm", preset: "checklist", scene: "market", description: "Aisles you can skip or rename, with quantities.",
    fields: [{ id: "qty", name: "Qty", type: "number" }], columns: 0,
    sections: ["Produce", "Meat & Protein", "Dairy & Eggs", "Pantry", "Bakery", "Household"].map((title) => ({ title, items: [] })) },
  { id: "travel", title: "Packing list", icon: "🧳", mark: "suitcase", tone: 3, accent: "secondary", preset: "checklist", scene: "suitcase", description: "Reusable for every trip: copies start unticked.",
    fields: [{ id: "qty", name: "Qty", type: "number" }], columns: 0,
    sections: [
      { title: "Clothing", items: ["Outfits", "Pajamas", "Underwear & socks", "Comfy shoes", "Jacket"] },
      { title: "Toiletries", items: ["Toothbrush & paste", "Shampoo & conditioner", "Deodorant"] },
      { title: "Skincare & makeup", items: ["Cleanser", "Moisturizer", "SPF", "Makeup bag"] },
      { title: "Electronics", items: ["Phone charger", "Headphones", "Adapter"] },
      { title: "Documents", items: ["Passport / ID", "Tickets", "Insurance"] },
    ] },
  { id: "home", title: "Cleaning routine", icon: "🫧", mark: "broom", tone: 5, accent: "info", preset: "scheduled", scene: "sparkle-clean", description: "Room by room, each task on its own rhythm, with history.", columns: 0,
    sections: [
      { title: "Kitchen", items: [{ title: "Wipe counters", repeat: "daily", mode: "flexible" }, { title: "Clean out the fridge", repeat: "monthly", mode: "flexible" }] },
      { title: "Bathroom", items: [{ title: "Clean bathroom", repeat: "weekly", mode: "flexible" }] },
      { title: "Bedroom", items: [{ title: "Wash bedsheets", repeat: "biweekly", mode: "preferred", day: 6 }] },
      { title: "Living room", items: [{ title: "Vacuum", repeat: "weekly", mode: "preferred", day: 3 }] },
      { title: "Whole home", items: [{ title: "Replace air filters", repeat: "quarterly", mode: "date" }, { title: "Clean windows", repeat: "semiannual", mode: "flexible" }] },
    ] },
  { id: "project", title: "Project plan", icon: "✂️", mark: "briefcase", tone: 6, accent: "pop", preset: "project", scene: "atelier", description: "Stages, tasks, statuses, dates and notes.", columns: 1,
    fields: [{ id: "status", name: "Status", type: "select", options: ["To buy", "To do", "In progress", "Done"] }],
    sections: [
      { title: "Overview", icon: "🧭", blocks: [{ kind: "note", doc: doc(h(3, "The goal"), p(), h(3, "Budget & deadline"), p()) }] },
      { title: "Plan", items: [{ title: "Gather references", fields: { status: "To do" } }, { title: "Make a budget", fields: { status: "To do" } }] },
      { title: "Supplies", items: [{ title: "Materials list", fields: { status: "To buy" } }] },
      { title: "Build", items: [{ title: "First draft", fields: { status: "To do" } }] },
      { title: "Finishing touches", items: [{ title: "Final details", fields: { status: "To do" } }] },
    ] },
  { id: "trip", title: "The Travel Edit", icon: "✈️", mark: "plane", tone: 2, accent: "secondary", preset: "project", scene: "voyage", description: "Flights, stays, getting around, the plan for each day, places, packing and inspiration.", columns: 1,
    sections: [
      { title: "Trip details", icon: "🗺️", blocks: [{ kind: "note", width: "half", doc: doc(h(3, "The big picture"), p()) }, { kind: "card", preset: "info", title: "Good to know", labels: ["Currency", "Power plugs", "Emergency number"], width: "half" }] },
      { title: "Flights", icon: "✈️", blocks: [{ kind: "card", preset: "flight" }] },
      { title: "Stays", icon: "🛏️", blocks: [{ kind: "card", preset: "stay" }] },
      { title: "Getting around", icon: "🚆", blocks: [{ kind: "card", preset: "transit" }] },
      { title: "Itinerary", icon: "🗓️", blocks: [{ kind: "note", doc: doc(h(3, "Day 1"), p(), h(3, "Day 2"), p()) }] },
      { title: "Places & ideas", icon: "📍", blocks: [{ kind: "card", preset: "place" }, { kind: "link" }] },
      { title: "Packing", icon: "🧳", items: ["Passport / ID", "Chargers & adapter", "Outfits", "Toiletries", "Medication"] },
      { title: "Inspiration", icon: "✨", blocks: [{ kind: "images" }] },
    ] },
  { id: "makeover", title: "Apartment Cleanup", icon: "⚡", mark: "home", tone: 7, accent: "warm", preset: "project", scene: "apartment", description: "Home organization, room by room: tasks, shopping, measurements and inspiration.", columns: 1,
    sections: [
      { title: "Living room", icon: "🛋️", items: ["Declutter", "Choose a paint colour"], blocks: [{ kind: "card", preset: "measurement" }, { kind: "card", preset: "shopping" }, { kind: "images", title: "Inspiration" }] },
      { title: "Bedroom", icon: "🛏️", items: ["New bedding"], blocks: [{ kind: "images", title: "Inspiration" }] },
      { title: "Wish list", icon: "🛍️", blocks: [{ kind: "card", preset: "shopping" }, { kind: "link" }] },
    ] },
  { id: "coven", title: "The Coven", icon: "🌙", mark: "sparkle", tone: 6, accent: "secondary", preset: "project", scene: "coven", description: "Rituals, intentions and gatherings, with a page for each one.", columns: 2, sectionTiles: false,
    sections: [
      { title: "Intentions", icon: "🌙", blocks: [{ kind: "note", width: "half", title: "What we are calling in" }, { kind: "note", width: "half", title: "What we are releasing" }] },
      { title: "Materials & meaningful objects", icon: "🕯️", items: ["Candles", "Something from nature", "Paper & pen"] },
      { title: "Inspiration", icon: "✨", blocks: [{ kind: "images" }] },
    ],
    pages: [{ key: "first", title: "First Gathering", icon: "✨", description: "Add the date", root: [
      { kind: "card", preset: "info", title: "Gathering details", labels: ["When", "Where", "Who’s coming", "Bring"], width: "half" }, { kind: "note", title: "The ritual", width: "half" }, { kind: "note", title: "What we want to remember" }] }] },
  { id: "gifts", title: "Gift planner", icon: "🎁", mark: "gift", tone: 1, accent: "pop", preset: "project", scene: "ribbons", description: "Ideas by person, with links, prices and where each gift stands.", columns: 1,
    fields: [{ id: "status", name: "Status", type: "select", options: ["Idea", "Bought", "Wrapped", "Given"] }, { id: "price", name: "Price", type: "number" }],
    sections: [
      { title: "Family", icon: "💐", items: [], blocks: [{ kind: "card", preset: "gift" }] },
      { title: "Friends", icon: "🥂", items: [] },
      { title: "Wrapping & cards", icon: "🎀", items: ["Wrapping paper", "Tags & ribbon", "Cards"] },
    ] },
];
/** Card data for a starter card, with optional field labels replacing the preset's (e.g. "Good to know"). */
export function starterCard(b: Extract<StarterBlock, { kind: "card" }>) {
  const card = newCard(b.preset, b.title ?? "");
  if (b.labels) card.fields = [...b.labels.map((label, i) => ({ id: `f${i + 1}`, label, type: "text" as const, value: "" })), ...card.fields.filter((f) => f.type === "longtext")];
  return card;
}
