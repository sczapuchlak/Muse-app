import {accentStyle} from "@/lib/appearance-values";
import { formatMoney,paycheckPeriod,planLabel } from "@/lib/money";
import { fundingActions,occurrenceRecord,occurrenceStatus,planActual,planCategory,recurringEdits,type PlanRow } from "@/lib/money-reconcile";
import { useState } from "react";
import { ActualDetails } from "./ActualDetails";
import { shortDate } from "@/lib/display-date";
import { useMoney } from "./MoneyStore";
import type { MoneyOpen } from "./MoneyEditors";
import { MuseChoiceMenu } from "../MuseChoiceMenu";
import { MuseOverflowMenu,type OverflowAction } from "../MuseOverflowMenu";
import { MuseIcon } from "../MuseIcon";
const statusText={paid:"Paid",partial:"Partly paid",overdue:"Overdue",due:"Due today",upcoming:"Upcoming"} as const;
// The Recurring status pill's icons (recurring/RecurringRow.tsx stateIcon).
const statusIcon:Record<string,"check"|"timer"|"pause"|"info"|undefined>={paid:"check",upcoming:"timer",due:"timer",partial:"timer",overdue:"info",paused:"pause"};
const anchor=()=>document.activeElement instanceof HTMLElement?document.activeElement:document.body;
/** One row of a paycheck's plan. A recurring row (auto, or one that was changed) wears its payment's category and opens it;
 *  an automatic row stores nothing until its amount is changed here. */
export function MoneyAllocationRow({allocation:row,today,onOpen}:{allocation:PlanRow;today:string;onOpen:MoneyOpen}) {
 const {state,dispatch}=useMoney(),detail=planActual(state,row),actual=detail.actual,[details,setDetails]=useState<HTMLElement|null>(null),label=planLabel(state,row),own=row.auto?undefined:state.allocations.find((a)=>a.id===row.id),o=row.occurrence,def=row.recurring,categoryId=planCategory(state,row),category=state.categories.find((item)=>item.id===categoryId);
 const status=o?occurrenceStatus(o,today):null,inactive=def&&def.status!=="active"?def.status==="paused"?"Paused in Recurring":"Canceled in Recurring":"",left=row.expectedCents!==undefined&&o?.recurringId?Math.max(0,row.expectedCents-(row.fundedCents??0)-(row.auto?row.plannedCents:0)):0,unknown=!!row.auto&&row.expectedCents===undefined,elsewhere=o?o.fundedBy.filter((a)=>a.paycheckId!==row.paycheckId&&a.plannedCents>0):[];
 const fromMaster=!!def&&!own?.categoryId;
 const run=(actions:ReturnType<typeof fundingActions>)=>{for(const action of actions)dispatch(action);},ids=()=>({bill:crypto.randomUUID(),allocation:crypto.randomUUID()});
 const key=o?.billId??o?.key??"",openEdit=()=>{if(own)onOpen({kind:'allocation',initial:own,anchor:anchor()});else if(o)onOpen({kind:'allocation',paycheckId:row.paycheckId,fund:{key,name:row.name,dueDate:o.dueDate,plannedCents:row.plannedCents},anchor:anchor()});};
 const fundFrom=(paycheckId:string)=>{if(o)onOpen({kind:'allocation',paycheckId,fund:{key,name:row.name,dueDate:o.dueDate,plannedCents:left||Math.round(row.plannedCents/2)},anchor:anchor()});};
 const openMaster=()=>{if(def)onOpen({kind:'recurring',initial:def,anchor:anchor()});else if(o)onOpen({kind:'bill',initial:occurrenceRecord(o,state),anchor:anchor()});};
 const setCategory=(id:string)=>{if(fromMaster&&def)run(recurringEdits(state,{...def,categoryId:id||undefined},today));else if(own)dispatch({type:'save',collection:'allocations',record:{...own,categoryId:id||undefined,subcategoryId:id===own.categoryId?own.subcategoryId:undefined}});};
 // Paychecks this date could also be set aside from: the two before it and the one after.
 const here=state.paychecks.find((p)=>p.id===row.paycheckId),others=o&&here?[...state.paychecks].sort((a,b)=>a.periodStart.localeCompare(b.periodStart)).filter((p)=>p.id!==here.id&&!o.fundedBy.some((a)=>a.paycheckId===p.id)):[],before=others.filter((p)=>here&&p.periodStart<here.periodStart).slice(-2),after=others.filter((p)=>here&&p.periodStart>=here.periodStart).slice(0,1);
 const loose=o&&row.auto?state.allocations.filter((a)=>a.paycheckId===row.paycheckId&&!a.billId&&!a.cardId).slice(0,5):[];
 const setPaid=(paid:boolean)=>{if(o)dispatch({type:'save',collection:'bills',record:{...occurrenceRecord(o,state),paid}});};
 const actions:OverflowAction[]=[{id:'counts',label:'What counts toward this',onSelect:()=>setDetails(anchor())},{id:'edit',label:row.auto?'Change the amount here':'Edit planned amount',onSelect:openEdit},
  ...(o?[...(left>0&&own?[{id:'rest',label:`Fund the other ${formatMoney(left)} here`,onSelect:()=>dispatch({type:'save',collection:'allocations',record:{...own,plannedCents:own.plannedCents+left}})}]:[]),
   ...(row.auto||left>0?[...before,...after]:[]).map((p)=>({id:`from-${p.id}`,label:`Fund part from ${p.name}${others.filter((q)=>q.name===p.name).length>1?` (${shortDate(paycheckPeriod(p).start)})`:''}`,onSelect:()=>fundFrom(p.id)})),
   ...loose.map((a)=>({id:`same-${a.id}`,label:`It’s already “${a.name}”`,onSelect:()=>{const record=occurrenceRecord(o,state);if(!o.billId)dispatch({type:'save',collection:'bills',record});dispatch({type:'save',collection:'allocations',record:{...a,billId:record.id,dueDate:a.dueDate??o.dueDate}});}})),
   ...(status!=='paid'?[{id:'paid',label:`Mark ${shortDate(o.dueDate)} paid`,onSelect:()=>setPaid(true)}]:o.confirmed?[{id:'unpaid',label:'Undo paid',onSelect:()=>setPaid(false)}]:[]),
   {id:'master',label:def?'Open in Recurring':'Open the bill',onSelect:openMaster}]:[]),
  ...(o?.recurringId?[{id:'out',label:'Leave out of this paycheck',destructive:true,onSelect:()=>{if(own?.categoryId)dispatch({type:'remove',collection:'allocations',id:own.id});run(fundingActions(own?.categoryId?{...state,allocations:state.allocations.filter((a)=>a.id!==own.id)}:state,o,row.paycheckId,0,ids()));}}]:own?[{id:'remove',label:'Remove planned amount',destructive:true,onSelect:()=>dispatch({type:'remove',collection:'allocations',id:own.id})}]:[])];
 const due=o?.dueDate??row.dueDate,variance=actual===null?null:actual-row.plannedCents;
 const vsText=actual===null?'Not recorded yet':variance===0?'On plan':variance!>0?`${formatMoney(variance!)} over`:`${formatMoney(-variance!)} under`;
 // Funding notes that used to sit under the name: one quiet line, only on the rows that have them.
 const notes=[elsewhere.length>0&&`${formatMoney(elsewhere.reduce((n,a)=>n+a.plannedCents,0))} from ${elsewhere.length===1?state.paychecks.find((p)=>p.id===elsewhere[0].paycheckId)?.name??'another paycheck':`${elsewhere.length} other paychecks`}`,left>0&&!inactive&&`${formatMoney(left)} left to fund`,!!own&&!own.categoryId&&def?.amountCents!==undefined&&row.expectedCents===def.amountCents&&own.plannedCents!==def.amountCents&&!elsewhere.length&&`of ${formatMoney(def.amountCents)}`].filter(Boolean).join(' · ');
 /* One table row, laid out like a Recurring row: name, category, due, status, planned, actual, vs plan, ⋯; the left stripe is the category colour. */
 return <li className="muse-plan-row" data-money-accent={label.accent} style={accentStyle(label.accent)} data-auto={row.auto} data-state={actual===null?"unrecorded":actual>row.plannedCents?"over":"within"} data-status={status??undefined}>
 <span className="muse-plan-name"><span className="muse-plan-name-line"><button className="muse-ledger-name" type="button" title={row.name} onClick={openEdit}>{row.name}</button>{o?.recurringId&&<button type="button" className="muse-plan-origin" title={`Open ${row.name} in Recurring`} aria-label={`${row.name} comes from Recurring. Open it.`} onClick={openMaster}><MuseIcon name="sort" size={10}/><span>Recurring</span></button>}</span>{notes&&<small title={notes}>{notes}</small>}</span>
 <span className="muse-plan-category"><MuseChoiceMenu variant="chip" label={`Category for ${row.name}`} valueLabel={category?label.name:label.legacy?`${label.name} · choose a category`:row.cardId?label.name:o?'Uncategorized':'Choose a category'} searchable options={[{id:'',label:o?'Uncategorized':'Unassigned'},...state.categories.filter((item)=>!item.archived||item.id===categoryId).map((item)=>({id:item.id,label:item.name,accent:item.accent}))]} selectedIds={[categoryId??'']} onSelect={setCategory}/></span>
 <span className="muse-plan-due">{due?<><time dateTime={due}>{shortDate(due)}</time><small> · {new Date(`${due}T12:00:00Z`).toLocaleDateString(undefined,{weekday:'short',timeZone:'UTC'})}</small></>:<small>No date</small>}</span>
 <span className="muse-plan-state">{status?<span className="muse-rec-state" data-state={inactive?'paused':status} title={inactive||statusText[status]}>{statusIcon[inactive?'paused':status]&&<MuseIcon name={statusIcon[inactive?'paused':status]!} size={13}/>}<span>{inactive?inactive.replace(/ in Recurring$/,''):statusText[status]}</span></span>:<span className="muse-rec-state" data-state="none" title="No status: this plan line isn't a dated bill">Not scheduled</span>}</span>
 <strong className="muse-plan-amount" aria-label={unknown?'Planned amount not set':`Planned ${formatMoney(row.plannedCents)}`} data-unset={unknown||undefined}><span className="muse-money-mobile-label">{row.auto?'Expected':'Planned'}</span>{unknown?'Not set':<>{row.auto&&row.estimated?'≈ ':''}{formatMoney(row.plannedCents)}</>}</strong>
 <span className="muse-plan-amount muse-plan-actual" aria-label={`Actual ${formatMoney(actual)}`}><span className="muse-money-mobile-label">Actual</span>{actual===null?'—':formatMoney(actual)}{detail.source==='manual'&&<small> · manual</small>}<small className="muse-plan-vs-inline">{vsText}</small></span>
 <span className="muse-plan-vs" data-tone={actual===null?'none':variance!>0?'over':'ok'}>{vsText}</span>
 <MuseOverflowMenu label={row.name} actions={actions}/>{details&&<ActualDetails allocation={row} anchor={details} onClose={()=>setDetails(null)}/>}</li>;
}
