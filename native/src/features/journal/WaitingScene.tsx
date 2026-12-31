import React from 'react';
import Svg,{Circle,Defs,LinearGradient,Path,RadialGradient,Stop} from 'react-native-svg';
import {MUSE_STAR_PATH} from '@native/shims/MuseStar';
import {mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk,withAlpha} from '@native/theme/ink';
import {waitingScene as scene} from '@/lib/journal/week-view';

/** Web JournalArt.tsx WaitingScene: a crescent moon rising from an open journal, before the weekly reflection is written. */
export function WaitingScene(){
 const {theme}=useTheme(),ink=useInk(),c=theme.c,id=React.useId().replace(/[^a-z0-9]/gi,'');
 return <Svg width="100%" viewBox={`0 0 ${scene.box.join(' ')}`} style={{aspectRatio:scene.box[0]/scene.box[1]}} accessible={false}>
  <Defs>
   <RadialGradient id={`${id}g`}><Stop offset="0" stopColor={c.primary} stopOpacity={.38}/><Stop offset="1" stopColor={c.secondary} stopOpacity={0}/></RadialGradient>
   <LinearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={c.primary}/><Stop offset="1" stopColor={c.secondary}/></LinearGradient>
   <LinearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.secondary} stopOpacity={.42}/><Stop offset="1" stopColor={c.primary} stopOpacity={.06}/></LinearGradient>
  </Defs>
  <Circle {...scene.glow} fill={`url(#${id}g)`}/>
  <Path d={scene.cloud} fill={`url(#${id}c)`}/><Path d={scene.cloud} transform={scene.cloudFar} fill={`url(#${id}c)`}/>
  <Path d={scene.moon} fill={`url(#${id}m)`}/>
  {scene.pages.map(d=><Path key={d} d={d} fill={mixColor(c.primary,.09,c.surface)} stroke={`url(#${id}m)`} strokeWidth={1.4} strokeLinejoin="round"/>)}
  {scene.lines.map(d=><Path key={d} d={d} fill="none" stroke={withAlpha(ink.text,.3)} strokeWidth={1} strokeLinecap="round"/>)}
  {scene.stars.map(({x,y,h},i)=><Path key={x} d={MUSE_STAR_PATH} transform={`translate(${x-h*.3} ${y-h/2}) scale(${h/40})`} fill={i%2?c.pop:c.secondary}/>)}
 </Svg>;
}
