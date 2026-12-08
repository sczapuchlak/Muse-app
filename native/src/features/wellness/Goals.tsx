import {fonts} from '@native/theme/tokens';
import React, { useState } from 'react';
import { Pressable,View } from 'react-native';
import Svg,{Circle,Defs,LinearGradient as SvgGradient,Stop} from 'react-native-svg';
import {IconTile} from '@native/components/Icon';
import {chartOf} from '@native/features/today/DailyCard';
import {useTheme} from '@native/theme/ThemeProvider';
import type {MuseTone} from '@native/theme/mark';
import {defaultWaterSettings} from '@/lib/water';
import {useWeekData} from './useWeekData';
import { weekDates } from '@/lib/dates';
import { creatableGoalMetrics, newGoal, withVersion, currentVersion, goalMetricInfo, goalHistory, adherence, goalStatusLabel, evaluatePeriod, goalResultsBetween, goalSpec, versionAt, type GoalMetric, type GoalPeriod, type WellnessGoal } from '@/lib/wellness-goals';
import { measureDays, type ProgressSources } from '@/lib/progress/engine';
import {WellnessCard as Card,WellnessSection as Section} from './Visuals';
import { Sheet } from '@native/components/Screen';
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
 const weekData=useWeekData(dates),water=dates.flatMap(d=>state.water.find(w=>w.date===d)??[]),waterMet=water.filter(w=>w.goal!==undefined&&w.total>=w.goal).length,stepDays=Object.values(weekData.steps.days).filter(d=>dates.includes(d.date));
 const active=(state.goals??[]).filter(g=>currentVersion(g)?.status!=='inactive');
 return <>
  <Card pad={12}><View style={{gap:12}}><View style={{flexDirection:'row',gap:12,alignItems:'center'}}><IconTile name="target" tone={1} size={38} glyph={22}/><View style={{flex:1,gap:3}}><Text accessibilityRole="header" style={{fontFamily:fonts.display,fontSize:23,lineHeight:29}}>Your goals</Text><Text variant="meta" tone="muted">{new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(dates[0]+'T12:00Z'))} – {Number(dates[6].slice(-2))}</Text><View style={{flexDirection:'row',gap:10}}>{state.goals?<Button compact kind="ghost" label="Add goal" onPress={()=>setEditing('new')}/>:null}{active.length||water.length?<Button compact kind="ghost" label="Goal details" onPress={()=>setDetails('all')}/>:null}</View></View></View>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}} accessibilityLabel="This week’s progress">
   {!active.some(g=>g.metric==='workouts'&&g.period==='week')?<GoalMeasure icon="dumbbell" tone={1} label="Workouts" value={String(summary.completed)} of={summary.planned?` / ${summary.planned}`:''} note={summary.planned?`${summary.plannedDone} of ${summary.planned} planned done`:'Plan one below'} progress={summary.planned?summary.plannedDone/summary.planned:null}/>:null}
   {active.map(g=>{
    const info=goalMetricInfo[g.metric],v=versionAt(g,dates[0])??currentVersion(g),measured=measureDays(goalSpec(g,v?.unit),sources);
    const result=evaluatePeriod(g,measured.days,dates[0],today),daily=goalResultsBetween(g,sources,dates[0],dates[6],today),met=daily.filter(r=>r.status==='achieved').length;
    const value=g.period==='week'?result.value:met,target=g.period==='week'?result.target:7,art:Record<GoalMetric,[string,MuseTone]>={workouts:['dumbbell',1],'strength-workouts':['summit',5],'cardio-workouts':['pulse',3],'workout-minutes':['clock',4],water:['water',6],'nutrition-protein':['layers',2],'nutrition-calories':['apple',4],'nutrition-carbs':['layers',3],'nutrition-fat':['layers',5]};
    return <GoalMeasure key={g.id} icon={art[g.metric][0]} tone={art[g.metric][1]} label={info.label} value={String(value)} of={` / ${target??'—'}${g.period==='day'?' days':''}`} note={v?.status==='paused'?'Paused':measured.available?`${v?.direction==='atMost'?'Up to':'At least'} ${v?.target} ${v?.unit}`:'Source unavailable'} progress={target?value/target:null} onPress={()=>setDetails(g.id)}/>;
   })}
   {water.length||state.waterSettings?<GoalMeasure icon="water" tone={6} label="Water" value={String(waterMet)} of=" / 7 days" note={water.length?`at goal, ${water.length} logged`:'Not logged yet'} progress={waterMet/7} onPress={()=>setDetails('water')}/>:null}
   {stepDays.length?<GoalMeasure icon="shoe" tone={3} label="Steps" value={stepDays.reduce((s,d)=>s+d.steps,0).toLocaleString()} note={`${stepDays.filter(d=>d.steps>=d.goal).length} of ${stepDays.length} days at goal`} progress={stepDays.filter(d=>d.steps>=d.goal).length/7}/>:null}
   </View>
  </View></Card>
  {details?<Sheet visible title="Goal details" onClose={()=>setDetails(null)}>{details==='water'?<Card tone={6}><Section title="Hydration"><Text variant="heading">{state.waterSettings?.goal??defaultWaterSettings.goal} {state.waterSettings?.unit??defaultWaterSettings.unit} per day</Text>{water.map(w=><Row key={w.date} title={w.date} detail={`${w.total} / ${w.goal??'—'} ${w.unit??state.waterSettings?.unit??defaultWaterSettings.unit}`}/>)}</Section></Card>:null}{(state.goals??[]).filter(g=>details==='all'||g.id===details).map(g=>{const h=goalHistory(g,sources,today),a=adherence(h.results),info=goalMetricInfo[g.metric];return <Card key={g.id} pad={12}><Section title={info.label} detail={`${g.period==='day'?'Daily':'Weekly'} · ${a.rate===null?'No decided periods':`${Math.round(a.rate*100)}% of decided periods met`}`} action={<Button compact kind="ghost" label="Edit goal" onPress={()=>{setDetails(null);setEditing(g);}}/>}>{!h.available?<Text variant="meta" tone="urgency">{h.issue}</Text>:null}{[...h.results].reverse().map(r=><Row key={r.start} title={r.start} detail={goalStatusLabel(r.status,info.basis)} trailing={<Text variant="label">{r.value} / {r.target??'—'} {r.unit}</Text>}/>)}<Text variant="meta" tone="muted">Unknown, paused and open periods are not counted as missed.</Text></Section></Card>;})}{!state.goals?.length?<Text variant="body" tone="muted">No custom goals yet. Hydration keeps its own daily target.</Text>:null}</Sheet>:null}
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

/** GoalsBand's original ring + prismatic mark and adjacent number, in two phone columns. */
function GoalMeasure({icon,tone,label,value,of='',note,progress,onPress}:{icon:string;tone:MuseTone;label:string;value:string;of?:string;note:string;progress:number|null;onPress?:()=>void}){
 const {theme}=useTheme(),id=React.useId().replace(/:/g,''),color=chartOf(theme,tone),next=chartOf(theme,tone%8+1),circ=2*Math.PI*23;
 return <Pressable accessibilityRole={onPress?'button':undefined} accessibilityLabel={`${label}: ${value}${of}. ${note}`} onPress={onPress} style={{width:'47%',flexGrow:1,flexDirection:'row',alignItems:'center',gap:8,minHeight:68,paddingVertical:4}}><View style={{width:48,height:48,alignItems:'center',justifyContent:'center'}}><Svg width={48} height={48} style={{position:'absolute'}}><Defs><SvgGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={color}/><Stop offset="1" stopColor={next}/></SvgGradient></Defs><Circle cx={24} cy={24} r={23} stroke={theme.c.divider} strokeWidth={2} fill="none"/>{progress!==null&&progress>0?<Circle cx={24} cy={24} r={23} stroke={`url(#${id})`} strokeWidth={2.5} fill="none" strokeDasharray={`${Math.min(1,Math.max(0,progress))*circ} ${circ}`} rotation={-90} origin="24,24"/>:null}</Svg><IconTile name={icon} tone={tone} size={28} glyph={16}/></View><View style={{flex:1,gap:2}}><Text variant="meta" tone="muted">{label}</Text><Text variant="heading">{value}<Text variant="meta" tone="muted">{of}</Text></Text><Text variant="meta" tone="muted">{note}</Text></View></Pressable>;
}
