import { fonts } from '@native/theme/tokens';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { currentPaycheck, formatMoney, moneyError, moneyText, parseMoney, paycheckSummary, planLabel, templateFromPaycheck, type MoneyAction, type MoneyState, type MoneyTransaction, type Paycheck } from '@/lib/money';
import { planCategory, recurringEdits, expectedOccurrences, fundingActions, namesMatch, occurrenceRecord, occurrenceStatus, paycheckFor, planActual, planRows, reconcile, type BillOccurrence, type PlanRow } from '@/lib/money-reconcile';
import { linkable } from '@/lib/recurring-board';
import { shiftDate } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Field } from '@native/components/Controls';
import { Divider } from '@native/components/Surfaces';
import { Sheet } from '@native/components/Screen';
import { ChoiceMenu, MuseButton, mixColor } from '@native/components/MusePrimitives';
import { Icon, IconTile } from '@native/components/Icon';
import { OverflowMenu, type OverflowAction } from '@native/components/OverflowMenu';
import { accentColor } from '@native/theme/accent';
import {useMoneyCardTheme as useTheme} from './useMoneyCardTheme';
import { AllocationRing, Facts, MoneyNumeral, MoneyPages, MoneyPanel } from './MoneyOverview';
import type { MoneyEditing } from './MoneyManage';

const short=(date:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`));
const ids=()=>({bill:crypto.randomUUID(),allocation:crypto.randomUUID()});
type Props={state:MoneyState;today:string;ready:boolean;dispatch:(a:MoneyAction)=>void;getState:()=>MoneyState;onOpen:(r:MoneyEditing)=>void;onTransaction:(r:MoneyTransaction)=>void;onRecurring:()=>void};
/** The original one-paycheck canvas. Automatic due rows are projections until an explicit save. */
export function MoneyPaychecks({state,today,ready,dispatch,getState,onOpen,onTransaction,onRecurring}:Props){
 const {theme}=useTheme(),c=theme.c;
 const [chosen,setChosen]=useState(''),[detail,setDetail]=useState<PlanRow|null>(null),[fund,setFund]=useState<{occurrence:BillOccurrence;paycheckId:string;amount:number}|null>(null),[problem,setProblem]=useState('');
 const ordered=[...state.paychecks].sort((a,b)=>a.periodStart.localeCompare(b.periodStart)||a.receivedDate.localeCompare(b.receivedDate)||a.id.localeCompare(b.id)),current=currentPaycheck(state,today),paycheck=state.paychecks.find(p=>p.id===chosen)??current??ordered.at(-1),summary=paycheck?paycheckSummary(state,paycheck):null,at=paycheck?ordered.findIndex(p=>p.id===paycheck.id):-1,before=ordered[at-1],after=ordered[at+1];
 const strip=(found?:boolean)=>({gap:4,paddingVertical:8,paddingHorizontal:13,borderRadius:13,borderWidth:1,borderColor:found?mixColor(c.chart3,.4,'transparent'):c.divider,backgroundColor:found?mixColor(c.chart3,.09,'transparent'):'transparent'});
 const save=(a:MoneyAction)=>{if(!ready)return false;const error=moneyError(getState(),a);setProblem(error??'');if(error)return false;dispatch(a);return true;};
 const run=(actions:MoneyAction[])=>{for(const a of actions)if(!save(a))return false;return true;};
 const add=()=>onOpen({kind:'paycheck',r:{id:crypto.randomUUID(),name:'Paycheck',receivedDate:today,periodStart:today,periodEnd:shiftDate(today,13),autoBills:true}});
 const plan=paycheck?planRows(state,paycheck):null,rows=[...(plan?.rows??[])].sort((a,b)=>Number(!a.occurrence)-Number(!b.occurrence)||(a.occurrence&&b.occurrence?a.occurrence.dueDate.localeCompare(b.occurrence.dueDate)||a.name.localeCompare(b.name):0));
 const due=paycheck?expectedOccurrences(state,paycheck.periodStart,paycheck.periodEnd).filter(o=>paycheckFor(state,o.dueDate)?.id===paycheck.id):[],statuses=['upcoming','due','partial','paid','overdue'].map(s=>({s,n:due.filter(o=>occurrenceStatus(o,today)===s).length})).filter(x=>x.n);
 const review=paycheck?reconcile(state).review.filter(r=>r.date>=paycheck.periodStart&&r.date<=paycheck.periodEnd):[];
 const newRow=()=>{if(paycheck)onOpen({kind:'row',r:{id:crypto.randomUUID(),paycheckId:paycheck.id,name:'',plannedCents:0}});};
 const edit=(row:PlanRow)=>{const own=state.allocations.find(a=>a.id===row.id);if(own)onOpen({kind:'row',r:own});else if(row.occurrence)setFund({occurrence:row.occurrence,paycheckId:row.paycheckId,amount:row.plannedCents});};
 const found=rows.flatMap(row=>{if(!row.occurrence||row.occurrence.payments.length||row.expectedCents===undefined)return [];const tx=linkable(state,row.occurrence).find(t=>!t.allocationId&&namesMatch(t.merchant,row.occurrence!.name)&&Math.abs(t.amountCents-row.expectedCents!)<=row.expectedCents!*(row.estimated ? .3 : .02));return tx?[{row,tx}]:[];}).filter((x,i,all)=>all.findIndex(y=>y.tx.id===x.tx.id)===i);
 const link=(o:BillOccurrence,transaction:MoneyTransaction)=>{const record=occurrenceRecord(o,getState());if(!o.billId&&!save({type:'save',collection:'bills',record}))return;save({type:'save',collection:'transactions',record:{...transaction,billId:record.id}});};
 return <View style={{gap:10}}>
  {/* Her call (Dec 10): no Paychecks heading here; the tab already names it. */}
  <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><MuseButton label="+ New paycheck" primary onPress={add}/><View style={{flex:1}}>{ordered.length?<ChoiceMenu label="All paychecks" value={paycheck?.id??''} options={[...ordered].reverse().map(p=>({id:p.id,label:`${p.name} · ${short(p.periodStart)} – ${short(p.periodEnd)}`}))} onSelect={setChosen}/>:null}</View></View>
  {paycheck&&summary&&plan?<MoneyPanel title={paycheck.name} icon="wallet" tone={2} headless>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><MuseButton label="‹" accessibilityLabel={before?`Previous paycheck: ${before.name}`:'No earlier paycheck'} disabled={!before} onPress={()=>before&&setChosen(before.id)}/><View style={{flex:1,gap:3}}><Text variant="eyebrow" tone="muted">{!current||current.id===paycheck.id?'Current paycheck':paycheck.periodStart<current.periodStart?'Earlier paycheck':'Upcoming paycheck'}</Text><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><IconTile name="wallet" size={30} tone={2}/><Text style={{fontFamily:fonts.editorialTitle,fontSize:20.48,flexShrink:1,lineHeight:27}}>{paycheck.name}</Text></View></View><MuseButton label="›" accessibilityLabel={after?`Next paycheck: ${after.name}`:'No later paycheck'} disabled={!after} onPress={()=>after&&setChosen(after.id)}/></View>
   <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><MuseButton label="Edit paycheck" onPress={()=>onOpen({kind:'paycheck',r:paycheck})}/><MuseButton label="Save changes to template" onPress={()=>{const t=templateFromPaycheck(state,paycheck,paycheck.templateId??crypto.randomUUID(),state.templates.find(t=>t.id===paycheck.templateId)?.name??paycheck.name);save({type:'save',collection:'templates',record:t});}}/></View>
   {current&&current.id!==paycheck.id?<MuseButton label="Back to current" onPress={()=>setChosen(current.id)}/>:null}
   <Text variant="eyebrow" tone="muted">{short(paycheck.periodStart)} – {short(paycheck.periodEnd)}</Text>
   {summary.basis===undefined?<Text variant="heading">Income not recorded</Text>:<MoneyNumeral cents={summary.basis} size={32}/>}
   <Text variant="meta" tone="muted">Expected {formatMoney(paycheck.expectedCents)} · Received {formatMoney(paycheck.actualCents)}</Text>
   <Facts items={[{label:'Planned',value:formatMoney(summary.planned)},{label:'Rows',value:String(summary.rows.length)},{label:summary.remaining!==null&&summary.remaining<0?'Over plan':'Yours to assign',value:summary.remaining===null?'—':formatMoney(Math.abs(summary.remaining))}]}/>
   <AllocationRing state={state} paycheck={paycheck} onPlan={newRow}/>
<Divider/>
   <View style={strip()}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.44,color:c.text}}>Bills in this paycheck</Text><Text style={{fontFamily:fonts.ui,fontSize:13.44,color:c.muted}}>{due.length?[`${due.length} expected`,...statuses.map(x=>`${x.n} ${x.s==='partial'?'partly paid':x.s==='due'?'due today':x.s}`)].join(' · '):'None expected in these dates'}</Text><Text accessibilityRole="button" onPress={onRecurring} style={{alignSelf:'flex-end',fontFamily:fonts.ui,fontSize:13.44,color:c.link,textDecorationLine:'underline'}}>View in Recurring →</Text></View>
   {plan.standIns.length?<View style={{gap:8}}><Text variant="label">Already in your plan?</Text><Text variant="meta" tone="muted">These rows look like recurring payments, so they weren’t added twice.</Text>{plan.standIns.map(s=><View key={s.occurrence.key} style={{gap:7}}><Text variant="body">“{s.row.name}” {formatMoney(s.row.plannedCents)} · {s.occurrence.name}, due {short(s.occurrence.dueDate)}</Text><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><MuseButton label="Same, link them" onPress={()=>{const record=occurrenceRecord(s.occurrence,getState());if(!s.occurrence.billId&&!save({type:'save',collection:'bills',record}))return;save({type:'save',collection:'allocations',record:{...s.row,billId:record.id,dueDate:s.row.dueDate??s.occurrence.dueDate}});}}/><MuseButton label="Different, plan both" onPress={()=>setFund({occurrence:s.occurrence,paycheckId:paycheck.id,amount:s.expectedCents??0})}/></View></View>)}</View>:null}
   {found.map(f=><View key={f.tx.id} style={strip(true)}><Text style={{fontFamily:fonts.ui,fontSize:13.44,lineHeight:19,color:c.muted}}>“{f.tx.merchant}” {formatMoney(f.tx.amountCents)} on {short(f.tx.date)} looks like the payment for {f.row.name}.</Text><Text accessibilityRole="button" onPress={()=>link(f.row.occurrence!,f.tx)} style={{alignSelf:'flex-end',fontFamily:fonts.ui,fontSize:13.44,color:c.link,textDecorationLine:'underline'}}>Link it</Text></View>)}
   <MoneyPages key={paycheck.id} items={rows} size={12} label="planned amounts" render={row=><PlanRowItem key={row.id} row={row} state={state} today={today} getState={getState} save={save} run={run} edit={edit} onRecurring={onRecurring} onOpen={onOpen} onCounts={setDetail} onFund={(o,p,amount)=>setFund({occurrence:o,paycheckId:p,amount})}/>}/>
   <View style={{flexDirection:'row',gap:8}}><MuseButton label="+ Plan from this paycheck" style={{flex:1}} onPress={newRow}/><MuseButton label="+ Bill" onPress={()=>onOpen({kind:'bill',r:{id:crypto.randomUUID(),name:'',amountCents:0,dueDate:today,recurrence:'once',paid:false}})}/></View>
   {plan.leftOut.length?<View style={{gap:6}}><Text variant="meta" tone="muted">Left out</Text>{plan.leftOut.map(row=><MuseButton key={row.id} label={`+ ${row.name}`} onPress={()=>save({type:'remove',collection:'allocations',id:row.id})}/>)}</View>:null}
   {review.length?<View style={{gap:8}}><Text variant="label">{review.length} purchases need a plan</Text><Text variant="meta" tone="muted">They match more than one planned amount equally, so they aren’t counted yet. Choose where each belongs.</Text>{review.map(r=><MuseButton key={`${r.transactionId}/${r.amountCents}`} label={`${r.name} · ${formatMoney(r.amountCents)} · ${short(r.date)}`} onPress={()=>{const t=state.transactions.find(t=>t.id===r.transactionId);if(t)onTransaction(t);}}/>)}</View>:null}
   <Text style={{fontFamily:fonts.ui,fontSize:12.48,lineHeight:19,color:c.muted}}>Planned is what you set aside, and recurring rows start from the expected amount. Actual adds up what’s recorded: purchases in a plan’s category during this paycheck, anything linked to it, and payments on the bill it funds. A manual amount replaces those. A dash means nothing is recorded yet.</Text>
  </MoneyPanel>:<Text variant="body" tone="muted">Add a paycheck and the bills and subscriptions due in it join its plan by themselves.</Text>}
  {detail?<PlanDetails row={rows.find(r=>r.id===detail.id)??detail} state={state} onClose={()=>setDetail(null)} save={save} onOpen={r=>{setDetail(null);onOpen(r);}} onTransaction={t=>{setDetail(null);onTransaction(t);}}/>:null}
  {fund?<FundSheet initial={fund.amount} occurrence={fund.occurrence} paycheck={state.paychecks.find(p=>p.id===fund.paycheckId)!} onClose={()=>setFund(null)} onSave={amount=>{if(run(fundingActions(getState(),fund.occurrence,fund.paycheckId,amount,ids())))setFund(null);}}/>:null}
  {problem?<Text accessibilityRole="alert" tone="urgency">{problem}</Text>:null}
 </View>;
}
function FundSheet({initial,occurrence,paycheck,onSave,onClose}:{initial:number;occurrence:BillOccurrence;paycheck:Paycheck;onSave:(n:number)=>void;onClose:()=>void}){const [raw,setRaw]=useState(moneyText(initial)),amount=parseMoney(raw);return <Sheet visible title={`Fund ${occurrence.name}`} onClose={onClose} onDone={()=>amount!==undefined&&onSave(amount)} doneDisabled={amount===undefined}><Text variant="body">{paycheck.name} · Due {short(occurrence.dueDate)}</Text><Field label="Planned from this paycheck" accessibilityLabel="Funding amount" keyboardType="decimal-pad" value={raw} onChangeText={setRaw}/></Sheet>;}
function PlanDetails({row,state,onClose,save,onOpen,onTransaction}:{row:PlanRow;state:MoneyState;onClose:()=>void;save:(a:MoneyAction)=>boolean;onOpen:(r:MoneyEditing)=>void;onTransaction:(r:MoneyTransaction)=>void}){
 // components/money/ActualDetails.tsx: Planned / Actual / Remaining, the counting rule, then what was counted (or the manual amount).
 const detail=planActual(state,row),own=state.allocations.find(a=>a.id===row.id),label=planLabel(state,row),paycheck=state.paychecks.find(p=>p.id===row.paycheckId),bill=row.billId?state.bills.find(b=>b.id===row.billId):undefined,linked=!!row.billId&&!row.categoryId||'auto' in row;
 const how={linked:'Linked to this plan',bill:'Pays a bill this plan funds',category:'Matched by category'} as const;
 const rule=linked?'Only payments linked to this due date. A purchase in the same category doesn’t count here unless you link it, so nothing is guessed.':row.cardId?`Card payments recorded for ${state.cards.find(x=>x.id===row.cardId)?.name??'this card'} and linked to this plan${row.categoryId&&paycheck?`, and payments in ${label.name} dated ${short(paycheck.periodStart)} – ${short(paycheck.periodEnd)} that weren’t charged to a card (paying it from your bank account)`:''}. Purchases on the card don’t count here.`
  :row.categoryId&&paycheck?`Purchases in ${label.name} dated ${short(paycheck.periodStart)} – ${short(paycheck.periodEnd)}, unless they’re linked to another plan, marked “not from a paycheck”, or transfers.`:'Only records linked to this plan; it has no category to match.';
 const records=(list:typeof detail.counted)=>list.map((c,i)=><Pressable key={`${c.id}/${i}`} accessibilityRole="button" accessibilityLabel={`Open counted ${c.name}`} onPress={()=>{if(c.kind==='transaction'){const t=state.transactions.find(t=>t.id===c.id);if(t)onTransaction(t);}else {const p=state.payments.find(p=>p.id===c.id);if(p)onOpen({kind:'payment',r:p});}}} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1,gap:2}}><Text variant="body">{c.name}</Text><Text variant="meta" tone="muted">{how[c.how]}</Text></View><Text variant="meta" tone="muted">{short(c.date)}</Text><Text style={{fontFamily:fonts.uiSemibold,fontSize:14}}>{formatMoney(c.amountCents)}</Text></Pressable>);
 return <Sheet visible title={`${row.name}: what counts`} onClose={onClose}><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Text variant="meta" tone="muted">Planned</Text><Text variant="heading">{formatMoney(row.plannedCents)}</Text></View><View style={{flex:1}}><Text variant="meta" tone="muted">Actual</Text><Text variant="heading">{formatMoney(detail.actual)}</Text><Text variant="meta" tone="muted">{detail.source==='manual'?'Manual amount':detail.source==='recorded'?`${detail.counted.length} recorded`:'Nothing recorded yet'}</Text></View><View style={{flex:1}}><Text variant="meta" tone="muted">{detail.actual!==null&&detail.actual>row.plannedCents?'Over plan':'Remaining'}</Text><Text variant="heading">{formatMoney(Math.abs(row.plannedCents-(detail.actual??0)))}</Text></View></View>
  <Text variant="meta" tone="muted">{rule}{bill?` Funds the bill “${bill.name}” due ${short(bill.dueDate)}.`:''}</Text>
  {detail.counted.length?<><Text style={{fontFamily:fonts.uiSemibold,fontSize:14}}>Counted</Text>{records(detail.counted)}</>:null}
  {detail.source==='manual'?<><Text style={{fontFamily:fonts.uiSemibold,fontSize:14}}>Manual amount in use</Text>{detail.notCounted.length?<><Text variant="meta" tone="muted">These recorded items match this plan but aren’t added to the manual amount:</Text>{records(detail.notCounted)}</>:<Text variant="meta" tone="muted">No recorded purchases match this plan yet.</Text>}{own?<MuseButton label="Use recorded purchases instead" onPress={()=>{if(save({type:'save',collection:'allocations',record:{...own,actualCents:undefined}}))onClose();}}/>:null}</>:null}
  {detail.source==='none'?<Text variant="body" tone="muted">Nothing recorded yet. Record a purchase in Spending (or link one) and it shows up here.</Text>:null}</Sheet>;
}

const statusText={paid:'Paid',partial:'Partly paid',overdue:'Overdue',due:'Due today',upcoming:'Upcoming'} as const;
/**
 * components/money/MoneyAllocationRow.tsx on a phone (MoneyTabs.css @container ≤640px): a 3px accent stripe; name (.94rem 600),
 * the quiet meta line (Recurring chip · Due · status · funding notes) and the 24px category chip on the left; the planned amount
 * (Fraunces 600 1rem) over "Actual —" + its note on the right; the ⋯ menu with Production's actions.
 * The status pill is what Production shows her: Reading Plans' .muse-plan-status (2px dark outline) is loaded app-wide once Books has been opened.
 */
function PlanRowItem({row,state,today,getState,save,run,edit,onRecurring,onOpen,onCounts,onFund}:{row:PlanRow;state:MoneyState;today:string;getState:()=>MoneyState;save:(a:MoneyAction)=>boolean;run:(a:MoneyAction[])=>boolean;edit:(r:PlanRow)=>void;onRecurring:()=>void;onOpen:(r:MoneyEditing)=>void;onCounts:(r:PlanRow)=>void;onFund:(o:BillOccurrence,p:string,n:number)=>void}){
 const {theme}=useTheme(),c=theme.c;
 const detail=planActual(state,row),actual=detail.actual,label=planLabel(state,row),ink=label.accent?accentColor(theme,label.accent):c.border,own=row.auto?undefined:state.allocations.find(a=>a.id===row.id),o=row.occurrence,def=row.recurring,categoryId=planCategory(state,row),category=state.categories.find(x=>x.id===categoryId);
 const status=o?occurrenceStatus(o,today):null,inactive=def&&def.status!=='active'?def.status==='paused'?'Paused in Recurring':'Canceled in Recurring':'',left=row.expectedCents!==undefined&&o?.recurringId?Math.max(0,row.expectedCents-(row.fundedCents??0)-(row.auto?row.plannedCents:0)):0,unknown=!!row.auto&&row.expectedCents===undefined,elsewhere=o?o.fundedBy.filter(a=>a.paycheckId!==row.paycheckId&&a.plannedCents>0):[];
 const fromMaster=!!def&&!own?.categoryId;
 const setCategory=(id:string)=>{if(fromMaster&&def)run(recurringEdits(getState(),{...def,categoryId:id||undefined},today));else if(own)save({type:'save',collection:'allocations',record:{...own,categoryId:id||undefined,subcategoryId:id===own.categoryId?own.subcategoryId:undefined}});else edit(row);};
 const here=state.paychecks.find(p=>p.id===row.paycheckId),others=o&&here?[...state.paychecks].sort((a,b)=>a.periodStart.localeCompare(b.periodStart)).filter(p=>p.id!==here.id&&!o.fundedBy.some(a=>a.paycheckId===p.id)):[],before=others.filter(p=>here&&p.periodStart<here.periodStart).slice(-2),after=others.filter(p=>here&&p.periodStart>=here.periodStart).slice(0,1);
 const loose=o&&row.auto?state.allocations.filter(a=>a.paycheckId===row.paycheckId&&!a.billId&&!a.cardId).slice(0,5):[];
 const setPaid=(paid:boolean)=>{if(o)save({type:'save',collection:'bills',record:{...occurrenceRecord(o,getState()),paid}});};
 const openMaster=()=>{if(def)onOpen({kind:'recurring',r:def});else if(o)onOpen({kind:'bill',r:occurrenceRecord(o,state)});};
 const actions:OverflowAction[]=[{id:'counts',label:'What counts toward this',onSelect:()=>onCounts(row)},{id:'edit',label:row.auto?'Change the amount here':'Edit planned amount',onSelect:()=>edit(row)},
  ...(o?[...(left>0&&own?[{id:'rest',label:`Fund the other ${formatMoney(left)} here`,onSelect:()=>{save({type:'save',collection:'allocations',record:{...own,plannedCents:own.plannedCents+left}});}}]:[]),
   ...(row.auto||left>0?[...before,...after]:[]).map(p=>({id:`from-${p.id}`,label:`Fund part from ${p.name}${others.filter(q=>q.name===p.name).length>1?` (${short(p.periodStart)})`:''}`,onSelect:()=>onFund(o,p.id,left||Math.round(row.plannedCents/2))})),
   ...loose.map(a=>({id:`same-${a.id}`,label:`It’s already “${a.name}”`,onSelect:()=>{const record=occurrenceRecord(o,getState());if(!o.billId&&!save({type:'save',collection:'bills',record}))return;save({type:'save',collection:'allocations',record:{...a,billId:record.id,dueDate:a.dueDate??o.dueDate}});}})),
   ...(status!=='paid'?[{id:'paid',label:`Mark ${short(o.dueDate)} paid`,onSelect:()=>setPaid(true)}]:o.confirmed?[{id:'unpaid',label:'Undo paid',onSelect:()=>setPaid(false)}]:[]),
   {id:'master',label:def?'Open in Recurring':'Open the bill',onSelect:openMaster}]:[]),
  ...(o?.recurringId?[{id:'out',label:'Leave out of this paycheck',destructive:true,onSelect:()=>{const now=getState();if(own?.categoryId&&!save({type:'remove',collection:'allocations',id:own.id}))return;run(fundingActions(own?.categoryId?{...now,allocations:now.allocations.filter(a=>a.id!==own.id)}:now,o,row.paycheckId,0,ids()));}}]
   :own?[{id:'remove',label:'Remove planned amount',destructive:true,onSelect:()=>Alert.alert('Remove planned amount?',row.name,[{text:'Keep',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>{save({type:'remove',collection:'allocations',id:own.id});}}])}]:[])];
 const note=o?`Due ${short(o.dueDate)}`:row.dueDate?`Due ${short(row.dueDate)}`:'';
 const meta={fontFamily:fonts.ui,fontSize:11.84,lineHeight:16.6,color:c.muted} as const;
 const notes=[elsewhere.length?`${formatMoney(elsewhere.reduce((n,a)=>n+a.plannedCents,0))} from ${elsewhere.length===1?state.paychecks.find(p=>p.id===elsewhere[0].paycheckId)?.name??'another paycheck':`${elsewhere.length} other paychecks`}`:'',left>0&&!inactive?`${formatMoney(left)} left to fund`:'',own&&!own.categoryId&&def?.amountCents!==undefined&&row.expectedCents===def.amountCents&&own.plannedCents!==def.amountCents&&!elsewhere.length?`of ${formatMoney(def.amountCents)}`:''].filter(Boolean);
 const over=actual!==null&&actual>row.plannedCents;
 return <View style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,paddingLeft:14,borderBottomWidth:1,borderColor:c.divider}}>
  <View pointerEvents="none" style={{position:'absolute',left:0,top:12,bottom:12,width:3,borderRadius:4,backgroundColor:ink}}/>
  <View style={{flex:1,minWidth:0,gap:2}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`Edit planned amount ${row.name}`} onPress={()=>edit(row)}><Text numberOfLines={1} style={{fontFamily:fonts.uiSemibold,fontSize:15,lineHeight:19.5,color:c.text}}>{row.name}</Text></Pressable>
   {note||o?<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',rowGap:3}}>
    {o?.recurringId?<Pressable accessibilityRole="button" accessibilityLabel={`${row.name} comes from Recurring. Open it.`} onPress={onRecurring} style={{flexDirection:'row',alignItems:'center',gap:4,marginRight:6,paddingHorizontal:7,borderRadius:999,backgroundColor:mixColor(c.chart5,.17,'transparent')}}><Icon name="sort" size={10} color={mixColor(c.chart5,.4,c.text)}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:10.24,lineHeight:16.4,color:mixColor(c.chart5,.4,c.text)}}>Recurring</Text></Pressable>:null}
    {note?<Text style={meta}>{note}</Text>:null}
    {status?<><Text style={meta}> · </Text><View style={{paddingVertical:1,paddingLeft:3,paddingRight:10,borderRadius:999,borderWidth:2,borderColor:'#120c1f'}}><Text style={{fontFamily:status==='overdue'?fonts.uiSemibold:fonts.uiBold,fontSize:11.52,lineHeight:15,color:c.text}}>{inactive||statusText[status]}</Text></View></>:null}
    {notes.map(n=><Text key={n} style={meta}> · {n}</Text>)}
   </View>:null}
   <View style={{alignSelf:'flex-start',maxWidth:'100%',marginTop:3}}><ChoiceMenu small searchable label={`Category for ${row.name}`} valueLabel={category?label.name:label.legacy?`${label.name} · choose a category`:row.cardId?label.name:o?'Uncategorized':'Choose a category'} value={categoryId??''}
    options={[{id:'',label:o?'Uncategorized':'Unassigned'},...state.categories.filter(x=>!x.archived||x.id===categoryId).map(x=>({id:x.id,label:x.name,accent:x.accent?accentColor(theme,x.accent):undefined}))]} onSelect={setCategory}/></View>
  </View>
  <View style={{alignItems:'flex-end',gap:2,maxWidth:'45%'}}>
   <Text accessibilityLabel={unknown?'Planned amount not set':`Planned ${formatMoney(row.plannedCents)}`} style={{fontFamily:fonts.editorialSemibold??fonts.editorial,fontSize:16,lineHeight:21,color:c.text,fontVariant:['tabular-nums']}}>{unknown?'—':`${row.auto&&row.estimated?'≈ ':''}${formatMoney(row.plannedCents)}`}</Text>
   {unknown?<Text style={{...meta,fontSize:10.88}}>Amount not set</Text>:null}
   <Text accessibilityLabel={`Actual ${formatMoney(actual)}`} style={{fontFamily:fonts.uiMedium,fontSize:11.84,lineHeight:16.6,color:c.muted,textAlign:'right'}}>Actual {formatMoney(actual)}</Text>
   <Text style={{fontFamily:over?fonts.uiBold:fonts.uiMedium,fontSize:10.88,lineHeight:14,color:over?c.text:c.muted,textAlign:'right'}}>{actual===null?'Not recorded yet':actual===row.plannedCents?'On plan':over?`${formatMoney(actual-row.plannedCents)} over`:`${formatMoney(row.plannedCents-actual)} under`}{detail.source==='manual'?' · manual':''}</Text>
  </View>
  <View style={{width:32,alignItems:'center'}}><OverflowMenu label={row.name} actions={actions} trigger={(open)=><Pressable accessibilityRole="button" accessibilityLabel={`More options for ${row.name}`} hitSlop={8} onPress={open} style={{width:32,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="more" size={18} color={c.text}/></Pressable>}/></View>
 </View>;
}
