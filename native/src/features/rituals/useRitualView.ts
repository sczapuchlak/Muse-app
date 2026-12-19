import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { withConnections } from '@/lib/ritual-connections';
import type { ProgressSources } from '@/lib/progress/engine';
import { journalDays } from '@/lib/journal/persistence';
import { useBooks } from '@native/features/books/shared';
import { stores, useModule } from '@native/data/stores';
import { useProfile } from '@native/data/session';
import { useToday } from '@native/data/hooks';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useHealthSync } from '@native/health/sync';

/** Read-only connection projection, matching web ConnectedRituals. Source records are never copied or written. */
export function useRitualView() {
 const [base,store]=useModule(stores.rituals),[wellness]=useModule(stores.wellness),[planner]=useModule(stores.planner);
 const reading=useBooks(),profile=useProfile(),today=useToday(),health=useHealthSync();
 const needsJournal=base.state.rituals.some(r=>r.connection?.metric==='journal-days');
 const [journal,setJournal]=useState<{owner:string;value:ProgressSources['journal']}|null>(null);
 useEffect(()=>{
  if(!needsJournal)return;let live=true;
  const read=()=>{if(PREVIEW){setJournal({owner:profile.id,value:{days:[]}});return;}void journalDays(supabase(),'2000-01-01').then(days=>{if(live)setJournal({owner:profile.id,value:{days}});}).catch(()=>{if(live)setJournal(null);});};
  read();const sub=AppState.addEventListener('change',s=>{if(s==='active')read();});return()=>{live=false;sub.remove();};
 },[needsJournal,profile.id]);
 const sources=useMemo<ProgressSources>(()=>({timeZone:profile.timeZone,wellness:wellness.loaded&&!wellness.error?wellness.state:undefined,planner:planner.loaded&&!planner.error?planner.state:undefined,reading:reading.records&&!reading.error?{books:reading.records.books,sessions:reading.records.sessions}:undefined,journal:journal?.owner===profile.id?journal.value:undefined,health:health.enabled?{days:health.days}:undefined}),[health.enabled,health.days,profile.id,profile.timeZone,wellness.loaded,wellness.error,wellness.state,planner.loaded,planner.error,planner.state,reading.records,reading.error,journal]);
 const projection=useMemo(()=>withConnections(base.state,sources,today),[base.state,sources,today]);
 const view=useMemo(()=>({...base,state:projection.state}),[base,projection.state]);
 return {view,store,sources,today,issues:projection.issues,waiting:projection.unavailable};
}
