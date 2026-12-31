"use client";
import { useEffect, useSyncExternalStore } from "react";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import type { Json } from "@/lib/database.types";
import { canMovePage, copyBundle, folderFromRow, pageDepth, PAGE_DEPTH, itemFromRow, listFromRow, pageFromRow, pageOf, pageSubtree, pageTree, sectionFromRow, type ListBundle, type ListItem, type ListPreset, type ListSection, type MuseList, type SpaceFolder, type SpacePage } from "@/lib/lists/model";
import { blockFromRow, imagesOfBlock, templateFromRow, type CardTemplate, type BlockData, type BlockKind, type BlockWidth, type CardData, type ListBlock, type SpaceImage, type WidgetData } from "@/lib/lists/blocks";
import { buildStarter } from "@/lib/lists/starterBuild";
import { collectionOf, heldRows, movedRows, newRow, onlyPlaced, rekey, rowShape, rowsOf, defaultRow, withoutRows } from "@/lib/lists/collections";
import { areaView, blockOfItem, isVirtualId } from "@/lib/lists/areas";
import { uploadBoardImage, boardImageBucket } from "@/lib/data/constellation-images";
import { eventFromRow, periodFor, type ListEvent, type ListSchedule } from "@/lib/lists/schedule";
import { shiftDate } from "@/lib/dates";
import { blankData, capture, instantiate, spaceTemplateFromRow, standalone, templateHeight, templateImages, type SpaceTemplate, type TemplateKind } from "@/lib/lists/templates";

/**
 * Mindspace Lists data (#110). Owner-only tables (RLS); every change is applied locally first, written straight away,
 * and reloaded from the server if a write fails so the screen never drifts from what's saved.
 */
/** `blocksReady` is false only on a database that predates Spaces blocks (lists still work there). */
type Snap = { loaded: boolean; error: string; lists: MuseList[]; sections: ListSection[]; items: ListItem[]; events: ListEvent[]; blocks: ListBlock[]; blocksReady: boolean; /** My card templates (any space). */ cardTemplates: CardTemplate[]; templatesReady: boolean;
  /** Spaces 2.0: pages and folders. `pagesReady` is false only on a database that predates them (spaces still work there, on one page). */ pages: SpacePage[]; folders: SpaceFolder[]; pagesReady: boolean;
  /** Spaces 2.0: my section and page templates. */ spaceTemplates: SpaceTemplate[]; spaceTemplatesReady: boolean };
let snap: Snap = { loaded: false, error: "", lists: [], sections: [], items: [], events: [], blocks: [], blocksReady: true, cardTemplates: [], templatesReady: true, pages: [], folders: [], pagesReady: true, spaceTemplates: [], spaceTemplatesReady: true };
let client: ReturnType<typeof createMuseBrowserClient> | undefined, loading: Promise<void> | null = null;
const db = () => client ??= createMuseBrowserClient();
const listeners = new Set<() => void>();
const emit = (p: Partial<Snap>) => { snap = { ...snap, ...p }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

const listRow = (l: MuseList) => ({ id: l.id, title: l.title.trim(), description: l.description, icon: l.icon, accent: l.accent, preset: l.preset, is_template: l.isTemplate, pinned: l.pinned,
  archived_at: l.archivedAt, start_date: l.startDate, end_date: l.endDate, fields: l.fields, table_view: l.tableView, section_columns: l.columns, item_group: l.itemGroup, item_sort: l.itemSort, show_in_daily: l.showInDaily, show_in_agenda: l.showInAgenda,
  aspiration_id: l.aspirationId, position: l.position, ...(l.folderId !== undefined ? { folder_id: l.folderId } : {}), ...(l.homeTitle !== undefined ? { home_title: l.homeTitle?.trim() || null } : {}), ...(l.cover !== undefined ? { cover: l.cover } : {}), ...(l.sectionTiles !== undefined ? { section_tiles: l.sectionTiles } : {}), ...(l.pageTiles !== undefined ? { page_tiles: l.pageTiles } : {}), ...(l.pageView !== undefined ? { page_view: l.pageView } : {}), ...(l.pagesTitle !== undefined ? { pages_title: l.pagesTitle?.trim().slice(0, 60) || null } : {}), ...(l.paint !== undefined ? { paint: l.paint as unknown as Json } : {}), ...(l.scene !== undefined ? { scene: l.scene } : {}) });
/** `description` is sent only when set, so a database without the Nov 25 column still saves every other section. */
const sectionRow = (s: ListSection) => ({ id: s.id, list_id: s.listId, ...(s.pageId !== undefined ? { page_id: s.pageId } : {}), title: s.title.trim(), ...(s.description !== undefined ? { description: s.description?.trim() || null } : {}), icon: s.icon, accent: s.accent, position: s.position, collapsed: s.collapsed, ...(s.opensMonth !== undefined ? { opens_month: s.opensMonth } : {}), ...(s.width !== undefined ? { width: s.width } : {}) });
const itemRow = (i: ListItem) => ({ id: i.id, list_id: i.listId, section_id: i.sectionId, title: i.title.trim(), notes: i.notes, position: i.position, priority: i.priority, due_date: i.dueDate,
  completed_at: i.completedAt, completed_on: i.completedOn, schedule: i.schedule, field_values: i.fieldValues, link_kind: i.linkKind, link_id: i.linkId, ...(i.blockId !== undefined ? { block_id: i.blockId } : {}), ...(i.pageId !== undefined ? { page_id: i.pageId } : {}) });
/** Originals before their mirrors, so a copied mirror's original exists when it's written. */
const mirrorsLast = (bs: ListBlock[]) => [...bs.filter((b) => b.kind !== "mirror"), ...bs.filter((b) => b.kind === "mirror")];
const blockRow = (b: ListBlock) => ({ id: b.id, list_id: b.listId, ...(b.pageId !== undefined ? { page_id: b.pageId } : {}), section_id: b.sectionId, ...(b.sourceId ? { source_block_id: b.sourceId } : {}), kind: b.kind, position: b.position, width: b.width, data: b.data as unknown as NonNullable<Json> });
const missingTable = (e: { code?: string } | null) => !!e && ["PGRST205", "42P01"].includes(String(e.code));
const pageRow = (p: SpacePage) => ({ id: p.id, list_id: p.listId, parent_id: p.parentId, title: p.title.trim().slice(0, 120) || "Untitled page", icon: p.icon, description: p.description?.trim() || null, cover: p.cover as unknown as Json, paint: p.paint as unknown as Json, position: p.position });
/**
 * New pages, then what the database decided about sharing them: a page added to a space with a live link starts left out
 * of it. A copy of a left-out page stays left out. Other saves never send the flag, so a stale tab can't share a page.
 */
async function insertPages(pages: SpacePage[]) {
  await writePages(() => db().from("space_pages").insert(pages.map((p) => ({ ...pageRow(p), ...(p.shareHidden ? { share_hidden: true } : {}) }))).select("*"));
}
async function writePages(run: () => PromiseLike<{ data: { id: string; share_hidden?: boolean }[] | null; error: unknown }>) {
  let made: { id: string; share_hidden?: boolean }[] = [];
  await write(async () => { const r = await run(); made = r.data ?? []; return r; });
  const flag = new Map(made.flatMap((r) => typeof r.share_hidden === "boolean" ? [[r.id, r.share_hidden] as const] : []));
  if (flag.size) emit({ pages: snap.pages.map((p) => flag.has(p.id) ? { ...p, shareHidden: flag.get(p.id) } : p) });
}
const folderRow = (f: SpaceFolder) => ({ id: f.id, title: f.title.trim().slice(0, 80) || "Folder", icon: f.icon, paint: f.paint as unknown as Json, ...(f.cover !== undefined ? { cover: f.cover as unknown as Json } : {}), ...(f.scene !== undefined ? { scene: f.scene } : {}), position: f.position });
/** New content on a page records which page (only once the database knows about pages). */
const onPage = (page: string | null) => snap.pagesReady ? { pageId: page } : {};
const pageOfSection = (sectionId: string | null, fallback: string | null) => sectionId ? pageOf(snap.sections.find((x) => x.id === sectionId) ?? {}) : fallback;

export async function loadLists(force = false) {
  if (loading && !force) return loading;
  loading = (async () => {
    const since = shiftDate(new Date().toISOString().slice(0, 10), -800);
    const [l, s, i, e, b, t, pg, fo, st] = await Promise.all([
      db().from("lists").select("*").order("position"), db().from("list_sections").select("*").order("position"),
      db().from("list_items").select("*").order("position"), db().from("list_item_events").select("*").gte("period_end", since).order("period_start", { ascending: false }).limit(5000),
      db().from("list_blocks").select("*").order("position"), db().from("list_card_templates").select("*").order("position"),
      db().from("space_pages").select("*").order("position"), db().from("space_folders").select("*").order("position"), db().from("space_templates").select("*").order("position")]);
    const err = l.error ?? s.error ?? i.error ?? e.error ?? (missingTable(b.error) ? null : b.error) ?? (missingTable(t.error) ? null : t.error) ?? (missingTable(pg.error) ? null : pg.error) ?? (missingTable(fo.error) ? null : fo.error) ?? (missingTable(st.error) ? null : st.error);
    if (err) { emit({ loaded: true, error: "Your spaces couldn’t load. Check your connection and try again." }); return; }
    emit({ loaded: true, error: "", lists: (l.data ?? []).map(listFromRow), sections: (s.data ?? []).map(sectionFromRow), items: (i.data ?? []).map(itemFromRow), events: (e.data ?? []).map(eventFromRow),
      blocks: (b.data ?? []).map(blockFromRow), blocksReady: !b.error, cardTemplates: (t.data ?? []).map(templateFromRow), templatesReady: !t.error,
      pages: (pg.data ?? []).map(pageFromRow), folders: (fo.data ?? []).map(folderFromRow), pagesReady: !pg.error && !fo.error,
      spaceTemplates: (st.data ?? []).map(spaceTemplateFromRow), spaceTemplatesReady: !st.error });
  })().finally(() => { loading = null; });
  return loading;
}

/** Saves go out one at a time, in the order they were made, so a rename can't reach the database before the page it renames. */
let queue: Promise<unknown> = Promise.resolve();
function write(run: () => PromiseLike<{ error: unknown }>, message = "That change didn’t save. Your spaces were refreshed from what’s saved.") {
  const done = queue.then(async () => {
    const { error } = await run();
    if (error) { emit({ error: message }); await loadLists(true); throw error; }
  });
  queue = done.catch(() => undefined);
  return done;
}

export function useLists() {
  const s = useSyncExternalStore(subscribe, () => snap, () => snap);
  useEffect(() => { if (!snap.loaded) void loadLists(); }, []);
  return s;
}
export const bundleOf = (s: Snap, listId: string): ListBundle | null => {
  const list = s.lists.find((l) => l.id === listId);
  return list ? { list, sections: s.sections.filter((x) => x.listId === listId).sort((a, b) => a.position - b.position), items: s.items.filter((x) => x.listId === listId).sort((a, b) => a.position - b.position),
    blocks: s.blocks.filter((x) => x.listId === listId).sort((a, b) => a.position - b.position), pages: s.pages.filter((x) => x.listId === listId) } : null;
};
/** One page of a space: its sections, blocks and items (a section's content is on the section's page). */
export const pageBundle = (s: Snap, listId: string, pageId: string | null): ListBundle | null => {
  const all = bundleOf(s, listId); if (!all) return null;
  const sections = all.sections.filter((x) => pageOf(x) === pageId), ids = new Set(sections.map((x) => x.id));
  const here = (x: { sectionId: string | null; pageId?: string | null }) => x.sectionId ? ids.has(x.sectionId) : pageOf(x) === pageId;
  return { ...all, sections, blocks: onlyPlaced(all.blocks.filter(here), all.blocks), items: all.items.filter(here) };
};

async function insertBundle(b: ListBundle) {
  const blocks = snap.blocksReady ? b.blocks : [];
  emit({ lists: [...snap.lists, b.list], sections: [...snap.sections, ...b.sections], items: [...snap.items, ...b.items], blocks: [...snap.blocks, ...blocks] });
  // Read the new row back, so the space knows which settings this database supports (e.g. section tiles).
  const created = await db().from("lists").insert(listRow(b.list)).select().single();
  if (created.error) { emit({ error: "That change didn’t save. Your spaces were refreshed from what’s saved." }); await loadLists(true); throw created.error; }
  if (created.data) { const fresh = listFromRow(created.data); emit({ lists: snap.lists.map((l) => l.id === fresh.id ? fresh : l) }); }
  const pages = snap.pagesReady && b.pages?.length ? pageTree(b.pages, b.list.id).map((x) => x.page) : [];
  if (pages.length) { emit({ pages: [...snap.pages, ...pages] }); await insertPages(pages); }
  if (b.sections.length) await write(() => db().from("list_sections").insert(b.sections.map(sectionRow)));
  if (blocks.length) await write(() => db().from("list_blocks").insert(mirrorsLast(blocks).map(blockRow)));
  if (b.items.length) await write(() => db().from("list_items").insert(b.items.map(itemRow)));
  return b.list.id;
}

/** New space from a starter (or blank), already independent. */
export async function createList(opts: { starterId: string; title?: string; preset?: ListPreset; today: string; year?: number; board?: { id: string; name: string } | null }) {
  return insertBundle(buildStarter({ ...opts, position: snap.lists.length, blocks: snap.blocksReady, pages: snap.pagesReady }));
}

export async function copyList(listId: string, opts: { title: string; isTemplate: boolean; today: string }) {
  const b = bundleOf(snap, listId); if (!b) return null;
  // Making or using a template: a mirror of a card in another space becomes its own card, so nothing stays live-linked.
  if (opts.isTemplate || b.list.isTemplate) b.blocks = standalone(b.blocks, snap.blocks);
  const copy = copyBundle(b, opts); copy.list.position = snap.lists.length;
  return insertBundle(copy);
}

export async function updateList(id: string, patch: Partial<MuseList>) {
  const next = snap.lists.map((l) => l.id === id ? { ...l, ...patch, updatedAt: now() } : l); emit({ lists: next });
  const row = listRow(next.find((l) => l.id === id)!);
  await write(() => db().from("lists").update(row).eq("id", id));
}
export async function deleteList(id: string) {
  const files = [...snap.blocks.filter((b) => b.listId === id).flatMap(imagesOfBlock), ...(snap.lists.find((l) => l.id === id)?.cover ? [snap.lists.find((l) => l.id === id)!.cover!.image] : [])];
  emit({ blocks: snap.blocks.filter((b) => b.listId !== id), pages: snap.pages.filter((p) => p.listId !== id), lists: snap.lists.filter((l) => l.id !== id), sections: snap.sections.filter((s) => s.listId !== id), items: snap.items.filter((i) => i.listId !== id), events: snap.events.filter((e) => e.listId !== id) });
  await write(() => db().from("lists").delete().eq("id", id));
  await releaseImages(files);
}

const pageSections = (listId: string, page: string | null) => snap.sections.filter((x) => x.listId === listId && pageOf(x) === page).sort((a, b) => a.position - b.position);
export async function addSection(listId: string, title: string, page: string | null = null) {
  const s: ListSection = { id: uuid(), listId, ...onPage(page), title: title.trim().slice(0, 80), icon: null, accent: null, position: pageSections(listId, page).length, collapsed: false };
  emit({ sections: [...snap.sections, s] }); await write(() => db().from("list_sections").insert(sectionRow(s))); return s.id;
}
export async function updateSection(id: string, patch: Partial<ListSection>) {
  emit({ sections: snap.sections.map((s) => s.id === id ? { ...s, ...patch } : s) });
  await write(() => db().from("list_sections").update(sectionRow(snap.sections.find((s) => s.id === id)!)).eq("id", id));
}
/** Deleting a section keeps its items: they move to "Unsorted". */
export async function deleteSection(id: string) {
  emit({ sections: snap.sections.filter((s) => s.id !== id), items: snap.items.map((i) => i.sectionId === id ? { ...i, sectionId: null } : i), blocks: snap.blocks.map((b) => b.sectionId === id ? { ...b, sectionId: null } : b) });
  await write(() => db().from("list_sections").delete().eq("id", id));
}
export async function moveSection(id: string, by: -1 | 1) {
  const s = snap.sections.find((x) => x.id === id); if (!s) return;
  const sibs = pageSections(s.listId, pageOf(s)), i = sibs.findIndex((x) => x.id === id), j = i + by;
  if (j < 0 || j >= sibs.length) return;
  [sibs[i], sibs[j]] = [sibs[j], sibs[i]];
  const re = sibs.map((x, k) => ({ ...x, position: k }));
  emit({ sections: snap.sections.map((x) => re.find((r) => r.id === x.id) ?? x) });
  await write(() => db().from("list_sections").upsert(re.map(sectionRow)));
}
/** Drag and drop: the list's sections take the given order. */
export async function reorderSections(listId: string, ids: string[]) {
  const first = snap.sections.find((x) => x.id === ids[0]), sibs = pageSections(listId, first ? pageOf(first) : null);
  const ordered = [...ids.map((id) => sibs.find((s) => s.id === id)).filter((s): s is ListSection => !!s), ...sibs.filter((s) => !ids.includes(s.id))];
  const re = ordered.map((x, k) => ({ ...x, position: k })), changed = re.filter((x) => sibs.find((s) => s.id === x.id)?.position !== x.position);
  if (!changed.length) return;
  emit({ sections: snap.sections.map((x) => re.find((r) => r.id === x.id) ?? x) });
  await write(() => db().from("list_sections").upsert(changed.map(sectionRow)));
}

export async function addItem(listId: string, sectionId: string | null, title: string, extra: Partial<ListItem> = {}) {
  const page = pageOfSection(sectionId, extra.pageId ?? null);
  const sibs = snap.items.filter((i) => i.listId === listId && i.sectionId === sectionId && (sectionId || pageOf(i) === page)), stamp = now();
  const it: ListItem = { id: uuid(), listId, ...onPage(page), sectionId, title: title.trim().slice(0, 300), notes: null, position: sibs.length, priority: null, dueDate: null, completedAt: null, completedOn: null,
    schedule: null, fieldValues: {}, linkKind: null, linkId: null, createdAt: stamp, updatedAt: stamp, ...extra };
  emit({ items: [...snap.items, it] }); await write(() => db().from("list_items").insert(itemRow(it))); return it.id;
}
export async function updateItem(id: string, patch: Partial<ListItem>) {
  emit({ items: snap.items.map((i) => i.id === id ? { ...i, ...patch, updatedAt: now() } : i) });
  await write(() => db().from("list_items").update(itemRow(snap.items.find((i) => i.id === id)!)).eq("id", id));
}
export async function deleteItem(id: string) {
  emit({ items: snap.items.filter((i) => i.id !== id), events: snap.events.filter((e) => e.itemId !== id) });
  await write(() => db().from("list_items").delete().eq("id", id));
}
/**
 * Move an item to a section (or the top area) at an index, inside a given checklist (`blockId`; omitted = that
 * section's first checklist). Renumbers only the two affected checklists.
 */
export async function moveItem(id: string, sectionId: string | null, index: number, blockId?: string) {
  const it = snap.items.find((i) => i.id === id); if (!it) return;
  const listBlocks = snap.blocks.filter((b) => b.listId === it.listId);
  const page = pageOfSection(sectionId, pageOf(it)), pageBlocks = listBlocks.filter((b) => b.sectionId ? true : pageOf(b) === page);
  const target = blockId && !isVirtualId(blockId) ? blockId : blockId ? null : areaView(it.listId, sectionId, pageBlocks, [], false).blocks.find((b) => b.kind === "checklist")?.id ?? null;
  const from = blockOfItem(it, listBlocks);
  const moved: ListItem = { ...it, sectionId, ...(it.pageId !== undefined || snap.pagesReady ? { pageId: page } : {}), ...(it.blockId !== undefined || target ? { blockId: target } : {}) };
  const shownIn = (x: ListItem) => blockOfItem(x, listBlocks);
  const to = shownIn(moved);
  const group = (key: string, sid: string | null, pg: string | null) => snap.items.filter((i) => i.listId === it.listId && i.id !== id && i.sectionId === sid && (sid || pageOf(i) === pg) && shownIn(i) === key).sort((a, b) => a.position - b.position);
  const dest = group(to, sectionId, page); dest.splice(Math.max(0, Math.min(index, dest.length)), 0, moved);
  const changed = [...dest.map((x, k) => ({ ...x, position: k })), ...(from !== to || it.sectionId !== sectionId ? group(from, it.sectionId, pageOf(it)).map((x, k) => ({ ...x, position: k })) : [])];
  emit({ items: snap.items.map((x) => changed.find((c) => c.id === x.id) ?? x) });
  await write(() => db().from("list_items").upsert(changed.map(itemRow)));
}

/* ---------- Spaces: content blocks ---------- */

/** The blocks of one area: a section, or the top area of a page (`page`, null = main page). Rows a collection holds come after everything on show, so a place on screen is a place here. */
const areaBlocks = (listId: string, sectionId: string | null, page: string | null = null) => { const held = heldRows(snap.blocks.filter((b) => b.listId === listId)), last = (b: ListBlock) => held.has(b.id) ? 1 : 0; return snap.blocks.filter((b) => b.listId === listId && b.sectionId === sectionId && (sectionId !== null || pageOf(b) === page)).sort((a, b) => last(a) - last(b) || a.position - b.position || a.createdAt.localeCompare(b.createdAt)); };
/** How many of them are on show. */
const shownIn = (area: ListBlock[]) => { const held = heldRows(snap.blocks); return area.filter((b) => !held.has(b.id)).length; };
async function saveBlocks(changed: ListBlock[]) { if (changed.length) await write(() => db().from("list_blocks").upsert(changed.map(blockRow))); }
const renumber = (xs: ListBlock[]) => xs.map((x, k) => ({ ...x, position: k }));

/** Add a block to an area at `index` (end by default). Older loose items get a real checklist first, so order holds. */
export async function addBlock(listId: string, sectionId: string | null, kind: BlockKind, data: BlockData, opts: { width?: BlockWidth; index?: number; /** The page whose top area this goes in (sections know their own page). */ page?: string | null; /** A mirror's original card. */ sourceId?: string } = {}) {
  if (!snap.blocksReady) { emit({ error: "Spaces need a quick update before this can save. Refresh in a minute." }); throw Error("blocks unavailable"); }
  const page = pageOfSection(sectionId, opts.page ?? null);
  if (kind !== "checklist") await ensureChecklist(listId, sectionId, false, page);
  const stamp = now(), b: ListBlock = { id: uuid(), listId, ...onPage(page), sectionId, ...(opts.sourceId ? { sourceId: opts.sourceId } : {}), kind, position: 0, width: opts.width ?? "full", data, createdAt: stamp, updatedAt: stamp };
  const area = areaBlocks(listId, sectionId, page), before = new Map(area.map((x) => [x.id, x.position]));
  // A new row goes to the end; anything else goes among what's on show.
  const end = collectionOf(b) ? area.length : shownIn(area);
  area.splice(Math.max(0, Math.min(opts.index ?? end, end)), 0, b);
  const re = renumber(area), mine = re.find((x) => x.id === b.id)!;
  emit({ blocks: [...snap.blocks.map((x) => re.find((r) => r.id === x.id) ?? x), mine] });
  await write(() => db().from("list_blocks").insert(blockRow(mine)));
  await saveBlocks(re.filter((x) => x.id !== b.id && before.get(x.id) !== x.position));
  return b.id;
}

/**
 * The area's real checklist (creating one at the top when older loose items, or a virtual checklist, need a home).
 * `always` creates one even when nothing needs it.
 */
export async function ensureChecklist(listId: string, sectionId: string | null, always = true, page: string | null = null) {
  page = pageOfSection(sectionId, page);
  const area = areaBlocks(listId, sectionId, page), existing = area.find((b) => b.kind === "checklist");
  if (existing) return existing.id;
  const loose = snap.items.filter((i) => i.listId === listId && i.sectionId === sectionId && (sectionId !== null || pageOf(i) === page));
  if (!loose.length && !always) return null;
  const stamp = now(), b: ListBlock = { id: uuid(), listId, ...onPage(page), sectionId, kind: "checklist", position: 0, width: "full", data: {}, createdAt: stamp, updatedAt: stamp };
  const re = renumber([b, ...area]);
  emit({ blocks: [...snap.blocks.map((x) => re.find((r) => r.id === x.id) ?? x), b], items: snap.items.map((i) => loose.some((l) => l.id === i.id) ? { ...i, blockId: b.id } : i) });
  await write(() => db().from("list_blocks").insert(blockRow(b)));
  await saveBlocks(re.filter((x) => x.id !== b.id));
  if (loose.length) await write(() => db().from("list_items").update({ block_id: b.id }).in("id", loose.map((i) => i.id)));
  return b.id;
}
/** A real block id for something on screen (a virtual checklist becomes real first). */
export async function realBlockId(id: string, listId: string, sectionId: string | null, page: string | null = null) { return isVirtualId(id) ? (await ensureChecklist(listId, sectionId, true, page))! : id; }

export async function updateBlock(id: string, patch: { data?: BlockData; width?: BlockWidth }) {
  const cur = snap.blocks.find((b) => b.id === id); if (!cur) return;
  const next = { ...cur, ...patch, updatedAt: now() };
  emit({ blocks: snap.blocks.map((b) => b.id === id ? next : b) });
  await write(() => db().from("list_blocks").update({ data: next.data as unknown as NonNullable<Json>, width: next.width }).eq("id", id));
}

/** Change part of a block's data, on top of whatever is saved now (so renaming a note never drops words still being typed). */
export async function patchBlock(id: string, patch: Record<string, unknown>) {
  const cur = snap.blocks.find((b) => b.id === id); if (!cur) return;
  await updateBlock(id, { data: { ...cur.data, ...patch } as BlockData });
}

/** Delete a block. A checklist takes the items it shows with it (the confirmation says how many). Photos no longer used anywhere are removed. */
export async function deleteBlock(id: string, itemIds: string[] = []) {
  const cur = snap.blocks.find((b) => b.id === id); if (!cur) return;
  // A card's mirrors go with it (the database does the same); removing a mirror never touches its original.
  emit({ blocks: snap.blocks.filter((b) => b.id !== id && b.sourceId !== id), items: snap.items.filter((i) => !itemIds.includes(i.id)), events: snap.events.filter((e) => !itemIds.includes(e.itemId)) });
  if (itemIds.length) await write(() => db().from("list_items").delete().in("id", itemIds));
  await write(() => db().from("list_blocks").delete().eq("id", id));
  await releaseImages(imagesOfBlock(cur));
}

export async function duplicateBlock(id: string) {
  const cur = snap.blocks.find((b) => b.id === id); if (!cur || cur.kind === "checklist") return null;
  const index = areaBlocks(cur.listId, cur.sectionId, pageOf(cur)).findIndex((b) => b.id === id) + 1;
  // Duplicating a mirror makes an independent card from its original (a duplicate is always its own record).
  if (cur.kind === "mirror") { const src = snap.blocks.find((b) => b.id === cur.sourceId && b.kind === "card"); if (!src) return null; return addBlock(cur.listId, cur.sectionId, "card", structuredClone(src.data), { width: cur.width, index, page: pageOf(cur) }); }
  return addBlock(cur.listId, cur.sectionId, cur.kind, structuredClone(cur.data), { width: cur.width, index, page: pageOf(cur) });
}

/* ---------- Spaces: collections (rows several widgets can show) ---------- */

/** A new row at the end, beside the ones there are (or on the widget's own page when it's the first). */
export async function addRow(widgetId: string, title: string, shape: (c: CardData) => CardData = (c) => c) {
  const w = snap.blocks.find((b) => b.id === widgetId); if (w?.kind !== "widget") return null;
  let data = w.data as WidgetData;
  if (!data.collection) { data = { ...data, collection: uuid() }; await updateBlock(w.id, { data }); }
  const rows = rowsOf(snap.blocks, w.listId, data.collection), at = rows[rows.length - 1] ?? w;
  return addBlock(w.listId, at.sectionId, "card", shape(newRow(rows, data, title.trim().slice(0, 200))), { width: "half", page: pageOf(at) });
}
export async function moveRow(id: string, to: number) {
  const cur = snap.blocks.find((b) => b.id === id), c = cur && collectionOf(cur); if (!cur || !c) return;
  const at = new Map(movedRows(rowsOf(snap.blocks, cur.listId, c), id, to).map((p) => [p.id, p.position])); if (!at.size) return;
  const changed = snap.blocks.filter((b) => at.has(b.id)).map((b) => ({ ...b, position: at.get(b.id)! }));
  emit({ blocks: snap.blocks.map((b) => changed.find((x) => x.id === b.id) ?? b) });
  await saveBlocks(changed);
}
/** Change every row of a widget's collection, and the empty row new ones start from (a column's choices, a new column). */
export async function updateRows(widgetId: string, change: (c: CardData) => CardData) {
  const w = snap.blocks.find((b) => b.id === widgetId), c = w?.kind === "widget" ? (w.data as WidgetData).collection : undefined; if (!w) return;
  const changed = snap.blocks.flatMap((b): ListBlock[] => {
    if (b.listId !== w.listId) return [];
    if (c && collectionOf(b) === c) return [{ ...b, data: change(b.data as CardData) }];
    const d = b.data as WidgetData; return b.id === w.id || (b.kind === "widget" && c && d.collection === c) ? [{ ...b, data: { ...d, row: change(d.row ?? rowShape((rowsOf(snap.blocks, w.listId, c)[0]?.data as CardData | undefined) ?? defaultRow())) } }] : [];
  });
  emit({ blocks: snap.blocks.map((b) => changed.find((x) => x.id === b.id) ?? b) });
  await saveBlocks(changed);
}
/** Point a new space's vision board card at a board (the board itself stays in Vision Boards). */
export async function connectBoard(listId: string, board: { id: string; title: string }) {
  const b = snap.blocks.find((x) => x.listId === listId && x.kind === "widget" && (x.data as WidgetData).type === "connect" && (x.data as WidgetData).ref?.kind === "vision-board");
  if (b) await updateBlock(b.id, { data: { ...b.data, ref: { ...(b.data as WidgetData).ref!, id: board.id, name: board.title.slice(0, 120) } } as WidgetData });
}

/** Show a card in another place: a mirror (same record; edits anywhere show everywhere). A mirror of a mirror shows its original. */
export async function addMirror(sourceId: string, listId: string, sectionId: string | null, page: string | null) {
  let src = snap.blocks.find((b) => b.id === sourceId); if (src?.kind === "mirror") src = snap.blocks.find((b) => b.id === src!.sourceId);
  if (!src || src.kind !== "card") return null;
  return addBlock(listId, sectionId, "mirror", {}, { width: src.width, page, sourceId: src.id });
}

/** Move a block to an area at an index (its checklist items travel with it). */
export async function moveBlock(id: string, sectionId: string | null, index: number) {
  const cur = snap.blocks.find((b) => b.id === id); if (!cur) return;
  const page = pageOfSection(sectionId, pageOf(cur)), samePage = page === pageOf(cur);
  if (cur.sectionId !== sectionId || !samePage) await ensureChecklist(cur.listId, sectionId, false, page);
  const fromArea = areaBlocks(cur.listId, cur.sectionId, pageOf(cur)).filter((b) => b.id !== id);
  const toArea = cur.sectionId === sectionId && samePage ? fromArea : areaBlocks(cur.listId, sectionId, page);
  toArea.splice(Math.max(0, Math.min(index, collectionOf(cur) ? toArea.length : shownIn(toArea))), 0, { ...cur, sectionId, ...(cur.pageId !== undefined || snap.pagesReady ? { pageId: page } : {}) });
  const moved = cur.sectionId !== sectionId || !samePage;
  const changed = [...renumber(toArea), ...(moved ? renumber(fromArea) : [])];
  const carried = cur.kind === "checklist" && moved ? snap.items.filter((i) => i.listId === cur.listId && blockOfItem(i, snap.blocks.filter((b) => b.listId === cur.listId)) === id) : [];
  emit({ blocks: snap.blocks.map((x) => changed.find((c) => c.id === x.id) ?? x), items: snap.items.map((i) => carried.some((c) => c.id === i.id) ? { ...i, sectionId, blockId: id, ...(snap.pagesReady ? { pageId: page } : {}) } : i) });
  await saveBlocks(changed);
  if (carried.length) await write(() => db().from("list_items").update({ section_id: sectionId, block_id: id, ...(snap.pagesReady ? { page_id: page } : {}) }).in("id", carried.map((i) => i.id)));
}

/** Move up or down within its own area. */
export async function moveBlockBy(id: string, by: -1 | 1) {
  const cur = snap.blocks.find((b) => b.id === id); if (!cur) return;
  const i = areaBlocks(cur.listId, cur.sectionId, pageOf(cur)).findIndex((b) => b.id === id);
  return moveBlock(id, cur.sectionId, Math.max(0, i + by));
}
/** Deleting a virtual checklist (older loose items) deletes those items. */
export async function deleteItems(ids: string[]) {
  if (!ids.length) return;
  emit({ items: snap.items.filter((i) => !ids.includes(i.id)), events: snap.events.filter((e) => !ids.includes(e.itemId)) });
  await write(() => db().from("list_items").delete().in("id", ids));
}

/* ---------- Spaces: card templates (My templates, usable in any space) ---------- */

type TemplateStructure = Pick<CardTemplate, "preset" | "icon" | "fields" | "display" | "preview" | "aside" | "look">;
const templateRow = (t: CardTemplate) => ({ id: t.id, name: t.name.trim().slice(0, 80) || "Card", preset: t.preset, icon: t.icon, fields: t.fields as unknown as NonNullable<Json>, display: { mode: t.display, preview: t.preview, ...(t.aside ? { aside: t.aside } : {}), ...(t.look ? { look: t.look } : {}), ...(t.parts?.length ? { parts: t.parts } : {}) } as unknown as NonNullable<Json>, position: t.position, updated_at: t.updatedAt });
export async function createCardTemplate(name: string, structure: TemplateStructure) {
  if (!snap.templatesReady) { emit({ error: "Card templates need a quick update before they can save. Refresh in a minute." }); throw Error("templates unavailable"); }
  const stamp = now(), t: CardTemplate = { id: uuid(), name: name.trim().slice(0, 80) || "Card", ...structure, position: snap.cardTemplates.length, createdAt: stamp, updatedAt: stamp };
  emit({ cardTemplates: [...snap.cardTemplates, t] });
  await write(() => db().from("list_card_templates").insert(templateRow(t)));
  return t.id;
}
/** Editing a template changes future cards only; cards already made keep their own fields. */
export async function updateCardTemplate(id: string, patch: Partial<Omit<CardTemplate, "id">>) {
  const cur = snap.cardTemplates.find((t) => t.id === id); if (!cur) return;
  const next = { ...cur, ...patch, updatedAt: now() };
  emit({ cardTemplates: snap.cardTemplates.map((t) => t.id === id ? next : t) });
  await write(() => db().from("list_card_templates").update(templateRow(next)).eq("id", id));
}
export async function duplicateCardTemplate(id: string) {
  const cur = snap.cardTemplates.find((t) => t.id === id); if (!cur) return null;
  return createCardTemplate(`${cur.name} copy`, structuredClone({ preset: cur.preset, icon: cur.icon, fields: cur.fields, display: cur.display, preview: cur.preview, aside: cur.aside, look: cur.look, ...(cur.parts ? { parts: cur.parts } : {}) }));
}
/** Deleting a template never touches the cards made from it. */
export async function deleteCardTemplate(id: string) {
  emit({ cardTemplates: snap.cardTemplates.filter((t) => t.id !== id) });
  await write(() => db().from("list_card_templates").delete().eq("id", id));
}

/* ---------- Spaces: duplicate a section ---------- */

/**
 * Duplicate a section right after itself.
 * - Structure: the same blocks, layout and card field definitions, with nothing personal: cards keep their fields
 *   but no values, title or photo; notes, links and photo galleries start empty; checklists keep their names but no items.
 * - With content: independent copies of everything written (photos are shared by reference). Checklist items come
 *   unticked, with no history and no Planner link; repeating items restart from today, like any Spaces copy.
 */
export async function duplicateSection(sectionId: string, withContent: boolean, today: string) {
  const src = snap.sections.find((x) => x.id === sectionId); if (!src) return null;
  const sibs = pageSections(src.listId, pageOf(src)), at = sibs.findIndex((x) => x.id === sectionId) + 1;
  const stamp = now(), copy: ListSection = { ...src, id: uuid(), title: `${src.title} copy`.slice(0, 80), collapsed: false, position: at };
  const shifted = sibs.slice(at).map((x, k) => ({ ...x, position: at + 1 + k }));
  const srcBlocks = areaBlocks(src.listId, sectionId), ids = new Map(srcBlocks.map((b) => [b.id, uuid()]));
  const blank = (b: ListBlock): BlockData => withContent ? structuredClone(b.data) : blankData(b);
  const blocks: ListBlock[] = rekey((withContent ? srcBlocks : withoutRows(srcBlocks)).map((b) => ({ ...b, id: ids.get(b.id)!, ...(b.sourceId ? { sourceId: ids.get(b.sourceId) ?? b.sourceId } : {}), ...(src.pageId !== undefined ? { pageId: pageOf(src) } : {}), sectionId: copy.id, data: blank(b), createdAt: stamp, updatedAt: stamp })), { pages: new Map(), sameSpace: true, keepLinks: true });
  const listBlocks = snap.blocks.filter((b) => b.listId === src.listId);
  const items: ListItem[] = !withContent ? [] : snap.items.filter((i) => i.listId === src.listId && i.sectionId === sectionId).map((i) => {
    const shown = blockOfItem(i, listBlocks);
    return { ...i, id: uuid(), ...(src.pageId !== undefined ? { pageId: pageOf(src) } : {}), sectionId: copy.id, ...(i.blockId !== undefined || ids.has(shown) ? { blockId: ids.get(shown) ?? null } : {}), completedAt: null, completedOn: null, linkKind: null, linkId: null,
      schedule: i.schedule ? { ...i.schedule, anchor: today, since: today } : null, createdAt: stamp, updatedAt: stamp };
  });
  emit({ sections: [...snap.sections.map((x) => shifted.find((y) => y.id === x.id) ?? x), copy], blocks: [...snap.blocks, ...blocks], items: [...snap.items, ...items] });
  if (shifted.length) await write(() => db().from("list_sections").upsert(shifted.map(sectionRow)));
  await write(() => db().from("list_sections").insert(sectionRow(copy)));
  if (blocks.length) await write(() => db().from("list_blocks").insert(mirrorsLast(blocks).map(blockRow)));
  if (items.length) await write(() => db().from("list_items").insert(items.map(itemRow)));
  return copy.id;
}

/* ---------- Spaces 2.0: pages ---------- */

const needPages = () => { if (!snap.pagesReady) { emit({ error: "Pages need a quick update before they can save. Refresh in a minute." }); throw Error("pages unavailable"); } };
const siblingPages = (listId: string, parentId: string | null) => snap.pages.filter((p) => p.listId === listId && p.parentId === parentId).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));

/** A new, empty page at the end of `parentId`'s pages (null = top level). */
export async function addPage(listId: string, parentId: string | null, title: string, extra: Partial<Pick<SpacePage, "icon" | "description">> = {}) {
  needPages();
  if (parentId && !canMovePage([...snap.pages, { id: "new", listId, parentId, title: "", icon: null, description: null, cover: null, paint: null, position: 0, createdAt: "", updatedAt: "" }], "new", parentId)) { emit({ error: "Pages can nest up to five levels." }); throw Error("too deep"); }
  const stamp = now(), p: SpacePage = { id: uuid(), listId, parentId, title: title.trim().slice(0, 120) || "Untitled page", icon: extra.icon ?? null, description: extra.description ?? null, cover: null, paint: null, position: siblingPages(listId, parentId).length, createdAt: stamp, updatedAt: stamp };
  emit({ pages: [...snap.pages, p] });
  await insertPages([p]);
  return p.id;
}
export async function updatePage(id: string, patch: Partial<Pick<SpacePage, "title" | "icon" | "description" | "cover" | "paint" | "shareHidden">>) {
  const cur = snap.pages.find((p) => p.id === id); if (!cur) return;
  const next = { ...cur, ...patch, updatedAt: now() };
  emit({ pages: snap.pages.map((p) => p.id === id ? next : p) });
  await write(() => db().from("space_pages").update({ ...pageRow(next), ...(patch.shareHidden !== undefined ? { share_hidden: patch.shareHidden } : {}) }).eq("id", id));
}
/** Move a page under another page (or to the top level) at an index among its new siblings. */
export async function movePage(id: string, parentId: string | null, index: number) {
  const cur = snap.pages.find((p) => p.id === id); if (!cur) return;
  if (!canMovePage(snap.pages, id, parentId)) { emit({ error: parentId && pageSubtree(snap.pages, id).has(parentId) ? "A page can’t go inside itself." : "Pages can nest up to five levels." }); return; }
  const from = siblingPages(cur.listId, cur.parentId).filter((p) => p.id !== id), to = cur.parentId === parentId ? from : siblingPages(cur.listId, parentId).filter((p) => p.id !== id);
  to.splice(Math.max(0, Math.min(index, to.length)), 0, { ...cur, parentId });
  const re = [...to.map((p, k) => ({ ...p, position: k })), ...(cur.parentId !== parentId ? from.map((p, k) => ({ ...p, position: k })) : [])];
  const changed = re.filter((p) => { const was = snap.pages.find((x) => x.id === p.id)!; return was.position !== p.position || was.parentId !== p.parentId; });
  if (!changed.length) return;
  emit({ pages: snap.pages.map((p) => changed.find((c) => c.id === p.id) ?? p) });
  // The moved page first, so its new parent is in place before its siblings renumber.
  const moved = changed.find((p) => p.id === id);
  if (moved) await writePages(() => db().from("space_pages").update({ parent_id: moved.parentId, position: moved.position }).eq("id", id).select("*"));
  const rest = changed.filter((p) => p.id !== id);
  if (rest.length) await write(() => db().from("space_pages").upsert(rest.map(pageRow)));
}
export async function movePageBy(id: string, by: -1 | 1) {
  const cur = snap.pages.find((p) => p.id === id); if (!cur) return;
  const i = siblingPages(cur.listId, cur.parentId).findIndex((p) => p.id === id);
  return movePage(id, cur.parentId, Math.max(0, i + by));
}
/** What deleting a page would remove: the page, its subpages and everything on them. */
export function pageDeletion(id: string) {
  const ids = pageSubtree(snap.pages, id), on = (x: { pageId?: string | null; sectionId: string | null }) => x.sectionId ? ids.has(pageOf(snap.sections.find((sec) => sec.id === x.sectionId) ?? {}) ?? "") : ids.has(pageOf(x) ?? "");
  return { pages: ids.size, sections: snap.sections.filter((x) => ids.has(pageOf(x) ?? "")).length, blocks: snap.blocks.filter(on).length, items: snap.items.filter(on).length, ids, on };
}
export async function deletePage(id: string) {
  const cur = snap.pages.find((p) => p.id === id); if (!cur) return;
  const { ids, on } = pageDeletion(id);
  const gone = snap.blocks.filter(on), files = [...gone.flatMap(imagesOfBlock), ...snap.pages.filter((p) => ids.has(p.id) && p.cover).map((p) => p.cover!.image)];
  const goneItems = new Set(snap.items.filter(on).map((i) => i.id));
  emit({ pages: snap.pages.filter((p) => !ids.has(p.id)), sections: snap.sections.filter((x) => !ids.has(pageOf(x) ?? "")), blocks: snap.blocks.filter((b) => !on(b)), items: snap.items.filter((i) => !goneItems.has(i.id)), events: snap.events.filter((e) => !goneItems.has(e.itemId)) });
  await write(() => db().from("space_pages").delete().eq("id", id));
  // Renumber the siblings it leaves behind.
  const left = siblingPages(cur.listId, cur.parentId).map((p, k) => ({ ...p, position: k })).filter((p) => snap.pages.find((x) => x.id === p.id)?.position !== p.position);
  if (left.length) { emit({ pages: snap.pages.map((p) => left.find((l) => l.id === p.id) ?? p) }); await write(() => db().from("space_pages").upsert(left.map(pageRow))); }
  await releaseImages(files);
}
/**
 * Duplicate a page (and its subpages) right after itself, with independent copies of everything on it. Checklist items
 * come unticked with no history or Planner link, as with any Spaces copy. Photos are shared by reference.
 */
export async function duplicatePage(id: string, today: string) {
  needPages();
  const cur = snap.pages.find((p) => p.id === id); if (!cur) return null;
  const ids = pageSubtree(snap.pages, id), pageIds = new Map([...ids].map((x) => [x, uuid()])), stamp = now();
  const sibs = siblingPages(cur.listId, cur.parentId), at = sibs.findIndex((p) => p.id === id) + 1;
  const shifted = sibs.slice(at).map((p, k) => ({ ...p, position: at + 1 + k }));
  const pages = pageTree(snap.pages.filter((p) => ids.has(p.id)).map((p) => p.id === id ? { ...p, parentId: null } : p), cur.listId)
    .map(({ page: p }) => ({ ...p, id: pageIds.get(p.id)!, parentId: p.id === id ? cur.parentId : pageIds.get(p.parentId!) ?? null, title: p.id === id ? `${p.title} copy`.slice(0, 120) : p.title, position: p.id === id ? at : p.position, createdAt: stamp, updatedAt: stamp }));
  const secs = snap.sections.filter((x) => ids.has(pageOf(x) ?? "")), secIds = new Map(secs.map((x) => [x.id, uuid()]));
  const on = (x: { pageId?: string | null; sectionId: string | null }) => x.sectionId ? secIds.has(x.sectionId) : ids.has(pageOf(x) ?? "");
  const srcBlocks = snap.blocks.filter(on), blockIds = new Map(srcBlocks.map((b) => [b.id, uuid()]));
  const newPage = (x: { pageId?: string | null; sectionId: string | null }) => pageIds.get(x.sectionId ? pageOf(snap.sections.find((sec) => sec.id === x.sectionId)!) ?? "" : pageOf(x) ?? "") ?? null;
  const sections = secs.map((x) => ({ ...x, id: secIds.get(x.id)!, pageId: pageIds.get(pageOf(x)!)! }));
  const blocks = rekey(srcBlocks.map((b) => ({ ...b, id: blockIds.get(b.id)!, ...(b.sourceId ? { sourceId: blockIds.get(b.sourceId) ?? b.sourceId } : {}), pageId: newPage(b), sectionId: b.sectionId ? secIds.get(b.sectionId)! : null, data: structuredClone(b.data), createdAt: stamp, updatedAt: stamp })), { pages: pageIds, sameSpace: true, keepLinks: true });
  const listBlocks = snap.blocks.filter((b) => b.listId === cur.listId);
  const items = snap.items.filter(on).map((i) => { const shown = blockOfItem(i, listBlocks); return { ...i, id: uuid(), pageId: newPage(i), sectionId: i.sectionId ? secIds.get(i.sectionId)! : null, ...(i.blockId !== undefined || blockIds.has(shown) ? { blockId: blockIds.get(shown) ?? null } : {}),
    completedAt: null, completedOn: null, linkKind: null, linkId: null, schedule: i.schedule ? { ...i.schedule, anchor: today, since: today } : null, createdAt: stamp, updatedAt: stamp }; });
  emit({ pages: [...snap.pages.map((p) => shifted.find((x) => x.id === p.id) ?? p), ...pages], sections: [...snap.sections, ...sections], blocks: [...snap.blocks, ...blocks], items: [...snap.items, ...items] });
  if (shifted.length) await write(() => db().from("space_pages").upsert(shifted.map(pageRow)));
  await insertPages(pages);
  if (sections.length) await write(() => db().from("list_sections").insert(sections.map(sectionRow)));
  if (blocks.length) await write(() => db().from("list_blocks").insert(mirrorsLast(blocks).map(blockRow)));
  if (items.length) await write(() => db().from("list_items").insert(items.map(itemRow)));
  return pageIds.get(id)!;
}

/* ---------- Spaces 2.0: folders ---------- */

export async function createFolder(title: string, icon: string | null = null) {
  needPages();
  const stamp = now(), f: SpaceFolder = { id: uuid(), title: title.trim().slice(0, 80) || "Folder", icon, paint: null, position: snap.folders.length, createdAt: stamp, updatedAt: stamp };
  emit({ folders: [...snap.folders, f] });
  await write(() => db().from("space_folders").insert(folderRow(f)));
  return f.id;
}
export async function updateFolder(id: string, patch: Partial<Pick<SpaceFolder, "title" | "icon" | "paint" | "cover" | "scene">>) {
  const cur = snap.folders.find((f) => f.id === id); if (!cur) return;
  const next = { ...cur, ...patch, updatedAt: now() };
  emit({ folders: snap.folders.map((f) => f.id === id ? next : f) });
  await write(() => db().from("space_folders").update(folderRow(next)).eq("id", id));
}
/** Deleting a folder never deletes its spaces: they go back to the library. */
export async function deleteFolder(id: string) {
  emit({ folders: snap.folders.filter((f) => f.id !== id), lists: snap.lists.map((l) => l.folderId === id ? { ...l, folderId: null } : l) });
  await write(() => db().from("space_folders").delete().eq("id", id));
}
export async function reorderFolders(ids: string[]) {
  const ordered = [...ids.map((id) => snap.folders.find((f) => f.id === id)).filter((f): f is SpaceFolder => !!f), ...snap.folders.filter((f) => !ids.includes(f.id))].map((f, k) => ({ ...f, position: k }));
  const changed = ordered.filter((f) => snap.folders.find((x) => x.id === f.id)?.position !== f.position);
  if (!changed.length) return;
  emit({ folders: snap.folders.map((f) => changed.find((c) => c.id === f.id) ?? f) });
  await write(() => db().from("space_folders").upsert(changed.map(folderRow)));
}
export async function moveListToFolder(listId: string, folderId: string | null) {
  needPages();
  emit({ lists: snap.lists.map((l) => l.id === listId ? { ...l, folderId } : l) });
  await write(() => db().from("lists").update({ folder_id: folderId }).eq("id", listId));
}

/* ---------- Spaces: photos ---------- */

let owner: string | null = null;
async function ownerId() { if (owner) return owner; const { data } = await db().auth.getUser(); owner = data.user?.id ?? null; if (!owner) throw Error("Sign in again to add photos."); return owner; }
/** Upload a private photo for a block or a cover (same private bucket and preparation as Vision Boards). */
export async function uploadSpaceImage(folderId: string, file: File): Promise<SpaceImage> {
  const img = await uploadBoardImage(await ownerId(), folderId, file, { allowJpeg: true, keepTransparency: true });
  return { id: img.id, path: img.path, thumbnailPath: img.thumbnailPath, width: img.width, height: img.height, mime: img.mime, ...(img.alpha ? { alpha: true } : {}) };
}
/** Remove files only when no block or cover still refers to them (copies and templates share files). */
export async function releaseImages(images: SpaceImage[]) {
  if (!images.length) return;
  const used = new Set<string>();
  for (const b of snap.blocks) for (const i of imagesOfBlock(b)) used.add(i.path);
  for (const l of snap.lists) if (l.cover) used.add(l.cover.image.path);
  for (const p of snap.pages) if (p.cover) used.add(p.cover.image.path);
  for (const f of snap.folders) if (f.cover) used.add(f.cover.image.path);
  for (const t of snap.spaceTemplates) for (const i of templateImages(t)) used.add(i.path);
  const gone = images.filter((i) => !used.has(i.path)).flatMap((i) => [i.path, i.thumbnailPath]);
  if (gone.length) await db().storage.from(boardImageBucket).remove(gone).catch(() => undefined);
}
export const cardOf = (b: ListBlock) => b.data as CardData;

export async function resetChecklist(listId: string) {
  const ids = snap.items.filter((i) => i.listId === listId && !i.schedule && i.completedAt).map((i) => i.id);
  if (!ids.length) return;
  emit({ items: snap.items.map((i) => ids.includes(i.id) ? { ...i, completedAt: null, completedOn: null } : i) });
  await write(() => db().from("list_items").update({ completed_at: null, completed_on: null }).in("id", ids));
}

/* ---------- completion, skipping, rescheduling ---------- */

const eventsOf = (itemId: string) => snap.events.filter((e) => e.itemId === itemId);
async function putEvent(e: Omit<ListEvent, "id" | "recordedAt">) {
  const full: ListEvent = { ...e, id: uuid(), recordedAt: now() };
  emit({ events: [full, ...snap.events.filter((x) => !(x.itemId === e.itemId && x.periodStart === e.periodStart && x.kind === e.kind))] });
  await write(() => db().from("list_item_events").upsert({ id: full.id, list_id: full.listId, item_id: full.itemId, kind: full.kind, period_start: full.periodStart, period_end: full.periodEnd,
    moved_to: full.movedTo ?? null, occurred_on: full.occurredOn ?? null, source: full.source }, { onConflict: "item_id,period_start,kind" }));
}
async function dropEvent(itemId: string, periodStart: string, kind: ListEvent["kind"]) {
  emit({ events: snap.events.filter((x) => !(x.itemId === itemId && x.periodStart === periodStart && x.kind === kind)) });
  await write(() => db().from("list_item_events").delete().eq("item_id", itemId).eq("period_start", periodStart).eq("kind", kind));
}

/**
 * Check/uncheck. One-off items store completion on the item. Scheduled items record (or undo) a completion for the
 * CURRENT period only — the series and its history stay; next period starts unchecked.
 */
export async function toggleItem(item: ListItem, today: string) {
  if (!item.schedule) {
    const done = !item.completedAt;
    return updateItem(item.id, { completedAt: done ? now() : null, completedOn: done ? today : null });
  }
  const p = periodFor(item.schedule, today); if (!p) return;
  const own = eventsOf(item.id).filter((e) => e.periodStart === p.start);
  if (own.some((e) => e.kind === "completed")) return dropEvent(item.id, p.start, "completed");
  if (own.some((e) => e.kind === "skipped")) await dropEvent(item.id, p.start, "skipped");
  return putEvent({ itemId: item.id, listId: item.listId, kind: "completed", periodStart: p.start, periodEnd: p.end, occurredOn: today, source: "list" });
}
export async function skipPeriod(item: ListItem, today: string, skip: boolean) {
  if (!item.schedule) return; const p = periodFor(item.schedule, today); if (!p) return;
  if (!skip) return dropEvent(item.id, p.start, "skipped");
  if (eventsOf(item.id).some((e) => e.periodStart === p.start && e.kind === "completed")) await dropEvent(item.id, p.start, "completed");
  return putEvent({ itemId: item.id, listId: item.listId, kind: "skipped", periodStart: p.start, periodEnd: p.end, source: "list" });
}
/** Move this period's planned day (the series is untouched). `to=null` puts it back. */
export async function reschedulePeriod(item: ListItem, today: string, to: string | null) {
  if (!item.schedule) return; const p = periodFor(item.schedule, today); if (!p) return;
  if (!to || to === p.start) return dropEvent(item.id, p.start, "rescheduled");
  return putEvent({ itemId: item.id, listId: item.listId, kind: "rescheduled", periodStart: p.start, periodEnd: p.end, movedTo: to, source: "list" });
}
/** Undo a single recorded history entry (e.g. an accidental completion in a past period). */
export async function removeEvent(itemId: string, periodStart: string, kind: ListEvent["kind"]) { return dropEvent(itemId, periodStart, kind); }
/** Changing a schedule keeps all history; missed periods are counted from the change onward. */
export async function setSchedule(item: ListItem, schedule: ListSchedule | null, today: string) {
  return updateItem(item.id, { schedule: schedule ? { ...schedule, since: today } : null, completedAt: null, completedOn: null });
}
export async function importEvents(rows: Omit<ListEvent, "id" | "recordedAt">[]) { for (const r of rows) await putEvent(r); }
export const listsSnapshot = () => snap;

/**
 * Keep the history copy of a linked task in step with the Planner (only writes what changed). The Planner stays the
 * source of truth while linked; these copies are what remain if the item is unlinked or the task is deleted.
 */
export async function syncTaskCopies(itemId: string, desired: Omit<ListEvent, "id" | "recordedAt">[]) {
  const key = (e: { periodStart: string; kind: string }) => `${e.periodStart}|${e.kind}`;
  const copies = snap.events.filter((e) => e.itemId === itemId && e.source === "task"), want = new Map(desired.map((d) => [key(d), d]));
  for (const d of desired) {
    const c = copies.find((x) => key(x) === key(d));
    if (!c || c.occurredOn !== d.occurredOn || c.movedTo !== d.movedTo) await putEvent(d);
  }
  for (const c of copies) if (!want.has(key(c))) await dropEvent(itemId, c.periodStart, c.kind);
}

/* ---------- Spaces 2.0: section and page templates ---------- */

const spaceTemplateRow = (t: SpaceTemplate) => ({ id: t.id, kind: t.kind, name: t.name.trim().slice(0, 80) || "Template", icon: t.icon, filled: t.filled, payload: t.payload as unknown as Json, position: t.position });
const needTemplates = () => { if (!snap.spaceTemplatesReady) { emit({ error: "Templates need a quick update before they can save. Refresh in a minute." }); throw Error("templates unavailable"); } };

/** Save a section, or a page with its subpages, as a template: a snapshot, never a link to the original. */
export async function saveSpaceTemplate(kind: TemplateKind, sourceId: string, name: string, filled: boolean) {
  needTemplates();
  const payload = capture(snap, kind, sourceId, filled); if (!payload) return null;
  const icon = kind === "page" ? snap.pages.find((p) => p.id === sourceId)?.icon ?? null : snap.sections.find((x) => x.id === sourceId)?.icon ?? null;
  const stamp = now(), t: SpaceTemplate = { id: uuid(), kind, name: name.trim().slice(0, 80) || "Template", icon, filled, payload, position: snap.spaceTemplates.length, createdAt: stamp, updatedAt: stamp };
  emit({ spaceTemplates: [...snap.spaceTemplates, t] });
  await write(() => db().from("space_templates").insert(spaceTemplateRow(t)), "That template didn’t save. Your spaces were refreshed from what’s saved.");
  return t.id;
}
export async function renameSpaceTemplate(id: string, name: string) {
  const t = snap.spaceTemplates.find((x) => x.id === id); if (!t || !name.trim()) return;
  emit({ spaceTemplates: snap.spaceTemplates.map((x) => x.id === id ? { ...x, name: name.trim().slice(0, 80) } : x) });
  await write(() => db().from("space_templates").update({ name: name.trim().slice(0, 80) }).eq("id", id));
}
export async function deleteSpaceTemplate(id: string) {
  const t = snap.spaceTemplates.find((x) => x.id === id); if (!t) return;
  emit({ spaceTemplates: snap.spaceTemplates.filter((x) => x.id !== id) });
  await write(() => db().from("space_templates").delete().eq("id", id));
  await releaseImages(templateImages(t));
}
/** Can this page template go under `parentId` without passing the page-depth limit? */
export function templateFits(t: SpaceTemplate, parentId: string | null) {
  return t.kind === "section" || (parentId ? pageDepth(snap.pages, parentId) : 0) + templateHeight(t.payload) <= PAGE_DEPTH;
}
/**
 * Use a template: a section template adds one section at the end of page `pageId` (null = main page); a page template
 * adds a page (with its subpages) at the end of `pageId`'s subpages (null = top level). Returns the new section or page id.
 */
export async function applySpaceTemplate(id: string, listId: string, pageId: string | null, today: string, title?: string) {
  const t = snap.spaceTemplates.find((x) => x.id === id); if (!t) return null;
  if (t.kind === "page") { needPages(); if (!templateFits(t, pageId)) { emit({ error: `That template has too many levels of subpages to go here (pages go ${PAGE_DEPTH} deep).` }); return null; } }
  const position = t.kind === "section" ? pageSections(listId, pageId).length : siblingPages(listId, pageId).length;
  const made = instantiate(t, { listId, pageId, position, today, title });
  const blocks = snap.blocksReady ? made.blocks : [];
  const pages = made.pages.length ? pageTree(made.pages, listId).map((x) => x.page) : [];
  emit({ pages: [...snap.pages, ...pages], sections: [...snap.sections, ...made.sections], blocks: [...snap.blocks, ...blocks], items: [...snap.items, ...made.items] });
  if (pages.length) await insertPages(pages);
  if (made.sections.length) await write(() => db().from("list_sections").insert(made.sections.map(sectionRow)));
  if (blocks.length) await write(() => db().from("list_blocks").insert(mirrorsLast(blocks).map(blockRow)));
  if (made.items.length) await write(() => db().from("list_items").insert(made.items.map(itemRow)));
  return made.rootPageId ?? made.firstSectionId;
}

/* ---------- Spaces 2.0: copy an Inner Compass experience into a space ---------- */

