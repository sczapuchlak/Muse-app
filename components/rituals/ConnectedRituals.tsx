'use client';
import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {createMuseBrowserClient} from '@/lib/supabase/client';
import {journalDays} from '@/lib/journal/persistence';
import {useRituals} from './RitualStore';
import {useWellness} from '../WellnessStore';
import {usePlanner} from '../PlannerStore';
import {useWhimsyData} from '../whimsy/WhimsyData';
import {useMuseToday} from '../useMuseToday';
import {withConnections,type DerivedValue} from '@/lib/ritual-connections';
import type {ProgressSources} from '@/lib/progress/engine';
import type {RitualState} from '@/lib/rituals';

type View={state:RitualState;derived:Map<string,DerivedValue>;sources:ProgressSources;today:string;issues:string[];waiting:boolean};
const Context=createContext<View|null>(null);
const readingMetrics=new Set(['reading-minutes','reading-pages','books-finished']);

/**
 * Computes the Ritual state every surface shows, once: stored entries plus values derived from connected trackers.
 * Source owners are read, never written; a source that has not loaded yet leaves its days unknown, not missed.
 */
export function ConnectedRitualsProvider({timeZone,children}:{timeZone:string;children:ReactNode}){
 const {state}=useRituals(),wellness=useWellness(),planner=usePlanner(),whimsy=useWhimsyData({autoload:false}),today=useMuseToday(timeZone);
 const connected=state.rituals.filter(r=>r.connection);
 const needsReading=connected.some(r=>readingMetrics.has(r.connection!.metric));
 const {load}=whimsy;
 useEffect(()=>{if(needsReading)void load();},[needsReading,load]);
 // Journal days load only when a ritual is connected to them; the journal stays the only record.
 const needsJournal=connected.some(r=>r.connection!.metric==='journal-days');
 const [journal,setJournal]=useState<ProgressSources['journal']>();
 useEffect(()=>{if(!needsJournal)return;let live=true;const client=createMuseBrowserClient();void journalDays(client,'2000-01-01').then(days=>{if(live)setJournal({days});}).catch(()=>undefined);return()=>{live=false;};},[needsJournal]);
 // Apple Health: Muse for iPhone saves one total per day and Health type (health_daily_metrics); the web only reads
 // the types a ritual is connected to, a page at a time (the API returns at most 1000 rows per request).
 const healthKeys=[...new Set(connected.filter(r=>r.connection!.metric==='health'&&r.connection!.typeId).map(r=>r.connection!.typeId!))].sort().join('|');
 const [health,setHealth]=useState<ProgressSources['health']>();
 useEffect(()=>{if(!healthKeys)return;let live=true;const client=createMuseBrowserClient();void (async()=>{
  const days:{date:string;metric:string;value:number}[]=[];
  for(let from=0;;from+=1000){const {data,error}=await client.from('health_daily_metrics').select('local_date,metric,value').in('metric',healthKeys.split('|')).order('local_date').range(from,from+999);if(error)throw error;for(const r of data)days.push({date:r.local_date,metric:r.metric,value:Number(r.value)});if(data.length<1000)break;}
  if(live)setHealth({days});
 })().catch(()=>undefined);return()=>{live=false;};},[healthKeys]);
 const wellnessState=wellness.status.loaded&&!wellness.status.error?wellness.state:undefined;
 const plannerState=planner.status?.loaded&&!planner.status.error?planner.state:undefined;
 const records=whimsy.status.loaded&&!whimsy.status.error?whimsy.records:null;
 const value=useMemo<View>(()=>{
  const sources:ProgressSources={timeZone,wellness:wellnessState,planner:plannerState,reading:records?{sessions:records.sessions,books:records.books}:undefined,journal,health};
  if(!state.rituals.some(r=>r.connection)||!today)return {state,derived:new Map(),sources,today,issues:[],waiting:false};
  const result=withConnections(state,sources,today);
  return {state:result.state,derived:result.derived,sources,today,issues:result.issues,waiting:result.unavailable};
 },[state,wellnessState,plannerState,records,today,timeZone,journal,health]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Display state for Rituals, Daily Edit and Insights. Writes still go through useRituals().dispatch. */
export function useRitualView():View{
 const view=useContext(Context),{state}=useRituals();
 return view??{state,derived:new Map(),sources:{timeZone:'UTC'},today:'',issues:[],waiting:false};
}
