import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { MUSE_STAR_PATH } from '@native/shims/MuseStar';
import { useTheme } from '@native/theme/ThemeProvider';
import { chart } from '@native/features/whimsy/observatory/parts';
import { sparkle } from '@native/features/whimsy/JournalKit';

/** QuestSigil: a unique, deterministic constellation for each sealed invitation. */
export function QuestSigil({ seed, width = 70, height = 52 }: { seed: number; width?: number; height?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const pts = Array.from({ length: 5 }, (_, i) => { const r = (n: number) => { const v = Math.sin((seed + 1) * (i + 1) * n) * 43758.5453; return v - Math.floor(v); }; return [14 + r(12.9898) * 52, 12 + r(78.233) * 36] as const; });
  return <Svg width={width} height={height} viewBox="0 0 80 60">
    {pts.slice(1).map((p, i) => <Line key={i} x1={pts[i][0]} y1={pts[i][1]} x2={p[0]} y2={p[1]} stroke={mixColor(c.text, 0.55)} strokeWidth={1} strokeDasharray="2 2.5" />)}
    {pts.map((p, i) => <Circle key={i} cx={p[0]} cy={p[1]} r={i === 0 ? 2.6 : 1.6} fill={i === 0 ? c.secondary : c.text} />)}
  </Svg>;
}
/** .muse-quest-envelope: a small envelope in the accent inks with the sigil on it. */
export function Envelope({ seed }: { seed: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ width: 92, height: 70, alignItems: 'center', justifyContent: 'center', borderRadius: 10, overflow: 'hidden', shadowColor: c.primary, shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 10 } }}>
    <CssGradient css={`linear-gradient(160deg, ${mixColor(c.secondary, 0.26, c.surfaceControl)}, ${mixColor(c.primary, 0.18, c.surfaceControl)})`} style={{ position: 'absolute', inset: 0 }} />
    <Svg width={92} height={32} viewBox="0 0 92 32" preserveAspectRatio="none" style={{ position: 'absolute', top: 0 }}><Path d="M0 0H92L46 32Z" fill={mixColor(c.secondary, 0.3, c.surfaceControl)} /></Svg>
    <View style={{ marginTop: 14 }}><QuestSigil seed={seed} /></View>
  </View>;
}

const deckInks = [3, 6, 2, 5, 1, 4];
/** QuestDeckArt: the six sealed invitations fanned like a hand of cards, each in its own ink with a wax seal. Opened ones lift; chosen ones glow gold. */
export function QuestDeckArt({ opened = 0, chosen = 0, scale = 0.82 }: { opened?: number; chosen?: number; scale?: number }) {
  const { theme } = useTheme();
  return <View style={{ width: 300 * scale, height: 200 * scale }}>
    <View style={{ width: 300, height: 200, transform: [{ scale }], transformOrigin: '0 0' } as never}>
      <CssGradient css={`radial-gradient(closest-side, ${mixColor(chart(theme, 3), 0.34)}, ${mixColor(chart(theme, 6), 0.14)} 60%, transparent)`} style={{ position: 'absolute', left: '14%', right: '14%', top: '8%', bottom: '8%', borderRadius: 999 }} />
      {deckInks.map((n, i) => {
        const ink = chart(theme, n), o = i - 2.5, open = i < opened, gold = i < chosen;
        return <View key={i} style={{ position: 'absolute', left: 115, top: 60, width: 70, height: 96, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(242,196,106,.6)', overflow: 'hidden', transformOrigin: '50% 230%', transform: [{ rotate: `${o * 13}deg` }, { translateY: open ? -10 : 0 }],
          shadowColor: gold ? ink : '#000', shadowOpacity: gold ? 0.9 : 0.55, shadowRadius: gold ? 11 : 9, shadowOffset: { width: 0, height: gold ? 0 : 10 } } as never}>
          <CssGradient css={`linear-gradient(160deg, ${mixColor(ink, 0.75, '#fff4dc')}, ${mixColor(ink, 0.8, '#1b1030')})`} style={{ position: 'absolute', inset: 0 }} />
          <Svg width={70} height={50} viewBox="0 0 70 50" style={{ position: 'absolute', top: 0 }}>
            <Defs><LinearGradient id={`qf${i}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={mixColor(ink, 0.4, '#fff6e0')} /><Stop offset="1" stopColor={mixColor(ink, 0.7, '#2a1640')} /></LinearGradient></Defs>
            <Path d="M0 0H70L35 50Z" fill={`url(#qf${i})`} />
            <Line x1={0} y1={0} x2={35} y2={50} stroke="rgba(242,196,106,.7)" strokeWidth={1.2} /><Line x1={70} y1={0} x2={35} y2={50} stroke="rgba(242,196,106,.7)" strokeWidth={1.2} />
          </Svg>
          {gold ? <View style={{ position: 'absolute', inset: 0, borderRadius: 9, borderWidth: 1.5, borderColor: ink }} /> : null}
          <View style={{ position: 'absolute', left: 24, top: 44 - 11, width: 22, height: 22, borderRadius: 11, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: gold ? '#ffd36b' : '#ff6aa8', shadowOpacity: 1, shadowRadius: 6 }}>
            <CssGradient css={gold ? 'radial-gradient(circle at 35% 30%, #fff7d6, #e9b949 70%)' : 'radial-gradient(circle at 35% 30%, #e78aaf, #8e1446 70%)'} style={{ position: 'absolute', inset: 0 }} />
            <Svg width={7} height={11} viewBox="0 0 24 40"><Path d={MUSE_STAR_PATH} fill={gold ? '#5a3a00' : '#ffffff'} /></Svg>
          </View>
        </View>;
      })}
      <Svg width={300} height={200} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        {([[36, 14, 6], [252, 4, 4.5], [10, 180, 4], [276, 190, 6]] as const).map(([x, y, r], i) => <Path key={i} d={sparkle(x, y, r)} fill="#ffe39a" />)}
      </Svg>
    </View>
  </View>;
}
