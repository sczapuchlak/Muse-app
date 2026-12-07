import React from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@native/theme/ThemeProvider';
import type { ThemeColors } from '@native/theme/themes.generated';

/** Port of components/whimsy/plans/PlanArt.tsx: each month's season motif in that month's chart ink (themes repaint it). */
const MOTIF: Record<number, 'moon' | 'heart' | 'sprout' | 'blossom' | 'sun' | 'leaf' | 'snow'> = { 1: 'moon', 2: 'heart', 3: 'sprout', 4: 'blossom', 5: 'blossom', 6: 'sun', 7: 'sun', 8: 'sun', 9: 'leaf', 10: 'leaf', 11: 'leaf', 12: 'snow' };
export const monthTone = (month: string) => ((Number(month.slice(5, 7)) + 2) % 8) + 1;
/** The web's monthInk: --m = chart-tone, --m2 = the next chart. */
export function monthInk(c: ThemeColors, month: string) {
  const t = monthTone(month), chart = (n: number) => (c as unknown as Record<string, string>)[`chart${n}`] ?? c.primary;
  return { m: chart(t), m2: chart((t % 8) + 1) };
}
const star4 = (x: number, y: number, r: number) => `M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z`;
export function SeasonMotif({ month, size = 40 }: { month: string; size?: number }) {
  const { theme } = useTheme();
  const ink = monthInk(theme.c, month), id = `sm${month.replace('-', '')}${size}`, g = `url(#${id})`;
  const kind = MOTIF[Number(month.slice(5, 7))] ?? 'leaf';
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityElementsHidden>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={ink.m2} /><Stop offset="1" stopColor={ink.m} /></LinearGradient></Defs>
      {kind === 'leaf' ? <G><Path d="M8 32C8 16 18 7 34 6c0 16-9 27-26 26z" fill={g} opacity={0.9} /><Path d="M9 31C16 22 23 16 31 10M17 24l-1-6M22 19l5 1M13 28l-4-1" stroke="rgba(255,255,255,.75)" strokeWidth={1.3} strokeLinecap="round" fill="none" /></G> : null}
      {kind === 'snow' ? <G stroke={g} strokeWidth={2.4} strokeLinecap="round" fill="none"><Path d="M20 4v32M6 12l28 16M6 28l28-16" /><Path d="M16 7l4 4 4-4M16 33l4-4 4 4M7 17l5-1-2-5M33 23l-5 1 2 5M7 23l5 1-2 5M33 17l-5-1 2-5" /></G> : null}
      {kind === 'moon' ? <G><Path d="M26 6a15 15 0 1 0 8 25A13 13 0 0 1 26 6z" fill={g} /><Path d={star4(10, 10, 3.4)} fill={g} /><Path d={star4(33, 8, 2.4)} fill={g} opacity={0.8} /></G> : null}
      {kind === 'heart' ? <Path d="M20 34S6 25 6 15c0-5 4-8 8-8 3 0 5 2 6 4 1-2 3-4 6-4 4 0 8 3 8 8 0 10-14 19-14 19z" fill={g} /> : null}
      {kind === 'sprout' ? <G><Path d="M20 36V20" stroke={g} strokeWidth={2.4} strokeLinecap="round" /><Path d="M20 22C12 22 7 17 7 9c8 0 13 5 13 13zM20 18c0-8 5-13 13-13 0 8-5 13-13 13z" fill={g} /></G> : null}
      {kind === 'blossom' ? <G fill={g}>{[0, 72, 144, 216, 288].map((a) => <Ellipse key={a} cx={20} cy={11} rx={5.5} ry={8} rotation={a} origin="20, 20" opacity={0.88} />)}<Circle cx={20} cy={20} r={4} fill="rgba(255,255,255,.85)" /></G> : null}
      {kind === 'sun' ? <G><Circle cx={20} cy={20} r={8} fill={g} /><G stroke={g} strokeWidth={2.4} strokeLinecap="round">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <Path key={a} d="M20 4v5" rotation={a} origin="20, 20" />)}</G></G> : null}
    </Svg>
  );
}
