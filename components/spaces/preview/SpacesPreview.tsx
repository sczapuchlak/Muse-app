"use client";
/**
 * Spaces 2.0 · Phase 0 (V0) design preview. Static and read-only: sample data only, nothing loads or saves.
 * Built from the real Spaces components (SpaceCard, SpaceNote, SpaceScene, CardIcon) and real CSS, so what is
 * approved here is what phases 1–5 build. New pieces (page tree, breadcrumbs, builder, picker, widgets, share)
 * use Muse's existing tokens and patterns and become real components in their phases.
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { JSONContent } from "@tiptap/react";
import type { CardData, CardDisplay } from "@/lib/lists/blocks";
import { CardIcon, SpaceCard } from "@/components/lists/SpaceCards";
import { SpaceNote } from "@/components/lists/SpaceNote";
import { SpaceScene } from "@/components/lists/SpaceScene";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseProgressRing } from "@/components/MuseProgressRing";
import "@/components/lists/Lists.css";
import "@/components/lists/Spaces.css";
import "./SpacesPreview.css";
import * as S from "./sample";

const noop = () => undefined;
const stops = [["library", "1 · Library"], ["portugal", "2 · Pages & subpages"], ["builder", "3 · Card builder"], ["mixed", "4 · Mixed content"], ["picker", "5 · Card picker"], ["coven", "6 · The Coven"], ["share", "7 · Shared link"]] as const;
const accent = (c: string) => ({ "--list-accent": c } as CSSProperties);

function Card({ data, display }: { data: CardData; display?: CardDisplay }) {
  return <SpaceCard blockId="preview" data={display ? { ...data, display } : data} editing={false} onSave={noop} onEditing={noop} />;
}
function Block({ span = 2, kind = "card", children }: { span?: 1 | 2; kind?: string; children: ReactNode }) {
  return <div className="muse-space-cell" data-span={span}><article className="muse-space-block" data-kind={kind} data-span={span}>{children}</article></div>;
}
function Note({ doc, label }: { doc: JSONContent; label: string }) {
  return <SpaceNote data={{ doc }} editing={false} label={label} onEditing={noop} onSave={noop} />;
}
function Stop({ id, title, note, children }: { id: string; title: string; note: ReactNode; children: ReactNode }) {
  return <section id={`v0-${id}`} className="muse-v0-stop" aria-labelledby={`v0-${id}-title`}>
    <header className="muse-v0-stop-head"><h2 id={`v0-${id}-title`} className="type-heading">{title}</h2><p className="small-label">{note}</p></header>
    {children}
  </section>;
}

/** `only` renders a single section (used for screenshots). */
export function SpacesPreview({ only }: { only?: string } = {}) {
  const show = (id: string) => !only || only === id;
  return <main className="muse-page muse-v0">
    <header className="muse-v0-intro">
      <p className="muse-kicker">Spaces 2.0 · design preview (V0)</p>
      <h1 className="muse-v0-title">Seven things to look at</h1>
      <p>Sample data only. Nothing here reads or saves your Spaces. Approve the look, or tell me what to change, before phase 1 starts.</p>
      <nav className="muse-chip-row muse-v0-nav" aria-label="Preview sections">{stops.map(([id, label]) => <a key={id} href={`#v0-${id}`}>{label}</a>)}</nav>
    </header>
    {show("library") && <Library />}
    {show("portugal") && <Portugal />}
    {show("builder") && <Builder />}
    {show("mixed") && <Mixed />}
    {show("picker") && <Picker />}
    {show("coven") && <Coven />}
    {show("share") && <Share />}
  </main>;
}

/* 1 · Library, folders and the new navigation */
function Library() {
  const folders = [{ name: "Travel", n: 3, tone: 2 }, { name: "Home", n: 2, tone: 4 }, { name: "Gatherings", n: 1, tone: 6 }];
  const spaces = [{ title: "Portugal", kind: "trip", desc: "May 14 – 22 · Lisbon, Sintra, Porto", lines: ["May 14 · Lisbon, here we come", "May 15 · Casa do Largo", "May 17 · Pena Palace tickets"], c: "var(--chart-2)", pages: 6 },
    { title: "✨ Apartment Glow Up ✨", kind: "home", desc: "Living room first", lines: ["Rattan floor lamp", "Living room window", "Paint samples"], c: "var(--chart-4)", pages: 4 },
    { title: "The Coven", kind: "space", desc: "Our gatherings", lines: ["November — Friday the 13th"], c: "var(--chart-6)", pages: 1 }];
  return <Stop id="library" title="1 · The Spaces library" note="Spaces becomes its own sidebar item under Life, next to Sticky Notes. Folders sit above your Spaces; covers keep today’s drawn scenes.">
    <div className="muse-v0-library">
      <aside className="muse-v0-sidebar" aria-label="Sidebar preview">
        <p className="muse-kicker">Life</p>
        {[["envision", "Envision"], ["money", "Money"], ["columns", "Spaces", true], ["notes", "Sticky Notes", true], ["bookshelf", "Books"]].map(([icon, label, isNew]) =>
          <span key={label as string} className="muse-v0-side-item" data-active={label === "Spaces" || undefined}><MuseIcon name={icon as "money"} size={17} />{label as string}{isNew && <small>{label === "Spaces" ? "new" : "renamed"}</small>}</span>)}
      </aside>
      <section className="muse-lists" aria-label="Spaces library preview">
        <div className="muse-lists-toolbar"><label className="muse-search muse-edge muse-lists-search"><MuseIcon name="search" size={15} /><input type="search" placeholder="Search spaces and pages…" aria-label="Search (preview)" /></label>
          <button type="button" className="muse-button button-primary muse-lists-new" aria-label="New space"><MuseIcon name="plus" size={16} /></button></div>
        <div className="muse-v0-folders">{folders.map((f) => <button key={f.name} type="button" className="muse-v0-folder" style={{ "--tone": `var(--chart-${f.tone})` } as CSSProperties}><span className="muse-v0-folder-stack" aria-hidden="true"><i /><i /><i /></span><strong>{f.name}</strong><small>{f.n} space{f.n === 1 ? "" : "s"}</small></button>)}
          <button type="button" className="muse-v0-folder" data-new><MuseIcon name="plus" size={16} /><strong>New folder</strong></button></div>
        <ul className="muse-lists-grid">{spaces.map((s) => <li key={s.title} className="muse-lists-card" style={accent(s.c)}>
          <i className="muse-space-card-edge" aria-hidden="true" />
          <button type="button" className="muse-lists-card-open"><span className="muse-lists-cover" aria-hidden="true"><span className="muse-space-band"><SpaceScene seed={s.title} kind={s.kind} /></span></span>
            <span className="muse-lists-card-text"><span className="muse-lists-kind">{s.kind === "trip" ? "Trip" : "Space"} · {s.pages} page{s.pages === 1 ? "" : "s"}</span><strong>{s.title}</strong><span className="muse-lists-desc">{s.desc}</span></span>
            <span className="muse-lists-next" data-lines>{s.lines.map((l) => <span key={l}><i />{l}</span>)}</span></button>
          <div className="muse-lists-card-foot"><small>Updated today</small><span><span className="muse-lists-mini"><MuseIcon name="pin" size={13} /></span></span></div>
        </li>)}</ul>
      </section>
    </div>
  </Stop>;
}

/* 2 · Portugal: page tree, breadcrumbs, subpages, Overview with mirrors and the itinerary widget */
const tree = [{ t: "Overview", i: "🧭", d: 0 }, { t: "Itinerary", i: "🗓️", d: 0, open: true }, { t: "Lisbon", i: "🏛️", d: 1 }, { t: "Sintra", i: "🏰", d: 1 }, { t: "Porto", i: "🍷", d: 1 }, { t: "Flights & Hotels", i: "✈️", d: 0 }, { t: "Packing", i: "🧳", d: 0 }, { t: "Memories", i: "📸", d: 0 }];
function Portugal() {
  const [page, setPage] = useState("Overview");
  const crumbs = ["Travel", "Portugal", ...(page === "Lisbon" || page === "Sintra" || page === "Porto" ? ["Itinerary"] : []), page];
  return <Stop id="portugal" title="2 · A Space with pages and subpages" note="Tap pages in the tree. Subpages (Lisbon, Sintra, Porto) sit under Itinerary; breadcrumbs lead back up. The flight and stay live once, on Flights & Hotels, and appear here as mirrors.">
    <div className="muse-v0-space">
      <nav className="muse-v0-tree" aria-label="Pages in Portugal">
        <p className="muse-kicker">Portugal</p>
        <ul>{tree.map((n) => <li key={n.t} data-depth={n.d}><button type="button" aria-current={page === n.t ? "page" : undefined} onClick={() => setPage(n.t)}>{n.d === 0 && n.open ? <span className="muse-v0-caret" data-open>›</span> : n.d === 0 ? <span className="muse-v0-caret" /> : null}<span aria-hidden="true">{n.i}</span>{n.t}</button></li>)}</ul>
        <button type="button" className="text-button muse-v0-addpage"><MuseIcon name="plus" size={13} /> Add page</button>
      </nav>
      <section className="muse-list muse-space" style={accent("var(--chart-2)")} aria-label={`${page} (preview)`}>
        <ol className="muse-v0-crumbs" aria-label="Breadcrumb">{crumbs.map((c, i) => <li key={c + i}>{i < crumbs.length - 1 ? <button type="button" className="text-button" onClick={() => c === "Itinerary" && setPage("Itinerary")}>{c}</button> : <span aria-current="page">{c}</span>}</li>)}</ol>
        <div className="muse-list-hero muse-v0-hero"><span className="muse-v0-hero-art" aria-hidden="true"><SpaceScene seed={`portugal-${page}`} kind="trip" /></span>
          <header className="muse-list-head"><div className="muse-list-icon"><span className="muse-v0-emoji">{tree.find((n) => n.t === page)?.i}</span></div>
            <div className="muse-list-titles"><h3 className="muse-list-title">{page}</h3><p className="muse-list-desc">{page === "Overview" ? "Portugal at a glance" : page === "Itinerary" ? "Three cities, nine days" : page === "Lisbon" ? "May 14 – 17" : "A page of Portugal"}</p>
              <p className="muse-space-chips"><span data-tone="date"><MuseIcon name="calendar" size={12} />May 14 – 22<b>in 136 days</b></span><span>6 pages</span><span>11 cards</span></p></div></header></div>
        {page === "Itinerary" ? <ItineraryPage onOpen={setPage} /> : page === "Lisbon" ? <LisbonPage /> : <OverviewPage />}
      </section>
    </div>
  </Stop>;
}
function Mirror({ from, children }: { from: string; children: ReactNode }) {
  return <div className="muse-v0-mirror">{children}<small className="muse-v0-mirror-tag"><MuseIcon name="link" size={11} /> Mirror · lives on {from}</small></div>;
}
function OverviewPage() {
  return <div className="muse-space-grid">
    <Block span={1} kind="widget"><div className="muse-v0-widget muse-v0-countdown"><MuseProgressRing value={9} goal={14} size={72}><span>136</span></MuseProgressRing><div><p className="muse-kicker">Countdown</p><strong>136 days to Lisbon</strong><small>Packing 9 of 14 done</small></div></div></Block>
    <Block span={1} kind="widget"><div className="muse-v0-widget"><p className="muse-kicker">Budget</p><div className="muse-v0-budget"><MuseProgressRing value={1572} goal={3200} size={72}><span>49%</span></MuseProgressRing><div><strong>$1,572 of $3,200</strong><small>Flights $842 · Stays $690 · Tickets $40</small></div></div></div></Block>
    <Block span={1}><Mirror from="Flights & Hotels"><Card data={S.flight} /></Mirror></Block>
    <Block span={1}><Mirror from="Flights & Hotels"><Card data={S.stay} display="card" /></Mirror></Block>
    <Block kind="widget"><Itinerary /></Block>
  </div>;
}
/** An itinerary entry: the same card, read through its date/time/place roles (one record, another presentation). */
function ItinItem({ c }: { c: CardData }) {
  const v = (id: string) => c.fields.find((x) => x.id === id)?.value ?? "";
  const time = v("time") || v("departs"), where = v("address") || (v("from") && `${v("from")} → ${v("to")}`) || v("about");
  const fmt = (t: string) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  return <button type="button" className="muse-v0-itin"><CardIcon icon={c.icon ?? (c.preset === "transit" ? "compass" : c.preset === "place" ? "map-pin" : "calendar")} tone={c.preset === "transit" ? 5 : c.preset === "place" ? 1 : 3} /><span><strong>{c.title}</strong><small>{[fmt(time), where].filter(Boolean).join(" · ")}</small></span></button>;
}
function Itinerary() {
  const days = [["Sat 15", "Lisbon", [S.tram, S.fado]], ["Mon 17", "Sintra", [S.pena]], ["Tue 18", "Porto", [S.train, S.port]]] as const;
  return <div className="muse-v0-widget"><div className="muse-v0-widget-head"><p className="muse-kicker">Itinerary</p><span className="muse-chip-row"><button type="button" aria-pressed>Days</button><button type="button">Calendar</button><button type="button">Timeline</button></span></div>
    <div className="muse-v0-days">{days.map(([d, city, cards]) => <section key={d} className="muse-v0-day"><header><strong>{d}</strong><small>{city}</small></header>{cards.map((c) => <ItinItem key={c.title} c={c} />)}</section>)}</div>
    <small className="small-label">Built from the dates on cards anywhere in this Space. Nothing is copied: open an entry and it’s the same card.</small></div>;
}
function ItineraryPage({ onOpen }: { onOpen: (p: string) => void }) {
  return <div className="muse-space-grid">
    <Block kind="subpages"><div className="muse-v0-subpages">{[["Lisbon", "🏛️", "May 14 – 17"], ["Sintra", "🏰", "May 17"], ["Porto", "🍷", "May 18 – 22"]].map(([t, i, d]) => <button key={t} type="button" className="muse-v0-subpage" onClick={() => onOpen(t)}><span className="muse-v0-subpage-art" aria-hidden="true"><SpaceScene seed={t} kind="trip" /></span><span><b>{i} {t}</b><small>{d}</small></span></button>)}</div></Block>
    <Block kind="widget"><Itinerary /></Block>
  </div>;
}
function LisbonPage() {
  return <div className="muse-space-grid">
    <Block span={1} kind="note"><Note label="Lisbon" doc={{ type: "doc", content: [{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Lisbon, slowly" }] }, { type: "paragraph", content: [{ type: "text", text: "Mornings in Alfama, afternoons by the river, one long dinner every night." }] }] }} /></Block>
    <Block span={1}><Card data={S.stay} display="collapsible" /></Block>
    <Block span={1}><Card data={S.tram} /></Block><Block span={1}><Card data={S.fado} /></Block>
  </div>;
}

/* 3 · The universal card builder */
function Builder() {
  const fields = [["When", "Date", "date"], ["Time", "Time", "time"], ["Where", "Location", "location"], ["Host", "Person", ""], ["Status", "Status", "status"], ["Cost", "Money", "cost"], ["Notes", "Long text", ""]];
  return <Stop id="builder" title="3 · The card builder" note="One builder for every card. Fields and look on the left, a live preview of the same card everywhere it shows on the right.">
    <div className="muse-v0-builder">
      <div className="muse-v0-builder-side"><section className="muse-v0-pane" aria-label="Fields"><p className="muse-kicker">Fields</p>
        <ul className="muse-v0-fields">{fields.map(([label, type, role]) => <li key={label}><MuseIcon name="grip" size={13} /><strong>{label}</strong><span className="muse-v0-type">{type}</span>{role && <span className="muse-v0-role">{role}</span>}{label === "Cost" && <span className="muse-v0-lock" title="Sensitive: hidden from shared links"><MuseIcon name="eye-off" size={12} /></span>}</li>)}</ul>
        <button type="button" className="muse-button muse-edge"><MuseIcon name="plus" size={14} /> Add field</button>
        <p className="small-label">Roles feed widgets: <b>date</b> → Itinerary, Calendar · <b>cost</b> → Budget · <b>status</b> → Progress.</p></section>
      <section className="muse-v0-pane" aria-label="Look"><p className="muse-kicker">Look</p>
        <div className="muse-v0-look-row"><CardIcon icon="utensils" tone={7} size="md" /><CardIcon icon="sparkle" tone={6} size="md" /><CardIcon icon="heart" tone={2} size="md" /><CardIcon icon="map-pin" tone={1} size="md" /><span className="muse-v0-more">+ 30</span></div>
        <div className="muse-v0-swatches">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <i key={n} style={{ background: `linear-gradient(135deg, var(--chart-${n}), var(--chart-${n % 8 + 1}))` }} />)}</div>
        <div className="muse-chip-row">{["Minimal", "Callout", "Outline", "Gradient", "Editorial"].map((x) => <button key={x} type="button" aria-pressed={x === "Minimal"}>{x}</button>)}</div>
        <p className="muse-kicker">Compact shows</p><div className="muse-chip-row">{["Where", "Time", "Status"].map((x) => <button key={x} type="button" aria-pressed>{x}</button>)}<button type="button">+</button></div></section>
      </div>
      <section className="muse-v0-pane muse-list muse-space" style={accent("var(--chart-7)")} aria-label="Live preview">
        <p className="muse-kicker">Live preview · one card, everywhere it shows</p>
        {([["row", "Compact · in lists and widgets"], ["collapsible", "Expanded · on the page"], ["card", "Detail · everything"]] as [CardDisplay, string][]).map(([d, l]) => <div key={d} className="muse-v0-view"><p className="muse-v0-part-label">{l}</p><div className="muse-space-grid"><Block><Card data={S.builderCard} display={d} /></Block></div></div>)}
        <div className="muse-v0-view"><p className="muse-v0-part-label">In a widget · the Itinerary picks it up from its date</p><div className="muse-v0-day"><header><strong>Sun 16</strong><small>Lisbon</small></header><ItinItem c={S.builderCard} /></div></div>
        <button type="button" className="muse-button button-primary">Save as my card</button></section>
    </div>
  </Stop>;
}

/* 4 · A card holding mixed content */
function Mixed() {
  const [done, setDone] = useState([true, false, false]);
  return <Stop id="mixed" title="4 · A card with mixed content" note="A card is header + fields + body. The body holds parts in any order: rich text, a table, a gallery, a checklist, attachments. Tables inside a card are separate from the data-table widget.">
    <div className="muse-list muse-space" style={accent("var(--chart-4)")}>
      <article className="muse-v0-rich">
        <header className="muse-v0-rich-head"><CardIcon icon="home" tone={4} size="md" /><div><p className="muse-kicker">Room</p><h3 className="type-heading">Living room</h3></div><span className="muse-v0-chip" data-tone="ok">In progress</span></header>
        <dl className="muse-v0-rich-fields"><div><dt>Budget</dt><dd>$2,400</dd></div><div><dt>Size</dt><dd>14 × 16 ft</dd></div><div><dt>Done by</dt><dd>March 1</dd></div></dl>
        <div className="muse-v0-parts">
          <section data-w="half"><p className="muse-v0-part-label">Rich text</p><Note label="Plan" doc={S.richDoc} /></section>
          <section data-w="half"><p className="muse-v0-part-label">Gallery</p><div className="muse-v0-gallery">{["home", "trip", "gifts", "space"].map((k) => <span key={k}><SpaceScene seed={`room-${k}`} kind={k} /></span>)}</div></section>
          <section data-w="full"><p className="muse-v0-part-label">Table <small>· edit cells, add rows and columns</small></p><Note label="Shopping table" doc={S.tableDoc} /></section>
          <section data-w="half"><p className="muse-v0-part-label">Checklist</p><ul className="muse-v0-checks">{["Measure the window", "Order rug samples", "Book the painter"].map((x, i) => <li key={x}><label className="muse-check-row"><input type="checkbox" checked={done[i]} onChange={() => setDone((d) => d.map((v, j) => j === i ? !v : v))} />{x}</label></li>)}</ul></section>
          <section data-w="half"><p className="muse-v0-part-label">Attachments</p><ul className="muse-v0-files">{[["Sofa invoice.pdf", "212 KB"], ["Floor plan.png", "1.4 MB"]].map(([n, s]) => <li key={n}><MuseIcon name="bookmark" size={14} /><span>{n}</span><small>{s}</small></li>)}</ul></section>
        </div>
      </article>
      <p className="small-label">Compact view of the same card: <b>Living room · In progress · $2,400 · Table · 3 rows · 4 photos</b></p>
    </div>
  </Stop>;
}

/* 5 · The starter-card picker */
function Picker() {
  const [cat, setCat] = useState<string>("Travel"), [q, setQ] = useState(""), [fav, setFav] = useState<string[]>(["Flight", "Memory"]);
  const shown = useMemo(() => S.catalogue.filter((p) => q.trim() ? `${p.name} ${p.detail}`.toLowerCase().includes(q.trim().toLowerCase()) : cat === "Favourites" ? fav.includes(p.name) : p.cat === cat), [cat, q, fav]);
  const b1 = S.catalogue.filter((p) => p.b1).length;
  return <Stop id="picker" title="5 · The starter-card picker" note={<>All {S.catalogue.length} starter cards are shown. <b>{b1}</b> arrive in batch 1 (marked ●); the rest follow during Staging testing. Every one is a setup of the same card builder.</>}>
    <div className="muse-v0-picker">
      <nav className="muse-v0-cats" aria-label="Card categories">
        {["Favourites", "My cards", "Recent", ...S.categories].map((c) => <button key={c} type="button" aria-pressed={!q && cat === c} onClick={() => { setQ(""); setCat(c); }}>{c}<small>{c === "Favourites" ? fav.length : c === "My cards" ? 2 : c === "Recent" ? 5 : S.catalogue.filter((p) => p.cat === c).length}</small></button>)}
      </nav>
      <section aria-label="Cards">
        <label className="muse-search muse-edge"><MuseIcon name="search" size={15} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cards — flight, budget, ritual…" aria-label="Search starter cards" /></label>
        <ul className="muse-v0-presets">{shown.map((p) => <li key={p.name}><button type="button" className="muse-v0-preset"><CardIcon icon={p.icon} tone={p.tone} size="md" /><span><strong>{p.name}{p.b1 && <i className="muse-v0-b1" title="Batch 1">●</i>}</strong><small>{p.detail}</small></span></button>
          <button type="button" className="muse-v0-star" aria-pressed={fav.includes(p.name)} aria-label={`Favourite ${p.name}`} onClick={() => setFav((f) => f.includes(p.name) ? f.filter((x) => x !== p.name) : [...f, p.name])}>{fav.includes(p.name) ? "★" : "☆"}</button></li>)}
          {!shown.length && <li className="small-label">{cat === "My cards" ? "Cards you save appear here." : cat === "Recent" ? "Cards you insert appear here." : "No cards match."}</li>}</ul>
        <div className="muse-v0-picker-foot"><button type="button" className="muse-button button-primary">Insert</button><button type="button" className="muse-button muse-edge">Customise first</button><small className="small-label">Arrows to move · Enter to insert · on iPhone this is a bottom sheet with category chips</small></div>
      </section>
    </div>
  </Stop>;
}

/* 6 · The Coven */
function Coven() {
  return <Stop id="coven" title="6 · The Coven" note="Left: the original Experience’s structure, which stays exactly as it is. Right: the same content rebuilt with only the general tools (placeholder words here; the real side-by-side is checkpoint 3d).">
    <div className="muse-v0-coven">
      <aside className="muse-v0-original" aria-label="Original Experience">
        <p className="muse-kicker">Original Experience · kept intact</p><strong>Manifesting on Friday the 13th</strong><small>November 13, 2026 · Coven Meetings · Aurora cover</small>
        <ul>{[["Intentions", "3 lines"], ["Notes", "rich text"], ["Guiding word", "1"], ["Symbols & sigils", "1, with image"], ["Materials", "8"], ["Photo", "1"]].map(([a, b]) => <li key={a}><span>{a}</span><small>{b}</small></li>)}</ul>
        <p className="small-label">Copied, never moved. It still opens at its old address.</p>
      </aside>
      <section className="muse-list muse-space muse-v0-aurora" aria-label="The Coven page (preview)">
        <ol className="muse-v0-crumbs" aria-label="Breadcrumb"><li><button type="button" className="text-button">The Coven</button></li><li><span aria-current="page">November — Friday the 13th</span></li></ol>
        <div className="muse-list-hero"><header className="muse-list-head"><div className="muse-list-icon"><span className="muse-v0-emoji">🌙</span></div><div className="muse-list-titles"><h3 className="muse-list-title">November — Friday the 13th</h3><p className="muse-space-chips"><span data-tone="date"><MuseIcon name="calendar" size={12} />Nov 13, 2026</span><span>Gathering</span></p></div></header></div>
        <div className="muse-space-grid">
          <Block span={1} kind="note"><p className="muse-v0-part-label">Intentions</p><Note label="Intentions" doc={S.intentionsDoc} /></Block>
          <Block span={1}><Card data={S.guidingWord} /></Block>
          <Block span={1} kind="note"><Note label="Notes" doc={S.covenNote} /></Block>
          <Block span={1}><Card data={S.symbol} /></Block>
          <Block span={1} kind="images"><div className="muse-v0-photo"><span className="muse-v0-photo-frame"><SpaceScene seed="coven-photo" kind="space" /></span><small>Photo block (yours stays a photo, not the cover)</small></div></Block>
          <Block span={1}><p className="muse-v0-part-label">Materials · 8 cards</p><div className="muse-v0-materials">{S.materials.map((m) => <Card key={m.title} data={m} />)}</div></Block>
        </div>
      </section>
    </div>
  </Stop>;
}

/* 7 · Sharing */
function Share() {
  const [costs, setCosts] = useState(false), [subs, setSubs] = useState(true);
  return <Stop id="share" title="7 · A shared link" note="What you choose when sharing, then what a visitor without an account sees: your look, read-only, costs and sensitive fields hidden unless you turn them on.">
    <div className="muse-v0-share">
      <section className="muse-v0-pane" aria-label="Share settings"><p className="muse-kicker">Share “Portugal”</p>
        <label className="muse-check-row"><input type="checkbox" checked readOnly />Anyone with the link can view</label>
        <label className="muse-check-row"><input type="checkbox" checked={subs} onChange={() => setSubs(!subs)} />Include subpages</label>
        <label className="muse-check-row"><input type="checkbox" checked={costs} onChange={() => setCosts(!costs)} />Show costs and budgets</label>
        <p className="muse-kicker">Theme for this link</p><div className="muse-chip-row">{["Nightbloom (yours)", "Moonlit Linen", "Disco Damage"].map((x, i) => <button key={x} type="button" aria-pressed={i === 0}>{x}</button>)}</div>
        <p className="muse-kicker">Private links on these pages</p><ul className="muse-v0-review"><li><span>Journal entry · “Why Portugal”</span><span className="muse-chip-row"><button type="button" aria-pressed>Hide</button><button type="button">Show words</button></span></li></ul>
        <div className="muse-v0-linkrow"><code>hellomuse.life/s/••••••••••</code><button type="button" className="muse-button muse-edge"><MuseIcon name="link" size={13} /> Copy</button><button type="button" className="text-button">Turn off</button></div></section>
      <section className="muse-v0-browser" aria-label="Visitor view">
        <div className="muse-v0-browser-bar"><i /><i /><i /><span>hellomuse.life/s/••••••••••</span></div>
        <div className="muse-v0-browser-body muse-list muse-space" style={accent("var(--chart-2)")}>
          <p className="muse-v0-shared-ribbon"><MuseIcon name="eye" size={13} /> Shared from Muse · view only</p>
          <div className="muse-list-hero"><header className="muse-list-head"><div className="muse-list-icon"><span className="muse-v0-emoji">🧭</span></div><div className="muse-list-titles"><h3 className="muse-list-title">Portugal</h3><p className="muse-list-desc">May 14 – 22</p></div></header></div>
          <div className="muse-space-grid">
            <Block span={1}><Card data={costs ? S.flight : { ...S.flight, fields: S.flight.fields.filter((x) => x.id !== "cost" && x.id !== "confirmation" && x.id !== "seat") }} display="collapsible" /></Block>
            <Block span={1}><Card data={costs ? S.stay : { ...S.stay, fields: S.stay.fields.filter((x) => x.id !== "cost" && x.id !== "confirmation") }} display="collapsible" /></Block>
            {subs && <Block kind="subpages"><div className="muse-v0-subpages">{["Lisbon", "Sintra", "Porto"].map((t) => <span key={t} className="muse-v0-subpage"><span className="muse-v0-subpage-art" aria-hidden="true"><SpaceScene seed={t} kind="trip" /></span><span><b>{t}</b></span></span>)}</div></Block>}
          </div>
          <small className="small-label">{costs ? "Costs are shown because you turned them on." : "Costs, confirmation numbers and seats are hidden."} No edit buttons, no sign-in.</small>
        </div>
      </section>
    </div>
  </Stop>;
}
