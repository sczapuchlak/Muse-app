import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { filterSpending, filteredTotal, sortSpending, parseSpendingSort, spendingSorts, emptySpendingFilters, type SpendingFilters, type SpendingSort } from '@/lib/money-spending';
import { formatMoney, movementKind, paycheckSummary, periodTransactions, spendingTransactions, spendingTotal, type MoneyState, type MoneyPeriod, type MoneyTransaction, type Paycheck } from '@/lib/money';
import { Text } from '@native/components/Text';
import { Field } from '@native/components/Controls';
import { ChoiceMenu, MuseButton } from '@native/components/MusePrimitives';
import { DailyCard } from '@native/features/today/DailyCard';
import { useTheme } from '@native/theme/ThemeProvider';
import { MoneyNumeral, MoneyPages, MoneyPanel, PeriodTrack, SpendingMix } from './MoneyOverview';
import { NoSpend } from './NoSpend';

/** MoneySpending.tsx's summary → Where it went → Day by day → Challenge → ledger. Native, same ownership/rules. */
export function MoneySpending({state,paycheck,period,today,onEdit}:{state:MoneyState;paycheck?:Paycheck;period:MoneyPeriod;today:string;onEdit:(t:MoneyTransaction)=>void}) {
 const [filters,setFilters]=useState<SpendingFilters>(emptySpendingFilters),[sort,setSort]=useState<SpendingSort>('newest'),[more,setMore]=useState(false),chosen=useRef(false),{theme}=useTheme();
 useEffect(()=>{let live=true;void AsyncStorage.getItem('muse.money.spendingSort').then(v=>{if(live&&!chosen.current)setSort(parseSpendingSort(v));}).catch(()=>{});return()=>{live=false;};},[]);
 const changeSort=(s:SpendingSort)=>{chosen.current=true;setSort(s);void AsyncStorage.setItem('muse.money.spendingSort',s).catch(()=>{});};
 const s=paycheck?paycheckSummary(state,paycheck):null,spent=spendingTotal(state,period),rows=sortSpending(filterSpending(periodTransactions(state,period),filters),sort),shown=filterSpending(spendingTransactions(state,period),filters),count=[filters.category,filters.tag,filters.payment].filter(Boolean).length;
 const facts=[{label:'Income',note:s?.basisKind??'Choose a paycheck',value:s?.basis},{label:'Planned',note:'projected',value:s?.planned},{label:'Spent',note:'recorded',value:spent},{label:'Left to assign',note:'Income minus planned',value:s?.remaining}];
 return <>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{facts.map((f,i)=><View key={f.label} style={{width:'48%',flexGrow:1}}><DailyCard tone={(i+1) as 1|2|3|4}><View style={{gap:4}}><Text variant="label">{f.label}</Text>{f.value==null?<Text variant="heading">—</Text>:<MoneyNumeral cents={f.value} size={25}/>}<Text variant="meta" tone="muted">{f.note}</Text></View></DailyCard></View>)}</View>
  <MoneyPanel title="Where it went" icon="pie" tone={3}><MoneyNumeral cents={spent} size={32}/><Text variant="meta" tone="muted">{period.label}</Text><SpendingMix state={state} period={period}/></MoneyPanel>
  <MoneyPanel title="Day by day" icon="calendar" tone={1}><PeriodTrack state={state} period={period} today={today}/>{!spendingTransactions(state,period).length?<Text variant="body" tone="muted">Days fill in as you record purchases.</Text>:null}</MoneyPanel>
  <NoSpend state={state} period={period} today={today}/>
  <MoneyPanel title="Transactions" icon="receipt" tone={7}>
   <Field accessibilityLabel="Search transactions" placeholder="Find a transaction…" value={filters.search} onChangeText={search=>setFilters({...filters,search})}/>
   <View style={{flexDirection:'row',gap:8}}><MuseButton label={`Filters${count?` · ${count}`:''}`} selected={more} onPress={()=>setMore(!more)}/><ChoiceMenu label="Sort transactions" value={sort} options={spendingSorts.map(s=>({id:s.id,label:s.label}))} onSelect={changeSort} style={{flex:1}}/></View>
   {more?<View style={{gap:6}}><ChoiceMenu label="Filter category" value={filters.category} options={[{id:'',label:'All categories'},...state.categories.map(c=>({id:c.id,label:c.name}))]} onSelect={category=>setFilters({...filters,category})}/><ChoiceMenu label="Filter tag" value={filters.tag} options={[{id:'',label:'All tags'},...state.tags.map(t=>({id:t.id,label:t.name}))]} onSelect={tag=>setFilters({...filters,tag})}/><ChoiceMenu label="Filter payment" value={filters.payment} options={[{id:'',label:'All payment methods'},...state.cards.map(c=>({id:`card:${c.id}`,label:c.name})),...state.paymentMethods.map(m=>({id:`method:${m.id}`,label:m.name}))]} onSelect={payment=>setFilters({...filters,payment})}/><MuseButton label="Clear filters" onPress={()=>setFilters(emptySpendingFilters)}/></View>:null}
   <Text variant="meta" tone="muted">{count||filters.search?`${formatMoney(filteredTotal(shown,filters.category))} spent in ${rows.length} shown · `:''}{formatMoney(spent)} recorded this period</Text>
   <MoneyPages key={JSON.stringify([period.start,period.end,filters,sort])} items={rows} size={15} label="transactions" render={t=>{const category=state.categories.find(c=>c.id===t.categoryId),sub=category?.subcategories.find(s=>s.id===t.subcategoryId),kind=movementKind(state,t);return <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`Edit ${t.merchant}`} onPress={()=>onEdit(t)} style={{borderTopWidth:1,borderTopColor:theme.c.divider,paddingVertical:8,gap:4}}><View style={{flexDirection:'row',gap:8,alignItems:'center'}}><View style={{flex:1,gap:3}}><Text variant="label">{t.merchant}</Text><Text variant="meta" tone="muted">{t.date} · {category?`${category.name}${sub?` › ${sub.name}`:''}`:t.splits.length?'Split':'Unassigned'}</Text></View><View style={{alignItems:'flex-end',gap:3}}><Text variant="label">{formatMoney(t.amountCents)}</Text><Text variant="meta" tone="muted">{state.cards.find(c=>c.id===t.cardId)?.name??state.paymentMethods.find(m=>m.id===t.paymentMethodId)?.name??t.paymentMethod}</Text></View></View>{t.tagIds.length?<Text variant="meta" tone="muted">{t.tagIds.map(id=>`#${state.tags.find(tag=>tag.id===id)?.name??'Archived tag'}`).join(' ')}</Text>:null}{kind?<Text variant="meta" tone="muted">{kind==='transfer'?'Transfer · not counted as spending':kind==='part-card-payment'?'Part card payment · that part isn’t counted as spending':'Card payment · not counted as another purchase'}</Text>:null}</Pressable>;}}/>
   {!rows.length?<Text variant="body" tone="muted">No recorded transactions match this view.</Text>:null}
  </MoneyPanel>
 </>;
}
