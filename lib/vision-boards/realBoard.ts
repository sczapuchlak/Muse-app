/**
 * A vision board made in real life: a photo of it, straightened and used as the canvas. Pure geometry and the element it
 * becomes; decoding and uploading live in components/envision/vision/realPhoto.ts.
 *
 * The result is an ordinary board: a custom canvas in the photo's own proportions and one ordinary photo, locked at the
 * bottom. Unlocking, cropping, adding space and exporting all work as they do for any other piece.
 */
import { CANVAS_LIMITS, type Asset, type BoardElement, type Canvas, type ImageElement } from "./model";

export type Point = { x: number; y: number };
/** The board's corners in the photo, as 0–1 fractions: top left, top right, bottom right, bottom left. */
export type Corners = [Point, Point, Point, Point];
export const cornerNames = ["Top left", "Top right", "Bottom right", "Bottom left"] as const;
export const fullPhoto: Corners = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Every turn goes the same way and no side collapses, so the corners still describe a board. */
export function validCorners(c: Corners): boolean {
  return c.every((p, i) => {
    const q = c[(i + 1) % 4], r = c[(i + 2) % 4];
    return (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x) > 0.005;
  });
}
/** Moves one corner, kept inside the photo. A move that would cross or flatten the board is ignored. */
export function moveCorner(c: Corners, i: number, to: Point): Corners {
  const next = c.map((p, k) => (k === i ? { x: clamp(to.x), y: clamp(to.y) } : p)) as Corners;
  return validCorners(next) ? next : c;
}
/** The same corners after the photo is turned a quarter clockwise. */
export function turnCorners(c: Corners): Corners {
  const t = c.map((p) => ({ x: 1 - p.y, y: p.x }));
  return [t[3], t[0], t[1], t[2]];
}

/** Pixel size of the straightened board: its longer opposite sides, within `max`. */
export function flatSize(c: Corners, photo: { width: number; height: number }, max: number): { width: number; height: number } {
  const side = (a: Point, b: Point) => Math.hypot((a.x - b.x) * photo.width, (a.y - b.y) * photo.height);
  const w = Math.max(side(c[0], c[1]), side(c[3], c[2])), h = Math.max(side(c[0], c[3]), side(c[1], c[2])), k = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}
/** Maps a point of the flat board (0–1) to the photo (0–1): the perspective of a flat thing seen at an angle. */
export function perspective(c: Corners): (u: number, v: number) => Point {
  const [p0, p1, p2, p3] = c, dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y;
  const sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y, det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + h * p3.x, d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + h * p3.y;
  return (u, v) => { const w = g * u + h * v + 1; return { x: (a * u + b * v + p0.x) / w, y: (d * u + e * v + p0.y) / w }; };
}
type Pixels = { data: Uint8ClampedArray; width: number; height: number };
/** Draws the board flat into `out` (RGBA), blending neighbouring pixels so edges stay smooth. */
export function flatten(src: Pixels, c: Corners, out: Pixels) {
  const at = perspective(c), { data: s, width: sw, height: sh } = src, { data: d, width, height } = out;
  for (let y = 0, o = 0; y < height; y++) for (let x = 0; x < width; x++, o += 4) {
    const p = at((x + 0.5) / width, (y + 0.5) / height);
    const px = Math.min(sw - 1, Math.max(0, p.x * sw - 0.5)), py = Math.min(sh - 1, Math.max(0, p.y * sh - 0.5));
    const x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
    const i = (y0 * sw + x0) * 4, right = x0 < sw - 1 ? 4 : 0, down = y0 < sh - 1 ? sw * 4 : 0;
    for (let k = 0; k < 4; k++) {
      const top = s[i + k] * (1 - fx) + s[i + right + k] * fx, low = s[i + down + k] * (1 - fx) + s[i + down + right + k] * fx;
      d[o + k] = top * (1 - fy) + low * fy;
    }
  }
}

/** A canvas in the photo's proportions, about the size of a preset board. */
export function canvasForPhoto(photo: { width: number; height: number }): Canvas {
  const k = Math.max(1600 / Math.max(photo.width, photo.height), CANVAS_LIMITS.min / Math.min(photo.width, photo.height));
  const size = (v: number) => Math.min(CANVAS_LIMITS.max, Math.max(CANVAS_LIMITS.min, Math.round(v * k)));
  return { w: size(photo.width), h: size(photo.height) };
}
/** The photo filling the whole canvas, locked so decorating on top never drags it. */
export function realBoardElement(id: string, image: Asset, canvas: Canvas): ImageElement {
  return { id, kind: "image", x: canvas.w / 2, y: canvas.h / 2, w: canvas.w, h: canvas.h, rotation: 0, locked: true, image, crop: { shape: "rect", zoom: 1, x: 0, y: 0 } };
}
/**
 * The locked photo under everything else, covering at least half the board. The canvas treats it like empty board (drag
 * to pan, tap to deselect, Select draws a box); Layers, double-click and right-click still reach it.
 */
export function backdropId(elements: BoardElement[], canvas: Canvas): string | undefined {
  const e = elements[0];
  return e?.kind === "image" && e.locked && e.w * e.h >= canvas.w * canvas.h * 0.5 ? e.id : undefined;
}
/**
 * Puts a real board's photo under an existing board. An earlier real-board photo is replaced. With `keep`, the other
 * pieces stay on top at the same relative spots and their own size; otherwise the photo starts the board afresh.
 */
export function placeRealBoard(elements: BoardElement[], from: Canvas, photo: ImageElement, to: Canvas, keep: boolean): BoardElement[] {
  const old = backdropId(elements, from);
  return [photo, ...(keep ? elements.filter((e) => e.id !== old).map((e) => ({ ...e, x: Math.round((e.x / from.w) * to.w), y: Math.round((e.y / from.h) * to.h) })) : [])];
}
