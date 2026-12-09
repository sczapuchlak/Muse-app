import React,{useEffect,useRef} from 'react';
import {Animated,Easing,Platform,type ViewProps} from 'react-native';
import {useJournalMotion} from './motion';
/** Journal.css: mj-rise, mj-guide-in and mj-hl-pill-in, with native reduced-motion/Quiet support. */
export function JournalReveal({children,style,kind='rise',duration=260,delay=0,...props}:ViewProps&{kind?:'rise'|'guide'|'pill';duration?:number;delay?:number}){
 const enabled=useJournalMotion(),progress=useRef(new Animated.Value(1)).current;
 useEffect(()=>{progress.stopAnimation();progress.setValue(1);if(!enabled)return;progress.setValue(0);const animation=Animated.timing(progress,{toValue:1,duration,delay,easing:Easing.bezier(.22,.61,.36,1),useNativeDriver:Platform.OS!=='web'});animation.start();return()=>animation.stop();},[enabled,duration,delay,progress]);
 const distance=kind==='guide'?10:kind==='pill'?-4:6;
 return <Animated.View {...props} style={[style,{opacity:progress,transform:kind==='guide'?[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[distance,0]})}]:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[distance,0]})}]}]}>{children}</Animated.View>;
}
