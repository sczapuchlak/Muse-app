"use client";
import { useId, useRef, useState } from "react";
import type { Display } from "@/lib/lists/display";
import type { MuseList } from "@/lib/lists/model";
import { GlassPopover } from "../GlassPopover";
import { MuseIcon } from "../MuseIcon";
import { updateList } from "./ListsStore";

/** Beside + Add: how this page is grouped and sorted, and its columns on wide screens. Only choices that work here. */
export function DisplayMenu({ list, display }: { list: MuseList; display: Display }) {
  const [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null), id = useId();
  const choices = <T extends string>(label: string, options: { id: T; label: string }[], value: T, pick: (v: T) => void) => <div className="muse-display-group" role="radiogroup" aria-label={label}>
    <p className="editor-label">{label}</p>
    <div className="muse-segmented">{options.map((o) => <button key={o.id} type="button" role="radio" aria-checked={o.id === value} aria-pressed={o.id === value} onClick={() => pick(o.id)}>{o.label}</button>)}</div>
  </div>;
  const changed = display.group !== "section" || display.sort !== "manual";
  return <>
    <button ref={anchor} type="button" className="muse-button muse-space-displaybtn" aria-haspopup="dialog" aria-expanded={open} data-active={changed || undefined} aria-label={`Display options${changed ? ", changed" : ""}`} title="Display options" onClick={() => setOpen(!open)}><MuseIcon name="settings" size={18} /></button>
    <GlassPopover id={`space-display${id}`} label="Display options" open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={300} align="end">
      <div className="muse-display-menu">
        {display.groups.length > 1 && choices("Group by", display.groups, display.group, (v) => void updateList(list.id, { itemGroup: v }))}
        {display.sorts.length > 1 ? choices("Sort by", display.sorts, display.sort, (v) => void updateList(list.id, { itemSort: v }))
          : <p className="small-label"><b>My order.</b> {display.table ? "Items show as a table, by section." : "Everything stays where you put it. Drag a card by its handle to move it."}</p>}
        {display.sorts.length > 1 && <p className="small-label">Only checklist items regroup. Cards, notes and photos stay put.</p>}
        <div className="muse-display-group muse-display-columns"><p className="editor-label">Columns</p>
          <div className="muse-segmented" role="group" aria-label="Columns">{([0, 1, 2, 3] as const).map((n) => <button key={n} type="button" aria-pressed={list.columns === n} title={n ? `${n} column${n > 1 ? "s" : ""}` : "As many as fit"} onClick={() => void updateList(list.id, { columns: n })}>{n || "Auto"}</button>)}</div></div>
      </div>
    </GlassPopover>
  </>;
}
