import React from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import type { Aspiration } from '@/lib/aspirations/models';
import type { Progress } from '@/lib/aspirations/progress';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { mixColor } from '@native/components/MusePrimitives';
import { fonts } from '@native/theme/tokens';

/** The theme's chart ink for a Muse tone (1–8), as the web's --chart-N. */
export function useTone() {
  const { theme } = useTheme();
  const c = theme.c as unknown as Record<string, string>;
  return (tone: number) => c[`chart${((tone - 1) % 8) + 1}`] ?? theme.c.primary;
}

const fmt = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(n);
/** components/envision/aspirations/parts.tsx: words for where an aspiration stands, honest about what is unknown. */
export function progressText(a: Pick<Aspiration, 'progressKind' | 'status' | 'unit'>, p: Progress) {
  if (!p.available) return p.note ?? 'Not available right now';
  if (a.progressKind === 'binary') return a.status === 'completed' ? 'Done' : 'Not yet';
  if (a.progressKind === 'manual') return `${Math.round(p.percent ?? 0)}% done`;
  if (a.progressKind === 'milestones') return p.target ? `${p.current} of ${p.target} ${p.unit}` : p.note ?? 'No milestones yet';
  if (p.current === null) return p.target ? `0 of ${fmt(p.target)}${p.unit ? ` ${p.unit}` : ''}` : 'No progress recorded yet';
  return `${fmt(p.current)}${p.target ? ` of ${fmt(p.target)}` : ''}${p.unit ? ` ${p.unit}` : ''}`;
}
/** A short name for an aspiration's period: "2026", "Q4 2026", "November 2026", or its dates. */
export function periodLabel(a: Pick<Aspiration, 'timeframe' | 'startDate' | 'targetDate'>) {
  const d = a.targetDate ?? a.startDate, y = d.slice(0, 4), m = Number(d.slice(5, 7));
  if (a.timeframe === 'year') return y;
  if (a.timeframe === 'quarter') return `Q${Math.ceil(m / 3)} ${y}`;
  if (a.timeframe === 'month') return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d.slice(0, 7)}-15T12:00:00Z`));
  return a.targetDate ? `${a.startDate} – ${a.targetDate}` : `From ${a.startDate}`;
}
/** The ring on an opened aspiration (.muse-aspiration-ring), in its accent. */
export function ProgressRing({ percent, accent, size = 64 }: { percent: number | null; accent?: string | null; size?: number }) {
  const { theme } = useTheme();
  const color = accent === 'secondary' ? theme.c.secondary : accent === 'pop' ? theme.c.pop : accent === 'warm' ? theme.c.warm : accent === 'info' ? theme.c.info : theme.c.primary;
  const r = 26, c = 2 * Math.PI * r, v = percent ?? 0;
  return (
    <View accessibilityRole="image" accessibilityLabel={percent === null ? 'Progress unknown' : `${Math.round(v)}% complete`} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={32} cy={32} r={r} stroke={withAlpha(theme.c.text, 0.12)} strokeWidth={6} fill="none" />
        <Circle cx={32} cy={32} r={r} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
      </Svg>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{percent === null ? '—' : `${Math.round(v)}%`}</Text>
    </View>
  );
}

/** A small star that says where it stands: open, resting, or achieved (gold). */
const starPath = 'M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5Z';
export function StatusStar({ status, mark }: { status: Aspiration['status']; mark: string }) {
  const { theme } = useTheme();
  const warm = theme.c.warm, done = status === 'completed', resting = status === 'paused' || status === 'discontinued' || status === 'archived';
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? withAlpha(warm, 0.3) : withAlpha(mark, 0.14) }}>
      <Svg width={15} height={15} viewBox="0 0 24 24"><Path d={starPath} fill={done ? warm : status === 'active' ? withAlpha(mark, 0.35) : 'none'} stroke={done ? warm : resting ? theme.c.muted : mark} strokeWidth={1.8} strokeDasharray={resting ? '3 2' : undefined} /></Svg>
    </View>
  );
}

// ── The constellation (AtlasConstellation.tsx) ─────────────────────────────────────────────────────────────────
export const starPoints: [number, number][] = [[7, 36], [17, 17], [28, 38], [38, 12], [49, 31], [58, 9], [67, 40], [77, 20], [86, 44], [94, 15]];
const threads: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [7, 9], [2, 4], [4, 6]];
const webPoints: [number, number][] = [[58, 30], [73, 19], [84, 36], [92, 10], [107, 25], [120, 6], [130, 33], [141, 18], [156, 38], [169, 8]];
const webAbove = [false, true, false, true, false, true, false, true, false, true];
const webThreads: [number, number][] = [[0, 1], [1, 3], [3, 5], [5, 7], [7, 9], [1, 2], [3, 4], [4, 6], [7, 8], [4, 7]];
const webDust: [number, number, number][] = [[4, 34, 0.55], [11, 16, 0.8], [24, 36, 0.6], [33, 24, 0.75], [44, 38, 0.55], [66, 6, 0.6]];
const webDustThreads: [[number, number], [number, number]][] = [[[4, 34], [11, 16]], [[11, 16], [24, 36]], [[24, 36], [33, 24]], [[33, 24], [44, 38]], [[44, 38], [58, 30]], [[73, 19], [66, 6]]];
export type StarState = { id: string; label: string; count: number; achieved: number; tone: number };
const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r * 1.6}C${x + r * 0.18} ${y - r * 0.3} ${x + r * 0.3} ${y - r * 0.18} ${x + r * 1.6} ${y}C${x + r * 0.3} ${y + r * 0.18} ${x + r * 0.18} ${y + r * 0.3} ${x} ${y + r * 1.6}C${x - r * 0.18} ${y + r * 0.3} ${x - r * 0.3} ${y + r * 0.18} ${x - r * 1.6} ${y}C${x - r * 0.3} ${y - r * 0.18} ${x - r * 0.18} ${y - r * 0.3} ${x} ${y - r * 1.6}Z`;

/** The web's oklch(from star clamp(.62,l,.8) max(c,.21) h): the area's own hue at its most vivid, eased back until the screen can show it. */
export function vivid(hex: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim()); if (!m) return hex;
  const n = parseInt(m[1]!, 16), lin = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = [lin(n >> 16), lin((n >> 8) & 255), lin(n & 255)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), q = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = Math.min(0.8, Math.max(0.62, 0.2104542553 * l + 0.793617785 * q - 0.0040720468 * s)), A = 1.9779984951 * l - 2.428592205 * q + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * q - 0.808675766 * s;
  const hue = Math.atan2(B, A), out = (C: number) => {
    const a2 = C * Math.cos(hue), b2 = C * Math.sin(hue), x = (L + 0.3963377774 * a2 + 0.2158037573 * b2) ** 3, y = (L - 0.1055613458 * a2 - 0.0638541728 * b2) ** 3, z = (L - 0.0894841775 * a2 - 1.291485548 * b2) ** 3;
    return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
  };
  let C = Math.max(0.21, Math.hypot(A, B)), rgb = out(C);
  while (C > 0.02 && rgb.some((v) => v < -0.002 || v > 1.002)) rgb = out(C -= 0.005);
  return `#${rgb.map((v) => { const x = Math.min(1, Math.max(0, v)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); }).join('')}`;
}
/** One star per Life Area: grows with its aspirations, turns golden once one is achieved; threads light between lit areas. */
export function AtlasConstellation({ stars, labelled, web, width }: { stars: StarState[]; labelled?: boolean; web?: boolean; width: number }) {
  const { theme } = useTheme();
  const tone = useTone();
  const points = web ? webPoints : starPoints, lines = web ? webThreads : threads, mid = web ? 23 : 28, size = web ? 1.45 : 1;
  const vw = web ? 180 : 100, vh = web ? 46 : 56;
  const lit = (i: number) => (stars[i]?.count ?? 0) > 0;
  const fg = theme.c.text, faint = mixColor(fg, 0.16), litLine = mixColor(theme.c.primary, 0.7, fg);
  return (
    <Svg width={width} height={(width * vh) / vw} viewBox={`0 0 ${vw} ${vh}`} accessibilityLabel={labelled ? `Your Level 10 Life: ${stars.filter((s) => s.count).map((s) => `${s.label}, ${s.count}`).join('; ') || 'no aspirations yet'}` : undefined}>
      <Defs>{stars.map((s, i) => { const halo = web ? vivid(tone(s.tone)) : s.achieved ? theme.c.warm : tone(s.tone); return <RadialGradient key={i} id={`h${i}`}><Stop offset="0" stopColor={halo} stopOpacity={web ? 0.6 : 0.55} /><Stop offset="1" stopColor={halo} stopOpacity={0} /></RadialGradient>; })}</Defs>
      {web ? webDustThreads.map(([p1, p2], k) => <Line key={`dt${k}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={faint} strokeWidth={0.22} strokeDasharray="0.6 0.9" />) : null}
      {web ? webDust.map(([x, y, r], k) => <Path key={`d${k}`} d={sparkle(x, y, r)} fill={mixColor(fg, 0.5)} />) : null}
      {lines.filter(([a, b]) => a < stars.length && b < stars.length).map(([a, b], k) => {
        const on = lit(a) && lit(b);
        return <Line key={k} x1={points[a]![0]} y1={points[a]![1]} x2={points[b]![0]} y2={points[b]![1]} stroke={on ? litLine : faint} strokeWidth={on ? 0.32 : 0.22} strokeDasharray={on ? undefined : '0.6 0.9'} opacity={on ? 0.75 : 1} />;
      })}
      {stars.map((s, i) => {
        const p = points[i % points.length]!, r = (s.count ? Math.min(2.6, 1.15 + Math.sqrt(s.count) * 0.5) : web ? 1.1 : 0.85) * size;
        const ink = web ? vivid(tone(s.tone)) : tone(s.tone), fill = web ? ink : s.achieved ? theme.c.warm : s.count ? ink : mixColor(ink, 0.38, mixColor(fg, 0.14));
        return (
          <G key={s.id} transform={`translate(${p[0]} ${p[1]})`}>
            {web || s.count > 0 ? <Circle r={r * 3.4} fill={`url(#h${i})`} /> : null}
            <Path d={sparkle(0, 0, r)} fill={fill} />
            {labelled ? <SvgText y={web ? (webAbove[i % webAbove.length] ? -r * 2.1 - 1.2 : r * 2.1 + 3) : p[1] > mid ? -r * 2.1 - 1.6 : r * 2.1 + 3.2} textAnchor="middle" fontSize={web ? 3.1 : 2.3} fontFamily={fonts.ui} letterSpacing={0.1} fill={s.count ? fg : theme.c.muted}>{s.label}</SvgText> : null}
          </G>
        );
      })}
    </Svg>
  );
}

/** EntryCarousel: one row of cards that scrolls sideways and snaps, sized to show the next card's edge. */
export function Carousel<T>({ items, itemKey, render, minWidth = 200 }: { items: T[]; itemKey: (t: T) => string; render: (t: T) => React.ReactNode; minWidth?: number }) {
  const { width } = useWindowDimensions();
  const w = Math.min(Math.max(minWidth, (width - 24) * 0.62), width - 60);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + 8} decelerationRate="fast" contentContainerStyle={{ gap: 8, paddingRight: 8 }} style={{ marginHorizontal: -2, flexGrow: 0 }}>
      {items.map((t) => <View key={itemKey(t)} style={{ width: w }}>{render(t)}</View>)}
    </ScrollView>
  );
}
