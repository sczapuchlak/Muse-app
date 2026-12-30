/**
 * Pictures for spaces (Dec 30). The first four are Stephanie's own cover art; the others were made for the other starters. All are bundled files, never a remote address. A space keeps
 * only the picture's name in `scene`, so its owner can still swap it for a photo, a drawn scene or a colour. Pure.
 */
export const spaceArt: { id: string; label: string }[] = [
  { id: "year-ahead", label: "Neon muse" }, { id: "coven", label: "Pink moon" }, { id: "apartment", label: "Disco ball" }, { id: "voyage", label: "Tropical sunset" }, { id: "atelier", label: "Studio" },
  { id: "suitcase", label: "Packed" }, { id: "market", label: "Market" }, { id: "sparkle-clean", label: "Fresh" }, { id: "ribbons", label: "Ribbons" }, { id: "list-paper", label: "Paper" }];
/** Where to look when a wide header crops a picture (percent from the top). */
const ART_FOCUS: Record<string, number> = { "year-ahead": 20, coven: 24, apartment: 44, voyage: 40 };
export const artFocus = (scene: string) => ART_FOCUS[scene] ?? 50;
export const isArt = (scene: string | null | undefined) => spaceArt.some((a) => a.id === scene);
export const artSrc = (scene: string, wide?: boolean) => isArt(scene) ? `/space-art/${scene}${wide ? "" : "-s"}.webp` : null;
/** Spaces with no picture chosen yet are met by name, so a coven never opens on someone else's hills. */
export const artForName = (title: string) => /\bcoven\b/i.test(title) ? "coven" : /\b(apartment|declutter|clean ?up|home organi[sz]|glow[- ]?up)\b/i.test(title) ? "apartment" : /\bthe year ahead\b/i.test(title) ? "year-ahead" : /\btravel edit\b/i.test(title) ? "voyage" : null;
