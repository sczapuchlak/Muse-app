import React from 'react';
import {Animated,Easing} from 'react-native';
import {useJournalMotion} from './motion';
import Svg,{Circle,Defs,FeGaussianBlur,Filter,G,Line,Path,Text as SvgText} from 'react-native-svg';
import {MUSE_STAR_PATH} from '@native/shims/MuseStar';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk,withAlpha} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {addDays,type Period} from '@/lib/journal/stats';
// Animated adds a View-only collapsable prop; strip it before native-svg's web renderer reaches the DOM.
const MotionG=React.forwardRef<React.ComponentRef<typeof G>,React.ComponentProps<typeof G>&{collapsable?:boolean}>(({collapsable,...props},ref)=><G ref={ref} {...props}/>);
const MotionPath=React.forwardRef<Path,React.ComponentProps<typeof Path>&{collapsable?:boolean}>(({collapsable,...props},ref)=><Path ref={ref} {...props}/>);
const AnimatedG=Animated.createAnimatedComponent(MotionG),AnimatedPath=Animated.createAnimatedComponent(MotionPath);
function Star({on,index,enabled,path,color,transform,filter,children}:{on:boolean;index:number;enabled:boolean;path:string;color:string;transform:string;filter:string;children:React.ReactNode}){
 const entrance=React.useRef(new Animated.Value(1)).current,glow=React.useRef(new Animated.Value(.75)).current;
 React.useEffect(()=>{entrance.setValue(1);glow.setValue(.75);if(!enabled||!on)return;entrance.setValue(0);
 const appear=Animated.sequence([Animated.delay(index*60),Animated.timing(entrance,{toValue:1,duration:560,easing:Easing.bezier(.2,.8,.2,1),useNativeDriver:false})]);
 const sparkle=Animated.sequence([Animated.delay(index*350+400),Animated.loop(Animated.sequence([Animated.timing(glow,{toValue:1,duration:1200,easing:Easing.inOut(Easing.ease),useNativeDriver:false}),Animated.timing(glow,{toValue:.75,duration:1200,easing:Easing.inOut(Easing.ease),useNativeDriver:false})]),{iterations:3})]);appear.start();sparkle.start();return()=>{appear.stop();sparkle.stop();};},[enabled,on,index,entrance,glow]);
 return <AnimatedG opacity={entrance} transform={entrance.interpolate({inputRange:[0,1],outputRange:['translate(0 3)','translate(0 0)']})}>{children}{on?<AnimatedPath d={path} transform={transform} fill={color} filter={filter} opacity={glow}/>:null}<Path d={path} transform={transform} fill={color}/></AnimatedG>;
}
/** Original JournalArt.tsx geometry and JournalArt.css paints, drawn with native SVG. */
export function JournalSky({kind,start,end,written,today,counts=[],goal=false}:{kind:Period;start:string;end:string;written:ReadonlySet<string>;today:string;counts?:number[];goal?:boolean}){
 const enabled=useJournalMotion();
 const {theme}=useTheme(),ink=useInk(),c=theme.c,id=React.useId().replace(/[^a-z0-9]/gi,''),colors=[c.primary,c.secondary,c.pop,c.warm,c.star1,c.star2,c.star3];
 const n=kind==='month'?Number(end.slice(8)):kind==='year'?12:7,offset=kind==='month'?(new Date(`${start}T12:00Z`).getUTCDay()+6)%7:0,rows=Math.ceil((offset+n)/7),height=kind==='month'?rows*20+26:64,width=kind==='month'?212:220,max=Math.max(1,...counts);
 const days=Array.from({length:n},(_,i)=>kind==='year'?`${start.slice(0,4)}-${String(i+1).padStart(2,'0')}`:addDays(start,i));
 const points=days.map((d,i)=>kind==='month'?{x:14+((offset+i)%7)*30,y:30+Math.floor((offset+i)/7)*20}:{x:kind==='year'?12+i*17.8:14+i*32,y:40-Math.sin(i/(n-1)*Math.PI)*22+(i%2?(kind==='year'?3:4):-2)}),lit=days.map((d,i)=>kind==='year'?!!counts[i]:written.has(d));
 const label=`${lit.filter(Boolean).length} of ${n} ${kind==='year'?'months':'days'} written`;
 return <Svg width="100%" height={kind==='month'?height*1.15:78} viewBox={`0 0 ${width} ${height}`} accessibilityRole="image" accessibilityLabel={label}>
  <Defs><Filter id={id} x="-150%" y="-150%" width="400%" height="400%"><FeGaussianBlur stdDeviation={2}/></Filter></Defs>
  {kind==='month'?<>{['M','T','W','T','F','S','S'].map((w,i)=><SvgText key={i} x={14+i*30} y={9} textAnchor="middle" fontFamily={fonts.ui} fontSize={7} fill={ink.muted}>{w}</SvgText>)}<Line x1={2} y1={16} x2={210} y2={16} stroke={withAlpha(ink.text,.14)} strokeWidth={.6}/></>:null}
  {points.slice(1).map((p,i)=>{const on=lit[i]&&lit[i+1];if(kind==='month'&&(!on||p.y!==points[i].y))return null;return <Line key={i} x1={points[i].x} y1={points[i].y} x2={p.x} y2={p.y} stroke={on?c.secondary:withAlpha(ink.text,.22)} strokeWidth={on?1.4:.8} strokeDasharray={on?undefined:'2 3'}/>;})}
  {points.map(({x,y},i)=>{const d=days[i],on=lit[i],h=kind==='year'?(on?8+Math.round(counts[i]/max*10):6):on?15:kind==='month'?8:7,now=kind==='year'?d===today.slice(0,7):d===today,transform=`translate(${x-h*.3} ${y-h/2}) scale(${h/40})`,color=colors[i%7];return <Star key={d} on={on} index={kind==='month'?i%12:i} enabled={enabled} path={MUSE_STAR_PATH} color={on?color:withAlpha(ink.text,kind==='week'?.26:.34)} transform={transform} filter={`url(#${id})`}>{now?<Circle cx={x} cy={y} r={kind==='month'?8:9} fill="none" stroke={c.warm} opacity={.75}/>:goal&&kind!=='week'&&i===n-1?<Circle cx={x} cy={y} r={kind==='month'?8:9} fill="none" stroke={c.warm} strokeDasharray="2 2" opacity={.8}/>:null}{kind!=='month'?<SvgText x={x} y={62} textAnchor="middle" fontSize={7} fontFamily={fonts.ui} fill={ink.muted}>{kind==='year'?'JFMAMJJASOND'[i]:new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'}).format(new Date(`${d}T12:00Z`)).slice(0,1)}</SvgText>:null}</Star>;})}
 </Svg>;
}
