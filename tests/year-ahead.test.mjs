import test from 'node:test';import assert from 'node:assert/strict';import {load} from './helpers.mjs';
const B=load('lib/lists/blocks'),M=load('lib/lists/model'),S=load('lib/lists/starterBuild'),C=load('lib/lists/collections'),T=load('lib/lists/templates'),W=load('lib/reflections/weekly-notes'),R=load('lib/reflections/model'),Sh=load('lib/lists/share');
const uuids=()=>{let n=0;return()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;};
const make=(o={})=>S.buildStarter({starterId:'year-ahead',today:'2026-12-30',position:0,blocks:true,pages:true,year:2027,id:uuids(),...o});
const widgets=(b,type)=>b.blocks.filter(x=>x.kind==='widget'&&x.data.type===type);

test('The Year Ahead is written for the year chosen, never a fixed one',()=>{
 const b=make({year:2031}),text=JSON.stringify(b);
 assert.equal(b.list.title,'2031: The Year Ahead');assert.ok(!/2027|2026(?!-)/.test(text.replace(/"(createdAt|updatedAt)":"[^"]*"/g,'')),'no other year anywhere');
 assert.deepEqual(b.sections.map(s=>s.opensMonth),Array.from({length:12},(_,i)=>`2031-${String(i+1).padStart(2,'0')}`));
 assert.deepEqual(widgets(b,'connect').map(x=>x.data.ref),[{kind:'vision-board',year:2031},{kind:'life-atlas',year:2031}]);
 assert.equal(S.suggestedYear('2026-12-30'),2027);assert.equal(S.suggestedYear('2027-03-01'),2027);
});
test('The Year Ahead: a full overview and only four other pages; every stored block reads back whole',()=>{
 const b=make({board:{id:'board-1',name:'My 2027'}});
 assert.deepEqual(b.pages.map(p=>p.title),['The Travel Edit','The Big List','Month by Month','The Highlights']);
 for(const x of b.blocks)assert.deepEqual(JSON.parse(JSON.stringify(B.normalizeData(x.kind,x.data))),JSON.parse(JSON.stringify(x.data)),`${x.kind} survives saving`);
 assert.equal(widgets(b,'connect')[0].data.ref.id,'board-1');
 const [travel]=widgets(b,'collection').filter(x=>x.data.title==='The Travel Edit');assert.equal(travel.data.page,b.pages[0].id);
 const onPage=b.blocks.filter(x=>x.pageId===null&&!x.sectionId),shown=C.onlyPlaced(onPage,b.blocks);
 assert.equal(onPage.length-shown.length,13+3,'rows are held by their widgets, not loose on the page');
});
test('13 Wishes hold no tasks: no status, date, checkbox or checklist anywhere on them',()=>{
 const b=make(),w=widgets(b,'collection').find(x=>x.data.numbered),rows=C.rowsOf(b.blocks,b.list.id,w.data.collection);
 assert.equal(rows.length,13);for(const r of rows){assert.ok(r.data.fields.every(f=>f.type==='longtext'&&!f.role));assert.ok(!r.data.parts);assert.ok(r.data.look.border);}
 assert.equal(new Set(rows.map(r=>r.data.look.border.color)).size,13);
});
test('Travel: the overview, the page and the details are the same rows',()=>{
 const b=make(),views=widgets(b,'collection').filter(x=>x.data.noun==='trip');assert.equal(views.length,2);assert.equal(views[0].data.collection,views[1].data.collection);assert.equal(views[1].data.view,'detail');
 const rows=C.rowsOf(b.blocks,b.list.id,views[0].data.collection);assert.equal(rows.length,3);
 // Trips live on the overview, so deleting the optional Travel page never deletes a trip.
 assert.ok(rows.every(r=>r.pageId===null));
 assert.deepEqual(C.columnsOf(rows,views[0].data).map(c=>c.label),['Destination','Dates','Duration','Planning status','Inspiration']);
 let t=C.withDates(rows[0].data,'2027-03-28','2027-04-04');assert.equal(C.datesLabel(t),'Mar 28 – Apr 4');assert.equal(C.durationLabel(t),'7 nights');
 t=C.withDates(t,'','');assert.equal(C.durationLabel(C.withCell(t,{key:C.DURATION,type:'duration',label:'Duration'},'About a week')),'About a week');
 const next=C.newRow(rows,views[0].data);assert.equal(next.title,'');assert.ok(next.fields.every(f=>!f.value));assert.equal(next.parts.length,rows[0].data.parts.length);
});
test('Removing the last widget of a collection brings its rows back to the page',()=>{
 const b=make(),w=widgets(b,'collection').find(x=>x.data.numbered),left=b.blocks.filter(x=>x!==w);
 assert.equal(C.onlyPlaced(left).length-C.onlyPlaced(b.blocks).length,13-1);
});
test('Reordering rows trades their own places only; status choices rename everywhere',()=>{
 const row=(id,position,v='')=>({id,listId:'L',sectionId:null,kind:'card',position,width:'half',createdAt:id,data:{preset:'info',title:id,collection:'c',fields:[{id:'s',label:'Status',type:'choice',value:v,options:['Idea','Done']}]}});
 const rows=[row('a',4),row('b',5),row('c',9)];
 assert.deepEqual(C.movedRows(rows,'c',0),[{id:'c',position:4},{id:'a',position:5},{id:'b',position:9}]);assert.deepEqual(C.movedRows(rows,'a',0),[]);
 assert.deepEqual(C.movedRows([row('a',1),row('b',1)],'b',0).map(p=>[p.id,p.position]),[['a',2]]);
 const o=C.withOptions(row('a',0,'Done').data,'status',['Idea','Finished'],{from:'Done',to:'Finished'});assert.equal(o.fields[0].value,'Finished');
 const col={key:'Status',label:'Status',type:'choice',options:['Idea','Done']};assert.deepEqual(C.sortRows([row('x',0,''),row('y',1,'Done'),row('z',2,'Idea')],col,1).map(r=>r.id),['z','y','x']);
});
test('A copied space has its own rows and pages, and forgets the original board',()=>{
 const b=make({board:{id:'board-1',name:'B'}}),copy=M.copyBundle(b,{title:'2028',isTemplate:false,today:'2027-12-01',id:(()=>{let n=0;return()=>`copy-${++n}`;})()});
 const ids=x=>new Set(widgets(x,'collection').map(w=>w.data.collection));for(const c of ids(copy))assert.ok(!ids(b).has(c));
 const travel=widgets(copy,'collection').find(w=>w.data.page);assert.ok(copy.pages.some(p=>p.id===travel.data.page));
 assert.equal(C.rowsOf(copy.blocks,copy.list.id,travel.data.collection).length,3);assert.equal(widgets(copy,'connect')[0].data.ref.id,undefined);
 // A view copied on its own keeps showing the same rows in its space, and starts empty elsewhere.
 const alone=C.rekey([travel],{pages:new Map(),sameSpace:true,keepLinks:true});assert.equal(alone[0].data.collection,travel.data.collection);
 const away=C.rekey([travel],{pages:new Map(),sameSpace:false,keepLinks:false});assert.notEqual(away[0].data.collection,travel.data.collection);assert.equal(away[0].data.page,undefined);
});
test('A layout-only page template keeps the columns and no rows',()=>{
 const b=make(),big=b.pages[1],p=T.capture(b,'page',big.id,false);assert.equal(p.blocks.length,1);assert.ok(p.blocks[0].data.row.fields.length>=4);assert.ok(!JSON.stringify(p.blocks).includes('Learn Spanish'));
});
test('Months open by the calendar: this month in its year, January ahead of time, nothing afterwards',()=>{
 const b=make(),open=today=>b.sections.filter(s=>S.sectionOpen(s,today)).map(s=>s.title);
 assert.deepEqual(open('2027-05-09'),['May']);assert.deepEqual(open('2026-12-30'),['January']);assert.deepEqual(open('2028-05-01'),[]);
 assert.ok(S.sectionOpen({collapsed:false},'2027-05-09'));assert.ok(!S.sectionOpen({collapsed:true},'2027-05-09'));
});
test('Weekly notes read and write the one weekly Reflection, touching nothing else',()=>{
 const id=uuids(),fresh=W.reviewWithNote(null,'2027-01-04',{win:'Ran 5k',memory:'Snow',gratitude:'Mum'},id);
 assert.equal(fresh.end,'2027-01-10');assert.equal(fresh.layout,'little-moments');assert.deepEqual(W.weeklyNote(R.parseModules(JSON.parse(JSON.stringify(fresh.modules)))),{win:'Ran 5k',memory:'Snow',gratitude:'Mum'});
 const own=R.seedModules('little-moments',id);own[0].content.items=[{id:'m1',title:'Beach',text:'',caption:'c',photos:[{id:'p',path:'x',thumbnailPath:'y',alt:'',width:1,height:1}]}];own[1].content.items=[{id:'h1',text:'First',kind:'milestone'},{id:'h2',text:'Second',kind:'win'}];
 assert.deepEqual(W.weeklyNote(own),{win:'First',memory:'Beach',gratitude:''});assert.equal(W.moreInReview(own),1);
 const next=W.withWeeklyNote(own,{win:'Better',memory:'Beach day',gratitude:'Sun'},id);
 assert.deepEqual(next[1].content.items,[{id:'h1',text:'Better',kind:'milestone'},{id:'h2',text:'Second',kind:'win'}]);assert.equal(next[0].content.items[0].title,'Beach day');assert.equal(next[0].content.items[0].photos.length,1);assert.equal(next.length,own.length);
 assert.equal(own[1].content.items[0].text,'First','the original is untouched');
 assert.deepEqual(W.withWeeklyNote(own,{},id),own);assert.equal(W.weeklyNote(W.withWeeklyNote(next,{win:''},id)).win,'Second','clearing the first shows the next');
 // A page without those sections gains only the one that's needed.
 const photos=R.seedModules('weekly-favorites',id),plus=W.withWeeklyNote(photos,{memory:'Hi'},id);assert.equal(plus.length,photos.length+1);
});
test('Weeks: every Monday of the year once, starting this week, or the first or last week from outside it',()=>{
 for(const y of [2026,2027,2028]){const w=W.weeksOf(y);assert.ok(w.length===52||w.length===53);assert.equal(new Set(w).size,w.length);}
 assert.equal(W.weeksOf(2027)[0],'2027-01-04');assert.equal(W.openingWeek(2027,'2027-06-16'),'2027-06-14');assert.equal(W.openingWeek(2027,'2026-12-30'),'2027-01-04');assert.equal(W.openingWeek(2025,'2027-01-01'),W.weeksOf(2025).at(-1));
});
test('Sharing: rows go where their widget is open; Reflections, boards and aspirations never go',()=>{
 const b=make({board:{id:'board-secret',name:'Secret board'}}),big=b.blocks.find(x=>x.data?.title==='Learn Spanish');big.data.fields.find(f=>f.type==='aspiration').value='Secret aspiration';big.data.fields.find(f=>f.type==='aspiration').ref='asp-secret';
 b.blocks.find(x=>x.data?.parts?.[0]?.kind==='compare').data.parts[0].columns[0].items=[{id:'i',text:'Slow mornings'}];b.blocks.find(x=>x.data?.title==='Trip 1').data.fields.find(f=>f.id==='budget').value='4200';
 const go=(pageId,sub)=>Sh.shareSnapshot({...b,done:()=>false},{pageId,includeSubpages:sub,showCosts:false},{photo:p=>p}).shared;
 const all=go(null,true),text=JSON.stringify(all);for(const s of ['Secret','secret','4200','weekly','connect',b.list.id])assert.ok(!text.includes(s),s);assert.ok(text.includes('Slow mornings'));
 const travel=go(b.pages[0].id,false);assert.deepEqual(travel.blocks.filter(x=>x.kind==='card').map(x=>x.data.title),['Trip 1','Trip 2','Trip 3']);assert.ok(!JSON.stringify(travel).includes('Wish'));
 assert.equal(C.rowsOf(travel.blocks,'space',travel.blocks.find(x=>x.kind==='widget').data.collection).length,3);
 const months=go(b.pages[2].id,false);assert.ok(!JSON.stringify(months).includes('Trip 1'));assert.equal(months.sections[0].opensMonth,'2027-01');
});
test('A widget from a newer Muse is kept whole by this one',()=>{const w={type:'orbit',title:'X',spin:3};assert.deepEqual(B.normalizeData('widget',w),{spin:3,type:'orbit',title:'X'});});
test('A photo in a card gallery counts as in use',()=>{const im={id:'1',path:'a',thumbnailPath:'b'};assert.equal(B.imagesOfBlock({kind:'card',data:{fields:[],parts:[{id:'g',kind:'gallery',images:[im]}]}}).length,1);});
