"use client";
import { useRef, useState, type ReactNode } from "react";
import { headStyles, type HeadStyle } from "@/lib/lists/blocks";
import { GlassPopover } from "../GlassPopover";
import { CardIcon, IconChooser } from "./CardIcon";
import { InlineText } from "./InlineText";

export type HeadChoice = { icon?: string; head?: HeadStyle };

/** Header options for one tile (Dec 30): how the name shows, and which icon. The default is the same for every tile. */
export function HeaderOptions({ value, glyph, styles = headStyles, onChange }: { value: HeadChoice; /** The icon this kind of tile wears until one is chosen. */ glyph: string; styles?: typeof headStyles; onChange: (patch: HeadChoice) => void }) {
  const head = value.head ?? "standard", custom = !!value.head || !!value.icon;
  return <div className="muse-space-headopts">
    <div className="muse-space-headopts-styles" role="group" aria-label="Header style">{styles.map((h) => <button key={h.id} type="button" aria-pressed={head === h.id} title={h.detail} data-style={h.id} onClick={() => onChange({ head: h.id === "standard" ? undefined : h.id })}>
      <span aria-hidden="true">{h.id !== "plain" && h.id !== "none" && <i />}{h.id !== "none" && <b>Aa</b>}</span>{h.label}</button>)}</div>
    {head !== "plain" && head !== "none" && <IconChooser open icon={value.icon ?? glyph} onIcon={(icon) => onChange({ icon })} />}
    {custom && <button type="button" className="text-button" onClick={() => onChange({ icon: undefined, head: undefined })}>Back to the default</button>}
  </div>;
}

/**
 * The one header every tile on a Space page shares (Dec 30, her ask): an icon you can change, then the name in the
 * section style, unless this tile was given its own header style. Without `onHead`/`onTitle` (shared links) it's plain text.
 */
export function TileHead({ icon, head = "standard", glyph, tone, title, placeholder, label, max = 80, onHead, onTitle, naming, onNamed, children }: {
  icon?: string; head?: HeadStyle; /** Muse's gradient icon, shown until another is chosen. */ glyph: string; tone: number; title: string; placeholder?: string; label: string; max?: number;
  onHead?: (patch: HeadChoice) => unknown; onTitle?: (title: string) => unknown; /** Open straight into naming (from a menu). */ naming?: boolean; onNamed?: () => void; children?: ReactNode;
}) {
  const anchor = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false);
  const shown = icon ?? glyph, art = <CardIcon icon={shown} tone={tone} />, showIcon = shown !== "none" && head !== "plain" && head !== "none";
  if (head === "none" && !naming) return null;
  return <header className="muse-list-section-head muse-space-tile-head" data-head={head}>
    {showIcon && (onHead ? <button ref={anchor} type="button" className="muse-space-tile-icon" aria-label={`Change icon for ${title || label}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>{art}</button>
      : <span className="muse-space-tile-icon" aria-hidden="true">{art}</span>)}
    <div className="muse-list-section-names">
      {onTitle ? <InlineText className="muse-list-section-title" value={title} max={max} label={label} placeholder={placeholder} editing={naming} onDone={onNamed} onSave={onTitle} />
        : <h3 className="muse-list-section-title">{title || placeholder}</h3>}
    </div>
    {children}
    {onHead && showIcon && <GlassPopover id="space-tile-head" label={`Header for ${title || label}`} open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={340}>{open && <HeaderOptions value={{ icon, head: head === "standard" ? undefined : head }} glyph={glyph} onChange={onHead} />}</GlassPopover>}
  </header>;
}
