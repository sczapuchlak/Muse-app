"use client";
import { useRef, useState, type ReactNode } from "react";
import { EmojiGlyph, EmojiPicker } from "../EmojiPicker";
import { MuseMark, type MuseMarkIcon } from "@/components/design/MuseHeading";
import { InlineText } from "./InlineText";

/**
 * The one header every tile on a Space page shares (Dec 30, her ask): an icon tile you can change, then the name in
 * the section style. Without `onIcon`/`onTitle` (shared links) it's plain text.
 */
export function TileHead({ icon, glyph, tone, title, placeholder, label, max = 80, onIcon, onTitle, naming, onNamed, children }: {
  icon?: string; /** Muse's gradient icon, shown until an emoji is chosen. */ glyph: string; tone: number; title: string; placeholder?: string; label: string; max?: number;
  onIcon?: (icon: string) => unknown; onTitle?: (title: string) => unknown; /** Open straight into naming (from a menu). */ naming?: boolean; onNamed?: () => void; children?: ReactNode;
}) {
  const anchor = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false);
  const art = icon ? <EmojiGlyph value={icon} /> : <MuseMark icon={glyph as MuseMarkIcon} tone={tone as 1} size="sm" />;
  return <header className="muse-list-section-head muse-space-tile-head">
    {onIcon ? <button ref={anchor} type="button" className="muse-list-section-icon" data-mark={!icon || undefined} aria-label={`Change icon for ${title || label}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>{art}</button>
      : <span className="muse-list-section-icon" data-mark={!icon || undefined} aria-hidden="true">{art}</span>}
    <div className="muse-list-section-names">
      {onTitle ? <InlineText className="muse-list-section-title" value={title} max={max} label={label} placeholder={placeholder} editing={naming} onDone={onNamed} onSave={onTitle} />
        : <h3 className="muse-list-section-title">{title || placeholder}</h3>}
    </div>
    {children}
    {onIcon && <EmojiPicker open={open} anchorRef={anchor} onClose={() => setOpen(false)} onSelect={(v) => { setOpen(false); void onIcon(v); }} label={`Icon for ${title || label}`} />}
  </header>;
}
