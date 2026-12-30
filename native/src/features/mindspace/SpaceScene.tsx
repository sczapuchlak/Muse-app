import React,{useId} from 'react';
import {Image} from 'expo-image';
import {artFocus,isArt} from '@/lib/lists/art';
import {artFiles} from './spaceArt';
import Svg,{Defs,LinearGradient,RadialGradient,Stop,Rect,Circle,Path,G} from 'react-native-svg';
import {useTheme} from '@native/theme/ThemeProvider';
import {mixColor} from '@native/components/MusePrimitives';

/** A small stable number from a string, so each space keeps its own hills and sun position. */
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** A smooth wave across the 400-wide scene (a sine of four arcs), closed down to the bottom edge. */
function hill(y: number, amp: number, phase: number) {
  const a = phase ? amp : -amp;
  return `M0 ${y} Q50 ${y + a} 100 ${y} T200 ${y} T300 ${y} T400 ${y} L400 120 L0 120Z`;
}

/**
 * Library card cover (Nov 30, round 3: "pretty images, even if it's just illustrations"): a full-width landscape in
 * the space's own colours: a rich sky, a glowing sun (or moon), three rolling hills in deepening tones, and one detail
 * for its kind. Seeded by the space id so no two are the same. Decorative; the card's words carry the meaning.
 */
export function SpaceScene(props: { kind: string; seed: string;colors:[string,string,...string[]];height?:number|`${number}%`;/** The full-size picture, for headers. */wide?:boolean }) {
  // A bundled picture (lib/lists/art.ts) keeps its own colours; every other scene is drawn in the space's.
  if(isArt(props.kind)&&artFiles[props.kind])return <Image source={artFiles[props.kind][props.wide?'wide':'small']} contentFit="cover" contentPosition={{left:'50%',top:`${artFocus(props.kind)}%`}} style={{width:'100%',height:props.height??110}} accessible={false}/>;
  return <DrawnScene {...props}/>;
}
function DrawnScene({ kind, seed,colors,height=110 }: { kind: string; seed: string;colors:[string,string,...string[]];height?:number|`${number}%` }) {
  const {theme}=useTheme(),[a,b]=colors;
  const id = useId().replace(/:/g, ""), h = hash(seed), sunX = 70 + (h % 260), sunY = 30 + (h >> 4) % 14, p = (h >> 8) % 2;
  return <Svg width="100%" height={height} viewBox="0 0 400 120" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
    <Defs>
      <LinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0.35" y2="1"><Stop offset="0" stopColor={mixColor(a,.7,"#ffffff")} /><Stop offset="0.55" stopColor={mixColor(a,.55,b)} /><Stop offset="1" stopColor={b} /></LinearGradient>
      <RadialGradient id={`${id}-glow`}><Stop offset="0" stopColor="#ffffff" stopOpacity={.55} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0} /></RadialGradient>
    </Defs>
    <Rect width="400" height="120" fill={`url(#${id}-sky)`} />
    <Circle cx={sunX} cy={sunY} r="62" fill={`url(#${id}-glow)`} />
    <Circle fill="#fff9ea" cx={sunX} cy={sunY} r={kind === "space" || kind === "template" ? 15 : 19} />
    {(kind === "space" || kind === "template") && <Circle fill={mixColor(a,.6,b)} cx={sunX + 7} cy={sunY - 5} r="14" />}
    {kind === "checklist" && <><Path fill="#ffffff" opacity={.78} d="M40 46a14 14 0 0 1 27-5 11 11 0 0 1 19 9H34a9 9 0 0 1 6-4Z" /><Path fill="#ffffff" opacity={.78} d="M300 38a11 11 0 0 1 21-4 9 9 0 0 1 15 7h-41a7 7 0 0 1 5-3Z" /><Path fill="none" stroke="#ffffff" strokeWidth={1.6} opacity={.85} d="M228 52l6 4 6-4M248 44l5 3 5-3" /></>}
    {kind === "trip" && <><Path fill="none" stroke="#ffffff" strokeWidth={2} strokeDasharray="2 7" opacity={.85} d={`M24 ${70 - p * 6}C110 ${30 + p * 6} 200 62 286 36`} /><Path fill="#ffffff" d="M286 36l30-14-12 26-6-9Z" /><Path fill="none" stroke={mixColor(a,.5,"#ffffff")} strokeWidth={1.6} d="M298 39l18-17" /></>}
    {kind === "routine" && [[60, 56, 9], [92, 38, 6], [330, 50, 10], [354, 28, 6], [300, 32, 4]].map(([x, y, r], i) => <Circle key={i} fill="rgba(255,255,255,.18)" stroke="#ffffff" strokeWidth={1.5} cx={x} cy={y} r={r} />)}
    {kind === "gifts" && [[40, 34], [90, 54], [150, 24], [250, 46], [320, 22], [360, 56]].map(([x, y], i) => <Rect key={i} fill="#ffe48a" x={x} y={y} width="7" height="3" rx="1.5" transform={`rotate(${(i * 47) % 180} ${x} ${y})`} />)}
    <Path fill={mixColor(b,.78,"#ffffff")} opacity={.85} d={hill(70 + p * 5, 12, p)} />
    <Path fill={mixColor(mixColor(a,.55,b),.72,theme.c.background)} d={hill(86, 10, 1 - p)} />
    {kind === "home" && <G fill={mixColor(a,.4,"#ffffff")} transform={`translate(${250 - p * 120} 62)`}><Path d="M0 22L20 4l20 18v22H0Z" /><Rect fill="#fff0bd" x="15" y="26" width="10" height="10" rx="1.5" /></G>}
    <Path fill={mixColor(b,.26,theme.c.surface)} d={hill(102, 8, p)} />
    {[[30, 16], [180, 12], [372, 18], [130, 34]].map(([x, y], i) => <Circle key={i} fill="#ffffff" opacity={.85} cx={x} cy={y} r={i % 2 ? 1.2 : 1.7} />)}
  </Svg>;
}
