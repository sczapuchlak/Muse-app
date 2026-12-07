import React, { useState } from 'react';
import { View } from 'react-native';
import { weekDates } from '@/lib/dates';
import { creatableGoalMetrics, newGoal, withVersion, currentVersion, goalMetricInfo, goalHistory, adherence, goalStatusLabel, evaluatePeriod, goalResultsBetween, goalSpec, versionAt, type GoalMetric, type GoalPeriod, type WellnessGoal } from '@/lib/wellness-goals';
import { measureDays, type ProgressSources } from '@/lib/progress/engine';
import { Card } from '@native/components/Surfaces';
import { Section, Sheet } from '@native/components/Screen';
import { Button, Chip, Field, Progress, Row } from '@native/components/Controls';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { Text } from '@native/components/Text';
import { stores } from '@native/data/stores';
import { useProfile } from '@native/data/session';
import type { WellnessState } from '@/lib/wellness';
import { weekSummary } from '@/lib/wellness-week';
export type WellnessStore=ReturnType<typeof stores.wellness>;
/** Versioned goals: target and lifecycle changes add effective-dated versions, never rewrite past periods. */
export function Goals({state,store,date,today}:{state:WellnessState;store:WellnessStore;date:string;today:string}) {
 const profile=useProfile(),[editing,setEditing]=useState<WellnessGoal|'new'|null>(null),[details,setDetails]=useState<string|null>(null);
 const sources:ProgressSources={timeZone:profile.timeZone,wellness:state},dates=weekDates(date),summary=weekSummary(state,dates);
 const active=(state.goals??[]).filter(g=>currentVersion(g)?.status!=='inactive');
 return <>
  <Card pad={12}><Section title="Your goals" detail={`${dates[0]} – ${dates[6]}`} action={state.goals?<Button compact kind="ghost" label="Add goal" onPress={()=>setEditing('new')}/>:undefined}>
   {!active.some(g=>g.metric==='workouts'&&g.period==='week')?<Row title="Workouts" detail={summary.planned?`${summary.plannedDone} of ${summary.planned} planned done`:'Plan one in your week'} trailing={<Text variant="numeric">{summary.completed}</Text>}/>:null}
   {active.map(g=>{
    const info=goalMetricInfo[g.metric],v=versionAt(g,dates[0])??currentVersion(g),measured=measureDays(goalSpec(g,v?.unit),sources);
    const result=evaluatePeriod(g,measured.days,dates[0],today),daily=goalResultsBetween(g,sources,dates[0],dates[6],today),met=daily.filter(r=>r.status==='achieved').length;
    const value=g.period==='week'?result.value:met,target=g.period==='week'?result.target:7;
    return <View key={g.id} style={{gap:4}}><Row title={info.label} detail={v?.status==='paused'?'Paused':`${v?.direction==='atMost'?'Up to':'At least'} ${v?.target} ${v?.unit} a ${g.period} · ${measured.available?g.period==='week'?goalStatusLabel(result.status,info.basis):info.basis==='planned'?'days where the plan meets target':'days at target':'Source unavailable'}`} trailing={<Text variant="heading">{value} / {target??'—'}</Text>} onPress={()=>setDetails(g.id)}/><Progress value={target?value/target:0}/></View>;
   })}
   <Button compact kind="ghost" label="Goal details" onPress={()=>setDetails('all')}/>
  </Section></Card>
  {details?<Sheet visible title="Goal details" onClose={()=>setDetails(null)}>{(state.goals??[]).filter(g=>details==='all'||g.id===details).map(g=>{const h=goalHistory(g,sources,today),a=adherence(h.results),info=goalMetricInfo[g.metric];return <Card key={g.id} pad={12}><Section title={info.label} detail={`${g.period==='day'?'Daily':'Weekly'} · ${a.rate===null?'No decided periods':`${Math.round(a.rate*100)}% of decided periods met`}`} action={<Button compact kind="ghost" label="Edit goal" onPress={()=>{setDetails(null);setEditing(g);}}/>}>{!h.available?<Text variant="meta" tone="urgency">{h.issue}</Text>:null}{[...h.results].reverse().map(r=><Row key={r.start} title={r.start} detail={goalStatusLabel(r.status,info.basis)} trailing={<Text variant="label">{r.value} / {r.target??'—'} {r.unit}</Text>}/>)}<Text variant="meta" tone="muted">Unknown, paused and open periods are not counted as missed.</Text></Section></Card>;})}{!state.goals?.length?<Text variant="body" tone="muted">No custom goals yet. Hydration keeps its own daily target.</Text>:null}</Sheet>:null}
  {editing?<GoalEditor key={editing==='new'?'new':editing.id} goal={editing==='new'?null:editing} store={store} today={today} onClose={()=>setEditing(null)}/>:null}
 </>;
}
function GoalEditor({goal,store,today,onClose}:{goal:WellnessGoal|null;store:WellnessStore;today:string;onClose:()=>void}) {
 const v=goal?currentVersion(goal):null,[metric,setMetric]=useState<GoalMetric>(goal?.metric??'workouts'),[period,setPeriod]=useState<GoalPeriod>(goal?.period??'week'),[target,setTarget]=useState(String(v?.target??goalMetricInfo.workouts.example)),[direction,setDirection]=useState(v?.direction??'atLeast');
 const info=goalMetricInfo[metric],valid=Number.isFinite(Number(target))&&Number(target)>0&&Number(target)<=1e6;
 const save=(status=v?.status??'active')=>{if(!valid||store.getSnapshot().error)return;const now=new Date().toISOString();const next=goal?withVersion(goal,today,{target:Number(target),direction,status},now):newGoal(metric,period,Number(target),info.unit,today,now,crypto.randomUUID(),direction);store.dispatch({kind:'goal/save',goal:next});onClose();};
 return <Sheet visible title={goal?'Edit goal':'A new goal'} onClose={onClose} onDone={()=>save()} doneDisabled={!valid}>
  {!goal?<ChoiceMenu label="Measure" value={metric} options={creatableGoalMetrics.map(id=>({id,label:goalMetricInfo[id].label}))} onSelect={id=>{const m=id as GoalMetric;setMetric(m);setPeriod(goalMetricInfo[m].periods[0]);setTarget(String(goalMetricInfo[m].example));setDirection(goalMetricInfo[m].direction);}}/>:<Text variant="heading">{info.label}</Text>}
  <Text variant="meta" tone="muted">{info.describe}{info.basis==='planned'?'. These are planned meals, not recorded intake.':''}</Text>
  <View style={{flexDirection:'row',gap:8}}>{info.periods.map(p=><Chip key={p} label={p==='day'?'Daily':'Weekly'} selected={period===p} onPress={()=>!goal&&setPeriod(p)}/>)}</View>
  <Field label={`Target (${v?.unit??info.unit})`} accessibilityLabel="Goal target" value={target} onChangeText={setTarget} keyboardType="decimal-pad"/>
  <View style={{flexDirection:'row',gap:8}}><Chip label="At least" selected={direction==='atLeast'} onPress={()=>setDirection('atLeast')}/><Chip label="Up to" selected={direction==='atMost'} onPress={()=>setDirection('atMost')}/></View>
  {goal?<><Text variant="meta" tone="muted">Changes start with the current {goal.period}. Earlier periods keep their original target.</Text><View style={{flexDirection:'row',gap:8}}><Button compact kind="secondary" label={v?.status==='paused'?'Resume':'Pause'} disabled={!valid} onPress={()=>save(v?.status==='paused'?'active':'paused')} style={{flex:1}}/><Button compact kind="secondary" label={v?.status==='inactive'?'Track again':'Stop tracking'} disabled={!valid} onPress={()=>save(v?.status==='inactive'?'active':'inactive')} style={{flex:1}}/></View></>:null}
  <Text variant="meta" tone="muted">Sleep duration is not tracked yet. Hydration and Steps keep their own daily goals.</Text>
 </Sheet>;
}
