/**
 * Spaces 2.0: your own section and page templates (whole-space templates keep using `lists.is_template`).
 *
 * A template is a snapshot. Saving one copies the section (or the page with its subpages) into a JSON document;
 * using one builds a brand-new copy with new ids. Nothing links back: editing the template, its source or anything
 * made from it never changes the others. A mirror whose original is outside the snapshot becomes an ordinary card
 * holding the original's details, so a template never stays live-linked to the card it was saved beside.
 */
import type { ListItem, ListSection, SpacePage } from "./model";
import { imagesOfBlock, normalizeData, type BlockData, type CardData, type CardPart, type ListBlock, type SpaceImage } from "./blocks";
import { blockOfItem } from "./areas";
import { rekey, withoutRows } from "./collections";

export type TemplateKind = "section" | "page";
/** Page-relative content: `pageId` is a page inside the snapshot, or null for the template's own top (section templates). */
export type TemplatePayload = { pages: SpacePage[]; sections: ListSection[]; blocks: ListBlock[]; items: ListItem[] };
export type SpaceTemplate = { id: string; kind: TemplateKind; name: string; icon: string | null; filled: boolean; payload: TemplatePayload; position: number; createdAt: string; updatedAt: string };

const arr = <T,>(v: unknown) => (Array.isArray(v) ? v : []) as T[];
export function spaceTemplateFromRow(r: Record<string, unknown>): SpaceTemplate {
  const p = (r.payload && typeof r.payload === "object" ? r.payload : {}) as Record<string, unknown>;
  const blocks = arr<ListBlock>(p.blocks).filter((b) => b && typeof b.id === "string" && typeof b.kind === "string").map((b) => ({ ...b, data: normalizeData(b.kind, b.data) }));
  return { id: String(r.id), kind: r.kind === "page" ? "page" : "section", name: String(r.name ?? "Template"), icon: (r.icon as string) ?? null, filled: !!r.filled,
    payload: { pages: arr<SpacePage>(p.pages), sections: arr<ListSection>(p.sections), blocks, items: arr<ListItem>(p.items) },
    position: Number(r.position ?? 0), createdAt: String(r.created_at ?? ""), updatedAt: String(r.updated_at ?? "") };
}

/** The same blocks, layout and card fields, with nothing filled in (what "Just the layout" saves). */
export function blankData(b: Pick<ListBlock, "kind" | "data">): BlockData {
  const d = structuredClone(b.data) as BlockData & Record<string, unknown>;
  if (b.kind === "card") {
    const c = d as CardData;
    return { ...c, title: "", image: undefined, fields: c.fields.map(({ ref: _ref, ...f }) => { void _ref; return { ...f, value: "" }; }),
      ...(c.parts ? { parts: c.parts.map((x): CardPart => x.kind === "table" ? { ...x, rows: x.rows.map((r) => ({ ...r, cells: {} })) } : x.kind === "checklist" ? { ...x, items: x.items.map((i) => ({ ...i, done: false })) } : x.kind === "gallery" ? { ...x, images: [] } : x.kind === "compare" ? { ...x, columns: x.columns.map((k) => ({ ...k, items: [] })) } : x.kind === "text" ? { ...x, doc: undefined } : x) } : {}) };
  }
  if (b.kind === "note") return { title: (d as { title?: string }).title, text: "" } as BlockData;
  if (b.kind === "images") return { title: (d as { title?: string }).title, images: [] } as BlockData;
  if (b.kind === "link") return { url: "" } as BlockData;
  return d;
}

/**
 * Blocks safe to keep on their own: mirrors of a card in `blocks` stay mirrors (they're re-pointed when used); a
 * mirror of anything else becomes an ordinary card with that card's details; a mirror whose original is gone is dropped.
 */
export function standalone(blocks: ListBlock[], everything: ListBlock[]): ListBlock[] {
  const here = new Set(blocks.map((b) => b.id));
  return blocks.flatMap((b) => {
    if (b.kind !== "mirror" || (b.sourceId && here.has(b.sourceId))) return [b];
    const src = everything.find((x) => x.id === b.sourceId && x.kind === "card");
    if (!src) return [];
    const { sourceId: _gone, ...rest } = b; void _gone;
    return [{ ...rest, kind: "card" as const, data: structuredClone(src.data) }];
  });
}

type Source = { pages: SpacePage[]; sections: ListSection[]; blocks: ListBlock[]; items: ListItem[] };
const scrubItem = (i: ListItem): ListItem => ({ ...i, completedAt: null, completedOn: null, linkKind: null, linkId: null });

/**
 * Snapshot a section (its blocks and checklist items) or a page (with its subpages and all their content).
 * `filled` false keeps the layout and card fields but none of what was written (and no checklist items).
 */
export function capture(src: Source, kind: TemplateKind, id: string, filled: boolean): TemplatePayload | null {
  let pages: SpacePage[] = [], sections: ListSection[];
  if (kind === "section") {
    const s = src.sections.find((x) => x.id === id); if (!s) return null;
    sections = [{ ...s, pageId: null, collapsed: false }];
  } else {
    const root = src.pages.find((p) => p.id === id); if (!root) return null;
    const ids = new Set([id]); let grew = true;
    while (grew) { grew = false; for (const p of src.pages) if (p.parentId && ids.has(p.parentId) && !ids.has(p.id)) { ids.add(p.id); grew = true; } }
    pages = src.pages.filter((p) => ids.has(p.id)).map((p) => ({ ...p, parentId: p.id === id ? null : p.parentId, cover: filled ? p.cover : null }));
    sections = src.sections.filter((x) => ids.has(x.pageId ?? "")).map((x) => ({ ...x, collapsed: false }));
  }
  const secIds = new Set(sections.map((x) => x.id)), pageIds = new Set(pages.map((p) => p.id));
  const on = (x: { sectionId: string | null; pageId?: string | null; listId: string }) => x.sectionId ? secIds.has(x.sectionId) : kind === "page" && pageIds.has(x.pageId ?? "");
  const taken = src.blocks.filter((b) => !b.virtual && on(b));
  const blocks = (filled ? standalone(taken, src.blocks) : withoutRows(standalone(taken, src.blocks))).map((b) => ({ ...b, ...(kind === "section" ? { pageId: null } : {}), data: filled ? structuredClone(b.data) : blankData(b) }));
  const blockIds = new Set(blocks.map((b) => b.id));
  const items = !filled ? [] : src.items.filter(on).map((i) => {
    const shown = blockOfItem(i, src.blocks.filter((b) => b.listId === i.listId));
    return { ...scrubItem(i), ...(kind === "section" ? { pageId: null } : {}), blockId: blockIds.has(shown) ? shown : null };
  });
  return { pages, sections, blocks, items };
}

/** Every photo a template holds (so a file is never removed while a template still shows it). */
export const templateImages = (t: Pick<SpaceTemplate, "payload">): SpaceImage[] => [
  ...t.payload.blocks.flatMap((b) => imagesOfBlock(b)), ...t.payload.pages.flatMap((p) => p.cover ? [p.cover.image] : [])];
/** How many page levels a page template adds (1 = just the page). */
export function templateHeight(p: TemplatePayload): number {
  const depth = (id: string): number => { const kids = p.pages.filter((x) => x.parentId === id); return 1 + (kids.length ? Math.max(...kids.map((k) => depth(k.id))) : 0); };
  const root = p.pages.find((x) => !x.parentId); return root ? depth(root.id) : 0;
}

/**
 * A new, independent copy of a template placed in a space: a section template becomes one section on `pageId`
 * (null = main page); a page template becomes a page under `pageId` (null = top level) with its subpages.
 * Everything gets new ids; mirrors inside the template point at their new copies; ticks, history and links start empty.
 */
export function instantiate(t: Pick<SpaceTemplate, "kind" | "name" | "payload">, at: { listId: string; pageId: string | null; position: number; today: string; title?: string }, id: () => string = () => crypto.randomUUID()) {
  const p = t.payload, stamp = new Date().toISOString();
  const pageIds = new Map(p.pages.map((x) => [x.id, id()])), secIds = new Map(p.sections.map((x) => [x.id, id()])), blockIds = new Map(p.blocks.map((b) => [b.id, id()]));
  const root = p.pages.find((x) => !x.parentId);
  const pages: SpacePage[] = p.pages.map((x) => ({ ...x, id: pageIds.get(x.id)!, listId: at.listId, parentId: x.parentId ? pageIds.get(x.parentId) ?? null : at.pageId,
    ...(x === root ? { title: (at.title?.trim() || x.title).slice(0, 120), position: at.position } : {}), createdAt: stamp, updatedAt: stamp }));
  const pageFor = (pid: string | null | undefined) => t.kind === "section" ? at.pageId : pageIds.get(pid ?? "") ?? pageIds.get(root?.id ?? "") ?? at.pageId;
  const sections: ListSection[] = p.sections.map((x, k) => ({ ...x, id: secIds.get(x.id)!, listId: at.listId, pageId: pageFor(x.pageId),
    ...(t.kind === "section" ? { title: (at.title?.trim() || x.title).slice(0, 80), position: at.position + k } : {}) }));
  const sectionPage = new Map(sections.map((x) => [x.id, x.pageId ?? null]));
  const blocks: ListBlock[] = rekey(p.blocks.flatMap((b) => {
    const sourceId = b.sourceId ? blockIds.get(b.sourceId) : undefined;
    if (b.kind === "mirror" && !sourceId) return [];
    const sectionId = b.sectionId ? secIds.get(b.sectionId) ?? null : null;
    return [{ ...b, id: blockIds.get(b.id)!, listId: at.listId, sectionId, pageId: sectionId ? sectionPage.get(sectionId) ?? null : pageFor(b.pageId), ...(sourceId ? { sourceId } : { sourceId: undefined }), data: structuredClone(b.data), virtual: undefined, createdAt: stamp, updatedAt: stamp }];
  }), { pages: pageIds, sameSpace: false, keepLinks: false, id });
  const items: ListItem[] = p.items.map((i) => {
    const sectionId = i.sectionId ? secIds.get(i.sectionId) ?? null : null;
    return { ...scrubItem(i), id: id(), listId: at.listId, sectionId, pageId: sectionId ? sectionPage.get(sectionId) ?? null : pageFor(i.pageId), blockId: i.blockId ? blockIds.get(i.blockId) ?? null : null,
      schedule: i.schedule ? { ...i.schedule, anchor: at.today, since: at.today } : null, createdAt: stamp, updatedAt: stamp };
  });
  return { pages, sections, blocks, items, rootPageId: root ? pageIds.get(root.id)! : null, firstSectionId: sections[0]?.id ?? null };
}
