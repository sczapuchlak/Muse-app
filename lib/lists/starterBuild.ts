/** A new space from a starter, as rows ready to save. Pure, so web and native build exactly the same thing. */
import { anchorFor, schedulePresets, type ListSchedule } from "./schedule";
import { shiftDate } from "../dates";
import { presetOf, type BlockData, type BlockKind, type BlockWidth, type ConnectRef, type ListBlock, type WidgetData } from "./blocks";
import { starterCard, starters, type ListBundle, type ListItem, type ListPreset, type ListSection, type MuseList, type SpacePage, type StarterBlock, type StarterItem, type StarterSection } from "./model";

export type StarterOptions = { starterId: string; title?: string; preset?: ListPreset; today: string; position: number; /** For starters that ask for a year. */ year?: number; /** The vision board chosen for it. */ board?: { id: string; name: string } | null; /** What this database supports. */ blocks: boolean; pages: boolean; id?: () => string };
/** The year offered first: next year once autumn starts, like the Life Atlas. */
export const suggestedYear = (today: string) => Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 10 ? 1 : 0);

export function buildStarter(o: StarterOptions): ListBundle {
  const st = starters.find((x) => x.id === o.starterId) ?? starters.find((x) => x.id === "blank")!, uuid = o.id ?? (() => crypto.randomUUID()), stamp = new Date().toISOString(), listId = uuid();
  const made = st.forYear?.(o.year ?? suggestedYear(o.today)) ?? (st.pages ? { title: st.title, description: st.description, root: [], pages: st.pages } : undefined);
  const list: MuseList = { id: listId, title: (o.title?.trim() || made?.title || st.title).slice(0, 120), description: st.id === "blank" ? null : made?.description ?? st.description, icon: st.icon, accent: st.accent,
    preset: o.preset ?? st.preset, isTemplate: false, pinned: false, archivedAt: null, startDate: null, endDate: null, fields: st.fields ?? [], tableView: false, columns: st.columns ?? 0, itemGroup: "section", itemSort: "manual",
    showInDaily: false, showInAgenda: false, aspirationId: null, position: o.position, createdAt: stamp, updatedAt: stamp,
    // Older databases don't have pages, looks or section tiles: only then are these left out.
    ...(o.pages ? { pageView: null, pagesTitle: null, pageTiles: null } : {}), ...(o.pages && st.scene ? { scene: st.scene } : {}), ...(o.pages && st.paint ? { paint: st.paint } : {}), ...(o.pages && st.sectionTiles !== undefined ? { sectionTiles: st.sectionTiles } : {}) };
  const sections: ListSection[] = [], items: ListItem[] = [], blocks: ListBlock[] = [], pages: SpacePage[] = [];
  const pageIds = new Map((o.pages ? made?.pages ?? [] : []).map((p) => [`page:${p.key}`, uuid()])), sets = new Map<string, string>();
  const set = (c: string) => sets.get(c) ?? (sets.set(c, uuid()), sets.get(c)!);

  const addItems = (raw: StarterItem[], pageId: string | null, sectionId: string | null, blockId: string) => raw.forEach((r, ii) => {
    const it = typeof r === "string" ? { title: r } : r, preset = schedulePresets.find((p) => p.id === it.repeat);
    const mode = it.mode ?? "flexible", rule = preset?.rule(o.today);
    const dayAnchor = typeof it.day === "number" ? shiftDate(anchorFor({ freq: "weekly", interval: 1 }, "flexible", o.today), (it.day + 6) % 7) : null;
    const schedule: ListSchedule | null = rule ? { rule, anchor: dayAnchor ?? anchorFor(rule, mode, o.today), mode, since: o.today } : null;
    items.push({ id: uuid(), listId, pageId, sectionId, blockId, title: it.title, notes: null, position: ii, priority: null, dueDate: null, completedAt: null, completedOn: null, schedule,
      fieldValues: it.fields ?? {}, linkKind: null, linkId: null, createdAt: stamp, updatedAt: stamp });
  });
  /** One area (a page's top, or a section): its blocks in order, with collection rows after everything on show. */
  const area = (pageId: string | null, sectionId: string | null, content: StarterBlock[]) => {
    const rows: BlockData[] = []; let pos = 0;
    const put = (kind: BlockKind, data: BlockData, width: BlockWidth = "full") => { const id = uuid(); blocks.push({ id, listId, pageId, sectionId, kind, position: pos++, width, data, createdAt: stamp, updatedAt: stamp }); return id; };
    for (const b of content) {
      if (b.kind === "checklist") addItems(b.items, pageId, sectionId, put("checklist", b.title ? { title: b.title } : {}));
      else if (b.kind === "note") put("note", { title: b.title, doc: b.doc, text: "" }, b.width);
      else if (b.kind === "card") put("card", starterCard(b), b.width ?? presetOf(b.preset).width);
      else if (b.kind === "images") put("images", { title: b.title, images: [] }, b.width);
      else if (b.kind === "link") put("link", { url: "" }, b.width ?? "half");
      else if (b.kind === "heading") put("heading", { text: b.text, style: b.style ?? "title" });
      else {
        let data = structuredClone(b.block.data);
        if (b.block.kind === "widget") {
          const w = data as WidgetData, { page, ref, ...rest } = w, to = page ? pageIds.get(page) : undefined;
          const link: ConnectRef | undefined = ref?.kind === "vision-board" && o.board ? { ...ref, id: o.board.id, name: o.board.name.slice(0, 120) } : ref;
          data = { ...rest, ...(w.collection ? { collection: set(w.collection) } : {}), ...(to ? { page: to } : {}), ...(link ? { ref: link } : {}) } as WidgetData;
          for (const r of b.rows ?? []) rows.push({ ...structuredClone(r), collection: set(w.collection!) });
        }
        put(b.block.kind, data, b.block.width);
      }
    }
    for (const r of rows) put("card", r, "half");
  };
  const addSections = (pageId: string | null, xs: StarterSection[]) => xs.forEach((s, i) => {
    const sid = uuid(), future = s.month && s.month.slice(0, 4) > o.today.slice(0, 4), open = !s.month || s.month === o.today.slice(0, 7) || (future && s.month.endsWith("-01"));
    sections.push({ id: sid, listId, pageId, title: s.title, ...(s.description ? { description: s.description } : {}), icon: s.icon ?? null, accent: null, position: i, collapsed: !open, ...(s.month && o.pages ? { opensMonth: s.month } : {}) });
    area(pageId, sid, [...(s.items ? [{ kind: "checklist" as const, items: s.items }] : []), ...(s.blocks ?? [])]);
  });

  if (st.rootItems) area(null, null, [{ kind: "checklist", items: st.rootItems }]);
  if (made) area(null, null, made.root);
  addSections(null, st.sections);
  if (o.pages) made?.pages.forEach((p, i) => {
    const id = pageIds.get(`page:${p.key}`)!;
    pages.push({ id, listId, parentId: null, title: p.title, icon: p.icon, description: p.description ?? null, cover: null, paint: p.paint ?? null, position: i, createdAt: stamp, updatedAt: stamp });
    area(id, null, p.root ?? []); addSections(id, p.sections ?? []);
  });
  // On a database without blocks, items stay plain list items (the original Lists shape); without pages, nothing names one.
  if (!o.blocks) for (const it of items) it.blockId = undefined;
  if (!o.pages) for (const x of [...sections, ...blocks, ...items]) delete x.pageId;
  return { list, sections, items, blocks, ...(o.pages ? { pages } : {}) };
}

/** Is a section open? Month sections follow the calendar each time a page is opened; every other section remembers. */
export function sectionOpen(s: Pick<ListSection, "opensMonth" | "collapsed">, today: string): boolean {
  if (!s.opensMonth) return !s.collapsed;
  const year = s.opensMonth.slice(0, 4), now = today.slice(0, 4);
  return year === now ? s.opensMonth === today.slice(0, 7) : year > now && s.opensMonth.endsWith("-01");
}

/** Whether a section takes the whole row. Each one decides for itself; a space once set to one column keeps its look until then. */
export function sectionWide(s: Pick<ListSection, "width">, list: { columns: number }): boolean {
  return s.width ? s.width === "full" : list.columns === 1;
}
