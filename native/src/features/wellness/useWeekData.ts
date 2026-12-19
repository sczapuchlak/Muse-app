import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { readGoal, readStepRange, saveGoal, saveStepDay, clearStepDay, stepsUnavailable } from '@/lib/steps-store';
import { DEFAULT_STEP_GOAL, type StepDay } from '@/lib/steps';
import { defaultNutritionSettings, readNutritionRange, readNutritionSettings, saveNutritionDay, saveNutritionSettings, nutritionUnavailable, type NutritionDay, type NutritionSettings, type NutritionValues } from '@/lib/nutrition-days';
import { useProfile } from '@native/data/session';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useHealthSync, withHealthSteps } from '@native/health/sync';
type Phase='loading'|'ready'|'unavailable'|'error';
const reason=(e:unknown)=>e instanceof Error?e.message:'That didn’t save. Check your connection and try again.';
/** Native client of the existing steps and entered-nutrition owners; meal plans never become intake. */
export function useWeekData(dates:readonly string[]) {
 const profile=useProfile(),start=dates[0],end=dates[6];
 const [steps,setSteps]=useState<{owner:string;week:string;phase:Phase;days:Record<string,StepDay>;goal:number}>({owner:profile.id,week:'',phase:'loading',days:{},goal:DEFAULT_STEP_GOAL});
 const [food,setFood]=useState<{owner:string;week:string;phase:Phase;days:Record<string,NutritionDay>;settings:NutritionSettings}>({owner:profile.id,week:'',phase:'loading',days:{},settings:defaultNutritionSettings()});
 useEffect(()=>{
  let live=true;
  const read=()=>{
   void Promise.all([readStepRange(supabase(),start,end),readGoal(supabase())]).then(([days,goal])=>{if(live)setSteps({owner:profile.id,week:start,phase:'ready',days:Object.fromEntries(days.map(d=>[d.date,d])),goal});}).catch(e=>{if(live)setSteps(o=>({...o,owner:profile.id,week:start,phase:stepsUnavailable(e)?'unavailable':'error',days:{}}));});
   void Promise.all([readNutritionRange(supabase(),start,end),readNutritionSettings(supabase())]).then(([days,settings])=>{if(live)setFood({owner:profile.id,week:start,phase:'ready',days:Object.fromEntries(days.map(d=>[d.date,d])),settings});}).catch(e=>{if(live)setFood(o=>({...o,owner:profile.id,week:start,phase:nutritionUnavailable(e)?'unavailable':'error',days:{}}));});
  };
  read();const sub=AppState.addEventListener('change',s=>{if(s==='active')read();});return()=>{live=false;sub.remove();};
 },[profile.id,start,end]);
 const health=useHealthSync();
 const stepPhase=steps.owner!==profile.id||steps.week!==start?'loading':steps.phase,foodPhase=food.owner!==profile.id||food.week!==start?'loading':food.phase;
 return {
  steps:{phase:stepPhase,days:stepPhase==='ready'?Object.fromEntries(dates.flatMap(d=>{const v=withHealthSteps(health,d,steps.days[d]??null,steps.goal);return v?[[d,v as StepDay]]:[];})):{},goal:steps.goal,
   save:async(date:string,count:number)=>{try{const d=PREVIEW?{date,steps:count,goal:steps.days[date]?.goal??steps.goal}:await saveStepDay(supabase(),{date,steps:count,goal:steps.goal,timeZone:profile.timeZone},steps.days[date]??null);setSteps(o=>({...o,days:{...o.days,[date]:d}}));return '';}catch(e){return reason(e);}},
   clear:async(date:string)=>{try{if(!PREVIEW)await clearStepDay(supabase(),date);setSteps(o=>({...o,days:Object.fromEntries(Object.entries(o.days).filter(([d])=>d!==date))}));return '';}catch(e){return reason(e);}},
   changeGoal:async(goal:number)=>{try{if(!PREVIEW)await saveGoal(supabase(),goal);setSteps(o=>({...o,goal}));return '';}catch(e){return reason(e);}}},
  nutrition:{phase:foodPhase,days:foodPhase==='ready'?food.days:{},settings:food.settings,
   save:async(date:string,value:NutritionValues)=>{try{const d=PREVIEW?Object.values(value).every(v=>v===null)?null:{date,...value}:await saveNutritionDay(supabase(),date,value,profile.timeZone);setFood(o=>{const days={...o.days};if(d)days[date]=d;else delete days[date];return {...o,days};});return '';}catch(e){return reason(e);}},
   saveSettings:async(settings:NutritionSettings)=>{try{if(!PREVIEW)await saveNutritionSettings(supabase(),settings);setFood(o=>({...o,settings}));return '';}catch(e){return reason(e);}}}
 };
}
export type WeekData=ReturnType<typeof useWeekData>;
