import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  currentPaycheck, paycheckSummary, comingUp, formatMoney, monthPeriod, periodTransactions, spendingTotal, categorySpending,
  parseMoney, moneyText, moneyError, utilization, allocationActual, movementKind, paycheckPeriod, type MoneyPeriod, type MoneyTransaction, type MoneyAction,
} from '@/lib/money';
import { shiftDate, validDate } from '@/lib/dates';
import { Screen, Section, Sheet, DateStepper } from '@native/components/Screen';
import { MoneyManage, MoneyRecordEditor, type MoneyEditing } from './MoneyManage';
import { TransactionSheet } from './TransactionSheet';
import { useTabBack } from '@native/components/useTabBack';
import { ModuleNav } from '@native/components/ModuleNav';
import { MoneyPaychecks } from './MoneyPaychecks';
import { MoneyRecurring } from './MoneyRecurring';
import { MoneyCards } from './MoneyCards';
import { MoneyCategories } from './MoneyCategories';
import { MoneySpending } from './MoneySpending';
import {MoneyMotionProvider} from './MoneyDecor';
import { MoneyOverview } from './MoneyOverview';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { moduleTabs } from '@native/navigation/moduleTabs';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Progress, Row, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule, refresh } from '@native/data/stores';
import { useSelectedDate, monthDay, relativeDay } from '@native/data/hooks';
import { SkyColors, useTheme } from '@native/theme/ThemeProvider';
import { useInk } from '@native/theme/ink';
import { accentColor } from '@native/theme/accent';

type MStore = ReturnType<typeof stores.money>;
type MView = ReturnType<MStore['getSnapshot']>;
type Tab = 'overview' | 'paychecks' | 'spending' | 'recurring' | 'cards' | 'categories';

/**
 * Money on iPhone. Every number comes from lib/money.ts (paycheck plans, spending, coming up, card
 * utilization) — the same functions the web uses, so the two can never disagree.
 */
export function MoneyScreen() {
  const sel=useSelectedDate(),today=sel.today;
  const [tab, setTab] = useState<Tab>('overview'), back = useTabBack(tab, setTab);
  const [request,setRequest]=useState<MoneyEditing|null>(null),[periodMode,setPeriodMode]=useState<'paycheck'|'month'|'custom'>('paycheck'),[paycheckId,setPaycheck]=useState(''),[month,setMonth]=useState(sel.date.slice(0,7)),[start,setStart]=useState(sel.date),[end,setEnd]=useState(sel.date);
  const [view, store] = useModule(stores.money);
  const [editing, setEditing] = useState<MoneyTransaction | 'new' | null>(null);
  const act=(action:MoneyAction)=>{const current=store.getSnapshot();if(!current.loaded||current.error)return;const error=moneyError(current.state,action);if(error)Alert.alert('Transaction unchanged',error);else store.dispatch(action);};
  const paycheck=view.state.paychecks.find(p=>p.id===paycheckId)??currentPaycheck(view.state,sel.date);
  const period:MoneyPeriod=periodMode==='month'?monthPeriod(`${month}-01`):periodMode==='custom'&&validDate(start)&&validDate(end)&&start<=end?{start,end,label:'Custom period'}:paycheck?paycheckPeriod(paycheck):monthPeriod(sel.date);
  return (
    <MoneyMotionProvider><Screen title="Money" onBack={back} back actions={<><SaveStatus view={view} /><IconButton icon="plus" filled label="Add transaction" onPress={() => setEditing('new')} /></>}
      nav={<ModuleNav ns="money" value={tab} tabs={moduleTabs.money.map(t=>({...t,icon:t.id}))} onChange={setTab}/>}
      onRefresh={() => refresh(store)}>
      {!view.loaded && !view.error ? <Loading label="Opening Money…" /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {view.loaded && (tab==='overview'||tab==='spending')?<View style={{gap:6}}><View style={{flexDirection:'row',gap:8}}><ChoiceMenu label="Period type" value={periodMode} options={[{id:'paycheck',label:'Paycheck period'},{id:'month',label:'Calendar month'},{id:'custom',label:'Custom period'}]} onSelect={setPeriodMode} style={{flex:1}}/>{periodMode==='paycheck'?<ChoiceMenu label="Reporting paycheck" value={paycheck?.id??''} options={view.state.paychecks.length?view.state.paychecks.map(p=>({id:p.id,label:p.name})):[{id:'',label:'No paycheck'}]} onSelect={setPaycheck} style={{flex:1}}/>:null}</View>{periodMode==='month'?<DateField label="Calendar month" value={`${month}-01`} onChange={d=>d&&setMonth(d.slice(0,7))}/>:null}{periodMode==='custom'?<View style={{flexDirection:'row',gap:10}}><DateField label="From" value={start} onChange={d=>d&&setStart(d)}/><DateField label="Through" value={end} onChange={d=>d&&setEnd(d)}/></View>:null}<SkyColors><Text variant="meta" tone="muted">{dateRange(period.start,period.end)}</Text></SkyColors></View>:null}
      {view.loaded && tab === 'overview' ? <MoneyOverview state={view.state} paycheck={paycheck} period={period} today={today} onOpen={setRequest} onTransaction={t=>setEditing(t??'new')} onTab={setTab} act={act}/> : null}
      {view.loaded && tab === 'spending' ? <MoneySpending state={view.state} paycheck={periodMode==='paycheck'?paycheck:undefined} period={period} today={today} onEdit={setEditing} act={act}/> : null}
      {view.loaded && tab === 'cards' ? <MoneyCards state={view.state} today={today} ready={view.loaded&&!view.error} onOpen={setRequest} onPaychecks={()=>setTab('paychecks')} onTransaction={setEditing} onRemovePayment={id=>{const current=store.getSnapshot();if(!current.loaded||current.error)return;const action={type:'remove' as const,collection:'payments' as const,id},error=moneyError(current.state,action);if(error)Alert.alert('Payment unchanged',error);else store.dispatch(action);}}/> : null}
      {view.loaded && tab === 'categories' ? <MoneyCategories state={view.state} onOpen={setRequest} dispatch={store.dispatch}/> : null}
      {view.loaded && tab === 'recurring' ? <MoneyRecurring state={view.state} today={today} ready={view.loaded&&!view.error} getState={()=>store.getSnapshot().state} dispatch={store.dispatch} onOpen={setRequest}/> : null}
      {view.loaded && tab === 'paychecks' ? <MoneyPaychecks state={view.state} today={today} ready={view.loaded&&!view.error} getState={()=>store.getSnapshot().state} dispatch={store.dispatch} onOpen={setRequest} onTransaction={setEditing} onRecurring={()=>setTab('recurring')}/> : null}
      {request?<MoneyRecordEditor key={request.kind+request.r.id} request={request} view={view} store={store} today={today} onClose={()=>setRequest(null)}/>:null}
      <TransactionSheet value={editing} view={view} store={store} today={today} onClose={() => setEditing(null)} />
    </Screen></MoneyMotionProvider>
  );
}

const dateRange=(start:string,end:string)=>`${new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(`${start}T12:00:00Z`))} – ${new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(`${end}T12:00:00Z`))}`;
