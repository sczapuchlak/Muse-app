/**
 * MuseMark colours, computed exactly as app/design-language.css paints `.muse-mark` (the @supports oklch branch,
 * which every iPhone Safari takes): tone N blends chart-N into chart-(N mod 8 + 1), deepened in OKLCH so a white
 * glyph always reads.
 *   0%   oklch(from mark-a  min(l + .06, .66)  max(c, .13)  h)
 *   52%  oklch(from mark-a  min(l, .58)        max(c, .13)  h)
 *   100% oklch(from mark-b  min(l, .52)        max(c, .12)  h)
 * The gradient runs at 140deg.
 */
export type MuseTone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function hexToOklch(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => toLinear(parseInt(full.slice(i, i + 2), 16) / 255)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}

function oklchToRgb(L: number, C: number, H: number): [number, number, number] {
  const A = C * Math.cos(H), B = C * Math.sin(H);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** CSS gamut-maps out-of-range oklch by reducing chroma; do the same so hues never shift. */
function oklchToHex(L: number, C: number, H: number): string {
  const inGamut = (rgb: number[]) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  let rgb = oklchToRgb(L, C, H);
  if (!inGamut(rgb)) {
    let lo = 0, hi = C;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inGamut(oklchToRgb(L, mid, H))) lo = mid; else hi = mid; }
    rgb = oklchToRgb(L, lo, H);
  }
  return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, '0')).join('')}`;
}

const cache = new Map<string, [string, string, string]>();
export function markColors(chartA: string, chartB: string): [string, string, string] {
  const key = `${chartA}|${chartB}`;
  const hit = cache.get(key); if (hit) return hit;
  const [la, ca, ha] = hexToOklch(chartA), [lb, cb, hb] = hexToOklch(chartB);
  const out: [string, string, string] = [
    oklchToHex(Math.min(la + 0.06, 0.66), Math.max(ca, 0.13), ha),
    oklchToHex(Math.min(la, 0.58), Math.max(ca, 0.13), ha),
    oklchToHex(Math.min(lb, 0.52), Math.max(cb, 0.12), hb),
  ];
  cache.set(key, out);
  return out;
}

/** 140deg as expo-linear-gradient start/end points. */
export const MARK_START = { x: 0.18, y: 0.12 }, MARK_END = { x: 0.82, y: 0.88 };
export const MARK_LOCATIONS = [0, 0.52, 1] as const;

/** CSS `oklch(from <hex> …)`: change lightness/chroma of a colour in OKLCH and return hex (gamut-mapped like the browser). */
export function oklchAdjust(hex: string, f: (l: number, c: number) => [number, number]): string {
  // Opaque rgb()/rgba() (e.g. from mixColor) are accepted too.
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(hex);
  if (m) hex = `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const [l, c, h] = hexToOklch(hex), [nl, nc] = f(l, c);
  return oklchToHex(nl, nc, h);
}
