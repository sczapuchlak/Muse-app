import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop, Text as SvgText, TextPath, TSpan } from 'react-native-svg';
import { categories, categoryInfo, type Category } from '@/lib/inner-compass/categories';
import { seeded, type Discovery } from '@/lib/inner-compass/model';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useTone } from '../atlas/parts';

/**
 * CompassSky.tsx: the Inner World as a star chart. Six sectors, one per collection; every current discovery is a star
 * placed by its id; favourites burn brighter, evolved ones wear a ring, connections are constellation lines.
 */
const R = 150, C = 160, SECTOR = (Math.PI * 2) / 6;
const angleOf = (i: number) => -Math.PI / 2 + i * SECTOR;
function place(d: Discovery, i: number) {
  const a = angleOf(i) - SECTOR / 2 + (0.12 + seeded(d.id, 1) * 0.76) * SECTOR;
  const r = 34 + Math.sqrt(seeded(d.id, 2)) * (R - 48);
  return { x: C + Math.cos(a) * r, y: C + Math.sin(a) * r };
}
const labelArc = (i: number, r: number) => {
  const mid = angleOf(i), a0 = mid - SECTOR / 2 + 0.06, a1 = mid + SECTOR / 2 - 0.06, lower = Math.sin(mid) > 0.01;
  const [s0, s1] = lower ? [a1, a0] : [a0, a1];
  return `M${C + Math.cos(s0) * r} ${C + Math.sin(s0) * r} A${r} ${r} 0 0 ${lower ? 0 : 1} ${C + Math.cos(s1) * r} ${C + Math.sin(s1) * r}`;
};
const arc = (i: number, r: number) => {
  const a0 = angleOf(i) - SECTOR / 2, a1 = a0 + SECTOR;
  return `M${C + Math.cos(a0) * r} ${C + Math.sin(a0) * r} A${r} ${r} 0 0 1 ${C + Math.cos(a1) * r} ${C + Math.sin(a1) * r}`;
};

export function CompassSky({ discoveries, links, onPick, size }: { discoveries: Discovery[]; links: { a: string; b: string }[]; onPick: (c: Category) => void; size: number }) {
  const { theme } = useTheme();
  const tone = useTone();
  const fg = theme.c.text, core = theme.c.secondary, line = mixColor(fg, 0.13);
  const stars = useMemo(() => discoveries.filter((d) => !d.archivedAt).map((d) => ({ d, ...place(d, categories.indexOf(d.category)) })), [discoveries]);
  const at = useMemo(() => new Map(stars.map((s) => [s.d.id, s])), [stars]);
  const lines = links.flatMap((l) => { const a = at.get(l.a), b = at.get(l.b); return a && b ? [{ key: `${l.a}-${l.b}`, a, b }] : []; });
  const count = (c: Category) => stars.filter((s) => s.d.category === c).length;
  return (
    <View accessibilityRole="image" accessibilityLabel={`Your Inner World: ${categories.map((c) => `${count(c)} ${categoryInfo[c].title.replace('My ', '').toLowerCase()}`).join(', ')}.`} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="-12 -12 344 344">
        <Defs>
          <RadialGradient id="cdisc" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={core} stopOpacity={0.55} /><Stop offset="0.7" stopColor={core} stopOpacity={0.08} /><Stop offset="1" stopColor={core} stopOpacity={0} /></RadialGradient>
          {categories.map((c) => <RadialGradient key={c} id={`halo-${c}`}><Stop offset="0" stopColor={tone(categoryInfo[c].tone)} stopOpacity={0.9} /><Stop offset="1" stopColor={tone(categoryInfo[c].tone)} stopOpacity={0} /></RadialGradient>)}
        </Defs>
        <Circle cx={C} cy={C} r={R + 6} fill="url(#cdisc)" />
        <G>
          {[R, R * 0.74, R * 0.48, R * 0.22].map((r, k) => <Circle key={r} cx={C} cy={C} r={r} fill="none" stroke={line} strokeWidth={0.6} strokeDasharray={k === 1 || k === 3 ? '1.5 3' : undefined} />)}
          <Circle cx={C} cy={C} r={R + 6} fill="none" stroke={mixColor(fg, 0.22)} strokeWidth={0.9} />
          {categories.map((_, i) => { const a = angleOf(i) - SECTOR / 2; return <Line key={i} x1={C + Math.cos(a) * 14} y1={C + Math.sin(a) * 14} x2={C + Math.cos(a) * (R + 6)} y2={C + Math.sin(a) * (R + 6)} stroke={line} strokeWidth={0.6} />; })}
          {Array.from({ length: 72 }, (_, k) => { const a = (k / 72) * Math.PI * 2, long = k % 6 === 0; return <Line key={`t${k}`} x1={C + Math.cos(a) * (R + 6)} y1={C + Math.sin(a) * (R + 6)} x2={C + Math.cos(a) * (R + (long ? 13 : 9))} y2={C + Math.sin(a) * (R + (long ? 13 : 9))} stroke={mixColor(fg, 0.24)} strokeWidth={0.6} />; })}
        </G>
        {categories.map((c, i) => {
          const ink = tone(categoryInfo[c].tone);
          return (
            <G key={c} onPress={() => onPick(c)}>
              <Path d={`M${C} ${C} L${C + Math.cos(angleOf(i) - SECTOR / 2) * R} ${C + Math.sin(angleOf(i) - SECTOR / 2) * R} ${arc(i, R).replace(/^M[^A]+/, '')} Z`} fill="transparent" />
              <Path d={arc(i, R + 3)} fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" opacity={0.85} />
              <Path id={`clabel-${c}`} d={labelArc(i, Math.sin(angleOf(i)) > 0.01 ? R + 22 : R + 17)} fill="none" stroke="none" />
              <SvgText fill={mixColor(fg, 0.78)} fontSize={7.4} fontFamily={fonts.uiBold} fontWeight="700" letterSpacing={1.5}>
                <TextPath href={`#clabel-${c}`} startOffset="50%" textAnchor="middle">{categoryInfo[c].title.replace('My ', '').toUpperCase()}<TSpan dx={6} fill={mixColor(ink, 0.8, fg)} fontFamily={fonts.editorial} fontSize={9} letterSpacing={0}>{count(c)}</TSpan></TextPath>
              </SvgText>
            </G>
          );
        })}
        {lines.map((l) => <Line key={l.key} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} stroke={mixColor(fg, 0.34)} strokeWidth={0.7} strokeDasharray="2 2.5" />)}
        {stars.map(({ d, x, y }) => {
          const ink = tone(categoryInfo[d.category].tone);
          return (
            <G key={d.id} transform={`translate(${x} ${y})`}>
              <Circle r={(d.favorite ? 5 : 3.2) * 2} fill={`url(#halo-${d.category})`} opacity={d.favorite ? 0.85 : 0.5} />
              <Path d={d.favorite ? 'M0-6.5C.8-.8.8-.8 6.5 0C.8.8.8.8 0 6.5C-.8.8-.8.8-6.5 0C-.8-.8-.8-.8 0-6.5Z' : 'M0-4C.5-.5.5-.5 4 0C.5.5.5.5 0 4C-.5.5-.5.5-4 0C-.5-.5-.5-.5 0-4Z'} fill={d.favorite ? mixColor(ink, 0.6, '#ffffff') : ink} />
              {d.evolvedAt ? <Circle r={8} fill="none" stroke={ink} strokeWidth={0.7} strokeDasharray="1.6 1.6" opacity={0.9} /> : null}
            </G>
          );
        })}
        <G transform={`translate(${C} ${C})`}>
          <Path d="M0-26C2.2-4 4-2.2 26 0C4 2.2 2.2 4 0 26C-2.2 4-4 2.2-26 0C-4-2.2-2.2-4 0-26Z" fill={mixColor(core, 0.7, fg)} />
          <Path d="M0-26C2.2-4 4-2.2 26 0C4 2.2 2.2 4 0 26C-2.2 4-4 2.2-26 0C-4-2.2-2.2-4 0-26Z" transform="rotate(45) scale(.55)" fill={mixColor(fg, 0.4)} />
          <Circle r={3} fill={theme.c.surfaceRaised} stroke={core} strokeWidth={1} />
        </G>
      </Svg>
    </View>
  );
}
