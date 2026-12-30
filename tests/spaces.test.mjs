import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {load,root} from './helpers.mjs';
const read=p=>readFileSync(resolve(root,p),'utf8');
const B=load('lib/lists/blocks'),A=load('lib/lists/areas'),M=load('lib/lists/model');
const block=(id,extra={})=>({id,listId:'L',sectionId:'S',kind:'note',position:0,width:'full',data:{},createdAt:'2026-11-01',updatedAt:'',...extra});
const item=(id,extra={})=>({id,listId:'L',sectionId:'S',title:id,position:0,createdAt:'2026-11-01',completedAt:null,schedule:null,...extra});

test('Spaces layout: half blocks pair up and a lone half block fills its row (no holes)',()=>{
 const spans=B.placeBlocks([{width:'half'},{width:'half'},{width:'half'},{width:'full'},{width:'half'}]).map(b=>b.span);
 assert.deepEqual(spans,[1,1,2,2,2]);
 assert.deepEqual(B.placeBlocks([{width:'half'},{width:'half'}]).map(b=>b.span),[1,1]);
});
test('Spaces links: only http(s) ever becomes clickable; bare addresses become https',()=>{
 assert.equal(B.safeHref('javascript:alert(1)'),null);
 assert.equal(B.safeHref('data:text/html,hi'),null);
 assert.equal(B.safeHref('mailto:a@b.c'),null);
 assert.equal(B.safeHref('instagram.com/p/x'),'https://instagram.com/p/x');
 assert.equal(B.safeHref('http://example.com'),'http://example.com/');
 assert.equal(B.siteName('https://www.pinterest.com/pin/1'),'Pinterest');
 assert.equal(B.normalizeData('link',{url:'javascript:alert(1)'}).url,'');
});
test('Spaces cards: presets only choose starting fields; any stored shape reads safely',()=>{
 const c=B.newCard('flight');assert.ok(c.fields.some(f=>f.id==='from')&&c.fields.every(f=>f.value===''));assert.ok(B.cardIsEmpty(c));
 const odd=B.normalizeData('card',{preset:'nope',fields:[{id:'x',label:'',type:'weird',value:7},{nolabel:true}]});
 assert.equal(odd.preset,'info');assert.equal(odd.fields.length,1);assert.equal(odd.fields[0].label,'Detail');
 // A field type from a newer Muse is kept (so re-saving here doesn't erase it); anything malformed still reads as text.
 assert.equal(odd.fields[0].type,'weird');assert.equal(B.normalizeData('card',{fields:[{id:'y',label:'Y',type:'<b>'}]}).fields[0].type,'text');
 const rich=B.normalizeData('card',{title:'T',fields:[],future:1,parts:[{id:'t',kind:'table',columns:[{id:'a',label:'A'}],rows:[{id:'r',cells:{a:'1',zz:'gone'}}]},{id:'c',kind:'checklist',items:[{id:'i',text:'x',done:true}]},{id:'n',kind:'sticker',x:1},{kind:'table'}]});
 assert.equal(rich.future,1);assert.deepEqual(rich.parts.map(p=>p.kind),['table','checklist','sticker']);assert.deepEqual(rich.parts[0].rows[0].cells,{a:'1'});assert.ok(!B.cardIsEmpty({...rich,title:''}));
 assert.equal(B.clock('15:15'),'3:15 PM');assert.ok(B.nextDay('15:15','11:10'));assert.equal(B.nightsBetween('2027-10-11','2027-10-13'),2);
 const costs=B.cardCosts([block('a',{kind:'card',data:{preset:'flight',title:'',fields:[{id:'cost',type:'money',value:'612.40'}]}}),block('b',{kind:'card',data:{preset:'stay',title:'',fields:[{id:'cost',type:'money',value:'$88.50'}]}})]);
 assert.equal(Math.round(costs.total*100),70090);assert.equal(costs.count,2);
});
test('Spaces areas: older items without a checklist show in a virtual one, and join the first real checklist once it exists',()=>{
 let v=A.areaView('L','S',[],[item('a'),item('b',{position:1})]);
 assert.equal(v.blocks.length,1);assert.ok(v.blocks[0].virtual);assert.deepEqual(v.itemsOf.get(v.blocks[0].id).map(i=>i.id),['a','b']);
 v=A.areaView('L','S',[block('n',{position:0}),block('c1',{kind:'checklist',position:1}),block('c2',{kind:'checklist',position:2})],[item('a'),item('b',{blockId:'c2'})]);
 assert.deepEqual(v.blocks.map(b=>b.id),['n','c1','c2'],'no virtual checklist once a real one can hold the items');
 assert.deepEqual(v.itemsOf.get('c1').map(i=>i.id),['a']);assert.deepEqual(v.itemsOf.get('c2').map(i=>i.id),['b']);
 assert.equal(A.areaView('L',null,[],[],false).blocks.length,0,'an empty top area stays hidden when sections exist');
 assert.equal(A.blockOfItem(item('z',{blockId:'gone'}),[block('c1',{kind:'checklist'})]),'c1','an item pointing at a deleted checklist falls back to the first one');
});
test('Spaces copies carry blocks with new ids, remapped sections and checklists, and no ticks',()=>{
 const b={list:{id:'L',title:'Trip',isTemplate:false,fields:[]},sections:[{id:'S',listId:'L',title:'Flights',position:0}],
  blocks:[block('C',{kind:'checklist'}),block('F',{kind:'card',data:{preset:'flight',title:'Mine',fields:[{id:'from',label:'From',type:'text',value:'LAX'}]}}),block('V',{kind:'checklist',virtual:true})],
  items:[item('I',{blockId:'C',completedAt:'x',completedOn:'2026-11-01'})]};
 let n=0;const c=M.copyBundle(b,{title:'Trip template',isTemplate:true,today:'2026-11-25',id:()=>'n'+(++n)});
 assert.equal(c.blocks.length,2,'virtual checklists are never copied as records');
 assert.ok(c.blocks.every(x=>x.listId===c.list.id&&x.sectionId===c.sections[0].id&&!['C','F'].includes(x.id)));
 assert.equal(c.items[0].blockId,c.blocks.find(x=>x.kind==='checklist').id);assert.equal(c.items[0].completedAt,null);
 c.blocks[1].data.fields[0].value='CDG';assert.equal(b.blocks[1].data.fields[0].value,'LAX','the source card is untouched');
});
test('Spaces templates: the trip opens with useful sections and empty cards, not placeholder content',()=>{
 const trip=M.starters.find(s=>s.id==='trip');
 assert.deepEqual(trip.sections.map(s=>s.title),['Trip details','Flights','Stays','Getting around','Itinerary','Places & ideas','Packing','Inspiration']);
 const card=M.starterCard({kind:'card',preset:'info',title:'Good to know',labels:['Currency']});assert.equal(card.fields[0].label,'Currency');assert.equal(card.fields[0].value,'');
 assert.equal(M.starters.find(s=>s.id==='checklist').sections.length,0);assert.ok(M.starters.find(s=>s.id==='home').sections.every(s=>s.items.every(i=>typeof i!=='string'&&i.repeat)),'the cleaning routine keeps a schedule on every task');
});
test('Spaces migration is additive: new table with owner RLS, nullable item link, cover column; nothing dropped or renamed',()=>{
 const sql=read('supabase/migrations/20270115000100_spaces_blocks.sql');
 assert.doesNotMatch(sql,/\bdrop\b|\brename\b|\bdelete from\b|\bupdate public\./i);
 assert.match(sql,/create table public\.list_blocks/);assert.match(sql,/enable row level security/);assert.match(sql,/revoke all on public\.list_blocks from public, anon/);
 assert.match(sql,/grant execute on function muse_private\.valid_list_block\(text, jsonb\) to authenticated/);
 assert.match(sql,/add column block_id uuid;/);assert.match(sql,/on delete set null \(block_id\)/);assert.match(sql,/add column cover jsonb/);
});
test('Spaces notes store theme tones, never raw colours, and export includes blocks',()=>{
 const marks=read('components/lists/richMarks.ts');assert.match(marks,/tones = \["1", "2", "3", "4", "5", "6"\]/);assert.doesNotMatch(marks,/style=/);
 assert.match(read('app/api/account/export/route.ts'),/blocks:listBlocks\.data\?\?\[\]/);
 const css=read('components/lists/Spaces.css');for(const m of css.matchAll(/(-webkit-)?backdrop-filter:[^;}]+[;}]\s*(-webkit-)?backdrop-filter/g))assert.ok(m[0].startsWith('-webkit-'),'-webkit- blur comes first');
});
test('Spaces card templates: structure only; cards snapshot their fields; preview follows the chosen order',()=>{
 const card={preset:'info',title:'Linen headboard',icon:'home',display:'collapsible',preview:['price','room'],fields:[{id:'room',label:'Room',type:'text',value:'Bedroom'},{id:'price',label:'Price',type:'money',value:'489'},{id:'ok',label:'Ordered',type:'checkbox',value:'true'}]};
 const t=B.templateFields(card);assert.ok(t.fields.every(f=>!('value' in f)));assert.deepEqual(t.preview,['price','room']);assert.equal(t.display,'collapsible');
 const made=B.cardFromTemplate({id:'T',name:'Furniture',...t,position:0,createdAt:'',updatedAt:''});
 assert.equal(made.title,'');assert.ok(made.fields.every(f=>f.value===''));assert.deepEqual(made.template,{id:'T',name:'Furniture'});
 made.fields[0].label='Changed';assert.equal(t.fields[0].label,'Room','a card never shares field objects with its template');
 assert.deepEqual(B.previewFields(card).map(p=>p.id),['price','room']);
 const n=B.normalizeData('card',{preset:'info',title:'',fields:card.fields,display:'row',preview:['room','gone','room'],icon:'not-an-icon'});
 assert.deepEqual(n.preview,['room'],'unknown and repeated preview fields are dropped');assert.equal(n.icon,undefined);assert.equal(n.fields[2].type,'checkbox');
});
test('Spaces content migrations are additive (section tiles, card templates)',()=>{
 for(const f of ['20270116000100_space_section_tiles.sql','20270117000100_space_card_templates.sql','20270118000100_space_paint.sql']){const sql=read('supabase/migrations/'+f);assert.doesNotMatch(sql,/\bdrop\b|\brename\b|\bdelete from\b|\bupdate public\./i,f);}
 const t=read('supabase/migrations/20270117000100_space_card_templates.sql');assert.match(t,/enable row level security/);assert.match(t,/revoke all on public\.list_card_templates from public, anon/);
});
test('Spaces card looks: only safe paints are kept; presets keep chosen colours; templates carry look, layout and header field',()=>{
 assert.equal(B.validPaint({kind:'solid',color:'red; background:url(x)'}),undefined,'no raw CSS sneaks in as a colour');
 assert.deepEqual(B.validPaint({kind:'solid',color:'#FFF1C2'}),{kind:'solid',color:'#FFF1C2'});
 assert.equal(B.validPaint({kind:'gradient',gradient:{colors:['#ff4fa3'],angle:90}}),undefined,'a gradient needs two stops');
 assert.ok(B.validIcon('✈️')&&B.validIcon('none')&&B.validIcon('plane')&&!B.validIcon('<img>')&&!B.validIcon('hello'));
 const border={kind:'gradient',gradient:{colors:['#ff4fa3','#ff9a3c'],angle:90}};
 const callout=B.applyLookPreset('callout',{border});assert.equal(callout.placement,'left');assert.deepEqual(callout.border,border,'switching preset keeps the border you chose');
 assert.equal(B.applyLookPreset('minimal',callout).border,undefined);
 const card={preset:'info',title:'Vendor',aside:'date',display:'row',preview:['contact'],look:callout,fields:[{id:'date',label:'Date',type:'date',value:'2027-06-12',width:'half'},{id:'contact',label:'Contact',type:'text',value:'Mika',width:'half'}]};
 const t=B.templateFields(card);assert.equal(t.aside,'date');assert.deepEqual(t.look,callout);assert.ok(t.fields.every(f=>f.width==='half'&&!('value' in f)));
 const made=B.cardFromTemplate({id:'T',name:'Vendor',...t,position:0,createdAt:'',updatedAt:''});
 assert.deepEqual(made.look,callout);made.look.border.gradient.colors[0]='#000000';assert.equal(t.look.border.gradient.colors[0],'#ff4fa3','a card never shares its look with the template');
 assert.equal(B.normalizeData('card',{...card,aside:'missing'}).aside,undefined,'a header field must exist on the card');
});
test('Spaces starter cards: every starter is an ordinary card that survives normalising; Planning and Growth are the deepest shelves',()=>{
 const S=load('lib/lists/starters');
 assert.equal(new Set(S.starters.map(s=>s.id)).size,S.starters.length);
 assert.ok(S.starters.length>=70);
 const per=c=>S.starters.filter(s=>s.cat===c).length;
 for(const c of S.starterCategories)assert.ok(per(c)>=6,c);
 assert.ok(per('Personal Growth')>=15&&per('Planning')>=12);
 for(const s of S.starters){
  const card=S.starterCard(s),again=B.normalizeData('card',JSON.parse(JSON.stringify(card)));
  assert.deepEqual(again.fields.map(f=>[f.id,f.type,f.role,f.sensitive]),card.fields.map(f=>[f.id,f.type,f.role,f.sensitive]),s.id);
  assert.equal((again.parts??[]).length,(card.parts??[]).length,s.id);
  if(card.aside)assert.ok(card.fields.some(f=>f.id===card.aside),`${s.id} aside`);
  for(const f of card.fields)if(f.role)assert.ok(B.fieldRoles.some(r=>r.id===f.role),`${s.id} role ${f.role}`);
 }
 assert.ok(S.searchStarters('moon').some(s=>s.id==='ritual'));
 const codes=S.starterCard(S.starters.find(s=>s.id==='codes'));assert.ok(codes.fields.filter(f=>f.sensitive).length>=3);
});

const W=load('lib/lists/widgets');
const card=(id,fields,{data,...extra}={})=>block(id,{kind:'card',pageId:null,data:{title:id,preset:'custom',fields,...(data??{})},...extra});
const F=(id,label,type,value,role,options)=>({id,label,type,value,...(role?{role}:{}),...(options?{options}:{})});
test('Spaces widgets: a mirrored card is one record, shown in both places',()=>{
 const a=card('a',[F('c','Cost','money','100','cost')]),m=block('m',{kind:'mirror',pageId:null,sourceId:'a',data:{}});
 const recs=W.recordsFor([a,m],{listId:'L',pageId:null},'space');
 assert.equal(recs.length,1);assert.deepEqual(recs[0].shownAt.sort(),['a','m']);
 assert.deepEqual(W.mirrorsOf([a,m],'a').map(b=>b.id),['m']);
});
test('Spaces widgets: budget counts one cost per card and itinerary sorts days',()=>{
 const recs=W.recordsFor([
  card('f',[F('d','Date','date','2027-05-14','date'),F('c','Cost','money','842','cost')]),
  card('h',[F('d','Check-in','date','2027-05-14','date'),F('e','Check-out','date','2027-05-18','end'),F('c','Cost','money','690','cost')]),
  card('x',[F('n','Notes','text','hi')]),
 ],{listId:'L',pageId:null},'space');
 const b=W.budget(recs,'2000');assert.equal(Math.round(b.total??b.spent??0),1532);
 const it=W.itinerary(recs);assert.ok(it.days.length>=2);assert.equal(it.days[0].day,'2027-05-14');
 assert.equal(W.daysBetween('2027-05-14','2027-05-18'),4);
});
test('Spaces board: columns come from status choices; moving sets status and keeps other fields',()=>{
 const s=F('s','Status','choice','To do','status',['To do','Doing','Done']);
 const recs=W.recordsFor([card('a',[s]),card('b',[{...s,value:'Done'}]),card('c',[F('n','Notes','text','x')])],{listId:'L',pageId:null},'space');
 const cols=W.boardColumns(recs);assert.deepEqual(cols.map(c=>c.label),['To do','Doing','Done']);
 const {lanes,loose}=W.boardLanes(recs,cols);
 assert.deepEqual(lanes.get(cols[0].id).map(r=>r.id),['a']);assert.deepEqual(loose.map(r=>r.id),['c']);
 const moved=W.withStatus(recs[2].data,'Doing',cols);
 assert.equal(moved.fields.length,2);assert.equal(moved.fields[1].role,'status');assert.equal(moved.fields[1].value,'Doing');
 assert.equal(W.withStatus(recs[0].data,'Done',cols).fields[0].value,'Done');
 const order=W.reorder([],lanes,'b',cols[0].id,0);assert.deepEqual(order.slice(0,2),['b','a']);
});

const T=load('lib/lists/templates');
const sec=(id,extra={})=>({id,listId:'L',pageId:null,title:id,icon:null,accent:null,position:0,collapsed:true,...extra});
const pg=(id,parentId=null)=>({id,listId:'L',parentId,title:id,icon:null,description:null,cover:null,paint:null,position:0,createdAt:'',updatedAt:''});
test('Spaces templates: "just the layout" keeps fields, looks and colours but nothing written; an outside mirror becomes its own card',()=>{
 const look={paint:{kind:'gradient',from:'#ff00aa',to:'#00ffee',angle:135}};
 const c=card('c',[F('s','Status','choice','Doing','status',['To do','Doing'])],{sectionId:'S1',data:{title:'Lisbon',look,parts:[{id:'t',kind:'table',columns:[{id:'a',label:'A'}],rows:[{id:'r',cells:{a:'x'}}]}]}});
 const far=card('far',[F('n','Notes','text','secret')],{listId:'OTHER',sectionId:'Z'});
 const m=block('m',{kind:'mirror',sectionId:'S1',sourceId:'far',data:{}});
 const src={pages:[],sections:[sec('S1')],blocks:[c,m,far],items:[item('i1',{sectionId:'S1',completedAt:'2026-01-01'})]};
 const bare=T.capture(src,'section','S1',false);
 assert.equal(bare.blocks.length,2);assert.equal(bare.items.length,0);
 const bc=bare.blocks.find(b=>b.id==='c');assert.equal(bc.data.title,'');assert.equal(bc.data.fields[0].value,'');assert.deepEqual(bc.data.fields[0].options,['To do','Doing']);
 assert.deepEqual(bc.data.look,look);assert.deepEqual(bc.data.parts[0].rows[0].cells,{});
 const bm=bare.blocks.find(b=>b.id==='m');assert.equal(bm.kind,'card');assert.equal(bm.sourceId,undefined);
 const full=T.capture(src,'section','S1',true);
 assert.equal(full.blocks.find(b=>b.id==='m').data.fields[0].value,'secret');assert.equal(full.items[0].completedAt,null);
 // the snapshot is a copy: changing the source afterwards leaves it alone
 c.data.title='Changed';assert.equal(full.blocks.find(b=>b.id==='c').data.title,'Lisbon');
});
test('Spaces templates: a page template carries its subpages and makes fresh, independent copies each time',()=>{
 const src={pages:[pg('P'),pg('K','P'),pg('G','K')],sections:[sec('S',{pageId:'K'})],
  blocks:[card('c',[F('d','Date','date','2027-05-14','date')],{sectionId:'S',pageId:'K'}),block('m',{kind:'mirror',sectionId:'S',pageId:'K',sourceId:'c',data:{}})],items:[]};
 const t={kind:'page',name:'Trip day',payload:T.capture(src,'page','K',true)};
 assert.equal(t.payload.pages.length,2);assert.equal(T.templateHeight(t.payload),2);
 let n=0;const id=()=>`n${++n}`;
 const a=T.instantiate(t,{listId:'L2',pageId:'X',position:3,today:'2027-01-01'},id),b=T.instantiate(t,{listId:'L2',pageId:null,position:0,today:'2027-01-01'},id);
 const root=a.pages.find(p=>p.id===a.rootPageId);assert.equal(root.parentId,'X');assert.equal(root.position,3);assert.equal(root.title,'K');
 assert.ok(a.pages.every(p=>p.listId==='L2'));assert.equal(a.sections[0].pageId,a.rootPageId);
 const ac=a.blocks.find(x=>x.kind==='card'),am=a.blocks.find(x=>x.kind==='mirror');
 assert.equal(am.sourceId,ac.id,'a mirror inside the template points at its own new copy');assert.equal(ac.sectionId,a.sections[0].id);
 const ids=x=>[...x.pages,...x.sections,...x.blocks].map(y=>y.id);
 assert.equal(new Set([...ids(a),...ids(b),'K','G','S','c','m']).size,ids(a).length+ids(b).length+5,'every copy has brand-new ids');
 ac.data.title='only here';assert.notEqual(b.blocks.find(x=>x.kind==='card').data.title,'only here');
});

const XP=load('lib/lists/fromExperience');
test('Spaces: an experience copies in with every word, its photos as new files, and the original only read',()=>{
 const img=(id)=>({id,path:`U/E/${id}.jpg`,thumbnailPath:`U/E/${id}.thumb.jpg`,width:1200,height:1600,mime:'image/jpeg',name:`${id}.jpeg`});
 const exp={id:'E',title:'Full moon',happenedOn:'2026-11-13',description:'',location:'',people:'',theme:'',tags:[],photos:[img('p1')],cover:{preset:'aurora'}};
 const mods=[
  {id:'m1',type:'intentions',title:'',position:0,width:'half',content:{items:[{id:'a',text:'I welcome the unknown'},{id:'b',text:'I keep my word'}]}},
  {id:'m2',type:'words',title:'',position:1,width:'half',content:{items:[{id:'w',word:'Prosperity',definition:'x'.repeat(5000),feel:'like a hug'}]}},
  {id:'m3',type:'materials',title:'',position:2,width:'half',content:{items:[{id:'g',name:'Garnet',category:'stone',quantity:'Two',meaning:'Courage',refKey:'garnet'},{id:'l',name:'Yarrow',category:'botanical',meaning:'Balance'}]}},
  {id:'m4',type:'symbols',title:'',position:3,width:'half',content:{items:[{id:'s',title:'Triangle',image:img('p2'),meaning:'Structure',createdOn:'2026-11-13'}]}},
 ];
 const frozen=JSON.stringify({exp,mods});
 let n=0;const plan=XP.planFromExperience(exp,mods,{userId:'U',folder:'S',newId:()=>`id${++n}`,material:(k)=>k==='garnet'?{key:'garnet',associations:['passion']}:undefined});
 assert.equal(JSON.stringify({exp,mods}),frozen,'the experience is only read');
 const out=JSON.stringify(plan);
 for(const w of XP.experienceWords(exp,mods))assert.ok(out.includes(JSON.stringify(w).slice(1,-1)),`missing: ${w.slice(0,30)}`);
 assert.equal(plan.copies.length,2);assert.ok(plan.copies.every(c=>c.to.path.startsWith('U/S/')&&c.from.path.startsWith('U/E/')));
 assert.deepEqual(plan.sections.map(s=>s.title),['Materials & meaningful objects'],'only a module with several things stays a section');
 const intent=plan.blocks.find(b=>b.kind==='note');assert.equal(intent.section,null);assert.equal(intent.data.title,'Intentions');assert.equal(intent.data.icon,'🌱','its name and emoji sit in the shared tile header');assert.equal(intent.data.doc.content[0].type,'orderedList');
 const word=plan.blocks.find(b=>b.data.title==='Prosperity');assert.ok(word.data.parts.some(p=>p.kind==='text'),'writing longer than a field goes in a text part');
 const garnet=plan.blocks.find(b=>b.data.title==='Garnet');assert.equal(garnet.data.display,'row');assert.equal(garnet.data.fields.find(f=>f.id==='category').value,'Stone or crystal');
 assert.equal(garnet.data.fields.find(f=>f.id==='associations').value,'passion');
 assert.equal(garnet.data.icon,'art:garnet:stone','a material keeps its drawing');assert.equal(plan.blocks.find(b=>b.data.title==='Yarrow').data.icon,'art::botanical');
 let k=0;const rows=XP.experienceSpaceRows(exp,mods,{userId:'U',title:'The Coven',description:null,position:3,uuid:()=>`u${++k}`});
 assert.equal(rows.list.title,'The Coven');assert.equal(rows.page.list_id,rows.list.id);assert.ok([rows.list,rows.page,...rows.sections,...rows.blocks].every(r=>r.user_id==='U'),'every row is the owner\'s');
 assert.ok(rows.blocks.every(b=>b.page_id===rows.page.id&&b.list_id===rows.list.id));assert.ok(rows.blocks.filter(b=>b.section_id).every(b=>rows.sections.some(s=>s.id===b.section_id)));
 assert.equal(JSON.stringify({exp,mods}),frozen,'still only read');
 assert.equal(plan.page.description,'Friday, November 13, 2026');assert.equal(plan.page.paint.kind,'gradient');
});

test('Spaces: a material drawing survives being loaded and saved again; the shared header icon does too',()=>{
 const B=load('lib/lists/blocks');
 for(const icon of ['art:garnet:stone','art::botanical'])assert.equal(B.normalizeData('card',{preset:'info',title:'x',icon,fields:[]}).icon,icon);
 assert.equal(B.normalizeData('card',{preset:'info',title:'x',icon:'art:<b>:x',fields:[]}).icon,undefined);
 for(const [kind,data] of [['note',{}],['checklist',{}],['images',{images:[]}],['widget',{type:'board'}]])assert.equal(B.normalizeData(kind,{...data,icon:'🌱'}).icon,'🌱',kind);
});
