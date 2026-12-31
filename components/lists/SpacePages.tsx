"use client";
/**
 * Spaces 2.0: pages. A space has its main page (everything written before pages existed lives there) and any number of
 * pages and subpages, up to five levels. The tree sits beside the page on wide screens and folds into a "Pages" button
 * on phones; breadcrumbs always lead back up. Every page has the same tools as the main page.
 */
import { SavePieceTemplate } from "./SpacePieceTemplates";
import { useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { canMovePage, pageDepth, pageTrail, pageTree, PAGE_DEPTH, type ListAccent, type MuseList, type PageView, type SpaceFolder, type SpacePage } from "@/lib/lists/model";
import { EmojiButton, EmojiGlyph } from "../EmojiPicker";
import { GlassPopover } from "../GlassPopover";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { InlineText } from "./InlineText";
import { MusePaintPicker } from "../MusePaintPicker";
import { accentCss } from "@/lib/appearance-values";
import { paintCss } from "./cardLook";
import { useSpacePalette } from "./useSpacePalette";
import { SpaceImg, usePhotoUpload } from "./SpaceMedia";
import { pageCountLabel, pagesHeading } from "@/lib/lists/display";
import { SpaceHead, ViewSwitch } from "./SpaceHead";
import { releaseImages, addPage, deletePage, duplicatePage, movePage, movePageBy, pageDeletion, updateList, updatePage } from "./ListsStore";

export const homeTitle = (list: MuseList) => list.homeTitle?.trim() || "Overview";
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Spaces › Folder › Space › …parents › Page. Every step but the last opens. */
export function SpaceCrumbs({ list, folder, pages, pageId, onLibrary, onFolder, onPage }: { list: MuseList; folder: SpaceFolder | null; pages: SpacePage[]; pageId: string | null; onLibrary: () => void; onFolder: (id: string) => void; onPage: (id: string | null) => void }) {
  const page = pageId ? pages.find((p) => p.id === pageId) : undefined, trail = page ? pageTrail(pages, page.id) : [];
  return <nav className="muse-space-crumbs" aria-label="Breadcrumb"><ol>
    <li><button type="button" className="text-button" onClick={onLibrary}>Spaces</button></li>
    {folder && <li><button type="button" className="text-button" onClick={() => onFolder(folder.id)}>{folder.icon ? <EmojiGlyph value={folder.icon} /> : null}{folder.title}</button></li>}
    <li>{page ? <button type="button" className="text-button" onClick={() => onPage(null)}>{list.title}</button> : <span aria-current="page">{list.title}</span>}</li>
    {trail.map((p) => <li key={p.id}><button type="button" className="text-button" onClick={() => onPage(p.id)}>{p.title}</button></li>)}
    {page && <li><span aria-current="page">{page.title}</span></li>}
  </ol></nav>;
}

type Drop = { id: string; where: "before" | "after" | "inside" } | null;

/** The page tree: the main page, then every page in order. Drag to reorder or nest; each page's menu does the same without dragging. */
export function PageTree({ list, pages, pageId, onPage: openPage, readOnly, homeless }: { list: MuseList; pages: SpacePage[]; pageId: string | null; onPage: (id: string | null) => void; /** Shared pages: browse only. */ readOnly?: boolean; /** The link opens one page, so there is no main page to list. */ homeless?: boolean }) {
  const rows = useMemo(() => pageTree(pages, list.id), [pages, list.id]), [fold, setFold] = useState(false);
  const onPage = (id: string | null) => { setFold(false); openPage(id); };
  const [closed, setClosed] = useState<Set<string>>(new Set()), [drag, setDrag] = useState<string | null>(null), [drop, setDrop] = useState<Drop>(null), [renaming, setRenaming] = useState<string | null>(null);
  const hasKids = (id: string) => pages.some((p) => p.parentId === id);
  const hidden = (p: SpacePage): boolean => { let cur = p.parentId; while (cur) { if (closed.has(cur)) return true; cur = pages.find((x) => x.id === cur)?.parentId ?? null; } return false; };
  const current = pageId ? pages.find((p) => p.id === pageId) : undefined;
  const add = async (parentId: string | null) => { const id = await addPage(list.id, parentId, "Untitled page").catch(() => null); if (id) { if (parentId) setClosed((c) => { const n = new Set(c); n.delete(parentId); return n; }); onPage(id); setRenaming(id); } };
  const zone = (e: DragEvent<HTMLElement>, p: SpacePage): Drop => {
    if (!drag || drag === p.id) return null;
    const r = e.currentTarget.getBoundingClientRect(), y = (e.clientY - r.top) / r.height;
    const where = y < 0.3 ? "before" : y > 0.7 ? "after" : "inside";
    const parent = where === "inside" ? p.id : p.parentId;
    return canMovePage(pages, drag, parent) ? { id: p.id, where } : null;
  };
  const dropOn = (p: SpacePage, d: NonNullable<Drop>) => {
    const parent = d.where === "inside" ? p.id : p.parentId;
    const sibs = pages.filter((x) => x.parentId === parent && x.id !== drag).sort((a, b) => a.position - b.position);
    const at = d.where === "inside" ? sibs.length : sibs.findIndex((x) => x.id === p.id) + (d.where === "after" ? 1 : 0);
    void movePage(drag!, parent, Math.max(0, at));
  };
  const tree = <div className="muse-space-tree-body">
    <ul className="muse-space-tree-list" role="tree" aria-label={`Pages in ${list.title}`}>
      {!homeless && <li role="treeitem" aria-selected={!pageId} aria-level={1} className="muse-space-tree-row" data-current={!pageId || undefined} data-depth={0}>
        {renaming === "home" ? <InlineText className="muse-space-tree-rename" value={homeTitle(list)} max={80} label="Main page name" editing onSave={(t) => updateList(list.id, { homeTitle: t || null })} onDone={() => setRenaming(null)} />
          : <button type="button" className="muse-space-tree-open" onClick={() => onPage(null)} onDoubleClick={() => !readOnly && list.homeTitle !== undefined && setRenaming("home")}><span className="muse-space-tree-icon" aria-hidden="true">{list.icon ? <EmojiGlyph value={list.icon} /> : <MuseIcon name="home" size={14} />}</span><span className="muse-space-tree-name">{homeTitle(list)}</span></button>}
      </li>}
      {rows.filter(({ page }) => !hidden(page)).map(({ page: p, depth }) => {
        const kids = hasKids(p.id), open = !closed.has(p.id);
        return <li key={p.id} role="treeitem" aria-level={depth + 1} aria-selected={pageId === p.id} aria-expanded={kids ? open : undefined} className="muse-space-tree-row" data-depth={depth} data-current={pageId === p.id || undefined}
          data-drop={drop?.id === p.id ? drop.where : undefined} data-dragging={drag === p.id || undefined}
          draggable={!readOnly && renaming !== p.id} onDragStart={(e) => { e.dataTransfer.setData("text/muse-page", p.id); e.dataTransfer.effectAllowed = "move"; setDrag(p.id); }} onDragEnd={() => { setDrag(null); setDrop(null); }}
          onDragOver={(e) => { const d = zone(e, p); if (d) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } setDrop(d); }} onDragLeave={() => setDrop((d) => d?.id === p.id ? null : d)}
          onDrop={(e) => { e.preventDefault(); const d = zone(e, p); setDrop(null); setDrag(null); if (d) dropOn(p, d); }}>
          {kids ? <button type="button" className="muse-space-tree-toggle" aria-label={`${open ? "Collapse" : "Expand"} ${p.title}`} aria-expanded={open} onClick={() => setClosed((c) => { const n = new Set(c); if (open) n.add(p.id); else n.delete(p.id); return n; })}><span data-open={open || undefined}><MuseIcon name="chevron" size={12} /></span></button> : <span className="muse-space-tree-toggle" aria-hidden="true" />}
          {renaming === p.id ? <InlineText className="muse-space-tree-rename" value={p.title} max={120} label="Page name" editing onSave={(t) => updatePage(p.id, { title: t || "Untitled page" })} onDone={() => setRenaming(null)} />
            : <button type="button" className="muse-space-tree-open" onClick={() => onPage(p.id)} onDoubleClick={() => !readOnly && setRenaming(p.id)}><span className="muse-space-tree-icon" aria-hidden="true">{p.icon ? <EmojiGlyph value={p.icon} /> : <MuseIcon name="page" size={14} />}</span><span className="muse-space-tree-name">{p.title}</span>{!readOnly && p.shareHidden && <span className="muse-space-tree-private" title="Left out of shared links"><MuseIcon name="eye-off" size={12} /><span className="sr-only">Left out of shared links</span></span>}</button>}
          {!readOnly && depth < PAGE_DEPTH && <button type="button" className="muse-space-tree-add" aria-label={`Add a subpage to ${p.title}`} title="Add a subpage" onClick={() => void add(p.id)}><MuseIcon name="plus" size={12} /></button>}
        </li>;
      })}
    </ul>
    {!readOnly && <button type="button" className="muse-space-tree-new" onClick={() => void add(null)}><MuseIcon name="plus" size={13} />Add page</button>}
  </div>;
  return <aside className="muse-space-tree" aria-label="Pages">
    <p className="muse-kicker muse-space-tree-kicker">{list.title}</p>
    {/* Phones: one compact selector that says where you are and opens the whole tree. */}
    <details className="muse-space-tree-fold" open={fold} onToggle={(e) => setFold(e.currentTarget.open)}>
      <summary aria-label={`${current ? current.title : homeTitle(list)}, ${pageCountLabel(rows.length)}. Choose a page`}><MuseIcon name="layers" size={18} /><b>{current ? current.title : homeTitle(list)}</b><MuseIcon name="chevron" size={14} /><span>{pageCountLabel(rows.length)}</span></summary>
      {tree}
    </details>
    <div className="muse-space-tree-wide">{tree}</div>
  </aside>;
}

/** A page's own header: icon, name, a line about it, and its options. */
export function PageHero({ list, pages, page, onPage, today, onShare }: { onShare?: () => void; list: MuseList; pages: SpacePage[]; page: SpacePage; onPage: (id: string | null) => void; today: string }) {
  const [menu, setMenu] = useState(false), [renaming, setRenaming] = useState(false), [moving, setMoving] = useState(false), [confirm, setConfirm] = useState(false), [savingTpl, setSavingTpl] = useState(false), [looking, setLooking] = useState(false), more = useRef<HTMLButtonElement>(null);
  const depth = pageDepth(pages, page.id), sibs = pages.filter((p) => p.parentId === page.parentId).sort((a, b) => a.position - b.position), at = sibs.findIndex((p) => p.id === page.id);
  const act = (fn: () => unknown) => { setMenu(false); void fn(); };
  return <SpaceHead className="muse-page-hero" art={page.cover ? <span className="muse-look-photo" style={{ "--focus": `${page.cover.focus}%` } as CSSProperties}><SpaceImg image={page.cover.image} alt="" /></span> : null}
    icon={<div className="muse-list-icon" data-empty={!page.icon || undefined}><EmojiButton value={page.icon} onChange={(icon) => void updatePage(page.id, { icon })} label="Page icon" /></div>}
    title={<InlineText className="muse-list-title" value={page.title} max={120} label="Page name" editing={renaming} onDone={() => setRenaming(false)} onSave={(title) => updatePage(page.id, { title: title || "Untitled page" })} />}
    description={<InlineText className="muse-list-desc" value={page.description ?? ""} max={500} label="Page description" placeholder="Add a date or a line about this page" onSave={(d) => updatePage(page.id, { description: d || null })} />}
    actions={<button ref={more} type="button" className="muse-space-head-more" aria-label={`Options for ${page.title}`} aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}><MuseIcon name="more" size={18} /></button>}>
    <GlassPopover id={`page-menu-${page.id}`} label={`Options for ${page.title}`} open={menu} anchorRef={more} onClose={() => setMenu(false)} width={240} align="end" bare>
      <div className="popover-choice-list muse-list-section-menu">
        {depth < PAGE_DEPTH && <button type="button" className="popover-choice" onClick={() => act(async () => { const id = await addPage(list.id, page.id, "Untitled page"); onPage(id); })}><span><MuseIcon name="plus" size={15} />Add a subpage</span></button>}
        <button type="button" className="popover-choice" onClick={() => { setMenu(false); setRenaming(true); }}><span><MuseIcon name="edit" size={15} />Rename</span></button>
        {page.icon && <button type="button" className="popover-choice" onClick={() => act(() => updatePage(page.id, { icon: null }))}><span><MuseIcon name="close" size={15} />Remove icon</span></button>}
        <button type="button" className="popover-choice" data-act="look" onClick={() => { setMenu(false); setLooking(true); }}><span><MuseIcon name="themes" size={15} />Colour and photo…</span></button>
        {at > 0 && <button type="button" className="popover-choice" onClick={() => act(() => movePageBy(page.id, -1))}><span><span className="muse-list-icon-up" aria-hidden="true"><MuseIcon name="arrow" size={15} /></span>Move up</span></button>}
        {at < sibs.length - 1 && <button type="button" className="popover-choice" onClick={() => act(() => movePageBy(page.id, 1))}><span><span className="muse-list-icon-down" aria-hidden="true"><MuseIcon name="arrow" size={15} /></span>Move down</span></button>}
        <button type="button" className="popover-choice" onClick={() => { setMenu(false); setMoving(true); }}><span><MuseIcon name="layers" size={15} />Move to…</span></button>
        <button type="button" className="popover-choice" title="An independent copy of this page and its subpages" onClick={() => act(async () => { const id = await duplicatePage(page.id, today); if (id) onPage(id); })}><span><MuseIcon name="columns" size={15} />Duplicate page</span></button>
        {onShare && <button type="button" className="popover-choice" data-act="share" onClick={() => { setMenu(false); onShare(); }}><span><MuseIcon name="share" size={15} />Share this page…</span></button>}
        <button type="button" className="popover-choice" data-act="save-template" onClick={() => { setMenu(false); setSavingTpl(true); }}><span><MuseIcon name="bookmark" size={15} />Save as template…</span></button>
        <button type="button" className="popover-choice" data-destructive onClick={() => { setMenu(false); setConfirm(true); }}><span><MuseIcon name="trash" size={15} />Delete page…</span></button>
      </div>
    </GlassPopover>
    {looking && <PageLookDialog page={page} onClose={() => setLooking(false)} />}
    {savingTpl && <SavePieceTemplate kind="page" sourceId={page.id} suggested={page.title} onClose={() => setSavingTpl(false)} />}
    {moving && <MovePageDialog list={list} pages={pages} page={page} onClose={() => setMoving(false)} />}
    {confirm && <DeletePageDialog page={page} onClose={() => setConfirm(false)} onDeleted={() => onPage(page.parentId)} />}
  </SpaceHead>;
}

function MovePageDialog({ list, pages, page, onClose }: { list: MuseList; pages: SpacePage[]; page: SpacePage; onClose: () => void }) {
  const options = [{ id: null as string | null, title: `Top level of ${list.title}`, depth: 0 }, ...pageTree(pages, list.id).map(({ page: p, depth }) => ({ id: p.id as string | null, title: p.title, depth }))]
    .filter((o) => o.id !== page.id && canMovePage(pages, page.id, o.id));
  const [pick, setPick] = useState<string | null>(page.parentId);
  return <MuseModal id="page-move" label="Move page" title={`Move “${page.title}”`} returnFocus={null} onClose={onClose}>
    <p className="small-label">Choose where it goes. Its subpages come with it.</p>
    <div className="muse-space-move-list" role="radiogroup" aria-label="Put it in">
      {options.map((o) => <label key={o.id ?? "top"} className="muse-space-move-option" style={{ paddingInlineStart: `${10 + o.depth * 16}px` }} data-selected={pick === o.id || undefined}>
        <input type="radio" name="page-move" checked={pick === o.id} onChange={() => setPick(o.id)} /><MuseIcon name={o.id ? "page" : "layers"} size={14} /><span>{o.title}</span></label>)}
    </div>
    <div className="muse-lists-modal-actions"><button type="button" className="muse-button" disabled={pick === page.parentId} onClick={() => { onClose(); void movePage(page.id, pick, 9999); }}>Move here</button><button type="button" className="muse-button button-ghost" onClick={onClose}>Cancel</button></div>
  </MuseModal>;
}

function DeletePageDialog({ page, onClose, onDeleted }: { page: SpacePage; onClose: () => void; onDeleted: () => void }) {
  const n = pageDeletion(page.id), parts = [n.pages > 1 ? plural(n.pages - 1, "subpage") : "", n.sections ? plural(n.sections, "section") : "", n.blocks ? plural(n.blocks, "block") : "", n.items ? plural(n.items, "item") : ""].filter(Boolean);
  return <MuseModal id="page-delete" label="Delete page?" returnFocus={null} onClose={onClose}>
    <h2>Delete “{page.title}”?</h2>
    <p>{parts.length ? `This permanently deletes the page and everything on it: ${parts.join(", ")}.` : "This page is empty, so nothing else goes with it."} The rest of the space stays as it is.</p>
    <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { onClose(); onDeleted(); void deletePage(page.id); }}>Delete page</button><button type="button" className="muse-button button-ghost" onClick={onClose}>Keep it</button></div>
  </MuseModal>;
}

/** A page's own colour and photo: they show on its tile (and the photo in its header). */
function PageLookDialog({ page, onClose }: { page: SpacePage; onClose: () => void }) {
  const pal = useSpacePalette(), cover = page.cover;
  const set = (next: SpacePage["cover"]) => { const old = cover?.image; void updatePage(page.id, { cover: next }).then(async () => { if (old && old.path !== next?.image.path) await releaseImages([old]); }); };
  const up = usePhotoUpload(page.id, ([img]) => set({ image: img, focus: 50 }));
  return <MuseModal id="page-look" label="Colour and photo" title={`Look of “${page.title}”`} returnFocus={null} onClose={onClose}>
    <div className="muse-look-editor" {...up.dropProps}>{up.picker}
      <MusePaintPicker {...pal} label="Colour" allowDefault defaultLabel="Automatic" value={page.paint ?? undefined} onChange={(p) => void updatePage(page.id, { paint: p ?? null })} />
      <div className="muse-look-photo-row"><p className="editor-label">Photo</p>
        {cover && <label className="muse-space-focus">Framing<input type="range" min={0} max={100} value={cover.focus} onChange={(e) => void updatePage(page.id, { cover: { ...cover, focus: Number(e.target.value) } })} /></label>}
        <span className="muse-space-edit-foot"><button type="button" className="muse-button button-ghost" onClick={up.choose}><MuseIcon name="photo" size={14} /> {up.busy ? "Adding…" : cover ? "Change photo" : "Add a photo"}</button>
          {cover && <button type="button" className="muse-button button-ghost" onClick={() => set(null)}><MuseIcon name="close" size={13} /> Remove photo</button>}</span>
        {up.error && <p className="field-error" role="alert">{up.error}</p>}</div>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button button-primary" onClick={onClose}>Done</button></div>
    </div>
  </MuseModal>;
}

/** Without a colour of its own, a page takes the next one round, so neighbours never look alike. */
const TILE_TONES: ListAccent[] = ["primary", "warm", "info", "secondary", "pop"];
export const pageTone = (p: SpacePage, i: number) => p.paint ? { fill: paintCss(p.paint), soft: p.paint.kind === "solid" ? paintCss(p.paint) : p.paint.gradient.colors[0] } : { fill: accentCss(TILE_TONES[i % TILE_TONES.length]), soft: accentCss(TILE_TONES[i % TILE_TONES.length]) };

/**
 * The pages below this one, in their own area under its header. Grid (two across on a phone), List, or Compact: the
 * space's choice. Each wears its own icon, colour or photo, never the space's header art. The heading is the owner's own
 * words, or comes from the page names.
 */
export function SubpageCards({ auto, pages, parentId, listId, heading, onHeading, view, onView, onPage }: { /** Only where the page list isn't already beside the page (phones). */ auto?: boolean; pages: SpacePage[]; parentId: string | null; listId: string; /** The space, on its overview. */ heading?: Pick<MuseList, "title" | "pagesTitle">; onHeading?: (t: string) => unknown; view?: PageView | null; onView?: (v: PageView) => void; onPage: (id: string) => void }) {
  const kids = pages.filter((p) => p.listId === listId && p.parentId === parentId).sort((a, b) => a.position - b.position), mode = view ?? "grid", [q, setQ] = useState("");
  if (!kids.length) return null;
  const many = kids.length > 12, words = q.trim().toLowerCase(), shown = many && words ? kids.filter((p) => `${p.title} ${p.description ?? ""}`.toLowerCase().includes(words)) : kids;
  const title = pagesHeading(heading ?? { title: "" }, kids);
  return <section className="muse-space-pages" data-auto={auto || undefined} aria-label={title}>
    <header>{onHeading ? <InlineText className="muse-space-pages-title" value={title} max={60} placeholder="Pages" label="Heading for these pages" onSave={onHeading} /> : <h3 className="muse-space-pages-title">{title}</h3>}
      {onView && <ViewSwitch label="Show pages as" value={mode} onChange={onView} />}
      {many && <label className="muse-search muse-edge"><MuseIcon name="search" size={13} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find in ${kids.length} pages`} aria-label="Find a page" /></label>}</header>
    <ul className="muse-page-tiles" data-view={mode}>{shown.map((p) => { const n = pages.filter((x) => x.parentId === p.id).length, t = pageTone(p, kids.indexOf(p)), line = p.description || (n ? plural(n, "subpage") : "");
      return <li key={p.id}><button type="button" className="muse-page-tile muse-ring" style={{ "--tone": t.fill, "--tone-soft": t.soft } as CSSProperties} onClick={() => onPage(p.id)}>
        <span className="muse-page-tile-art" data-photo={p.cover ? true : undefined} aria-hidden="true">{p.cover ? <span style={{ "--focus": `${p.cover.focus}%` } as CSSProperties}><SpaceImg image={p.cover.image} thumb alt="" /></span> : p.icon ? <EmojiGlyph value={p.icon} /> : <MuseIcon name="page" size={18} />}</span>
        <span className="muse-page-tile-text"><b>{p.title}</b>{line && mode !== "compact" && <small>{line}</small>}</span>
        {mode === "list" && <span className="muse-page-tile-go" aria-hidden="true"><MuseIcon name="chevron" size={13} /></span>}
      </button></li>; })}</ul>
    {many && !shown.length && <p className="small-label">No page matches.</p>}
  </section>;
}
