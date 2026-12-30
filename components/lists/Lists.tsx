"use client";
import { PieceTemplateShelf } from "./SpacePieceTemplates";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { todayInTimeZone } from "@/lib/dates";
import { progress, starters, type MuseList } from "@/lib/lists/model";
import { dayLabel, docText, fieldValue, presetOf, siteName, type CardData, type ImagesData, type LinkData, type ListBlock, type NoteData } from "@/lib/lists/blocks";
import { countdown } from "./SpaceHero";
import { spaceVars } from "./cardLook";
import { SpaceImg } from "./SpaceMedia";
import { SpaceScene } from "./SpaceScene";
import type { MuseMarkIcon } from "@/components/design/MuseHeading";
import { scheduleState } from "@/lib/lists/schedule";
import { useDailyData } from "../daily/DailyData";
import { usePlanner } from "../PlannerStore";
import { GlassPopover } from "../GlassPopover";
import { MuseChoiceMenu } from "../MuseChoiceMenu";
import { MuseMark } from "@/components/design/MuseHeading";
import { MuseInviteCard } from "@/components/design/MuseJournal";
import { DailyArt } from "../daily/DailyArt";
import { MuseIcon } from "../MuseIcon";
import { MuseProgressRing } from "../MuseProgressRing";
import { MuseModal } from "../MuseModal";
import { SaveIndicator } from "../SaveIndicator";
import { copyList, createFolder, createList, deleteFolder, deleteList, listExperiences, moveListToFolder, spaceFromExperience, updateList, useLists, type ExperienceChoice } from "./ListsStore";
import type { SpaceFolder } from "@/lib/lists/model";
import { effectiveEvents } from "./taskLink";
import { ListView } from "./ListView";
import { FolderHero, FolderTiles } from "./SpaceFolders";
import { NO_SCENE, autoScene } from "./SpaceLook";
import "./Lists.css";

type Scope = "active" | "templates" | "archived";
type Sort = "updated" | "name" | "due";
const sorts: { id: Sort; label: string }[] = [{ id: "updated", label: "Recently updated" }, { id: "name", label: "Name" }, { id: "due", label: "Most due" }];
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};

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
  const s = useLists(), { state: planner } = usePlanner();
  const [query, setQuery] = useState(""), [scope, setScope] = useState<Scope>("active"), [sort, setSort] = useState<Sort>("updated");
  const [creating, setCreating] = useState(false), [returnTo, setReturnTo] = useState<HTMLElement | null>(null), newAnchor = useRef<HTMLButtonElement>(null);
  // Remember what opened the dialog (in the click, not during render) so focus returns there.
  const openNew = () => { setReturnTo(newAnchor.current); setCreating(true); };
  const stats = useMemo(() => new Map(s.lists.map((l) => {
    const items = s.items.filter((i) => i.listId === l.id), events = items.flatMap((i) => effectiveEvents(i, s.events, planner));
    const due = items.filter((i) => i.schedule ? scheduleState(i.schedule, events.filter((e) => e.itemId === i.id), today).due : !i.completedAt && !!i.dueDate && i.dueDate <= today).length;
    const blocks = s.blocks.filter((b) => b.listId === l.id).sort((x, y) => x.position - y.position);
    const open = items.filter((i) => !i.completedAt).sort((x, y) => x.position - y.position).slice(0, 3).map((i) => i.title);
    const lines = blocks.filter((b) => b.kind !== "checklist" && b.kind !== "heading").map(blockLine).filter(Boolean);
    // A trip previews what's coming next by date (rides, stays, reservations); other spaces show what's left to tick.
    const dated = blocks.filter((b) => b.kind === "card").map((b) => { const c = b.data as CardData; return { line: blockLine(b), day: fieldValue(c, "date") || fieldValue(c, "checkin") || fieldValue(c, "when") }; })
      .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.day) && x.day >= today && x.line).sort((x, y) => x.day.localeCompare(y.day));
    const next = dated.length >= 2 ? dated.slice(0, 3).map((x) => `${dayLabel(x.day, { month: "short", day: "numeric" })} · ${x.line}`) : open.length ? open : lines.slice(0, 3);
    const words = [...s.pages.filter((p) => p.listId === l.id).map((p) => `${p.title} ${p.description ?? ""}`), ...blocks.map(blockLine), ...blocks.filter((b) => b.kind === "note").map((b) => (b.data as NoteData).text ?? ""), ...items.map((i) => i.title)].join(" ").toLowerCase();
    const trip = blocks.some((b) => b.kind === "card" && ["route", "stay"].includes(presetOf((b.data as CardData).preset).shape));
    // Its look in the library follows what it holds: a home makeover (measurements, shopping) or gifts.
    const has = (...ps: string[]) => blocks.some((b) => b.kind === "card" && ps.includes((b.data as CardData).preset));
    const home = has("measurement", "shopping"), gifts = has("gift");
    return [l.id, { ...progress(items, events, today), due, sections: s.sections.filter((x) => x.listId === l.id).length, sectionNames: s.sections.filter((x) => x.listId === l.id).sort((a, b) => a.position - b.position).map((x) => x.title), next, more: dated.length >= 2 ? -1 : open.length ? 0 : Math.max(0, lines.length - 3), repeats: items.some((i) => !!i.schedule), words, trip, home, gifts, asLines: dated.length >= 2 || !open.length,
      blocks: { cards: blocks.filter((b) => b.kind === "card").length, notes: blocks.filter((b) => b.kind === "note").length, photos: blocks.reduce((n, b) => n + (b.kind === "images" ? (b.data as ImagesData).images.length : 0), 0) } }];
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
  const showFolders = s.pagesReady && scope === "active" && !query.trim() && !folder;
  return <section className="muse-lists" aria-label="Spaces">
    <div className="muse-journal-archive muse-lists-archive">
    {folder ? <FolderHero folder={folder} count={inFolder(folder.id).length} onBack={() => onFolder(null)} onDelete={() => setFolderConfirm(true)} />
     : <div className="muse-journal-hero muse-lists-hero" data-compact="">
      <div className="muse-journal-hero-copy">
        <p className="muse-kicker">Spaces</p>
        <h2 className="muse-journal-title">A space for everything you’re planning</h2>
        <p>A trip with its flights, stays and plans. A room makeover. A cleaning rhythm. Or just the groceries. Everything for one thing, on one page.</p>
      </div>
    </div>}
    <div className="muse-lists-toolbar">
      <label className="muse-search muse-edge muse-lists-search"><MuseIcon name="search" size={15} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search spaces…" aria-label="Search spaces" /></label>
      <button ref={newAnchor} type="button" className="muse-button button-primary muse-lists-new" aria-label="New space" title="New space" aria-haspopup="dialog" aria-expanded={creating} onClick={() => openNew()}><MuseIcon name="plus" size={16} /></button>
    </div>
    {/* Dec 4: search with + beside it (as on Sticky Board); scopes with a small sort button, so nothing takes its own row. */}
    <div className="muse-lists-scope-row">
      <div className="muse-chip-row muse-lists-scopes" role="group" aria-label="Show">
        {(["active", "templates", "archived"] as Scope[]).map((x) => <button key={x} type="button" aria-pressed={scope === x} onClick={() => setScope(x)}>{x === "active" ? "Spaces" : x === "templates" ? "Templates" : "Archived"} <small>{counts[x]}</small></button>)}
      </div>
      <MuseChoiceMenu variant="icon" label="Sort spaces" valueLabel={sorts.find((x) => x.id === sort)!.label} options={sorts} selectedIds={[sort]} onSelect={(id) => setSort(id as Sort)} />
    </div>
    {showFolders && s.loaded && <FolderTiles folders={folders} inFolder={inFolder} onOpen={(id) => onFolder(id)} />}
    {!s.loaded ? <p className="small-label">Loading your spaces…</p> : s.error && !s.lists.length ? <p className="small-label" role="alert">{s.error}</p>
      : shown.length ? <ul className="muse-lists-grid">{shown.map((l) => <ListCard key={l.id} list={l} stat={stats.get(l.id)!} today={today} onOpen={() => onOpen(l.id)} />)}{scope === "active" && !query.trim() && shown.length % 3 !== 0 && <li className="muse-lists-invite-slot" style={{ "--ghost-3": 3 - shown.length % 3, "--ghost-2": 2 - shown.length % 2 } as CSSProperties}><MuseInviteCard count={shown.length} title="Start another space" note="A trip, a room, a routine, or just the next ten things." cta="New space" art={<DailyArt kind="priorities" />} onClick={() => openNew()} /></li>}</ul>
      : showFolders && folders.length && !query.trim() && scope === "active" ? null
      : scope === "templates" && !query.trim() && s.spaceTemplates.length ? <p className="small-label muse-space-piece-note">Whole-space templates show here too. Open a space’s <b>⋯</b> menu and choose <b>Save as template</b>.</p>
      : folder && scope === "active" && !query.trim() ? <div className="muse-empty-state muse-lists-empty muse-space-folder-empty" data-variant="editorial"><h3>Nothing in {folder.title} yet.</h3><p>Start a space here, or move one in from its ⋯ menu (or drag it onto the folder in the library).</p><button type="button" className="muse-button" onClick={() => openNew()}><MuseIcon name="plus" size={14} />New space in {folder.title}</button></div>
      : <div className="muse-empty-state muse-lists-empty" data-variant="editorial"><span className="muse-lists-empty-art" aria-hidden="true"><MuseMark icon="suitcase" tone={2} size="lg" /><MuseMark icon="checklist" tone={1} size="lg" /><MuseMark icon="basket" tone={4} size="lg" /></span><h3>{query ? "Nothing by that name" : scope === "active" ? "A space for everything you’re planning." : scope === "templates" ? "No templates yet" : "Nothing archived"}</h3><p>{query ? "No spaces match that search." : scope === "templates" ? "No templates yet. Open a space and choose Save as template." : scope === "archived" ? "Nothing archived." : "Start one for a trip, a room, a routine, groceries — anything."}</p>{scope === "active" && !query && <button type="button" className="muse-button" onClick={() => openNew()}>Create a space</button>}</div>}
    {scope === "templates" && s.loaded && <PieceTemplateShelf />}
    </div>
    {/* A centred dialog, so the gallery never runs off the bottom of the screen. */}
    {creating && <MuseModal id="lists-new" label="New space" title="New space" returnFocus={returnTo} onClose={() => setCreating(false)}>
      <NewList today={today} onDone={(id, focusAdd, page) => { setCreating(false); if (id) { if (folder) void moveListToFolder(id, folder.id).catch(() => undefined); onOpen(id, focusAdd, page); } }} />
    </MuseModal>}
    {folderConfirm && folder && <MuseModal id="folder-delete" label="Delete folder?" returnFocus={null} onClose={() => setFolderConfirm(false)}>
      <h2>Delete the “{folder.title}” folder?</h2><p>Only the folder goes. {inFolder(folder.id).length ? `Its ${inFolder(folder.id).length} space${inFolder(folder.id).length === 1 ? "" : "s"} move back to the library, untouched.` : "It’s empty."}</p>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { setFolderConfirm(false); onFolder(null); void deleteFolder(folder.id); }}>Delete folder</button><button type="button" className="muse-button button-ghost" onClick={() => setFolderConfirm(false)}>Keep it</button></div>
    </MuseModal>}
  </section>;
}

type CardStat = { done: number; total: number; pct: number; due: number; sections: number; sectionNames: string[]; next: string[]; more: number; repeats: boolean; trip: boolean; home: boolean; gifts: boolean; asLines: boolean; blocks: { cards: number; notes: number; photos: number } };
function ListCard({ list, stat, today, onOpen }: { list: MuseList; stat: CardStat; today: string; onOpen: () => void }) {
  const when = countdown(list, today);
  const [menu, setMenu] = useState(false), [confirm, setConfirm] = useState<HTMLElement | null>(null), anchor = useRef<HTMLButtonElement>(null);
  const style = spaceVars(list);
  const act = async (fn: () => Promise<unknown>) => { setMenu(false); await fn(); };
  const { folders, pagesReady, pages } = useLists(), pageCount = pages.filter((p) => p.listId === list.id).length + 1, scene = list.scene && list.scene !== NO_SCENE ? list.scene : autoScene(list, stat);
  const [folderName, setFolderName] = useState<string | null>(null);
  return <li className="muse-lists-card" style={style} draggable={pagesReady && !list.isTemplate && folders.length > 0} onDragStart={(e) => { e.dataTransfer.setData("text/muse-space", list.id); e.dataTransfer.effectAllowed = "move"; }}>
    <i className="muse-space-card-edge" aria-hidden="true" />
    <button type="button" className="muse-lists-card-open" onClick={onOpen} aria-label={`Open ${list.title}`}>
      <span className="muse-lists-cover" data-preset={list.preset} data-photo={list.cover ? true : undefined} aria-hidden="true">{list.cover ? <span className="muse-space-card-cover" style={{ "--focus": `${list.cover.focus}%` } as CSSProperties}><SpaceImg image={list.cover.image} thumb alt="" /></span> : <span className="muse-space-band"><SpaceScene seed={list.id} kind={scene} /></span>}{when && <span className="muse-space-countdown">{when}</span>}<span className="muse-lists-card-icon">{list.icon ?? "✦"}</span>{list.pinned && <span className="muse-lists-pinned"><MuseIcon name="pin" size={11} />Pinned</span>}</span>
      <span className="muse-lists-card-text"><span className="muse-lists-kind">{list.isTemplate ? "Template" : stat.trip ? "Trip" : list.preset === "scheduled" ? "Routine" : list.preset === "project" ? "Space" : "Checklist"}{pagesReady && pageCount > 1 ? ` · ${pageCount} pages` : ""}</span><strong>{list.title}</strong>
        {list.description && <span className="muse-lists-desc">{list.description}</span>}</span>
      {stat.next.length > 0 ? <span className="muse-lists-next" data-lines={stat.asLines || undefined}>{stat.next.map((title, i) => <span key={i}><i />{title}</span>)}{stat.more > 0 ? <small>+{stat.more} more</small> : stat.more === 0 && stat.total - stat.done > stat.next.length && <small>+{stat.total - stat.done - stat.next.length} more</small>}</span>
        : stat.total ? <span className="muse-lists-next" data-empty>Everything here is done.</span>
        // Nov 30: an empty space shows what it holds (its sections), or a faint empty checklist waiting, never a blank.
        : stat.sectionNames.length ? <span className="muse-lists-sections">{stat.sectionNames.slice(0, 6).map((name, i) => <span key={i}>{name}</span>)}{stat.sectionNames.length > 6 && <small>+{stat.sectionNames.length - 6}</small>}</span>
        : <span className="muse-lists-waiting"><i /><i /><i /><small>Nothing here yet. Open it and type the first thing.</small></span>}
      <span className="muse-lists-meta">
        {!list.isTemplate && stat.total > 0 && <span className="muse-lists-progress-row" role="img" aria-label={`${stat.done} of ${stat.total} done`}><MuseProgressRing value={stat.done} goal={stat.total} size={40}><span>{Math.round(stat.pct)}%</span></MuseProgressRing><span className="muse-lists-progress-copy"><b>{stat.done}<small>/{stat.total}</small></b><small>{stat.done === stat.total ? "all done" : "done"}</small></span></span>}
        <span className="muse-lists-chips">{stat.due > 0 && <span data-tone="due">{stat.due} due</span>}{stat.sections > 0 && <span>{stat.sections} section{stat.sections === 1 ? "" : "s"}</span>}{stat.repeats && <span>↻ repeats</span>}{stat.blocks.cards > 0 && <span>{stat.blocks.cards} card{stat.blocks.cards === 1 ? "" : "s"}</span>}{stat.blocks.notes > 0 && <span>{stat.blocks.notes} note{stat.blocks.notes === 1 ? "" : "s"}</span>}{stat.blocks.photos > 0 && <span>{stat.blocks.photos} photo{stat.blocks.photos === 1 ? "" : "s"}</span>}{list.isTemplate && <span>{stat.total} item{stat.total === 1 ? "" : "s"}</span>}</span>
      </span>
    </button>
    <div className="muse-lists-card-foot"><small>Updated {ago(list.updatedAt)}</small>
      <span>
        <button type="button" className="muse-lists-mini" aria-pressed={list.pinned} aria-label={list.pinned ? `Unpin ${list.title}` : `Pin ${list.title}`} onClick={() => void updateList(list.id, { pinned: !list.pinned })}><MuseIcon name={list.pinned ? "pin" : "pin"} size={13} /></button>
        <button ref={anchor} type="button" className="muse-lists-mini" aria-label={`More for ${list.title}`} aria-expanded={menu} onClick={() => setMenu(true)}><MuseIcon name="more" size={14} /></button>
      </span></div>
    <GlassPopover id={`list-menu-${list.id}`} label={`${list.title} options`} open={menu} anchorRef={anchor} onClose={() => setMenu(false)} width={220}>
      <div className="muse-lists-menu">
        <button type="button" onClick={() => { setMenu(false); onOpen(); }}>Open</button>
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

/**
 * Title + a starting point. Templates are starting configurations (sections, blocks, fields, schedules, layout), never
 * permanent types; your own templates make independent copies without old ticks or history.
 */
function NewList({ today, onDone }: { today: string; onDone: (id: string | null, focusAdd?: boolean, page?: string | null) => void }) {
  const s = useLists(), [title, setTitle] = useState(""), [pick, setPick] = useState<string>("starter:checklist"), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const userTemplates = s.lists.filter((l) => l.isTemplate && !l.archivedAt);
  // Spaces 2.0: an Inner Compass experience can start a space (copied in; the experience itself is never changed).
  const [experiences, setExperiences] = useState<ExperienceChoice[]>([]);
  useEffect(() => { let live = true; void listExperiences().then((x) => { if (live) setExperiences(x); }).catch(() => undefined); return () => { live = false; }; }, []);
  const picked = pick.startsWith("experience:") ? experiences.find((x) => `experience:${x.id}` === pick) : undefined;
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const [kind, id] = pick.split(":");
      if (kind === "experience") { const x = experiences.find((y) => y.id === id)!; const made = await spaceFromExperience(id, { title: title.trim() || x.collection || x.title, description: x.collectionDescription, today }); onDone(made.listId, false, made.pageId); return; }
      if (kind === "template") { const src = userTemplates.find((t) => t.id === id)!; onDone(await copyList(id, { title: title.trim() || src.title, isTemplate: false, today }), true); }
      else { const st = starters.find((x) => x.id === id)!; onDone(await createList({ starterId: id, title: title.trim() || undefined, today }), st.preset === "checklist"); }
    } catch (err) { setError(err instanceof Error && err.message.length < 160 && /photos|experience/i.test(err.message) ? err.message : "That space didn’t save. Please try again."); } finally { setBusy(false); }
  }
  const option = (value: string, label: string, detail: string, mark: MuseMarkIcon, tone: number, peek?: string) => <label key={value} className="muse-lists-start muse-space-start" data-selected={pick === value || undefined} onDoubleClick={(e) => e.currentTarget.closest("form")?.requestSubmit()}>
    <input type="radio" name="list-start" value={value} checked={pick === value} onChange={() => setPick(value)} />
    <MuseMark icon={mark} tone={tone as 1} size="md" /><span><strong>{label}</strong><small>{detail}</small>{peek && <em>{peek}</em>}</span></label>;
  return <form className="muse-lists-new-form" onSubmit={submit}>
    <label className="editor-label" htmlFor="list-new-title">Name</label>
    <input id="list-new-title" autoFocus maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Japan 2027, Apartment glow-up, Groceries…" />
    <p className="editor-label">Start from</p>
    <div className="muse-lists-starts muse-space-starts">
      {starters.map((st) => option(`starter:${st.id}`, st.id === "blank" ? "Blank space" : st.title, st.description, st.mark as MuseMarkIcon, st.tone, st.sections.length ? st.sections.map((x) => x.title).slice(0, 5).join(" · ") + (st.sections.length > 5 ? " …" : "") : undefined))}
      {userTemplates.map((t) => option(`template:${t.id}`, t.title, "Your template", "bookmark", 3))}
    </div>
    {experiences.length > 0 && <>
      <p className="editor-label">Or copy in an Inner Compass experience</p>
      <div className="muse-lists-starts muse-space-starts">
        {experiences.map((x) => option(`experience:${x.id}`, x.title, [x.happenedOn ? new Date(`${x.happenedOn}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : null, x.collection].filter(Boolean).join(" · ") || "Experience", "map", 6,
          x.copiedTo ? `A page with this name is already in ${x.copiedTo}` : "Becomes the first page; the original stays as it is"))}
      </div>
      {picked && <p className="small-label">Its sections, cards, notes and photos are copied into a new space{picked.collection ? ` (named “${title.trim() || picked.collection}” unless you change the name above)` : ""}. The experience in Inner Compass doesn’t change.</p>}
    </>}
    <p className="small-label">Everything can be added, renamed, rearranged or removed afterwards.</p>
    {error && <p className="small-label" role="alert">{error}</p>}
    <div className="muse-lists-modal-actions"><button type="submit" className="muse-button" disabled={busy}>{busy ? "Creating…" : "Create space"}</button><button type="button" className="muse-button button-ghost" onClick={() => onDone(null)}>Cancel</button></div>
  </form>;
}
