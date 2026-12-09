import React, { useState } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop, Path } from 'react-native-svg';

/**
 * Draws a CSS background-image gradient exactly as written in Muse Web's CSS (theme previews, --tone-card-border):
 * layered linear-gradient(angle, stops…), radial-gradient(circle at x% y%, stops…) and conic-gradient(from …deg,
 * stops…), plus a trailing solid color. Stop positions and double positions (hard stops) are honoured.
 */
type StopT = { color: string; at: number };
const splitTop = (s: string) => { const out: string[] = []; let depth = 0, cur = ''; for (const ch of s) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
const COLOR = /(#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|transparent|white|black)/i;
function stopsOf(parts: string[]): StopT[] {
  const raw: { color: string; at?: number }[] = [];
  for (const p of parts) {
    const c = p.match(COLOR)?.[0]; if (!c) continue;
    const nums = [...p.replace(c, '').matchAll(/(-?[\d.]+)(%|deg)?/g)].map((m) => Number(m[1]) / (m[2] === 'deg' ? 360 : 100));
    const color = c === 'transparent' ? 'rgba(0,0,0,0)' : c;
    if (!nums.length) raw.push({ color }); else for (const n of nums) raw.push({ color, at: n });
  }
  if (!raw.length) return [];
  if (raw[0]!.at === undefined) raw[0]!.at = 0;
  if (raw[raw.length - 1]!.at === undefined) raw[raw.length - 1]!.at = 1;
  for (let i = 0; i < raw.length; i++) if (raw[i]!.at === undefined) { let j = i; while (raw[j]!.at === undefined) j++; const a = raw[i - 1]!.at!, b = raw[j]!.at!; for (let k = i; k < j; k++) raw[k]!.at = a + ((b - a) * (k - i + 1)) / (j - i + 1); }
  // CSS interpolates premultiplied, so `transparent` fades the neighbour's hue out rather than through black.
  for (let i = 0; i < raw.length; i++) if (raw[i]!.color === 'rgba(0,0,0,0)') { const n = raw.slice(i + 1).find((r) => r.color !== 'rgba(0,0,0,0)') ?? [...raw.slice(0, i)].reverse().find((r) => r.color !== 'rgba(0,0,0,0)'); if (n) { const [r, g, b] = hex(n.color); raw[i]!.color = `rgba(${r},${g},${b},0)`; } }
  let last = 0; return raw.map((r) => { last = Math.max(last, r.at!); return { color: r.color, at: Math.min(1, last) }; });
}
/** SVG stops take colour and opacity separately. */
const stopProps = (c: string) => { const [r, g, b, a] = hex(c); return { stopColor: `rgb(${r},${g},${b})`, stopOpacity: a }; };
function hex(c: string): [number, number, number, number] { return hexImpl(c); }
const hexImpl = (c: string): [number, number, number, number] => {
  const m = c.match(/^#([0-9a-f]{3,8})$/i);
  if (m) { let h = m[1]!; if (h.length <= 4) h = h.split('').map((x) => x + x).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1]; }
  const r = c.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+))?/i); return r ? [Number(r[1]), Number(r[2]), Number(r[3]), r[4] === undefined ? 1 : Number(r[4])] : [0, 0, 0, 0];
};
function colorAt(stops: StopT[], t: number) {
  const i = stops.findIndex((s) => s.at >= t); if (i <= 0) return stops[i === 0 ? 0 : stops.length - 1]!.color;
  const a = stops[i - 1]!, b = stops[i]!, f = b.at === a.at ? 1 : (t - a.at) / (b.at - a.at);
  const x = hex(a.color), y = hex(b.color); return `rgba(${x.map((v, k) => (k < 3 ? Math.round(v + (y[k]! - v) * f) : +(v + (y[k]! - v) * f).toFixed(3))).join(',')})`;
}

/** A CSS length along one axis: % of the box, px, or svh of the screen. */
const len = (t: string, box: number, vh: number) => { const n = parseFloat(t); return t.endsWith('%') ? (n / 100) * box : t.endsWith('svh') || t.endsWith('vh') ? (n / 100) * vh : n; };

function Layer({ css, w, h, id, vh }: { css: string; w: number; h: number; id: string; vh: number }) {
  const m = css.match(/^(linear|radial|conic)-gradient\((.*)\)$/s);
  if (!m) return <Rect x={0} y={0} width={w} height={h} fill={css === 'transparent' ? 'none' : css} />;
  const parts = splitTop(m[2]!);
  if (m[1] === 'linear') {
    let deg = 180; if (/deg|^to /.test(parts[0]!)) { const a = parts.shift()!; deg = a.startsWith('to ') ? ({ 'to right': 90, 'to left': 270, 'to top': 0, 'to bottom': 180 } as Record<string, number>)[a] ?? 180 : parseFloat(a); }
    const r = (deg * Math.PI) / 180, dx = Math.sin(r), dy = -Math.cos(r), half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const stops = stopsOf(parts);
    return <><Defs><LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={w / 2 - dx * half} y1={h / 2 - dy * half} x2={w / 2 + dx * half} y2={h / 2 + dy * half}>{stops.map((st, i) => <Stop key={i} offset={st.at} {...stopProps(st.color)} />)}</LinearGradient></Defs><Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} /></>;
  }
  if (m[1] === 'radial') {
    // [circle|ellipse] [rx [ry]] [at x y]; lengths in %, px or svh; no size = farthest-corner.
    const head = /^(circle|ellipse|at\s|-?[\d.]+(px|%|svh|vh))/.test(parts[0]!) ? parts.shift()! : '';
    const [shape, pos] = head.split(/\s*\bat\s+/);
    const sizes = (shape ?? '').replace(/circle|ellipse/, '').trim().split(/\s+/).filter(Boolean);
    const [px, py] = (pos ?? '50% 50%').trim().split(/\s+/);
    const cx = len(px ?? '50%', w, vh), cy = len(py ?? '50%', h, vh);
    const far = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy));
    const rx = sizes[0] ? len(sizes[0], w, vh) : far, ry = sizes[1] ? len(sizes[1], h, vh) : /circle/.test(shape ?? '') || !sizes[0] ? rx : rx;
    const stops = stopsOf(parts);
    if (rx <= 0 || ry <= 0) return null;
    return <><Defs><RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={rx} fx={cx} fy={cy} gradientTransform={ry !== rx ? `translate(${cx} ${cy}) scale(1 ${ry / rx}) translate(${-cx} ${-cy})` : undefined}>{stops.map((st, i) => <Stop key={i} offset={st.at} {...stopProps(st.color)} />)}</RadialGradient></Defs><Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} /></>;
  }
  // conic: thin wedges, colors interpolated between stops (hard stops stay hard).
  let from = 0; if (/^from /.test(parts[0]!)) from = parseFloat(parts.shift()!.slice(5));
  const stops = stopsOf(parts), cx = w / 2, cy = h / 2, R = Math.hypot(w, h), N = 120;
  return <>{Array.from({ length: N }, (_, i) => {
    const a0 = ((from + (i / N) * 360 - 90) * Math.PI) / 180, a1 = ((from + ((i + 1.2) / N) * 360 - 90) * Math.PI) / 180;
    return <Path key={i} d={`M${cx},${cy} L${cx + R * Math.cos(a0)},${cy + R * Math.sin(a0)} L${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)} Z`} fill={colorAt(stops, (i + 0.5) / N)} />;
  })}</>;
}

export function CssGradient({ css, style, children, radius = 0, vh }: { css: string; style?: StyleProp<ViewStyle>; children?: React.ReactNode; radius?: number; /** screen height for svh units */ vh?: number }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const layers = splitTop(css).reverse(); // CSS paints the first layer on top
  const uid = React.useId().replace(/[^a-z0-9]/gi, '');
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius }, style]} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size ? <Svg pointerEvents="none" width={size.w} height={size.h} style={{ position: 'absolute', top: 0, left: 0 }}>{layers.map((l, i) => <Layer key={i} css={l} w={size.w} h={size.h} vh={vh ?? size.h} id={`g${uid}${i}`} />)}</Svg> : null}
      {children}
    </View>
  );
}

/** A CSS linear-gradient as expo-linear-gradient props (exact angle and stop positions), for frequently drawn edges. */
export function linearSpec(css: string): { colors: [string, string, ...string[]]; locations: [number, number, ...number[]]; start: { x: number; y: number }; end: { x: number; y: number } } | null {
  const m = css.match(/^linear-gradient\((.*)\)$/s); if (!m) return null;
  const parts = splitTop(m[1]!); let deg = 180;
  if (/deg/.test(parts[0]!)) deg = parseFloat(parts.shift()!);
  const stops = stopsOf(parts); if (stops.length < 2) return null;
  const r = (deg * Math.PI) / 180, dx = Math.sin(r) / 2, dy = -Math.cos(r) / 2;
  return { colors: stops.map((s) => s.color) as [string, string, ...string[]], locations: stops.map((s) => s.at) as [number, number, ...number[]], start: { x: 0.5 - dx, y: 0.5 - dy }, end: { x: 0.5 + dx, y: 0.5 + dy } };
}
