import type {SupabaseClient} from '@supabase/supabase-js';
import {wordCount} from '@/lib/journal/model';
import type {Database} from '@/lib/database.types';
import {sampleRecords} from './samples';
import {sampleMode} from './previewMode';
type Row=Record<string,unknown>;
type Result={data:unknown;error:null|{message:string;code:string};count?:number};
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
  return unsupported(name);
 }
 const auth={getSession:async()=>({data:{session:null},error:null}),getUser:async()=>({data:{user:{id:'preview',email:'sample@example.invalid'}},error:null}),signOut:async()=>({error:null}),updateUser:async()=>unsupported('Account changes')};
 const channel={on:()=>channel,subscribe:()=>channel,unsubscribe:async()=>undefined};
 const storage={from:()=>({createSignedUrl:async()=>unsupported('Private media'),upload:async()=>unsupported('Uploads'),remove:async()=>unsupported('Private media')})};
 return {from,rpc,auth,storage,channel:()=>channel,removeChannel:async()=>undefined} as unknown as SupabaseClient<Database>;
}
