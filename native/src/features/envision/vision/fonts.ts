import { useEffect, useState } from 'react';
import * as Font from 'expo-font';
import { catalogFont, nearestWeight } from '@/lib/vision-boards/fonts';
import type { TextElement } from '@/lib/vision-boards/model';
import { fonts } from '@native/theme/tokens';

/**
 * Native counterpart of lib/vision-boards/fonts.ts loading: a board's catalog family (a Google Font) is fetched the
 * first time a board shows it, at the one weight/style it uses, and registered with expo-font under its own name.
 * Until it arrives (or offline) the text draws in Muse's own face for that category, as the web's CSS fallback does.
 */
const loading = new Map<string, Promise<string | null>>();
const ready = new Set<string>();
const keyOf = (family: string, weight: number, italic: boolean) => `MuseBoard_${family.replace(/[^A-Za-z0-9]/g, "")}_${weight}${italic ? "i" : ""}`;

async function load(family: string, weight: number, italic: boolean): Promise<string | null> {
  const f = catalogFont(family), w = nearestWeight(f, weight), it = italic && !!f?.italic, name = keyOf(family, w, it);
  if (ready.has(name) || Font.isLoaded(name)) { ready.add(name); return name; }
  const hit = loading.get(name); if (hit) return hit;
  const job = (async () => {
    const axes = f?.italic ? `:ital,wght@${it ? 1 : 0},${w}` : w !== 400 ? `:wght@${w}` : '';
    const css = await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}${axes}&display=swap`).then((r) => r.ok ? r.text() : '');
    // Browsers get one block per subset; prefer Latin. Native clients get a single TrueType block.
    const blocks = css.split('@font-face').slice(1), block = blocks.find((b) => b.includes('U+0000-00FF')) ?? blocks[0];
    const url = block?.match(/url\(([^)]+)\)/)?.[1];
    if (!url) return null;
    await Font.loadAsync({ [name]: url });
    ready.add(name);
    return name;
  })().catch(() => null);
  loading.set(name, job);
  return job;
}

/** Muse's own faces for a text element without a catalog family (Editorial, Clean, Label), as the web's CSS variables. */
export function presetFamily(e: Pick<TextElement, 'font' | 'bold' | 'italic' | 'weight'>): string {
  const w = e.weight ?? (e.bold || e.font === 'label' ? 700 : e.font === 'editorial' ? 400 : 500);
  if (e.font === 'editorial') return e.italic ? (w >= 500 ? fonts.display : fonts.editorialItalic) : w >= 600 ? fonts.editorialNumeric : w >= 500 ? fonts.editorial : fonts.editorial;
  return w >= 700 ? fonts.uiBold : w >= 600 ? fonts.uiSemibold : w >= 500 ? fonts.uiMedium : fonts.ui;
}
/** What the category falls back to while a catalog family loads. */
function fallbackFor(family: string, weight: number, italic: boolean): string {
  const cat = catalogFont(family)?.category ?? 'sans';
  if (cat === 'serif' || cat === 'display' && /serif|display|garamond|playfair|cinzel|bodoni/i.test(family)) return italic ? fonts.editorialItalic : weight >= 600 ? fonts.editorialNumeric : fonts.editorial;
  if (cat === 'script' || cat === 'handwriting') return fonts.editorialItalic;
  return weight >= 700 ? fonts.uiBold : weight >= 600 ? fonts.uiSemibold : weight >= 500 ? fonts.uiMedium : fonts.ui;
}
/** The font family a text element draws in right now; re-renders once its catalog family has loaded. */
export function useBoardFont(e: Pick<TextElement, 'family' | 'font' | 'bold' | 'italic' | 'weight'>): string {
  const weight = e.family ? nearestWeight(catalogFont(e.family), e.weight ?? (e.bold ? 700 : 400)) : 0, italic = !!e.italic;
  const initial = e.family ? (ready.has(keyOf(e.family, weight, italic && !!catalogFont(e.family)?.italic)) ? keyOf(e.family, weight, italic && !!catalogFont(e.family)?.italic) : null) : null;
  const [name, setName] = useState<string | null>(initial);
  useEffect(() => {
    let live = true;
    if (e.family) void load(e.family, weight, italic).then((n) => { if (live && n) setName(n); });
    return () => { live = false; };
  }, [e.family, weight, italic]);
  if (!e.family) return presetFamily(e);
  return name ?? fallbackFor(e.family, weight, italic);
}
