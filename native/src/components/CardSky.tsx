import React, { createContext, useContext, useId, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@native/theme/ThemeProvider';

/** A card's own content: whatever sits on a card is plain, so there are never stars on stars. */
const OnCard = createContext(false);
export function CardSkyInside({ children }: { children: React.ReactNode }) { return <OnCard.Provider value>{children}</OnCard.Provider>; }

/**
 * The Daily Edit card's background, on every card in the app (Stephanie, Dec 30: iPhone only, the website's cards stay plain):
 * the subject's colour as soft light in the top corners (design-language.css "Card aura") and the starfield (sky.css). It goes
 * first inside a card, over the card's own colour. `color` is the subject's; a card without one takes the dream blue.
 */
export function CardSky({ color, radius = 0, aura = true, stars = true }: { color?: string; radius?: number; aura?: boolean; stars?: boolean }) {
  const { theme } = useTheme(), c = theme.c, on = useContext(OnCard), id = useId().replace(/:/g, ''), [size, setSize] = useState({ w: 0, h: 0 }), ink = color ?? c.chart6;
  const { w, h } = size;
  const art = useMemo(() => w > 0 && h >= 64 ? (
    <Svg width={w} height={h}>
      {aura ? <>
        <Defs>
          <RadialGradient id={`a${id}`} cx="100%" cy="0%" rx="90%" ry="70%" fx="100%" fy="0%"><Stop offset="0" stopColor={ink} stopOpacity={0.13} /><Stop offset="0.62" stopColor={ink} stopOpacity={0} /></RadialGradient>
          <RadialGradient id={`b${id}`} cx="0%" cy="0%" rx="60%" ry="50%" fx="0%" fy="0%"><Stop offset="0" stopColor={ink} stopOpacity={0.07} /><Stop offset="0.7" stopColor={ink} stopOpacity={0} /></RadialGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#a${id})`} /><Rect width={w} height={h} fill={`url(#b${id})`} />
      </> : null}
      {stars ? <SkyField w={w} h={h} ink={color ?? c.secondary} text={c.text} /> : null}
    </Svg>
  ) : null, [w, h, aura, stars, ink, color, c.secondary, c.text, id]);
  if (on) return null;
  return <View pointerEvents="none" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((s) => (s.w === width && Math.abs(s.h - height) < 1 ? s : { w: width, h: height })); }}
    style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: radius, overflow: 'hidden' }}>{art}</View>;
}

/** sky.css starfield: eleven points in a 340×250 tile, repeated, at .85 and masked 100% → 60% (40%) → 22% downward. */
const SKY: [number, number, number, 'ink' | 'gold' | 'fg', number][] = [[0.72, 0.16, 2.2, 'ink', 0.6], [0.16, 0.26, 1.8, 'gold', 1], [0.07, 0.14, 1.2, 'fg', 0.75], [0.22, 0.06, 1, 'fg', 0.55], [0.46, 0.1, 1.6, 'ink', 0.8], [0.63, 0.22, 1, 'fg', 0.55], [0.81, 0.08, 1.4, 'gold', 1], [0.93, 0.3, 1, 'fg', 0.6], [0.34, 0.34, 1.2, 'ink', 0.7], [0.88, 0.62, 1, 'fg', 0.45], [0.12, 0.78, 1, 'fg', 0.4]];
export function SkyField({ w, h, ink, text }: { w: number; h: number; ink: string; text: string }) {
  const mask = (y: number) => { const t = y / h; return t <= 0.4 ? 1 - (t / 0.4) * 0.4 : 0.6 - ((t - 0.4) / 0.6) * 0.38; };
  const dots: React.ReactNode[] = [];
  for (let ty = 0; ty < h; ty += 250) for (let tx = 0; tx < w; tx += 340) SKY.forEach(([x, y, r, kind, a], i) => {
    const cx = tx + x * 340, cy = ty + y * 250;
    if (cx > w || cy > h) return;
    const fill = kind === 'gold' ? '#ffe39a' : kind === 'ink' ? ink : text;
    dots.push(<Circle key={`${tx}-${ty}-${i}`} cx={cx} cy={cy} r={r / 2} fill={fill} opacity={0.85 * a * mask(cy)} />);
  });
  return <>{dots}</>;
}

