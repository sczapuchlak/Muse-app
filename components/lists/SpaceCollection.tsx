"use client";
/**
 * A collection on a Space page (Dec 30): rows people add, edit in place and reorder, shown as a table, a table with
 * the chosen row's details underneath, or small cards. Rows are ordinary cards (lib/lists/collections.ts), so every
 * widget over the same rows shows the same thing, everywhere. Without `edit` it only reads (shared links).
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type DragEvent, type FormEvent } from "react";
import { AutoText } from "./AutoText";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { GlassPopover } from "../GlassPopover";
import { MusePaintPicker, paintSwatchStyle } from "../MusePaintPicker";
import { useAspirations } from "../envision/aspirations/useAspirations";
import { BLOCK_LIMITS, clock, collectionViews, dayLabel, money, safeHref, siteName, type CardData, type CardField, type CardFieldType, type ListBlock, type WidgetData } from "@/lib/lists/blocks";
import { allColumns, collectionsIn, columnsOf, datesLabel, defaultRow, durationIsWorkedOut, durationLabel, fieldNamed, newRow, rowsOf, sortRows, withCell, withDates, withOptions, type Column } from "@/lib/lists/collections";
import { cardName, fieldFor } from "@/lib/lists/widgets";
import { addRow, deleteBlock, moveRow, updateBlock, updateRows, useLists } from "./ListsStore";
import { CardPartsEditor, partEmpty } from "./CardParts";
import { CardEditor, SpaceCard } from "./SpaceCards";
import { paintCss } from "./cardLook";
import { blockAnchor } from "./SpaceHero";
import { spacesHref } from "./Lists";
import { useSpacePalette } from "./useSpacePalette";

const put = (id: string, data: CardData) => void updateBlock(id, { data });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const an = (noun: string) => `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;

export function CollectionView({ block, blocks, edit, spaceStyle, onPage }: { block: ListBlock; /** Everything the viewer may see. */ blocks: ListBlock[]; edit?: boolean; spaceStyle?: CSSProperties; /** Shared links: open a page without leaving. */ onPage?: (id: string) => void }) {
  const w = block.data as WidgetData, rows = rowsOf(blocks, block.listId, w.collection), noun = w.noun || "row", cols = columnsOf(rows, w);
  const [picked, setPicked] = useState<string | null>(null), [open, setOpen] = useState<{ id: string; write: boolean } | null>(null), [q, setQ] = useState(""), [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null), [status, setStatus] = useState("");
  const choice = cols.find((c) => c.type === "choice"), many = rows.length > 6 && w.view !== "tiles";
  const words = q.trim().toLowerCase();
  const found = rows.filter((r) => { const c = r.data as CardData; return (!many || !words || `${c.title} ${c.fields.map((f) => f.value).join(" ")}`.toLowerCase().includes(words)) && (!many || !status || !choice || fieldNamed(c, choice.key)?.value === status); });
  const shown = sort ? sortRows(found, cols.find((c) => c.key === sort.key) ?? null, sort.dir) : found, arranged = !sort && shown.length === rows.length;
  const current = w.view === "detail" ? shown.find((r) => r.id === picked) ?? shown[0] : undefined, opened = rows.find((r) => r.id === open?.id);
  const add = async (title: string) => { const id = await addRow(block.id, title).catch(() => null); if (id) { setPicked(id); setSort(null); setStatus(""); setQ(""); } return id; };
  return <div className="muse-coll" data-view={w.view ?? "table"}>
    {edit && w.form && <EntryForm key={rows.length} w={w} rows={rows} cols={cols} onSave={(c) => void addRow(block.id, c.title, (fresh) => ({ ...fresh, ...c, collection: fresh.collection, parts: fresh.parts }))} noun={noun} />}
    {many && <div className="muse-coll-tools">
      <label className="muse-search muse-edge"><MuseIcon name="search" size={14} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find ${an(noun)}`} aria-label={`Find ${an(noun)}`} /></label>
      {choice && <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={`Show by ${choice.label.toLowerCase()}`}><option value="">Any {choice.label.toLowerCase()}</option>{(choice.options ?? []).map((o) => <option key={o}>{o}</option>)}</select>}
    </div>}
    {w.view === "tiles" ? <ol className="muse-coll-tiles">{shown.map((r, i) => <Tile key={r.id} row={r} n={w.numbered ? i + 1 : undefined} noun={noun} edit={edit} onOpen={() => setOpen({ id: r.id, write: !!edit && isBlank(r.data as CardData) })} />)}</ol>
      : rows.length > 0 && <CollectionTable rows={shown} cols={cols} w={w} noun={noun} edit={edit} arranged={arranged} order={rows} sort={sort} onSort={(key) => setSort(sort?.key !== key ? { key, dir: 1 } : sort.dir === 1 ? { key, dir: -1 } : null)}
        current={current?.id} onPick={w.view === "detail" ? setPicked : undefined} onOpen={(id) => setOpen({ id, write: false })} />}
    {many && !shown.length && <p className="muse-space-widget-empty">Nothing matches.</p>}
    {!rows.length && edit && <p className="muse-space-widget-empty">Nothing here yet. Add your first {noun} below.</p>}
    {current && <RowDetails key={current.id} row={current} noun={noun} edit={edit} spaceStyle={spaceStyle} onEdit={() => setOpen({ id: current.id, write: true })} />}
    {(edit || w.page) && <div className="muse-coll-foot">
      {edit && <QuickRow noun={noun} onAdd={add} />}
      {w.page && <PageLink block={block} label={w.pageLabel || "See everything"} onPage={onPage} />}
    </div>}
    {opened && <RowModal row={opened} n={w.numbered ? rows.indexOf(opened) + 1 : undefined} noun={noun} edit={edit} write={open!.write} spaceStyle={spaceStyle} onClose={() => setOpen(null)} />}
  </div>;
}
const isBlank = (c: CardData) => !c.title.trim() && c.fields.every((f) => !f.value.trim()) && !c.image && (c.parts ?? []).every(partEmpty);

function PageLink({ block, label, onPage }: { block: ListBlock; label: string; onPage?: (id: string) => void }) {
  const page = (block.data as WidgetData).page!, { pages } = useLists(), inner = <>{label}<MuseIcon name="arrow" size={14} /></>;
  if (onPage) return <button type="button" className="muse-button muse-coll-more" onClick={() => onPage(page)}>{inner}</button>;
  return pages.some((p) => p.id === page) ? <Link className="muse-button muse-coll-more" href={spacesHref({ list: block.listId, page })}>{inner}</Link> : null;
}
/** Type a name, press Enter: the quickest way to catch an idea. */
function QuickRow({ noun, onAdd }: { noun: string; onAdd: (title: string) => Promise<unknown> }) {
  const [text, setText] = useState("");
  const go = (e: FormEvent) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(""); void onAdd(t); };
  return <form className="muse-list-quickadd muse-coll-add" onSubmit={go}><span aria-hidden="true">+</span><input value={text} maxLength={BLOCK_LIMITS.title} onChange={(e) => setText(e.target.value)} placeholder={`Add ${an(noun)}`} aria-label={`Add ${an(noun)}`} enterKeyHint="done" /></form>;
}

/* ── Table ── */

function CollectionTable({ rows, order, cols, w, noun, edit, arranged, sort, onSort, current, onPick, onOpen }: { rows: ListBlock[]; order: ListBlock[]; cols: Column[]; w: WidgetData; noun: string; edit?: boolean; arranged: boolean; sort: { key: string; dir: 1 | -1 } | null; onSort: (key: string) => void; current?: string; onPick?: (id: string) => void; onOpen: (id: string) => void }) {
  const [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<string | null>(null);
  const drop = (e: DragEvent, id: string) => { e.preventDefault(); if (drag && drag !== id) void moveRow(drag, order.findIndex((r) => r.id === id)); setDrag(null); setOver(null); };
  return <div className="muse-coll-scroll"><table className="muse-card-table muse-coll-table" data-read={edit ? undefined : ""} style={{ "--cols": cols.length - 1 } as CSSProperties}>
    <thead><tr>{cols.map((c) => <th key={c.key} scope="col" data-type={c.type} aria-sort={sort?.key === c.key ? sort.dir === 1 ? "ascending" : "descending" : undefined}><button type="button" onClick={() => onSort(c.key)}>{c.label}{sort?.key === c.key && <span aria-hidden="true">{sort.dir === 1 ? " ↑" : " ↓"}</span>}</button></th>)}<th><span className="sr-only">Options</span></th></tr></thead>
    <tbody>{rows.map((r) => { const c = r.data as CardData, name = cardName(c), at = order.findIndex((x) => x.id === r.id);
      return <tr key={r.id} id={onPick ? undefined : blockAnchor(r.id)} data-current={current === r.id || undefined} data-over={over === r.id || undefined} data-dragging={drag === r.id || undefined}
        onClick={onPick ? () => onPick(r.id) : undefined} onFocusCapture={onPick ? () => onPick(r.id) : undefined}
        onDragOver={(e) => { if (drag) { e.preventDefault(); if (over !== r.id) setOver(r.id); } }} onDrop={(e) => drop(e, r.id)}>
        {cols.map((col) => <td key={col.key} data-type={col.type}>{edit ? <Cell row={r} col={col} name={name} placeholder={col.type === "name" ? cap(`${noun}${w.numbered ? ` ${at + 1}` : ""}`) : ""} /> : col.type === "name" ? <button type="button" className="muse-coll-open" onClick={() => onPick ? onPick(r.id) : onOpen(r.id)}>{name}</button> : <Read c={c} col={col} />}</td>)}
        <td className="muse-coll-row-tools">{onPick ? <button type="button" className="muse-lists-mini" aria-pressed={current === r.id} aria-label={`Show details for ${name}`} title="Show details below" onClick={() => onPick(r.id)}><span className="muse-list-icon-down"><MuseIcon name="arrow" size={13} /></span></button> : null}
          {edit ? <RowMenu row={r} at={at} count={order.length} arranged={arranged} noun={noun} onOpen={() => onOpen(r.id)} onDragStart={(e) => { e.dataTransfer.setData("text/muse-row", r.id); e.dataTransfer.effectAllowed = "move"; setDrag(r.id); }} onDragEnd={() => { setDrag(null); setOver(null); }} /> : null}</td>
      </tr>; })}</tbody>
  </table></div>;
}

function RowMenu({ row, at, count, arranged, noun, onOpen, onDragStart, onDragEnd }: { row: ListBlock; at: number; count: number; arranged: boolean; noun: string; onOpen: () => void; onDragStart?: (e: DragEvent) => void; onDragEnd?: () => void }) {
  const [menu, setMenu] = useState(false), [sure, setSure] = useState(false), anchor = useRef<HTMLButtonElement>(null), name = cardName(row.data as CardData);
  const act = (fn: () => unknown) => () => { setMenu(false); void fn(); };
  return <>
    <button ref={anchor} type="button" className="muse-lists-mini" draggable={arranged && !!onDragStart} onDragStart={onDragStart} onDragEnd={onDragEnd} aria-label={`Options for ${name}`} title={arranged && onDragStart ? "Options, or drag to reorder" : "Options"} aria-expanded={menu} onClick={(e) => { e.stopPropagation(); setMenu(!menu); }}><MuseIcon name="more" size={14} /></button>
    <GlassPopover id={`row-${row.id}`} label={`Options for ${name}`} open={menu} anchorRef={anchor} onClose={() => setMenu(false)} width={210} align="end" bare><div className="popover-choice-list muse-space-menu">
      <button type="button" className="popover-choice" onClick={act(onOpen)}><span><MuseIcon name="page" size={15} />Open</span></button>
      {arranged && at > 0 && <button type="button" className="popover-choice" onClick={act(() => moveRow(row.id, at - 1))}><span><span className="muse-list-icon-up"><MuseIcon name="arrow" size={15} /></span>Move up</span></button>}
      {arranged && at < count - 1 && <button type="button" className="popover-choice" onClick={act(() => moveRow(row.id, at + 1))}><span><span className="muse-list-icon-down"><MuseIcon name="arrow" size={15} /></span>Move down</span></button>}
      <button type="button" className="popover-choice" data-destructive onClick={() => { setMenu(false); if (isBlank(row.data as CardData)) void deleteBlock(row.id); else setSure(true); }}><span><MuseIcon name="trash" size={15} />Delete</span></button>
    </div></GlassPopover>
    {sure && <MuseModal id={`row-delete-${row.id}`} label={`Delete this ${noun}?`} returnFocus={null} onClose={() => setSure(false)}><h2>Delete “{name}”?</h2><p>Its notes and photos go with it, everywhere it shows. This can’t be undone.</p>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { setSure(false); void deleteBlock(row.id); }}>Delete</button><button type="button" className="muse-button button-ghost" onClick={() => setSure(false)}>Keep it</button></div></MuseModal>}
  </>;
}

/** How a cell reads. */
function Read({ c, col }: { c: CardData; col: Column }) {
  if (col.type === "dates") return <>{datesLabel(c)}</>; if (col.type === "duration") return <>{durationLabel(c)}</>;
  const f = fieldNamed(c, col.key), v = f?.value.trim() ?? ""; if (!f || !v) return null;
  if (f.type === "url") { const href = safeHref(v); return href ? <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{siteName(href)} ↗</a> : <>{v}</>; }
  if (f.type === "choice") return <span className="muse-space-status" data-painted={f.colors?.[v] ? "" : undefined} style={f.colors?.[v] ? paintSwatchStyle(f.colors[v]) : undefined}>{v}</span>;
  return <>{f.type === "money" ? money(v) : f.type === "date" ? dayLabel(v) : f.type === "time" ? clock(v) : f.type === "rating" ? "★".repeat(Math.round(Number(v) || 0)) : f.type === "checkbox" ? v === "true" ? "✓" : "" : v}</>;
}

/** A cell you can type in. It saves when you leave it, and only if it changed. */
function Cell({ row, col, name, placeholder }: { row: ListBlock; col: Column; name: string; placeholder: string }) {
  const c = row.data as CardData, label = `${col.label} for ${name}`;
  if (col.type === "dates") return <DatesCell row={row} label={label} />;
  if (col.type === "duration" && durationIsWorkedOut(c)) return <span className="muse-coll-fixed" title="Worked out from the dates">{durationLabel(c)}</span>;
  const f = col.type === "name" ? undefined : fieldNamed(c, col.type === "duration" ? "Duration" : col.key), value = col.type === "name" ? c.title : f?.value ?? "";
  const save = (v: string, ref?: string) => { if (v !== value || ref !== f?.ref) put(row.id, withCell(c, col, v, ref)); };
  const type: CardFieldType | "name" | "duration" = f?.type ?? (col.type as CardFieldType);
  if (type === "url" && safeHref(value)) return <UrlCell value={value} label={label} onSave={save} />;
  if (col.type === "name" || type === "longtext" || type === "text") return <GrowText value={value} label={label} placeholder={placeholder} max={type === "longtext" ? BLOCK_LIMITS.longValue : col.type === "name" ? BLOCK_LIMITS.title : BLOCK_LIMITS.fieldValue} line={type !== "longtext"} onSave={save} />;
  return <FieldInput f={{ type: type as CardFieldType, value, options: f?.options ?? col.options, colors: f?.colors, ref: f?.ref }} label={label} onSave={save} cell />;
}
function GrowText({ value, label, placeholder, max, line, onSave }: { value: string; label: string; placeholder?: string; max: number; /** Enter finishes. */ line?: boolean; onSave: (v: string) => void }) {
  return <AutoText key={value} className="muse-coll-input" rows={1} defaultValue={value} maxLength={max} placeholder={placeholder} aria-label={label} onBlur={(e) => onSave(e.target.value.trim())} enterKeyHint={line ? "done" : undefined}
    onKeyDown={(e) => { if (e.key === "Enter" && line) { e.preventDefault(); e.currentTarget.blur(); } if (e.key === "Escape") { e.currentTarget.value = value; e.currentTarget.blur(); } }} />;
}
function UrlCell({ value, label, onSave }: { value: string; label: string; onSave: (v: string) => void }) {
  const [typing, setTyping] = useState(false), href = safeHref(value)!;
  return typing ? <input className="muse-coll-input" autoFocus type="url" defaultValue={value} aria-label={label} onBlur={(e) => { setTyping(false); onSave(e.target.value.trim()); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
    : <span className="muse-coll-link"><a href={href} target="_blank" rel="noopener noreferrer">{siteName(href)} ↗</a><button type="button" className="muse-lists-mini" aria-label={`Change ${label}`} onClick={() => setTyping(true)}><MuseIcon name="edit" size={12} /></button></span>;
}
function DatesCell({ row, label }: { row: ListBlock; label: string }) {
  const c = row.data as CardData, a = fieldFor(c, "date")?.value ?? "", b = fieldFor(c, "end")?.value ?? "", [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null);
  const set = (start: string, end: string) => put(row.id, withDates(c, start, end && start && end < start ? start : end));
  return <><button ref={anchor} type="button" className="muse-coll-input muse-coll-dates" data-empty={!a && !b || undefined} aria-label={`${label}: ${datesLabel(c) || "none yet"}. Change`} aria-expanded={open} onClick={() => setOpen(true)}>{datesLabel(c) || "Add dates"}</button>
    <GlassPopover id={`dates-${row.id}`} label={label} open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={260}><div className="muse-coll-dates-edit">
      <label className="muse-space-field"><span>{fieldFor(c, "date")?.label ?? "Start"}</span><input type="date" value={a} onChange={(e) => set(e.target.value, b)} /></label>
      <label className="muse-space-field"><span>{fieldFor(c, "end")?.label ?? "End"}</span><input type="date" value={b} min={a || undefined} onChange={(e) => set(a, e.target.value)} /></label>
      <div className="muse-lists-modal-actions">{(a || b) && <button type="button" className="muse-button button-ghost" onClick={() => set("", "")}>Clear</button>}<button type="button" className="muse-button" onClick={() => setOpen(false)}>Done</button></div>
    </div></GlassPopover></>;
}

/** One field's control, by its type. `cell` is the borderless table version. */
export function FieldInput({ f, label, onSave, cell, id }: { f: Pick<CardField, "type" | "value" | "options" | "colors" | "ref">; label: string; onSave: (v: string, ref?: string) => void; cell?: boolean; id?: string }) {
  const cls = cell ? "muse-coll-input" : undefined, common = { id, className: cls, "aria-label": cell ? label : undefined };
  if (f.type === "aspiration") return <AspirationInput value={f.value} linked={f.ref} label={label} cell={cell} id={id} onSave={onSave} />;
  if (f.type === "choice") { const paint = f.colors?.[f.value];
    return <select {...common} className={cell ? "muse-coll-status" : undefined} data-empty={!f.value || undefined} data-painted={cell && paint ? "" : undefined} style={cell && paint ? paintSwatchStyle(paint) : undefined} value={f.value} onChange={(e) => onSave(e.target.value)}>
      <option value="">{cell ? "Choose" : "None"}</option>{[...new Set([...(f.options ?? []), ...(f.value ? [f.value] : [])])].map((o) => <option key={o}>{o}</option>)}</select>; }
  if (f.type === "checkbox") return <input {...common} className={undefined} aria-label={label} type="checkbox" checked={f.value === "true"} onChange={(e) => onSave(e.target.checked ? "true" : "")} />;
  if (f.type === "rating") return <select {...common} aria-label={label} value={f.value} onChange={(e) => onSave(e.target.value)}><option value="">–</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}</select>;
  if (f.type === "date" || f.type === "time") return <input {...common} type={f.type} value={f.value} onChange={(e) => onSave(e.target.value)} />;
  if (f.type === "longtext") return <textarea {...common} key={f.value} rows={3} defaultValue={f.value} maxLength={BLOCK_LIMITS.longValue} onBlur={(e) => onSave(e.target.value.trim())} />;
  return <input {...common} key={f.value} type={f.type === "url" ? "url" : f.type === "number" ? "number" : f.type === "email" ? "email" : f.type === "phone" ? "tel" : "text"} inputMode={f.type === "money" ? "decimal" : undefined} defaultValue={f.value} maxLength={f.type === "url" ? BLOCK_LIMITS.url : BLOCK_LIMITS.fieldValue}
    placeholder={f.type === "url" ? cell ? "Add a link" : "https://…" : f.type === "money" ? "0.00" : undefined} onBlur={(e) => onSave(e.target.value.trim())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />;
}

/** Points at a Life Atlas aspiration. Only its id and name are kept; the aspiration stays where it lives. */
export function AspirationInput({ value, linked, label, cell, id, onSave }: { value: string; linked?: string; label: string; cell?: boolean; id?: string; onSave: (v: string, ref?: string) => void }) {
  const [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null);
  return <><button ref={anchor} id={id} type="button" className={cell ? "muse-coll-input muse-coll-dates" : "muse-button button-ghost"} data-empty={!value || undefined} aria-label={`${label}: ${value || "not linked"}. Change`} onClick={() => setOpen(true)}>{value ? <><MuseIcon name="compass" size={12} /> {value}</> : "Link"}</button>
    <GlassPopover id={`aspiration-${label}`} label="Link an aspiration" open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={300}>{open && <AspirationList linked={linked} onPick={(v, ref) => { setOpen(false); onSave(v, ref); }} />}</GlassPopover></>;
}
function AspirationList({ linked, onPick }: { linked?: string; onPick: (v: string, ref?: string) => void }) {
  const { aspirations, status } = useAspirations(), [q, setQ] = useState("");
  const list = aspirations.filter((a) => a.status !== "archived" && a.title.toLowerCase().includes(q.trim().toLowerCase()));
  return <div className="muse-coll-aspirations">
    <label className="muse-search muse-edge"><MuseIcon name="search" size={14} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an aspiration" aria-label="Find an aspiration" /></label>
    {linked && <div className="muse-coll-linked"><Link href={`/envision?view=aspirations&open=${linked}`}>Open in Level 10 Life</Link><button type="button" className="text-button" onClick={() => onPick("")}>Unlink</button></div>}
    <ul>{list.map((a) => <li key={a.id}><button type="button" className="popover-choice" aria-pressed={a.id === linked} onClick={() => onPick(a.title.slice(0, 200), a.id)}><span>{a.title}</span></button></li>)}</ul>
    {!list.length && <p className="small-label" role="status">{status.error || (!status.loaded ? "Loading…" : aspirations.length ? "None match." : "Level 10 Life has no aspirations yet.")}</p>}
  </div>;
}

/* ── Small cards ── */

function Tile({ row, n, noun, edit, onOpen }: { row: ListBlock; n?: number; noun: string; edit?: boolean; onOpen: () => void }) {
  const c = row.data as CardData, tone = c.look?.border ?? c.look?.bg, line = c.fields.find((f) => f.value.trim()), blank = isBlank(c);
  return <li id={blockAnchor(row.id)}><button type="button" className="muse-coll-tile" data-blank={blank || undefined} style={tone ? { "--tone": paintCss(tone), "--tone-soft": tone.kind === "solid" ? paintCss(tone) : tone.gradient.colors[0] } as CSSProperties : undefined} disabled={blank && !edit} onClick={onOpen}
    aria-label={`${n ? `${cap(noun)} ${n}: ` : ""}${c.title || (blank ? "not written yet" : "untitled")}. Open`}>
    {n !== undefined && <b className="muse-coll-n">{n}</b>}
    <span><strong>{c.title || (blank && edit ? `Write ${noun} ${n ?? ""}`.trim() : `${cap(noun)} ${n ?? ""}`.trim())}</strong>{line && <small>{line.type === "date" ? dayLabel(line.value) : line.value}</small>}</span>
  </button></li>;
}

/* ── One row, in full ── */

/** Master-detail: everything about the chosen row, under the table. */
function RowDetails({ row, noun, edit, spaceStyle, onEdit }: { row: ListBlock; noun: string; edit?: boolean; spaceStyle?: CSSProperties; onEdit: () => void }) {
  const c = row.data as CardData, missing = [...c.fields.filter((f) => !f.value.trim() && !(f.label === "Duration" && durationIsWorkedOut(c))).map((f) => f.label), ...(c.parts ?? []).filter(partEmpty).map((p) => p.title || "")].filter(Boolean);
  return <section className="muse-coll-details" id={blockAnchor(row.id)} aria-label={`Details for ${cardName(c)}`}>
    <header><p className="muse-kicker">{cap(noun)}</p>{edit && <button type="button" className="muse-button" onClick={onEdit}><MuseIcon name="edit" size={14} />Edit {noun}</button>}</header>
    <SpaceCard blockId={row.id} data={{ ...c, display: undefined }} editing={false} live={edit} spaceStyle={spaceStyle} onSave={(d) => put(row.id, { ...d, ...(c.display ? { display: c.display } : {}) })} onEditing={edit ? onEdit : () => undefined} />
    {edit && missing.length > 0 && <div className="muse-coll-missing" role="group" aria-label="Add to it">{missing.map((m) => <button key={m} type="button" onClick={onEdit}><MuseIcon name="plus" size={11} />{m}</button>)}</div>}
  </section>;
}

/** A row on its own: read first, then a plain form. Fields and look open in the full card builder. */
function RowModal({ row, n, noun, edit, write, spaceStyle, onClose }: { row: ListBlock; n?: number; noun: string; edit?: boolean; write: boolean; spaceStyle?: CSSProperties; onClose: () => void }) {
  const c = row.data as CardData, [writing, setWriting] = useState(write), [builder, setBuilder] = useState(false), pal = useSpacePalette(), id = useId();
  // Writes go one after another onto the newest version, so quick edits in two fields never undo each other.
  const latest = useRef(c); useEffect(() => { latest.current = c; }, [c]);
  const change = (fn: (c: CardData) => CardData) => { latest.current = fn(latest.current); put(row.id, latest.current); };
  if (builder) return <CardEditor blockId={row.id} data={c} spaceStyle={spaceStyle} onSave={(d) => put(row.id, d)} onDone={() => setBuilder(false)} />;
  const kicker = `${cap(noun)}${n ? ` ${n}` : ""}`, tone = c.look?.border ?? c.look?.bg;
  return <MuseModal id={`row-open-${row.id}`} label={c.title || kicker} title={writing ? kicker : c.title || kicker} returnFocus={null} size={writing && c.parts?.length ? "tall" : "auto"} onClose={onClose}>
    {!writing ? <div className="muse-coll-read" style={{ ...spaceStyle, ...(tone ? { "--tone": paintCss(tone) } : {}) } as CSSProperties}>
      <SpaceCard blockId={row.id} data={{ ...c, title: "", icon: "none", head: undefined, display: undefined, template: { id: "", name: kicker } }} editing={false} live={edit} onSave={(d) => change((x) => ({ ...x, parts: d.parts }))} onEditing={() => edit && setWriting(true)} />
      {edit && <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => setWriting(true)}><MuseIcon name="edit" size={14} />Edit</button></div>}
    </div> : <div className="muse-coll-write">
      <div className="muse-coll-fields"><div className="muse-space-field" data-wide><label htmlFor={`${id}-title`}>{noun === "row" ? "Title" : `Your ${noun}`}</label>
        <input id={`${id}-title`} type="text" autoFocus={!c.title} defaultValue={c.title} placeholder={kicker} maxLength={BLOCK_LIMITS.title} onBlur={(e) => { const v = e.target.value.trim(); if (v !== latest.current.title) change((x) => ({ ...x, title: v })); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /></div>
        {c.fields.map((f) => <div key={f.id} className="muse-space-field" data-wide={f.type === "longtext" || f.width !== "half" || undefined}><label htmlFor={`${id}-${f.id}`}>{f.label}</label>
        <FieldInput id={`${id}-${f.id}`} f={f} label={f.label} onSave={(v, ref) => { if (v !== f.value || ref !== f.ref) change((x) => ({ ...x, fields: x.fields.map((y) => { if (y.id !== f.id) return y; const { ref: _r, ...rest } = y; void _r; return { ...rest, value: v, ...(ref ? { ref } : {}) }; }) })); }} /></div>)}</div>
      {!!c.parts?.length && <CardPartsEditor blockId={row.id} parts={c.parts} onChange={(update, now) => { latest.current = { ...latest.current, parts: update(latest.current.parts ?? []) }; put(row.id, latest.current); void now; }} />}
      <MusePaintPicker {...pal} label="Colour" allowDefault defaultLabel="Theme" value={tone} onChange={(p) => change((x) => ({ ...x, look: p ? { ...x.look, border: p, iconBg: p, placement: x.look?.placement ?? "left" } : undefined }))} />
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button button-primary" onClick={onClose}>Done</button><button type="button" className="muse-button button-ghost" onClick={() => setBuilder(true)}>Photo, fields and look…</button></div>
    </div>}
  </MuseModal>;
}

/* ── Entry form above the rows ── */

function EntryForm({ w, rows, cols, noun, onSave }: { w: WidgetData; rows: ListBlock[]; cols: Column[]; noun: string; onSave: (c: CardData) => void }) {
  const [c, setC] = useState<CardData>(() => newRow(rows, w)), id = useId();
  return <form className="muse-coll-entry" onSubmit={(e) => { e.preventDefault(); requestAnimationFrame(() => setC((x) => { if (x.title.trim() || x.fields.some((f) => f.value.trim())) onSave(x); return x; })); }}>
    {cols.map((col) => { const f = fieldNamed(c, col.key);
      return <div key={col.key} className="muse-space-field" data-wide={col.type === "longtext" || undefined}><label htmlFor={`${id}-${col.key}`}>{col.label}</label>
        {col.type === "name" ? <input id={`${id}-${col.key}`} value={c.title} maxLength={BLOCK_LIMITS.title} onChange={(e) => setC({ ...c, title: e.target.value })} />
          : col.type === "dates" ? <span className="muse-coll-pair"><input id={`${id}-${col.key}`} type="date" aria-label="Start" value={fieldFor(c, "date")?.value ?? ""} onChange={(e) => setC(withDates(c, e.target.value, fieldFor(c, "end")?.value ?? ""))} /><input type="date" aria-label="End" value={fieldFor(c, "end")?.value ?? ""} onChange={(e) => setC(withDates(c, fieldFor(c, "date")?.value ?? "", e.target.value))} /></span>
            : <FieldInput id={`${id}-${col.key}`} f={{ type: col.type === "duration" ? "text" : col.type, value: f?.value ?? "", options: f?.options ?? col.options, ref: f?.ref }} label={col.label} onSave={(v, ref) => setC((x) => withCell(x, col, v, ref))} />}</div>; })}
    <button type="submit" className="muse-button button-primary">Save {noun === "row" ? "entry" : noun}</button>
  </form>;
}

/* ── Settings ── */

const addable: [CardFieldType, string][] = [["text", "Text"], ["longtext", "Long text"], ["date", "Date"], ["choice", "Status"], ["money", "Amount"], ["number", "Number"], ["url", "Link"], ["checkbox", "Checkbox"], ["rating", "Rating"], ["aspiration", "Life Atlas link"]];
export function CollectionSettings({ block, onSave, onDone }: { block: ListBlock; onSave: (p: Partial<WidgetData>) => void; onDone: () => void }) {
  const { blocks, pages } = useLists(), w = block.data as WidgetData, rows = rowsOf(blocks, block.listId, w.collection), all = allColumns(rows, w), on = columnsOf(rows, w).slice(1).map((c) => c.key);
  const others = collectionsIn(blocks.filter((b) => b.id !== block.id), block.listId).filter((c) => c.id !== w.collection), mine = pages.filter((p) => p.listId === block.listId && p.id !== (block.pageId ?? null));
  const [col, setCol] = useState<{ label: string; type: CardFieldType }>({ label: "", type: "text" });
  const addColumn = async () => { const label = col.label.trim().slice(0, 40); if (!label || all.some((c) => c.label.toLowerCase() === label.toLowerCase())) return; setCol({ label: "", type: "text" });
    const id = `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24) || "field"}-${crypto.randomUUID().slice(0, 4)}`;
    await updateRows(block.id, (c) => fieldNamed(c, label) || c.fields.length >= BLOCK_LIMITS.fields ? c : { ...c, fields: [...c.fields, { id, label, type: col.type, value: "", ...(col.type === "choice" ? { options: ["To do", "Done"] } : {}) }] });
    onSaveNow({ fields: [...on, label].slice(0, 8) }); };
  // After a change to every row, the newest saved settings are the ones to build on.
  const onSaveNow = (p: Partial<WidgetData>) => onSave(p);
  return <div className="muse-space-widget-settings">
    <div className="muse-space-field"><span>Shows as</span><div className="muse-segmented" role="group" aria-label="Shows as">{collectionViews.map((v) => <button key={v.id} type="button" title={v.detail} aria-pressed={(w.view ?? "table") === v.id} onClick={() => onSave({ view: v.id === "table" ? undefined : v.id })}>{v.label}</button>)}</div></div>
    {others.length > 0 && <label className="muse-space-field"><span>Rows</span><select value="" onChange={(e) => { const o = others.find((x) => x.id === e.target.value); if (o) { const d = o.widget.data as WidgetData; onSave({ collection: o.id, row: d.row, noun: d.noun, nameLabel: d.nameLabel, title: w.title || d.title }); } }}>
      <option value="">{rows.length ? `Its own (${rows.length})` : "Its own"}</option>{others.map((o) => <option key={o.id} value={o.id}>Same rows as “{o.title}”</option>)}</select>{rows.length > 0 && <small className="small-label">Switching leaves these rows on the page as cards.</small>}</label>}
    <div className="muse-coll-fields">
      <label className="muse-space-field"><span>One row is a…</span><input defaultValue={w.noun ?? ""} maxLength={30} placeholder="row" onBlur={(e) => onSave({ noun: e.target.value.trim().toLowerCase() || undefined })} /></label>
      <label className="muse-space-field"><span>First column</span><input defaultValue={w.nameLabel ?? ""} maxLength={40} placeholder="Name" onBlur={(e) => onSave({ nameLabel: e.target.value.trim() || undefined })} /></label>
    </div>
    <fieldset className="muse-space-widget-cols"><legend>Columns</legend>{all.map((c) => <label key={c.key} className="muse-check-row"><input type="checkbox" checked={on.includes(c.key)} onChange={(e) => onSave({ fields: e.target.checked ? [...on, c.key].slice(0, 8) : on.filter((x) => x !== c.key) })} />{c.label}</label>)}</fieldset>
    <div className="muse-coll-addcol"><input value={col.label} maxLength={40} placeholder="Add a column" aria-label="New column name" onChange={(e) => setCol({ ...col, label: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addColumn(); } }} />
      <select value={col.type} aria-label="New column type" onChange={(e) => setCol({ ...col, type: e.target.value as CardFieldType })}>{addable.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select><button type="button" className="muse-button button-ghost" disabled={!col.label.trim()} onClick={() => void addColumn()}>Add</button></div>
    {all.filter((c) => c.type === "choice").map((c) => <Choices key={c.key} col={c} widgetId={block.id} />)}
    <label className="muse-check-row"><input type="checkbox" checked={!!w.form} onChange={(e) => onSave({ form: e.target.checked || undefined })} />An entry form above the rows</label>
    {w.view === "tiles" && <label className="muse-check-row"><input type="checkbox" checked={!!w.numbered} onChange={(e) => onSave({ numbered: e.target.checked || undefined })} />Number them</label>}
    {mine.length > 0 && <div className="muse-coll-fields"><label className="muse-space-field"><span>Link to a page</span><select value={w.page ?? ""} onChange={(e) => onSave({ page: e.target.value || undefined })}><option value="">No link</option>{mine.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      {w.page && <label className="muse-space-field"><span>The link says</span><input defaultValue={w.pageLabel ?? ""} maxLength={60} placeholder="See everything" onBlur={(e) => onSave({ pageLabel: e.target.value.trim() || undefined })} /></label>}</div>}
    <button type="button" className="muse-button muse-space-done" onClick={onDone}>Done</button>
  </div>;
}
/** A column's choices: rename (its rows follow), add, remove. */
function Choices({ col, widgetId }: { col: Column; widgetId: string }) {
  const options = col.options ?? [], [text, setText] = useState("");
  const set = (next: string[], renamed?: { from: string; to: string }) => void updateRows(widgetId, (c) => withOptions(c, col.key, next, renamed));
  const add = () => { const t = text.trim().slice(0, 40); if (t && !options.includes(t)) set([...options, t].slice(0, 24)); setText(""); };
  return <fieldset className="muse-coll-choices"><legend>{col.label} choices</legend>
    {options.map((o) => <span key={o}><input defaultValue={o} maxLength={40} aria-label={`Rename ${o}`} onBlur={(e) => { const to = e.target.value.trim(); if (!to || (to !== o && options.includes(to))) e.target.value = o; else if (to !== o) set(options.map((x) => x === o ? to : x), { from: o, to }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      <button type="button" className="muse-card-table-x" aria-label={`Remove ${o}`} title="Rows keep it until you change them" onClick={() => set(options.filter((x) => x !== o))}><MuseIcon name="close" size={11} /></button></span>)}
    <span><input value={text} maxLength={40} placeholder="Add a choice" aria-label={`Add a choice to ${col.label}`} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /></span>
  </fieldset>;
}
export const newCollection = (): WidgetData => ({ type: "collection", collection: crypto.randomUUID(), row: defaultRow() });
