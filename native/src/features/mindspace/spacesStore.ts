import {useEffect,useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {copyBundle,itemFromRow,listFromRow,sectionFromRow,starterCard,starters,type ListBundle,type MuseList,type ListSection,type ListItem,type ListPreset,type StarterItem} from '@/lib/lists/model';
import {blockFromRow,presetOf,type BlockKind,type BlockData,type BlockWidth,type ListBlock} from '@/lib/lists/blocks';
import {anchorFor,periodFor,schedulePresets,type ListSchedule,type ListEvent} from '@/lib/lists/schedule';
import {blockOfItem} from '@/lib/lists/areas';
import {shiftDate} from '@/lib/dates';
import {supabase} from '@native/lib/supabase';
import {PREVIEW} from '@native/data/preview';
import {useProfile} from '@native/data/session';
import {currentProfile} from '@native/data/stores';

type Snap={owner:string;loaded:boolean;busy:boolean;error:string;lists:MuseList[];sections:ListSection[];items:ListItem[];events:ListEvent[];blocks:ListBlock[];blocksReady:boolean};
const blank=(owner:string):Snap=>({owner,loaded:false,busy:false,error:'',lists:[],sections:[],items:[],events:[],blocks:[],blocksReady:true});
let snap=blank(''),readEpoch=0,queue=Promise.resolve(),commandOwner:string|null=null;const listeners=new Set<()=>void>();
const emit=(patch:Partial<Snap>)=>{snap={...snap,...patch};listeners.forEach(l=>l());},uuid=()=>crypto.randomUUID(),now=()=>new Date().toISOString(),db=supabase;
const eventFromRow=(r:Record<string,unknown>):ListEvent=>({id:String(r.id),itemId:String(r.item_id),listId:String(r.list_id),kind:r.kind as ListEvent['kind'],periodStart:String(r.period_start),periodEnd:String(r.period_end),movedTo:r.moved_to as string|undefined,occurredOn:r.occurred_on as string|undefined,recordedAt:String(r.recorded_at),source:(r.source as ListEvent['source'])??'list'});
const listRow=(l:MuseList)=>({user_id:commandOwner??snap.owner,id:l.id,title:l.title.trim(),description:l.description,icon:l.icon,accent:l.accent,preset:l.preset,is_template:l.isTemplate,pinned:l.pinned,archived_at:l.archivedAt,start_date:l.startDate,end_date:l.endDate,fields:l.fields,table_view:l.tableView,section_columns:l.columns,item_group:l.itemGroup,item_sort:l.itemSort,show_in_daily:l.showInDaily,show_in_agenda:l.showInAgenda,aspiration_id:l.aspirationId,position:l.position,...(l.cover!==undefined?{cover:l.cover}:{}),...(l.paint!==undefined?{paint:l.paint}:{}),...(l.sectionTiles!==undefined?{section_tiles:l.sectionTiles}:{})});
const sectionRow=(s:ListSection)=>({user_id:commandOwner??snap.owner,id:s.id,list_id:s.listId,title:s.title,...(s.description!==undefined?{description:s.description??null}:{}),icon:s.icon,accent:s.accent,position:s.position,collapsed:s.collapsed});
const itemRow=(i:ListItem)=>({user_id:commandOwner??snap.owner,id:i.id,list_id:i.listId,section_id:i.sectionId,title:i.title,notes:i.notes,position:i.position,priority:i.priority,due_date:i.dueDate,completed_at:i.completedAt,completed_on:i.completedOn,schedule:i.schedule,field_values:i.fieldValues,link_kind:i.linkKind,link_id:i.linkId,...(i.blockId!==undefined?{block_id:i.blockId}:{})});
const blockRow=(b:ListBlock)=>({user_id:commandOwner??snap.owner,id:b.id,list_id:b.listId,section_id:b.sectionId,kind:b.kind,position:b.position,width:b.width,data:b.data});
const commit=(patch:Partial<Snap>)=>{if(commandOwner===snap.owner)emit(patch);};
async function ack(run:()=>PromiseLike<{error:unknown}>){if(commandOwner!==currentProfile().id)throw Error('Account changed');if(PREVIEW)return;const {error}=await run();if(error)throw error;}
export async function loadSpaces(){const owner=currentProfile().id;if(snap.owner!==owner){readEpoch++;snap=blank(owner);emit({});}if(snap.busy)return;const epoch=++readEpoch;if(PREVIEW){emit({loaded:true,error:''});return;}
 try{const [l,s,i,e,b]=await Promise.all([db().from('lists').select('*').order('position'),db().from('list_sections').select('*').order('position'),db().from('list_items').select('*').order('position'),db().from('list_item_events').select('*').gte('period_end',shiftDate(new Date().toISOString().slice(0,10),-800)).order('period_start',{ascending:false}).limit(5000),db().from('list_blocks').select('*').order('position')]);const missing=b.error&&['PGRST205','42P01'].includes(b.error.code);const error=l.error??s.error??i.error??e.error??(!missing?b.error:null);if(error)throw error;if(snap.owner===owner&&epoch===readEpoch)emit({loaded:true,error:'',lists:(l.data??[]).map(listFromRow),sections:(s.data??[]).map(sectionFromRow),items:(i.data??[]).map(itemFromRow),events:(e.data??[]).map(eventFromRow),blocks:(b.data??[]).map(blockFromRow),blocksReady:!b.error});}catch{if(snap.owner===owner&&epoch===readEpoch)emit({error:'Your spaces couldn’t load. Check your connection and retry.'});}}
async function command(run:()=>Promise<void>):Promise<boolean>{const owner=currentProfile().id;let ok=false;queue=queue.then(async()=>{if(snap.owner!==owner||!snap.loaded||snap.error)return;readEpoch++;emit({busy:true});commandOwner=owner;try{await run();ok=snap.owner===owner;}catch{if(snap.owner===owner)emit({error:'That change was not confirmed saved. Refresh your spaces and try again.'});}finally{if(snap.owner===owner)emit({busy:false});commandOwner=null;}});await queue;return ok&&snap.owner===owner;}
export function useSpaces(){const profile=useProfile();const s=useSyncExternalStore(l=>{listeners.add(l);return()=>{listeners.delete(l);};},()=>snap);useEffect(()=>{void loadSpaces();const sub=AppState.addEventListener('change',v=>{if(v==='active')void loadSpaces();});return()=>sub.remove();},[profile.id]);return s.owner===profile.id?s:blank(profile.id);}
export const spacesSnapshot=()=>snap;
export async function saveList(l:MuseList){return command(async()=>{await ack(()=>db().from('lists').upsert(listRow(l) as never));commit({lists:[...snap.lists.filter(x=>x.id!==l.id),l]});});}
export async function saveSection(s:ListSection){return command(async()=>{await ack(()=>db().from('list_sections').upsert(sectionRow(s)));commit({sections:[...snap.sections.filter(x=>x.id!==s.id),s]});});}
export async function saveBlock(b:ListBlock){return command(async()=>{if(!snap.blocksReady)throw Error('Blocks unavailable');await ack(()=>db().from('list_blocks').upsert(blockRow(b) as never));commit({blocks:[...snap.blocks.filter(x=>x.id!==b.id),b]});});}
export async function updateItem(id:string,patch:Partial<ListItem>){return command(async()=>{const old=snap.items.find(i=>i.id===id);if(!old)return;const item={...old,...patch,updatedAt:now()};await ack(()=>db().from('list_items').update(itemRow(item) as never).eq('id',id));commit({items:snap.items.map(i=>i.id===id?item:i)});});}
export async function addItem(listId:string,sectionId:string|null,title:string,blockId?:string){let result:string|null=null;const ok=await command(async()=>{const stamp=now(),item:ListItem={id:uuid(),listId,sectionId,...(snap.blocksReady?{blockId:blockId??null}:{}),title:title.trim().slice(0,300),notes:null,position:snap.items.filter(i=>i.listId===listId&&i.sectionId===sectionId).length,priority:null,dueDate:null,completedAt:null,completedOn:null,schedule:null,fieldValues:{},linkKind:null,linkId:null,createdAt:stamp,updatedAt:stamp};if(!item.title)return;await ack(()=>db().from('list_items').insert(itemRow(item) as never));commit({items:[...snap.items,item]});result=item.id;});return ok?result:null;}
export async function deleteItem(id:string){return command(async()=>{await ack(()=>db().from('list_items').delete().eq('id',id));commit({items:snap.items.filter(i=>i.id!==id),events:snap.events.filter(e=>e.itemId!==id)});});}
export async function deleteList(id:string){return command(async()=>{await ack(()=>db().from('lists').delete().eq('id',id));commit({lists:snap.lists.filter(l=>l.id!==id),sections:snap.sections.filter(s=>s.listId!==id),items:snap.items.filter(i=>i.listId!==id),blocks:snap.blocks.filter(b=>b.listId!==id),events:snap.events.filter(e=>e.listId!==id)});});}
export async function deleteSection(id:string){return command(async()=>{await ack(()=>db().from('list_sections').delete().eq('id',id));commit({sections:snap.sections.filter(s=>s.id!==id),items:snap.items.map(i=>i.sectionId===id?{...i,sectionId:null}:i),blocks:snap.blocks.map(b=>b.sectionId===id?{...b,sectionId:null}:b)});});}
export async function deleteBlock(id:string){return command(async()=>{const affected=snap.items.filter(i=>blockOfItem(i,snap.blocks)===id).map(i=>i.id);if(affected.length)await ack(()=>db().from('list_items').delete().in('id',affected));await ack(()=>db().from('list_blocks').delete().eq('id',id));commit({blocks:snap.blocks.filter(b=>b.id!==id),items:snap.items.filter(i=>!affected.includes(i.id)),events:snap.events.filter(e=>!affected.includes(e.itemId))});});}
export async function recordEvent(item:ListItem,today:string,kind:ListEvent['kind'],movedTo?:string){return command(async()=>{if(!item.schedule)return;const period=periodFor(item.schedule,today);if(!period||today<period.start)return;const full:ListEvent={id:uuid(),itemId:item.id,listId:item.listId,kind,periodStart:period.start,periodEnd:period.end,...(movedTo?{movedTo}:{}),occurredOn:today,recordedAt:now(),source:'list'};await ack(()=>db().from('list_item_events').upsert({user_id:commandOwner!,id:full.id,item_id:full.itemId,list_id:full.listId,kind,period_start:period.start,period_end:period.end,moved_to:movedTo??null,occurred_on:today,source:'list'},{onConflict:'item_id,period_start,kind'}));commit({events:[full,...snap.events.filter(e=>!(e.itemId===item.id&&e.periodStart===period.start&&e.kind===kind))]});});}
export async function clearEvent(item:ListItem,today:string,kind:ListEvent['kind']){return command(async()=>{if(!item.schedule)return;const period=periodFor(item.schedule,today);if(!period)return;await ack(()=>db().from('list_item_events').delete().eq('item_id',item.id).eq('period_start',period.start).eq('kind',kind));commit({events:snap.events.filter(e=>!(e.itemId===item.id&&e.periodStart===period.start&&e.kind===kind))});});}
export async function toggleItem(item:ListItem,today:string){const latest=snap.items.find(i=>i.id===item.id);if(!latest)return false;if(!latest.schedule)return updateItem(item.id,{completedAt:latest.completedAt?null:now(),completedOn:latest.completedAt?null:today});const p=periodFor(latest.schedule,today);if(!p||today<p.start)return false;const own=snap.events.filter(e=>e.itemId===item.id&&e.periodStart===p.start);if(own.some(e=>e.kind==='completed'))return clearEvent(latest,today,'completed');if(own.some(e=>e.kind==='skipped')&&!await clearEvent(latest,today,'skipped'))return false;return recordEvent(latest,today,'completed');}
async function insertBundle(bundle:ListBundle){let result:string|null=null;const ok=await command(async()=>{const b=bundle;await ack(()=>db().from('lists').insert(listRow(b.list) as never));if(b.sections.length)await ack(()=>db().from('list_sections').insert(b.sections.map(sectionRow)));if(b.blocks.length&&snap.blocksReady)await ack(()=>db().from('list_blocks').insert(b.blocks.map(blockRow) as never));if(b.items.length)await ack(()=>db().from('list_items').insert(b.items.map(itemRow) as never));commit({lists:[...snap.lists,b.list],sections:[...snap.sections,...b.sections],items:[...snap.items,...b.items],blocks:[...snap.blocks,...b.blocks]});result=b.list.id;});return ok?result:null;}

export async function createList(opts: { starterId: string; title?: string; preset?: ListPreset; today: string }) {
  const st = starters.find((x) => x.id === opts.starterId) ?? starters[0], listId = uuid(), stamp = now();
  const list: MuseList = { id: listId, title: (opts.title?.trim() || st.title).slice(0, 120), description: st.id === "blank" ? null : st.description, icon: st.icon, accent: st.accent,
    preset: opts.preset ?? st.preset, isTemplate: false, pinned: false, archivedAt: null, startDate: null, endDate: null, fields: st.fields ?? [], tableView: false, columns: st.columns ?? 0, itemGroup: "section", itemSort: "manual",
    showInDaily: false, showInAgenda: false, aspirationId: null, position: snap.lists.length, createdAt: stamp, updatedAt: stamp };
  const sections: ListSection[] = [], items: ListItem[] = [], blocks: ListBlock[] = [];
  const block = (sectionId: string | null, kind: BlockKind, data: BlockData, position: number, width: BlockWidth = "full"): string => {
    const id = uuid(); blocks.push({ id, listId, sectionId, kind, position, width, data, createdAt: stamp, updatedAt: stamp }); return id; };
  const addItems = (raw: StarterItem[], sectionId: string | null, blockId: string) => raw.forEach((r, ii) => {
    const it = typeof r === "string" ? { title: r } : r, preset = schedulePresets.find((p) => p.id === it.repeat);
    const mode = it.mode ?? "flexible", rule = preset?.rule(opts.today);
    const dayAnchor = "day" in it && typeof it.day === "number" ? shiftDate(anchorFor({ freq: "weekly", interval: 1 }, "flexible", opts.today), (it.day + 6) % 7) : null;
    const schedule: ListSchedule | null = rule ? { rule, anchor: dayAnchor ?? anchorFor(rule, mode, opts.today), mode, since: opts.today } : null;
    items.push({ id: uuid(), listId, sectionId, blockId, title: it.title, notes: null, position: ii, priority: null, dueDate: null, completedAt: null, completedOn: null, schedule,
      fieldValues: it.fields ?? {}, linkKind: null, linkId: null, createdAt: stamp, updatedAt: stamp });
  });
  if (st.rootItems) addItems(st.rootItems, null, block(null, "checklist", {}, 0));
  st.sections.forEach((sec, si) => {
    const sid = uuid(); sections.push({ id: sid, listId, title: sec.title, ...(sec.description ? { description: sec.description } : {}), icon: sec.icon ?? null, accent: null, position: si, collapsed: false });
    let pos = 0;
    if (sec.items) addItems(sec.items, sid, block(sid, "checklist", {}, pos++));
    for (const b of sec.blocks ?? []) {
      if (b.kind === "checklist") addItems(b.items, sid, block(sid, "checklist", { title: b.title }, pos++));
      else if (b.kind === "note") block(sid, "note", { title: b.title, doc: b.doc, text: "" }, pos++, b.width);
      else if (b.kind === "card") block(sid, "card", starterCard(b), pos++, b.width ?? presetOf(b.preset).width);
      else if (b.kind === "images") block(sid, "images", { title: b.title, images: [] }, pos++, b.width);
      else if (b.kind === "link") block(sid, "link", { url: "" }, pos++, b.width ?? "half");
      else block(sid, "heading", { text: b.text, style: b.style ?? "title" }, pos++);
    }
  });
  // On a database without blocks, items stay plain list items (the original Lists shape).
  if (!snap.blocksReady) for (const it of items) it.blockId = undefined;
  return insertBundle({ list, sections, items, blocks });
}

export async function copyList(listId:string,opts:{title:string;isTemplate:boolean;today:string}){const list=snap.lists.find(l=>l.id===listId);if(!list)return null;const bundle:ListBundle={list,sections:snap.sections.filter(s=>s.listId===listId),items:snap.items.filter(i=>i.listId===listId),blocks:snap.blocks.filter(b=>b.listId===listId)};const next=copyBundle(bundle,opts);next.list.position=snap.lists.length;return insertBundle(next);}
