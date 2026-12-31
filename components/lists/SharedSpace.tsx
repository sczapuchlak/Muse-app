"use client";
/**
 * A space (or one page of it) as a visitor with the link sees it: the same tiles, cards, widgets and page tree as the
 * owner's page, with nothing to edit. It only ever receives the filtered copy from lib/lists/share.ts and never opens
 * a connection of its own.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { areaView } from "@/lib/lists/areas";
import { dayLabel, placeBlocks, type CardData, type ChecklistData, type HeadingData, type ImagesData, type LinkData, type ListBlock, type NoteData, type WidgetData } from "@/lib/lists/blocks";
import { pageOf, pageTrail, type ListItem, type ListSection } from "@/lib/lists/model";
import type { SharedItem, SharedSpace as Shared } from "@/lib/lists/share";
import { onlyPlaced } from "@/lib/lists/collections";
import { sectionOpen, sectionWide } from "@/lib/lists/starterBuild";
import { CollectionView } from "./SpaceCollection";
import { originalOf, recordsFor, type Rec } from "@/lib/lists/widgets";
import { accentCss } from "@/lib/appearance-values";
import { EmojiGlyph, EmojiRightAway } from "../EmojiPicker";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { spaceVars } from "./cardLook";
import { SpaceCard } from "./SpaceCards";
import { JourneyRibbon, SpaceNav, blockAnchor, sectionAnchor } from "./SpaceHero";
import { LookArt, NO_SCENE, sceneFor } from "./SpaceLook";
import { ImagesBlock, LinkBlock, SpaceImg } from "./SpaceMedia";
import { SpaceProse } from "./SpaceProse";
import { PageTree, SubpageCards } from "./SpacePages";
import { WidgetView, kindOf } from "./SpaceWidgets";
import { TileHead } from "./TileHead";
import { useMasonry } from "./useMasonry";
import "./Lists.css";
import "../design/MuseCanvas.css";
import "./Spaces.css";
import { SpaceHead } from "./SpaceHead";
import "./SpaceCollection.css";
import "./SpaceShell.css";

const nothing = () => undefined;

export function SharedSpace({ shared, theme, today }: { shared: Shared; theme: string | null; today: string }) {
  const { list, root } = shared, [pageId, setPageId] = useState<string | null>(root), [open, setOpen] = useState<Rec | null>(null), wall = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (theme) document.documentElement.dataset.theme = theme; }, [theme]);
  // The page someone is on lives after the # (it's never sent anywhere), so Back and a refresh keep their place.
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); setPageId(shared.pages.some((p) => p.id === h) ? h : root); };
    read(); window.addEventListener("hashchange", read); return () => window.removeEventListener("hashchange", read);
  }, [shared.pages, root]);
  const go = (id: string | null) => { if ((id ?? root) === pageId) return; window.location.assign(`#${id ?? ""}`); setPageId(id ?? root); window.scrollTo({ top: 0 }); };
  useMasonry(wall, true);

  const page = pageId ? shared.pages.find((p) => p.id === pageId) ?? null : null;
  const here = <T extends { pageId?: string | null }>(xs: T[]) => xs.filter((x) => pageOf(x) === pageId);
  const blocks = onlyPlaced(here(shared.blocks), shared.blocks), sections = here(shared.sections).sort((a, b) => a.position - b.position), items = here(shared.items);
  const trail = page ? pageTrail(shared.pages, page.id) : [], hasTree = shared.pages.length > (root ? 1 : 0);
  const cover = page ? page.cover : list.cover, scene = !page && list.scene !== NO_SCENE;
  const title = page?.title ?? list.title, description = page ? page.description : list.description, icon = page ? page.icon : list.icon;
  const props = { shared, blocks, today, onOpen: setOpen, onPage: go };
  return <EmojiRightAway value={true}><main className="muse-page muse-spaces-page muse-shared-page" id="muse-main-content">
    <section className="muse-list muse-space" style={spaceVars(list)} data-paint={list.paint ? "" : undefined} aria-label={title}>
      {(trail.length > 0 || (page && !root)) && <nav className="muse-space-crumbs" aria-label="Breadcrumb"><ol>
        {!root && <li><button type="button" className="text-button" onClick={() => go(null)}>{list.title}</button></li>}
        {trail.map((p) => <li key={p.id}><button type="button" className="text-button" onClick={() => go(p.id)}>{p.title}</button></li>)}
        <li><span aria-current="page">{title}</span></li></ol></nav>}
      <div className="muse-space-layout muse-canvas" data-tree={hasTree || undefined}>
        <SpaceHead className={page ? "muse-page-hero" : ""} art={cover ? <span className="muse-look-photo" style={{ "--focus": `${cover.focus}%` } as CSSProperties}><SpaceImg image={cover.image} alt="" /></span> : scene ? <LookArt scene={sceneFor(list, blocks)} seed={list.title} wide /> : null}
          icon={icon && <div className="muse-list-icon muse-shared-icon" aria-hidden="true"><span className="muse-emoji-trigger"><EmojiGlyph value={icon} /></span></div>}
          title={<h1 className="muse-list-title">{title}</h1>} description={description && <p className="muse-list-desc">{description}</p>}
          chips={!page && list.startDate && <span data-tone="date"><MuseIcon name="calendar" size={12} />{dayLabel(list.startDate)}{list.endDate && list.endDate !== list.startDate ? ` – ${dayLabel(list.endDate)}` : ""}</span>} />
        {hasTree && <PageTree list={list} pages={shared.pages} pageId={pageId} onPage={go} readOnly homeless={!!root} />}
        <div className="muse-space-main">
          {list.pageTiles !== false && <SubpageCards auto={list.pageTiles == null && hasTree} pages={shared.pages} parentId={pageId} listId={list.id} heading={page ? undefined : list} view={list.pageView} onPage={go} />}
          {!page && <JourneyRibbon list={list} blocks={blocks} />}
          {sections.length > 0 && (list.sectionTiles ?? sections.length >= 3) && <SpaceNav sections={sections} blocks={blocks} items={items as unknown as ListItem[]} />}
          <div ref={wall} className="muse-list-sections">
            <Tiles {...props} items={items.filter((i) => !i.sectionId || !sections.some((s) => s.id === i.sectionId))} />
            {sections.map((s) => <SharedSection key={s.id} {...props} section={s} items={items.filter((i) => i.sectionId === s.id)} />)}
          </div>
          {!blocks.length && !items.length && !sections.length && !shared.pages.some((p) => p.parentId === pageId) && <p className="muse-shared-empty">Nothing on this page yet.</p>}
        </div>
      </div>
    </section>
    {open && <MuseModal id="shared-card" label={open.data.title || "Card"} returnFocus={null} onClose={() => setOpen(null)}><div className="muse-space muse-shared-card" style={spaceVars(list)}><SpaceCard blockId={open.id} data={{ ...open.data, display: undefined }} editing={false} onSave={nothing} onEditing={nothing} /></div></MuseModal>}
  </main></EmojiRightAway>;
}

type Props = { onPage: (id: string | null) => void; shared: Shared; blocks: ListBlock[]; today: string; onOpen: (r: Rec) => void; items: SharedItem[] };
/** The same layout rules as the owner's page (lib/lists/areas.ts), over the shared copy. */
function useArea({ shared, blocks, items }: Props, sectionId: string | null) {
  const view = areaView(shared.list.id, sectionId, blocks, items.map((it, position) => ({ ...it, listId: shared.list.id, position })) as unknown as ListItem[], false);
  let place = 0; const numbers = new Map(view.blocks.filter((x) => x.kind === "card" && (x.data as CardData).preset === "place").map((x) => [x.id, ++place]));
  return { blocks: view.blocks, itemsOf: view.itemsOf as unknown as Map<string, SharedItem[]>, numbers };
}
function Tiles(props: Props) {
  const area = useArea(props, null);
  return <>{area.blocks.filter((b) => b.kind !== "checklist" || (area.itemsOf.get(b.id) ?? []).length).map((b) => <div key={b.id} className="muse-space-tile" data-kind={b.kind} data-wide={b.kind === "heading" || b.width === "full" || undefined}>
    <SharedBlock {...props} block={b} span={2} items={area.itemsOf.get(b.id) ?? []} number={area.numbers.get(b.id)} /></div>)}</>;
}
function SharedSection({ section, ...props }: Props & { section: ListSection }) {
  const area = useArea(props, section.id), [shut, setShut] = useState(!sectionOpen(section, props.today)), done = props.items.filter((i) => i.done).length;
  return <section id={sectionAnchor(section.id)} className="muse-list-section" data-wide={sectionWide(section, props.shared.list) || undefined} style={section.accent ? { "--section-accent": accentCss(section.accent) } as CSSProperties : undefined}>
    <i className="muse-list-section-edge" aria-hidden="true" />
    <header className="muse-list-section-head">
      {section.icon && <span className="muse-list-section-icon muse-shared-still" aria-hidden="true"><EmojiGlyph value={section.icon} /></span>}
      <div className="muse-list-section-names"><h2 className="muse-list-section-title">{section.title}</h2>{section.description && <span className="muse-list-section-desc">{section.description}</span>}</div>
      {props.items.length > 0 ? <small className="muse-list-count" data-done={done === props.items.length || undefined}>{done}/{props.items.length}</small> : <span className="muse-list-section-spacer" />}
      {(section.collapsed || section.opensMonth) && <button type="button" className="muse-lists-mini" aria-expanded={!shut} aria-label={`${shut ? "Open" : "Close"} ${section.title}`} onClick={() => setShut(!shut)}><MuseIcon name={shut ? "eye" : "eye-off"} size={14} /></button>}
    </header>
    {!shut && <div className="muse-space-area"><div className="muse-space-grid">{placeBlocks(area.blocks).map((b) => <SharedBlock key={b.id} {...props} block={b} span={b.span} items={area.itemsOf.get(b.id) ?? []} number={area.numbers.get(b.id)} />)}</div></div>}
  </section>;
}

function SharedBlock({ shared, block: b, span, items, number, today, onOpen, onPage }: Props & { block: ListBlock; span: 1 | 2; number?: number }) {
  let body = null;
  if (b.kind === "card") body = <SpaceCard blockId={b.id} data={b.data as CardData} number={number} editing={false} onSave={nothing} onEditing={nothing} />;
  else if (b.kind === "mirror") { const o = originalOf(shared.blocks, b); body = o ? <SpaceCard blockId={b.id} data={o.data as CardData} editing={false} onSave={nothing} onEditing={nothing} /> : <p className="muse-shared-private"><MuseIcon name="eye-off" size={14} />This card isn’t shared.</p>; }
  else if (b.kind === "note") { const d = b.data as NoteData; body = <>{d.title && <TileHead icon={d.icon} head={d.head} glyph="quill" tone={6} title={d.title} label="Note" />}{d.doc && <SpaceProse doc={d.doc} />}</>; }
  else if (b.kind === "images") body = <ImagesBlock blockId={b.id} data={b.data as ImagesData} editing={false} readOnly onSave={nothing} onEditing={nothing} />;
  else if (b.kind === "link") body = <LinkBlock blockId={b.id} data={b.data as LinkData} editing={false} onSave={nothing} onEditing={nothing} />;
  else if (b.kind === "heading") { const d = b.data as HeadingData; body = d.style === "divider" ? <div className="muse-space-divider" role="separator">{d.text && <span>{d.text}</span>}</div> : d.style === "title" ? <h3 className="muse-space-heading">{d.text}</h3> : <p className="muse-space-text">{d.text}</p>; }
  else if (b.kind === "widget") { const w = b.data as WidgetData, k = kindOf(w.type), recs = recordsFor(shared.blocks, b, w.scope);
    body = <section className="muse-space-widget" data-type={w.type} aria-label={w.title || k.label}><TileHead icon={w.icon} head={w.head} glyph={k.icon} tone={k.tone} title={w.title || k.label} label={k.label} />{w.type === "collection" ? <CollectionView block={b} blocks={shared.blocks} onPage={w.page && shared.pages.some((p) => p.id === w.page) ? onPage : undefined} /> : <WidgetView block={b} recs={recs} today={today} onOpen={onOpen} />}</section>; }
  else if (b.kind === "checklist") { const d = b.data as ChecklistData; body = <>{d.title && <TileHead icon={d.icon} head={d.head} glyph="checklist" tone={2} title={d.title} label="Checklist" />}
    <ul className="muse-card-checks" data-read>{items.map((it) => <li key={it.id} data-done={it.done || undefined}><span className="muse-card-check-box" aria-hidden="true">{it.done && <MuseIcon name="check" size={11} />}</span><span>{it.title}</span><span className="sr-only">{it.done ? " (done)" : ""}</span></li>)}</ul></>; }
  if (!body) return null;
  return <div id={blockAnchor(b.id)} className="muse-space-cell" data-span={span}><article className="muse-space-block" data-kind={b.kind} data-span={span}>{body}</article></div>;
}
