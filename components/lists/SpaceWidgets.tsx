"use client";
import Link from "next/link";
import { useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { GlassPopover } from "../GlassPopover";
import { MuseProgressRing } from "@/components/MuseProgressRing";
import { MusePaintPicker, paintSwatchStyle } from "../MusePaintPicker";
import { CardEditor, CardIcon, SpaceCard } from "./SpaceCards";
import { addMirror, patchBlock, updateBlock, useLists } from "./ListsStore";
import { useSpacePalette } from "./useSpacePalette";
import { blockAnchor } from "./SpaceHero";
import { spacesHref } from "./Lists";
import { paintCss } from "./cardLook";
import { cardIsEmpty, clock, dayLabel, money, presetOf, type BoardColumn, type CardData, type ListBlock, type WidgetData, type WidgetType } from "@/lib/lists/blocks";
import { TileHead } from "./TileHead";
import { CollectionSettings, CollectionView } from "./SpaceCollection";
import { WeeklyHighlights } from "./SpaceWeekly";
import { ConnectView } from "./SpaceConnect";
import { rowsOf } from "@/lib/lists/collections";
import { NO_STATUS, boardColumns, boardLanes, budget, cardName, cellOf, countdownTo, itinerary, mirrorsOf, recordsFor, reorder, sortRecs, tableColumns, valueFor, withStatus, type Rec } from "@/lib/lists/widgets";

export const widgetKinds: { type: WidgetType; label: string; detail: string; icon: string; tone: number }[] = [
  { type: "board", label: "Project board", detail: "Cards in columns by status", icon: "columns", tone: 6 },
  { type: "itinerary", label: "Itinerary", detail: "Cards by their dates", icon: "calendar", tone: 3 },
  { type: "table", label: "Data table", detail: "Cards as sortable rows", icon: "checklist", tone: 5 },
  { type: "budget", label: "Budget", detail: "Adds up card costs", icon: "wallet", tone: 1 },
  { type: "countdown", label: "Countdown", detail: "Days to the next date", icon: "sparkle", tone: 2 },
  { type: "collection", label: "Collection", detail: "Your own table, tiles or list with details", icon: "columns", tone: 4 },
  { type: "weekly", label: "Weekly highlights", detail: "One win, memory and gratitude", icon: "sparkle", tone: 7 },
  { type: "connect", label: "From Life Atlas", detail: "A Vision Board or a Life Atlas year", icon: "compass", tone: 6 },
];
export const kindOf = (t: WidgetType) => widgetKinds.find((k) => k.type === t) ?? { type: t, label: "Widget", detail: "", icon: "sparkle", tone: 6 };
/** Widgets that keep their own content instead of reading the page's cards. */
const ownContent = (t: WidgetType) => t === "collection" || t === "weekly" || t === "connect";

/** Where a block lives, in words and as a link: "Portugal › Flights & Hotels". */
function usePlace() {
  const { lists, pages } = useLists();
  return (b: Pick<ListBlock, "listId" | "pageId" | "id">) => {
    const list = lists.find((l) => l.id === b.listId), page = b.pageId ? pages.find((p) => p.id === b.pageId) : null;
    return { text: [list?.title ?? "A space", page?.title].filter(Boolean).join(" › "), href: `${spacesHref({ list: b.listId, page: b.pageId ?? null })}#${blockAnchor(b.id)}` };
  };
}

/* ── Mirrors ────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** A mirror: the original card, live. Editing here edits the original (and every other mirror). */
export function MirrorBlock({ block, editing, onEditing, spaceStyle }: { block: ListBlock; editing: boolean; onEditing: (v: boolean) => void; spaceStyle?: CSSProperties }) {
  const { blocks } = useLists(), place = usePlace();
  const src = blocks.find((b) => b.id === block.sourceId && b.kind === "card");
  if (!src) return <p className="muse-space-mirror-gone"><MuseIcon name="link" size={13} />The original card isn’t available any more.</p>;
  const at = place(src);
  return <div className="muse-space-mirror">
    <SpaceCard live blockId={src.id} data={src.data as CardData} editing={editing} spaceStyle={spaceStyle} onEditing={onEditing} onSave={(d) => updateBlock(src.id, { data: d })} />
    <Link className="muse-space-mirror-tag" href={at.href} title="Go to the original card"><MuseIcon name="link" size={11} />Mirror · original in {at.text}</Link>
  </div>;
}

/** Under an original card: where else it shows (its mirrors), each a link. */
export function MirrorNote({ cardId }: { cardId: string }) {
  const { blocks } = useLists(), place = usePlace(), [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null);
  const mirrors = mirrorsOf(blocks, cardId);
  if (!mirrors.length) return null;
  return <>
    <button ref={anchor} type="button" className="muse-space-mirror-tag" aria-expanded={open} onClick={() => setOpen(!open)}><MuseIcon name="link" size={11} />Also shows in {mirrors.length} {mirrors.length === 1 ? "place" : "places"}</button>
    <GlassPopover id={`mirrors-${cardId}`} label="Where this card also shows" open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={280}>
      <p className="small-label">Mirrors show this same card. Editing any of them edits this one.</p>
      <ul className="muse-space-mirror-list">{mirrors.map((m) => { const at = place(m); return <li key={m.id}><Link href={at.href} onClick={() => setOpen(false)}><MuseIcon name="page" size={13} />{at.text}</Link></li>; })}</ul>
    </GlassPopover>
  </>;
}

/** Choose a space, page and section, then show the card there as a mirror. */
export function MirrorDialog({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const { lists, pages, sections, blocks } = useLists(), card = blocks.find((b) => b.id === cardId);
  const spaces = lists.filter((l) => !l.archivedAt && !l.isTemplate);
  const [listId, setListId] = useState(card?.listId ?? spaces[0]?.id ?? ""), [pageId, setPageId] = useState<string | null>(null), [sectionId, setSectionId] = useState<string | null>(null), [done, setDone] = useState("");
  const myPages = pages.filter((p) => p.listId === listId), mySections = sections.filter((s) => s.listId === listId && (s.pageId ?? null) === pageId);
  const go = async () => { const id = await addMirror(cardId, listId, sectionId, pageId).catch(() => null); if (id) setDone(spaces.find((l) => l.id === listId)?.title ?? "there"); };
  return <MuseModal id="space-mirror-to" label="Mirror this card" title="Mirror this card" returnFocus={null} onClose={onClose}>
    <p className="muse-mirror-explain"><b>A mirror</b> shows this same card somewhere else. Edit it in either place and both change. <b>Duplicate</b> (in the card’s menu) makes a separate copy instead.</p>
    {done ? <><p role="status">Mirrored to {done}.</p><div className="muse-lists-modal-actions"><button type="button" className="muse-button button-primary" onClick={onClose}>Done</button></div></>
      : <form className="muse-mirror-form" onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <label className="muse-space-field"><span>Space</span><select value={listId} onChange={(e) => { setListId(e.target.value); setPageId(null); setSectionId(null); }}>{spaces.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
        {myPages.length > 0 && <label className="muse-space-field"><span>Page</span><select value={pageId ?? ""} onChange={(e) => { setPageId(e.target.value || null); setSectionId(null); }}><option value="">Main page</option>{myPages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
        {mySections.length > 0 && <label className="muse-space-field"><span>Section</span><select value={sectionId ?? ""} onChange={(e) => setSectionId(e.target.value || null)}><option value="">Top of the page</option>{mySections.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>}
        <div className="muse-lists-modal-actions"><button type="submit" className="muse-button button-primary">Mirror here</button><button type="button" className="muse-button button-ghost" onClick={onClose}>Cancel</button></div>
      </form>}
  </MuseModal>;
}

/** Pick any card from any space (for "Mirror a card" in the add picker). */
export function CardFinder({ onPick }: { onPick: (cardId: string) => void }) {
  const { blocks } = useLists(), place = usePlace(), [q, setQ] = useState("");
  const cards = blocks.filter((b) => b.kind === "card" && !cardIsEmpty(b.data as CardData));
  const shown = cards.filter((b) => { const t = `${cardName(b.data as CardData)} ${place(b).text}`.toLowerCase(); return t.includes(q.trim().toLowerCase()); }).slice(0, 60);
  return <div className="muse-card-finder">
    <label className="muse-search muse-edge"><MuseIcon name="search" size={15} /><input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a card in any space" aria-label="Find a card" /></label>
    <ul>{shown.map((b) => { const d = b.data as CardData, p = presetOf(d.preset); return <li key={b.id}><button type="button" onClick={() => onPick(b.id)}><CardIcon icon={d.icon ?? p.icon} tone={p.tone} /><span><strong>{cardName(d)}</strong><small>{place(b).text}</small></span></button></li>; })}
      {!shown.length && <li className="small-label">{cards.length ? "No cards match." : "Make a card first; then it can show here too."}</li>}</ul>
  </div>;
}

/* ── Widgets ────────────────────────────────────────────────────────────────────────────────────────────────────── */

/** A widget: reads the cards on this page (or the whole space) through their roles. Settings open with Edit. */
export function WidgetBlock({ block, editing, onEditing, today, spaceStyle }: { block: ListBlock; editing: boolean; onEditing: (v: boolean) => void; today: string; spaceStyle?: CSSProperties }) {
  const { blocks } = useLists(), w = block.data as WidgetData, k = kindOf(w.type);
  const recs = useMemo(() => ownContent(w.type) ? [] : recordsFor(blocks, block, w.scope), [blocks, block, w.scope, w.type]);
  const rows = w.type === "collection" ? rowsOf(blocks, block.listId, w.collection).length : 0;
  const save = (patch: Partial<WidgetData>) => void patchBlock(block.id, patch);
  const [open, setOpen] = useState<Rec | null>(null);
  return <section className="muse-space-widget" data-type={w.type} aria-label={w.title || k.label}>
    <TileHead icon={w.icon} head={w.head} glyph={k.icon} tone={k.tone} title={w.title ?? ""} placeholder={k.label} label={`${k.label} name`} max={120} onHead={save} onTitle={(t) => save({ title: t || undefined })}>
      <span className="muse-space-widget-scope">{w.type === "collection" ? `${rows} ${rows === 1 ? w.noun || "row" : `${w.noun || "row"}s`}`.replace(/hs$/, "hes").replace(/([^aeiou])ys$/, "$1ies") : ownContent(w.type) ? w.type === "weekly" ? "Kept in Reflections" : "Lives in Life Atlas" : <>{w.scope === "space" ? "Whole space" : "This page"} · {recs.length} {recs.length === 1 ? "card" : "cards"}</>}</span>
    </TileHead>
    {editing && (w.type === "collection" ? <CollectionSettings block={block} onSave={save} onDone={() => onEditing(false)} /> : <WidgetSettings w={w} recs={recs} onSave={save} onDone={() => onEditing(false)} />)}
    {w.type === "collection" ? <CollectionView block={block} blocks={blocks} edit spaceStyle={spaceStyle} />
      : w.type === "weekly" ? <WeeklyHighlights year={w.year ?? Number(today.slice(0, 4))} today={today} />
        : w.type === "connect" ? <ConnectView w={w} today={today} onSave={save} />
          : <WidgetView block={block} recs={recs} today={today} onSave={save} onOpen={setOpen} />}
    {!recs.length && !ownContent(w.type) && w.type !== "countdown" && <p className="muse-space-widget-empty">No cards {w.scope === "space" ? "in this space" : "on this page"} yet. Add cards (or mirrors of cards) and they appear here.</p>}
    {open && <CardEditor blockId={open.id} data={open.data} spaceStyle={spaceStyle} onSave={(d) => updateBlock(open.id, { data: d })} onDone={() => setOpen(null)} />}
  </section>;
}

/** What a widget shows, for its owner and (without `onSave`) for a visitor on a shared page. */
export function WidgetView({ block, recs, today, onSave, onOpen }: { block: ListBlock; recs: Rec[]; today: string; onSave?: (p: Partial<WidgetData>) => void; onOpen: (r: Rec) => void }) {
  const w = block.data as WidgetData;
  return <>
    {w.type === "itinerary" && <ItineraryView recs={recs} onOpen={onOpen} />}
    {w.type === "budget" && <BudgetView recs={recs} goal={w.budget} />}
    {w.type === "countdown" && <CountdownView recs={recs} today={today} target={w.target} />}
    {w.type === "table" && <TableWidget recs={recs} fields={w.fields} onOpen={onOpen} />}
    {w.type === "board" && (onSave ? <Board block={block} w={w} recs={recs} onSave={onSave} onOpen={onOpen} /> : <BoardRead w={w} recs={recs} onOpen={onOpen} />)}
  </>;
}
/** The Project Board as a visitor sees it: the same lanes and cards, nothing to move. */
function BoardRead({ w, recs, onOpen }: { w: WidgetData; recs: Rec[]; onOpen: (r: Rec) => void }) {
  const columns = boardColumns(recs, w.columns), { lanes, loose } = boardLanes(recs, columns, w.order);
  const all = [...columns.map((c) => ({ id: c.id, label: c.label, paint: c.paint, cards: lanes.get(c.id) ?? [] })), ...(loose.length ? [{ id: NO_STATUS, label: "No status", paint: undefined, cards: loose }] : [])];
  return <div className="muse-board" data-read>{all.map((c) => <section key={c.id} className="muse-board-lane" style={c.paint ? { "--lane": paintCss(c.paint) } as CSSProperties : undefined} aria-label={`${c.label}, ${c.cards.length} cards`}>
    <header className="muse-board-lane-head"><i aria-hidden="true" style={c.paint ? { background: paintCss(c.paint) } : undefined} /><strong>{c.label}</strong><small>{c.cards.length}</small></header>
    <ol className="muse-board-cards">{c.cards.map((r) => <li key={r.id}><div className="muse-board-card"><BoardCardFace c={r.data} onOpen={() => onOpen(r)} /></div></li>)}</ol>
  </section>)}</div>;
}
function BoardCardFace({ c, onOpen }: { c: CardData; onOpen: () => void }) {
  const p = presetOf(c.preset), date = valueFor(c, "date"), cost = valueFor(c, "cost"), who = valueFor(c, "person");
  return <button type="button" className="muse-board-card-open" onClick={onOpen} aria-label={`${cardName(c)}. Open card`}>
    <CardIcon icon={c.icon ?? p.icon} tone={p.tone} />
    <span><strong>{cardName(c)}</strong>{(date || cost || who) && <small>{[date && dayLabel(date), cost && money(cost), who].filter(Boolean).join(" · ")}</small>}</span>
  </button>;
}

function WidgetSettings({ w, recs, onSave, onDone }: { w: WidgetData; recs: Rec[]; onSave: (p: Partial<WidgetData>) => void; onDone: () => void }) {
  const labels = [...new Set(recs.flatMap((r) => r.data.fields.map((f) => f.label)))].slice(0, 30), chosen = tableColumns(recs, w.fields);
  return <div className="muse-space-widget-settings">
    <label className="muse-space-field"><span>Title</span><input defaultValue={w.title ?? ""} maxLength={120} placeholder={kindOf(w.type).label} onBlur={(e) => onSave({ title: e.target.value.trim() || undefined })} /></label>
    {w.type === "weekly" && <label className="muse-space-field"><span>Year</span><input type="number" min={1901} max={2199} defaultValue={w.year ?? new Date().getFullYear()} onBlur={(e) => { const y = Number(e.target.value); if (Number.isInteger(y) && y > 1900 && y < 2200) onSave({ year: y }); }} /></label>}
    {!ownContent(w.type) && <div className="muse-space-field"><span>Reads cards from</span><div className="muse-segmented" role="group" aria-label="Reads cards from">
      <button type="button" aria-pressed={w.scope !== "space"} onClick={() => onSave({ scope: undefined })}>This page</button>
      <button type="button" aria-pressed={w.scope === "space"} onClick={() => onSave({ scope: "space" })}>Whole space</button></div></div>}
    {w.type === "budget" && <label className="muse-space-field"><span>Budget</span><input inputMode="decimal" defaultValue={w.budget ?? ""} placeholder="3200" onBlur={(e) => onSave({ budget: e.target.value.trim() || undefined })} /></label>}
    {w.type === "countdown" && <label className="muse-space-field"><span>Count down to</span><input type="date" defaultValue={w.target ?? ""} onChange={(e) => onSave({ target: e.target.value || undefined })} /><small className="small-label">Leave empty for the next dated card.</small></label>}
    {w.type === "table" && labels.length > 0 && <fieldset className="muse-space-widget-cols"><legend>Columns</legend>{labels.map((l) => <label key={l} className="muse-check-row"><input type="checkbox" checked={chosen.includes(l)}
      onChange={(e) => onSave({ fields: e.target.checked ? [...chosen, l].slice(0, 8) : chosen.filter((x) => x !== l) })} />{l}</label>)}</fieldset>}
    {w.type === "board" && <p className="small-label">Rename, recolour, add or reorder columns from each column’s ⋯. Renaming a column updates the cards in it.</p>}
    <button type="button" className="muse-button muse-space-done" onClick={onDone}>Done</button>
  </div>;
}

function ItineraryView({ recs, onOpen }: { recs: Rec[]; onOpen: (r: Rec) => void }) {
  const { days, undated } = itinerary(recs);
  if (!days.length) return recs.length ? <p className="muse-space-widget-empty">None of these cards has a date yet. Give a card a date and it lands on its day.</p> : null;
  return <><div className="muse-space-itin-days">{days.map((d) => <section key={d.day} className="muse-space-itin-day">
    <header><strong>{dayLabel(d.day, { weekday: "short", day: "numeric" })}</strong><small>{dayLabel(d.day, { month: "short", year: "numeric" })}</small></header>
    {d.stops.map((s, i) => { const c = s.rec.data, p = presetOf(c.preset), where = valueFor(c, "location");
      return <button key={`${s.rec.id}-${i}`} type="button" className="muse-space-itin" onClick={() => onOpen(s.rec)}><CardIcon icon={c.icon ?? p.icon} tone={p.tone} />
        <span><strong>{cardName(c)}</strong><small>{[s.kind === "end" ? (p.shape === "stay" ? "Check-out" : "Ends") : s.kind === "start" && p.shape === "stay" ? "Check-in" : "", s.time ? clock(s.time) : "", where].filter(Boolean).join(" · ")}</small></span></button>; })}
  </section>)}</div>
    {undated > 0 && <small className="small-label">{undated} {undated === 1 ? "card has" : "cards have"} no date yet.</small>}</>;
}

function BudgetView({ recs, goal }: { recs: Rec[]; goal?: string }) {
  const b = budget(recs, goal);
  if (!b.lines.length) return recs.length ? <p className="muse-space-widget-empty">No costs yet. Fill in a card’s Cost (or any field marked as cost) and it adds up here.</p> : null;
  const pct = b.goal ? Math.round((b.total / b.goal) * 100) : null;
  return <div className="muse-space-budget">
    <div className="muse-space-budget-top">
      {b.goal ? <MuseProgressRing value={Math.min(b.total, b.goal)} goal={b.goal} size={72}><span>{pct}%</span></MuseProgressRing> : null}
      <div><strong>{money(String(b.total))}{b.goal ? <> of {money(String(b.goal))}</> : null}</strong>
        <small>{b.goal ? (b.left >= 0 ? `${money(String(b.left))} left` : `${money(String(-b.left))} over`) : `${b.lines.length} ${b.lines.length === 1 ? "cost" : "costs"} so far`}</small></div>
    </div>
    <ul className="muse-space-budget-groups">{b.groups.map((g) => <li key={g.label}><span>{g.label}</span><i aria-hidden="true"><b style={{ width: `${Math.max(4, (g.amount / b.total) * 100)}%` }} /></i><em>{money(String(g.amount))}</em></li>)}</ul>
  </div>;
}

function CountdownView({ recs, today, target }: { recs: Rec[]; today: string; target?: string }) {
  const c = countdownTo(recs, today, target);
  if (!c) return <p className="muse-space-widget-empty">Nothing dated ahead. Give a card a date, or choose a date in Edit.</p>;
  return <div className="muse-widget-countdown">
    <span className="muse-widget-countdown-n">{c.days}</span>
    <div><strong>{c.days === 0 ? "Today" : c.days === 1 ? "day to go" : "days to go"}</strong><small>{[c.label, dayLabel(c.day, { weekday: "short", month: "short", day: "numeric", year: "numeric" })].filter(Boolean).join(" · ")}</small></div>
  </div>;
}

function TableWidget({ recs, fields, onOpen }: { recs: Rec[]; fields?: string[]; onOpen: (r: Rec) => void }) {
  const cols = tableColumns(recs, fields), [sort, setSort] = useState<{ key: string | null; dir: 1 | -1 }>({ key: null, dir: 1 }), [q, setQ] = useState("");
  const rows = sortRecs(recs.filter((r) => !q.trim() || `${cardName(r.data)} ${r.data.fields.map((f) => f.value).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())), sort.key, sort.dir);
  if (!recs.length) return null;
  const head = (key: string, label: string) => <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
    <button type="button" onClick={() => setSort({ key, dir: sort.key === key && sort.dir === 1 ? -1 : 1 })}>{label}{sort.key === key && <span aria-hidden="true">{sort.dir === 1 ? " ↑" : " ↓"}</span>}</button></th>;
  return <div className="muse-space-datatable">
    {recs.length > 5 && <label className="muse-search muse-edge"><MuseIcon name="search" size={14} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" aria-label="Filter rows" /></label>}
    <div className="muse-card-table-scroll"><table className="muse-card-table" data-read>
      <thead><tr>{head("__name", "Name")}{cols.map((c) => <HeadCell key={c}>{head(c, c)}</HeadCell>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id} onClick={() => onOpen(r)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onOpen(r); }}>
        <td>{cardName(r.data)}</td>{cols.map((c) => { const f = cellOf(r.data, c), v = f?.value ?? "";
          return <td key={c}>{!v ? "" : f!.type === "money" ? money(v) : f!.type === "date" ? dayLabel(v) : f!.type === "time" ? clock(v) : f!.type === "rating" ? "★".repeat(Math.round(Number(v) || 0)) : f!.type === "checkbox" ? (v === "true" ? "✓" : "") : v}</td>; })}</tr>)}</tbody>
    </table></div>
  </div>;
}

/* ── Project Board ──────────────────────────────────────────────────────────────────────────────────────────────── */

function Board({ block, w, recs, onSave, onOpen }: { block: ListBlock; w: WidgetData; recs: Rec[]; onSave: (p: Partial<WidgetData>) => void; onOpen: (r: Rec) => void }) {
  const columns = boardColumns(recs, w.columns), { lanes, loose } = boardLanes(recs, columns, w.order);
  const [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<{ lane: string; index: number } | null>(null);
  const move = (id: string, laneId: string, index: number) => {
    const col = columns.find((c) => c.id === laneId), rec = recs.find((r) => r.id === id); if (!col || !rec) return;
    if (valueFor(rec.data, "status").toLowerCase() !== col.label.toLowerCase()) void updateBlock(rec.id, { data: withStatus(rec.data, col.label, columns) });
    // A drop position counts the card itself when it moves down its own column; the order lists every card, lane by lane.
    const from = (lanes.get(laneId) ?? []).findIndex((r) => r.id === id), at = from >= 0 && from < index ? index - 1 : index;
    onSave({ order: reorder(w.order ?? [], lanes, id, laneId, at), ...(w.columns ? {} : { columns }) });
  };
  const setColumns = (next: BoardColumn[], rename?: { from: string; to: string }) => {
    onSave({ columns: next });
    if (rename) for (const r of recs) if (valueFor(r.data, "status").toLowerCase() === rename.from.toLowerCase()) void updateBlock(r.id, { data: withStatus(r.data, rename.to, next) });
  };
  const dropAt = (e: DragEvent, lane: string, index: number) => { e.preventDefault(); const id = e.dataTransfer.getData("text/muse-board-card") || drag; setOver(null); setDrag(null); if (id) move(id, lane, index); };
  const laneProps = (lane: string, count: number) => ({
    onDragOver: (e: DragEvent) => { if (drag) { e.preventDefault(); if (over?.lane !== lane) setOver({ lane, index: count }); } },
    onDrop: (e: DragEvent) => dropAt(e, lane, over?.lane === lane ? over.index : count),
  });
  return <div className="muse-board" data-dragging={drag ? "" : undefined}>
    {columns.map((c, ci) => { const cards = lanes.get(c.id) ?? [];
      return <section key={c.id} className="muse-board-lane" data-over={over?.lane === c.id || undefined} style={c.paint ? { "--lane": paintCss(c.paint) } as CSSProperties : undefined} aria-label={`${c.label}, ${cards.length} cards`} {...laneProps(c.id, cards.length)}>
        <LaneHead column={c} index={ci} columns={columns} count={cards.length} onColumns={setColumns} blockId={block.id} />
        <ol className="muse-board-cards">{cards.map((r, i) => <li key={r.id}
          onDragOver={(e) => { if (drag) { e.preventDefault(); e.stopPropagation(); const half = e.currentTarget.getBoundingClientRect(); const idx = e.clientY < half.top + half.height / 2 ? i : i + 1; if (over?.lane !== c.id || over.index !== idx) setOver({ lane: c.id, index: idx }); } }}
          onDrop={(e) => { e.stopPropagation(); dropAt(e, c.id, over?.lane === c.id ? over.index : i); }}
          data-drop={over?.lane === c.id && over.index === i ? "before" : over?.lane === c.id && over.index === i + 1 && i === cards.length - 1 ? "after" : undefined}>
          <BoardCard rec={r} columns={columns} lane={c.id} index={i} laneSize={cards.length} dragging={drag === r.id} onOpen={() => onOpen(r)}
            onDragStart={(e) => { e.dataTransfer.setData("text/muse-board-card", r.id); e.dataTransfer.effectAllowed = "move"; setDrag(r.id); }} onDragEnd={() => { setDrag(null); setOver(null); }}
            onMove={(lane, index) => move(r.id, lane, index)} /></li>)}</ol>
      </section>; })}
    {loose.length > 0 && <section className="muse-board-lane" data-loose aria-label={`No status, ${loose.length} cards`}>
      <header className="muse-board-lane-head"><i aria-hidden="true" /><strong>No status</strong><small>{loose.length}</small></header>
      <ol className="muse-board-cards">{loose.map((r, i) => <li key={r.id}><BoardCard rec={r} columns={columns} lane={NO_STATUS} index={i} laneSize={loose.length} dragging={drag === r.id} onOpen={() => onOpen(r)}
        onDragStart={(e) => { e.dataTransfer.setData("text/muse-board-card", r.id); setDrag(r.id); }} onDragEnd={() => { setDrag(null); setOver(null); }} onMove={(lane, index) => move(r.id, lane, index)} /></li>)}</ol>
    </section>}
    <button type="button" className="muse-board-addcol" onClick={() => { const label = nextLabel(columns); setColumns([...columns, { id: `c${Date.now().toString(36)}`, label }]); }}><MuseIcon name="plus" size={14} />Column</button>
  </div>;
}
const HeadCell = ({ children }: { children: ReactNode }) => <>{children}</>;
const nextLabel = (cols: BoardColumn[]) => { let n = cols.length + 1, l = "New column"; while (cols.some((c) => c.label === l)) l = `New column ${n++}`; return l; };

function LaneHead({ column, index, columns, count, onColumns, blockId }: { column: BoardColumn; index: number; columns: BoardColumn[]; count: number; onColumns: (c: BoardColumn[], rename?: { from: string; to: string }) => void; blockId: string }) {
  const [menu, setMenu] = useState(false), [naming, setNaming] = useState(false), [painting, setPainting] = useState(false), anchor = useRef<HTMLButtonElement>(null), pal = useSpacePalette();
  const set = (patch: Partial<BoardColumn>) => onColumns(columns.map((c) => c.id === column.id ? { ...c, ...patch } : c));
  const shift = (by: number) => { const n = [...columns], j = index + by; if (j < 0 || j >= n.length) return; [n[index], n[j]] = [n[j], n[index]]; onColumns(n); };
  return <header className="muse-board-lane-head">
    <i aria-hidden="true" style={column.paint ? { background: paintCss(column.paint) } : undefined} />
    {naming ? <input className="muse-board-lane-name" autoFocus defaultValue={column.label} maxLength={40} aria-label="Column name"
      onBlur={(e) => { const to = e.target.value.trim(); setNaming(false); if (to && to !== column.label && !columns.some((c) => c.label.toLowerCase() === to.toLowerCase())) onColumns(columns.map((c) => c.id === column.id ? { ...c, label: to } : c), { from: column.label, to }); }}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setNaming(false); }} />
      : <strong onDoubleClick={() => setNaming(true)}>{column.label}</strong>}
    <small>{count}</small>
    <button ref={anchor} type="button" className="muse-lists-mini" aria-label={`Options for the ${column.label} column`} aria-expanded={menu} onClick={() => setMenu(!menu)}><MuseIcon name="more" size={13} /></button>
    <GlassPopover id={`lane-${blockId}-${column.id}`} label={`${column.label} column`} open={menu} anchorRef={anchor} onClose={() => { setMenu(false); setPainting(false); }} width={painting ? 300 : 220} bare>
      {painting ? <div className="muse-board-paint"><MusePaintPicker {...pal} label={`Colour for ${column.label}`} allowDefault defaultLabel="Theme" value={column.paint} onChange={(p) => set({ paint: p ?? undefined })} /></div>
        : <div className="popover-choice-list muse-space-menu">
          <button type="button" className="popover-choice" onClick={() => { setMenu(false); setNaming(true); }}><span><MuseIcon name="edit" size={15} />Rename</span></button>
          <button type="button" className="popover-choice" onClick={() => setPainting(true)}><span><MuseIcon name="themes" size={15} />Colour…</span></button>
          {index > 0 && <button type="button" className="popover-choice" onClick={() => { setMenu(false); shift(-1); }}><span><span className="muse-list-icon-left"><MuseIcon name="arrow" size={15} /></span>Move left</span></button>}
          {index < columns.length - 1 && <button type="button" className="popover-choice" onClick={() => { setMenu(false); shift(1); }}><span><MuseIcon name="arrow" size={15} />Move right</span></button>}
          {columns.length > 1 && <button type="button" className="popover-choice" data-destructive title="Its cards keep their status and show under No status" onClick={() => { setMenu(false); onColumns(columns.filter((c) => c.id !== column.id)); }}><span><MuseIcon name="trash" size={15} />Remove column</span></button>}
        </div>}
    </GlassPopover>
  </header>;
}

function BoardCard({ rec, columns, lane, index, laneSize, dragging, onOpen, onDragStart, onDragEnd, onMove }: { rec: Rec; columns: BoardColumn[]; lane: string; index: number; laneSize: number; dragging: boolean; onOpen: () => void;
  onDragStart: (e: DragEvent) => void; onDragEnd: () => void; onMove: (lane: string, index: number) => void }) {
  const c = rec.data;
  const [menu, setMenu] = useState(false), anchor = useRef<HTMLButtonElement>(null);
  return <div className="muse-board-card" draggable onDragStart={onDragStart} onDragEnd={onDragEnd} data-dragging={dragging || undefined}>
    <BoardCardFace c={c} onOpen={onOpen} />
    <button ref={anchor} type="button" className="muse-lists-mini muse-board-card-move" aria-label={`Move ${cardName(c)}`} aria-expanded={menu} onClick={() => setMenu(!menu)}><MuseIcon name="more" size={13} /></button>
    <GlassPopover id={`board-move-${rec.id}`} label={`Move ${cardName(c)}`} open={menu} anchorRef={anchor} onClose={() => setMenu(false)} width={220} align="end" bare>
      <div className="popover-choice-list muse-space-menu">
        <p className="small-label muse-board-move-label">Move to column</p>
        {columns.map((col) => <button key={col.id} type="button" className="popover-choice" disabled={col.id === lane} onClick={() => { setMenu(false); onMove(col.id, 9999); }}><span><i className="muse-board-dot" style={col.paint ? paintSwatchStyle(col.paint) : undefined} aria-hidden="true" />{col.label}</span></button>)}
        {lane !== NO_STATUS && index > 0 && <button type="button" className="popover-choice" onClick={() => { setMenu(false); onMove(lane, index - 1); }}><span><span className="muse-list-icon-up"><MuseIcon name="arrow" size={15} /></span>Move up</span></button>}
        {lane !== NO_STATUS && index < laneSize - 1 && <button type="button" className="popover-choice" onClick={() => { setMenu(false); onMove(lane, index + 2); }}><span><span className="muse-list-icon-down"><MuseIcon name="arrow" size={15} /></span>Move down</span></button>}
      </div>
    </GlassPopover>
  </div>;
}
