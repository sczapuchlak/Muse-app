"use client";
import { useEffect, useRef, type ReactNode } from "react";
import "./MuseCanvas.css";

/**
 * The page's one calm sheet: theme background → page title → this sheet → its tabs → a hairline → the content. It goes right
 * after the page header; the title and its line stay outside, on the background. Pass the section's tab row as `nav` (any of
 * Muse's tab rows: they all take the same underlined look here), and `tools` for controls that share the tabs' line.
 * Popovers, sheets and dragging work as they do on the page: the sheet never scrolls, clips or transforms its content.
 * `top` makes it a compact panel at the head of the page instead (Rituals): tabs and one summary, no taller than they are, with
 * the page's own cards loose on the background after it.
 */
export function MuseCanvas({ nav, tools, children, top, className = "" }: { nav?: ReactNode; tools?: ReactNode; children?: ReactNode; top?: boolean; className?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  // On a phone the row scrolls sideways; the open tab is always brought into view, without moving the page itself.
  useEffect(() => {
    const on = bar.current?.querySelector<HTMLElement>("[aria-current=page],[aria-pressed=true],[aria-selected=true]"), row = on?.parentElement;
    if (!on || !row || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  });
  return <div className={`muse-canvas ${top ? "muse-canvas-top " : ""}${className}`.trim()} data-tabs={nav ? "" : undefined}>
    {nav && <div ref={bar} className="muse-canvas-bar">{nav}{tools}</div>}
    {children}
  </div>;
}
