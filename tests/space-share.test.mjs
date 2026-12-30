import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {load} from './helpers.mjs';
const SH=load('lib/lists/share'),B=load('lib/lists/blocks'),paths=load('lib/auth/paths');

// Everything a visitor must never get says SECRET, or is one of these ids.
const U='00000000-0000-4000-8000-0000000000aa',L='11111111-0000-4000-8000-000000000001';
const uuid=(n)=>`22222222-0000-4000-8000-${String(n).padStart(12,'0')}`;
const img=(n,x={})=>({id:uuid(900+n),path:`${U}/${L}/${uuid(900+n)}.jpg`,thumbnailPath:`${U}/${L}/${uuid(900+n)}.thumb.jpg`,width:10,height:10,mime:'image/jpeg',name:'SECRET-filename.jpg',...x});
const list={id:L,title:'Portugal',description:'Two weeks',icon:'🌊',accent:'pop',preset:'project',isTemplate:false,pinned:true,archivedAt:null,startDate:'2027-05-01',endDate:'2027-05-14',fields:[{id:'x',name:'SECRET field',type:'text'}],tableView:false,columns:0,itemGroup:'section',itemSort:'manual',showInDaily:false,showInAgenda:false,aspirationId:'SECRET-aspiration',cover:{image:img(1),focus:40},paint:null,folderId:'SECRET-folder',homeTitle:'Home',position:3,createdAt:'SECRET-time',updatedAt:'SECRET-time',ownerNote:'SECRET unknown key'};
const page=(n,parent,title,x={})=>({id:uuid(n),listId:L,parentId:parent?uuid(parent):null,title,icon:null,description:null,cover:null,paint:null,position:n,createdAt:'',updatedAt:'',...x});
const pages=[page(1,null,'Flights'),page(2,1,'Seats plan'),page(3,null,'SECRET budget page',{shareHidden:true}),page(4,3,'SECRET child of hidden'),page(5,null,'Food')];
const sec=(n,p,title)=>({id:uuid(n),listId:L,pageId:p?uuid(p):null,title,description:null,icon:null,accent:null,position:n,collapsed:false});
const sections=[sec(10,1,'Out'),sec(11,3,'SECRET section')];
const blk=(n,p,kind,data,x={})=>({id:uuid(n),listId:L,pageId:p?uuid(p):null,sectionId:null,kind,position:n,width:'half',createdAt:'',updatedAt:'',data:B.normalizeData(kind,data),...x});
const F=(id,label,type,value,x={})=>({id,label,type,value,...x});
const text=(t,marks)=>({type:'text',text:t,...(marks?{marks}:{})}),para=(...c)=>({type:'paragraph',content:c});
const blocks=[
 blk(20,1,'card',{preset:'flight',title:'TAP 204',template:{id:'SECRET-template',name:'Flight'},extraKey:'SECRET extra',image:img(2),aside:'cost',preview:['confirmation','from'],fields:[F('from','From','text','SFO'),F('to','To','text','LIS'),F('date','Date','date','2027-05-01',{role:'date'}),F('confirmation','Confirmation','text','SECRET-PNR'),F('seat','Seat','text','SECRET-12A'),F('cost','Cost','money','987654'),F('notes','Notes','longtext','Window please'),F('door','Door code','text','SECRET-door'),F('p','Anything','text','SECRET-marked',{sensitive:true}),F('ok','Confirmation bias','text','Shown on purpose',{sensitive:false}),F('empty','SECRET empty label','text',''),F('n','Deposit','number','987654',{role:'cost'}),F('status','Status','choice','Booked',{role:'status',options:['Booked','SECRET-option'],colors:{Booked:{kind:'solid',color:'#112233'}}}),F('odd','Odd','hologram','SECRET-unknown-type'),F('self','Muse link','url','https://muse.example/journal?entry=SECRET')],
  parts:[{id:'pt',kind:'text',title:'Plan',doc:{type:'doc',content:[para(text('Fly out'))]}},{id:'pu',kind:'telepathy',payload:'SECRET-part'},{id:'pg',kind:'gallery',images:[img(3)]}]}),
 blk(21,3,'card',{preset:'info',title:'SECRET hidden card',fields:[F('cost','Cost','money','555444'),F('date','Date','date','2027-01-02',{role:'date'}),F('status','SECRET lane field','choice','SECRET-lane',{role:'status'})]}),
 blk(22,1,'mirror',{},{sourceId:uuid(21)}),blk(23,5,'mirror',{},{sourceId:uuid(20)}),blk(24,1,'mirror',{},{sourceId:uuid(777)}),
 blk(25,null,'widget',{type:'budget',scope:'space',budget:'987654'}),
 blk(26,null,'widget',{type:'board',scope:'space',order:[uuid(21),uuid(20)]}),
 blk(27,null,'widget',{type:'table',scope:'space',fields:['From','SECRET lane field','Confirmation']}),
 blk(28,1,'note',{title:'Note',text:'SECRET plain copy',doc:{type:'doc',content:[para(text('Read '),text('this',[{type:'link',attrs:{href:'https://example.com',onclick:'SECRET'}}]),text(' not that',[{type:'link',attrs:{href:'javascript:SECRET'}}]),text(' home',[{type:'link',attrs:{href:'https://muse.example/mood?SECRET'}}])),{type:'museEmbed',attrs:{entry:'SECRET-journal'},content:[para(text('SECRET embed'))]},{type:'heading',attrs:{level:2,secret:'SECRET attr'},content:[text('Hi')]}]}}),
 blk(29,1,'images',{images:[img(4,{caption:'The coast'})]}),blk(30,1,'link',{url:'https://muse.example/money?SECRET',title:'SECRET internal'}),blk(31,1,'link',{url:'https://visitportugal.com',title:'Guide'}),
 {...blk(32,1,'note',{}),kind:'hologram',data:{x:'SECRET kind'}},
 {...blk(33,1,'note',{title:'SECRET other space'}),listId:'other'},
];
const item=(n,p,title,x={})=>({id:uuid(n),listId:L,pageId:p?uuid(p):null,sectionId:p===1?uuid(10):null,blockId:null,title,notes:null,position:n,priority:'high',dueDate:'2027-04-01',completedAt:null,completedOn:null,schedule:null,fieldValues:{x:'SECRET value'},linkKind:'task',linkId:'SECRET-task',createdAt:'',updatedAt:'',...x});
const items=[item(40,1,'Passport',{notes:'SECRET item note'}),item(41,3,'SECRET item'),item(42,1,'Adapter')];
const src={list,pages,sections,blocks,items,done:(i)=>i.id===uuid(42)};
const run=(scope={})=>SH.shareSnapshot(src,{pageId:null,includeSubpages:true,showCosts:false,...scope},{photo:(p)=>{assert.ok(p.startsWith(U));return '/s/T/photo/sealed';},ownHosts:['muse.example']});

test('sharing: nothing hidden, private or unknown reaches a visitor, and no real id or path does',()=>{
 for(const scope of [{},{includeSubpages:false},{pageId:uuid(1)},{pageId:uuid(1),includeSubpages:false},{showCosts:true},{pageId:uuid(5)}]){
  const out=JSON.stringify(run(scope).shared);
  assert.ok(!out.includes('SECRET'),`${JSON.stringify(scope)}: ${out.slice(Math.max(0,out.indexOf('SECRET')-80),out.indexOf('SECRET')+40)}`);
  assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}-/.test(out),'no database ids or storage paths');
  assert.ok(!out.includes('555444'),'a hidden card’s cost never shows, even with costs on');
  if(!scope.showCosts)assert.ok(!out.includes('987654'),'costs, deposits and the budget goal stay out');
  assert.ok(!/telepathy|hologram|museEmbed|javascript:|muse\.example|onclick/.test(out));
 }
});
test('sharing: what is shared arrives whole',()=>{
 const {shared,withheld}=run(),of=(k)=>shared.blocks.filter(b=>b.kind===k);
 assert.deepEqual(shared.pages.map(p=>p.title),['Flights','Seats plan','Food']);assert.equal(shared.root,null);
 const card=of('card')[0].data;assert.equal(card.title,'TAP 204');assert.deepEqual(card.fields.map(f=>f.id),['from','to','date','notes','ok','status']);
 assert.equal(card.aside,undefined);assert.deepEqual(card.preview,['from']);assert.deepEqual(card.parts.map(p=>p.kind),['text','gallery']);assert.equal(card.fields.at(-1).options,undefined);
 assert.equal(of('mirror').filter(m=>m.sourceId===of('card')[0].id).length,1,'a mirror of a shared card works');assert.equal(of('mirror').filter(m=>m.sourceId===null).length,2,'others say it isn’t shared');
 assert.equal(of('widget').length,2,'the budget widget is left out');const board=of('widget').find(w=>w.data.type==='board');assert.deepEqual(board.data.order,[of('card')[0].id]);
 assert.deepEqual(of('widget').find(w=>w.data.type==='table').data.fields,['From']);
 assert.deepEqual(shared.items.map(i=>[i.title,i.done]),[['Passport',false],['Adapter',true]]);
 assert.equal(of('note')[0].data.doc.content[0].content[1].marks[0].attrs.href,'https://example.com/');assert.equal(of('note')[0].data.doc.content[1].attrs.level,2);
 assert.deepEqual(withheld.privateFields,['Confirmation','Seat','Door code','Anything']);assert.equal(withheld.costs,3);assert.equal(withheld.notes,1);assert.equal(withheld.mirrors,2);
 const paid=run({showCosts:true}).shared;assert.ok(JSON.stringify(paid).includes('987654'));assert.ok(paid.blocks.some(b=>b.data.type==='budget'));
});
test('sharing one page: it says nothing about the space around it, and hidden pages open nothing',()=>{
 const {shared}=run({pageId:uuid(1)}),out=JSON.stringify(shared);
 assert.equal(shared.list.title,'Flights');assert.equal(shared.pages[0].parentId,null);assert.deepEqual(shared.pages.map(p=>p.title),['Flights','Seats plan']);
 for(const word of ['Portugal','Two weeks','Food','2027-05-14'])assert.ok(!out.includes(word),word);
 assert.deepEqual(run({pageId:uuid(1),includeSubpages:false}).shared.pages.map(p=>p.title),['Flights']);
 assert.equal(run({pageId:uuid(3)}),null,'left out');assert.equal(run({pageId:uuid(4)}),null,'under one left out');assert.equal(run({pageId:uuid(999)}),null,'gone');
 for(const bad of [{archivedAt:'2027-01-01'},{isTemplate:true}])assert.equal(SH.shareSnapshot({...src,list:{...list,...bad}},{pageId:null,includeSubpages:true,showCosts:false},{photo:p=>p}),null);
});
test('sharing: private details are recognised by name, and the person has the last word',()=>{
 for(const label of ['Confirmation','Confirmation number','Booking reference','PNR','Record locator','Booking','Reservation','Seat','Door code','Gate code','Lockbox','Wi-Fi password','Passport number','Policy number','PIN','Membership ID'])assert.ok(SH.isPrivateField({id:'x',label}),label);
 for(const label of ['Author','Meaning','Address','Pinned','Notes','Status','Size','Zip code','Card stock'])assert.ok(!SH.isPrivateField({id:'x',label}),label);
 assert.ok(!SH.isPrivateField({id:'x',label:'Seat',sensitive:false}));assert.ok(SH.isPrivateField({id:'x',label:'Meaning',sensitive:true}));
 const f=B.normalizeData('card',{preset:'info',title:'x',fields:[F('a','Seat','text','1',{sensitive:false})]}).fields[0];assert.equal(f.sensitive,false,'“Shareable” is remembered');
});
test('sharing: only exact shared addresses are public',()=>{
 const t='A'.repeat(43);
 assert.deepEqual(paths.sharedPagePath(`/s/${t}`),{token:t,photo:false});assert.deepEqual(paths.sharedPagePath(`/s/${t}/photo/abc_-1`),{token:t,photo:true});
 for(const p of ['/s','/s/','/s/short',`/s/${t}/`,`/s/${t}/x`,`/s/${t}/photo/`,`/s/${t}/photo/a/b`,`/s/${t}/../journal`,`/spaces/${t}`,`/s/${t}A`,`/s/${t}%2e`])assert.equal(paths.sharedPagePath(p),null,p);
 for(const p of ['/spaces','/journal','/api/spaces/share'])assert.ok(!paths.isPublicAuthPath(p));
});
test('sharing: the database keeps only a hash, owners only see and end their own links, and anonymous visitors get nothing',()=>{
 const sql=readFileSync('supabase/migrations/20270125000100_space_share_links.sql','utf8');
 assert.match(sql,/token_hash text not null unique check \(token_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);assert.match(sql,/enable row level security/);assert.match(sql,/revoke all on public\.space_share_links from public, anon/);
 assert.match(sql,/grant update \(revoked_at\)/);assert.doesNotMatch(sql,/to anon|grant[^;]*anon/i);
 for(const f of ['components/lists/SharedSpace.tsx','app/(shared)/s/[token]/page.tsx'])assert.doesNotMatch(readFileSync(f,'utf8'),/supabase|ListsStore/i,f);
});
test('sharing: only photos in the owner’s own folders are ever read with the server key',()=>{
 const other='99999999-0000-4000-8000-0000000000bb',good=img(2).path;
 assert.ok(SH.isPhotoPath(good,U));assert.ok(SH.isPhotoPath(img(2).thumbnailPath,U));assert.ok(!SH.isPhotoPath(good,other));
 const bad=[`${U}/../${other}/b/c.jpg`,`${U}/../../other-bucket/v/c.jpg`,`${U}/../../../../../auth/v1/admin/users?x#.jpg`,`${U}/../../../../../rest/v1/lists?select=*#.jpg`,`${U}/${L}/..%2f..%2fx.jpg`,`${good}?x=.jpg`,`${good}#.jpg`,` ${good}`,`${good}\n`,`${U}\\${L}\\x.jpg`,`${U}//x.jpg`,null,{}];
 for(const p of bad)assert.ok(!SH.isPhotoPath(p,U),String(p));
 const {shared}=SH.shareSnapshot({...src,blocks:bad.map((p,i)=>({...blk(60+i,1,'note',{}),kind:'images',data:{images:[{...img(5),path:p}]}}))},{pageId:null,includeSubpages:true,showCosts:false},{photo:p=>p});
 assert.equal(shared.blocks.length,0,'and they’re never offered in the first place');
});
test('sharing: a section’s content belongs to its section’s page, and tables and boards follow the same rules as fields',()=>{
 const rows=(cells)=>[{id:'r1',cells}];
 const extra=[blk(70,1,'note',{title:'SECRET note in a hidden section'},{sectionId:uuid(11)}),blk(71,null,'note',{title:'SECRET orphan'},{sectionId:uuid(888)}),blk(72,3,'note',{title:'Really in Out'},{sectionId:uuid(10)}),
  blk(73,1,'card',{preset:'info',title:'Table',fields:[],parts:[{id:'t',kind:'table',columns:[{id:'a',label:'Hotel'},{id:'b',label:'Confirmation'},{id:'c',label:'Total cost'}],rows:rows({a:'Memmo',b:'SECRET-QX7',c:'4242'})}]}),
  blk(75,1,'card',{preset:'info',title:'Plain costs',fields:[F('p1','Total cost','text','4242'),F('p2','Price','number','4242'),F('p3','Guests','number','6')]}),blk(76,1,'widget',{type:'board',columns:[{id:'x',label:'SECRET page lane'}]}),
  blk(74,null,'widget',{type:'board',scope:'space',columns:[{id:'x',label:'SECRET lane'},{id:'d',label:'Done'}]})];
 const go=(x={})=>SH.shareSnapshot({...src,blocks:[...blocks,...extra],items:[item(80,1,'SECRET hidden-section item',{sectionId:uuid(11)})]},{pageId:null,includeSubpages:true,showCosts:false,...x},{photo:()=>'/x',ownHosts:['muse.example']});
 const {shared,withheld}=go(),out=JSON.stringify(shared);assert.ok(!out.includes('SECRET'),out.slice(Math.max(0,out.indexOf('SECRET')-200),out.indexOf('SECRET')+60));assert.ok(!out.includes('4242'));assert.ok(out.includes('Memmo'));assert.ok(out.includes('Really in Out'));assert.ok(withheld.privateFields.includes('Confirmation'));
 assert.ok(JSON.stringify(go({showCosts:true}).shared).includes('4242'));
});
