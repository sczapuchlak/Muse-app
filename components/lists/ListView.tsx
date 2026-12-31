"use client";
import { SavePieceTemplate, UsePieceTemplate } from "./SpacePieceTemplates";
import { useMasonry } from "./useMasonry";
import { frequencyGroups, sortItems } from "@/lib/lists/order";
import { displayFor, standing, standingSections } from "@/lib/lists/display";
import { DisplayMenu } from "./SpaceDisplay";
import { SpaceHead } from "./SpaceHead";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { accentCss } from "@/lib/appearance-values";
import { PAGE_DEPTH, pageDepth, listAccents, progress, LIMITS, type ListField, type ListItem, type ListSection, type MuseList } from "@/lib/lists/model";
import { itemHistory, periodFor, plannedOn, scheduleState, type ListEvent } from "@/lib/lists/schedule";
import { shiftDate } from "@/lib/dates";
import { usePlanner } from "../PlannerStore";
import { useMuseSpark } from "../MuseSpark";
import { MuseIcon } from "../MuseIcon";
import { GlassPopover } from "../GlassPopover";
import { MuseModal } from "../MuseModal";
import { EmojiButton, EmojiGlyph, EmojiPicker } from "../EmojiPicker";
import { useAspirations } from "../envision/aspirations/useAspirations";
import { addPage } from "./ListsStore";
import { addItem, addSection, pageBundle, copyList, moveListToFolder, createFolder, deleteList, deleteSection, moveItem, moveSection, removeEvent, reorderSections, resetChecklist, syncTaskCopies, toggleItem, updateItem, updateList, updateSection, useLists } from "./ListsStore";
import { effectiveEvents, linkedTask, plannerEvents, toggleViaPlanner } from "./taskLink";
import { ItemDetails } from "./ItemDetails";
import { areaView, isVirtualId } from "@/lib/lists/areas";
import { cardCosts, money, placeBlocks, presetOf, type CardDisplay, type CardData, type HeadingData, type ImagesData, type LinkData, type ListBlock, type NoteData } from "@/lib/lists/blocks";
import { addBlock, deleteBlock, deleteItems, duplicateBlock, duplicateSection, moveBlock, moveBlockBy, realBlockId, patchBlock, updateBlock } from "./ListsStore";
import { AddContentDialog, SaveTemplateDialog, TemplateManager, createCardTemplate, openTemplateManager } from "./SpaceTemplates";
import { CardLibrary, openCardLibrary } from "./CardLibrary";
import { MirrorBlock, MirrorDialog, MirrorNote, WidgetBlock } from "./SpaceWidgets";
import { mirrorsOf } from "@/lib/lists/widgets";
import { spacesHref } from "./Lists";
import { templateFields } from "@/lib/lists/blocks";
import { AddBlock, BlockShell, HeadingBlock, type AddChoice, type BlockDrag } from "./SpaceBlocks";
import { SpaceNote } from "./SpaceNote";
import { SpaceCard } from "./SpaceCards";
import { ImagesBlock, LinkBlock, SpaceImg } from "./SpaceMedia";
import { spaceVars } from "./cardLook";
import { MusePaintPicker } from "../MusePaintPicker";
import { LookArt, LookEditor, NO_SCENE, autoScene, sceneFacts, sceneFor } from "./SpaceLook";
import { CoverSettings, JourneyRibbon, SpaceNav, blockAnchor, countdown, sectionAnchor } from "./SpaceHero";
import { InlineText } from "./InlineText";
import { ShareDialog } from "./ShareDialog";
import { TileHead, type HeadChoice } from "./TileHead";
import { sectionOpen, sectionWide } from "@/lib/lists/starterBuild";
import { PageHero, PageTree, SpaceCrumbs, SubpageCards } from "./SpacePages";
import "../design/MuseCanvas.css";
import "./Spaces.css";
import "./SpaceCollection.css";
import "./SpaceShell.css";

type View = "all" | "week" | "due" | "history";
const weekdayShort = (d: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const shortDate = (d: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const mondayOf = (d: string) => { const wd = new Date(`${d}T12:00:00Z`).getUTCDay(); return shiftDate(d, -((wd + 6) % 7)); };

export function ListView({ listId, pageId: askedPage = null, today, onBack, onOpen, onPage, onFolder }: { listId: string; /** Spaces 2.0: the page shown (null = the main page). */ pageId?: string | null; today: string; onBack: () => void; onOpen: (id: string) => void; onPage?: (id: string | null) => void; onFolder?: (id: string) => void }) {
  const s = useLists(), { state: planner, dispatch } = usePlanner();
  // A page that no longer exists (deleted elsewhere) shows the main page.
  const pageId = askedPage && s.pages.some((p) => p.id === askedPage && p.listId === listId) ? askedPage : null;
  const b = useMemo(() => pageBundle(s, listId, pageId)!, [s, listId, pageId]), list = b.list;
  const pages = useMemo(() => s.pages.filter((p) => p.listId === listId), [s.pages, listId]), page = pageId ? pages.find((p) => p.id === pageId)! : null;
  const folder = list.folderId ? s.folders.find((f) => f.id === list.folderId) ?? null : null;
  const goPage = (id: string | null) => { onPage?.(id); requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" })); };
  const [view, setView] = useState<View>("all"), [settings, setSettings] = useState(false), [actions, setActions] = useState(false), settingsAnchor = useRef<HTMLButtonElement>(null);
  const [detail, setDetail] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const detailAnchor = useMemo(() => ({ current: detail?.anchor ?? null }), [detail]);
  const eventsOf = useMemo(() => { const m = new Map<string, ListEvent[]>(); for (const i of b.items) m.set(i.id, effectiveEvents(i, s.events, planner)); return m; }, [b, s.events, planner]);
  const allEvents = useMemo(() => [...eventsOf.values()].flat(), [eventsOf]);
  const scheduled = b.items.some((i) => i.schedule), prog = progress(b.items, allEvents, today);

  // Linked tasks: keep the history copy in step with the Planner (the Planner stays the source of truth while linked).
  const plannerKey = `${planner.tasks.length}|${(planner.occurrences ?? []).length}|${planner.tasks.filter((t) => t.complete).length}`;
  useEffect(() => {
    for (const item of b.items) {
      const task = linkedTask(item, planner); if (!task) continue;
      if (item.schedule) void syncTaskCopies(item.id, plannerEvents(item, planner)).catch(() => {});
      else if (task.complete !== !!item.completedAt) void updateItem(item.id, { completedAt: task.complete ? task.completedAt ?? new Date().toISOString() : null, completedOn: task.complete ? today : null }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plannerKey, b.items.length]);

  const toggle = (item: ListItem) => linkedTask(item, planner) ? toggleViaPlanner(item, dispatch, today) : void toggleItem(item, today);
  const openDetail = (id: string, anchor: HTMLElement) => setDetail({ id, anchor });
  // #12: display-only grouping and sorting; "My order" by section is the saved manual order (and the only drag mode).
  const show = displayFor(list, b.items), manual = show.group === "section" && show.sort === "manual";
  const order = (xs: ListItem[]) => sortItems(xs, show.sort, (id) => eventsOf.get(id) ?? [], today);
  const [editing, setEditing] = useState<string | null>(null), [addingContent, setAddingContent] = useState(false), [usingTpl, setUsingTpl] = useState(false), [sharing, setSharing] = useState(false);
  // Blocks move by dragging their handle onto another block (or onto a section), on any section of the page.
  const blockEls = useRef(new Map<string, HTMLElement>()), blockOrigin = useRef({ x: 0, y: 0 });
  const [bdrag, setBdrag] = useState<{ id: string; x: number; y: number; over: string | null } | null>(null), bdragId = bdrag?.id ?? null;
  useEffect(() => { if (!bdragId) return; const stop = (e: Event) => e.preventDefault(); document.addEventListener("touchmove", stop, { passive: false }); return () => document.removeEventListener("touchmove", stop); }, [bdragId]);
  const blockAt = (x: number, y: number, self: string) => {
    for (const [id, el] of blockEls.current) { if (id === self) continue; const r = el.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return id; }
    for (const [id, el] of cards.current) { const r = el.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return `section:${id}`; }
    return null;
  };
  const blockDrag = (blk: ListBlock): BlockDrag => ({
    active: bdragId === blk.id, over: bdrag?.over === blk.id, offset: bdragId === blk.id ? { x: bdrag!.x, y: bdrag!.y } : undefined,
    register: (el) => { if (el) blockEls.current.set(blk.id, el); else blockEls.current.delete(blk.id); },
    down: (e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); blockOrigin.current = { x: e.clientX, y: e.clientY }; setBdrag({ id: blk.id, x: 0, y: 0, over: null }); },
    move: (e) => { if (bdragId !== blk.id) return; setBdrag({ id: blk.id, x: e.clientX - blockOrigin.current.x, y: e.clientY - blockOrigin.current.y, over: blockAt(e.clientX, e.clientY, blk.id) }); },
    up: (e) => {
      if (bdragId !== blk.id) return; const over = blockAt(e.clientX, e.clientY, blk.id); setBdrag(null); if (!over) return;
      void (async () => {
        const id = await realBlockId(blk.id, list.id, blk.sectionId, pageId);
        if (over.startsWith("section:")) { const sid = over.slice(8); if (sid !== blk.sectionId) await moveBlock(id, sid, 9999); return; }
        const target = b.blocks.find((x) => x.id === over), sid = target ? target.sectionId : over.startsWith("virtual:") ? (over === "virtual:root" ? null : over.slice(8)) : blk.sectionId;
        const area = b.blocks.filter((x) => x.sectionId === sid && x.id !== id).sort((p, q) => p.position - q.position);
        const idx = target ? area.findIndex((x) => x.id === target.id) : 0;
        await moveBlock(id, sid, Math.max(0, idx));
      })();
    },
  });
  const ctx: RowCtx = { list, pageId, today, eventsOf, bySection: show.group === "section", sections: b.sections, toggle, openDetail, order, manual, blocks: b.blocks, blocksReady: s.blocksReady, editing, setEditing, blockDrag };
  const unsorted = b.items.filter((i) => !i.sectionId || !b.sections.some((x) => x.id === i.sectionId));
  const style = spaceVars(list);
  // Sections reorder by dragging their handle (mouse or touch); the ⋯ menu keeps Move up / Move down as well (Nov 25).
  const cards = useRef(new Map<string, HTMLElement>()), origin = useRef({ x: 0, y: 0 }), wall = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; over: string | null } | null>(null), dragId = drag?.id ?? null;
  useMasonry(wall, view === "all");
  useEffect(() => { if (!dragId) return; const stop = (e: Event) => e.preventDefault(); document.addEventListener("touchmove", stop, { passive: false }); return () => document.removeEventListener("touchmove", stop); }, [dragId]);
  const overAt = (x: number, y: number, self: string) => { for (const [id, el] of cards.current) { if (id === self) continue; const r = el.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return id; } return null; };
  const dragDown = (id: string) => (e: ReactPointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); origin.current = { x: e.clientX, y: e.clientY }; setDrag({ id, x: 0, y: 0, over: null }); };
  const dragMove = (id: string) => (e: ReactPointerEvent) => { if (dragId !== id) return; setDrag({ id, x: e.clientX - origin.current.x, y: e.clientY - origin.current.y, over: overAt(e.clientX, e.clientY, id) }); };
  const dragUp = (id: string) => (e: ReactPointerEvent) => {
    if (dragId !== id) return; const over = overAt(e.clientX, e.clientY, id); setDrag(null); if (!over) return;
    const ids = b.sections.map((x) => x.id), from = ids.indexOf(id), to = ids.indexOf(over); ids.splice(from, 1); ids.splice(to, 0, id); void reorderSections(list.id, ids);
  };

  const costs = cardCosts(b.blocks), when = countdown(list, today), rootBlocks = b.blocks.filter((x) => !x.sectionId);
  const pageView = view === "all" && show.group === "section" && !show.table, blankPage = s.blocksReady && !b.sections.length && !b.items.length && !b.blocks.length;
  // Regrouped (or tabled) items leave everything else exactly where it was.
  const rest: RowCtx = show.group === "section" && !show.table ? ctx : { ...ctx, blocks: standing(b.blocks) }, restSections = rest === ctx ? b.sections : standingSections(b.sections, b.blocks, b.items);
  const itemsIn = (id: string) => rest === ctx ? b.items.filter((it) => it.sectionId === id) : [];
  const hasPages = s.pagesReady && pages.length > 0;
  return <section className="muse-list muse-space" style={style} data-paint={list.paint ? "" : undefined} aria-label={page ? `${page.title} · ${list.title}` : list.title}>
    {s.pagesReady ? <SpaceCrumbs list={list} folder={folder} pages={pages} pageId={pageId} onLibrary={onBack} onFolder={(id) => onFolder?.(id)} onPage={goPage} />
      : <button type="button" className="text-button muse-list-back" onClick={onBack}>← All spaces</button>}
    <div className="muse-space-layout muse-canvas" data-tree={hasPages || undefined}>
    {/* The header crosses the whole top; the page list and the content share the space under it. */}
    {page ? <PageHero list={list} pages={pages} page={page} onPage={goPage} today={today} onShare={list.isTemplate ? undefined : () => setSharing(true)} /> : <SpaceHead art={list.cover ? <span className="muse-look-photo" style={{ "--focus": `${list.cover.focus}%` } as CSSProperties}><SpaceImg image={list.cover.image} alt="" /></span> : list.scene !== undefined && list.scene !== NO_SCENE ? <LookArt scene={sceneFor(list, b.blocks)} seed={list.id} wide /> : null}
      icon={<div className="muse-list-icon" data-empty={!list.icon || undefined}><EmojiButton value={list.icon} onChange={(icon) => void updateList(list.id, { icon })} label="Space icon" /></div>}
      title={<InlineText className="muse-list-title" value={list.title} max={LIMITS.title} label="Space title" onSave={(title) => updateList(list.id, { title })} />}
      description={<InlineText className="muse-list-desc" value={list.description ?? ""} max={LIMITS.description} label="Description" placeholder="Add a description" onSave={(d) => updateList(list.id, { description: d || null })} />}
      chips={list.startDate || costs.count > 0 || list.isTemplate ? <>{list.isTemplate && <span>Template</span>}
        {list.startDate && <span data-tone="date"><MuseIcon name="calendar" size={12} />{shortDate(list.startDate)}{list.endDate && list.endDate !== list.startDate ? ` – ${shortDate(list.endDate)}` : ""}{when && <b>{when}</b>}</span>}
        {costs.count > 0 && <span title="The amounts written on this space’s cards"><MuseIcon name="money" size={12} />{money(String(costs.total))} noted</span>}</> : null}
      progress={prog}
      actions={<button ref={settingsAnchor} type="button" className="muse-space-head-more" aria-label={`Options for ${list.title}`} aria-haspopup="dialog" aria-expanded={actions || settings} onClick={() => setActions(true)}><MuseIcon name="more" size={18} /></button>}>
      <GlassPopover id="space-actions" label={`Options for ${list.title}`} open={actions} anchorRef={settingsAnchor} onClose={() => setActions(false)} width={230} align="end" bare>
        <div className="popover-choice-list muse-list-section-menu">
          <button type="button" className="popover-choice" data-act="settings" onClick={() => { setActions(false); setSettings(true); }}><span><MuseIcon name="settings" size={15} />Space settings</span></button>
          {list.icon && <button type="button" className="popover-choice" onClick={() => { setActions(false); void updateList(list.id, { icon: null }); }}><span><MuseIcon name="close" size={15} />Remove icon</span></button>}
          {!list.isTemplate && <button type="button" className="popover-choice" data-act="share" onClick={() => { setActions(false); setSharing(true); }}><span><MuseIcon name="share" size={15} />Share…</span></button>}
        </div>
      </GlassPopover>
    </SpaceHead>}
    {hasPages && <PageTree list={list} pages={pages} pageId={pageId} onPage={goPage} />}
    <div className="muse-space-main">
    {hasPages && list.pageTiles !== false && <SubpageCards auto={list.pageTiles == null} pages={pages} parentId={pageId} listId={list.id} onPage={goPage} heading={pageId ? undefined : list} onHeading={!pageId && list.pagesTitle !== undefined ? (t) => updateList(list.id, { pagesTitle: t || null }) : undefined} view={list.pageView} onView={list.pageView !== undefined ? (v) => void updateList(list.id, { pageView: v === "grid" ? null : v }) : undefined} />}
    {pageView && !page && <JourneyRibbon list={list} blocks={b.blocks} />}
    <div className="muse-list-viewbar">
      {scheduled ? <div className="muse-chip-row muse-list-views" role="group" aria-label="List view">
        {(["all", "week", "due", "history"] as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{v === "all" ? "Page" : v === "week" ? "This week" : v === "due" ? "Due" : "History"}</button>)}
      </div> : null}
      {view === "all" && <AddMenu listId={list.id} pageId={pageId} canSubpage={!!pageId && pageDepth(s.pages, pageId) < PAGE_DEPTH} blocks={s.blocksReady} pages={s.pagesReady}
        onContent={() => setAddingContent(true)} onCard={(card) => void addBlock(list.id, null, "card", card, { width: card.display === "row" ? "full" : presetOf(card.preset).width, page: pageId }).then((id) => { setEditing(id); }).catch(() => undefined)}
        onPage={(parent) => void addPage(list.id, parent, "Untitled page").then((id) => goPage(id)).catch(() => undefined)}
        onTemplate={s.blocksReady && s.spaceTemplatesReady ? () => setUsingTpl(true) : undefined} />}
      {usingTpl && <UsePieceTemplate listId={list.id} pageId={pageId} canSubpage={!!pageId && pageDepth(s.pages, pageId) < PAGE_DEPTH} pages={s.pagesReady} today={today}
        onClose={() => setUsingTpl(false)} onDone={(made) => { setUsingTpl(false); if (made.kind === "page") goPage(made.id); }} />}
      {view === "all" && <DisplayMenu list={list} display={show} />}
    </div>

    {pageView && b.sections.length > 0 && (list.sectionTiles ?? b.sections.length >= 3) && <SpaceNav sections={b.sections} blocks={b.blocks} items={b.items} onHide={list.sectionTiles !== undefined ? () => void updateList(list.id, { sectionTiles: false }) : undefined} />}
    {view === "all" && <>
      {show.table && <TableView ctx={ctx} items={b.items} />}
      <div ref={wall} className="muse-list-sections" data-dragging={drag ? true : undefined}>
        {!show.table && (show.group === "frequency" ? frequencyGroups(b.items).map((g) => <SectionBlock key={g.label} ctx={ctx} section={null} title={g.label} items={g.items} />)
          : show.group === "none" && <SectionBlock ctx={ctx} section={null} title="All items" items={b.items} />)}
        {blankPage ? <PageInvite page={!!page} onAdd={() => setAddingContent(true)} /> : <RootTiles ctx={rest} items={rest === ctx ? unsorted : []} lonely={!s.blocksReady && b.sections.length === 0} />}
        {restSections.map((sec, i) => <SectionBlock key={sec.id} ctx={rest} section={sec} items={itemsIn(sec.id)} first={i === 0} last={i === restSections.length - 1}
          drag={rest !== ctx ? undefined : { active: drag?.id === sec.id, over: drag?.over === sec.id, offset: drag?.id === sec.id ? { x: drag.x, y: drag.y } : undefined, register: (el) => { if (el) cards.current.set(sec.id, el); else cards.current.delete(sec.id); }, down: dragDown(sec.id), move: dragMove(sec.id), up: dragUp(sec.id) }} />)}
      </div>
    </>}
    {view === "week" && <WeekView ctx={ctx} items={b.items} />}
    {view === "due" && <DueView ctx={ctx} items={b.items} />}
    {view === "history" && <HistoryView ctx={ctx} items={b.items} />}

    <GlassPopover id={`list-item-detail`} label="Item details" open={!!detail} anchorRef={detailAnchor} onClose={() => setDetail(null)} width={400}>
      {detail && b.items.some((i) => i.id === detail.id) && <ItemDetails key={detail.id} item={b.items.find((i) => i.id === detail.id)!} list={list} sections={b.sections} items={b.items} events={eventsOf.get(detail.id) ?? []} today={today} onClose={() => setDetail(null)} />}
    </GlassPopover>
    {addingContent && <AddContentDialog sections={[...(rootBlocks.length || !b.sections.length ? [{ id: null, title: b.sections.length ? "Top of the page" : "This page" }] : []), ...b.sections.map((x) => ({ id: x.id, title: x.title }))]}
      defaultSection={b.sections.at(-1)?.id ?? null} onClose={() => setAddingContent(false)}
      onAdd={(sid, c) => { setAddingContent(false); void addBlock(list.id, sid, c.kind, c.data, { width: !sid && (c.kind === "note" || c.kind === "checklist") ? "half" : c.width, page: pageId, sourceId: c.sourceId }).then((id) => { if (c.kind !== "checklist" && c.kind !== "images" && c.kind !== "mirror") setEditing(id); requestAnimationFrame(() => document.getElementById(blockAnchor(id))?.scrollIntoView({ block: "center", behavior: "smooth" })); }).catch(() => undefined); }} />}
    {sharing && <ShareDialog list={list} pageId={pageId} today={today} onClose={() => setSharing(false)} />}
    <TemplateManager />
    <CardLibrary onManage={() => openTemplateManager()} />
    <GlassPopover id="list-settings" label="Space settings" open={settings} anchorRef={settingsAnchor} onClose={() => setSettings(false)} width={380}>
      {settings && <ListSettings list={list} today={today} onBack={onBack} onOpen={onOpen} onClose={() => setSettings(false)} />}
    </GlassPopover>
    </div></div>
  </section>;
}

type RowCtx = { list: MuseList; /** Spaces 2.0: the page shown (null = main page). */ pageId: string | null; today: string; eventsOf: Map<string, ListEvent[]>; /** Shown in sections (not regrouped). */ bySection: boolean; sections: ListSection[]; toggle: (i: ListItem) => void; openDetail: (id: string, a: HTMLElement) => void; order: (items: ListItem[]) => ListItem[]; manual: boolean;
  /** Spaces: this space's blocks, which one is open for editing, and how blocks drag. */ blocks: ListBlock[]; blocksReady: boolean; editing: string | null; setEditing: (id: string | null) => void; blockDrag: (b: ListBlock) => BlockDrag };

type SectionDrag = { active: boolean; over: boolean; offset?: { x: number; y: number }; register: (el: HTMLElement | null) => void; down: (e: ReactPointerEvent) => void; move: (e: ReactPointerEvent) => void; up: (e: ReactPointerEvent) => void };

/**
 * One section (Nov 25): drag handle, collapse, its icon and name, a short optional description, the count, and one ⋯
 * menu (icon, description, colour, move up/down, delete) instead of tools on every card.
 */
function SectionBlock({ ctx, section, items, first, last, title, drag }: { ctx: RowCtx; section: ListSection | null; items: ListItem[]; first?: boolean; last?: boolean; /** A display group (frequency / all items) instead of a section. */ title?: string; drag?: SectionDrag }) {
  const [over, setOver] = useState(false), [confirm, setConfirm] = useState<HTMLElement | null>(null);
  const [menu, setMenu] = useState(false), [picker, setPicker] = useState(false), [editDesc, setEditDesc] = useState(false), [addOpen, setAddOpen] = useState(false), [savingTpl, setSavingTpl] = useState(false), more = useRef<HTMLButtonElement>(null);
  const sorted = ctx.order(items), prog = progress(sorted, sorted.flatMap((i) => ctx.eventsOf.get(i.id) ?? []), ctx.today);
  // A month opens by itself in its month (or January, for a year ahead); opening or closing one lasts for this visit.
  const [visit, setVisit] = useState<boolean | null>(null), monthly = !!section?.opensMonth;
  const collapsed = section ? monthly ? !(visit ?? sectionOpen(section, ctx.today)) : section.collapsed : false;
  const setCollapsed = (v: boolean) => { if (monthly) setVisit(!v); else if (section) void updateSection(section.id, { collapsed: v }); };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); const id = e.dataTransfer.getData("text/muse-list-item"); if (id) void moveItem(id, section?.id ?? null, sorted.length); };
  const style = { ...(section?.accent ? { "--section-accent": accentCss(section.accent) } : {}), ...(drag?.offset ? { transform: `translate(${drag.offset.x}px, ${drag.offset.y}px)` } : {}) } as CSSProperties;
  const done = prog.total > 0 && prog.done === prog.total;
  const rootAlone = !section && !title && !ctx.sections.length, pageMode = !title;
  return <section ref={drag?.register} id={title ? undefined : sectionAnchor(section?.id ?? null)} className="muse-list-section" data-wide={(section ? sectionWide(section, ctx.list) : undefined) || undefined} data-month={monthly || undefined} data-shut={collapsed || undefined} data-root={rootAlone || undefined} data-over={over || drag?.over || undefined} data-dragging={drag?.active || undefined} data-done={done || undefined} style={style}
    onDragOver={(e) => { if (ctx.manual && !title && e.dataTransfer.types.includes("text/muse-list-item")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
    <i className="muse-list-section-edge" aria-hidden="true" />
    <header className="muse-list-section-head">
      {section ? <>
        {drag && <button type="button" className="muse-list-section-grip" aria-label={`Drag to reorder ${section.title}. Or use Move up and Move down in its menu.`} title="Drag to reorder"
          onPointerDown={drag.down} onPointerMove={drag.move} onPointerUp={drag.up} onPointerCancel={drag.up}
          onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); if (!first) void moveSection(section.id, -1); } else if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); if (!last) void moveSection(section.id, 1); } }}><MuseIcon name="grip" size={14} /></button>}
        {section.icon && <button type="button" className="muse-list-section-icon" aria-label={`Change icon for ${section.title}`} onClick={() => { setPicker(true); }}><EmojiGlyph value={section.icon} /></button>}
        <div className="muse-list-section-names">
          <InlineText className="muse-list-section-title" value={section.title} max={LIMITS.sectionTitle} label="Section name" onSave={(t) => updateSection(section.id, { title: t })} />
          {(section.description || editDesc) && <InlineText className="muse-list-section-desc" value={section.description ?? ""} max={LIMITS.sectionDescription} label={`Description for ${section.title}`} placeholder="A short note" editing={editDesc}
            onSave={(d) => updateSection(section.id, { description: d || null })} onDone={() => setEditDesc(false)} />}
        </div>
      </> : <h3 className="muse-list-section-title">{title ?? (ctx.sections.length ? "Unsorted" : ctx.blocks.some((x) => x.kind !== "checklist") ? "On this page" : "Items")}</h3>}
      {collapsed && !monthly && <small className="muse-list-collapsed-note">Collapsed</small>}
      {prog.total > 0 ? <small className="muse-list-count" data-done={done || undefined}>{prog.done}/{prog.total}</small> : <span className="muse-list-section-spacer" />}
      {monthly && section && <button type="button" className="muse-lists-mini muse-section-fold" aria-expanded={!collapsed} aria-label={`${collapsed ? "Open" : "Close"} ${section.title}`} onClick={() => setCollapsed(!collapsed)}><MuseIcon name="chevron" size={14} /></button>}
      {section && <button ref={more} type="button" className="muse-lists-mini muse-list-section-more" aria-label={`Options for ${section.title}`} aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><MuseIcon name="more" size={16} /></button>}
    </header>
    {!collapsed && (pageMode ? <AreaBlocks ctx={ctx} sectionId={section?.id ?? null} items={items} showEmpty={!!section || !ctx.sections.length} addOpen={addOpen} onAddOpen={setAddOpen} menuAnchor={section ? more : undefined} /> : <>
      <ul className="muse-list-items">{sorted.map((it, i) => <ItemRow key={it.id} ctx={ctx} item={it} index={i} />)}</ul>
      <QuickAdd listId={ctx.list.id} sectionId={section?.id ?? null} pageId={ctx.pageId} />
    </>)}
    {section && <GlassPopover id={`section-menu-${section.id}`} label={`Options for ${section.title}`} open={menu} anchorRef={more} onClose={() => setMenu(false)} width={250} align="end" bare>
      <div className="popover-choice-list muse-list-section-menu">
        {pageMode && ctx.blocksReady && <button type="button" className="popover-choice" onClick={() => { setMenu(false); if (collapsed) setCollapsed(false); requestAnimationFrame(() => setAddOpen(true)); }}><span><MuseIcon name="plus" size={15} />Add content…</span></button>}
        <button type="button" className="popover-choice" aria-expanded={!collapsed} onClick={() => { setMenu(false); setCollapsed(!collapsed); }}><span><MuseIcon name={collapsed ? "eye" : "eye-off"} size={15} />{collapsed ? "Expand section" : "Collapse section"}</span></button>
        <button type="button" className="popover-choice" onClick={() => { setMenu(false); setPicker(true); }}><span><MuseIcon name="sparkle" size={15} />{section.icon ? "Change icon" : "Add an icon"}</span></button>
        {section.icon && <button type="button" className="popover-choice" onClick={() => { setMenu(false); void updateSection(section.id, { icon: null }); }}><span><MuseIcon name="close" size={15} />Remove icon</span></button>}
        <button type="button" className="popover-choice" onClick={() => { setMenu(false); setEditDesc(true); }}><span><MuseIcon name="edit" size={15} />{section.description ? "Edit description" : "Add a description"}</span></button>
        <div className="muse-list-section-swatches" role="group" aria-label={`Colour for ${section.title}`}>
          <button type="button" aria-pressed={!section.accent} aria-label="List colour" title="List colour" onClick={() => void updateSection(section.id, { accent: null })} />
          {listAccents.map((a) => <button key={a} type="button" aria-pressed={section.accent === a} aria-label={a} title={a} style={{ background: accentCss(a) }} onClick={() => void updateSection(section.id, { accent: a })} />)}
        </div>
        <button type="button" className="popover-choice" data-act="section-width" onClick={() => { setMenu(false); void updateSection(section.id, { width: sectionWide(section, ctx.list) ? "half" : "full" }); }}><span><MuseIcon name="columns" size={15} />{sectionWide(section, ctx.list) ? "Side by side" : "Full width"}</span></button>
        {!first && <button type="button" className="popover-choice" onClick={() => { setMenu(false); void moveSection(section.id, -1); }}><span><span className="muse-list-icon-up" aria-hidden="true"><MuseIcon name="arrow" size={15} /></span>Move up</span></button>}
        {!last && <button type="button" className="popover-choice" onClick={() => { setMenu(false); void moveSection(section.id, 1); }}><span><span className="muse-list-icon-down" aria-hidden="true"><MuseIcon name="arrow" size={15} /></span>Move down</span></button>}
        {ctx.blocksReady && <>
          <button type="button" className="popover-choice" title="Same blocks, layout and card fields, with nothing filled in" onClick={() => { setMenu(false); void duplicateSection(section.id, false, ctx.today); }}><span><MuseIcon name="columns" size={15} />Duplicate structure</span></button>
          <button type="button" className="popover-choice" title="An independent copy of everything written here; ticks and history start fresh" onClick={() => { setMenu(false); void duplicateSection(section.id, true, ctx.today); }}><span><MuseIcon name="sparkle" size={15} />Duplicate with content</span></button>
          <button type="button" className="popover-choice" data-act="save-template" onClick={() => { setMenu(false); setSavingTpl(true); }}><span><MuseIcon name="bookmark" size={15} />Save as template…</span></button>
        </>}
        <button type="button" className="popover-choice" data-destructive onClick={() => { setMenu(false); setConfirm(more.current); }}><span><MuseIcon name="trash" size={15} />Delete section…</span></button>
      </div>
    </GlassPopover>}
    {savingTpl && section && <SavePieceTemplate kind="section" sourceId={section.id} suggested={section.title} onClose={() => setSavingTpl(false)} />}
    {section && <EmojiPicker open={picker} anchorRef={more} onClose={() => setPicker(false)} onSelect={(icon) => { setPicker(false); void updateSection(section.id, { icon }); }} label={`Icon for ${section.title}`} />}
    {confirm && section && <MuseModal id={`section-delete-${section.id}`} label="Delete section?" returnFocus={confirm} onClose={() => setConfirm(null)}>
      <h2>Delete “{section.title}”?</h2><p>{(() => { const nb = ctx.blocks.filter((x) => x.sectionId === section.id && x.kind !== "checklist").length; return `Its ${items.length} item${items.length === 1 ? "" : "s"}${nb ? ` and ${nb} block${nb === 1 ? "" : "s"}` : ""} move to the top of the page. Nothing else is deleted.`; })()}</p>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { setConfirm(null); void deleteSection(section.id); }}>Delete section</button><button type="button" className="muse-button button-ghost" onClick={() => setConfirm(null)}>Keep it</button></div>
    </MuseModal>}
  </section>;
}

function ItemRow({ ctx, item, index, blockId }: { ctx: RowCtx; item: ListItem; index: number; /** The checklist it's shown in (Spaces). */ blockId?: string }) {
  const { trigger, spark } = useMuseSpark();
  const events = ctx.eventsOf.get(item.id) ?? [], st = item.schedule ? scheduleState(item.schedule, events, ctx.today) : null;
  const done = st ? st.status === "completed" || st.status === "skipped" : !!item.completedAt;
  const chips: { text: string; tone?: string }[] = [];
  if (st) chips.push({ text: st.status === "skipped" ? "Skipped" : st.status === "completed" ? "Done this period" : st.overdue ? `Missed ${st.missedSinceLast}` : st.planned && st.planned !== ctx.today ? `${weekdayShort(st.planned)}` : st.due ? "Due" : "Upcoming", tone: st.overdue && !done ? "warn" : st.due && !done ? "due" : undefined }, { text: `↻ ${st.label.split(" · ")[0]}` });
  if (!st && item.dueDate) chips.push({ text: shortDate(item.dueDate), tone: !done && item.dueDate < ctx.today ? "warn" : undefined });
  if (item.priority === "high") chips.push({ text: "High", tone: "due" });
  for (const f of ctx.list.fields) { const v = item.fieldValues[f.id]; if (v !== undefined && v !== null && v !== "" && v !== false) chips.push({ text: f.type === "checkbox" ? f.name : f.type === "number" ? `${f.name} ${v}` : String(v) }); }
  if (item.linkKind === "task") chips.push({ text: "Planner" });
  return <li className="muse-list-item" data-done={done || undefined} draggable={ctx.manual} onDragStart={(e) => { e.dataTransfer.setData("text/muse-list-item", item.id); e.dataTransfer.effectAllowed = "move"; }}
    onDragOver={(e) => { if (e.dataTransfer.types.includes("text/muse-list-item")) e.preventDefault(); }}
    onDrop={(e) => { const id = e.dataTransfer.getData("text/muse-list-item"); if (id && id !== item.id) { e.preventDefault(); e.stopPropagation(); void moveItem(id, item.sectionId, index, blockId); } }}>
    <label className="muse-list-check"><input type="checkbox" checked={done} onChange={() => { if (!done) trigger(); ctx.toggle(item); }} aria-label={`${done ? "Mark not done" : "Mark done"}: ${item.title}`} /><span aria-hidden="true">{done && <MuseIcon name="check" size={12} />}{spark}</span></label>
    <button type="button" className="muse-list-item-title" onClick={(e) => ctx.openDetail(item.id, e.currentTarget)} aria-label={`${item.title}. Details`}>
      <span>{item.title}</span>
      {chips.length > 0 && <span className="muse-list-chips">{chips.map((c, i) => <small key={i} data-tone={c.tone}>{c.text}</small>)}</span>}
    </button>
  </li>;
}

function QuickAdd({ listId, sectionId, blockId, pageId = null }: { listId: string; sectionId: string | null; blockId?: string; pageId?: string | null }) {
  const [text, setText] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(""); void addItem(listId, sectionId, t, { ...(blockId && !isVirtualId(blockId) ? { blockId } : {}), pageId }); };
  return <form className="muse-list-quickadd" onSubmit={submit}><span aria-hidden="true">+</span><input value={text} maxLength={LIMITS.itemTitle} onChange={(e) => setText(e.target.value)} placeholder="Add an item" aria-label="Add an item" /></form>;
}

/**
 * The one place to add (her Dec 30 ask): one wide "+ Add" with content, cards, a section and pages.
 * Sections keep their own "+ Add content" for adding right where you are.
 */
function AddMenu({ listId, pageId, canSubpage, blocks, pages, onContent, onCard, onPage, onTemplate }: { listId: string; pageId: string | null; canSubpage: boolean; blocks: boolean; pages: boolean; onContent: () => void; onCard: (card: CardData) => void; onPage: (parent: string | null) => void; onTemplate?: () => void }) {
  const [open, setOpen] = useState(false), [naming, setNaming] = useState(false), [text, setText] = useState(""), anchor = useRef<HTMLButtonElement>(null);
  const done = () => { setOpen(false); setNaming(false); setText(""); };
  const section = (e: FormEvent) => { e.preventDefault(); const t = text.trim(); if (!t) return; done(); void addSection(listId, t, pageId); };
  return <>
    <button ref={anchor} type="button" className="muse-button button-primary muse-space-addmenu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><MuseIcon name="plus" size={17} />Add</button>
    <GlassPopover id="space-add-menu" label="Add to this page" open={open} anchorRef={anchor} onClose={done} width={280} align="start">
      <div className="muse-space-addmenu-list" role="menu">
        {blocks && <button type="button" role="menuitem" className="popover-choice" data-add="content" onClick={() => { done(); onContent(); }}><MuseIcon name="plus" size={15} /><span><b>Content</b><small>Note, checklist, photos, link, heading</small></span></button>}
        {blocks && <button type="button" role="menuitem" className="popover-choice" data-add="card" onClick={() => { done(); openCardLibrary(onCard); }}><MuseIcon name="layers" size={15} /><span><b>Cards</b><small>Ready-made, yours and favourites</small></span></button>}
        {naming ? <form className="muse-space-addmenu-section" onSubmit={section}><input autoFocus value={text} maxLength={LIMITS.sectionTitle} onChange={(e) => setText(e.target.value)} placeholder="Section name: Monday, Kitchen…" aria-label="New section name" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setNaming(false); } }} /><button type="submit" className="muse-button" disabled={!text.trim()}>Add</button></form>
          : <button type="button" role="menuitem" className="popover-choice" data-add="section" onClick={() => setNaming(true)}><MuseIcon name="columns" size={15} /><span><b>Section</b><small>A titled group on this page</small></span></button>}
        {pages && <button type="button" role="menuitem" className="popover-choice" data-add="page" onClick={() => { done(); onPage(null); }}><MuseIcon name="page" size={15} /><span><b>Page</b><small>Itinerary, Packing, Memories…</small></span></button>}
        {pages && canSubpage && <button type="button" role="menuitem" className="popover-choice" data-add="subpage" onClick={() => { done(); onPage(pageId); }}><MuseIcon name="page" size={15} /><span><b>Subpage here</b><small>Inside this page</small></span></button>}
        {onTemplate && <button type="button" role="menuitem" className="popover-choice" data-add="template" onClick={() => { done(); onTemplate(); }}><MuseIcon name="bookmark" size={15} /><span><b>From a template</b><small>A section or page you saved</small></span></button>}
      </div>
    </GlassPopover>
  </>;
}

function TableView({ ctx, items }: { ctx: RowCtx; items: ListItem[] }) {
  const sectionName = (id: string | null) => ctx.sections.find((s) => s.id === id)?.title ?? "—";
  const rows = [...items].sort((a, b) => (ctx.sections.findIndex((s) => s.id === a.sectionId) - ctx.sections.findIndex((s) => s.id === b.sectionId)) || a.position - b.position);
  return <div className="muse-list-table-wrap"><table className="muse-list-table">
    <thead><tr><th scope="col"><span className="sr-only">Done</span></th><th scope="col">Item</th>{ctx.sections.length > 0 && <th scope="col">Section</th>}{ctx.list.fields.map((f) => <th key={f.id} scope="col">{f.name}</th>)}</tr></thead>
    <tbody>{rows.map((it) => {
      const ev = ctx.eventsOf.get(it.id) ?? [], st = it.schedule ? scheduleState(it.schedule, ev, ctx.today) : null, done = st ? st.status === "completed" || st.status === "skipped" : !!it.completedAt;
      return <tr key={it.id} data-done={done || undefined}>
        <td><label className="muse-list-check"><input type="checkbox" checked={done} onChange={() => ctx.toggle(it)} aria-label={`${done ? "Mark not done" : "Mark done"}: ${it.title}`} /><span aria-hidden="true">{done && <MuseIcon name="check" size={12} />}</span></label></td>
        <td><button type="button" className="muse-list-item-title" onClick={(e) => ctx.openDetail(it.id, e.currentTarget)}>{it.title}</button></td>
        {ctx.sections.length > 0 && <td>{sectionName(it.sectionId)}</td>}
        {ctx.list.fields.map((f) => <td key={f.id}><FieldCell field={f} item={it} /></td>)}
      </tr>;
    })}</tbody></table>
    <QuickAdd listId={ctx.list.id} sectionId={null} pageId={ctx.pageId} /></div>;
}

export function FieldCell({ field, item }: { field: ListField; item: ListItem }) {
  const v = item.fieldValues[field.id], set = (val: string | number | boolean | null) => void updateItem(item.id, { fieldValues: { ...item.fieldValues, [field.id]: val } });
  const label = `${field.name} for ${item.title}`;
  if (field.type === "checkbox") return <input type="checkbox" checked={v === true} onChange={(e) => set(e.target.checked)} aria-label={label} />;
  if (field.type === "select") return <select value={typeof v === "string" ? v : ""} onChange={(e) => set(e.target.value || null)} aria-label={label}><option value="">—</option>{(field.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}</select>;
  return <input className="muse-list-cell" type={field.type === "number" ? "number" : field.type === "date" ? "date" : field.type === "url" ? "url" : "text"} defaultValue={v === null || v === undefined ? "" : String(v)} aria-label={label}
    onBlur={(e) => { const raw = e.target.value.trim(); const next = raw === "" ? null : field.type === "number" ? Number(raw) : raw.slice(0, 300); if (next !== (v ?? null)) set(next); }} />;
}

function WeekView({ ctx, items }: { ctx: RowCtx; items: ListItem[] }) {
  const start = mondayOf(ctx.today), days = Array.from({ length: 7 }, (_, i) => shiftDate(start, i)), end = days[6];
  const anytime = items.filter((i) => i.schedule?.mode === "flexible" && (() => { const p = periodFor(i.schedule!, ctx.today); return !!p && p.start <= end && p.end >= start; })());
  const on = (d: string) => items.filter((i) => i.schedule ? plannedOn(i.schedule, ctx.eventsOf.get(i.id) ?? [], d) : i.dueDate === d);
  return <div className="muse-list-week">
    {days.map((d) => <section key={d} className="muse-list-day" data-today={d === ctx.today || undefined} aria-label={d}>
      <h4><span>{weekdayShort(d)}</span> {Number(d.slice(8))}</h4>
      <ul className="muse-list-items">{on(d).map((it, i) => <ItemRow key={it.id} ctx={ctx} item={it} index={i} />)}</ul>
    </section>)}
    <section className="muse-list-day muse-list-anytime"><h4>Any day this week</h4>
      {anytime.length ? <ul className="muse-list-items">{anytime.map((it, i) => <ItemRow key={it.id} ctx={ctx} item={it} index={i} />)}</ul> : <p className="small-label">Nothing flexible this week.</p>}</section>
  </div>;
}

function DueView({ ctx, items }: { ctx: RowCtx; items: ListItem[] }) {
  const soon = shiftDate(ctx.today, 7), groups: Record<string, ListItem[]> = { "Missed or overdue": [], "Due now": [], "Coming up": [] };
  for (const it of items) {
    if (it.schedule) { const st = scheduleState(it.schedule, ctx.eventsOf.get(it.id) ?? [], ctx.today); if (st.status === "completed" || st.status === "skipped") continue;
      if (st.overdue) groups["Missed or overdue"].push(it); else if (st.due) groups["Due now"].push(it); else if (st.planned && st.planned <= soon) groups["Coming up"].push(it); }
    else if (!it.completedAt && it.dueDate) { if (it.dueDate < ctx.today) groups["Missed or overdue"].push(it); else if (it.dueDate === ctx.today) groups["Due now"].push(it); else if (it.dueDate <= soon) groups["Coming up"].push(it); }
  }
  const any = Object.values(groups).some((g) => g.length);
  return <div className="muse-list-due">{any ? Object.entries(groups).filter(([, g]) => g.length).map(([name, g]) => <section key={name} className="muse-list-section"><header className="muse-list-section-head"><h3 className="muse-list-section-title">{name}</h3><small className="muse-list-count">{g.length}</small></header>
    <ul className="muse-list-items">{g.map((it, i) => <ItemRow key={it.id} ctx={ctx} item={it} index={i} />)}</ul></section>) : <p className="muse-empty-state">Nothing due. Enjoy it.</p>}</div>;
}

function HistoryView({ ctx, items }: { ctx: RowCtx; items: ListItem[] }) {
  const rows = items.filter((i) => i.schedule).flatMap((it) => itemHistory(it.schedule!, ctx.eventsOf.get(it.id) ?? [], ctx.today, 20).map((h) => ({ ...h, item: it })))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
  return <ul className="muse-list-history">{rows.length ? rows.map((r, i) => <li key={i} data-kind={r.kind}>
    <span className="muse-list-history-kind">{r.kind === "completed" ? "✓" : r.kind === "skipped" ? "↷" : "·"}</span>
    <span><strong>{r.item.title}</strong><small>{r.kind === "completed" ? `Done ${shortDate(r.date)}` : r.kind === "skipped" ? `Skipped · ${shortDate(r.periodStart)}–${shortDate(r.periodEnd)}` : `Missed · ${shortDate(r.periodStart)}–${shortDate(r.periodEnd)}`}</small></span>
    {r.kind !== "missed" && r.item.linkKind !== "task" && <button type="button" className="text-button" onClick={() => void removeEvent(r.item.id, r.periodStart, r.kind as ListEvent["kind"])}>Undo</button>}
  </li>) : <li className="small-label muse-list-history-empty">No history yet. Completed, skipped and missed periods show up here.</li>}</ul>;
}

function ListSettings({ list, today, onBack, onOpen, onClose }: { list: MuseList; today: string; onBack: () => void; onOpen: (id: string) => void; onClose: () => void }) {
  const { aspirations } = useAspirations(), [confirm, setConfirm] = useState(false), [field, setField] = useState({ name: "", type: "text" as ListField["type"], options: "" });
  const addField = () => {
    const name = field.name.trim(); if (!name || list.fields.length >= LIMITS.fields) return;
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "field";
    const unique = list.fields.some((f) => f.id === id) ? `${id}-${list.fields.length + 1}` : id;
    const def: ListField = { id: unique, name: name.slice(0, 40), type: field.type, ...(field.type === "select" ? { options: field.options.split(",").map((o) => o.trim()).filter(Boolean).slice(0, 20) } : {}) };
    void updateList(list.id, { fields: [...list.fields, def] }); setField({ name: "", type: "text", options: "" });
  };
  const { folders, pagesReady, blocks } = useLists(), [newFolder, setNewFolder] = useState<string | null>(null);
  return <div className="muse-list-settings">
    {list.scene !== undefined ? <><p className="editor-label">Header</p>
      <LookEditor seed={list.id} accent={list.accent} paint={list.paint} scene={list.scene} autoScene={autoScene(list, sceneFacts(blocks.filter((x) => x.listId === list.id)))} cover={list.cover} photoOwner={list.id} allowNone
        onPaint={(paint, accent) => void updateList(list.id, { paint, ...(accent ? { accent } : {}) })} onScene={(scene) => void updateList(list.id, { scene })} onCover={(cover) => updateList(list.id, { cover })} /></>
      : <CoverSettings list={list} />}
    {pagesReady && list.folderId !== undefined && <label className="muse-list-select">Folder
      {newFolder === null ? <select value={list.folderId ?? ""} onChange={(e) => { if (e.target.value === "__new") setNewFolder(""); else void moveListToFolder(list.id, e.target.value || null); }}>
        <option value="">No folder</option>{folders.slice().sort((a, b) => a.position - b.position).map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}<option value="__new">New folder…</option></select>
        : <input autoFocus value={newFolder} maxLength={80} placeholder="Folder name, then Enter" aria-label="New folder name" onChange={(e) => setNewFolder(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") setNewFolder(null); if (e.key === "Enter" && newFolder.trim()) { const t = newFolder; setNewFolder(null); void createFolder(t).then((id) => moveListToFolder(list.id, id)); } }} onBlur={() => setNewFolder(null)} />}
    </label>}
    {list.sectionTiles !== undefined && <><p className="editor-label">Section tiles at the top</p>
      <div className="muse-segmented muse-space-tiles-choice" role="group" aria-label="Section tiles at the top">
        {([[null, "Automatic"], [true, "Always"], [false, "Hidden"]] as const).map(([v, label]) => <button key={label} type="button" aria-pressed={list.sectionTiles === v} title={v === null ? "Shown once there are three or more sections" : undefined} onClick={() => void updateList(list.id, { sectionTiles: v })}>{label}</button>)}
      </div></>}
    {pagesReady && list.pageTiles !== undefined && <><p className="editor-label">Page tiles on the overview</p>
      <div className="muse-segmented muse-space-tiles-choice" role="group" aria-label="Page tiles on the overview">
        {([[null, "Automatic"], [true, "Always"], [false, "Hidden"]] as const).map(([v, label]) => <button key={label} type="button" aria-pressed={list.pageTiles === v} onClick={() => void updateList(list.id, { pageTiles: v })}>{label}</button>)}
      </div><p className="small-label">Automatic shows them on phones only. On a computer, your pages are already listed on the left.</p></>}
    {/* Any colour or gradient (Muse's shared paint picker). A theme accent keeps using the original accent setting. */}
    {list.scene !== undefined ? null : list.paint !== undefined ? <MusePaintPicker label="Colour" value={list.paint ?? { kind: "solid", color: list.accent }}
      onChange={(p) => void updateList(list.id, !p || (p.kind === "solid" && (listAccents as readonly string[]).includes(p.color)) ? { paint: null, ...(p?.kind === "solid" ? { accent: p.color as MuseList["accent"] } : {}) } : { paint: p })} />
      : <><p className="editor-label">Colour</p>
        <div className="muse-list-swatches" role="group" aria-label="Space colour">{listAccents.map((a) => <button key={a} type="button" aria-pressed={list.accent === a} aria-label={a} style={{ background: accentCss(a) }} onClick={() => void updateList(list.id, { accent: a })} />)}</div></>}
    <div className="muse-list-dates"><label>Starts<input type="date" value={list.startDate ?? ""} onChange={(e) => void updateList(list.id, { startDate: e.target.value || null })} /></label>
      <label>Ends<input type="date" value={list.endDate ?? ""} min={list.startDate ?? undefined} onChange={(e) => void updateList(list.id, { endDate: e.target.value || null })} /></label></div>
    <p className="editor-label">Fields</p>
    {list.fields.length > 0 && <ul className="muse-list-fields">{list.fields.map((f) => <li key={f.id}><span>{f.name} <small>{f.type}{f.options?.length ? ` · ${f.options.join(", ")}` : ""}</small></span><button type="button" className="text-button" onClick={() => void updateList(list.id, { fields: list.fields.filter((x) => x.id !== f.id) })}>Remove</button></li>)}</ul>}
    {list.fields.length < LIMITS.fields && <div className="muse-list-addfield">
      <input value={field.name} maxLength={40} placeholder="Field name (Qty, Status…)" aria-label="Field name" onChange={(e) => setField({ ...field, name: e.target.value })} />
      <select value={field.type} aria-label="Field type" onChange={(e) => setField({ ...field, type: e.target.value as ListField["type"] })}>{["text", "number", "date", "select", "url", "checkbox"].map((t) => <option key={t} value={t}>{t}</option>)}</select>
      {field.type === "select" && <input value={field.options} placeholder="Options, comma separated" aria-label="Options" onChange={(e) => setField({ ...field, options: e.target.value })} />}
      <button type="button" className="muse-button button-ghost" onClick={addField}>Add field</button></div>}
    <label className="muse-check-row"><input type="checkbox" checked={list.tableView} disabled={!list.fields.length} onChange={(e) => void updateList(list.id, { tableView: e.target.checked })} />Table view (desktop)</label>
    <p className="editor-label">Show elsewhere</p>
    <label className="muse-check-row"><input type="checkbox" checked={list.showInDaily} onChange={(e) => void updateList(list.id, { showInDaily: e.target.checked })} />Daily Edit: a short summary when items are due</label>
    <label className="muse-check-row"><input type="checkbox" checked={list.showInAgenda} onChange={(e) => void updateList(list.id, { showInAgenda: e.target.checked })} />Agenda: items planned for a day</label>
    <label className="muse-list-select">Supports an aspiration<select value={list.aspirationId ?? ""} onChange={(e) => void updateList(list.id, { aspirationId: e.target.value || null })}>
      <option value="">None</option>{aspirations.filter((a) => a.status !== "archived").map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
    <div className="muse-lists-menu">
      <button type="button" onClick={() => void resetChecklist(list.id)}>Reset one-off checkboxes</button>
      <button type="button" onClick={() => void copyList(list.id, { title: list.isTemplate ? list.title : `${list.title} (copy)`, isTemplate: false, today }).then((id) => { onClose(); if (id) onOpen(id); })}>{list.isTemplate ? "Use template" : "Duplicate"}</button>
      {!list.isTemplate && <button type="button" onClick={() => void copyList(list.id, { title: list.title, isTemplate: true, today }).then(() => onClose())}>Save as template</button>}
      <button type="button" onClick={() => { void updateList(list.id, { archivedAt: list.archivedAt ? null : new Date().toISOString() }); onClose(); if (!list.archivedAt) onBack(); }}>{list.archivedAt ? "Restore" : "Archive"}</button>
      <button type="button" className="muse-lists-danger" onClick={() => setConfirm(true)}>Delete space…</button>
    </div>
    {confirm && <MuseModal id="list-delete-confirm" label="Delete space?" returnFocus={null} onClose={() => setConfirm(false)}>
      <h2>Delete “{list.title}”?</h2><p>This permanently deletes the space: its sections, notes, cards, photos, items and history. Linked Planner tasks stay in the Planner.</p>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { setConfirm(false); onClose(); onBack(); void deleteList(list.id); }}>Delete space</button><button type="button" className="muse-button button-ghost" onClick={() => setConfirm(false)}>Keep it</button></div>
    </MuseModal>}
  </div>;
}

/**
 * One area of the page (a section, or the top): its blocks on a two-column grid (full blocks take the row; side-by-side
 * blocks pair up; a lone one fills its row), then "+ Add".
 */
function AreaBlocks({ ctx, sectionId, items, showEmpty, addOpen, onAddOpen, menuAnchor }: { ctx: RowCtx; sectionId: string | null; items: ListItem[]; showEmpty: boolean; addOpen?: boolean; onAddOpen?: (v: boolean) => void; /** With content, "Add content" opens from the section's ⋯ instead of a row underneath (her Dec 30 ask). */ menuAnchor?: React.RefObject<HTMLButtonElement | null> }) {
  const view = areaView(ctx.list.id, sectionId, ctx.blocks, items, showEmpty), placed = placeBlocks(view.blocks);
  let place = 0; const numbers = new Map(view.blocks.filter((x) => x.kind === "card" && (x.data as CardData).preset === "place").map((x) => [x.id, ++place]));
  const add = async (c: AddChoice) => { const id = await addBlock(ctx.list.id, sectionId, c.kind, c.data, { width: c.width, page: ctx.pageId, sourceId: c.sourceId }).catch(() => null); if (id && c.kind !== "checklist" && c.kind !== "images" && c.kind !== "mirror") ctx.setEditing(id); };
  return <div className="muse-space-area">
    {placed.length > 0 && <div className="muse-space-grid">{placed.map((blk, i) => <BlockItem key={blk.id} ctx={ctx} block={blk} span={blk.span} items={view.itemsOf.get(blk.id) ?? []} first={i === 0} last={i === placed.length - 1} number={numbers.get(blk.id)} />)}</div>}
    {ctx.blocksReady && (() => { const empty = !items.length && view.blocks.every((x) => x.virtual);
      return <AddBlock blocks={view.blocks} empty={empty} anchorRef={empty ? undefined : menuAnchor} open={addOpen} onOpenChange={onAddOpen} onAdd={(c) => void add(c)} />; })()}
  </div>;
}

/** An empty page's one invitation. It goes as soon as there is anything to show. */
function PageInvite({ page, onAdd }: { page: boolean; onAdd: () => void }) {
  return <div className="muse-space-invite"><MuseIcon name="layers" size={30} /><h3>Add content to your {page ? "page" : "space"}</h3><p>A checklist, note, photo, link or info card.</p>
    <button type="button" className="muse-button" onClick={onAdd}><MuseIcon name="plus" size={15} />Add content</button></div>;
}

/**
 * The top of a page (her Dec 30 ask: "the cards should be the containers"): each block is its own tile on the page grid,
 * beside the sections, never wrapped in an "Unsorted" box. Banners, boards, itineraries and tables take the full row.
 */
function RootTiles({ ctx, items, lonely }: { ctx: RowCtx; items: ListItem[]; lonely: boolean }) {
  const view = areaView(ctx.list.id, null, ctx.blocks, items, false), shown = view.blocks.filter((x) => !x.virtual || (view.itemsOf.get(x.id) ?? []).length);
  if (!shown.length) return lonely ? <SectionBlock ctx={ctx} section={null} items={items} /> : null;
  let place = 0; const numbers = new Map(shown.filter((x) => x.kind === "card" && (x.data as CardData).preset === "place").map((x) => [x.id, ++place]));
  // Dec 30 (her ask): "Full width" always spans the whole page, whatever the column setting; headings always do.
  const wide = (x: ListBlock) => x.kind === "heading" || x.width === "full";
  return <>{shown.map((blk, i) => <div key={blk.id} className="muse-space-tile" data-kind={blk.kind} data-wide={wide(blk) || undefined}>
    <BlockItem ctx={ctx} block={blk} span={2} items={view.itemsOf.get(blk.id) ?? []} first={i === 0} last={i === shown.length - 1} number={numbers.get(blk.id)} />
  </div>)}</>;
}

function BlockItem({ ctx, block, span, items, first, last, number }: { ctx: RowCtx; block: ListBlock; span: 1 | 2; items: ListItem[]; first: boolean; last: boolean; number?: number }) {
  const editing = ctx.editing === block.id, setEditing = (v: boolean) => ctx.setEditing(v ? block.id : null);
  const real = () => realBlockId(block.id, ctx.list.id, block.sectionId, ctx.pageId);
  const save = (data: unknown) => updateBlock(block.id, { data: data as ListBlock["data"] });
  const [over, setOver] = useState(false), [savingTemplate, setSavingTemplate] = useState(false), [mirroring, setMirroring] = useState(false), all = useLists();
  const source = block.kind === "mirror" ? all.blocks.find((x) => x.id === block.sourceId) : undefined;
  const label = block.kind === "card" ? `${(block.data as CardData).title || "Card"}` : block.kind === "mirror" ? `Mirror of ${(source?.data as CardData | undefined)?.title || "a card"}` : block.kind === "widget" ? "Widget" : block.kind === "checklist" ? ((block.data as { title?: string }).title || "Checklist") : block.kind[0].toUpperCase() + block.kind.slice(1);
  const actions = {
    edit: block.kind === "checklist" ? undefined : () => setEditing(true),
    width: (w: "full" | "half") => void real().then((id) => updateBlock(id, { width: w })),
    move: (by: -1 | 1) => void real().then((id) => moveBlockBy(id, by)),
    moveTo: (sid: string | null) => void real().then((id) => moveBlock(id, sid, 9999)),
    duplicate: block.kind === "checklist" ? undefined : () => void duplicateBlock(block.id),
    rename: block.kind === "checklist" ? (t: string) => void real().then((id) => patchBlock(id, { title: t || undefined })) : undefined,
    head: ["note", "checklist", "images", "widget", "card"].includes(block.kind) ? (h: HeadChoice) => void real().then((id) => patchBlock(id, h)) : undefined,
    display: block.kind === "card" ? (d: CardDisplay) => void updateBlock(block.id, { data: { ...(block.data as CardData), display: d === "card" ? undefined : d }, ...(d === "row" ? { width: "full" as const } : {}) }) : undefined,
    saveTemplate: block.kind === "card" ? () => setSavingTemplate(true) : undefined,
    mirror: block.kind === "card" || (block.kind === "mirror" && source) ? () => setMirroring(true) : undefined,
    original: source ? { text: [all.lists.find((l) => l.id === source.listId)?.title, source.pageId ? all.pages.find((p) => p.id === source.pageId)?.title : null].filter(Boolean).join(" › "), href: `${spacesHref({ list: source.listId, page: source.pageId ?? null })}#${blockAnchor(source.id)}` } : undefined,
    mirrors: block.kind === "card" ? mirrorsOf(all.blocks, block.id).length : undefined,
    remove: () => void (block.virtual ? deleteItems(items.map((i) => i.id)) : deleteBlock(block.id, block.kind === "checklist" ? items.map((i) => i.id) : [])),
  };
  let body: ReactNode = null;
  if (block.kind === "checklist") {
    const sorted = ctx.order(items);
    body = <div className="muse-space-checklist" data-over={over || undefined}
      onDragOver={(e) => { if (ctx.manual && e.dataTransfer.types.includes("text/muse-list-item")) { e.preventDefault(); e.stopPropagation(); setOver(true); } }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const id = e.dataTransfer.getData("text/muse-list-item"); if (id) { e.preventDefault(); e.stopPropagation(); void moveItem(id, block.sectionId, sorted.length, block.virtual ? undefined : block.id); } }}>
      {sorted.length > 0 && <ul className="muse-list-items">{sorted.map((it, i) => <ItemRow key={it.id} ctx={ctx} item={it} index={i} blockId={block.virtual ? undefined : block.id} />)}</ul>}
      <QuickAdd listId={ctx.list.id} sectionId={block.sectionId} blockId={block.id} pageId={ctx.pageId} />
    </div>;
  } else if (block.kind === "note") {
    // Only the writing is saved from the editor: the name and icon are saved on their own.
    const nd = block.data as NoteData;
    body = <>{(nd.title || nd.icon || editing) && <TileHead icon={nd.icon} head={editing && nd.head === "none" ? "standard" : nd.head} glyph="quill" tone={6} title={nd.title ?? ""} placeholder="Name this note" label="Note name"
      onHead={(h) => patchBlock(block.id, h)} onTitle={(t) => patchBlock(block.id, { title: t || undefined })} />}
      <SpaceNote data={nd} editing={editing} label={`Note in ${ctx.list.title}`} onEditing={setEditing} onSave={(d) => patchBlock(block.id, { doc: d.doc, text: d.text })} /></>;
  }
  else if (block.kind === "card") body = <><SpaceCard live blockId={block.id} data={block.data as CardData} editing={editing} number={number} spaceStyle={spaceVars(ctx.list)} onEditing={setEditing} onSave={save} /><MirrorNote cardId={block.id} /></>;
  else if (block.kind === "mirror") body = <MirrorBlock block={block} editing={editing} onEditing={setEditing} spaceStyle={spaceVars(ctx.list)} />;
  else if (block.kind === "widget") body = <WidgetBlock block={block} editing={editing} onEditing={setEditing} today={ctx.today} spaceStyle={spaceVars(ctx.list)} />;
  else if (block.kind === "images") body = <ImagesBlock blockId={block.id} data={block.data as ImagesData} editing={editing} onEditing={setEditing} onSave={save} />;
  else if (block.kind === "link") body = <LinkBlock key={editing ? "e" : "r"} blockId={block.id} data={block.data as LinkData} editing={editing} onEditing={setEditing} onSave={save} />;
  else if (block.kind === "heading") body = <HeadingBlock key={editing ? "e" : "r"} data={block.data as HeadingData} editing={editing} onEditing={setEditing} onSave={save} />;
  return <div id={blockAnchor(block.id)} className="muse-space-cell" data-span={span}>
    <BlockShell block={block} span={span} label={label} first={first} last={last} sections={ctx.sections} itemCount={items.length} editing={editing} actions={actions} drag={ctx.manual ? ctx.blockDrag(block) : undefined}>{body}</BlockShell>
    {savingTemplate && <SaveTemplateDialog suggested={(block.data as CardData).template?.name || (block.data as CardData).title || presetOf((block.data as CardData).preset).label}
      onClose={() => setSavingTemplate(false)} onSave={(name) => createCardTemplate(name, templateFields(block.data as CardData))} />}
    {mirroring && <MirrorDialog cardId={source?.id ?? block.id} onClose={() => setMirroring(false)} />}
  </div>;
}
