"use client";
import { useRef, useState } from "react";
import { MuseMark, type MuseMarkIcon } from "@/components/design/MuseHeading";
import { MaterialArt } from "@/components/envision/compass/stories/MaterialArt";
import { categoryLooks, materialLooks } from "@/lib/inner-compass/material-art";
import { cardIcons } from "@/lib/lists/blocks";
import { EmojiPicker } from "../EmojiPicker";
import { MuseIcon } from "../MuseIcon";

type Tone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
/** The card's icon: a Muse icon (gradient tile), an emoji (on its own soft tile), or none. */
export function CardIcon({ icon, tone, size = "sm" }: { icon: string; tone: number; size?: "sm" | "md" }) {
  if (icon === "none") return null;
  if ((cardIcons as readonly string[]).includes(icon)) return <MuseMark icon={icon as MuseMarkIcon} tone={tone as Tone} size={size} />;
  if (icon.startsWith("art:")) { const [, key, cat] = icon.split(":"); return <span className="muse-space-emoji" data-size={size} data-art aria-hidden="true"><MaterialArt refKey={key || undefined} category={cat || undefined} size={size === "md" ? 40 : 32} className="muse-space-art" /></span>; }
  return <span className="muse-space-emoji" data-size={size} aria-hidden="true">{icon}</span>;
}

/** Drawn illustrations any card can use as its icon (crystals, herbs, candles, keepsakes…), from Muse's illustration library. */
const artName = (k: string) => k.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const artIcons = [...Object.keys(materialLooks).map((k) => ({ id: `art:${k}:`, label: artName(k) })),
  ...Object.keys(categoryLooks).filter((c) => c !== "other").map((c) => ({ id: `art::${c}`, label: artName(c) }))];
/** Choose an icon: a Muse icon, an illustration, an emoji or none. Cards and tile headers share it. */
export function IconChooser({ icon, onIcon, open }: { icon: string; onIcon: (icon: string) => void; /** Show the icons straight away. */ open?: boolean }) {
  const [picking, setPicking] = useState(!!open), [emoji, setEmoji] = useState(false), emojiAnchor = useRef<HTMLButtonElement>(null);
  const pick = (v: string) => { onIcon(v); if (!open) setPicking(false); };
  return <>
    <div className="muse-space-field"><span>Icon</span>
      <span className="muse-space-icon-row">
        <button type="button" className="muse-space-icon-pick" aria-expanded={picking} aria-label="Choose a Muse icon" onClick={() => setPicking((v) => !v)}>{icon === "none" ? <span className="muse-space-icon-none">None</span> : <CardIcon icon={icon} tone={3} />}<MuseIcon name="chevron" size={12} /></button>
        <button ref={emojiAnchor} type="button" className="muse-button button-ghost muse-space-emoji-pick" aria-label="Use an emoji" onClick={() => setEmoji(true)}>😊 Emoji</button>
        <button type="button" className="text-button" aria-pressed={icon === "none"} onClick={() => onIcon("none")}>No icon</button>
      </span></div>
    {picking && <div className="muse-space-icon-grid" role="group" aria-label="Icons">{cardIcons.map((i) => <button key={i} type="button" aria-pressed={icon === i} aria-label={i} onClick={() => pick(i)}><MuseMark icon={i as MuseMarkIcon} tone={((cardIcons.indexOf(i) % 8) + 1) as Tone} size="sm" /></button>)}
      <span className="muse-space-icon-grid-label">Illustrations</span>
      {artIcons.map(({ id, label }) => <button key={id} type="button" aria-pressed={icon === id} aria-label={label} title={label} onClick={() => pick(id)}><CardIcon icon={id} tone={3} /></button>)}</div>}
    <EmojiPicker open={emoji} anchorRef={emojiAnchor} onClose={() => setEmoji(false)} onSelect={(e) => { setEmoji(false); if (e) onIcon(e); }} label="Choose an emoji" />
  </>;
}
