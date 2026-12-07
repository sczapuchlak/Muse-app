import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { debtLabUnavailable, endDebtPlan, readDebtPlans, readDebtSettings, saveDebtPlan, saveDebtSettings, type DebtSettings } from '@/lib/debt-lab-store';
import type { DebtPlan } from '@/lib/debt-lab';
import { useProfile } from '@native/data/session';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';

type Data={owner:string;phase:'loading'|'ready'|'unavailable'|'error';settings:DebtSettings;plans:DebtPlan[]};
const empty=(owner:string):Data=>({owner,phase:'loading',settings:{customOrder:[],excluded:[]},plans:[]});
/** Same Debt Lab tables/RPC as Web. Confirmed writes, account isolation, and no ledger mutations. */
export function useDebtLab(){
 const profile=useProfile(),owner=useRef(profile.id),lock=useRef(false),epoch=useRef(0);owner.current=profile.id;
 const [data,setData]=useState<Data>(()=>empty(profile.id)),[error,setError]=useState(''),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;const id=profile.id;const read=()=>{if(lock.current)return;const token=++epoch.current;if(PREVIEW){setData(old=>old.owner===id?{...old,phase:'ready'}:{...empty(id),phase:'ready'});return;}void Promise.all([readDebtSettings(supabase()),readDebtPlans(supabase())]).then(([settings,plans])=>{if(live&&token===epoch.current&&!lock.current)setData({owner:id,phase:'ready',settings,plans});}).catch(e=>{if(live&&token===epoch.current)setData(old=>({...(old.owner===id?old:empty(id)),owner:id,phase:debtLabUnavailable(e)?'unavailable':'error'}));});};read();const sub=AppState.addEventListener('change',v=>{if(v==='active')read();});return()=>{live=false;sub.remove();};},[profile.id,attempt]);
 async function write(kind:'settings'|'save'|'end',value:DebtSettings|DebtPlan,on?:string){if(lock.current||data.owner!==profile.id||data.phase!=='ready')return false;const id=profile.id;lock.current=true;epoch.current++;setBusy(true);setError('');try{if(!PREVIEW){if(kind==='settings')await saveDebtSettings(supabase(),value as DebtSettings);else if(kind==='save')await saveDebtPlan(supabase(),value as DebtPlan);else await endDebtPlan(supabase(),(value as DebtPlan).id,on!);}if(owner.current!==id)return false;setData(old=>kind==='settings'?{...old,settings:value as DebtSettings}:kind==='save'?{...old,plans:[value as DebtPlan,...old.plans.map(p=>p.endedOn?p:{...p,endedOn:(value as DebtPlan).startedOn>p.startedOn?(value as DebtPlan).startedOn:p.startedOn})]}:{...old,plans:old.plans.map(p=>p.id===(value as DebtPlan).id?{...p,endedOn:on}:p)});return true;}catch{if(owner.current===id)setError('That didn’t save. Check your connection and try again.');return false;}finally{lock.current=false;setBusy(false);if(owner.current!==id)setAttempt(n=>n+1);}}
 const current=data.owner===profile.id?data:empty(profile.id);
 return {...current,busy,error:current.owner===data.owner?error:'',active:current.plans.find(p=>!p.endedOn),changeSettings:(s:DebtSettings)=>write('settings',s),savePlan:(p:DebtPlan)=>write('save',p),endPlan:(p:DebtPlan,today:string)=>write('end',p,today>p.startedOn?today:p.startedOn),retry:()=>setAttempt(n=>n+1)};
}
