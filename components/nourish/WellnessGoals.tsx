"use client";
import {useState,type FormEvent} from "react";
import {useWellness} from "../WellnessStore";
import {MuseModal} from "../MuseModal";
import {MuseIcon} from "../MuseIcon";
import {GoalsBand} from "../wellness/GoalsBand";
import {WellnessWeek} from "../wellness/WellnessWeek";
import {WellnessTrends} from "../wellness/WellnessTrends";
import {useWeekNutrition,useWeekSteps} from "../wellness/useWeekData";
import {weekDates} from "@/lib/dates";
import {goalStatusLabel,creatableGoalMetrics,currentVersion,goalHistory,goalMetricInfo,adherence,newGoal,withVersion,unsupportedGoalMetrics,type GoalMetric,type GoalPeriod,type GoalPeriodResult,type GoalPeriodStatus,type WellnessGoal,type GoalDirection} from "@/lib/wellness-goals";
import {hydrationHistory} from "@/lib/wellness-aggregates";
import type {ProgressSources} from "@/lib/progress/engine";
import "./WellnessGoals.css";
import "../wellness/WellnessWeek.css";

const statusLabels:Record<GoalPeriodStatus,string>={achieved:"Met","missed":"Below target",unknown:"No complete record","in-progress":"In progress",paused:"Paused",inactive:"Not tracking",upcoming:"Upcoming"};
const label=(status:GoalPeriodStatus,goal?:WellnessGoal)=>goal?goalStatusLabel(status,goalMetricInfo[goal.metric].basis):statusLabels[status];
const number=(value:number)=>new Intl.NumberFormat("en-US",{maximumFractionDigits:1}).format(value);
const periodWord=(period:GoalPeriod)=>period==="week"?"week":"day";
const currentLabel=(period:GoalPeriod)=>period==="week"?"This week":"Today";
const rangeLabel=(result:GoalPeriodResult,period:GoalPeriod)=>{const f=(d:string,o:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat("en-US",{...o,timeZone:"UTC"}).format(new Date(`${d}T12:00:00Z`));return period==="week"?`Week of ${f(result.start,{month:"short",day:"numeric"})}`:f(result.start,{weekday:"short",month:"short",day:"numeric"});};

/**
 * Wellness → Goals (V2, Nov 29): one coordinated page. Goals for the week on screen, the week itself (plan and track),
 * then progress and trends. Goals stay optional, versioned targets reported against the records Wellness already owns.
 */
export function WellnessGoals({today,timeZone,date,onDate}:{today:string;timeZone:string;date:string;onDate:(date:string)=>void}){
 const {state,status,dispatch}=useWellness();
 const [editor,setEditor]=useState<{goal?:WellnessGoal;metric?:GoalMetric;anchor:HTMLElement|null}|null>(null),[details,setDetails]=useState<{focus?:string}|null>(null);
 const dates=weekDates(date),steps=useWeekSteps(dates,timeZone),nutrition=useWeekNutrition(dates,timeZone);
 if(!status.loaded||!today)return <p role="status" className="small-label">Loading your Wellness records…</p>;
 const sources:ProgressSources={timeZone,wellness:state};
 const goals=state.goals;
 const live=(goals??[]).filter(goal=>currentVersion(goal)?.status!=="inactive"),retired=(goals??[]).filter(goal=>currentVersion(goal)?.status==="inactive");
 const save=(goal:WellnessGoal)=>dispatch({kind:"goal/save",goal});
 const setStatus=(goal:WellnessGoal,next:"active"|"paused"|"inactive")=>save(withVersion(goal,today,{status:next},new Date().toISOString()));
 const ordered=details?.focus?[...live].sort((a,b)=>Number(b.id===details.focus)-Number(a.id===details.focus)):live;
 const card=(goal:WellnessGoal)=><GoalCard key={goal.id} goal={goal} sources={sources} today={today} onEdit={anchor=>setEditor({goal,anchor})} onStatus={next=>setStatus(goal,next)}/>;
 return <section className="muse-wellness-goals muse-ww" aria-label="Wellness goals">
  <h2 className="sr-only">Goals</h2>
  {!goals&&<p className="muse-goals-notice" role="status">Goals, workout categories and durations need the latest database update. Your existing Wellness records are unaffected.</p>}
  <GoalsBand date={date} today={today} timeZone={timeZone} steps={steps} onGoals={focus=>setDetails({focus})} onAdd={(metric,anchor)=>setEditor({metric,anchor:anchor??null})}/>
  <WellnessWeek date={date} today={today} onDate={onDate} steps={steps} nutrition={nutrition}/>
  <WellnessTrends today={today}/>
  {details&&<MuseModal id="wellness-goal-details" label="Your goals" title="Your goals" returnFocus={null} onClose={()=>setDetails(null)}>
   <div className="muse-ww-details">
    <p className="small-label">Optional targets, measured from what you already log in Wellness and Daily Edit. Paused time never counts against you.</p>
    <div className="muse-goals-grid">{details.focus==="water"&&<HydrationCard state={state} today={today}/>}{ordered.map(card)}{details.focus!=="water"&&<HydrationCard state={state} today={today}/>}</div>
    {!live.length&&<div className="muse-empty-state muse-goals-empty" data-variant="quiet"><span className="muse-goals-empty-art" aria-hidden="true"><i/><i/><i/></span><p><strong>No goals yet.</strong> Start with a goal.</p></div>}
    {retired.length>0&&<details className="muse-goals-retired"><summary>Retired goals ({retired.length})</summary><div className="muse-goals-grid">{retired.map(card)}</div></details>}
    {goals&&<button type="button" className="muse-button button-primary muse-ww-addgoal" onClick={event=>setEditor({anchor:event.currentTarget})}><MuseIcon name="plus" size={16}/>Add a goal</button>}
    <p className="small-label muse-goals-unsupported">Not tracked yet: {unsupportedGoalMetrics.map(item=>`${item.label} (${item.reason})`).join(" ")}</p>
   </div>
  </MuseModal>}
  {editor&&goals&&<GoalEditor key={editor.goal?.id??editor.metric??"new"} goal={editor.goal} initialMetric={editor.metric} goals={goals} today={today} returnFocus={editor.anchor} onSave={goal=>{save(goal);setEditor(null);}} onClose={()=>setEditor(null)}/>}
 </section>;
}

function Strip({results,period,goal}:{results:GoalPeriodResult[];period:GoalPeriod;goal?:WellnessGoal}){
 return <ol className="muse-goal-strip" aria-label={`Last ${results.length} ${period==="week"?"weeks":"days"}`}>{results.map(result=><li key={result.start} data-status={result.status} title={`${rangeLabel(result,period)} · ${label(result.status,goal)}${result.target!==null?` · ${number(result.value)} of ${number(result.target)} ${result.unit}`:""}`}><span className="sr-only">{rangeLabel(result,period)}: {label(result.status,goal)}</span></li>)}</ol>;
}

function GoalCard({goal,sources,today,onEdit,onStatus}:{goal:WellnessGoal;sources:ProgressSources;today:string;onEdit:(anchor:HTMLElement)=>void;onStatus:(status:"active"|"paused"|"inactive")=>void}){
 const info=goalMetricInfo[goal.metric],version=currentVersion(goal),{results,issue}=goalHistory(goal,sources,today,goal.period==="week"?12:14);
 const current=results.at(-1),summary=adherence(results.slice(0,-1));
 const pct=current?.target?Math.min(100,current.value/current.target*100):0;
 return <article className="muse-goal-card" data-status={current?.status}>
  <header><div><p className="small-label">{info.label} · per {periodWord(goal.period)}</p><h3>{version?.direction==="atMost"?"At most":"At least"} {number(version?.target??0)} {version?.unit}</h3></div><span className="muse-goal-chip" data-status={current?.status}>{current?label(current.status,goal):""}</span></header>
  {current&&current.status!=="paused"&&current.status!=="inactive"&&<div className="muse-goal-progress"><div className="muse-goal-meter" role="meter" aria-valuemin={0} aria-valuemax={current.target??0} aria-valuenow={current.value} aria-label={`${currentLabel(goal.period)}: ${number(current.value)} of ${number(current.target??0)} ${current.unit}`}><span style={{inlineSize:`${pct}%`}}/></div><p className="small-label">{currentLabel(goal.period)}: {number(current.value)} of {number(current.target??0)} {current.unit}{current.incompleteDays>0?` · ${current.incompleteDays} ${current.incompleteDays===1?"day is":"days are"} missing details`:""}</p></div>}
  <Strip results={results} period={goal.period} goal={goal}/>
  <p className="small-label">{summary.rate===null?"Not enough finished periods to summarize yet.":info.basis==="planned"?`From planned meals, not confirmed intake. The plan met the target on ${summary.achieved} of ${summary.achieved+summary.missed} finished days`:`Met ${summary.achieved} of ${summary.achieved+summary.missed} finished ${goal.period==="week"?"weeks":"days"} with a record`}{summary.unknown?` · ${summary.unknown} without a complete record`:""}{summary.paused?` · ${summary.paused} paused`:""}.</p>
  {issue&&<p className="small-label" role="status">{issue}</p>}
  <footer><button type="button" className="text-button" onClick={event=>onEdit(event.currentTarget)}>Edit target</button>{version?.status==="active"&&<button type="button" className="text-button" onClick={()=>onStatus("paused")}>Pause</button>}{version?.status==="paused"&&<button type="button" className="text-button" onClick={()=>onStatus("active")}>Resume</button>}{version?.status!=="inactive"?<button type="button" className="text-button" onClick={()=>onStatus("inactive")}>Retire</button>:<button type="button" className="text-button" onClick={()=>onStatus("active")}>Restore</button>}</footer>
 </article>;
}

function HydrationCard({state,today}:{state:Parameters<typeof hydrationHistory>[0]&{waterSettings:{goal:number;unit:string}|null};today:string}){
 if(!state.waterSettings&&!state.water.length)return null;
 const results=hydrationHistory(state,today,14),current=results.at(-1)!,summary=adherence(results.slice(0,-1));
 const target=current.target??state.waterSettings?.goal??0,unit=current.target!==null?current.unit:state.waterSettings?.unit??"oz";
 return <article className="muse-goal-card muse-goal-card-hydration" data-status={current.status}>
  <header><div><p className="small-label">Hydration · per day · from your water tracker</p><h3>At least {number(target)} {unit}</h3></div><span className="muse-goal-chip" data-status={current.status}>{statusLabels[current.status]}</span></header>
  <div className="muse-goal-progress"><div className="muse-goal-meter" role="meter" aria-valuemin={0} aria-valuemax={target} aria-valuenow={current.value} aria-label={`Today: ${number(current.value)} of ${number(target)} ${unit}`}><span style={{inlineSize:`${target?Math.min(100,current.value/target*100):0}%`}}/></div><p className="small-label">Today: {number(current.value)} of {number(target)} {unit}</p></div>
  <Strip results={results} period="day"/>
  <p className="small-label">{summary.rate===null?"Log water on a few days to see your rhythm.":`Met ${summary.achieved} of ${summary.achieved+summary.missed} logged days`}{summary.unknown?` · ${summary.unknown} days not logged`:""}. Each day keeps the goal you had that day.</p>
  <footer><span className="small-label">Change it from any day’s water in your week.</span></footer>
 </article>;
}

function GoalEditor({goal,initialMetric,goals,today,returnFocus,onSave,onClose}:{goal?:WellnessGoal;initialMetric?:GoalMetric;goals:WellnessGoal[];today:string;returnFocus:HTMLElement|null;onSave:(goal:WellnessGoal)=>void;onClose:()=>void}){
 const version=goal?currentVersion(goal):undefined;
 const [metric,setMetric]=useState<GoalMetric>(goal?.metric??initialMetric??"workouts");
 const [period,setPeriod]=useState<GoalPeriod>(goal?.period??goalMetricInfo[initialMetric??"workouts"].periods[0]);
 const [target,setTarget]=useState(String(version?.target??goalMetricInfo[initialMetric??"workouts"].example));
 const [direction,setDirection]=useState<GoalDirection>(version?.direction??goalMetricInfo[metric].direction);
 const [error,setError]=useState("");
 const info=goalMetricInfo[metric],duplicate=!goal&&goals.some(item=>item.metric===metric&&item.period===period);
 const value=Number(target),valid=Number.isFinite(value)&&value>0&&value<=1000000&&(info.unit!=="sessions"||Number.isInteger(value));
 function submit(event:FormEvent){event.preventDefault();if(!valid||duplicate)return;const now=new Date().toISOString();try{onSave(goal?withVersion(goal,today,{target:value,direction},now):newGoal(metric,period,value,info.unit,today,now,crypto.randomUUID(),direction));}catch(e){setError(e instanceof Error?e.message:"That goal could not be saved.");}}
 const effective=period==="week"?`this week (from Monday, ${new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(`${weekDates(today)[0]}T12:00:00Z`))})`:"today";
 return <MuseModal id="wellness-goal-editor" label={goal?"Edit goal":"Add a goal"} title={goal?`Edit ${info.label.toLowerCase()} goal`:"Add a goal"} returnFocus={returnFocus} onClose={onClose}>
  <form className="muse-goal-form" onSubmit={submit}>
   <label className="editor-label">Measure<select value={metric} disabled={!!goal} onChange={event=>{const next=event.target.value as GoalMetric;setMetric(next);setPeriod(goalMetricInfo[next].periods[0]);setTarget(String(goalMetricInfo[next].example));setDirection(goalMetricInfo[next].direction);}}>{creatableGoalMetrics.map(item=><option key={item} value={item}>{goalMetricInfo[item].label}</option>)}</select></label>
   <p className="small-label">{info.describe}.</p>
   {info.periods.length>1&&<fieldset disabled={!!goal}><legend>Period</legend><div className="muse-form-choice-list">{info.periods.map(item=><button key={item} type="button" className="choice-button" aria-pressed={period===item} onClick={()=>setPeriod(item)}>Per {item}</button>)}</div></fieldset>}
   {metric.startsWith("nutrition-")&&<fieldset><legend>Direction</legend><div className="muse-form-choice-list"><button type="button" className="choice-button" aria-pressed={direction==="atLeast"} onClick={()=>setDirection("atLeast")}>At least</button><button type="button" className="choice-button" aria-pressed={direction==="atMost"} onClick={()=>setDirection("atMost")}>At most</button></div></fieldset>}
   <label className="editor-label">Target<span className="muse-goal-target"><input data-autofocus type="number" required min={info.unit==="sessions"?1:0.1} step={info.unit==="sessions"?1:"any"} value={target} onChange={event=>setTarget(event.target.value)}/><span>{info.unit} per {period}</span></span></label>
   {metric.startsWith("nutrition-")&&<p className="small-label">Measured from the nutrition on meals in your plan — planned, not confirmed intake. Results read as “Plan meets target”. A day with any meal missing this value stays unknown.</p>}
   {duplicate&&<p role="alert" className="small-label">You already have this goal. Edit it instead so its history stays together.</p>}
   {error&&<p role="alert" className="small-label">{error}</p>}
   <p className="small-label">{goal?`Changes apply from ${effective}. Earlier ${period==="week"?"weeks":"days"} keep the target they had.`:`Starts ${effective}.`}</p>
   <div className="editor-actions"><button type="submit" className="muse-button button-primary" disabled={!valid||duplicate}>{goal?"Save target":"Add goal"}</button><button type="button" className="text-button" onClick={onClose}>Cancel</button></div>
  </form>
 </MuseModal>;
}
