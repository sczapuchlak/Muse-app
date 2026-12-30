import type {SupabaseClient} from '@supabase/supabase-js';
import {wordCount} from '@/lib/journal/model';
import type {Database} from '@/lib/database.types';
import {sampleRecords} from './samples';
import {sampleMode} from './previewMode';
import {createSampleSocial,sampleSocialTables} from './sampleSocial';
type Row=Record<string,unknown>;
type Result={data:unknown;error:null|{message:string;code:string};count?:number};
/** Present only on the local sample client. */
export const SAMPLE_WHIMSY='__museSampleWhimsy';
export function replaceSampleWhimsy(client:unknown,records:object){const f=(client as Record<string,unknown>|null)?.[SAMPLE_WHIMSY];if(typeof f==='function')f(records);}
const clone=<T,>(x:T):T=>JSON.parse(JSON.stringify(x));
const unsupported=(name:string):Result=>({data:null,error:{code:'SAMPLE_UNSUPPORTED',message:`${name} needs your account. Sample mode never contacts a server.`}});
/** Local table adapter for screens that use canonical persistence directly. No fetch/client/credentials exist here.
 * Unknown RPCs fail explicitly; server/AI results are never fabricated. */
export function createSampleBackend(mode:'populated'|'empty'=sampleMode==='empty'?'empty':'populated'):SupabaseClient<Database>{
 const records=sampleRecords(),tables:Record<string,Row[]>=mode==='empty'?{}:records.tables,whimsy:Record<string,Row[]>=mode==='empty'?Object.fromEntries(Object.keys(records.whimsy).map(k=>[k,[]])):records.whimsy as unknown as Record<string,Row[]>;
 function from(table:string){
  let mode='read',values:Row[]=[],single=false,start=0,end=Infinity,limit=Infinity,conflict='id',promise:Promise<Result>|undefined;
  const tests:((r:Row)=>boolean)[]=[],sorts:{key:string;ascending:boolean}[]=[];
  const q={
   select:(_columns?:string)=>q,eq:(k:string,v:unknown)=>{tests.push(r=>k==='journal_messages.conversation_id'?(tables.journal_messages??[]).some(m=>m.id===r.message_id&&m.conversation_id===v):r[k]===v);return q;},neq:(k:string,v:unknown)=>{tests.push(r=>r[k]!==v);return q;},
   is:(k:string,v:unknown)=>{tests.push(r=>(r[k]??null)===v);return q;},in:(k:string,v:unknown[])=>{tests.push(r=>v.includes(r[k]));return q;},
   gte:(k:string,v:string|number)=>{tests.push(r=>r[k]!=null&&String(r[k])>=String(v));return q;},lte:(k:string,v:string|number)=>{tests.push(r=>r[k]!=null&&String(r[k])<=String(v));return q;},
   gt:(k:string,v:string|number)=>{tests.push(r=>r[k]!=null&&String(r[k])>String(v));return q;},lt:(k:string,v:string|number)=>{tests.push(r=>r[k]!=null&&String(r[k])<String(v));return q;},
   order:(key:string,options?:{ascending?:boolean})=>{sorts.push({key,ascending:options?.ascending!==false});return q;},limit:(n:number)=>{limit=n;return q;},range:(a:number,b:number)=>{start=a;end=b;return q;},
   single:()=>{single=true;return q;},maybeSingle:()=>{single=true;return q;},
   insert:(v:Row|Row[])=>{mode='insert';values=(Array.isArray(v)?v:[v]).map(r=>({user_id:'preview',...r}));return q;},upsert:(v:Row|Row[],o?:{onConflict?:string})=>{mode='upsert';values=(Array.isArray(v)?v:[v]).map(r=>({user_id:'preview',...r}));conflict=o?.onConflict??'id';return q;},
   update:(v:Row)=>{mode='update';values=[v];return q;},delete:()=>{mode='delete';return q;},
   then:(resolve:(r:Result)=>unknown,reject?:(e:unknown)=>unknown)=>{promise??=Promise.resolve().then(()=>{
    const all=tables[table]??=[],match=(r:Row)=>tests.every(f=>f(r));let rows=all.filter(match);const now=new Date().toISOString();
    if(mode==='delete')tables[table]=all.filter(r=>!match(r));
    if(mode==='update'){const updated=new Map(rows.map(r=>[r,{...r,...clone(values[0]),revision:Number(r.revision??0)+1,updated_at:now}]));tables[table]=all.map(r=>updated.get(r)??r);rows=[...updated.values()];}
    if(mode==='insert'||mode==='upsert'){const keys=conflict.split(',');rows=values.map(v=>{const previous=mode==='upsert'?all.find(r=>keys.every(k=>r[k]===v[k])):undefined;return {...(table==='journal_tags'?{aliases:[],note:'',normalized:String(v.name??'').trim().toLowerCase(),suppressed:false}:{}),...(table==='journal_tag_corrections'?{times:1,from_normalized:String(v.from_name??'').trim().toLowerCase()}:{}),...(table==='journal_conversations'?{origin:'journal',title:'',title_source:'auto',summary:'',summary_source:'auto',user_words:0,message_count:0,memory_off:false,exclude_from_memory:false,favorite:false,images:[],analysis_status:'skipped',started_at:now,last_message_at:null,completed_at:null}:{}),...(previous??{}),id:previous?.id??crypto.randomUUID(),user_id:'preview',revision:Number(previous?.revision??0)+1,created_at:now,updated_at:now,...clone(v)};});tables[table]=[...all.filter(r=>!rows.some(v=>keys.every(k=>r[k]===v[k]))),...rows];}
    // Match the hosted Journal message trigger so the same cache/history/streak flow can be exercised locally.
    if(table==='journal_messages'&&mode!=='read')tables.journal_conversations=(tables.journal_conversations??[]).map(c=>{const own=(tables.journal_messages??[]).filter(m=>m.conversation_id===c.id),latest=own.at(-1);return {...c,user_words:own.filter(m=>m.role==='user').reduce((n,m)=>n+wordCount(String(m.body??'')),0),message_count:own.length,last_message_at:latest?.created_at??null};});
    for(const {key,ascending} of [...sorts].reverse())rows.sort((a,b)=>(String(a[key]??'').localeCompare(String(b[key]??'')))*(ascending?1:-1));
    rows=rows.slice(start,Math.min(end+1,start+limit));return {data:clone(single?rows[0]??null:rows),error:null,count:rows.length};
   });return promise.then(resolve,reject);}
  };return q;
 }
 // Reading plans (reading_plan_entries + add/reorder/move_reading_plan_book), local only. Populated samples start with a
 // plan for this month, next month and the year, drawn from the sample's waiting and current books.
 if(mode==='populated'&&!tables.reading_plan_entries?.length){
  const books=(whimsy.books??[]).filter(b=>!b.archivedAt),pick=(st:string[])=>books.filter(b=>st.includes(String(b.status)));
  const d=new Date(),month=(k:number)=>{const x=new Date(Date.UTC(d.getFullYear(),d.getMonth()+k,1));return `${x.getUTCFullYear()}-${String(x.getUTCMonth()+1).padStart(2,'0')}`;};
  const waiting=pick(['planned','paused']),now=pick(['reading']),done=pick(['finished']);
  const seed:[string,string,Row[]][]=[['month',month(0),[...now.slice(0,2),...waiting.slice(0,2),...done.slice(0,1)]],['month',month(1),[...waiting.slice(2,4),...done.slice(1,2)]],['month',month(2),waiting.slice(4,6)],['year',String(d.getFullYear()),done.slice(2,4)]];
  tables.reading_plan_entries=seed.flatMap(([kind,period,list])=>list.map((b,i)=>({id:`plan-${kind}-${period}-${String(b.id)}`,user_id:'preview',period_kind:kind,period,book_id:b.id,position:i,created_at:new Date().toISOString()})));
 }
 // Level 10 ratings: 18 Monday weeks up to this one, so Life Atlas → Level 10 Insights has a year to show.
 if(mode==='populated'&&(tables.life_areas??[]).length){
  const d=new Date(),monday=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()-(d.getDay()+6)%7),iso=(t:number)=>new Date(t).toISOString().slice(0,10),areas=tables.life_areas!,have=new Set((tables.life_ratings??[]).map(r=>`${String(r.area_id)}/${String(r.period_start)}`));
  tables.life_ratings=[...(tables.life_ratings??[]),...Array.from({length:18},(_,w)=>w).filter(w=>w!==6).flatMap(w=>areas.map((a,i)=>{const start=iso(monday-(17-w)*7*86400000);return {id:`sample-level10-${w}-${i}`,user_id:'preview',area_id:a.id,period:'week',period_start:start,period_end:iso(monday-(17-w)*7*86400000+6*86400000),rating:Math.max(1,Math.min(10,Math.round(5+i%4+Math.sin(w/2.4+i)*1.8+w/12))),note:w===17&&i<4?'Sample · Small steps, and they showed.':'',revision:1};})).filter(r=>!have.has(`${String(r.area_id)}/${r.period_start}`))];
 }
 // Collections: one local sample series built around the sample Anne of Green Gables, so the Series page, its shelf,
 // stars, quick adds and corrections can be tried without the hosted catalog. Public-domain titles; no covers fetched.
 if(mode==='populated'&&!tables.collection_series?.length){
  const anne=(whimsy.books??[]).find(b=>String(b.title).includes('Anne of Green Gables')),now=new Date().toISOString(),sid='sample-series-anne';
  if(anne){
   tables.collection_series=[{id:sid,user_id:'preview',kind:'book',title:'Sample · Anne of Green Gables',description:'L. M. Montgomery’s novels following Anne Shirley from her arrival at Green Gables to her life as a wife and mother. A local sample series: nothing here reaches a catalog.',cover_url:null,scope:'released',conclusion_state:'concluded',catalog_source:'open-library',catalog_id:'SAMPLE-ANNE',catalog_author:'L. M. Montgomery',catalog_completed:true,catalog_primary_count:6,catalog_total_count:8,catalog_refreshed_at:now,revision:1,created_at:now,updated_at:now}];
   const rows:[number,string,number,number,string,string][]=[[1,'Anne of Green Gables',1908,320,'#6d8b5c','mainline'],[2,'Anne of Avonlea',1909,288,'#8a6d9c','mainline'],[3,'Anne of the Island',1915,304,'#4f7896','mainline'],[4,'Anne of Windy Poplars',1936,272,'#a0705a','mainline'],[5,'Anne’s House of Dreams',1917,296,'#9c8a4f','mainline'],[6,'Anne of Ingleside',1939,312,'#5f8f88','mainline'],[2.5,'Chronicles of Avonlea',1912,240,'#7b6a8f','optional'],[0,'The Complete Anne Box Set',2014,2100,'#3f3a52','collection']];
   tables.collection_series_members=rows.map(([seq,title,year,pages,color,role],i)=>({id:`sample-series-anne-${i}`,user_id:'preview',series_id:sid,book_id:i===0?anne.id:null,media_id:null,sequence:seq,position_known:role!=='collection',role,release_state:'released',catalog_source:'open-library',catalog_id:`SAMPLE-ANNE-${i}`,catalog_title:`Sample · ${title}`,catalog_author:'L. M. Montgomery',catalog_cover_url:null,catalog_cover_color:color,catalog_pages:pages,catalog_release_date:null,catalog_release_year:year,starred:i===1,hidden:false,manual_override:false,revision:1,created_at:now,updated_at:now}));
  }
 }
 const planRows=(kind:unknown,period:unknown)=>(tables.reading_plan_entries??=[]).filter(e=>e.period_kind===kind&&e.period===period);
 function addPlanBooks(kind:unknown,period:unknown,ids:unknown[]){const have=new Set(planRows(kind,period).map(e=>e.book_id));let next=planRows(kind,period).reduce((n,e)=>Math.max(n,Number(e.position)+1),0);const known=new Set((whimsy.books??[]).map(b=>b.id));
  const fresh=[...new Set(ids)].filter(id=>!have.has(id)&&known.has(id)).map(id=>({id:`plan-${String(kind)}-${String(period)}-${String(id)}-${Date.now().toString(36)}`,user_id:'preview',period_kind:kind,period,book_id:id,position:next++,created_at:new Date().toISOString()}));
  tables.reading_plan_entries!.push(...fresh);return fresh;}
 if(mode==='populated')for(const [k,v] of Object.entries(sampleSocialTables('Stephanie')))if(!tables[k]?.length)tables[k]=v;
 const social=createSampleSocial(tables);
 let timer:Row|null=null;const receipts=new Map<string,{hash:string;result:unknown}>();
 async function rpc(name:string,args:Row={}):Promise<Result>{
  if(name==='correct_journal_message'){
   const message=(tables.journal_messages??[]).find(m=>m.id===args.p_id),body=String(args.p_body??'').trim();
   if(!message||message.user_id!=='preview')return {data:null,error:{code:'42501',message:'Message unavailable'}};
   if(message.role!=='user')return {data:null,error:{code:'22023',message:'Only your own words can be corrected'}};
   if(!body||body.length>100000)return {data:null,error:{code:'22023',message:'Write something first'}};
   if(message.body===body)return {data:[clone(message)],error:null};
   const now=new Date().toISOString();(tables.journal_message_corrections??=[]).push({id:crypto.randomUUID(),user_id:'preview',message_id:message.id,previous_body:message.body,corrected_at:now});
   const delta=wordCount(body)-wordCount(String(message.body??''));message.body=body;message.corrected_at=now;
   for(const c of tables.journal_conversations??[])if(c.id===message.conversation_id){c.user_words=Math.max(0,Number(c.user_words??0)+delta);c.revision=Number(c.revision??0)+1;}
   return {data:[clone(message)],error:null};
  }
  if(name==='search_journal'){const query=String(args.p_query??'').trim().toLowerCase();const rows=(tables.journal_conversations??[]).flatMap(c=>{const messages=(tables.journal_messages??[]).filter(m=>m.conversation_id===c.id).map(m=>String(m.body??'')),text=[c.title,c.summary,...messages].join(' '),index=text.toLowerCase().indexOf(query);return query&&index>=0?[{conversation_id:c.id,rank:1,snippet:text.slice(Math.max(0,index-40),index+140)}]:[];});return {data:rows.slice(0,Math.min(120,Number(args.p_limit??120))),error:null};}
  if(name==='redate_journal_entry'){const c=(tables.journal_conversations??[]).find(c=>c.id===args.p_id);if(!c||Number(c.revision)!==Number(args.p_expected_revision))return {data:null,error:{code:'40001',message:'This sample changed. Reload before saving.'}};c.local_date=args.p_local_date;for(const m of tables.journal_messages??[])if(m.conversation_id===c.id)m.local_date=args.p_local_date;if(args.p_started_at)c.started_at=args.p_started_at;c.revision=Number(c.revision)+1;return {data:[clone(c)],error:null};}
  if(name==='read_whimsy_page')return {data:{rows:clone(whimsy[String(args.p_kind)]??[]),next:null},error:null};
  if(name==='read_whimsy')return {data:clone(whimsy),error:null};
  if(name==='read_whimsy_record')return {data:clone((whimsy[String(args.p_kind)]??[]).find(r=>r.id===args.p_id)??null),error:null};
  if(name==='save_whimsy_record'){
   const kind=String(args.p_kind),record=args.p_record as Row,old=(whimsy[kind]??[]).find(r=>r.id===record.id);
   if(Number(args.p_expected_revision??0)!==Number(old?.revision??0))return {data:null,error:{code:'40001',message:'This sample changed. Reload before saving.'}};
   const revision=Number(old?.revision??0)+1;whimsy[kind]=(whimsy[kind]??[]).filter(r=>r.id!==record.id);
   if(!args.p_delete)whimsy[kind].push({...old,...clone(record),userId:'preview',revision,createdAt:old?.createdAt??new Date().toISOString(),updatedAt:new Date().toISOString()});
   return {data:args.p_delete?{deleted:true}:{sourceId:record.id,revision},error:null};
  }
  // The reading timer (whimsy_reading_timers): one row, revision-checked, command receipts replayed — the same
  // contract as save/read/discard_reading_timer and start_book_reading_timer, kept in this local dataset only.
  const replay=(id:unknown,hash:string,run:()=>Result):Result=>{const key=String(id),old=receipts.get(key);if(old)return old.hash===hash?{data:clone(old.result),error:null}:{data:null,error:{code:'22023',message:'Command reused'}};const r=run();if(!r.error)receipts.set(key,{hash,result:clone(r.data)});return r;};
  const conflict=(message:string):Result=>({data:null,error:{code:'40001',message}});
  const putTimer=(expected:number,payload:Row|null):Result=>{const rev=Number(timer?.revision??0);if(expected!==rev)return conflict('Reading timer changed elsewhere');if(payload===null){if(!timer)return conflict('Reading timer changed elsewhere');timer=null;return {data:{revision:rev+1,deleted:true},error:null};}timer={...clone(payload),revision:rev+1,updatedAt:new Date().toISOString()};return {data:{revision:rev+1,deleted:false},error:null};};
  // save_book_reading (lib/whimsy/reading-timer saveBookReading): a book write plus its new sessions (and, when a sitting
  // ends, the timer) in one revision-checked command, replayed by command id. Local to this sample only.
  if(name==='save_book_reading')return replay(args.p_command_id??JSON.stringify(args.p_sessions),JSON.stringify(['saveBookReading',args.p_book_id,args.p_book,args.p_sessions]),()=>{
   const bookId=args.p_book_id,record=args.p_book as Row|null,old=(whimsy.books??[]).find(b=>b.id===bookId);
   if(record&&Number(args.p_expected_revision??0)!==Number(old?.revision??0))return conflict('This book changed elsewhere. Reload before saving.');
   const timerArg=args.p_timer as {expectedRevision:number}|undefined;
   if(timerArg){const r=putTimer(Number(timerArg.expectedRevision),null);if(r.error)return r;}
   const now=new Date().toISOString();let book:Row|null=null;
   if(record){const revision=Number(old?.revision??0)+1;whimsy.books=(whimsy.books??[]).filter(b=>b.id!==bookId);whimsy.books.push({...old,...clone(record),userId:'preview',revision,createdAt:old?.createdAt??now,updatedAt:now});book={sourceId:bookId,revision};}
   const list=((args.p_sessions as {record:Row}[])??[]).map(c=>{const rec=clone(c.record);whimsy.sessions=(whimsy.sessions??[]).filter(x=>x.id!==rec.id);whimsy.sessions.push({...rec,userId:'preview',revision:1,createdAt:now,updatedAt:now});return {sourceId:rec.id};});
   return {data:{bookId,book,sessions:list},error:null};
  });
  if(name==='add_reading_plan_books')return {data:clone(addPlanBooks(args.p_kind,args.p_period,(args.p_book_ids as unknown[])??[])),error:null};
  if(name==='reorder_reading_plan'){const listed=(args.p_book_ids as unknown[])??[],rows=planRows(args.p_kind,args.p_period),rest=rows.filter(e=>!listed.includes(e.book_id)).sort((a,b)=>Number(a.position)-Number(b.position));
   for(const e of rows){const i=listed.indexOf(e.book_id);e.position=i>=0?i:listed.length+rest.indexOf(e);}return {data:null,error:null};}
  if(name==='move_reading_plan_book'){if(args.p_from===args.p_to)return {data:null,error:null};addPlanBooks(args.p_kind,args.p_to,[args.p_book_id]);tables.reading_plan_entries=tables.reading_plan_entries!.filter(e=>!(e.period_kind===args.p_kind&&e.period===args.p_from&&e.book_id===args.p_book_id));return {data:null,error:null};}
  if(name==='read_reading_timer')return {data:timer?clone(timer):null,error:null};
  if(name==='save_reading_timer')return replay(args.p_command_id,JSON.stringify(['readingTimer',args.p_expected_revision,args.p_payload]),()=>putTimer(Number(args.p_expected_revision),(args.p_payload as Row|null)??null));
  if(name==='start_book_reading_timer')return replay(args.p_command_id,JSON.stringify(['startBookReadingTimer',args.p_book_record,args.p_expected_book_revision,args.p_timer_payload]),()=>{
   const record=args.p_book_record as Row,payload=args.p_timer_payload as Row,auto=payload.autoStatus as Row|undefined,expected=Number(args.p_expected_book_revision),old=(whimsy.books??[]).find(r=>r.id===record.id);
   if(record.status!=='reading'||payload.bookId!==record.id||record.cycleId!==payload.cycleId||Number(auto?.bookRevision)!==expected+1||!['planned','finished'].includes(String(auto?.previous)))return {data:null,error:{code:'22023',message:'Reading start does not match book'}};
   if(!old||Number(old.revision)!==expected||old.status!==auto?.previous)return conflict('Book changed elsewhere');
   if(timer)return conflict('Reading timer changed elsewhere');
   whimsy.books=whimsy.books!.map(r=>r.id===record.id?{...old,...clone(record),revision:expected+1,updatedAt:new Date().toISOString()}:r);const t=putTimer(0,payload);
   return {data:{bookRevision:expected+1,timerRevision:(t.data as Row).revision},error:null};
  });
  if(name==='discard_reading_timer')return replay(args.p_command_id,JSON.stringify(['discardReadingTimer',args.p_expected_revision]),()=>{
   if(!timer||Number(timer.revision)!==Number(args.p_expected_revision))return conflict('Reading timer changed elsewhere');
   const meta=timer.autoStatus as Row|undefined;let restored=false;
   if(meta&&['planned','finished'].includes(String(meta.previous))&&meta.bookRevision!=null){const b=(whimsy.books??[]).find(r=>r.id===timer!.bookId);
    if(b&&Number(b.revision)===Number(meta.bookRevision)&&b.status==='reading'&&b.cycleId===timer.cycleId&&!(whimsy.sessions??[]).some(x=>x.bookId===timer!.bookId&&x.cycleId===timer!.cycleId)){
     const prior:Row={status:meta.previous};for(const k of ['startedOn','finishedOn','cycleId'])if(k in meta)prior[k]=meta[k];
     const next:Row={...b};for(const k of ['status','startedOn','finishedOn','cycleId'])delete next[k];
     whimsy.books=whimsy.books!.map(r=>r.id===b.id?{...next,...prior,revision:Number(b.revision)+1,updatedAt:new Date().toISOString()}:r);restored=true;}}
   const bookId=timer.bookId;timer=null;return {data:{deleted:true,restored,bookId},error:null};
  });
  const socialResult=social(name,args);if(socialResult)return socialResult;
  return unsupported(name);
 }
 const auth={getSession:async()=>({data:{session:null},error:null}),getUser:async()=>({data:{user:{id:'preview',email:'sample@example.invalid'}},error:null}),signOut:async()=>({error:null}),updateUser:async()=>unsupported('Account changes')};
 const channel={on:()=>channel,subscribe:()=>channel,unsubscribe:async()=>undefined};
 const storage={from:()=>({createSignedUrl:async()=>unsupported('Private media'),upload:async()=>unsupported('Uploads'),remove:async()=>unsupported('Private media')})};
 // Whimsy stores that still apply sample writes to the shared Books cache hand the result back here, so a reload of
 // the same local dataset (Books settings, app foregrounding) returns those writes instead of discarding them.
 const replaceWhimsy=(next:Record<string,unknown[]>)=>{for(const [kind,rows] of Object.entries(next))if(Array.isArray(rows))whimsy[kind]=clone(rows) as Row[];};
 return {from,rpc,auth,storage,channel:()=>channel,removeChannel:async()=>undefined,[SAMPLE_WHIMSY]:replaceWhimsy} as unknown as SupabaseClient<Database>;
}
