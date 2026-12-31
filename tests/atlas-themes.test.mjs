import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from './helpers.mjs';
const T=load('lib/life-atlas/themes'),I=load('lib/intentions/model'),P=load('lib/intentions/periods'),R=load('lib/reflections/model');
let n=0;const id=()=>`x${++n}`;
const sec=(key,content)=>({...I.newSection(key,id()),content:{...I.newSection(key,'t').content,...content}});
const page=(period,date,...sections)=>{const r=P.intentionRange(period,date);return {id:id(),period,start:r.start,end:r.end,sections,revision:1};};
const writing=(text,o={})=>({...R.newModule('writing',id()),content:{text},...o});
const review=(period,date,title,...modules)=>{const r=P.intentionRange(period,date);return {id:id(),period,start:r.start,end:r.end,title,layout:'little-moments',status:'complete',modules,revision:1};};
const year=P.intentionRange('year','2026-06-01');
const src=()=>({pages:[page('week','2026-02-02',sec('theme',{word:'Rest',text:'slow evenings'})),page('month','2026-03-01',sec('priorities',{items:[{id:'p',text:'Protect my evenings'}]}))],
 reviews:[review('week','2026-02-02','A quiet one',writing('Went to bed early.')),review('month','2026-03-01','',writing('Kept two evenings free.'))]});

test('what is sent: the words of both kinds, oldest first, and nothing hidden, rated or photographed',()=>{
 const s=src();s.reviews[0].modules.push(writing('SECRET',{hidden:true}),R.newModule('level10',id()),{...R.newModule('photos',id()),content:{variant:'single',items:[{id:'a',caption:'By the lake',photo:{id:'i',path:'user/PATH.jpg',thumbnailPath:'t',alt:'ALT',width:1,height:1}}]}});
 const e=T.themeEntries(s,year),{text,ids}=T.themeInput(e);
 assert.equal(e.length,4);assert.equal(ids.size,4);assert.match(text,/^\[E1\] Intention, /);assert.match(text,/Rest; slow evenings/);assert.match(text,/Protect my evenings/);assert.match(text,/Went to bed early/);assert.match(text,/By the lake/);
 assert.doesNotMatch(text,/SECRET|PATH|ALT|undefined|\[object/);
});
test('an entry left out, or from another year, is never sent',()=>{
 const s=src(),out=`r:${s.reviews[1].id}`;s.pages.push(page('month','2025-05-01',sec('theme',{word:'Elsewhere'})));
 const {text}=T.themeInput(T.themeEntries(s,year,[out]));assert.doesNotMatch(text,/two evenings free|Elsewhere/);assert.match(text,/Went to bed early/);
});
test('the mark is the same until the words or the choice of entries change',()=>{
 const s=src(),mark=(l=[])=>T.fingerprint(T.themeEntries(s,year,l)),a=mark();assert.equal(mark(),a);assert.ok(a.length<=80);
 s.pages[0].revision=9;assert.equal(mark(),a,'a save that changes no words costs nothing');assert.notEqual(mark([`i:${s.pages[0].id}`]),a);
 s.pages[0].sections[0].content.word='Rest more';assert.notEqual(mark(),a);
});
test('a theme or an echo without real sources is dropped, and invented names are removed',()=>{
 const ids=new Map([['E1','i:a'],['E2','r:b'],['E3','i:c']]),r=T.readThemes({themes:[{title:'Rest',note:'n',entries:['E1','[E2]','E9','E1']},{title:'Alone',note:'n',entries:['E1','E9']},{title:'',note:'n',entries:['E1','E2']}],echoes:[{text:'ok',entries:['E1','E2']},{text:'only intentions',entries:['E1','E3']}]},ids);
 assert.deepEqual(r,{themes:[{title:'Rest',note:'n',entries:['i:a','r:b']}],echoes:[{text:'ok',entries:['i:a','r:b']}]});
 for(const bad of [null,'x',[],{themes:'x',echoes:[null,3]}])assert.deepEqual(T.readThemes(bad,ids),{themes:[],echoes:[]});
});
test('a saved theme goes when its entries do, and every one that stays opens its entries',()=>{
 const s=src(),e=T.themeEntries(s,year),data={themes:[{title:'Rest',note:'n',entries:[e[0].id,e[1].id]}],echoes:[]};
 const live=T.liveThemes(data,e).themes[0];assert.equal(live.sources.length,2);assert.ok(live.sources.every(x=>/^\/envision\?view=/.test(x.href)));
 assert.equal(T.liveThemes(data,e.slice(1)).themes.length,0);
});
test('a very long period keeps the newest entries and says how many were left',()=>{
 const e=T.themeEntries(src(),year),r=T.themeInput(e,160);assert.ok(r.dropped>0);assert.ok(r.ids.has(`E${e.length}`));assert.equal(r.ids.size+r.dropped,e.length);
});
test('AI runs only on request: agreement, the shared budget and an unchanged period are checked before the provider is called',()=>{
 const t=readFileSync('app/api/life-atlas/themes/route.ts','utf8'),at=s=>{const i=t.indexOf(s);assert.ok(i>0,s);return i;},call=at('await generate(');
 for(const s of ['trustedOrigin(request)','agreed_at) return','MIN_ENTRIES) return','fingerprint === mark','await begin('])assert.ok(at(s)<call,s);
 assert.doesNotMatch(t,/console\./);
 const ui=readFileSync('components/envision/overview/Themes.tsx','utf8');assert.equal(ui.match(/findThemes\(/g).length,1);assert.doesNotMatch(ui.match(/useEffect\([\s\S]*?\}, \[client, period, start\]\);/)[0],/findThemes/);
});
