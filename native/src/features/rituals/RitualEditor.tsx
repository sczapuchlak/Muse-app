import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { categoryPalette, ritualTypeLabels, usedCategories, weekdayOptions, type RitualCategory, type RitualDefinition, type RitualRecurrence, type RitualType } from '@/lib/rituals';
import { validDate } from '@/lib/dates';
import { isHexColor } from '@/lib/appearance-values';
import { compatibleMetrics, derivedValues, connectionLabel, connectionUnit, firstWaterDay, materializeConnection, type ConnectionMetric, type RitualConnection } from '@/lib/ritual-connections';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { ChoicePill, FormInput, Legend, Small } from './formParts';
import { Text } from '@native/components/Text';
import { MuseButton } from '@native/components/MusePrimitives';
import { DateField } from '@native/components/DateField';
import { EmojiButton } from '@native/features/today/controls';
import { stores } from '@native/data/stores';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import type { ProgressSources } from '@/lib/progress/engine';
import { metricInfo } from '@/lib/progress/engine';
import { useHealthSync } from '@native/health/sync';
import { healthGoalFor, healthType, healthTypesFor } from '@/lib/health/catalog';
import { movementCategories, movementCategoryLabels, type MovementCategory } from '@/lib/progress/movement';

type Store=ReturnType<typeof stores.rituals>;
type Props={value:RitualDefinition|'new'|null;view:ReturnType<Store['getSnapshot']>;store:Store;today:string;onClose:()=>void;defaultGroup?:string;sources?:ProgressSources};
type Rhythm='daily'|'weekly'|'weekdays'|'times';
/** Manual RitualEditor: name/icon, group, measurement, legend/goal, recurrence/start date, preserved history. */
export function RitualEditor(props:Props){return props.value?<Editor key={props.value==='new'?`new:${props.defaultGroup??''}`:props.value.id} {...props}/>:null;}
function Editor({value,view,store,today,onClose,defaultGroup,sources}:Props){
 const initial=value&&value!=='new'?value:null;
 const [id]=useState(()=>initial?.id??crypto.randomUUID());
 const [name,setName]=useState(initial?.name??''),[emoji,setEmoji]=useState<string|null>(initial?.emoji??null),[groupId,setGroup]=useState(initial?.groupId??defaultGroup??view.state.groups[0]?.id??'');
 const [type,setType]=useState<RitualType>(initial?.type??'checkbox'),[goal,setGoal]=useState(String(initial?.goal??1)),[unit,setUnit]=useState(initial?.unit??'check-in');
 const [kind,setKind]=useState<Rhythm>(initial?.timesPerWeek?'times':initial?.recurrence.kind??'daily'),[days,setDays]=useState(initial?.recurrence.kind==='weekdays'?initial.recurrence.weekdays:initial?.recurrence.kind==='weekly'?[initial.recurrence.weekday]:[1,3,5]);
 const [times,setTimes]=useState(initial?.timesPerWeek??3),[startDate,setStart]=useState(initial?.startDate??today);
 const [categories,setCategories]=useState<RitualCategory[]>(initial?.categories??[{id:'c1',label:'Strength',color:categoryPalette[0]},{id:'c2',label:'Cardio',color:categoryPalette[1]},{id:'c3',label:'Rest',color:categoryPalette[7]}]);
 const [mode,setMode]=useState<'manual'|'connected'>(initial?.connection?'connected':'manual');
 const [metric,setMetric]=useState<ConnectionMetric>(initial?.connection?.metric??'water');
 const [waterUnit,setWaterUnit]=useState<'oz'|'mL'>(initial?.connection?.unit??'oz');
 const [threshold,setThreshold]=useState(String(initial?.connection?.threshold??1));
 const [followGoal,setFollowGoal]=useState(initial?.connection?.followGoal??false),[withHistory,setWithHistory]=useState(true);
 const [scope,setScope]=useState(initial?.connection?.typeId?`type:${initial.connection.typeId}`:initial?.connection?.category?`category:${initial.connection.category}`:'any');
 const health=useHealthSync();
 const [healthKey,setHealthKey]=useState(initial?.connection?.metric==='health'&&initial.connection.typeId?initial.connection.typeId:'steps');
 const healthOptions=healthTypesFor(type),chosenHealth=healthOptions.some(t=>t.key===healthKey)?healthKey:healthOptions[0]?.key;
 const available=compatibleMetrics(type,{health:health.present&&health.enabled}),chosenMetric=available.includes(metric)?metric:available[0];
 const firstWater=sources?firstWaterDay(sources):undefined;
 const canChangeConnection=!initial?.connection||!!sources&&derivedValues(initial,sources,today).available;
 const nextConnection=(since:string):RitualConnection|null=>{
  if(initial?.connection&&(!sources||!view.state.connectionsEnabled||!canChangeConnection))return initial.connection;
  if(mode==='manual'||type==='category'||!view.state.connectionsEnabled||!chosenMetric)return null;
  const next:RitualConnection={metric:chosenMetric,since};
  if(chosenMetric==='water'){next.unit=waterUnit;if(followGoal)next.followGoal=true;}
  if(chosenMetric==='health'){if(!chosenHealth)return null;next.typeId=chosenHealth;}
  if(chosenMetric==='workouts'||chosenMetric==='workout-minutes'){if(scope.startsWith('type:'))next.typeId=scope.slice(5);else if(scope.startsWith('category:'))next.category=scope.slice(9) as MovementCategory;}
  if(type==='checkbox')next.threshold=Number(threshold)>0?Number(threshold):1;
  return next;
 };
 const used=initial?usedCategories(view.state,initial.id):new Set<string>();
 const locked=!!initial&&(!!initial.connection||view.state.entries.some(e=>e.ritualId===initial.id));
 const legendValid=categories.length>=1&&categories.length<=12&&categories.every(c=>c.label.trim()&&isHexColor(c.color));
 const valid=!!name.trim()&&view.state.groups.some(g=>g.id===groupId)&&Number.isFinite(Number(goal))&&Number(goal)>0&&Number(goal)<=1e6&&validDate(startDate)&&!(mode==='connected'&&type==='checkbox'&&(!Number.isFinite(Number(threshold))||Number(threshold)<=0))&&(kind==='daily'||kind==='times'||days.length>0)&&(type!=='category'||legendValid)&&(type!=='numeric'||!!unit.trim());
 const save=()=>{
  if(!valid||!view.loaded||view.error)return;
  const recurrence:RitualRecurrence=kind==='weekly'?{kind:'weekly',weekday:days[0]!}:kind==='weekdays'?{kind:'weekdays',weekdays:days}:{kind:'daily'};
  const start=mode==='connected'&&chosenMetric==='water'&&withHistory&&firstWater&&firstWater<startDate?firstWater:startDate;
  // Apple Health fills history back to the ritual's start date (Stephanie, 2026-12-19); your own check-offs still win.
  // Other connections start today on an existing ritual, so they never rewrite days you logged by hand.
  const connection=nextConnection(initial&&chosenMetric!=='health'?today:start);
  if(initial?.connection&&!canChangeConnection&&JSON.stringify({...initial.connection,since:''})!==JSON.stringify(connection?{...connection,since:''}:null))return;
  store.dispatch({type:'ritual/save',ritual:{...initial,id,name:name.trim(),emoji,groupId,type,goal:type==='checkbox'||type==='category'?1:Number(goal),unit:type==='duration'?'min':type==='weekly-target'?'times':type==='checkbox'?'check-in':type==='category'?'category':unit.trim(),startDate:start,createdAt:initial?.createdAt??new Date().toISOString(),recurrence,timesPerWeek:kind==='times'&&type!=='weekly-target'&&type!=='category'?times:null,connection,...(type==='category'?{categories:categories.map(c=>({...c,label:c.label.trim()}))}:{})}});
  const comparable=(c:RitualConnection|null|undefined)=>JSON.stringify(c?{...c,since:''}:null);
  if(initial&&comparable(initial.connection)!==comparable(connection)){const materialize=initial.connection&&sources?materializeConnection(initial,sources,today,view.state):[];store.dispatch({type:'ritual/connect',id:initial.id,connection,materialize,today,now:new Date().toISOString()});}
  onClose();
 };
 return <MuseDrawer visible title={initial?'Edit ritual':'A new ritual'} onClose={onClose}>
  <View style={{flexDirection:'row',gap:8,alignItems:'flex-end'}}><View style={{flex:1}}><FormInput accessibilityLabel="Name" label="Name" value={name} onChangeText={setName} maxLength={100} placeholder="Something you want to return to…"/></View><EmojiButton value={emoji} onChange={setEmoji} label="Ritual emoji"/></View>
  {!canChangeConnection&&initial?.connection?<Text variant="meta">{connectionLabel(initial.connection)}</Text>:null}
  {!canChangeConnection?<Small>Load the connected tracker before changing its connection, so your history stays intact.</Small>:null}
  <Legend>Group</Legend><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{view.state.groups.map(g=><ChoicePill key={g.id} label={g.name} selected={groupId===g.id} onPress={()=>setGroup(g.id)}/>)}</View>
  <Legend>Ritual type</Legend><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(Object.keys(ritualTypeLabels) as RitualType[]).filter(t=>t!=='category'||view.state.categoriesEnabled||initial?.type==='category').map(t=><ChoicePill key={t} label={ritualTypeLabels[t]} selected={type===t} disabled={locked} onPress={()=>{setType(t);setGoal(t==='checkbox'||t==='category'?'1':t==='duration'?'15':t==='weekly-target'?'4':'20');setUnit(t==='numeric'?'pages':'check-in');if(t==='weekly-target'||t==='category'){if(kind==='times')setKind('daily');}}}/>)}</View>
  {locked?<Small>Past entries keep their meaning. Type, goal, recurrence and start date stay fixed after history exists.</Small>:null}
  {type==='category'?<View style={{gap:8}}><Legend>Categories</Legend><Small>Each day you pick one. Colors make the tracker; names say what they mean.</Small>{categories.map((cat,i)=><View key={cat.id} style={{gap:4}}><View style={{flexDirection:'row',gap:6,alignItems:'center'}}><View style={{flex:1}}><FormInput accessibilityLabel="Category name" label="Category name" value={cat.label} maxLength={40} onChangeText={label=>setCategories(list=>list.map((c,n)=>n===i?{...c,label}:c))}/></View><MuseButton label="Remove" disabled={used.has(cat.id)||categories.length<=1} onPress={()=>setCategories(list=>list.filter(c=>c.id!==cat.id))}/></View><View style={{flexDirection:'row',gap:6,alignItems:'center'}}><View style={{width:20,height:20,borderRadius:4,backgroundColor:isHexColor(cat.color)?cat.color:'transparent'}}/><View style={{flex:1}}><FormInput label={`Color for ${cat.label||'category'}`} value={cat.color} maxLength={7} autoCapitalize="none" onChangeText={color=>setCategories(list=>list.map((c,n)=>n===i?{...c,color}:c))}/></View></View>{used.has(cat.id)?<Small>Used in history: rename or recolor it; keep the category.</Small>:null}</View>)}{categories.length<12?<MuseButton label="+ Category" onPress={()=>setCategories(list=>[...list,{id:crypto.randomUUID(),label:'',color:categoryPalette[list.length%categoryPalette.length]!}])}/>:null}</View>:null}
  {type!=='checkbox'&&type!=='category'?<View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><FormInput label={type==='duration'?'Minutes':type==='weekly-target'?'Times per week':'Quantity'} keyboardType="decimal-pad" value={goal} onChangeText={setGoal} editable={!locked}/></View>{type==='numeric'?<View style={{flex:1}}><FormInput accessibilityLabel="Unit" label="Unit" value={unit} maxLength={20} onChangeText={setUnit} editable={!locked}/></View>:null}</View>:null}
  <Legend>{type==='weekly-target'?'Available logging days':'Recurrence'}</Legend><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['daily','weekdays',type==='weekly-target'||type==='category'?'weekly':'times'] as Rhythm[]).map(k=><ChoicePill key={k} label={k==='daily'?'Every day':k==='weekdays'?'Specific weekdays':k==='weekly'?'Once a week':'Times per week'} selected={kind===k} disabled={locked} onPress={()=>{setKind(k);if(k==='weekly')setDays([days[0]??1]);}}/>)}</View>
  {kind==='times'?<><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[1,2,3,4,5,6,7].map(n=><ChoicePill key={n} label={`${n}×`} selected={times===n} disabled={locked} onPress={()=>setTimes(n)}/>)}</View><Small>Any day counts. The week is met after {times} different days; logging twice on one day still counts once.</Small></>:null}
  {kind==='weekly'||kind==='weekdays'?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{weekdayOptions.map(d=><ChoicePill key={d.day} label={d.label} selected={days.includes(d.day)} disabled={locked} onPress={()=>setDays(list=>kind==='weekly'?[d.day]:list.includes(d.day)?list.filter(x=>x!==d.day):[...list,d.day])}/>)}</View>:null}
  {locked?<Small>Starts on {startDate}</Small>:<DateField label="Starts on" value={startDate} onChange={d=>{if(d)setStart(d);}}/>}
  {type!=='category'?<View style={{gap:8}}><Legend>Tracking</Legend><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><ChoicePill label="I check it off" selected={mode==='manual'} disabled={!canChangeConnection} onPress={()=>setMode('manual')}/><ChoicePill label="Connected to a tracker" selected={mode==='connected'} disabled={!view.state.connectionsEnabled||!sources||!canChangeConnection} onPress={()=>setMode('connected')}/></View>
   {mode==='connected'&&chosenMetric&&canChangeConnection?<>
    <ChoiceMenu label="Source" value={chosenMetric} options={available.map(id=>({id,label:id==='health'?'Apple Health':`${metricInfo[id].label} · ${metricInfo[id].owner}`}))} onSelect={m=>{setMetric(m);if(m==='health'&&chosenHealth)setThreshold(String(healthGoalFor(chosenHealth)));}}/>
    {chosenMetric==='health'&&chosenHealth?<ChoiceMenu label="Health data" value={chosenHealth} options={healthOptions.map(t=>({id:t.key,label:`${t.label} · ${t.group}`}))} onSelect={k=>{setHealthKey(k);setThreshold(String(healthGoalFor(k)));}}/>:null}
    {chosenMetric==='workouts'||chosenMetric==='workout-minutes'?<ChoiceMenu label="Movement scope" value={scope} options={[{id:'any',label:'Any movement'},...movementCategories.map(id=>({id:`category:${id}`,label:movementCategoryLabels[id]})),...(sources?.wellness?.types??[]).filter(t=>!t.archived).map(t=>({id:`type:${t.id}`,label:t.name}))]} onSelect={setScope}/>:null}
    {chosenMetric==='water'?<><ChoiceMenu label="Water unit" value={waterUnit} options={[{id:'oz',label:'oz'},{id:'mL',label:'mL'}]} onSelect={setWaterUnit}/><ChoicePill label="Use my water goal" selected={followGoal} onPress={()=>setFollowGoal(!followGoal)}/>{firstWater&&firstWater<startDate?<ChoicePill label={`Include earlier water logs (from ${firstWater})`} selected={withHistory} onPress={()=>setWithHistory(!withHistory)}/>:null}</>:null}
    {type==='checkbox'&&!(chosenMetric==='water'&&followGoal)?<FormInput label={`Counts as done at (${connectionUnit({metric:chosenMetric,unit:waterUnit,typeId:chosenHealth})})`} accessibilityLabel="Completion threshold" value={threshold} onChangeText={setThreshold} keyboardType="decimal-pad"/>:null}
    <Small>{chosenMetric==='health'?`Read from Apple Health (${healthType(chosenHealth)?.label??'Health'}), whenever Muse opens. Checking it off yourself on a day always wins.`:`Values come from ${metricInfo[chosenMetric].owner}. Log there and this ritual follows.`} Days without a record stay unknown. {initial?'Switching back to manual keeps everything shown so far.':'It reflects records from its start date.'}</Small>
   </>:null}
  </View>:null}
  <View style={{flexDirection:'row',gap:8}}><MuseButton label={initial?'Save ritual':'Add ritual'} primary disabled={!valid||!view.loaded||!!view.error} onPress={save}/><MuseButton label="Cancel" onPress={onClose}/></View>
 </MuseDrawer>;
}
