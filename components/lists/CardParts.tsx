"use client";
import { useRef, useState, type CSSProperties } from "react";
import { AutoText } from "./AutoText";
import { MuseIcon, type MuseIconName } from "../MuseIcon";
import { SpaceNote } from "./SpaceNote";
import { SpaceProse } from "./SpaceProse";
import { MusePaintPicker } from "../MusePaintPicker";
import { GlassPopover } from "../GlassPopover";
import { paintCss } from "./cardLook";
import { useSpacePalette } from "./useSpacePalette";
import { SpaceImg, usePhotoUpload, Lightbox } from "./SpaceMedia";
import { BLOCK_LIMITS, PART_LIMITS, docText, type CardPart, type CompareCol, type TableCol, type TableRow } from "@/lib/lists/blocks";

type Kind = CardPart["kind"];
const kinds: { id: Kind; label: string; icon: MuseIconName; hint: string }[] = [
  { id: "text", label: "Writing", icon: "notes", hint: "Formatted notes, headings and lists" },
  { id: "table", label: "Table", icon: "columns", hint: "A small grid you can type into" },
  { id: "checklist", label: "Checklist", icon: "check", hint: "Things to tick off" },
  { id: "compare", label: "Side by side", icon: "columns", hint: "Two lists next to each other: in and out, pros and cons" },
  { id: "gallery", label: "Photos", icon: "photo", hint: "A few pictures together" },
];
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 12);
const known = (p: CardPart): boolean => kinds.some((k) => k.id === p.kind);

function blankPart(kind: Kind): CardPart {
  const id = uid();
  if (kind === "table") {
    const a = { id: uid(), label: "Item" }, b = { id: uid(), label: "Details" };
    return { id, kind, columns: [a, b], rows: [{ id: uid(), cells: {} }, { id: uid(), cells: {} }] };
  }
  if (kind === "checklist") return { id, kind, items: [] };
  if (kind === "gallery") return { id, kind, images: [] };
  if (kind === "compare") return { id, kind, columns: [{ id: uid(), label: "This", items: [] }, { id: uid(), label: "That", items: [] }] };
  return { id, kind: "text" };
}
/** How many lines a part adds in the compact summary ("Table · 4 rows"). */
export function partSummary(p: CardPart): string {
  if (p.kind === "table") return `${p.title || "Table"} · ${p.rows.length} ${p.rows.length === 1 ? "row" : "rows"}`;
  if (p.kind === "checklist") return `${p.title || "Checklist"} · ${p.items.filter((i) => i.done).length}/${p.items.length}`;
  if (p.kind === "compare") return p.columns.map((c) => `${c.label || "List"} ${c.items.length}`).join(" / ");
  if (p.kind === "gallery") return `${p.title || "Photos"} · ${p.images.length}`;
  if (p.kind === "text") return p.title || docText(p.doc ?? { type: "doc" }).slice(0, 40) || "Writing";
  return "";
}
export const partEmpty = (p: CardPart) => p.kind === "table" ? !p.rows.some((r) => Object.values(r.cells).some((v) => v.trim()))
  : p.kind === "checklist" ? !p.items.length : p.kind === "gallery" ? !p.images.length
  : p.kind === "compare" ? !p.columns.some((c) => c.items.length) : p.kind === "text" ? !docText(p.doc ?? { type: "doc" }).trim() && !JSON.stringify(p.doc ?? {}).includes('"table"') : false;

type Update = (update: (parts: CardPart[]) => CardPart[], now: boolean) => void;

/**
 * The card builder's Content pane: the parts below a card's fields. Each part keeps its own title and width (half sits
 * beside another half on wide screens); parts the app doesn't know yet are kept untouched and shown as such.
 */
export function CardPartsEditor({ blockId, parts, onChange }: { blockId: string; parts: CardPart[]; onChange: Update }) {
  const set = (id: string, fn: (p: CardPart) => CardPart, now = false) => onChange((ps) => ps.map((p) => p.id === id ? fn(p) : p), now);
  const move = (id: string, by: number) => onChange((ps) => { const i = ps.findIndex((p) => p.id === id), j = i + by; if (i < 0 || j < 0 || j >= ps.length) return ps; const n = [...ps]; [n[i], n[j]] = [n[j], n[i]]; return n; }, true);
  const full = parts.length >= PART_LIMITS.parts;
  return <section className="muse-card-builder-pane" aria-labelledby={`${blockId}-parts`}>
    <p className="muse-kicker" id={`${blockId}-parts`}>Content</p>
    {parts.length === 0 && <p className="muse-card-builder-hint">Add writing, a table, a checklist or photos under the fields.</p>}
    <ol className="muse-card-parts-edit">
      {parts.map((p, i) => <li key={p.id} className="muse-card-part-edit" data-kind={p.kind}>
        <div className="muse-card-part-bar">
          <MuseIcon name={kinds.find((k) => k.id === p.kind)?.icon ?? "page"} size={14} />
          <input className="muse-card-part-title" value={p.title ?? ""} maxLength={80} placeholder={kinds.find((k) => k.id === p.kind)?.label ?? "Part"} aria-label="Part title"
            onChange={(e) => set(p.id, (x) => ({ ...x, title: e.target.value || undefined }))} onBlur={() => onChange((ps) => ps, true)} />
          {known(p) && <button type="button" className="muse-card-part-width" aria-pressed={p.width === "half"} title={p.width === "half" ? "Half width: sits beside another half" : "Full width"}
            onClick={() => set(p.id, (x) => ({ ...x, width: x.width === "half" ? undefined : "half" }), true)}>{p.width === "half" ? "½" : "Full"}</button>}
          <button type="button" className="muse-lists-mini" aria-label="Move up" disabled={i === 0} onClick={() => move(p.id, -1)}><span className="muse-list-icon-up"><MuseIcon name="arrow" size={12} /></span></button>
          <button type="button" className="muse-lists-mini" aria-label="Move down" disabled={i === parts.length - 1} onClick={() => move(p.id, 1)}><span className="muse-list-icon-down"><MuseIcon name="arrow" size={12} /></span></button>
          <button type="button" className="muse-lists-mini" aria-label={`Remove ${p.title || "this part"}`} onClick={() => onChange((ps) => ps.filter((x) => x.id !== p.id), true)}><MuseIcon name="trash" size={13} /></button>
        </div>
        <PartEditor blockId={blockId} part={p} onChange={(fn, now) => set(p.id, fn, now)} />
      </li>)}
    </ol>
    <div className="muse-card-part-add" role="group" aria-label="Add content">
      {kinds.map((k) => <button key={k.id} type="button" className="muse-card-part-add-btn" disabled={full} title={k.hint} onClick={() => onChange((ps) => [...ps, blankPart(k.id)], true)}>
        <MuseIcon name={k.icon} size={15} /><span>{k.label}</span></button>)}
    </div>
    {full && <p className="muse-card-builder-hint">A card holds up to {PART_LIMITS.parts} parts.</p>}
  </section>;
}

function PartEditor({ blockId, part, onChange }: { blockId: string; part: CardPart; onChange: (fn: (p: CardPart) => CardPart, now: boolean) => void }) {
  if (part.kind === "text") return <TextPart part={part} onChange={onChange} />;
  if (part.kind === "table") return <TableEditor part={part} onChange={onChange} />;
  if (part.kind === "checklist") return <ChecklistEditor part={part} onChange={onChange} />;
  if (part.kind === "compare") return <Compare part={part} onChange={(fn) => onChange((p) => p.kind === "compare" ? fn(p) : p, true)} />;
  if (part.kind === "gallery") return <GalleryEditor blockId={blockId} part={part} onChange={onChange} />;
  return <p className="muse-card-builder-hint">This part was made in a newer version of Muse. It’s kept as it is.</p>;
}

function TextPart({ part, onChange }: { part: Extract<CardPart, { kind: "text" }>; onChange: (fn: (p: CardPart) => CardPart, now: boolean) => void }) {
  const [editing, setEditing] = useState(!part.doc);
  return <SpaceNote data={{ doc: part.doc }} editing={editing} label={part.title || "Writing"} onEditing={setEditing}
    onSave={(d) => onChange((p) => ({ ...p, doc: d.doc }), true)} />;
}

type TablePart = Extract<CardPart, { kind: "table" }>;
function TableEditor({ part, onChange }: { part: TablePart; onChange: (fn: (p: CardPart) => CardPart, now: boolean) => void }) {
  const t = (fn: (p: TablePart) => TablePart, now = false) => onChange((p) => p.kind === "table" ? fn(p) : p, now);
  const setCol = (id: string, label: string) => t((p) => ({ ...p, columns: p.columns.map((c) => c.id === id ? { ...c, label } : c) }));
  const setCell = (row: string, col: string, v: string) => t((p) => ({ ...p, rows: p.rows.map((r) => r.id === row ? { ...r, cells: { ...r.cells, [col]: v.slice(0, PART_LIMITS.cell) } } : r) }));
  const addCol = () => t((p) => p.columns.length >= PART_LIMITS.columns ? p : { ...p, columns: [...p.columns, { id: uid(), label: "" }] }, true);
  const dropCol = (id: string) => t((p) => ({ ...p, columns: p.columns.filter((c) => c.id !== id), rows: p.rows.map((r) => { const cells = { ...r.cells }; delete cells[id]; return { ...r, cells }; }) }), true);
  const addRow = () => t((p) => p.rows.length >= PART_LIMITS.rows ? p : { ...p, rows: [...p.rows, { id: uid(), cells: {} }] }, true);
  const dropRow = (id: string) => t((p) => ({ ...p, rows: p.rows.filter((r) => r.id !== id) }), true);
  const save = () => onChange((p) => p, true);
  return <div className="muse-card-table-edit">
    <div className="muse-card-table-scroll">
      <table className="muse-card-table">
        <thead><tr>
          {part.columns.map((c, ci) => <th key={c.id} scope="col">
            <span className="muse-card-table-head">
              <input value={c.label} maxLength={60} placeholder={`Column ${ci + 1}`} aria-label={`Column ${ci + 1} name`} onChange={(e) => setCol(c.id, e.target.value)} onBlur={save} />
              {part.columns.length > 1 && <button type="button" className="muse-card-table-x" aria-label={`Remove column ${c.label || ci + 1}`} onClick={() => dropCol(c.id)}><MuseIcon name="close" size={11} /></button>}
            </span>
          </th>)}
          <th className="muse-card-table-tool"><button type="button" className="muse-icon-button" aria-label="Add a column" disabled={part.columns.length >= PART_LIMITS.columns} onClick={addCol}><MuseIcon name="plus" size={13} /></button></th>
        </tr></thead>
        <tbody>
          {part.rows.map((r: TableRow, ri) => <tr key={r.id}>
            {part.columns.map((c: TableCol, ci) => <td key={c.id}>
              <input value={r.cells[c.id] ?? ""} aria-label={`Row ${ri + 1}, ${c.label || `column ${ci + 1}`}`} onChange={(e) => setCell(r.id, c.id, e.target.value)} onBlur={save}
                onKeyDown={(e) => { if (e.key === "Enter" && ri === part.rows.length - 1) { e.preventDefault(); addRow(); } }} />
            </td>)}
            <td className="muse-card-table-tool"><button type="button" className="muse-card-table-x" aria-label={`Remove row ${ri + 1}`} onClick={() => dropRow(r.id)}><MuseIcon name="close" size={11} /></button></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <button type="button" className="muse-card-part-more" disabled={part.rows.length >= PART_LIMITS.rows} onClick={addRow}><MuseIcon name="plus" size={13} />Add a row</button>
  </div>;
}

type ListPart = Extract<CardPart, { kind: "checklist" }>;
function ChecklistEditor({ part, onChange }: { part: ListPart; onChange: (fn: (p: CardPart) => CardPart, now: boolean) => void }) {
  const [text, setText] = useState("");
  const l = (fn: (p: ListPart) => ListPart, now = true) => onChange((p) => p.kind === "checklist" ? fn(p) : p, now);
  const add = () => { const v = text.trim(); if (!v) return; l((p) => p.items.length >= PART_LIMITS.items ? p : { ...p, items: [...p.items, { id: uid(), text: v.slice(0, 300), done: false }] }); setText(""); };
  return <div className="muse-card-check-edit">
    <ul className="muse-card-checks">
      {part.items.map((it) => <li key={it.id} data-done={it.done || undefined}>
        <input type="checkbox" checked={it.done} aria-label={`Done: ${it.text}`} onChange={() => l((p) => ({ ...p, items: p.items.map((x) => x.id === it.id ? { ...x, done: !x.done } : x) }))} />
        <input className="muse-card-check-text" value={it.text} maxLength={300} aria-label="Item" onChange={(e) => l((p) => ({ ...p, items: p.items.map((x) => x.id === it.id ? { ...x, text: e.target.value } : x) }), false)} onBlur={() => onChange((p) => p, true)} />
        <button type="button" className="muse-card-table-x" aria-label={`Remove ${it.text}`} onClick={() => l((p) => ({ ...p, items: p.items.filter((x) => x.id !== it.id) }))}><MuseIcon name="close" size={11} /></button>
      </li>)}
    </ul>
    <div className="muse-card-check-add">
      <input value={text} maxLength={300} placeholder="Add an item" aria-label="New item" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
      <button type="button" className="muse-icon-button" aria-label="Add item" onClick={add} disabled={!text.trim()}><MuseIcon name="plus" size={13} /></button>
    </div>
  </div>;
}

type GalleryPart = Extract<CardPart, { kind: "gallery" }>;
function GalleryEditor({ blockId, part, onChange }: { blockId: string; part: GalleryPart; onChange: (fn: (p: CardPart) => CardPart, now: boolean) => void }) {
  const up = usePhotoUpload(blockId, (imgs) => onChange((p) => p.kind === "gallery" ? { ...p, images: [...p.images, ...imgs].slice(0, BLOCK_LIMITS.images) } : p, true));
  return <div className="muse-card-gallery-edit" {...up.dropProps}>
    {up.picker}
    <div className="muse-card-gallery">
      {part.images.map((img) => <figure key={img.id}>
        <SpaceImg image={img} thumb alt={img.caption || "Photo"} />
        <button type="button" className="muse-card-gallery-x" aria-label="Remove photo" onClick={() => onChange((p) => p.kind === "gallery" ? { ...p, images: p.images.filter((x) => x.id !== img.id) } : p, true)}><MuseIcon name="close" size={11} /></button>
      </figure>)}
      {part.images.length < BLOCK_LIMITS.images && <button type="button" className="muse-card-gallery-add" onClick={up.choose} disabled={up.busy > 0}>
        <MuseIcon name="photo" size={18} /><span>{up.busy ? "Uploading…" : "Add photos"}</span></button>}
    </div>
    {up.error && <p className="field-error" role="alert">{up.error}</p>}
  </div>;
}

type ComparePart = Extract<CardPart, { kind: "compare" }>;
/**
 * Two to four short lists side by side. On the owner's page it is always ready to type into: headers, entries, order
 * and colours all change in place, and Enter keeps adding. Shared pages only read it.
 */
function Compare({ part, onChange }: { part: ComparePart; onChange?: (fn: (p: ComparePart) => ComparePart) => void }) {
  const col = (id: string, fn: (c: CompareCol) => CompareCol) => onChange?.((p) => ({ ...p, columns: p.columns.map((c) => c.id === id ? fn(c) : c) }));
  return <div className="muse-compare" style={{ "--n": part.columns.length } as CSSProperties}>
    {part.columns.map((c, i) => <section key={c.id} className="muse-compare-col" style={c.paint ? { "--tone": paintCss(c.paint), "--tone-soft": c.paint.kind === "solid" ? paintCss(c.paint) : c.paint.gradient.colors[0] } as CSSProperties : undefined} aria-label={c.label || `List ${i + 1}`}>
      <header>{onChange ? <input key={c.label} defaultValue={c.label} maxLength={60} placeholder={`List ${i + 1}`} aria-label={`Heading of list ${i + 1}`} onBlur={(e) => { const v = e.target.value.trim(); if (v !== c.label) col(c.id, (x) => ({ ...x, label: v })); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /> : <h4>{c.label}</h4>}
        {onChange && <CompareMenu part={part} col={c} index={i} onChange={onChange} />}</header>
      <ul>{c.items.map((it, k) => <li key={it.id}>{onChange ? <>
        <AutoText key={it.text} rows={1} defaultValue={it.text} maxLength={300} aria-label={`${c.label || "List"}, entry ${k + 1}`} onBlur={(e) => { const v = e.target.value.trim(); if (v !== it.text) col(c.id, (x) => ({ ...x, items: v ? x.items.map((y) => y.id === it.id ? { ...y, text: v } : y) : x.items.filter((y) => y.id !== it.id) })); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />
        <CompareRowMenu name={it.text} first={k === 0} last={k === c.items.length - 1} others={part.columns.filter((x) => x.id !== c.id)}
          onMove={(by) => col(c.id, (x) => { const n = [...x.items]; const [m] = n.splice(k, 1); n.splice(k + by, 0, m); return { ...x, items: n }; })}
          onTo={(to) => onChange((p) => ({ ...p, columns: p.columns.map((x) => x.id === c.id ? { ...x, items: x.items.filter((y) => y.id !== it.id) } : x.id === to && x.items.length < PART_LIMITS.items ? { ...x, items: [...x.items, it] } : x) }))}
          onDelete={() => col(c.id, (x) => ({ ...x, items: x.items.filter((y) => y.id !== it.id) }))} /></> : it.text}</li>)}</ul>
      {onChange && c.items.length < PART_LIMITS.items && <CompareAdd label={c.label || `List ${i + 1}`} onAdd={(text) => col(c.id, (x) => ({ ...x, items: [...x.items, { id: uid(), text }] }))} />}
    </section>)}
  </div>;
}
function CompareAdd({ label, onAdd }: { label: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState(""), add = () => { const v = text.trim(); if (v) onAdd(v.slice(0, 300)); setText(""); };
  return <input className="muse-compare-add" value={text} maxLength={300} placeholder="+ Add one" aria-label={`Add to ${label}`} enterKeyHint="done" onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />;
}
function CompareRowMenu({ name, first, last, others, onMove, onTo, onDelete }: { name: string; first: boolean; last: boolean; others: CompareCol[]; onMove: (by: -1 | 1) => void; onTo: (id: string) => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null), act = (fn: () => void) => () => { setOpen(false); fn(); };
  return <><button ref={anchor} type="button" className="muse-lists-mini" aria-label={`Options for ${name}`} aria-expanded={open} onClick={() => setOpen(!open)}><MuseIcon name="more" size={12} /></button>
    <GlassPopover id="compare-row" label={`Options for ${name}`} open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={200} align="end" bare><div className="popover-choice-list muse-space-menu">
      {!first && <button type="button" className="popover-choice" onClick={act(() => onMove(-1))}><span><span className="muse-list-icon-up"><MuseIcon name="arrow" size={15} /></span>Move up</span></button>}
      {!last && <button type="button" className="popover-choice" onClick={act(() => onMove(1))}><span><span className="muse-list-icon-down"><MuseIcon name="arrow" size={15} /></span>Move down</span></button>}
      {others.map((o) => <button key={o.id} type="button" className="popover-choice" onClick={act(() => onTo(o.id))}><span><MuseIcon name="arrow" size={15} />Move to {o.label || "the other list"}</span></button>)}
      <button type="button" className="popover-choice" data-destructive onClick={act(onDelete)}><span><MuseIcon name="trash" size={15} />Delete</span></button>
    </div></GlassPopover></>;
}
function CompareMenu({ part, col, index, onChange }: { part: ComparePart; col: CompareCol; index: number; onChange: (fn: (p: ComparePart) => ComparePart) => void }) {
  const [open, setOpen] = useState(false), [sure, setSure] = useState(false), anchor = useRef<HTMLButtonElement>(null), pal = useSpacePalette();
  const close = () => { setOpen(false); setSure(false); };
  return <><button ref={anchor} type="button" className="muse-lists-mini" aria-label={`Colour and options for ${col.label || `list ${index + 1}`}`} aria-expanded={open} onClick={() => setOpen(!open)}><MuseIcon name="more" size={13} /></button>
    <GlassPopover id="compare-col" label={`Options for ${col.label || `list ${index + 1}`}`} open={open} anchorRef={anchor} onClose={close} width={300} align="end"><div className="muse-compare-menu">
      <MusePaintPicker {...pal} label="Colour" allowDefault defaultLabel="Theme" value={col.paint} onChange={(p) => onChange((x) => ({ ...x, columns: x.columns.map((c) => c.id === col.id ? { ...c, paint: p ?? undefined } : c) }))} />
      <span className="muse-space-edit-foot">{part.columns.length < PART_LIMITS.compare && <button type="button" className="muse-button button-ghost" onClick={() => { close(); onChange((x) => ({ ...x, columns: [...x.columns, { id: uid(), label: "", items: [] }] })); }}>Add a list</button>}
        {part.columns.length > 1 && <button type="button" className="muse-button button-ghost" onClick={() => { if (col.items.length && !sure) return setSure(true); close(); onChange((x) => ({ ...x, columns: x.columns.filter((c) => c.id !== col.id) })); }}>{sure ? `Delete its ${col.items.length}?` : "Remove list"}</button>}</span>
    </div></GlassPopover></>;
}

/** Read mode: parts in order, halves pairing up on wide cards. Empty parts don't show. */
export function CardPartsView({ parts, compact, onParts }: { parts: CardPart[]; compact?: boolean; /** On the owner's page: tick and compare lists without opening the editor. */ onParts?: (update: (parts: CardPart[]) => CardPart[]) => void }) {
  const patch = (id: string, fn: (p: CardPart) => CardPart) => onParts?.((ps) => ps.map((p) => p.id === id ? fn(p) : p));
  const [light, setLight] = useState<{ part: string; i: number } | null>(null);
  const shown = parts.filter((p) => known(p) && (!partEmpty(p) || p.kind === "compare"));
  if (!shown.length) return null;
  if (compact) return <p className="muse-card-parts-sum">{shown.map(partSummary).join(" · ")}</p>;
  return <div className="muse-card-parts">
    {shown.map((p) => <section key={p.id} className="muse-card-part" data-kind={p.kind} data-width={p.width === "half" ? "half" : undefined}>
      {p.title && <h4 className="muse-card-part-name">{p.title}</h4>}
      {p.kind === "text" && <SpaceProse doc={p.doc} />}
      {p.kind === "table" && <div className="muse-card-table-scroll"><table className="muse-card-table" data-read>
        <thead><tr>{p.columns.map((c) => <th key={c.id} scope="col">{c.label}</th>)}</tr></thead>
        <tbody>{p.rows.filter((r) => Object.values(r.cells).some((v) => v.trim())).map((r) => <tr key={r.id}>{p.columns.map((c) => <td key={c.id}>{r.cells[c.id]}</td>)}</tr>)}</tbody>
      </table></div>}
      {p.kind === "compare" && <Compare part={p} onChange={onParts && ((fn) => patch(p.id, (x) => x.kind === "compare" ? fn(x) : x))} />}
      {p.kind === "checklist" && onParts && <ul className="muse-card-checks">{p.items.map((it) => <li key={it.id} data-done={it.done || undefined}><label className="muse-card-check-live"><input type="checkbox" checked={it.done} onChange={() => patch(p.id, (x) => x.kind === "checklist" ? { ...x, items: x.items.map((y) => y.id === it.id ? { ...y, done: !y.done } : y) } : x)} /><span>{it.text}</span></label></li>)}</ul>}
      {p.kind === "checklist" && !onParts && <ul className="muse-card-checks" data-read>{p.items.map((it) => <li key={it.id} data-done={it.done || undefined}>
        <span className="muse-card-check-box" aria-hidden>{it.done && <MuseIcon name="check" size={11} />}</span><span>{it.text}</span>
        <span className="sr-only">{it.done ? " (done)" : ""}</span></li>)}</ul>}
      {p.kind === "gallery" && <div className="muse-card-gallery" data-read>{p.images.map((img, i) => <button key={img.id} type="button" className="muse-card-gallery-open" aria-label={`Open photo ${i + 1}`} onClick={() => setLight({ part: p.id, i })}>
        <SpaceImg image={img} thumb alt={img.caption || "Photo"} /></button>)}</div>}
    </section>)}
    {light && (() => { const g = parts.find((p) => p.id === light.part); return g?.kind === "gallery" ? <Lightbox images={g.images} index={light.i} onIndex={(i) => setLight({ ...light, i })} onClose={() => setLight(null)} /> : null; })()}
  </div>;
}
