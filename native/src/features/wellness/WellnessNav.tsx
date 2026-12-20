import React from 'react';
import {router} from 'expo-router';
import {ModuleNav} from '@native/components/ModuleNav';
import {moduleTabs} from '@native/navigation/moduleTabs';
/** The existing Muse Web Wellness section marks and glass navigation, with native routes. */
export function WellnessNav({current,date}:{current:string;date:string}){
 return <ModuleNav ns="wellness" value={current} tabs={moduleTabs.wellness.map(t=>({...t,icon:t.id==='mood'?'smile':t.id==='goals'?'target':t.id==='plan'?'utensils':'basket'}))} onChange={id=>{const t=moduleTabs.wellness.find(x=>x.id===id);if(t)router.replace(`${t.route}${t.route.includes('?')?'&':'?'}date=${date}` as never);}}/>;
}

import {View} from 'react-native';
import {DateStepper} from '@native/components/Screen';
import {dateLabel} from '@/lib/dates';
import {skyTheme, useTheme} from '@native/theme/ThemeProvider';
/** DateNavigator's original glass capsule, compact enough for the native header. */
export function WellnessDate({date,today,onPrev,onNext,onToday}:{date:string;today:string;onPrev:()=>void;onNext:()=>void;onToday:()=>void}){const {c}=skyTheme(useTheme().theme);return <View style={{borderWidth:1,borderColor:c.border,borderRadius:999,backgroundColor:c.surfaceControl,paddingHorizontal:4}}><DateStepper sky label={dateLabel(date)} isToday={date===today} onPrev={onPrev} onNext={onNext} onToday={onToday}/></View>;}
