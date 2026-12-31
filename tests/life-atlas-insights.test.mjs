import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';
const N=load('lib/life-atlas/insights'),I=load('lib/intentions/model'),P=load('lib/intentions/periods'),R=load('lib/reflections/model');
let n=0;const id=()=>`x${++n}`;
const sec=(key,content)=>({...I.newSection(key,id()),content:{...I.newSection(key,'t').content,...content}});
const theme=word=>sec('theme',{word}),first=(...xs)=>sec('priorities',{items:xs.map(x=>typeof x==='string'?{id:id(),text:x}:{id:id(),...x})});
const page=(period,date,...sections)=>{const r=P.intentionRange(period,date);return {id:id(),period,start:r.start,end:r.end,sections};};
const guided=(prompt,...xs)=>({...R.newModule('guided',id(),{prompt}),content:{prompt,question:'',entries:xs.map(text=>({id:id(),text}))}});
const wins=(...xs)=>({...R.newModule('highlights',id()),content:{items:xs.map(text=>({id:id(),text,kind:'win'}))}});
const review=(period,date,title,...modules)=>{const r=P.intentionRange(period,date);return {id:id(),period,start:r.start,end:r.end,title,layout:'little-moments',status:'complete',modules};};
const rate=(date,o,period='week')=>Object.entries(o).map(([areaId,rating])=>({areaId,rating,note:'',period,start:P.intentionRange(period,date).start}));
const asp=(over)=>({id:id(),title:'Aspiration',status:'active',milestones:[],category:'x',progressKind:'manual',...over});
const areas=[{id:'fin',label:'Finances'},{id:'hea',label:'Health'},{id:'fun',label:'Fun'}];
const run=(src,period='year',date='2026-06-15',o={})=>N.yearInsights({pages:[],reviews:[],ratings:[],aspirations:[],updates:[],dreams:[],...src},P.intentionRange(period,date),{today:'2026-12-30',areas,aspirations:src.aspirations??[],progressOf:()=>({available:false,percent:null}),...o});

test('nothing saved: every part is empty and Muse says nothing',()=>{
 const r=run({});assert.deepEqual([r.lines,r.repeats,r.focus,r.learned,r.carried,r.done,r.areas,r.toward,r.ratings],[[],[],[],[],[],[],[],[],[]]);
});
test('only weekly intentions: they fill months, quarters and the year, and each opens its own page',()=>{
 const pages=[page('week','2026-01-05',theme('Rest')),page('week','2026-01-12',theme('rest!')),page('week','2026-04-06',theme('Rest ✨'))],y=run({pages});
 assert.equal(y.repeats.length,1);assert.deepEqual([y.repeats[0].times,y.repeats[0].months],[3,[1,4]]);assert.match(y.lines[0].text,/came up in 3 of your 3 intentions/);
 assert.deepEqual(y.focus.map(f=>[f.label,f.own,f.weeks.length]),[['January',null,2],['April',null,1]]);
 assert.equal(y.repeats[0].sources[0].href,'/envision?view=intentions&period=week&date=2026-04-06&entry=open','newest first');
 assert.equal(run({pages},'quarter','2026-02-01').repeats[0].times,2);assert.equal(run({pages},'month','2026-04-10').repeats.length,0,'once is not a pattern');
});
test('a week inside a month that says the same is one focus, not two; a different month is another',()=>{
 const wk=page('week','2026-03-09',theme('Slow mornings')),mo=page('month','2026-03-01',theme('Slow mornings'));
 assert.equal(run({pages:[wk,mo]}).repeats.length,0);
 const r=run({pages:[wk,mo,page('month','2026-05-01',theme('slow mornings'))]}).repeats[0];
 assert.deepEqual([r.times,r.months,r.sources.length],[2,[3,5],3]);assert.equal(N.repeatWhere(r),'1 weekly and 2 monthly intentions');
});
test('a linked aspiration and a priority with its exact name are one focus; similar words are not matched',()=>{
 const ref={kind:'aspiration',id:'a1',label:'Learn Spanish'};
 const r=run({pages:[page('month','2026-01-01',sec('aspirations',{items:[{id:id(),ref,note:''}]})),page('month','2026-02-01',first('learn spanish')),page('month','2026-03-01',first('Practice my Spanish'))]});
 assert.equal(r.repeats.length,1);assert.deepEqual([r.repeats[0].key,r.repeats[0].times,r.repeats[0].kind],['aspiration:a1',2,'aspiration']);
});
test('hidden sections are left out',()=>{assert.equal(run({pages:[page('week','2026-01-05',{...theme('Rest'),hidden:true},theme('A')),page('week','2026-01-12',theme('Rest'))]}).repeats.length,0);});
test('a low area is described from its ratings, never as a failed goal, and too few ratings say nothing',()=>{
 const ratings=[...rate('2026-01-05',{fin:2,hea:5}),...rate('2026-02-09',{fin:2,hea:6}),...rate('2026-03-09',{fin:2,hea:8})],r=run({ratings});
 assert.equal(r.patterns[0].text,'Finances has stayed at 2 out of 10 across 3 months.');assert.equal(r.patterns[1].text,'Health rose from 5 to 8.');
 assert.deepEqual(r.areas.map(a=>a.id),['fin','hea'],'an unrated area is absent, not zero');assert.equal(r.areas[0].months[3],null);
 assert.deepEqual(run({ratings:ratings.slice(0,4)}).patterns,[]);assert.equal(r.ratings.length,3);
 assert.deepEqual(N.unratedMonths(r.ratings,P.intentionRange('year','2026-01-01'),'2026-05-02'),['Apr','May']);
 assert.deepEqual(run({ratings},'quarter','2026-05-01').areas,[],'another quarter has none');
});
test('only finished things count, on the day they were finished, in the right period and year',()=>{
 const aspirations=[asp({title:'Marathon',status:'completed',completedOn:'2026-03-31'}),asp({title:'Book',milestones:[{id:'m1',title:'Draft',completedOn:'2026-04-01'},{id:'m2',title:'Edit'}]}),asp({title:'Old',status:'completed',completedOn:'2025-12-31'}),asp({title:'Paused',status:'paused'})];
 const dreams=[{id:'d1',title:'See the aurora',status:'completed',completedOn:'2026-12-31',completion:{}},{id:'d2',title:'Someday',status:'dreaming',completion:{}}];
 const y=run({aspirations,dreams});assert.deepEqual(y.doneCounts,{milestones:1,aspirations:1,experiences:1});assert.equal(y.lines.find(l=>l.id==='done').text,'You achieved 1 aspiration, reached 1 milestone and lived 1 Bucket List experience.');
 assert.deepEqual(run({aspirations,dreams},'quarter','2026-01-10').doneCounts,{milestones:0,aspirations:1,experiences:0});assert.deepEqual(run({aspirations,dreams},'quarter','2026-04-10').doneCounts,{milestones:1,aspirations:0,experiences:0});
 assert.deepEqual(run({aspirations,dreams},'year','2025-01-01').doneCounts,{milestones:0,aspirations:1,experiences:0});
 assert.deepEqual(y.toward.map(t=>[t.aspiration.title,t.next,t.left]),[['Book','Edit',1]]);assert.ok(!run({aspirations},'year','2025-06-01').lines.some(l=>l.id==='toward'),'a finished year is not still under way');
});
test('weeks across New Year belong to the year that holds most of them',()=>{
 const pages=[page('week','2025-12-29',theme('Begin'))];assert.equal(run({pages}).intentions.length,1);assert.equal(run({pages},'year','2025-06-01').intentions.length,0);
});
test('what you learned and carried forward stay your words, linked to the intention that followed',()=>{
 const reviews=[review('week','2026-06-01','',guided('lessons','Ask for help sooner'),guided('intentions','Protect mornings','Call Mum'),wins('Finished the deck')),review('month','2026-06-01','June',guided('lessons','Ask for help sooner.'))];
 const r=run({reviews,pages:[page('week','2026-06-08',first('Protect mornings')),page('week','2026-07-20',first('Call Mum'))]});
 assert.deepEqual(r.learned.map(q=>q.text),['Ask for help sooner.'],'the same line is quoted once');assert.deepEqual(r.wins.map(q=>q.text),['Finished the deck']);
 assert.deepEqual(r.carried.map(c=>[c.text,c.next?.start,c.kept]),[['Protect mornings','2026-06-08',true],['Call Mum','2026-06-08',false]]);
 assert.equal(r.learned[0].from.href,'/envision?view=reflections&period=month&date=2026-06-01&entry=open');
});
test('no reflections: intentions still read on their own',()=>{const r=run({pages:[page('month','2026-06-01',theme('Bloom'))]});assert.deepEqual([r.learned,r.wins,r.reflections],[[],[],[]]);assert.match(r.lines[0].text,/You set 1 intention. It was “Bloom”/);});
test('a year still being lived is in motion; a finished one is in review',()=>{assert.equal(N.yearTitle(2026,'2026-12-30'),'Your Year in Motion');assert.equal(N.yearTitle(2025,'2026-12-30'),'Your Year in Review');});
