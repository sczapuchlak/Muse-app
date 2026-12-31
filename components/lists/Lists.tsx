"use client";
import { PieceTemplateShelf } from "./SpacePieceTemplates";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { todayInTimeZone } from "@/lib/dates";
import { starters, type MuseList, type PageView } from "@/lib/lists/model";
import { docText, fieldValue, presetOf, siteName, type CardData, type ImagesData, type LinkData, type ListBlock, type NoteData } from "@/lib/lists/blocks";
import { spaceVars } from "./cardLook";
import { SpaceScene } from "./SpaceScene";
import type { MuseMarkIcon } from "@/components/design/MuseHeading";
import { scheduleState } from "@/lib/lists/schedule";
import { usePhoneLayout } from "../usePhoneLayout";
import { useDailyData } from "../daily/DailyData";
import { usePlanner } from "../PlannerStore";
import { GlassPopover } from "../GlassPopover";
import { MuseMark } from "@/components/design/MuseHeading";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { SaveIndicator } from "../SaveIndicator";
import { connectBoard, copyList, createFolder, createList, deleteFolder, deleteList, moveListToFolder, updateList, useLists } from "./ListsStore";
import type { SpaceFolder } from "@/lib/lists/model";
import { effectiveEvents } from "./taskLink";
import { suggestedYear } from "@/lib/lists/starterBuild";
import { YearSetup, type BoardChoice, type YearBoard } from "./YearSetup";
import { ListView } from "./ListView";
import { FolderHero, FolderTiles } from "./SpaceFolders";
import { LookArt, NO_SCENE, autoScene, sceneFacts } from "./SpaceLook";
import { ViewSwitch } from "./SpaceHead";
import { setLibraryView, useLibraryView } from "./libraryView";
import { pageCountLabel } from "@/lib/lists/display";
import { EmojiGlyph } from "../EmojiPicker";
import "./Lists.css";
import "./SpaceShell.css";

type Scope = "active" | "templates" | "archived";
type Sort = "updated" | "name" | "due";
const sorts: { id: Sort; label: string }[] = [{ id: "updated", label: "Recently updated" }, { id: "name", label: "Name" }, { id: "due", label: "Most due" }];

/** What a block says in one line, for library previews and search. */
function blockLine(b: ListBlock) {
  if (b.kind === "card") { const c = b.data as CardData, p = presetOf(c.preset); return p.shape === "route" && fieldValue(c, "from") ? `${fieldValue(c, "from")} → ${fieldValue(c, "to")}${c.title ? ` · ${c.title}` : ""}` : c.title; }
  if (b.kind === "note") return docText((b.data as NoteData).doc).split("\n").find((l) => l.trim()) ?? "";
  if (b.kind === "link") { const l = b.data as LinkData; return l.title || (l.url ? siteName(l.url) : ""); }
  if (b.kind === "images") { const n = (b.data as ImagesData).images.length; return n ? `${n} photo${n === 1 ? "" : "s"}` : ""; }
  return "";
}

/** Where Spaces live (Spaces 2.0: its own destination; `/notes?view=lists` links redirect here). */
export const spacesHref = (to: { list?: string | null; page?: string | null; folder?: string | null } = {}) => {
  const q = new URLSearchParams();
  if (to.list) { q.set("list", to.list); if (to.page) q.set("page", to.page); } else if (to.folder) q.set("folder", to.folder);
  const qs = q.toString(); return qs ? `/spaces?${qs}` : "/spaces";
};

/** Spaces: the library (or one folder of it), or one space and one of its pages when `?list=` (and `&page=`) is set. */
export function Lists() {
  const s = useLists(), { profile } = useDailyData(), today = todayInTimeZone(profile.timeZone);
  const params = useSearchParams(), router = useRouter(), openId = params.get("list"), pageId = params.get("page"), folderId = params.get("folder");
  const openFolder = (id: string | null) => router.push(spacesHref({ folder: id }), { scroll: false });
  const open = (id: string | null, focusAdd = false, page: string | null = null) => {
    const back = id ? null : s.lists.find((l) => l.id === openId)?.folderId ?? null;
    router.push(id ? spacesHref({ list: id, page }) : spacesHref({ folder: back && s.folders.some((f) => f.id === back) ? back : null }), { scroll: false });
    // A new checklist opens ready to type into.
    // (Retries briefly: the closing "New space" popover hands focus back to its button first.)
    if (id && focusAdd) { const until = Date.now() + 2500; const go = () => {
      const el = document.querySelector<HTMLInputElement>(".muse-list .muse-list-quickadd input"), at = document.activeElement;
      // Only take focus from nowhere (the page) or the closing popover's button, never from something you chose.
      if (el && (!at || at === document.body || at.classList.contains("muse-lists-new"))) el.focus();
      if (Date.now() < until) window.setTimeout(go, 80);
    }; window.setTimeout(go, 60); }
  };
  const list = openId ? s.lists.find((l) => l.id === openId) : null;
  if (openId && list) return <ListView key={list.id} listId={list.id} pageId={pageId} today={today} onBack={() => router.push(spacesHref(), { scroll: false })} onOpen={open} onFolder={openFolder}
    onPage={(p) => router.push(spacesHref({ list: list.id, page: p }), { scroll: false })} />;
  const folder = folderId ? s.folders.find((f) => f.id === folderId) ?? null : null;
  return <ListsLibrary today={today} onOpen={open} folder={folder} onFolder={openFolder} />;
}

export function ListsSaveStatus() {
  const s = useLists();
  return <div className="muse-daily-save-state" role="status" aria-live="polite"><SaveIndicator label="Spaces" loaded={s.loaded} pending={false} saving={false} error={s.error} refreshing={false} /></div>;
}

function ListsLibrary({ today, onOpen, folder, onFolder }: { today: string; onOpen: (id: string, focusAdd?: boolean, page?: string | null) => void; /** Spaces 2.0: the folder being browsed (null = the whole library). */ folder: SpaceFolder | null; onFolder: (id: string | null) => void }) {
  const s = useLists(), { state: planner } = usePlanner(), mode = useLibraryView();
  const [query, setQuery] = useState(""), [scope, setScope] = useState<Scope>("active"), [sort, setSort] = useState<Sort>("updated");
  const asked = useSearchParams(), askedStarter = starters.find((x) => x.id === asked.get("new"))?.id, askedYear = Number(asked.get("year")) || undefined, router = useRouter();
  const [creating, setCreating] = useState(false), [returnTo, setReturnTo] = useState<HTMLElement | null>(null), newAnchor = useRef<HTMLButtonElement>(null);
  // After the first paint: a dialog can’t be drawn on the server.
  useEffect(() => { if (!askedStarter) return; const t = window.setTimeout(() => setCreating(true), 0); return () => window.clearTimeout(t); }, [askedStarter]);
  // Remember what opened the dialog (in the click, not during render) so focus returns there.
  const openNew = () => { setReturnTo(newAnchor.current); setCreating(true); };
  // What search and sorting need; tiles themselves only say the name and how many pages (her Dec 30 ask).
  const stats = useMemo(() => new Map(s.lists.map((l) => {
    const items = s.items.filter((i) => i.listId === l.id), events = items.flatMap((i) => effectiveEvents(i, s.events, planner));
    const due = items.filter((i) => i.schedule ? scheduleState(i.schedule, events.filter((e) => e.itemId === i.id), today).due : !i.completedAt && !!i.dueDate && i.dueDate <= today).length;
    const blocks = s.blocks.filter((b) => b.listId === l.id), pages = s.pages.filter((p) => p.listId === l.id);
    const words = [...pages.map((p) => `${p.title} ${p.description ?? ""}`), ...blocks.map(blockLine), ...blocks.filter((b) => b.kind === "note").map((b) => (b.data as NoteData).text ?? ""), ...items.map((i) => i.title)].join(" ").toLowerCase();
    return [l.id, { due, words, pages: pages.length, scene: l.scene && l.scene !== NO_SCENE ? l.scene : autoScene(l, sceneFacts(blocks)) }];
  })), [s, planner, today]);
  const shown = s.lists
    .filter((l) => scope === "templates" ? l.isTemplate && !l.archivedAt : scope === "archived" ? !!l.archivedAt : !l.isTemplate && !l.archivedAt)
    .filter((l) => !query.trim() || `${l.title} ${l.description ?? ""} ${stats.get(l.id)?.words ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()))
    // Folders (Spaces 2.0): the library shows loose spaces and folder tiles; a folder shows its own spaces. Search looks everywhere.
    .filter((l) => query.trim() || scope !== "active" || !s.pagesReady ? true : folder ? l.folderId === folder.id : !l.folderId || !s.folders.some((f) => f.id === l.folderId))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (sort === "name" ? a.title.localeCompare(b.title) : sort === "due" ? (stats.get(b.id)?.due ?? 0) - (stats.get(a.id)?.due ?? 0) : b.updatedAt.localeCompare(a.updatedAt)));
  const counts = { active: folder ? s.lists.filter((l) => l.folderId === folder.id && !l.isTemplate && !l.archivedAt).length : s.lists.filter((l) => !l.isTemplate && !l.archivedAt).length, templates: s.lists.filter((l) => l.isTemplate && !l.archivedAt).length + s.spaceTemplates.length, archived: s.lists.filter((l) => l.archivedAt).length };

  const folders = [...s.folders].sort((a, b) => a.position - b.position), inFolder = (id: string) => s.lists.filter((l) => l.folderId === id && !l.isTemplate && !l.archivedAt);
  const [folderConfirm, setFolderConfirm] = useState(false);
  const phone = usePhoneLayout(), canFolder = s.pagesReady && scope === "active" && !folder;
  const showFolders = s.pagesReady && scope === "active" && !query.trim() && !folder;
  return <section className="muse-lists" aria-label="Spaces">
    <div className="muse-lists-archive muse-canvas">
    {folder ? <FolderHero folder={folder} count={inFolder(folder.id).length} onBack={() => onFolder(null)} onDelete={() => setFolderConfirm(true)} />
     : null}
    <div className="muse-lists-toolbar">
      <label className="muse-search muse-edge muse-lists-search"><MuseIcon name="search" size={15} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search spaces…" aria-label="Search spaces" /></label>
      {canFolder && phone && <NewFolder icon />}
      <button ref={newAnchor} type="button" className="muse-button button-primary muse-lists-new" aria-label="New space" title="New space" aria-haspopup="dialog" aria-expanded={creating} onClick={() => openNew()}><MuseIcon name="plus" size={16} /></button>
    </div>
    <div className="muse-spacelib-bar">
      <div className="muse-spacelib-tabs" role="group" aria-label="Show">
        {(["active", "templates", "archived"] as Scope[]).map((x) => <button key={x} type="button" aria-pressed={scope === x} onClick={() => setScope(x)}>{x === "active" ? "Spaces" : x === "templates" ? "Templates" : "Archived"} <small>{counts[x]}</small></button>)}
      </div>
      <div className="muse-spacelib-tools">{canFolder && !phone && <NewFolder />}<ViewSwitch label="Show spaces as" value={mode} onChange={setLibraryView}><LibraryOptions mode={mode} sort={sort} onSort={setSort} /></ViewSwitch></div>
    </div>
    {!s.loaded ? <p className="small-label">Loading your spaces…</p> : s.error && !s.lists.length ? <p className="small-label" role="alert">{s.error}</p>
      : shown.length || (showFolders && folders.length) ? <div className="muse-spacelib-shelves">
        {showFolders && folders.length > 0 && <ul className="muse-spacelib-grid muse-spacelib-folders" aria-label="Folders"><FolderTiles folders={folders} inFolder={inFolder} onOpen={(id) => onFolder(id)} /></ul>}
        <ul className="muse-spacelib-grid" data-view={mode} aria-label="Spaces">
        {shown.map((l) => <ListCard key={l.id} list={l} stat={stats.get(l.id)!} onOpen={() => onOpen(l.id)} />)}
        {scope === "active" && !query.trim() && <li className="muse-spacelib-new"><button type="button" className="muse-spacelib-new-space" onClick={() => openNew()}><MuseIcon name="plus" size={24} /><span>New space</span></button></li>}
      </ul></div>
      : scope === "templates" && !query.trim() && s.spaceTemplates.length ? <p className="small-label muse-space-piece-note">Whole-space templates show here too. Open a space’s <b>⋯</b> menu and choose <b>Save as template</b>.</p>
      : folder && scope === "active" && !query.trim() ? <div className="muse-empty-state muse-lists-empty muse-space-folder-empty" data-variant="editorial"><h3>Nothing in {folder.title} yet.</h3><p>Start a space here, or move one in from its ⋯ menu (or drag it onto the folder in the library).</p><button type="button" className="muse-button" onClick={() => openNew()}><MuseIcon name="plus" size={14} />New space in {folder.title}</button></div>
      : <div className="muse-empty-state muse-lists-empty" data-variant="editorial"><span className="muse-lists-empty-art" aria-hidden="true"><MuseMark icon="suitcase" tone={2} size="lg" /><MuseMark icon="checklist" tone={1} size="lg" /><MuseMark icon="basket" tone={4} size="lg" /></span><h3>{query ? "Nothing by that name" : scope === "active" ? "A space for everything you’re planning." : scope === "templates" ? "No templates yet" : "Nothing archived"}</h3><p>{query ? "No spaces match that search." : scope === "templates" ? "No templates yet. Open a space and choose Save as template." : scope === "archived" ? "Nothing archived." : "Start one for a trip, a room, a routine, groceries — anything."}</p>{scope === "active" && !query && <button type="button" className="muse-button" onClick={() => openNew()}>Create a space</button>}</div>}
    {scope === "templates" && s.loaded && <PieceTemplateShelf />}
    </div>
    {/* A centred dialog, so the gallery never runs off the bottom of the screen. */}
    {creating && <MuseModal id="lists-new" label="New space" title="New space" returnFocus={returnTo} onClose={() => { setCreating(false); if (askedStarter) router.replace("/spaces", { scroll: false }); }}>
      <NewList today={today} starter={askedStarter} forYear={askedYear} onDone={(id, focusAdd, page) => { setCreating(false); if (id) { if (folder) void moveListToFolder(id, folder.id).catch(() => undefined); onOpen(id, focusAdd, page); } }} />
    </MuseModal>}
    {folderConfirm && folder && <MuseModal id="folder-delete" label="Delete folder?" returnFocus={null} onClose={() => setFolderConfirm(false)}>
      <h2>Delete the “{folder.title}” folder?</h2><p>Only the folder goes. {inFolder(folder.id).length ? `Its ${inFolder(folder.id).length} space${inFolder(folder.id).length === 1 ? "" : "s"} move back to the library, untouched.` : "It’s empty."}</p>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { setFolderConfirm(false); onFolder(null); void deleteFolder(folder.id); }}>Delete folder</button><button type="button" className="muse-button button-ghost" onClick={() => setFolderConfirm(false)}>Keep it</button></div>
    </MuseModal>}
  </section>;
}

/** The library's sliders: how spaces show, and their order. */
function LibraryOptions({ mode, sort, onSort }: { mode: PageView; sort: Sort; onSort: (s: Sort) => void }) {
  const [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null);
  const group = <T extends string>(label: string, options: { id: T; label: string }[], value: T, pick: (v: T) => void) => <div className="muse-display-group" role="group" aria-label={label}><p className="editor-label">{label}</p>
    <div className="muse-segmented">{options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => pick(o.id)}>{o.label}</button>)}</div></div>;
  return <><button ref={anchor} type="button" aria-label="View and sort" title="View and sort" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}><MuseIcon name="settings" size={17} /></button>
    <GlassPopover id="spaces-options" label="View and sort" open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={300} align="end"><div className="muse-display-menu">
      {group("View", [{ id: "grid", label: "Grid" }, { id: "list", label: "List" }, { id: "compact", label: "Compact" }] as { id: PageView; label: string }[], mode, setLibraryView)}
      {group("Sort by", sorts, sort, onSort)}
    </div></GlassPopover></>;
}

type CardStat = { due: number; words: string; pages: number; scene: string };
/** One space in the library: its picture, icon, name and how many pages. What's inside stays inside. */
function ListCard({ list, stat, onOpen }: { list: MuseList; stat: CardStat; onOpen: () => void }) {
  const { profile } = useDailyData(), today = todayInTimeZone(profile.timeZone);
  const [menu, setMenu] = useState(false), [confirm, setConfirm] = useState<HTMLElement | null>(null), anchor = useRef<HTMLButtonElement>(null);
  const act = async (fn: () => Promise<unknown>) => { setMenu(false); await fn(); };
  const { folders, pagesReady } = useLists();
  const [folderName, setFolderName] = useState<string | null>(null);
  const line = stat.pages ? pageCountLabel(stat.pages) : list.description || (list.isTemplate ? "Template" : list.preset === "scheduled" ? "Routine" : list.preset === "checklist" ? "Checklist" : "Space");
  return <li className="muse-spacelib-tile muse-ring" style={spaceVars(list)} draggable={pagesReady && !list.isTemplate && folders.length > 0} onDragStart={(e) => { e.dataTransfer.setData("text/muse-space", list.id); e.dataTransfer.effectAllowed = "move"; }}>
    <button type="button" className="muse-spacelib-open" onClick={onOpen} aria-label={`Open ${list.title}${stat.pages ? `, ${pageCountLabel(stat.pages)}` : ""}${list.pinned ? ", pinned" : ""}`}>
      <span className="muse-spacelib-art" aria-hidden="true"><LookArt cover={list.cover} scene={stat.scene} seed={list.id} thumb /></span>
      <span className="muse-spacelib-icon" aria-hidden="true">{list.icon ? <EmojiGlyph value={list.icon} /> : <MuseIcon name="layers" size={18} />}</span>
      <span className="muse-spacelib-text"><strong>{list.title}</strong><small>{line}</small></span>
      {list.pinned && <span className="muse-spacelib-pin" aria-hidden="true"><MuseIcon name="pin" size={12} /></span>}
    </button>
    <button ref={anchor} type="button" className="muse-spacelib-more" aria-label={`More for ${list.title}`} aria-expanded={menu} onClick={() => setMenu(true)}><MuseIcon name="more" size={18} /></button>
    <GlassPopover id={`list-menu-${list.id}`} label={`${list.title} options`} open={menu} anchorRef={anchor} onClose={() => setMenu(false)} width={220}>
      <div className="muse-lists-menu">
        <button type="button" onClick={() => { setMenu(false); onOpen(); }}>Open</button>
        <button type="button" onClick={() => void act(() => updateList(list.id, { pinned: !list.pinned }))}>{list.pinned ? "Unpin" : "Pin to the top"}</button>
        {list.isTemplate ? <button type="button" onClick={() => void act(async () => { await copyList(list.id, { title: list.title, isTemplate: false, today }); })}>Use template</button>
          : <button type="button" onClick={() => void act(() => copyList(list.id, { title: `${list.title} (copy)`, isTemplate: false, today }))}>Duplicate</button>}
        {!list.isTemplate && <button type="button" onClick={() => void act(() => copyList(list.id, { title: list.title, isTemplate: true, today }))}>Save as template</button>}
        {pagesReady && !list.isTemplate && list.folderId !== undefined && <>
          <p className="muse-lists-menu-label">Move to folder</p>
          {list.folderId && <button type="button" onClick={() => void act(() => moveListToFolder(list.id, null))}><MuseIcon name="layers" size={13} />Out of the folder</button>}
          {[...folders].sort((a, b) => a.position - b.position).filter((f) => f.id !== list.folderId).map((f) => <button key={f.id} type="button" onClick={() => void act(() => moveListToFolder(list.id, f.id))}><MuseIcon name="folder" size={13} />{f.title}</button>)}
          {folderName === null ? <button type="button" onClick={() => setFolderName("")}><MuseIcon name="plus" size={13} />New folder…</button>
            : <input className="muse-lists-menu-input" autoFocus value={folderName} maxLength={80} placeholder="Folder name, then Enter" aria-label="New folder name" onChange={(e) => setFolderName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") setFolderName(null); if (e.key === "Enter" && folderName.trim()) { const t = folderName; setFolderName(null); void act(async () => moveListToFolder(list.id, await createFolder(t))); } }} />}
        </>}
        <button type="button" onClick={() => void act(() => updateList(list.id, { archivedAt: list.archivedAt ? null : new Date().toISOString() }))}>{list.archivedAt ? "Restore" : "Archive"}</button>
        <button type="button" className="muse-lists-danger" onClick={() => { setMenu(false); setConfirm(anchor.current); }}>Delete…</button>
      </div>
    </GlassPopover>
    {confirm && <MuseModal id={`list-delete-${list.id}`} label="Delete space?" returnFocus={confirm} onClose={() => setConfirm(null)}>
      <h2>Delete “{list.title}”?</h2><p>This permanently deletes the space: its sections, notes, cards, photos, items and history. Linked Planner tasks stay in the Planner.</p>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { setConfirm(null); void deleteList(list.id); }}>Delete space</button><button type="button" className="muse-button button-ghost" onClick={() => setConfirm(null)}>Keep it</button></div>
    </MuseModal>}
  </li>;
}

/** Beside the filters: a folder is a place for spaces, not another space, so it never shares the New space tile. */
function NewFolder({ icon = false }: { icon?: boolean }) {
  const [open, setOpen] = useState(false), [name, setName] = useState(""), anchor = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); setName(""); };
  return <><button ref={anchor} type="button" className="muse-spacelib-new-folder" data-icon={icon || undefined} aria-label="New folder" title="New folder" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}><MuseIcon name="folder" size={17} />{!icon && "New folder"}</button>
    <GlassPopover id="spaces-new-folder" label="New folder" open={open} anchorRef={anchor} onClose={close} width={300} align="end">
      <form className="muse-spacelib-folder-form" onSubmit={(e) => { e.preventDefault(); const t = name.trim(); if (!t) return; close(); void createFolder(t); }}><input autoFocus value={name} maxLength={80} placeholder="Folder name" aria-label="Folder name" onChange={(e) => setName(e.target.value)} /><button type="submit" className="muse-button button-primary" disabled={!name.trim()}>Create</button></form>
    </GlassPopover></>;
}

/**
 * Title + a starting point. Templates are starting configurations (sections, blocks, fields, schedules, layout), never
 * permanent types; your own templates make independent copies without old ticks or history.
 */
function NewList({ today, starter, forYear, onDone }: { today: string; /** Asked for by a link, like Life Atlas’s "Create your Year Ahead". */ starter?: string; forYear?: number; onDone: (id: string | null, focusAdd?: boolean, page?: string | null) => void }) {
  const s = useLists(), [title, setTitle] = useState(""), [pick, setPick] = useState<string>(`starter:${starter ?? "checklist"}`), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const yearly = starters.find((x) => `starter:${x.id}` === pick && x.forYear), [year, setYear] = useState(() => forYear && forYear > 1900 && forYear < 2200 ? forYear : suggestedYear(today)), [board, setBoard] = useState<BoardChoice>({ kind: "later" }), vision = useRef<YearBoard>(null);
  const userTemplates = s.lists.filter((l) => l.isTemplate && !l.archivedAt);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const [kind, id] = pick.split(":");
      if (kind === "template") { const src = userTemplates.find((t) => t.id === id)!; onDone(await copyList(id, { title: title.trim() || src.title, isTemplate: false, today }), true); }
      else { const st = starters.find((x) => x.id === id)!; 
        const made = await createList({ starterId: id, title: title.trim() || undefined, today, ...(st.forYear ? { year, board: board.kind === "use" ? { id: board.id, name: board.name } : null } : {}) });
        // The space comes first: if a new board can't be made, its card in the space still offers to make or choose one.
        if (st.forYear && board.kind === "new" && made) { const b = await vision.current?.create(year); if (b) await connectBoard(made, b); }
        onDone(made, st.preset === "checklist"); }
    } catch { setError("That space didn’t save. Please try again."); } finally { setBusy(false); }
  }
  const option = (value: string, label: string, detail: string, mark: MuseMarkIcon, tone: number, peek?: string, scene?: string) => <label key={value} className={`muse-lists-start muse-space-start${scene ? " muse-start-tile" : ""}`} data-selected={pick === value || undefined} onDoubleClick={(e) => e.currentTarget.closest("form")?.requestSubmit()}>
    <input type="radio" name="list-start" value={value} checked={pick === value} onChange={() => setPick(value)} />
    {scene ? <span className="muse-space-start-art" aria-hidden="true"><SpaceScene seed={value} kind={scene} /></span> : <MuseMark icon={mark} tone={tone as 1} size="md" />}<span><strong>{label}</strong><small>{detail}</small>{peek && <em>{peek}</em>}</span></label>;
  return <form className="muse-lists-new-form muse-new-space" onSubmit={submit}>
    <div className="muse-new-space-body">
    <label className="editor-label" htmlFor="list-new-title">Name</label>
    <input id="list-new-title" autoFocus maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={yearly ? `${year}: ${yearly.title}` : "Japan, Apartment glow-up, Groceries…"} />
    {yearly && <YearSetup ref={vision} year={year} onYear={setYear} choice={board} onChoice={setBoard} />}
    <p className="editor-label">Start from</p>
    <div className="muse-lists-starts muse-space-starts muse-start-tiles">
      {starters.map((st) => option(`starter:${st.id}`, st.id === "blank" ? "Blank space" : st.title, st.description, st.mark as MuseMarkIcon, st.tone, st.sections.length ? st.sections.map((x) => x.title).slice(0, 5).join(" · ") + (st.sections.length > 5 ? " …" : "") : undefined, st.scene))}
      {userTemplates.map((t) => option(`template:${t.id}`, t.title, "Your template", "bookmark", 3))}
    </div>
    <p className="small-label">Everything can be added, renamed, rearranged or removed afterwards.</p>
    {error && <p className="small-label" role="alert">{error}</p>}
    </div>
    <div className="muse-lists-modal-actions"><button type="submit" className="muse-button" disabled={busy}>{busy ? "Creating…" : "Create space"}</button><button type="button" className="muse-button button-ghost" onClick={() => onDone(null)}>Cancel</button></div>
  </form>;
}
