"use client";
import { useLayoutEffect, type RefObject } from "react";

/**
 * Dec 30 (her ask): a Space's tiles and sections pack like a masonry wall. Each one drops into the highest free spot in
 * its column, so a short tile never leaves a gap beside a tall one; full-width tiles still run across the page and the
 * order stays the person's own (left to right, top to bottom). The grid gets tiny 4px rows and every child spans as
 * many as its own height needs. Nothing is set until it is measured, so the page never shows overlapping tiles.
 */
const UNIT = 4;
export function useMasonry(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let frame = 0;
    const layout = () => {
      frame = 0;
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      for (const kid of Array.from(el.children) as HTMLElement[]) {
        const h = kid.getBoundingClientRect().height;
        kid.style.gridRowEnd = h ? `span ${Math.max(1, Math.ceil((h + gap) / UNIT))}` : "";
      }
      el.dataset.masonry = "";
    };
    const soon = () => { if (!frame) frame = requestAnimationFrame(layout); };
    const sizes = new ResizeObserver(soon);
    const watch = () => { sizes.disconnect(); for (const kid of Array.from(el.children)) sizes.observe(kid); soon(); };
    const kids = new MutationObserver(watch);
    kids.observe(el, { childList: true });
    layout(); watch();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      sizes.disconnect(); kids.disconnect();
      delete el.dataset.masonry;
      for (const kid of Array.from(el.children) as HTMLElement[]) kid.style.gridRowEnd = "";
    };
  }, [ref, enabled]);
}
