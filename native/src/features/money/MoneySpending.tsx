import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { filterSpending, filteredTotal, sortSpending, parseSpendingSort, spendingSorts, emptySpendingFilters, type SpendingFilters, type SpendingSort } from '@/lib/money-spending';
import { formatMoney, movementKind, paycheckSummary, periodTransactions, spendingTransactions, spendingTotal, type MoneyState, type MoneyPeriod, type MoneyTransaction, type Paycheck, type MoneyAction } from '@/lib/money';
import { Text } from '@native/components/Text';
import { Field } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { fonts } from '@native/theme/tokens';
import { ChoiceMenu, MuseButton, mixColor } from '@native/components/MusePrimitives';
import { DailyCard } from '@native/features/today/DailyCard';
import {useMoneyCardTheme as useTheme} from './useMoneyCardTheme';
import { MoneyNumeral, MoneyPages, MoneyPanel, PeriodTrack, SpendingMix, SpendingFacts } from './MoneyOverview';
import {MoneyLedgerRow} from './MoneyLedgerRow';
import { NoSpend } from './NoSpend';

/** MoneySpending.tsx's summary → Where it went → Day by day → Challenge → ledger. Native, same ownership/rules. */
export function MoneySpending({state,paycheck,period,today,onEdit,act}:{state:MoneyState;paycheck?:Paycheck;period:MoneyPeriod;today:string;onEdit:(t:MoneyTransaction)=>void;act:(a:MoneyAction)=>void}) {
 const [filters,setFilters]=useState<SpendingFilters>(emptySpendingFilters),[sort,setSort]=useState<SpendingSort>('newest'),[more,setMore]=useState(false),chosen=useRef(false),{theme}=useTheme();
 useEffect(()=>{let live=true;void AsyncStorage.getItem('muse.money.spendingSort').then(v=>{if(live&&!chosen.current)setSort(parseSpendingSort(v));}).catch(()=>{});return()=>{live=false;};},[]);
 const changeSort=(s:SpendingSort)=>{chosen.current=true;setSort(s);void AsyncStorage.setItem('muse.money.spendingSort',s).catch(()=>{});};
 const s=paycheck?paycheckSummary(state,paycheck):null,spent=spendingTotal(state,period),rows=sortSpending(filterSpending(periodTransactions(state,period),filters),sort),shown=filterSpending(spendingTransactions(state,period),filters),count=[filters.category,filters.tag,filters.payment].filter(Boolean).length;
 const facts=[{label:'Income',kind:s?.basisKind??'',note:s?paycheck!.name:'Choose a paycheck period to see income',value:s?.basis},{label:'Planned',kind:'projected',note:s?`${s.rows.length} planned from this paycheck`:'No paycheck plan for this period',value:s?.planned},{label:'Spent',kind:'recorded',note:`${spendingTransactions(state,period).length} transactions`,value:spent},{label:'Left to assign',kind:'',note:s?.remaining!=null?'Income minus planned':'Needs a paycheck amount',value:s?.remaining}];
 return <>
  <View accessibilityLabel="Period summary" style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{facts.map(f=><CssGradient key={f.label} css={`linear-gradient(150deg,${mixColor(theme.c.chart1,.16)},transparent 70%),${theme.c.surface}`} style={{flexBasis:170,flexGrow:1,gap:4,paddingVertical:12,paddingHorizontal:14,borderWidth:1,borderColor:mixColor(theme.c.chart1,.28,theme.c.border),borderRadius:16}}><View style={{flexDirection:'row',alignItems:'baseline',gap:6}}><Text color={mixColor(theme.c.chart1,.7,theme.c.text)} style={{fontSize:11.2,letterSpacing:.896,textTransform:'uppercase'}}>{f.label}</Text>{f.kind?<Text tone="muted" style={{fontSize:10.88}}>{f.kind}</Text>:null}</View><Text style={{fontFamily:fonts.editorialTitle,fontSize:23.2,letterSpacing:-.58,lineHeight:30}}>{formatMoney(f.value)}</Text><Text tone="muted" style={{fontSize:11.52}}>{f.note}</Text></CssGradient>)}</View>
  <MoneyPanel title="Where it went" icon="pie" tone={3}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',gap:12}}><MoneyNumeral cents={spent} size={32}/><Text variant="meta" tone="muted">{period.label}</Text></View><SpendingMix state={state} period={period} compact/></MoneyPanel>
  <MoneyPanel title="Day by day" icon="calendar" tone={1}><PeriodTrack fit state={state} period={period} today={today}/><SpendingFacts state={state} period={period} today={today}/>{!spendingTransactions(state,period).length?<Text variant="body" tone="muted">Days fill in as you record purchases.</Text>:null}</MoneyPanel>
  <NoSpend state={state} period={period} today={today}/>
  <MoneyPanel title="Transactions" icon="receipt" tone={7}>
   <Field accessibilityLabel="Search transactions" placeholder="Find a transaction…" value={filters.search} onChangeText={search=>setFilters({...filters,search})}/>
   <View style={{flexDirection:'row',gap:8}}><MuseButton label={`Filters${count?` · ${count}`:''}`} selected={more} onPress={()=>setMore(!more)}/><ChoiceMenu label="Sort transactions" value={sort} options={spendingSorts.map(s=>({id:s.id,label:s.label}))} onSelect={changeSort} style={{flex:1}}/></View>
   {more?<View style={{gap:6}}><ChoiceMenu label="Filter category" value={filters.category} options={[{id:'',label:'All categories'},...state.categories.map(c=>({id:c.id,label:c.name}))]} onSelect={category=>setFilters({...filters,category})}/><ChoiceMenu label="Filter tag" value={filters.tag} options={[{id:'',label:'All tags'},...state.tags.map(t=>({id:t.id,label:t.name}))]} onSelect={tag=>setFilters({...filters,tag})}/><ChoiceMenu label="Filter payment" value={filters.payment} options={[{id:'',label:'All payment methods'},...state.cards.map(c=>({id:`card:${c.id}`,label:c.name})),...state.paymentMethods.map(m=>({id:`method:${m.id}`,label:m.name}))]} onSelect={payment=>setFilters({...filters,payment})}/><MuseButton label="Clear filters" onPress={()=>setFilters(emptySpendingFilters)}/></View>:null}
   <Text variant="meta" tone="muted">{count||filters.search?`${formatMoney(filteredTotal(shown,filters.category))} spent in ${rows.length} shown · `:''}{formatMoney(spent)} recorded this period</Text>
   <MoneyPages key={JSON.stringify([period.start,period.end,filters,sort])} items={rows} size={15} label="transactions" render={(t,index)=><View key={t.id}>{(sort==='newest'||sort==='oldest')&&(index%15===0||rows[index-1]?.date!==t.date)?<View style={{flexDirection:'row',justifyContent:'space-between',gap:8,paddingTop:index%15===0?4:18,paddingBottom:6,borderBottomWidth:1,borderColor:mixColor(theme.c.primary,.3,theme.c.border)}}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:16.8}}>{new Intl.DateTimeFormat('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${t.date}T12:00:00Z`))}</Text><Text tone="muted" style={{fontSize:13.76}}>{formatMoney(filteredTotal(shown.filter(x=>x.date===t.date),filters.category))}</Text></View>:null}<MoneyLedgerRow state={state} item={t} onEdit={()=>onEdit(t)} act={act}/></View>}/>

   {!rows.length?<Text variant="body" tone="muted">No recorded transactions match this view.</Text>:null}
  </MoneyPanel>
 </>;
}
