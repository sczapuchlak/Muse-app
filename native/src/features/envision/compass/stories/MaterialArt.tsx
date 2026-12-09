import React, { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { materialLook, type ArtLook } from '@/lib/inner-compass/material-art';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';

const PEBBLE = "M9 27c0-9.5 7-16 15.5-16S39 17.5 39 26s-6.5 13-15 13S9 36 9 27Z";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The drawing for one look, in a 48×48 box. `g` holds this instance's gradient ids. */
function draw(look: ArtLook, g: { fill: string; lin: string; clip: string }): React.ReactNode {
  const { light, dark, accent } = look, a = accent ?? dark, shine = <Ellipse cx="18.5" cy="19.5" rx="5.5" ry="3" fill="#fff" opacity="0.45" transform="rotate(-25 18.5 19.5)" />;
  const stem = (d: string) => <Path d={d} fill="none" stroke={dark} strokeWidth="1.6" strokeLinecap="round" />;
  switch (look.shape) {
    case "tumbled": return <><Path d={PEBBLE} fill={`url(#${g.fill})`} />{accent && <Path d="M13 30c6-3 15-3 23 1" fill="none" stroke={accent} strokeWidth="2" opacity="0.45" />}{shine}</>;
    case "banded": return <><ClipPath id={g.clip}><Path d={PEBBLE} /></ClipPath><Path d={PEBBLE} fill={`url(#${g.fill})`} />
      <G clipPath={`url(#${g.clip})`} fill="none" stroke={a} strokeWidth="2.2" opacity="0.6">{[16, 22, 28, 34].map((y, i) => <Path key={y} d={`M6 ${y + i}c10-${4 + i} 24-${2 + i} 36 ${1 + i}`} />)}</G>{shine}</>;
    case "flecked": return <><Path d={PEBBLE} fill={`url(#${g.fill})`} />{[[17, 26], [24, 20], [30, 29], [21, 33], [33, 22], [27, 34], [14, 21]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={i % 3 ? 1.1 : 1.6} fill={a} opacity="0.9" />)}{shine}</>;
    case "point": case "clear": return <G opacity={look.shape === "clear" ? .85 : 1}>
      <Path d="M15 41V15l9-10 9 10v26Z" fill={`url(#${g.lin})`} stroke={dark} strokeWidth="0.8" strokeLinejoin="round" />
      <Path d="M15 15l9-10 9 10-9 4Z" fill="#fff" opacity="0.35" /><Path d="M24 19v22" stroke="#fff" strokeWidth="1" opacity="0.5" /><Path d="M18 22v15" stroke="#fff" strokeWidth="1.4" opacity="0.35" strokeLinecap="round" /></G>;
    case "sphere": return <><Circle cx="24" cy="25" r="14" fill={`url(#${g.fill})`} /><Ellipse cx="19" cy="19" rx="5" ry="3.2" fill="#fff" opacity="0.55" transform="rotate(-30 19 19)" /></>;
    case "chunk": return <><Path d="M11 24l8-12 13 1 6 12-7 13H17Z" fill={`url(#${g.lin})`} stroke={dark} strokeWidth="0.8" strokeLinejoin="round" />
      <Path d="M19 12l5 11 14 2M24 23l-7 15M24 23l7 15M11 24l13-1" fill="none" stroke="#fff" strokeWidth="0.8" opacity="0.45" /></>;
    case "leaf": return <><Path d="M24 43C11 34 9 17 24 5c15 12 13 29 0 38Z" fill={`url(#${g.lin})`} />{stem("M24 44V9")}{[14, 20, 26, 32].map((y) => <Path key={y} d={`M24 ${y + 4}l-6-4M24 ${y + 4}l6-4`} stroke={dark} strokeWidth="1" opacity="0.5" strokeLinecap="round" />)}{accent && <><Circle cx="35" cy="10" r="2.6" fill={accent} /><Circle cx="38.5" cy="14" r="2.2" fill={accent} /></>}</>;
    case "sprig": return <>{stem("M24 44C24 30 23 18 25 5")}{range(8).map((i) => { const y = 9 + i * 4.2; return <G key={i} stroke={light} strokeWidth="2.4" strokeLinecap="round"><Path d={`M24.5 ${y}l-7 3`} /><Path d={`M24.5 ${y + 2}l7 3`} /></G>; })}
      {accent && [[19, 12], [30, 18], [18, 25], [31, 31]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r="2" fill={accent} />)}</>;
    case "spike": return <>{stem("M24 44V12")}<Path d="M24 34l-6-5M24 30l6-5" stroke="#6f9a5a" strokeWidth="1.6" strokeLinecap="round" />{range(7).map((i) => <Ellipse key={i} cx={i % 2 ? 26.5 : 21.5} cy={6 + i * 3.2} rx="3" ry="2.2" fill={i % 2 ? light : dark} />)}</>;
    case "flower": return <><G transform="translate(24 23)">{range(8).map((i) => <Ellipse key={i} cx="0" cy="-10" rx="5" ry="9" fill={light} stroke={dark} strokeWidth="0.6" strokeOpacity="0.5" transform={`rotate(${i * 45})`} />)}</G><Circle cx="24" cy="23" r="6.5" fill={dark} />{stem("M24 30v14")}</>;
    case "cluster": return <>{stem("M24 44V24")}<Path d="M24 26l-8-6M24 26l8-6M24 26v-6" stroke="#6f9a5a" strokeWidth="1.2" />{[[16, 16], [21, 12], [27, 12], [32, 16], [18, 21], [24, 17], [30, 21], [24, 9], [13, 20], [35, 20]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r="3.2" fill={light} stroke={dark} strokeWidth="0.7" />)}</>;
    case "stick": return <>{[0, 7].map((o) => <G key={o} transform={`rotate(-35 24 24) translate(${o - 3} 0)`}><Rect x="17" y="7" width="7" height="34" rx="3" fill={`url(#${g.lin})`} /><Ellipse cx="20.5" cy="8" rx="3.5" ry="1.8" fill={dark} /><Path d="M20.5 8m-1.6 0a1.6 1 0 1 0 3.2 0" fill="none" stroke={light} strokeWidth="0.8" /></G>)}</>;
    case "star": return <><G transform="translate(24 24)">{range(8).map((i) => <Path key={i} d="M0 0L-4 -6 0 -17 4 -6Z" fill={`url(#${g.lin})`} stroke={dark} strokeWidth="0.6" transform={`rotate(${i * 45})`} />)}</G>{range(8).map((i) => <Circle key={i} cx={24 + 8 * Math.sin(i * Math.PI / 4)} cy={24 - 8 * Math.cos(i * Math.PI / 4)} r="1.6" fill="#f3c98f" />)}<Circle cx="24" cy="24" r="2.2" fill={dark} /></>;
    case "bud": return <><Rect x="21.5" y="20" width="5" height="23" rx="2.5" fill={`url(#${g.lin})`} /><Path d="M17 20l7-6 7 6-7 3Z" fill={dark} /><Circle cx="24" cy="12" r="5.5" fill={light} stroke={dark} strokeWidth="0.8" /></>;
    case "root": return <><Path d="M8 28c2-6 8-7 12-5 1-6 7-9 11-6 4-3 10 0 9 6 3 3 1 9-4 9-2 4-9 5-12 1-5 3-12 1-12-3-3 0-5-1-4-2Z" fill={`url(#${g.lin})`} stroke={dark} strokeWidth="0.8" /><Path d="M15 27c4 1 9 1 13-1M30 20c1 3 1 6-1 9" fill="none" stroke={dark} strokeWidth="0.8" opacity="0.5" /></>;
    case "peel": return <><Path d="M10 30c2-10 12-16 22-12 8 3 8 13 1 16-6 2-11-3-8-8" fill="none" stroke={light} strokeWidth="6" strokeLinecap="round" /><Path d="M10 30c2-10 12-16 22-12 8 3 8 13 1 16-6 2-11-3-8-8" fill="none" stroke={dark} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" transform="translate(1 2)" /></>;
    case "grass": return <>{[[-9, 6], [-4, 3], [0, 0], [4, 4], [9, 7]].map(([dx, top], i) => <Path key={i} d={`M24 44C${24 + dx / 3} 30 ${24 + dx} 18 ${24 + dx * 1.4} ${5 + top}`} fill="none" stroke={i % 2 ? dark : light} strokeWidth="3" strokeLinecap="round" />)}</>;
    case "grains": return <>{[[16, 30], [22, 26], [28, 31], [33, 25], [19, 36], [26, 37], [31, 35], [24, 20], [14, 24]].map(([x, y], i) => <Rect key={i} x={x - 2.6} y={y - 2.6} width="5.2" height="5.2" rx="1" fill={light} stroke={dark} strokeWidth="0.8" transform={`rotate(${i * 23} ${x} ${y})`} />)}</>;
    case "candle": return <><Rect x="16" y="18" width="16" height="25" rx="2" fill={`url(#${g.lin})`} /><Path d="M16 22h16" stroke={dark} strokeWidth="0.8" opacity="0.4" /><Path d="M24 18v-3" stroke="#3a2a1a" strokeWidth="1.2" /><Path d="M24 4c4 5 4 9 0 11-4-2-4-6 0-11Z" fill="#ffb627" /><Path d="M24 8c2 3 2 5 0 6-2-1-2-3 0-6Z" fill="#fff4c2" /></>;
    case "feather": return <><Path d="M12 42C14 26 24 10 38 6c-2 14-12 28-26 36Z" fill={`url(#${g.lin})`} /><Path d="M10 44C18 32 27 18 36 8" fill="none" stroke={dark} strokeWidth="1.4" strokeLinecap="round" />{[14, 20, 26, 32].map((y) => <Path key={y} d={`M${40 - y} ${y}l7 2`} stroke={dark} strokeWidth="0.7" opacity="0.5" />)}</>;
    case "shell": return <><Path d="M24 41L8 20c4-9 28-9 32 0Z" fill={`url(#${g.lin})`} stroke={dark} strokeWidth="0.8" strokeLinejoin="round" />{[-12, -6, 0, 6, 12].map((dx) => <Path key={dx} d={`M24 41L${24 + dx * 1.2} ${15 + Math.abs(dx) / 3}`} stroke={dark} strokeWidth="0.8" opacity="0.55" />)}<Path d="M19 41h10l-2 3h-6Z" fill={dark} /></>;
    case "scroll": return <><Rect x="11" y="12" width="26" height="24" rx="2" fill={`url(#${g.lin})`} /><Rect x="9" y="9" width="30" height="5" rx="2.5" fill={dark} /><Rect x="9" y="34" width="30" height="5" rx="2.5" fill={dark} />{[19, 23, 27].map((y) => <Path key={y} d={`M16 ${y}h16`} stroke={dark} strokeWidth="1" opacity="0.5" />)}</>;
    case "heart": return <><Path d="M24 40C10 30 8 22 11 16c3-6 11-6 13 0 2-6 10-6 13 0 3 6 1 14-13 24Z" fill={`url(#${g.lin})`} />{shine}</>;
    case "brush": return <><Rect x="21" y="16" width="6" height="28" rx="3" fill={dark} transform="rotate(20 24 30)" /><Path d="M20 4c6 2 9 7 8 13l-7-1c-1-4-2-8-1-12Z" fill={light} transform="rotate(20 24 30)" /><Circle cx="35" cy="34" r="4" fill={look.accent ?? light} /></>;
    case "sparkle": return <Path d="M24 6c1.5 10 4 12.5 14 14-10 1.5-12.5 4-14 14-1.5-10-4-12.5-14-14 10-1.5 12.5-4 14-14Z" fill={`url(#${g.lin})`} />;
  }
}


/**
 * A material's small picture (MaterialArt.tsx): the library material's own look, or its category's for one the person
 * named, inside the drawn tile (.muse-stories-material-art: 34px, 11px corners). Decorative; the name sits beside it.
 */
export function MaterialArt({ refKey, category, size = 26, tile = 34, radius = 11 }: { refKey?: string; category?: string; size?: number; tile?: number; radius?: number }) {
  const { theme } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), look = materialLook(refKey, category), g = { fill: `${id}f`, lin: `${id}l`, clip: `${id}c` };
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: tile, height: tile, borderRadius: radius, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: mixColor(look.dark, 0.3, theme.c.border), backgroundColor: mixColor(look.dark, 0.14, theme.c.surfaceSubtle), overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: tile * 0.8, height: tile * 0.8, borderRadius: tile, backgroundColor: mixColor(look.light, 0.3), opacity: 0.6 }} />
      <Svg viewBox="0 0 48 48" width={size} height={size}>
        <Defs>
          <RadialGradient id={g.fill} cx="38%" cy="32%" r="75%"><Stop offset="0" stopColor={look.light} /><Stop offset="1" stopColor={look.dark} /></RadialGradient>
          <LinearGradient id={g.lin} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={look.light} /><Stop offset="1" stopColor={look.dark} /></LinearGradient>
        </Defs>
        {draw(look, g)}
      </Svg>
    </View>
  );
}
