import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Pressable, View, type PressableProps } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Line } from 'react-native-svg';
import { motion } from '@/lib/motion';
import { useProfile } from '@native/data/session';
import { useTheme } from '@native/theme/ThemeProvider';
import { useBarHeight } from '@native/navigation/barHeight';
import { Text } from './Text';
import { MuseStar } from './MusePrimitives';
import { achievement } from './AchievementStar';
import { fonts } from '@native/theme/tokens';

type Moment = { key: string; kind: 'constellation' | 'starburst'; message: string; detail?: string; stars?: number };
const Feedback = createContext<{enabled:boolean;celebrate:(m:Moment)=>boolean}>({ enabled: false, celebrate: (_m: Moment) => false });
/** One non-blocking, dismissible celestial moment, scoped to the signed-in account. No audio or Health permission. */
export function NativeCelebrations({ children }: { children: React.ReactNode }) {
  const { id } = useProfile();
  const { theme: { c } } = useTheme();
  const bar = useBarHeight();
  const [reduced,setReduced] = useState(true), [magic,setMagic] = useState('magical');
  const [active,setActive] = useState<Moment | null>(null);
  const seen=useRef(new Set<string>()), queue=useRef<Moment | null>(null), current=useRef<Moment | null>(null);
  const enabled = !reduced && magic !== 'quiet';
  useEffect(() => { let live=true; void AccessibilityInfo.isReduceMotionEnabled().then(v => { if(live)setReduced(v); }); const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced); return()=>{live=false;sub.remove();}; },[]);
  useEffect(() => { const read=()=>{void AsyncStorage.getItem('muse.magic').then(v=>setMagic(v ?? 'magical')).catch(()=>undefined);};read();const sub=AppState.addEventListener('change',s=>{if(s==='active')read();});return()=>sub.remove(); },[]);
  // Shown moments are remembered on this device per account, so a moment never repeats on the next launch (her Dec 9
  // report: Envision greeted her with the same aspiration celebration every time it opened).
  const loaded=useRef(false), storeKey=`muse.celebrated.${id}`;
  useEffect(() => { seen.current.clear(); loaded.current=false; queue.current=null; current.current=null;setActive(null); let live=true; void AsyncStorage.getItem(storeKey).then(raw=>{if(!live)return;try{for(const k of JSON.parse(raw??'[]') as string[])seen.current.add(k);}catch{/* start fresh */}loaded.current=true;}).catch(()=>{loaded.current=true;}); return()=>{live=false;}; },[id,storeKey]);
  const dismiss=useCallback(()=>{const next=queue.current;queue.current=null;current.current=next;setActive(next);},[]);
  const celebrate=useCallback((m:Moment)=>{if(!loaded.current||seen.current.has(m.key))return false;seen.current.add(m.key);void AsyncStorage.setItem(storeKey,JSON.stringify([...seen.current].slice(-500))).catch(()=>undefined);AccessibilityInfo.announceForAccessibility(m.message);if(current.current)queue.current=m;else{current.current=m;setActive(m);}return true;},[storeKey]);
  useEffect(()=>{if(!active)return;const t=setTimeout(dismiss,Math.round(motion.milestone*(magic==='extra'?1.2:1)));return()=>clearTimeout(t);},[active,dismiss,magic]);
  return <Feedback.Provider value={{ enabled,celebrate }}>{children}{active ? <View pointerEvents="box-none" style={{ position:'absolute',left:12,right:12,bottom:bar+10,alignItems:'center',zIndex:100 }}>
    <View accessibilityLiveRegion="polite" style={{ width:'100%',maxWidth:340,padding:14,paddingTop:20,borderRadius:24,borderWidth:1,borderColor:achievement.gold,backgroundColor:c.surfaceRaised,alignItems:'center',gap:6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip celebration" onPress={dismiss} style={{position:'absolute',right:4,top:0,minHeight:40,minWidth:44,justifyContent:'center',alignItems:'center'}}><Text variant="meta" tone="muted">Skip</Text></Pressable>
      {enabled ? <MomentArt key={active.key} moment={active} /> : null}
      <Text style={{fontFamily:fonts.editorialItalic,fontSize:18,textAlign:'center',color:c.text}}>{active.message}</Text>{active.detail ? <Text variant="meta" tone="muted" center>{active.detail}</Text> : null}
    </View></View> : null}</Feedback.Provider>;
}
function MomentArt({ moment }: { moment: Moment }) {
  const { theme: { c } } = useTheme();
  const v=useRef(new Animated.Value(0)).current;
  useEffect(()=>{const a=Animated.timing(v,{toValue:1,duration:motion.celebration,useNativeDriver:true});a.start();return()=>a.stop();},[v]);
  const points=moment.stars===3?[[34,82],[100,30],[166,78]]:[[18,70],[46,56],[74,62],[100,46],[128,72],[160,84],[182,44]];
  return <Animated.View pointerEvents="none" style={{ opacity:v,transform:[{scale:v.interpolate({inputRange:[0,1],outputRange:[.85,1]})}] }}>
    {moment.kind==='constellation' ? <Svg width={220} height={132} viewBox="0 0 200 120">{points.slice(1).map(([x,y],i)=><Line key={i} x1={points[i]![0]} y1={points[i]![1]} x2={x} y2={y} stroke={achievement.champagne} strokeWidth={.9}/>)}{points.map(([x,y],i)=><React.Fragment key={i}><Circle cx={x} cy={y} r={9} fill={achievement.champagne} opacity={.25}/><Circle cx={x} cy={y} r={i===points.length-1?4.2:3} fill={achievement.gold}/></React.Fragment>)}</Svg> : <View style={{width:100,height:74,alignItems:'center',justifyContent:'center'}}><MuseStar size={34}/>{[[12,12],[72,10],[5,52],[79,50]].map(([x,y],i)=><View key={i} style={{position:'absolute',left:x,top:y}}><MuseStar size={13} color={i%2?'aqua':'pink'}/></View>)}</View>}
  </Animated.View>;
}
/** One-off celebration for an explicit act (e.g. crossing off a bucket-list dream), keyed so it shows once. */
export function useCelebrate() { return useContext(Feedback).celebrate; }
/** Same saved false → true crossing rule as Muse Web: the first settled observation is only a baseline. */
export function useCelebrateOnCrossing(achieved:boolean,ready:boolean,scope:string,moment:Moment | (()=>Moment)) {
  const { celebrate }=useContext(Feedback);
  const seen=useRef<{scope:string;achieved:boolean}|null>(null),request=useRef(moment); request.current=moment;
  useEffect(()=>{if(!ready)return;const old=seen.current;seen.current={scope,achieved};if(old?.scope===scope&&!old.achieved&&achieved)celebrate(typeof request.current === 'function' ? request.current() : request.current);},[achieved,ready,scope,celebrate]);
}
/** MuseSpark's three original stars and 560ms outward glint. Quiet/reduced motion skip decorative motion. */
export function SparkPressable({ sparkWhen=true,children,onPress,...props }: PressableProps & {sparkWhen?:boolean}) {
  const {enabled}=useContext(Feedback);const v=useRef(new Animated.Value(1)).current;const [visible,setVisible]=useState(false);
  const animation=useRef<Animated.CompositeAnimation|null>(null);
  useEffect(()=>()=>animation.current?.stop(),[]);
  return <Pressable {...props} onPress={e=>{if(enabled&&sparkWhen){animation.current?.stop();v.setValue(0);setVisible(true);animation.current=Animated.timing(v,{toValue:1,duration:motion.success,useNativeDriver:true});animation.current.start(({finished})=>{if(finished)setVisible(false);});}onPress?.(e);}}>{state=><>{typeof children==='function'?children(state):children}{visible&&enabled?<View pointerEvents="none" style={{position:'absolute',left:'50%',top:'50%',zIndex:5}}>{[[-14,-18,14],[17,-12,10],[2,-25,12]].map(([x,y,size],i)=><Animated.View key={i} style={{position:'absolute',left:-4,top:-7,opacity:v.interpolate({inputRange:[0,.25,1],outputRange:[0,.85,0]}),transform:[{translateX:v.interpolate({inputRange:[0,1],outputRange:[0,x!]})},{translateY:v.interpolate({inputRange:[0,1],outputRange:[0,y!]})},{scale:v.interpolate({inputRange:[0,.25,1],outputRange:[.3,1,.2]})}]}}><MuseStar size={size} color={i===1?'pink':i===2?'aqua':'purple'}/></Animated.View>)}</View>:null}</>}</Pressable>;
}
