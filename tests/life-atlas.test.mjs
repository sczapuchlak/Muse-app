import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {load,root} from './helpers.mjs';
const S=load('lib/life-atlas/story'),O=load('lib/life-atlas/overview'),P=load('lib/intentions/periods'),I=load('lib/intentions/model'),R=load('lib/reflections/model'),E=load('lib/envision'),read=f=>readFileSync(resolve(root,f),'utf8');
let n=0;const ids=()=>`id-${n++}`;
const themed=t=>{const s=I.newSection('theme',ids()),k=Object.keys(s.content).find(k=>typeof s.content[k]==='string');return [{...s,content:{...s.content,[k]:t}}];};
const words=t=>{const m=R.newModule('writing',ids());return [{...m,content:{text:t}}];};
const page=(period,date,t)=>{const r=P.intentionRange(period,date);return {id:ids(),period,start:r.start,end:r.end,sections:themed(t)};};
const review=(period,date,t,title='')=>{const r=P.intentionRange(period,date);return {id:ids(),period,start:r.start,end:r.end,title,layout:'little-moments',status:'draft',modules:t?words(t):R.seedModules('little-moments',ids,period)};};
const asp=o=>({id:ids(),title:'Learn Spanish',status:'active',milestones:[],completedOn:null,...o});
const empty={pages:[],reviews:[],ratings:[],aspirations:[],updates:[],dreams:[]};

test('a story reads back real records, newest first, and each line opens its own record',()=>{
 const a=asp({milestones:[{id:'m1',title:'First lesson',completedOn:'2026-12-10'},{id:'m2',title:'Later',completedOn:null}]});
 const src={...empty,pages:[page('month','2026-12-01','Warmth'),page('week','2026-12-14','Rest')],reviews:[review('week','2026-12-14','A slow, good week.'),review('month','2026-12-01','')],aspirations:[a],
  dreams:[{id:'d',title:'See the northern lights',status:'completed',completedOn:'2026-12-20',completion:{story:'Green sky.',memory:'',location:'Norway'}},{id:'x',title:'Not yet',status:'dream',completedOn:null,completion:{}}]};
 const items=S.buildStory(src,P.intentionRange('month','2026-12-15'));
 assert.deepEqual(items.map(i=>i.kind).sort(),['experience','intention','intention','milestone','reflection'],'an empty reflection and unfinished things stay out');
 assert.deepEqual(items.map(i=>i.date),[...items.map(i=>i.date)].sort().reverse());
 const r=items.find(i=>i.kind==='reflection');assert.equal(r.href,E.growthHref('reflections','week','2026-12-14','open'));
 assert.equal(items.find(i=>i.kind==='milestone').href,E.aspirationHref(a.id));
 assert.deepEqual(S.buildStory(empty,P.intentionRange('year','2026-06-01')),[],'nothing is invented');
});
test('a week that crosses two months is told once',()=>{
 const src={...empty,reviews:[review('week','2026-12-28','Across the line.')]};
 const got=['2026-12-10','2027-01-10'].filter(d=>S.buildStory(src,P.intentionRange('month',d)).length);assert.equal(got.length,1);
});
test('the year in motion counts milestones and averages only what can be measured',()=>{
 const list=[asp({targetYear:2026,milestones:[{id:'1',title:'a',completedOn:'2026-02-01'},{id:'2',title:'b',completedOn:null},{id:'3',title:'c',completedOn:null}]}),asp({targetYear:2026,planningStyle:'practice'})];
 const lens=load('lib/aspirations/atlas'),mine=list.filter(a=>lens.inLens(a,{kind:'year',year:2026},[]));
 const y=O.yearInMotion(list,[],2026,a=>({available:true,percent:a.planningStyle?90:40}));
 assert.equal(y.aspirations.length,mine.length);if(mine.length===2){assert.deepEqual(y.milestones,{done:1,inProgress:1,upcoming:1});assert.equal(y.percent,40);assert.equal(y.measured,1);}
 assert.equal(O.yearInMotion([],[],2026,()=>({available:false,percent:null})).percent,null,'no goals is not zero percent');
});
test('a year’s Space is found by name, then by the year it shows; another year’s never is',()=>{
 const spaces=[{id:'a',title:'2026: The Year Ahead'},{id:'b',title:'2027 taxes'},{id:'c',title:'Moonlit plans'}];
 assert.equal(O.yearSpace(spaces,2026,[]).id,'a');assert.equal(O.yearSpace(spaces,2027,[]),undefined);assert.equal(O.yearSpace(spaces,2027,['c']).id,'c');
});
test('the nudge waits for the end of the week',()=>{assert.equal(O.weekNearlyOver('2026-12-31','2027-01-03'),false);assert.equal(O.weekNearlyOver('2027-01-01','2027-01-03'),true);assert.equal(O.weekNearlyOver('2027-01-04','2027-01-03'),false);});
test('changing an Intentions layout keeps every word',()=>{
 for(const from of I.intentionLayouts)for(const to of I.intentionLayouts){let list=I.seedIntentionLayout(from.id,ids);list=[...list,...themed('Keep me')];
  const out=I.switchIntentionLayout(list,to.id,ids),next=Array.isArray(out)?out:out.sections;assert.ok(JSON.stringify(next).includes('Keep me'),`${from.id} → ${to.id}`);}
});
test('changing a Reflections layout keeps every word',()=>{
 for(const p of ['week','month','quarter','year'])for(const to of R.layoutsFor(p)){const out=R.switchLayout([...R.seedModules(R.layoutsFor(p)[0].id,ids,p),...words('Keep me')],to.id,ids,p);assert.ok(JSON.stringify(out.modules).includes('Keep me'),`${p} → ${to.id}`);}
});
test('Overview and Your Story only read; the quarter migration only widens a check',()=>{
 for(const f of ['Overview.tsx','Story.tsx','useAtlasYear.ts'])assert.doesNotMatch(read(`components/envision/overview/${f}`),/\.(insert|update|upsert|delete|rpc)\(/,f);
 const sql=read('supabase/migrations/20270127000100_quarterly_reflections.sql').replace(/--.*$/gm,'');assert.doesNotMatch(sql,/\b(delete|update|drop table|truncate)\b/i);assert.match(sql,/'week', 'month', 'quarter', 'year'/);
});
