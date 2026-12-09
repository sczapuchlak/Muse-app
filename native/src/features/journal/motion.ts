import {useEffect,useState} from 'react';
import {AccessibilityInfo,AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
/** The source Journal honors both system reduced motion and Muse's Quiet preference. */
export function useJournalMotion(){
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{let live=true;const read=()=>{void Promise.all([AccessibilityInfo.isReduceMotionEnabled(),AsyncStorage.getItem('muse.magic')]).then(([reduced,magic])=>{if(live)setEnabled(!reduced&&magic!=='quiet');}).catch(()=>{});};read();const reduced=AccessibilityInfo.addEventListener('reduceMotionChanged',read),active=AppState.addEventListener('change',state=>{if(state==='active')read();});return()=>{live=false;reduced.remove();active.remove();};},[]);
 return enabled;
}
