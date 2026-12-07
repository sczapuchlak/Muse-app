import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { shiftDate, weekDates } from '@/lib/dates';
import { workoutsOn, weekSummary, plansToCopy } from '@/lib/wellness-week';
import { movementStatuses, type MovementStatus } from '@/lib/movement-status';
import { movementCategories, movementCategoryLabels, type MovementCategory } from '@/lib/progress/movement';
import { sampleMovementTypes } from '@/lib/sample-taxonomies';
import { normalizeMovementName, movementNameError } from '@/lib/selections';
import { dailyNutrition } from '@/lib/nourish';
import { defaultWaterSettings } from '@/lib/water';
import { nutrients, emptyValues, parseNutrient, type NutritionValues } from '@/lib/nutrition-days';
import { parseSteps, parseGoal } from '@/lib/steps';
import { Card } from '@native/components/Surfaces';
import { Section, Sheet } from '@native/components/Screen';
import { Button, Chip, Field, Row, Check, IconButton } from '@native/components/Controls';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { monthDay } from '@native/data/hooks';
import type { WellnessState } from '@/lib/wellness';
import type { WellnessStore } from './Goals';
import { useWeekData, type WeekData } from './useWeekData';

export function WellnessWeek({state,store,date,today,onDate,renderDay}:{state:WellnessState;store:WellnessStore;date:string;today:string;onDate:(d:string)=>void;renderDay:(d:string)=>React.ReactNode}) {
 const dates=weekDates(date),data=useWeekData(dates),{theme}=useTheme(),[selected,setSelected]=useState<string|null>(null),[rows,setRows]=useState(false),[workout,setWorkout]=useState<{date:string;id:string}|null>(null),[add,setAdd]=useState<string|null>(null),[measure,setMeasure]=useState<{kind:'steps'|'nutrition';date:string}|null>(null);
 const types=state.types.length?state.types:sampleMovementTypes.filter(t=>t.source==='starter'),summary=weekSummary(state,dates,types),copy=plansToCopy(state,dates,types).filter(d=>d.date>=today),water=state.waterSettings??defaultWaterSettings;
 const plan=(on:string,id:string)=>{const s=store.getSnapshot().state,d=s.movement.find(x=>x.date===on)??{date:on,typeIds:[]};store.dispatch({kind:'movement',types:s.types.length?s.types:types,quickIds:s.quickIds,recentIds:[id,...s.recentIds.filter(x=>x!==id)].slice(0,20),day:{...d,typeIds:[...new Set([...d.typeIds,id])]}});};
 const setStatus=(on:string,id:string,status:MovementStatus)=>{if(status==='completed'&&on>today)return;if(!state.types.length)store.dispatch({kind:'movement',types,quickIds:types.map(t=>t.id),recentIds:[]});store.dispatch({kind:'movement/status',date:on,typeId:id,status,id:crypto.randomUUID()});};
 return <>
  <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><View style={{transform:[{rotate:'90deg'}]}}><IconButton icon="chevron" label="Previous week" onPress={()=>onDate(shiftDate(date,-7))}/></View><View style={{flex:1}}><Text variant="heading" center>{dates.includes(today)?'This week':dates[0]>today?'Planning ahead':'Looking back'}</Text><Text variant="meta" tone="muted" center>{monthDay(dates[0])} – {monthDay(dates[6])}</Text></View><View style={{transform:[{rotate:'-90deg'}]}}><IconButton icon="chevron" label="Next week" onPress={()=>onDate(shiftDate(date,7))}/></View></View>
  {!dates.includes(today)?<Button compact kind="ghost" label="Back to this week" onPress={()=>onDate(today)}/>:null}
  <Card pad={10}><Section title="Your week" detail={`${summary.completed} workouts · ${summary.minutes} min${summary.untimed?` · ${summary.untimed} untimed`:''}`} action={<Button compact kind="ghost" label="Rows" onPress={()=>setRows(true)}/>}>
   <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={{flexDirection:'row',gap:6}}>{dates.map((d,i)=>{const workouts=workoutsOn(state,d,types),w=state.water.find(x=>x.date===d),step=data.steps.days[d],entered=data.nutrition.days[d],planned=dailyNutrition(state.assignments.filter(a=>a.date===d));return <View key={d} style={{width:112,gap:4,borderWidth:1,borderColor:d===today?theme.c.focus:theme.c.border,borderRadius:12,padding:6}}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${d}`} onPress={()=>setSelected(d)} style={{minHeight:44,alignItems:'center',justifyContent:'center'}}><Text variant="eyebrow" tone="muted">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</Text><Text variant="heading">{Number(d.slice(-2))}</Text></Pressable>
    {workouts.map(w=><View key={w.typeId} style={{gap:3,borderRadius:8,padding:5,backgroundColor:withAlpha(theme.c.primary,.08)}}><Pressable accessibilityRole="button" accessibilityLabel={`${w.name}, ${d}: ${w.status}. Edit`} onPress={()=>setWorkout({date:d,id:w.typeId})} style={{minHeight:44,justifyContent:'center'}}><Text variant="label">{w.name}</Text><Text variant="meta" tone="muted">{w.rest?'Rest':w.status}{w.record?.durationMinutes?` · ${w.record.durationMinutes}m`:''}</Text></Pressable>{!w.rest?<Check checked={w.status==='completed'} label={`Complete ${w.name} on ${d}`} onPress={()=>{if(d<=today)setStatus(d,w.typeId,w.status==='completed'?'planned':'completed');}}/>:null}</View>)}
    <Button compact kind="ghost" label="+ Workout" accessibilityLabel={`Add workout on ${d}`} onPress={()=>setAdd(d)}/>
    <Pressable accessibilityRole="button" accessibilityLabel={`Water, ${d}`} onPress={()=>setSelected(d)} style={{minHeight:44,justifyContent:'center'}}><Text variant="meta" tone="muted">Water</Text><Text variant="label">{w?`${w.total}/${w.goal??water.goal} ${w.unit??water.unit}`:'Not logged'}</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`Steps, ${d}`} disabled={data.steps.phase!=='ready'} onPress={()=>setMeasure({kind:'steps',date:d})} style={{minHeight:44,justifyContent:'center'}}><Text variant="meta" tone="muted">Steps</Text><Text variant="label">{data.steps.phase==='ready'?step?step.steps.toLocaleString():'Not logged':data.steps.phase}</Text></Pressable>
    {data.nutrition.settings.shown?<Pressable accessibilityRole="button" accessibilityLabel={`Nutrition, ${d}`} disabled={data.nutrition.phase!=='ready'} onPress={()=>setMeasure({kind:'nutrition',date:d})} style={{minHeight:44,justifyContent:'center'}}><Text variant="meta" tone="muted">{entered?'Entered nutrition':'Planned meals'}</Text><Text variant="label">{entered?.calories??planned.fields.calories.value??'—'} kcal</Text><Text variant="meta" tone="muted">{entered?.protein??planned.fields.protein.value??'—'}g protein</Text></Pressable>:null}
   </View>;})}</View></ScrollView>
   {copy.length?<Button compact kind="secondary" label="Copy last week’s plans" onPress={()=>{for(const d of copy){for(const id of d.typeIds)plan(d.date,id);if(state.movementOutcomes)for(const id of d.rest)setStatus(d.date,id,'rest');}}}/>:null}
  </Section></Card>
  {selected?<Sheet visible title={monthDay(selected)} onClose={()=>setSelected(null)}>{renderDay(selected)}</Sheet>:null}
  {add?<AddWorkout date={add} state={state} store={store} types={types} onClose={()=>setAdd(null)} plan={plan}/>:null}
  {workout?<WorkoutEditor key={workout.date+workout.id} id={workout.id} date={workout.date} dates={dates} today={today} state={state} store={store} types={types} plan={plan} setStatus={setStatus} onClose={()=>setWorkout(null)}/>:null}
  {measure?<MeasureEditor key={measure.kind+measure.date} kind={measure.kind} date={measure.date} data={data} onClose={()=>setMeasure(null)}/>:null}
  <Sheet visible={rows} title="Rows in your week" onClose={()=>setRows(false)}><Row title="Nutrition" detail="Entered totals are distinct from planned meals." trailing={<Chip label={data.nutrition.settings.shown?'Shown':'Hidden'} selected={data.nutrition.settings.shown} onPress={()=>{if(data.nutrition.phase==='ready')void data.nutrition.saveSettings({...data.nutrition.settings,shown:!data.nutrition.settings.shown});}}/>}/><Text variant="meta" tone="muted">Steps are entered manually here. Apple Health syncing is not connected yet.</Text></Sheet>
 </>;
}
function AddWorkout({date,state,store,types,plan,onClose}:{date:string;state:WellnessState;store:WellnessStore;types:WellnessState['types'];plan:(date:string,id:string)=>void;onClose:()=>void}) {
 const [name,setName]=useState(''),[category,setCategory]=useState<MovementCategory>('strength'),[error,setError]=useState('');
 const add=()=>{const normalized=normalizeMovementName(name),existing=types.find(t=>t.name.toLowerCase()===normalized.toLowerCase());if(existing){if(existing.archived)store.dispatch({kind:'movement',types:types.map(t=>t.id===existing.id?{...t,archived:false}:t),quickIds:state.quickIds,recentIds:state.recentIds});plan(date,existing.id);onClose();return;}const reason=movementNameError(normalized,types);if(reason){setError(reason);return;}const id=crypto.randomUUID();store.dispatch({kind:'movement',types:[...types,{id,name:normalized,source:'custom',archived:false,...(state.goals?{category}:{})}],quickIds:state.quickIds,recentIds:state.recentIds});plan(date,id);onClose();};
 return <Sheet visible title="Add a workout" onClose={onClose} onDone={add} doneLabel="Add" doneDisabled={!name.trim()}><Field accessibilityLabel="Workout name" label="Name" value={name} onChangeText={setName}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{movementCategories.map(c=><Chip key={c} label={movementCategoryLabels[c]} selected={category===c} onPress={()=>setCategory(c)}/>)}</View>{types.filter(t=>!t.archived&&t.name.toLowerCase().includes(name.toLowerCase())).map(t=><Row key={t.id} title={t.name} onPress={()=>{plan(date,t.id);onClose();}}/>)}{error?<Text variant="meta" tone="urgency">{error}</Text>:null}</Sheet>;
}
function WorkoutEditor({id,date,dates,today,state,store,types,plan,setStatus,onClose}:{id:string;date:string;dates:readonly string[];today:string;state:WellnessState;store:WellnessStore;types:WellnessState['types'];plan:(date:string,id:string)=>void;setStatus:(date:string,id:string,status:MovementStatus)=>void;onClose:()=>void}) {
 const w=workoutsOn(state,date,types).find(x=>x.typeId===id),[minutes,setMinutes]=useState(w?.record?.durationMinutes?.toString()??'');if(!w)return null;
 const valid=!minutes.trim()||Number.isFinite(Number(minutes))&&Number(minutes)>0&&Number(minutes)<=1440;
 const removePlan=()=>{const s=store.getSnapshot().state,d=s.movement.find(x=>x.date===date);if(d)store.dispatch({kind:'movement',types:s.types,quickIds:s.quickIds,recentIds:s.recentIds,day:{...d,typeIds:d.typeIds.filter(x=>x!==id)}});};
 return <Sheet visible title={w.name} onClose={onClose} onDone={()=>{if(w.record&&valid)store.dispatch({kind:'activity/duration',id:w.record.id,durationMinutes:minutes.trim()?Number(minutes):null});onClose();}} doneDisabled={!valid}>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{movementStatuses.filter(s=>(state.movementOutcomes||s.id==='planned'||s.id==='completed')&&(s.id!=='completed'||date<=today)).map(s=><Chip key={s.id} label={s.label} selected={w.status===s.id} onPress={()=>setStatus(date,id,s.id)}/>)}</View>
  {w.record?<Field label="Minutes (optional)" accessibilityLabel="Workout minutes" value={minutes} onChangeText={setMinutes} keyboardType="decimal-pad"/>:null}
  {state.goals?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{movementCategories.map(c=><Chip key={c} label={movementCategoryLabels[c]} selected={w.category===c} onPress={()=>store.dispatch({kind:'type/category',id,category:c})}/>)}</View>:null}
  {!w.record?<><Text variant="meta" tone="muted">Move to</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{dates.map(d=><Chip key={d} label={monthDay(d)} onPress={()=>{if(date===d)return;removePlan();plan(d,id);onClose();}}/>)}</View></>:null}
  <Button kind="danger" label="Remove from this day" onPress={()=>Alert.alert('Remove this workout?','Its completion on this day will also be removed.',[{text:'Keep',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>{if(w.record)store.dispatch({kind:'movement/complete',date,typeId:id,complete:false,id:crypto.randomUUID()});removePlan();onClose();}}])}/>
 </Sheet>;
}
function MeasureEditor({kind,date,data,onClose}:{kind:'steps'|'nutrition';date:string;data:WeekData;onClose:()=>void}) {
 const [count,setCount]=useState(data.steps.days[date]?.steps.toString()??''),[goal,setGoal]=useState(String(data.steps.goal)),[values,setValues]=useState(()=>Object.fromEntries(nutrients.map(n=>[n,data.nutrition.days[date]?.[n]?.toString()??''])) as Record<typeof nutrients[number],string>),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const step=parseSteps(count),target=parseGoal(goal),parsed=nutrients.map(n=>[n,parseNutrient(values[n],n)] as const),valid=kind==='steps'?step.ok:parsed.every(([,r])=>r.ok);
 const save=async()=>{if(!valid||busy)return;setBusy(true);const message=kind==='steps'?await data.steps.save(date,step.ok?step.value:0):await data.nutrition.save(date,Object.fromEntries(parsed.map(([n,r])=>[n,r.ok?r.value:null])) as NutritionValues);setBusy(false);if(message)setError(message);else onClose();};
 return <Sheet visible title={kind==='steps'?'Steps':'Entered nutrition'} onClose={onClose} onDone={()=>void save()} doneDisabled={!valid||busy}>
  {kind==='steps'?<><Field label="Steps" accessibilityLabel="Step count" value={count} onChangeText={setCount} keyboardType="number-pad"/><Field label="Daily goal for future logs" accessibilityLabel="Step goal" value={goal} onChangeText={setGoal} keyboardType="number-pad"/><Button compact kind="secondary" label="Save step goal" disabled={!target.ok||busy} onPress={async()=>{if(!target.ok)return;const e=await data.steps.changeGoal(target.value);if(e)setError(e);}}/><Button compact kind="ghost" label="Clear steps for this day" onPress={async()=>{const e=await data.steps.clear(date);if(e)setError(e);else onClose();}}/></>:<><Text variant="meta" tone="muted">These totals record what you entered. Planned meals stay separate.</Text>{nutrients.map(n=><Field key={n} label={n==='calories'?'Calories (kcal)':`${n} (g)`} accessibilityLabel={`Entered ${n}`} value={values[n]} onChangeText={v=>setValues({...values,[n]:v})} keyboardType="decimal-pad"/>)}<Button kind="ghost" label="Clear entered totals" onPress={()=>setValues(Object.fromEntries(nutrients.map(n=>[n,''])) as typeof values)}/></>}
  {error?<Text variant="meta" tone="urgency">{error}</Text>:null}
 </Sheet>;
}
