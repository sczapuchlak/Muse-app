'use client';
import Link from 'next/link';
import {useId,useRef,useState,type ReactNode} from 'react';
import {GlassPopover} from '@/components/GlassPopover';
import {MuseIcon} from '@/components/MuseIcon';
import type {Lens,StatusFilter,YearPlan,AtlasCounts} from '@/lib/aspirations/atlas';
import {lensKey} from '@/lib/aspirations/atlas';
import {AtlasConstellation,type StarState} from './AtlasConstellation';

export type RitualCall={label:string;onClick:()=>void;kind:'design'|'resume'|'revisit'};

/** "Your 2027 · The Art of Becoming": the year's own words, a restrained count and the living constellation. */
export function AtlasHero({lens,plan,counts,stars,ritual,onAdd,boardHref,children}:{lens:Lens;plan?:YearPlan;counts:AtlasCounts;stars:StarState[];ritual:RitualCall|null;onAdd:()=>void;boardHref?:string;children?:ReactNode}){
 const title=lens.kind==='year'?<>Your <span className="type-numeric">{lens.year}</span></>:lens.kind==='all'?'Every aspiration':'Undated, for someday';
 const feelings=plan?.feelings?.filter(Boolean)??[];
 return <section className="muse-lifeatlas-hero" aria-labelledby="muse-lifeatlas-title">
  <div className="muse-lifeatlas-hero-copy">
   <p className="muse-kicker">Level 10 Life</p>
   <h2 id="muse-lifeatlas-title" className="muse-lifeatlas-hero-title">{title}</h2>
   {lens.kind==='year'&&plan?.theme&&<p className="muse-lifeatlas-mantra"><q>{plan.theme}</q></p>}
   {lens.kind==='year'&&(feelings.length>0||plan?.focus)&&<div className="muse-lifeatlas-words">
    {feelings.length>0&&<ul className="muse-lifeatlas-feelings" aria-label="Feelings to welcome">{feelings.map(f=><li key={f}>{f}</li>)}</ul>}
    {plan?.focus&&<p><span className="small-label">Nurturing</span> {plan.focus}</p>}
   </div>}
   {lens.kind==='year'&&!plan?.theme&&!feelings.length&&<p className="muse-lifeatlas-hero-lede">Ten areas of life, and the aspirations you’re growing in each.</p>}
   {lens.kind!=='year'&&<p className="muse-lifeatlas-hero-lede">{lens.kind==='all'?'Every aspiration you’ve held, across every year, in its Life Area.':'Aspirations without a year yet: kept safe until their time comes.'}</p>}
   <div className="muse-lifeatlas-hero-actions">
    {ritual&&<button type="button" className="muse-button button-primary" data-kind={ritual.kind} onClick={ritual.onClick}><MuseIcon name="sparkle" size={16}/> {ritual.label}</button>}
    <button type="button" className="muse-button" onClick={onAdd}><MuseIcon name="plus" size={16}/> Aspiration</button>
    {boardHref&&plan?.vision_board_name&&<Link className="muse-lifeatlas-board-link" href={boardHref}><MuseIcon name="envision" size={15}/> {plan.vision_board_name}</Link>}
   </div>
  </div>
  <div className="muse-lifeatlas-hero-sky">
   <AtlasConstellation stars={stars} labelled web/>
   <dl className="muse-lifeatlas-counts">
    <div><MuseIcon name="sprout" size={22}/><dt>Aspirations</dt><dd className="type-numeric">{counts.total}</dd></div>
    <div><MuseIcon name="check" size={22}/><dt>Achieved</dt><dd className="type-numeric">{counts.achieved}</dd></div>
    <div><MuseIcon name="target" size={22}/><dt>Milestones</dt><dd className="type-numeric">{counts.milestonesDone}<small>/{counts.milestones}</small></dd></div>
   </dl>
  </div>
  {children}
 </section>;
}

const statusOptions:{id:StatusFilter;label:string}[]=[{id:'all',label:'Everything'},{id:'open',label:'In progress'},{id:'achieved',label:'Achieved'},{id:'resting',label:'Resting or set aside'},{id:'archived',label:'Archived'}];
const lensLabel=(l:Lens)=>l.kind==='year'?String(l.year):l.kind==='all'?'All years':'Undated';
type FilterGroup={id:'year'|'status'|'quarter';label:string;value:string;options:{id:string;label:string;on:boolean;pick:()=>void}[]};
/** One row: search, Level 10 Insights and an icon-only filter that holds the years, statuses and quarters. A computer has the
 *  width to show the nearest years beside them; a phone keeps every year inside the filter. */
export function AtlasToolbar({year,onInsights,lens,years,onLens,search,onSearch,status,onStatus,quarter,onQuarter}:{/** The calendar year, which is where the Atlas opens. */year:number;onInsights:(from:HTMLElement)=>void;lens:Lens;years:number[];onLens:(l:Lens)=>void;search:string;onSearch:(s:string)=>void;status:StatusFilter;onStatus:(s:StatusFilter)=>void;quarter:number|null;onQuarter:(q:number|null)=>void}){
 const [open,setOpen]=useState(false),[part,setPart]=useState<FilterGroup['id']>('year'),anchor=useRef<HTMLButtonElement>(null),name=useId();
 const statusLabel=statusOptions.find(o=>o.id===status)!.label,active=status!=='all'||!!quarter||lensKey(lens)!==String(year);
 const lenses:Lens[]=[...years.map((y):Lens=>({kind:'year',year:y})),{kind:'all'},{kind:'undated'}];
 const near=lenses.filter(l=>l.kind!=='year'||l.year===year||l.year===year+1||lensKey(l)===lensKey(lens));
 const groups:FilterGroup[]=[
  {id:'year',label:'Year',value:lensLabel(lens),options:lenses.map(l=>({id:lensKey(l),label:lensLabel(l),on:lensKey(l)===lensKey(lens),pick:()=>onLens(l)}))},
  {id:'status',label:'Status',value:statusLabel,options:statusOptions.map(o=>({id:o.id,label:o.label,on:o.id===status,pick:()=>onStatus(o.id)}))},
  ...(lens.kind==='year'?[{id:'quarter' as const,label:'Due',value:quarter?`Q${quarter}`:'Any quarter',options:[0,1,2,3,4].map(q=>({id:String(q),label:q?`Q${q}`:'Any quarter',on:(quarter??0)===q,pick:()=>onQuarter(q||null)}))}]:[]),
 ];
 const close=()=>{setOpen(false);anchor.current?.focus();};
 return <div className="muse-lifeatlas-toolbar" role="group" aria-label="Level 10 Life view">
  <div className="muse-lifeatlas-years" role="group" aria-label="Year">{near.map(l=><button key={lensKey(l)} type="button" className="type-numeric" aria-pressed={lensKey(l)===lensKey(lens)} onClick={()=>onLens(l)}>{l.kind==='all'?'All':lensLabel(l)}</button>)}</div>
  <label className="muse-lifeatlas-search"><span className="sr-only">Search aspirations</span><MuseIcon name="search" size={15}/><input type="search" value={search} placeholder="Search aspirations…" onChange={e=>onSearch(e.target.value)}/></label>
  <button type="button" className="muse-lifeatlas-tool" aria-haspopup="dialog" aria-label="Level 10 Insights" onClick={e=>onInsights(e.currentTarget)}><MuseIcon name="chart" size={15}/><span>Level 10 <b>Insights</b></span></button>
  <button ref={anchor} type="button" className="muse-lifeatlas-tool" data-icon data-active={active||undefined} aria-haspopup="dialog" aria-expanded={open} title="Filter" aria-label={`Filter aspirations. Showing ${[lensLabel(lens),statusLabel,quarter?`due in Q${quarter}`:''].filter(Boolean).join(', ')}`} onClick={()=>{setPart('year');setOpen(!open);}}><MuseIcon name="filter" size={16}/></button>
  <GlassPopover id="muse-lifeatlas-filter" label="Show in your Atlas" title="Show in your Atlas" open={open} anchorRef={anchor} onClose={()=>setOpen(false)} width={340} align="end">
   <div className="muse-lifeatlas-filter">{groups.map(g=>{const on=part===g.id;return <section key={g.id}>
    <button type="button" className="muse-lifeatlas-filter-head" aria-expanded={on} aria-controls={`${name}-${g.id}`} onClick={()=>setPart(g.id)}><b>{g.label}</b><span className="type-numeric">{g.value}</span><MuseIcon name="chevron" size={13}/></button>
    {on&&<div id={`${name}-${g.id}`} role="group" aria-label={g.label}>{g.options.map(o=><button key={o.id} type="button" className="type-numeric" aria-pressed={o.on} onClick={()=>{if(!o.on)o.pick();close();}}>{o.label}</button>)}</div>}
   </section>;})}
   {active&&<button type="button" className="text-button" onClick={()=>{onLens({kind:'year',year});onStatus('all');onQuarter(null);close();}}>Back to {year}, everything</button>}</div>
  </GlassPopover>
 </div>;
}

/** First visit: an invitation, not ten empty boxes. */
export function AtlasWelcome({year,stars,existing,draft,onDesign,onBuild}:{year:number;stars:StarState[];existing:number;draft:boolean;onDesign:()=>void;onBuild:()=>void}){
 return <section className="muse-lifeatlas-welcome" aria-labelledby="muse-lifeatlas-welcome-title">
  <div className="muse-lifeatlas-welcome-sky" aria-hidden="true"><AtlasConstellation stars={stars.map((s,i)=>({...s,count:i%3===0?2:1,achieved:0}))} reveal/></div>
  <div className="muse-lifeatlas-welcome-copy">
   <p className="muse-kicker">Level 10 Life</p>
   <h2 id="muse-lifeatlas-welcome-title">This is your space to imagine a life.</h2>
   <p className="muse-lifeatlas-welcome-lede">Ten areas of life, and whatever you hope to experience, learn, nurture or become in each. You don’t need to have it figured out.</p>
   <ul className="muse-lifeatlas-welcome-notes">
    <li><b>Imagine boldly.</b> Start with one aspiration or fifty.</li>
    <li><b>Skip freely.</b> Not every area needs something this year.</li>
    <li><b>Return whenever.</b> Nothing is locked, and your Atlas changes as you do.</li>
   </ul>
   <div className="muse-lifeatlas-welcome-actions">
    <button type="button" className="muse-button button-primary" onClick={onDesign}><MuseIcon name="sparkle" size={16}/> {draft?`Resume designing ${year}`:`Design My ${year}`}</button>
    <button type="button" className="muse-button" onClick={onBuild}>Build My Atlas Myself</button>
   </div>
   {existing>0&&<p className="small-label">Your {existing} existing aspiration{existing===1?' is':'s are'} safe, and waiting in your Atlas.</p>}
  </div>
 </section>;
}
