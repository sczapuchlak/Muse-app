// The phone app can be older than the website. Whatever Spaces 2.0 wrote, reading it here and saving it back must not lose it.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {load,root} from './helpers.mjs';
const B=load('lib/lists/blocks'),clean=v=>JSON.parse(JSON.stringify(v));
const image={id:'i',path:'o/b/1.webp',thumbnailPath:'o/b/1t.webp',width:10,height:10,mime:'image/webp'};
const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'hello'}]}]};
const saved=(kind,data)=>clean(B.blockFromRow({id:'x',list_id:'l',section_id:null,kind,position:0,width:'full',data}).data);

test('notes, checklists and photos keep the icon and header style chosen on the website',()=>{
 for(const [kind,data] of [['checklist',{title:'Pack',icon:'art:rose-quartz:',head:'large'}],['note',{title:'Plan',icon:'🌙',head:'plain',doc,text:''}],['images',{title:'Trip',icon:'camera',head:'none',images:[image]}]])
  assert.deepEqual(saved(kind,data),data,kind);
 assert.deepEqual(saved('note',{title:'Plan',text:'a'}),{title:'Plan',text:'a'},'nothing is added when nothing was chosen');
});
test('a Spaces 2.0 card keeps its illustration, header, roles, privacy, colours and body',()=>{
 const card={preset:'info',title:'Amethyst',icon:'art:amethyst:crystal',head:'large',fields:[{id:'a',label:'Cost',type:'money',value:'12',role:'cost',sensitive:true},{id:'b',label:'Stars',type:'rating',value:'4'},{id:'c',label:'Status',type:'choice',value:'Done',options:['Done'],colors:{Done:{kind:'solid',color:'#aabbcc'}}}],parts:[{id:'p',kind:'table',columns:[{id:'c',label:'A'}],rows:[{id:'r',cells:{c:'1'}}]},{id:'t',kind:'text',doc}]};
 const out=saved('card',card);for(const k of Object.keys(card))assert.deepEqual(out[k],card[k],k);
});
test('renaming or reordering a card template keeps what this version cannot show',()=>{
 const row={id:'t',name:'Crystal',preset:'info',icon:'art:amethyst:',fields:[{id:'a',label:'Cost',type:'money',role:'cost',sensitive:true}],display:{mode:'row',preview:['a'],parts:[{id:'p',kind:'text'}]},position:0};
 const t=clean(B.templateFromRow(row));assert.equal(t.icon,row.icon);assert.deepEqual(t.fields,row.fields);assert.deepEqual(t.parts,row.display.parts);assert.equal(t.display,'row');
 const store=readFileSync(resolve(root,'native/src/features/mindspace/spacesStore.ts'),'utf8');assert.match(store,/parts:t\.parts/);
});
test('kinds newer than this app never load as notes, and pages and mirrors are written back whole',()=>{
 const store=readFileSync(resolve(root,'native/src/features/mindspace/spacesStore.ts'),'utf8');
 assert.match(store,/\.filter\(knownKind\)|knownKind\(/);
 for(const column of ['page_id','source_block_id','folder_id','home_title','scene'])assert.ok(store.includes(`${column}:`),column);
});
test('the space page reads one page at a time, so subpage content never mixes into the main page',()=>{
 const page=readFileSync(resolve(root,'native/src/features/mindspace/SpaceDetail.tsx'),'utf8');
 assert.match(page,/s\.items\.filter\(here\)/);assert.match(page,/s\.blocks\.filter\(here\)/);assert.match(page,/\(sec\.pageId\?\?null\)===pageId/);
 assert.match(page,/addItem\(list\.id,sectionId,text,blockId,pageId\)/);assert.equal((page.match(/\.\.\.onThisPage/g)??[]).length>=2,true);
});
