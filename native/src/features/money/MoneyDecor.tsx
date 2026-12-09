import React, {createContext, useContext, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, AppState, Easing} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, {Path} from 'react-native-svg';

const Motion=createContext(false);
/** Keep the source sky twinkle, including Quiet and system Reduce Motion. */
export function MoneyMotionProvider({children}:{children:React.ReactNode}) {
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{let live=true;const read=()=>{void Promise.all([AccessibilityInfo.isReduceMotionEnabled(),AsyncStorage.getItem('muse.magic')]).then(([reduced,magic])=>{if(live)setEnabled(!reduced&&magic!=='quiet');}).catch(()=>{});};read();const reduced=AccessibilityInfo.addEventListener('reduceMotionChanged',read),active=AppState.addEventListener('change',state=>{if(state==='active')read();});return()=>{live=false;reduced.remove();active.remove();};},[]);
 return <Motion.Provider value={enabled}>{children}</Motion.Provider>;
}
export function MoneyHeadingStar({color}:{color:string}) {
 const enabled=useContext(Motion),v=useRef(new Animated.Value(0)).current;
 useEffect(()=>{v.setValue(0);if(!enabled)return;const animation=Animated.loop(Animated.sequence([Animated.timing(v,{toValue:1,duration:1800,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),Animated.timing(v,{toValue:0,duration:1800,easing:Easing.inOut(Easing.ease),useNativeDriver:true})]));animation.start();return()=>animation.stop();},[enabled,v]);
 return <Animated.View pointerEvents="none" accessibilityElementsHidden style={{marginLeft:4,opacity:v.interpolate({inputRange:[0,1],outputRange:[1,.35]}),transform:[{scale:v.interpolate({inputRange:[0,1],outputRange:[1,.6]})}]}}><Svg width={12} height={12} viewBox="0 0 40 40"><Path d="M20 0C21.7 15.8 24.2 18.3 40 20C24.2 21.7 21.7 24.2 20 40C18.3 24.2 15.8 21.7 0 20C15.8 18.3 18.3 15.8 20 0Z" fill={color}/></Svg></Animated.View>;
}
