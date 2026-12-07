import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { habitState, monthDates, monthKeys, periodTitle, share, square, squareLabel } from '@/lib/ritual-tracker';
import type { RitualDefinition, RitualState } from '@/lib/rituals';
import { ChoiceMenu, mixColor } from '@native/components/MusePrimitives';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

const dayColors=['#f06fa3','#f59a4a','#f2c93b','#7cc95a','#5fb7e6','#45c2a6','#b685e0'];
const weekIndex=(d:string)=>(new Date(`${d}T12:00:00Z`).getUTCDay()+6)%7;
const CELL=28, ROW=42;
type Props={state:RitualState;period:'month'|'year';date:string;today:string;rituals:RitualDefinition[];habitId:string;onHabit:(id:string)=>void;onDate:(d:string)=>void;onMonth:(d:string)=>void;onEntry:(r:RitualDefinition,d:string)=>void;onEdit:(r:RitualDefinition)=>void};
/** The paper Month grid and twelve-column Year sheet from components/rituals/RitualTracker.tsx. Same records, no copies. */
export function RitualTracker({state,period,date,today,rituals,habitId,onHabit,onDate,onMonth,onEntry,onEdit}:Props){
 const {theme:{c}}=useTheme();
 const slices=useMemo(()=>new Map(rituals.map(r=>[r.id,habitState(state,r)])),[state,rituals]);
 const ink={color:c.text,fontFamily:fonts.ui,fontSize:12};
 const heading=(title:string,detail:string)=><View style={{gap:4,paddingBottom:10}}><Text variant="section">{title}</Text><Text variant="meta" tone="muted">{detail}</Text></View>;
 const cell=(r:RitualDefinition,d:string,color:string,w=CELL,h=ROW)=>{
  const sq=square(slices.get(r.id)!,r,d,today),cat=r.categories?.find(x=>x.id===sq.category),disabled=d>today||sq.status==='unscheduled'||!!r.connection;
  return <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${r.name}, ${d}: ${squareLabel(r,sq,cat?.label)}`} disabled={disabled} onPress={()=>{onDate(d);onEntry(r,d);}} style={{width:w,height:h,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:c.divider,backgroundColor:d===today?c.washSecondary:weekIndex(d)>=5?mixColor(c.muted,.04):'transparent'}}>
   {sq.status==='missed'?<Text style={[ink,{color:c.muted}]}>×</Text>:sq.status==='unscheduled'?<Text style={[ink,{color:c.muted}]}>—</Text>:sq.level>0?<View style={{width:sq.level===4?10:8,height:sq.level===4?10:8,borderRadius:cat?3:10,backgroundColor:cat?.color??color,opacity:sq.level===4?1:.25+sq.level*.2,borderWidth:sq.level===4?0:1,borderColor:color}}/>:sq.status==='upcoming'?<View style={{width:6,height:6,borderRadius:3,borderWidth:1,borderStyle:'dashed',borderColor:c.muted}}/>:null}
  </Pressable>;
 };
 if(!rituals.length)return <Text variant="meta" tone="muted">Add a ritual to start a tracker.</Text>;
 if(period==='month'){
  const days=monthDates(date),daily=rituals.filter(r=>r.type!=='weekly-target');
  const counts=days.map(d=>d>today?0:daily.filter(r=>square(slices.get(r.id)!,r,d,today).level===4).length);
  return <View style={{padding:10,borderRadius:20,borderWidth:1,borderColor:c.border,backgroundColor:c.planningContainer}}>
   {heading('Habit tracker',`${periodTitle('month',date)} · ${counts.reduce((a,b)=>a+b,0)} done this month`)}
   <View style={{flexDirection:'row'}}>
    <View style={{width:108}}><View style={{height:ROW,justifyContent:'center',borderBottomWidth:.5,borderColor:c.divider}}><Text variant="meta">Habits</Text></View>{daily.map(r=><Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`Edit ${r.name}`} onPress={()=>onEdit(r)} style={{height:ROW,paddingRight:8,justifyContent:'center',borderBottomWidth:.5,borderColor:c.divider}}><Text numberOfLines={2} style={[ink,{fontFamily:fonts.uiMedium}]}>{r.emoji} {r.name}</Text></Pressable>)}<View style={{height:ROW,justifyContent:'center'}}><Text variant="meta">Daily total</Text></View></View>
    <ScrollView horizontal showsHorizontalScrollIndicator accessibilityLabel="Month habit tracker, swipe for more dates" style={{flex:1}}><View>
     <View style={{flexDirection:'row'}}>{days.map(d=><Pressable key={d} accessibilityRole="button" accessibilityLabel={`Select ${d}`} onPress={()=>onDate(d)} style={{width:CELL,height:ROW,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:c.divider,backgroundColor:d===date?c.washSecondary:'transparent'}}><Text style={[ink,{fontSize:10,color:c.muted}]}>{'MTWTFSS'[weekIndex(d)]}</Text><Text style={ink}>{Number(d.slice(8))}</Text></Pressable>)}</View>
     {daily.map(r=><View key={r.id} style={{flexDirection:'row'}}>{days.map(d=>cell(r,d,dayColors[weekIndex(d)]!))}</View>)}
     <View style={{flexDirection:'row'}}>{counts.map((n,i)=><View key={i} style={{width:CELL,height:ROW,alignItems:'center',justifyContent:'center',borderTopWidth:.5,borderColor:c.divider}}><View style={{width:16,height:Math.round(18*n/Math.max(1,daily.length)),backgroundColor:dayColors[weekIndex(days[i]!)],borderRadius:2}}/><Text style={[ink,{fontSize:10}]}>{n}</Text></View>)}</View>
    </View></ScrollView>
   </View>
   {rituals.some(r=>r.type==='weekly-target')?<Text variant="meta" tone="muted" style={{marginTop:8}}>Weekly targets accumulate by week. Log their sessions in the Week view.</Text>:null}
  </View>;
 }
 const months=monthKeys(date),habit=rituals.find(r=>r.id===habitId)??null;
 const days=months.flatMap(m=>monthDates(`${m}-01`));
 const summary=habit?share(slices.get(habit.id)!,habit,days,today):null;
 return <View style={{gap:10,padding:10,borderRadius:20,borderWidth:1,borderColor:c.border,backgroundColor:c.planningContainer}}>
  <ChoiceMenu label="Year tracker ritual" value={habit?.id??''} options={[{id:'',label:'All rituals'},...rituals.map(r=>({id:r.id,label:r.name}))]} onSelect={onHabit}/>
  {heading(habit?.name??'All rituals',`${date.slice(0,4)}${summary?` · ${summary.met} of ${summary.decided} ${habit?.type==='category'?'days logged':'met'}${summary.ratio===null?'':` · ${Math.round(summary.ratio*100)}%`}`:''}`)}
  <View style={{flexDirection:'row'}}><View style={{width:22}}><View style={{height:32}}/>{Array.from({length:31},(_,i)=><View key={i} style={{height:24,justifyContent:'center'}}><Text style={[ink,{fontSize:10,color:c.muted}]}>{i+1}</Text></View>)}</View>
   <View style={{flex:1}}><View style={{flexDirection:'row'}}>{months.map(m=><Pressable key={m} accessibilityRole="button" accessibilityLabel={`Open ${m}`} onPress={()=>onMonth(`${m}-01`)} style={{flex:1,height:32,justifyContent:'center',alignItems:'center'}}><Text style={ink}>{new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(`${m}-15T12:00:00Z`)).slice(0,1)}</Text></Pressable>)}</View>
    {Array.from({length:31},(_,i)=><View key={i} style={{flexDirection:'row'}}>{months.map(m=>{
     const d=`${m}-${String(i+1).padStart(2,'0')}`;if(!monthDates(`${m}-01`).includes(d))return <View key={m} style={{flex:1,height:24}}/>;
     if(habit)return <View key={m} style={{flex:1}}>{/* Flexible outer width keeps the exact twelve month columns on narrow phones. */}<View style={{width:'100%'}}><YearCell ritual={habit} state={slices.get(habit.id)!} date={d} today={today} onEntry={()=>{onDate(d);onEntry(habit,d);}}/></View></View>;
     const applicable=rituals.map(r=>square(slices.get(r.id)!,r,d,today)).filter(s=>s.status!=='unscheduled'),done=applicable.filter(s=>s.level===4).length;
     return <Pressable key={m} accessibilityRole="button" accessibilityLabel={`${d}: ${done} of ${applicable.length} rituals, open month`} onPress={()=>onMonth(d)} style={{flex:1,height:24,borderWidth:.5,borderColor:c.divider,alignItems:'center',justifyContent:'center',backgroundColor:done?mixColor(c.primary,.16+(.65*done/Math.max(1,applicable.length))):'transparent'}}>{d===today?<View style={{width:5,height:5,borderRadius:3,backgroundColor:c.text}}/>:null}</Pressable>;
    })}</View>)}
   </View>
  </View>
  <Text variant="meta" tone="muted">Months across, days down. Tap a month to open it. Select a ritual to log a day.</Text>
  {habit?.type==='category'?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{habit.categories?.map(cat=><View key={cat.id} style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:8,height:8,borderRadius:2,backgroundColor:cat.color}}/><Text variant="meta">{cat.label}</Text></View>)}</View>:null}
 </View>;
}
function YearCell({ritual,state,date,today,onEntry}:{ritual:RitualDefinition;state:RitualState;date:string;today:string;onEntry:()=>void}){
 const {theme:{c}}=useTheme();const sq=square(state,ritual,date,today),cat=ritual.categories?.find(x=>x.id===sq.category),disabled=date>today||sq.status==='unscheduled'||!!ritual.connection;
 return <Pressable accessibilityRole="button" accessibilityLabel={`${ritual.name}, ${date}: ${squareLabel(ritual,sq,cat?.label)}`} disabled={disabled} onPress={onEntry} style={{width:'100%',height:24,borderWidth:.5,borderColor:date===today?c.text:c.divider,alignItems:'center',justifyContent:'center',backgroundColor:sq.level?cat?.color??mixColor(c.primary,.15+sq.level*.18):sq.status==='unscheduled'?c.surfaceSubtle:'transparent'}}>{sq.status==='missed'?<Text style={{color:c.muted,fontSize:10}}>×</Text>:sq.status==='upcoming'?<Text style={{color:c.muted,fontSize:10}}>·</Text>:null}</Pressable>;
}
