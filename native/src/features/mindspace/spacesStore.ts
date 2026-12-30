import {useEffect,useSyncExternalStore} from 'react';
import {Alert,AppState} from 'react-native';
import {canMovePage,copyBundle,folderFromRow,itemFromRow,listFromRow,pageDepth,pageFromRow,pageOf,pageSubtree,pageTree,PAGE_DEPTH,sectionFromRow,starterCard,starters,type ListBundle,type MuseList,type ListSection,type ListItem,type ListPreset,type SpaceFolder,type SpacePage,type StarterItem} from '@/lib/lists/model';
import {blankData,capture,instantiate,spaceTemplateFromRow,standalone,templateHeight,type SpaceTemplate,type TemplateKind} from '@/lib/lists/templates';
import {blockKinds,blockFromRow,presetOf,templateFromRow,type BlockKind,type BlockData,type BlockWidth,type CardTemplate,type ListBlock} from '@/lib/lists/blocks';
import {anchorFor,periodFor,schedulePresets,type ListSchedule,type ListEvent} from '@/lib/lists/schedule';
import {blockOfItem,isVirtualId} from '@/lib/lists/areas';
import {shiftDate} from '@/lib/dates';
import {supabase} from '@native/lib/supabase';
import {PREVIEW} from '@native/data/preview';
import {sampleMode} from '@native/data/previewMode';
import {useProfile} from '@native/data/session';
import {currentProfile} from '@native/data/stores';
// Blocks newer than this app are left out entirely, so a reorder or edit here can never rewrite them as notes.
const knownKind=(r:Record<string,unknown>)=>(blockKinds as readonly string[]).includes(String(r.kind));

type Snap={owner:string;loaded:boolean;busy:boolean;error:string;lists:MuseList[];sections:ListSection[];items:ListItem[];events:ListEvent[];blocks:ListBlock[];blocksReady:boolean;/** My card templates (any space). */cardTemplates:CardTemplate[];templatesReady:boolean;/** Spaces 2.0: pages, folders, and my section and page templates. */pages:SpacePage[];folders:SpaceFolder[];pagesReady:boolean;spaceTemplates:SpaceTemplate[];spaceTemplatesReady:boolean};
const blank=(owner:string):Snap=>({owner,loaded:false,busy:false,error:'',lists:[],sections:[],items:[],events:[],blocks:[],blocksReady:true,cardTemplates:[],templatesReady:true,pages:[],folders:[],pagesReady:true,spaceTemplates:[],spaceTemplatesReady:true});
let snap=blank(''),readEpoch=0,queue=Promise.resolve(),commandOwner:string|null=null;const listeners=new Set<()=>void>();
const emit=(patch:Partial<Snap>)=>{snap={...snap,...patch};listeners.forEach(l=>l());},uuid=()=>crypto.randomUUID(),now=()=>new Date().toISOString(),db=supabase;
const eventFromRow=(r:Record<string,unknown>):ListEvent=>({id:String(r.id),itemId:String(r.item_id),listId:String(r.list_id),kind:r.kind as ListEvent['kind'],periodStart:String(r.period_start),periodEnd:String(r.period_end),movedTo:r.moved_to as string|undefined,occurredOn:r.occurred_on as string|undefined,recordedAt:String(r.recorded_at),source:(r.source as ListEvent['source'])??'list'});
const listRow=(l:MuseList)=>({user_id:commandOwner??snap.owner,id:l.id,title:l.title.trim(),description:l.description,icon:l.icon,accent:l.accent,preset:l.preset,is_template:l.isTemplate,pinned:l.pinned,archived_at:l.archivedAt,start_date:l.startDate,end_date:l.endDate,fields:l.fields,table_view:l.tableView,section_columns:l.columns,item_group:l.itemGroup,item_sort:l.itemSort,show_in_daily:l.showInDaily,show_in_agenda:l.showInAgenda,aspiration_id:l.aspirationId,position:l.position,...(l.cover!==undefined?{cover:l.cover}:{}),...(l.paint!==undefined?{paint:l.paint}:{}),...(l.sectionTiles!==undefined?{section_tiles:l.sectionTiles}:{}),...(l.folderId!==undefined?{folder_id:l.folderId}:{}),...(l.homeTitle!==undefined?{home_title:l.homeTitle?.trim()||null}:{}),...(l.scene!==undefined?{scene:l.scene}:{})});
const sectionRow=(s:ListSection)=>({user_id:commandOwner??snap.owner,id:s.id,list_id:s.listId,...(s.pageId!==undefined?{page_id:s.pageId}:{}),title:s.title,...(s.description!==undefined?{description:s.description??null}:{}),icon:s.icon,accent:s.accent,position:s.position,collapsed:s.collapsed});
const itemRow=(i:ListItem)=>({user_id:commandOwner??snap.owner,id:i.id,list_id:i.listId,section_id:i.sectionId,title:i.title,notes:i.notes,position:i.position,priority:i.priority,due_date:i.dueDate,completed_at:i.completedAt,completed_on:i.completedOn,schedule:i.schedule,field_values:i.fieldValues,link_kind:i.linkKind,link_id:i.linkId,...(i.blockId!==undefined?{block_id:i.blockId}:{}),...(i.pageId!==undefined?{page_id:i.pageId}:{})});
const blockRow=(b:ListBlock)=>({user_id:commandOwner??snap.owner,id:b.id,list_id:b.listId,...(b.pageId!==undefined?{page_id:b.pageId}:{}),section_id:b.sectionId,...(b.sourceId?{source_block_id:b.sourceId}:{}),kind:b.kind,position:b.position,width:b.width,data:b.data});
/** Originals before their mirrors, so a copied mirror's original exists when it's written. */
const mirrorsLast=(bs:ListBlock[])=>[...bs.filter(b=>b.kind!=='mirror'),...bs.filter(b=>b.kind==='mirror')];
const pageRow=(p:SpacePage)=>({user_id:commandOwner??snap.owner,id:p.id,list_id:p.listId,parent_id:p.parentId,title:p.title.trim().slice(0,120)||'Untitled page',icon:p.icon,description:p.description?.trim()||null,cover:p.cover,paint:p.paint,position:p.position});
const folderRow=(f:SpaceFolder)=>({user_id:commandOwner??snap.owner,id:f.id,title:f.title.trim().slice(0,80)||'Folder',icon:f.icon,paint:f.paint,...(f.cover!==undefined?{cover:f.cover}:{}),...(f.scene!==undefined?{scene:f.scene}:{}),position:f.position});
/** New content on a page records which page (only once the database knows about pages). */
const onPage=(page:string|null)=>snap.pagesReady?{pageId:page}:{};
const pageOfSection=(sectionId:string|null,fallback:string|null)=>sectionId?pageOf(snap.sections.find(x=>x.id===sectionId)??{}):fallback;
const commit=(patch:Partial<Snap>)=>{if(commandOwner===snap.owner)emit(patch);};
async function ack(run:()=>PromiseLike<{error:unknown}>){if(commandOwner!==currentProfile().id)throw Error('Account changed');if(PREVIEW)return;const {error}=await run();if(error)throw error;}
export async function loadSpaces(){const owner=currentProfile().id;if(snap.owner!==owner){readEpoch++;snap=blank(owner);emit({});}if(snap.busy)return;const epoch=++readEpoch;if(PREVIEW){const seed=!snap.loaded&&sampleMode==='populated';emit({loaded:true,error:''});if(seed){for(const [starterId,title] of [['makeover','Sample · Apartment Glow Up'],['home','Sample · Home Reset'],['trip','Sample · Weekend away']])await createList({starterId,title,today:new Date().toISOString().slice(0,10)});const demo=snap.blocks.map((b,i)=>{if(b.kind!=='card'||i%4===0)return b;const d=b.data as import('@/lib/lists/blocks').CardData;const values:Record<string,string>={from:'LAX',to:'SFO',fromPlace:'Los Angeles',toPlace:'San Francisco',date:new Date().toISOString().slice(0,10),departs:'09:30',arrives:'11:00',carrier:'Sample flight',address:'Sample · Ocean Avenue',checkin:new Date().toISOString().slice(0,10),checkout:shiftDate(new Date().toISOString().slice(0,10),3),width:'60 in',height:'30 in',depth:'24 in',price:'85',status:'Considering',notes:'Sample details for testing.'};return {...b,data:{...d,title:'Sample · '+(d.preset==='measurement'?'Desk dimensions':d.preset==='shopping'?'Reading lamp':d.preset==='stay'?'Seaside stay':'Weekend plans'),fields:d.fields.map(f=>({...f,value:values[f.id]??f.value}))}};});emit({blocks:demo});const first=snap.lists[0];if(first){await copyList(first.id,{title:'Sample · Room planning template',isTemplate:true,today:new Date().toISOString().slice(0,10)});const archived=await copyList(first.id,{title:'Sample · Last season',isTemplate:false,today:new Date().toISOString().slice(0,10)});const old=snap.lists.find(l=>l.id===archived);if(old)await saveList({...old,archivedAt:now()});const item=snap.items.find(i=>i.listId===first.id);if(item)await updateItem(item.id,{completedAt:now(),completedOn:new Date().toISOString().slice(0,10)});}await seedPages();}return;}
 try{const [l,s,i,e,b,t,pg,fo,st]=await Promise.all([db().from('lists').select('*').order('position'),db().from('list_sections').select('*').order('position'),db().from('list_items').select('*').order('position'),db().from('list_item_events').select('*').gte('period_end',shiftDate(new Date().toISOString().slice(0,10),-800)).order('period_start',{ascending:false}).limit(5000),db().from('list_blocks').select('*').order('position'),db().from('list_card_templates').select('*').order('position'),db().from('space_pages').select('*').order('position'),db().from('space_folders').select('*').order('position'),db().from('space_templates').select('*').order('position')]);const real=(e:{code?:string}|null)=>e&&!['PGRST205','42P01'].includes(String(e.code))?e:null;const error=l.error??s.error??i.error??e.error??real(b.error)??real(pg.error)??real(fo.error);if(error)throw error;if(snap.owner===owner&&epoch===readEpoch)emit({loaded:true,error:'',lists:(l.data??[]).map(listFromRow),sections:(s.data??[]).map(sectionFromRow),items:(i.data??[]).map(itemFromRow),events:(e.data??[]).map(eventFromRow),blocks:(b.data??[]).filter(knownKind).map(blockFromRow),blocksReady:!b.error,cardTemplates:(t.data??[]).map(r=>templateFromRow(r as Record<string,unknown>)),templatesReady:!t.error,pages:(pg.data??[]).map(r=>pageFromRow(r as Record<string,unknown>)),folders:(fo.data??[]).map(r=>folderFromRow(r as Record<string,unknown>)),pagesReady:!pg.error&&!fo.error,spaceTemplates:(st.data??[]).map(r=>spaceTemplateFromRow(r as Record<string,unknown>)),spaceTemplatesReady:!st.error});}catch{if(snap.owner===owner&&epoch===readEpoch)emit({error:'Your spaces couldn’t load. Check your connection and retry.'});}}
async function command(run:()=>Promise<void>):Promise<boolean>{const owner=currentProfile().id;let ok=false;queue=queue.then(async()=>{if(snap.owner!==owner||!snap.loaded||snap.error)return;readEpoch++;emit({busy:true});commandOwner=owner;try{await run();ok=snap.owner===owner;}catch{if(snap.owner===owner)emit({error:'That change was not confirmed saved. Refresh your spaces and try again.'});}finally{if(snap.owner===owner)emit({busy:false});commandOwner=null;}});await queue;return ok&&snap.owner===owner;}
export function useSpaces(){const profile=useProfile();const s=useSyncExternalStore(l=>{listeners.add(l);return()=>{listeners.delete(l);};},()=>snap);useEffect(()=>{void loadSpaces();const sub=AppState.addEventListener('change',v=>{if(v==='active')void loadSpaces();});return()=>sub.remove();},[profile.id]);return s.owner===profile.id?s:blank(profile.id);}
export const spacesSnapshot=()=>snap;
export async function saveList(l:MuseList){return command(async()=>{await ack(()=>db().from('lists').upsert(listRow(l) as never));commit({lists:[...snap.lists.filter(x=>x.id!==l.id),l]});});}
export async function saveSection(s:ListSection){return command(async()=>{await ack(()=>db().from('list_sections').upsert(sectionRow(s)));commit({sections:[...snap.sections.filter(x=>x.id!==s.id),s]});});}
export async function saveBlock(b:ListBlock){return command(async()=>{if(!snap.blocksReady)throw Error('Blocks unavailable');const fresh=!snap.blocks.some(x=>x.id===b.id),page=pageOfSection(b.sectionId,pageOf(b));if(fresh){if(b.kind!=='checklist')await ensureChecklistNow(b.listId,b.sectionId,page);const area=areaOf(b.listId,b.sectionId,page);b={...b,...onPage(page),position:Math.max(b.position,area.length?area[area.length-1].position+1:0)};}await ack(()=>db().from('list_blocks').upsert(blockRow(b) as never));commit({blocks:[...snap.blocks.filter(x=>x.id!==b.id),b]});});}
export async function updateItem(id:string,patch:Partial<ListItem>){return command(async()=>{const old=snap.items.find(i=>i.id===id);if(!old)return;const item={...old,...patch,updatedAt:now()};await ack(()=>db().from('list_items').update(itemRow(item) as never).eq('id',id));commit({items:snap.items.map(i=>i.id===id?item:i)});});}
export async function addItem(listId:string,sectionId:string|null,title:string,blockId?:string,page:string|null=null){let result:string|null=null;const ok=await command(async()=>{const stamp=now(),pg=pageOfSection(sectionId,page),item:ListItem={id:uuid(),listId,...onPage(pg),sectionId,...(snap.blocksReady?{blockId:blockId??null}:{}),title:title.trim().slice(0,300),notes:null,position:snap.items.filter(i=>i.listId===listId&&i.sectionId===sectionId&&(sectionId||pageOf(i)===pg)).length,priority:null,dueDate:null,completedAt:null,completedOn:null,schedule:null,fieldValues:{},linkKind:null,linkId:null,createdAt:stamp,updatedAt:stamp};if(!item.title)return;await ack(()=>db().from('list_items').insert(itemRow(item) as never));commit({items:[...snap.items,item]});result=item.id;});return ok?result:null;}
export async function deleteItem(id:string){return command(async()=>{await ack(()=>db().from('list_items').delete().eq('id',id));commit({items:snap.items.filter(i=>i.id!==id),events:snap.events.filter(e=>e.itemId!==id)});});}
export async function deleteList(id:string){return command(async()=>{await ack(()=>db().from('lists').delete().eq('id',id));commit({lists:snap.lists.filter(l=>l.id!==id),sections:snap.sections.filter(s=>s.listId!==id),items:snap.items.filter(i=>i.listId!==id),blocks:snap.blocks.filter(b=>b.listId!==id),events:snap.events.filter(e=>e.listId!==id),pages:snap.pages.filter(p=>p.listId!==id)});});}
export async function deleteSection(id:string){return command(async()=>{await ack(()=>db().from('list_sections').delete().eq('id',id));commit({sections:snap.sections.filter(s=>s.id!==id),items:snap.items.map(i=>i.sectionId===id?{...i,sectionId:null}:i),blocks:snap.blocks.map(b=>b.sectionId===id?{...b,sectionId:null}:b)});});}
export async function deleteBlock(id:string){return command(async()=>{const cur=snap.blocks.find(b=>b.id===id);if(!cur)return;const listBlocks=snap.blocks.filter(b=>b.listId===cur.listId),affected=cur.kind!=='checklist'?[]:snap.items.filter(i=>i.listId===cur.listId&&blockOfItem(i,listBlocks)===id).map(i=>i.id);if(affected.length)await ack(()=>db().from('list_items').delete().in('id',affected));await ack(()=>db().from('list_blocks').delete().eq('id',id));commit({blocks:snap.blocks.filter(b=>b.id!==id&&b.sourceId!==id),items:snap.items.filter(i=>!affected.includes(i.id)),events:snap.events.filter(e=>!affected.includes(e.itemId))});});}
export async function recordEvent(item:ListItem,today:string,kind:ListEvent['kind'],movedTo?:string){return command(async()=>{if(!item.schedule)return;const period=periodFor(item.schedule,today);if(!period||today<period.start)return;const full:ListEvent={id:uuid(),itemId:item.id,listId:item.listId,kind,periodStart:period.start,periodEnd:period.end,...(movedTo?{movedTo}:{}),occurredOn:today,recordedAt:now(),source:'list'};await ack(()=>db().from('list_item_events').upsert({user_id:commandOwner!,id:full.id,item_id:full.itemId,list_id:full.listId,kind,period_start:period.start,period_end:period.end,moved_to:movedTo??null,occurred_on:today,source:'list'},{onConflict:'item_id,period_start,kind'}));commit({events:[full,...snap.events.filter(e=>!(e.itemId===item.id&&e.periodStart===period.start&&e.kind===kind))]});});}
export async function clearEvent(item:ListItem,today:string,kind:ListEvent['kind']){return command(async()=>{if(!item.schedule)return;const period=periodFor(item.schedule,today);if(!period)return;await ack(()=>db().from('list_item_events').delete().eq('item_id',item.id).eq('period_start',period.start).eq('kind',kind));commit({events:snap.events.filter(e=>!(e.itemId===item.id&&e.periodStart===period.start&&e.kind===kind))});});}
export async function toggleItem(item:ListItem,today:string){const latest=snap.items.find(i=>i.id===item.id);if(!latest)return false;if(!latest.schedule)return updateItem(item.id,{completedAt:latest.completedAt?null:now(),completedOn:latest.completedAt?null:today});const p=periodFor(latest.schedule,today);if(!p||today<p.start)return false;const own=snap.events.filter(e=>e.itemId===item.id&&e.periodStart===p.start);if(own.some(e=>e.kind==='completed'))return clearEvent(latest,today,'completed');if(own.some(e=>e.kind==='skipped')&&!await clearEvent(latest,today,'skipped'))return false;return recordEvent(latest,today,'completed');}
async function insertBundle(bundle:ListBundle){let result:string|null=null;const ok=await command(async()=>{const b=bundle;await ack(()=>db().from('lists').insert(listRow(b.list) as never));const pages=snap.pagesReady&&b.pages?.length?pageTree(b.pages,b.list.id).map(x=>x.page):[];if(pages.length)await insertPages(pages);if(b.sections.length)await ack(()=>db().from('list_sections').insert(b.sections.map(sectionRow)));if(b.blocks.length&&snap.blocksReady)await ack(()=>db().from('list_blocks').insert(mirrorsLast(b.blocks).map(blockRow) as never));if(b.items.length)await ack(()=>db().from('list_items').insert(b.items.map(itemRow) as never));commit({lists:[...snap.lists,b.list],sections:[...snap.sections,...b.sections],items:[...snap.items,...b.items],blocks:[...snap.blocks,...b.blocks],pages:[...snap.pages,...pages]});result=b.list.id;});return ok?result:null;}

export async function createList(opts: { starterId: string; title?: string; preset?: ListPreset; today: string }) {
  const st = starters.find((x) => x.id === opts.starterId) ?? starters[0], listId = uuid(), stamp = now();
  const list: MuseList = { id: listId, title: (opts.title?.trim() || st.title).slice(0, 120), description: st.id === "blank" ? null : st.description, icon: st.icon, accent: st.accent,
    preset: opts.preset ?? st.preset, isTemplate: false, pinned: false, archivedAt: null, startDate: null, endDate: null, fields: st.fields ?? [], tableView: false, columns: st.columns ?? 0, itemGroup: "section", itemSort: "manual",
    showInDaily: false, showInAgenda: false, aspirationId: null, position: snap.lists.length, createdAt: stamp, updatedAt: stamp,
    // the newer columns (cover, colour paint, section tiles) when this database has them: the local sample always does
    ...(PREVIEW || snap.lists.some((l) => l.cover !== undefined) ? { cover: null } : {}), ...(PREVIEW || snap.lists.some((l) => l.paint !== undefined) ? { paint: null } : {}), ...(PREVIEW || snap.lists.some((l) => l.sectionTiles !== undefined) ? { sectionTiles: null } : {}),
    ...(snap.pagesReady ? { folderId: null, homeTitle: null } : {}), ...(PREVIEW || snap.lists.some((l) => l.scene !== undefined) ? { scene: null } : {}) };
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
  if (snap.pagesReady) { for (const x of sections) x.pageId = null; for (const x of blocks) x.pageId = null; for (const x of items) x.pageId = null; }
  return insertBundle({ list, sections, items, blocks });
}

export async function copyList(listId:string,opts:{title:string;isTemplate:boolean;today:string}){const list=snap.lists.find(l=>l.id===listId);if(!list)return null;const bundle:ListBundle={list,sections:snap.sections.filter(s=>s.listId===listId),items:snap.items.filter(i=>i.listId===listId),blocks:snap.blocks.filter(b=>b.listId===listId),pages:snap.pages.filter(p=>p.listId===listId)};
 // Making or using a template: a mirror of a card in another space becomes its own card, so nothing stays live-linked.
 if(opts.isTemplate||list.isTemplate)bundle.blocks=standalone(bundle.blocks,snap.blocks);const next=copyBundle(bundle,opts);next.list.position=snap.lists.length;return insertBundle(next);}


const sectionsOn=(listId:string,page:string|null)=>snap.sections.filter(x=>x.listId===listId&&pageOf(x)===page).sort((a,b)=>a.position-b.position);
/* Ordering (ListsStore moveSection / moveBlockBy and the library's order): one step up or down, renumbered and saved together. */
export async function moveSection(id:string,by:-1|1){return command(async()=>{const cur=snap.sections.find(x=>x.id===id);if(!cur)return;const sibs=sectionsOn(cur.listId,pageOf(cur)),i=sibs.findIndex(x=>x.id===id),j=i+by;if(j<0||j>=sibs.length)return;[sibs[i],sibs[j]]=[sibs[j],sibs[i]];const re=sibs.map((x,k)=>({...x,position:k}));await ack(()=>db().from('list_sections').upsert(re.map(sectionRow)));commit({sections:snap.sections.map(x=>re.find(r=>r.id===x.id)??x)});});}
export async function moveBlockBy(id:string,by:-1|1){return command(async()=>{const cur=snap.blocks.find(b=>b.id===id);if(!cur)return;const area=areaOf(cur.listId,cur.sectionId,pageOf(cur)),i=area.findIndex(b=>b.id===id),j=i+by;if(j<0||j>=area.length)return;[area[i],area[j]]=[area[j],area[i]];const re=area.map((x,k)=>({...x,position:k}));await ack(()=>db().from('list_blocks').upsert(re.map(blockRow) as never));commit({blocks:snap.blocks.map(x=>re.find(r=>r.id===x.id)??x)});});}
export async function moveList(id:string,by:-1|1){return command(async()=>{const cur=snap.lists.find(l=>l.id===id);if(!cur)return;const sibs=snap.lists.filter(l=>l.isTemplate===cur.isTemplate&&!!l.archivedAt===!!cur.archivedAt).sort((a,b)=>a.position-b.position),i=sibs.findIndex(l=>l.id===id),j=i+by;if(j<0||j>=sibs.length)return;[sibs[i],sibs[j]]=[sibs[j],sibs[i]];const re=sibs.map((x,k)=>({...x,position:k}));await ack(()=>db().from('lists').upsert(re.map(listRow) as never));commit({lists:snap.lists.map(x=>re.find(r=>r.id===x.id)??x)});});}

/* Card templates (Spaces → My templates, usable in any space). Editing or deleting one never changes cards already made. */
export type TemplateStructure=Pick<CardTemplate,'preset'|'icon'|'fields'|'display'|'preview'|'aside'|'look'|'parts'>;
const templateRow=(t:CardTemplate)=>({user_id:commandOwner??snap.owner,id:t.id,name:t.name.trim().slice(0,80)||'Card',preset:t.preset,icon:t.icon,fields:t.fields,display:{...(t.parts?.length?{parts:t.parts}:{}),mode:t.display,preview:t.preview,...(t.aside?{aside:t.aside}:{}),...(t.look?{look:t.look}:{})},position:t.position,updated_at:t.updatedAt});
export async function createCardTemplate(name:string,structure:TemplateStructure){let id:string|null=null;const ok=await command(async()=>{if(!snap.templatesReady)throw Error('templates unavailable');const stamp=now(),t:CardTemplate={id:uuid(),name:name.trim().slice(0,80)||'Card',...structure,position:snap.cardTemplates.length,createdAt:stamp,updatedAt:stamp};await ack(()=>db().from('list_card_templates').insert(templateRow(t) as never));commit({cardTemplates:[...snap.cardTemplates,t]});id=t.id;});return ok?id:null;}
export async function updateCardTemplate(id:string,patch:Partial<Omit<CardTemplate,'id'>>){return command(async()=>{const cur=snap.cardTemplates.find(t=>t.id===id);if(!cur)return;const next={...cur,...patch,updatedAt:now()};await ack(()=>db().from('list_card_templates').update(templateRow(next) as never).eq('id',id));commit({cardTemplates:snap.cardTemplates.map(t=>t.id===id?next:t)});});}
export async function deleteCardTemplate(id:string){return command(async()=>{await ack(()=>db().from('list_card_templates').delete().eq('id',id));commit({cardTemplates:snap.cardTemplates.filter(t=>t.id!==id)});});}
/** Undo one recorded period (ListsStore.removeEvent): History's Undo. */
export async function removeEvent(itemId:string,periodStart:string,kind:ListEvent['kind']){return command(async()=>{await ack(()=>db().from('list_item_events').delete().eq('item_id',itemId).eq('period_start',periodStart).eq('kind',kind));commit({events:snap.events.filter(e=>!(e.itemId===itemId&&e.periodStart===periodStart&&e.kind===kind))});});}
/** ListsStore.duplicateSection: a copy right after the original, "Duplicate structure" (blank cards/notes, no items) or "with content" (ticks and history start fresh). */
export async function duplicateSection(sectionId:string,withContent:boolean,today:string){return command(async()=>{
 const src=snap.sections.find(x=>x.id===sectionId);if(!src)return;
 const sibs=sectionsOn(src.listId,pageOf(src)),at=sibs.findIndex(x=>x.id===sectionId)+1;
 const stamp=now(),copy:ListSection={...src,id:uuid(),title:`${src.title} copy`.slice(0,80),collapsed:false,position:at};
 const shifted=sibs.slice(at).map((x,k)=>({...x,position:at+1+k}));
 const srcBlocks=snap.blocks.filter(b=>b.listId===src.listId&&b.sectionId===sectionId).sort((a,b)=>a.position-b.position||a.createdAt.localeCompare(b.createdAt)),ids=new Map(srcBlocks.map(b=>[b.id,uuid()]));
 const blank=(b:ListBlock):BlockData=>withContent?structuredClone(b.data):blankData(b);
 const blocks:ListBlock[]=srcBlocks.map(b=>({...b,id:ids.get(b.id)!,...(b.sourceId?{sourceId:ids.get(b.sourceId)??b.sourceId}:{}),...(src.pageId!==undefined?{pageId:pageOf(src)}:{}),sectionId:copy.id,data:blank(b),createdAt:stamp,updatedAt:stamp}));
 const listBlocks=snap.blocks.filter(b=>b.listId===src.listId);
 const items:ListItem[]=!withContent?[]:snap.items.filter(i=>i.listId===src.listId&&i.sectionId===sectionId).map(i=>{const shown=blockOfItem(i,listBlocks);return {...i,id:uuid(),...(src.pageId!==undefined?{pageId:pageOf(src)}:{}),sectionId:copy.id,...(i.blockId!==undefined||ids.has(shown)?{blockId:ids.get(shown)??null}:{}),completedAt:null,completedOn:null,linkKind:null,linkId:null,schedule:i.schedule?{...i.schedule,anchor:today,since:today}:null,createdAt:stamp,updatedAt:stamp};});
 if(shifted.length)await ack(()=>db().from('list_sections').upsert(shifted.map(sectionRow)));
 await ack(()=>db().from('list_sections').insert(sectionRow(copy)));
 if(blocks.length)await ack(()=>db().from('list_blocks').insert(mirrorsLast(blocks).map(blockRow) as never));
 if(items.length)await ack(()=>db().from('list_items').insert(items.map(itemRow) as never));
 commit({sections:[...snap.sections.map(x=>shifted.find(y=>y.id===x.id)??x),copy],blocks:[...snap.blocks,...blocks],items:[...snap.items,...items]});
});}
/** ListsStore.resetChecklist: untick every one-off item (repeating items keep their history). */
export async function resetChecklist(listId:string){return command(async()=>{const ids=snap.items.filter(i=>i.listId===listId&&!i.schedule&&i.completedAt).map(i=>i.id);if(!ids.length)return;await ack(()=>db().from('list_items').update({completed_at:null,completed_on:null} as never).in('id',ids));commit({items:snap.items.map(i=>ids.includes(i.id)?{...i,completedAt:null,completedOn:null}:i)});});}
/** The blocks of one area: a section, or the top area of a page (null = main page). */
const areaOf=(listId:string,sectionId:string|null,page:string|null=null)=>snap.blocks.filter(b=>b.listId===listId&&b.sectionId===sectionId&&(sectionId!==null||pageOf(b)===page)).sort((a,b)=>a.position-b.position||a.createdAt.localeCompare(b.createdAt));
/** Older loose items get a real checklist first, so the order on screen holds (ListsStore.ensureChecklist). Runs inside a command. */
async function ensureChecklistNow(listId:string,sectionId:string|null,page:string|null,always=false):Promise<string|null>{
 page=pageOfSection(sectionId,page);const area=areaOf(listId,sectionId,page),existing=area.find(b=>b.kind==='checklist');if(existing)return existing.id;
 const loose=snap.items.filter(i=>i.listId===listId&&i.sectionId===sectionId&&(sectionId!==null||pageOf(i)===page));if(!loose.length&&!always)return null;
 const stamp=now(),b:ListBlock={id:uuid(),listId,...onPage(page),sectionId,kind:'checklist',position:0,width:'full',data:{},createdAt:stamp,updatedAt:stamp},re=[b,...area].map((x,k)=>({...x,position:k}));
 await ack(()=>db().from('list_blocks').upsert(mirrorsLast(re).map(blockRow) as never));
 if(loose.length)await ack(()=>db().from('list_items').update({block_id:b.id} as never).in('id',loose.map(i=>i.id)));
 commit({blocks:[...snap.blocks.filter(x=>!re.some(r=>r.id===x.id)),...re],items:snap.items.map(i=>loose.some(l=>l.id===i.id)?{...i,blockId:b.id}:i)});return b.id;
}
/** A real block id for something on screen: a virtual checklist (older loose items) becomes real first. */
export async function realBlockId(id:string,listId:string,sectionId:string|null,page:string|null=null){if(!isVirtualId(id))return id;let out:string|null=null;await command(async()=>{out=await ensureChecklistNow(listId,sectionId,page,true);});return out;}
/** Change part of a block's data on top of whatever is saved now, so a header change never drops words typed elsewhere. */
export async function patchBlock(id:string,patch:Record<string,unknown>){return command(async()=>{const cur=snap.blocks.find(b=>b.id===id);if(!cur)return;const next={...cur,data:{...cur.data,...patch} as BlockData,updatedAt:now()};await ack(()=>db().from('list_blocks').update({data:next.data,width:next.width} as never).eq('id',id));commit({blocks:snap.blocks.map(b=>b.id===id?next:b)});});}
/** ListsStore.duplicateBlock: a copy (with its details) right after the original. Checklists are not duplicated; duplicating a mirror makes an independent card from its original. */
export async function duplicateBlock(id:string){return command(async()=>{const cur=snap.blocks.find(b=>b.id===id);if(!cur||cur.kind==='checklist')return;const src=cur.kind==='mirror'?snap.blocks.find(b=>b.id===cur.sourceId&&b.kind==='card'):cur;if(!src)return;
 const area=areaOf(cur.listId,cur.sectionId,pageOf(cur)),at=area.findIndex(b=>b.id===id)+1,stamp=now();
 const {sourceId:_source,...rest}=cur;const copy:ListBlock={...rest,kind:src.kind,id:uuid(),data:structuredClone(src.data),position:at,createdAt:stamp,updatedAt:stamp};const re=[...area.slice(0,at),copy,...area.slice(at)].map((b,k)=>({...b,position:k}));
 await ack(()=>db().from('list_blocks').upsert(mirrorsLast(re).map(blockRow) as never));commit({blocks:[...snap.blocks.filter(b=>!re.some(r=>r.id===b.id)),...re]});});}
/** ListsStore.moveBlock to the end of another area ("Move to section…"), on this page or another; a checklist's items travel with it. */
export async function moveBlockTo(id:string,sectionId:string|null,toPage?:string|null){return command(async()=>{const cur=snap.blocks.find(b=>b.id===id);if(!cur)return;const page=pageOfSection(sectionId,toPage===undefined?pageOf(cur):toPage);if(cur.sectionId===sectionId&&page===pageOf(cur))return;
 await ensureChecklistNow(cur.listId,sectionId,page);
 const listBlocks=snap.blocks.filter(b=>b.listId===cur.listId),carried=cur.kind==='checklist'?snap.items.filter(i=>i.listId===cur.listId&&blockOfItem(i,listBlocks)===id):[];
 const from=areaOf(cur.listId,cur.sectionId,pageOf(cur)).filter(b=>b.id!==id).map((b,k)=>({...b,position:k})),to=[...areaOf(cur.listId,sectionId,page),{...cur,...onPage(page),sectionId}].map((b,k)=>({...b,position:k}));const re=[...from,...to];
 await ack(()=>db().from('list_blocks').upsert(re.map(blockRow) as never));
 if(carried.length)await ack(()=>db().from('list_items').update({section_id:sectionId,block_id:id,...(snap.pagesReady?{page_id:page}:{})} as never).in('id',carried.map(i=>i.id)));
 commit({blocks:snap.blocks.map(b=>re.find(r=>r.id===b.id)??b),items:snap.items.map(i=>carried.some(c=>c.id===i.id)?{...i,...onPage(page),sectionId,blockId:id}:i)});});}
/** Show a card in another place: a mirror (same record; edits anywhere show everywhere). A mirror of a mirror shows its original. */
export async function addMirror(sourceId:string,listId:string,sectionId:string|null,page:string|null){let src=snap.blocks.find(b=>b.id===sourceId);if(src?.kind==='mirror')src=snap.blocks.find(b=>b.id===src!.sourceId);if(!src||src.kind!=='card')return false;const stamp=now();return saveBlock({id:uuid(),listId,...onPage(page),sectionId,sourceId:src.id,kind:'mirror',position:0,width:src.width,data:{},createdAt:stamp,updatedAt:stamp});}

/* ---------- Spaces 2.0: pages (ListsStore.ts) ---------- */

const siblingPages=(listId:string,parentId:string|null)=>snap.pages.filter(p=>p.listId===listId&&p.parentId===parentId).sort((a,b)=>a.position-b.position||a.createdAt.localeCompare(b.createdAt));
const say=(message:string)=>Alert.alert('Spaces',message);
/** Why the last page or template request was declined, in words (read once). */
/**
 * New pages, then what the database decided about sharing them: a page added to a space with a live link starts left out
 * of it. A copy of a left-out page stays left out. Other saves never send the flag. Runs inside a command; edits `pages` in place.
 */
async function insertPages(pages:SpacePage[]){if(commandOwner!==currentProfile().id)throw Error('Account changed');if(PREVIEW)return;
 const {data,error}=await db().from('space_pages').insert(pages.map(p=>({...pageRow(p),...(p.shareHidden?{share_hidden:true}:{})})) as never).select('*');if(error)throw error;
 for(const r of (data??[]) as {id:string;share_hidden?:boolean}[]){const p=pages.find(x=>x.id===r.id);if(p&&typeof r.share_hidden==='boolean')p.shareHidden=r.share_hidden;}}
/** A new, empty page at the end of `parentId`'s pages (null = top level). */
export async function addPage(listId:string,parentId:string|null,title:string,extra:Partial<Pick<SpacePage,'icon'|'description'>>={}){
 if(parentId&&pageDepth(snap.pages,parentId)>=PAGE_DEPTH){say('Pages can nest up to five levels.');return null;}
 let id:string|null=null;const ok=await command(async()=>{if(!snap.pagesReady)throw Error('pages unavailable');const stamp=now(),p:SpacePage={id:uuid(),listId,parentId,title:title.trim().slice(0,120)||'Untitled page',icon:extra.icon??null,description:extra.description??null,cover:null,paint:null,position:siblingPages(listId,parentId).length,createdAt:stamp,updatedAt:stamp};await insertPages([p]);commit({pages:[...snap.pages,p]});id=p.id;});return ok?id:null;}
export async function updatePage(id:string,patch:Partial<Pick<SpacePage,'title'|'icon'|'description'|'cover'|'paint'|'shareHidden'>>){return command(async()=>{const cur=snap.pages.find(p=>p.id===id);if(!cur)return;const next={...cur,...patch,updatedAt:now()};await ack(()=>db().from('space_pages').update({...pageRow(next),...(patch.shareHidden!==undefined?{share_hidden:patch.shareHidden}:{})} as never).eq('id',id));commit({pages:snap.pages.map(p=>p.id===id?next:p)});});}
/** Move a page under another page (or to the top level) at an index among its new siblings. */
export async function movePage(id:string,parentId:string|null,index:number){
 if(!canMovePage(snap.pages,id,parentId)){say(parentId&&pageSubtree(snap.pages,id).has(parentId)?'A page can’t go inside itself.':'Pages can nest up to five levels.');return false;}
 return command(async()=>{const cur=snap.pages.find(p=>p.id===id);if(!cur)return;
  const from=siblingPages(cur.listId,cur.parentId).filter(p=>p.id!==id),to=cur.parentId===parentId?from:siblingPages(cur.listId,parentId).filter(p=>p.id!==id);
  to.splice(Math.max(0,Math.min(index,to.length)),0,{...cur,parentId});
  const changed=[...to.map((p,k)=>({...p,position:k})),...(cur.parentId!==parentId?from.map((p,k)=>({...p,position:k})):[])].filter(p=>{const was=snap.pages.find(x=>x.id===p.id)!;return was.position!==p.position||was.parentId!==p.parentId;});if(!changed.length)return;
  // The moved page first, so its new parent is in place before its siblings renumber. The database may leave a page moved into a shared space's tree out of the link.
  const moved=changed.find(p=>p.id===id);
  if(moved&&!PREVIEW){if(commandOwner!==currentProfile().id)throw Error('Account changed');const {data,error}=await db().from('space_pages').update({parent_id:moved.parentId,position:moved.position} as never).eq('id',id).select('*');if(error)throw error;const flag=(data?.[0] as {share_hidden?:boolean}|undefined)?.share_hidden;if(typeof flag==='boolean')moved.shareHidden=flag;}
  const rest=changed.filter(p=>p.id!==id);if(rest.length)await ack(()=>db().from('space_pages').upsert(rest.map(pageRow) as never));
  commit({pages:snap.pages.map(p=>changed.find(c=>c.id===p.id)??p)});});}
export async function movePageBy(id:string,by:-1|1){const cur=snap.pages.find(p=>p.id===id);if(!cur)return false;const i=siblingPages(cur.listId,cur.parentId).findIndex(p=>p.id===id);return movePage(id,cur.parentId,Math.max(0,i+by));}
/** What deleting a page would remove: the page, its subpages and everything on them. */
export function pageDeletion(id:string){const ids=pageSubtree(snap.pages,id),on=(x:{pageId?:string|null;sectionId:string|null})=>x.sectionId?ids.has(pageOf(snap.sections.find(sec=>sec.id===x.sectionId)??{})??''):ids.has(pageOf(x)??'');return {pages:ids.size,sections:snap.sections.filter(x=>ids.has(pageOf(x)??'')).length,blocks:snap.blocks.filter(on).length,items:snap.items.filter(on).length,ids,on};}
export async function deletePage(id:string){return command(async()=>{const cur=snap.pages.find(p=>p.id===id);if(!cur)return;const {ids,on}=pageDeletion(id),gone=new Set(snap.blocks.filter(on).map(b=>b.id)),goneItems=new Set(snap.items.filter(on).map(i=>i.id));
 await ack(()=>db().from('space_pages').delete().eq('id',id));
 commit({pages:snap.pages.filter(p=>!ids.has(p.id)),blocks:snap.blocks.filter(b=>!gone.has(b.id)&&!gone.has(b.sourceId??'')),items:snap.items.filter(i=>!goneItems.has(i.id)),events:snap.events.filter(e=>!goneItems.has(e.itemId)),sections:snap.sections.filter(x=>!ids.has(pageOf(x)??''))});
 const left=siblingPages(cur.listId,cur.parentId).map((p,k)=>({...p,position:k})).filter(p=>snap.pages.find(x=>x.id===p.id)?.position!==p.position);
 if(left.length){await ack(()=>db().from('space_pages').upsert(left.map(pageRow) as never));commit({pages:snap.pages.map(p=>left.find(l=>l.id===p.id)??p)});}});}
/** Duplicate a page (and its subpages) right after itself, with independent copies of everything on it. Items come unticked with no history or Planner link; photos are shared by reference. */
export async function duplicatePage(id:string,today:string){let made:string|null=null;const ok=await command(async()=>{
 const cur=snap.pages.find(p=>p.id===id);if(!cur)return;const ids=pageSubtree(snap.pages,id),pageIds=new Map([...ids].map(x=>[x,uuid()])),stamp=now();
 const sibs=siblingPages(cur.listId,cur.parentId),at=sibs.findIndex(p=>p.id===id)+1,shifted=sibs.slice(at).map((p,k)=>({...p,position:at+1+k}));
 const pages=pageTree(snap.pages.filter(p=>ids.has(p.id)).map(p=>p.id===id?{...p,parentId:null}:p),cur.listId).map(({page:p})=>({...p,id:pageIds.get(p.id)!,parentId:p.id===id?cur.parentId:pageIds.get(p.parentId!)??null,title:p.id===id?`${p.title} copy`.slice(0,120):p.title,position:p.id===id?at:p.position,createdAt:stamp,updatedAt:stamp}));
 const secs=snap.sections.filter(x=>ids.has(pageOf(x)??'')),secIds=new Map(secs.map(x=>[x.id,uuid()]));
 const on=(x:{pageId?:string|null;sectionId:string|null})=>x.sectionId?secIds.has(x.sectionId):ids.has(pageOf(x)??'');
 const srcBlocks=snap.blocks.filter(on),blockIds=new Map(srcBlocks.map(b=>[b.id,uuid()]));
 const newPage=(x:{pageId?:string|null;sectionId:string|null})=>pageIds.get(x.sectionId?pageOf(snap.sections.find(sec=>sec.id===x.sectionId)!)??'':pageOf(x)??'')??null;
 const sections=secs.map(x=>({...x,id:secIds.get(x.id)!,pageId:pageIds.get(pageOf(x)!)!}));
 const blocks=srcBlocks.map(b=>({...b,id:blockIds.get(b.id)!,...(b.sourceId?{sourceId:blockIds.get(b.sourceId)??b.sourceId}:{}),pageId:newPage(b),sectionId:b.sectionId?secIds.get(b.sectionId)!:null,data:structuredClone(b.data),createdAt:stamp,updatedAt:stamp}));
 const listBlocks=snap.blocks.filter(b=>b.listId===cur.listId);
 const items=snap.items.filter(on).map(i=>{const shown=blockOfItem(i,listBlocks);return {...i,id:uuid(),pageId:newPage(i),sectionId:i.sectionId?secIds.get(i.sectionId)!:null,...(i.blockId!==undefined||blockIds.has(shown)?{blockId:blockIds.get(shown)??null}:{}),completedAt:null,completedOn:null,linkKind:null,linkId:null,schedule:i.schedule?{...i.schedule,anchor:today,since:today}:null,createdAt:stamp,updatedAt:stamp};});
 if(shifted.length)await ack(()=>db().from('space_pages').upsert(shifted.map(pageRow) as never));
 await insertPages(pages);
 if(sections.length)await ack(()=>db().from('list_sections').insert(sections.map(sectionRow)));
 if(blocks.length)await ack(()=>db().from('list_blocks').insert(mirrorsLast(blocks).map(blockRow) as never));
 if(items.length)await ack(()=>db().from('list_items').insert(items.map(itemRow) as never));
 commit({pages:[...snap.pages.map(p=>shifted.find(x=>x.id===p.id)??p),...pages],sections:[...snap.sections,...sections],blocks:[...snap.blocks,...blocks],items:[...snap.items,...items]});made=pageIds.get(id)!;});return ok?made:null;}

/* ---------- Spaces 2.0: folders ---------- */

export async function createFolder(title:string,icon:string|null=null){let id:string|null=null;const ok=await command(async()=>{if(!snap.pagesReady)throw Error('folders unavailable');const stamp=now(),f:SpaceFolder={id:uuid(),title:title.trim().slice(0,80)||'Folder',icon,paint:null,position:snap.folders.length,createdAt:stamp,updatedAt:stamp};await ack(()=>db().from('space_folders').insert(folderRow(f) as never));commit({folders:[...snap.folders,f]});id=f.id;});return ok?id:null;}
export async function updateFolder(id:string,patch:Partial<Pick<SpaceFolder,'title'|'icon'|'paint'|'cover'|'scene'>>){return command(async()=>{const cur=snap.folders.find(f=>f.id===id);if(!cur)return;const next={...cur,...patch,updatedAt:now()};await ack(()=>db().from('space_folders').update(folderRow(next) as never).eq('id',id));commit({folders:snap.folders.map(f=>f.id===id?next:f)});});}
/** Deleting a folder never deletes its spaces: they go back to the library. */
export async function deleteFolder(id:string){return command(async()=>{await ack(()=>db().from('space_folders').delete().eq('id',id));commit({folders:snap.folders.filter(f=>f.id!==id),lists:snap.lists.map(l=>l.folderId===id?{...l,folderId:null}:l)});});}
export async function moveFolderBy(id:string,by:-1|1){return command(async()=>{const all=[...snap.folders].sort((a,b)=>a.position-b.position),i=all.findIndex(f=>f.id===id),j=i+by;if(i<0||j<0||j>=all.length)return;[all[i],all[j]]=[all[j],all[i]];const re=all.map((f,k)=>({...f,position:k}));await ack(()=>db().from('space_folders').upsert(re.map(folderRow) as never));commit({folders:re});});}
export async function moveListToFolder(listId:string,folderId:string|null){return command(async()=>{if(!snap.pagesReady)throw Error('folders unavailable');await ack(()=>db().from('lists').update({folder_id:folderId} as never).eq('id',listId));commit({lists:snap.lists.map(l=>l.id===listId?{...l,folderId}:l)});});}

/* ---------- Spaces 2.0: section and page templates ---------- */

const spaceTemplateRow=(t:SpaceTemplate)=>({user_id:commandOwner??snap.owner,id:t.id,kind:t.kind,name:t.name.trim().slice(0,80)||'Template',icon:t.icon,filled:t.filled,payload:t.payload,position:t.position});
/** Save a section, or a page with its subpages, as a template: a snapshot, never a link to the original. */
export async function saveSpaceTemplate(kind:TemplateKind,sourceId:string,name:string,filled:boolean){return command(async()=>{if(!snap.spaceTemplatesReady)throw Error('templates unavailable');const payload=capture(snap,kind,sourceId,filled);if(!payload)return;
 const icon=kind==='page'?snap.pages.find(p=>p.id===sourceId)?.icon??null:snap.sections.find(x=>x.id===sourceId)?.icon??null,stamp=now(),t:SpaceTemplate={id:uuid(),kind,name:name.trim().slice(0,80)||'Template',icon,filled,payload,position:snap.spaceTemplates.length,createdAt:stamp,updatedAt:stamp};
 await ack(()=>db().from('space_templates').insert(spaceTemplateRow(t) as never));commit({spaceTemplates:[...snap.spaceTemplates,t]});});}
export async function renameSpaceTemplate(id:string,name:string){return command(async()=>{const n=name.trim().slice(0,80);if(!n)return;await ack(()=>db().from('space_templates').update({name:n} as never).eq('id',id));commit({spaceTemplates:snap.spaceTemplates.map(x=>x.id===id?{...x,name:n}:x)});});}
export async function deleteSpaceTemplate(id:string){return command(async()=>{await ack(()=>db().from('space_templates').delete().eq('id',id));commit({spaceTemplates:snap.spaceTemplates.filter(x=>x.id!==id)});});}
/** Can this page template go under `parentId` without passing the page-depth limit? */
export const templateFits=(t:SpaceTemplate,parentId:string|null)=>t.kind==='section'||(parentId?pageDepth(snap.pages,parentId):0)+templateHeight(t.payload)<=PAGE_DEPTH;
/** Use a template: a section at the end of page `pageId`, or a page (with its subpages) at the end of `pageId`'s subpages. Returns the new section or page id. */
export async function applySpaceTemplate(id:string,listId:string,pageId:string|null,today:string,title?:string){const t=snap.spaceTemplates.find(x=>x.id===id);if(!t)return null;if(!templateFits(t,pageId)){say(`That template has too many levels of subpages to go here (pages go ${PAGE_DEPTH} deep).`);return null;}
 let made:string|null=null;const ok=await command(async()=>{const m=instantiate(t,{listId,pageId,position:t.kind==='section'?sectionsOn(listId,pageId).length:siblingPages(listId,pageId).length,today,title},uuid),blocks=snap.blocksReady?m.blocks:[],pages=m.pages.length?pageTree(m.pages,listId).map(x=>x.page):[];
  if(pages.length)await insertPages(pages);if(m.sections.length)await ack(()=>db().from('list_sections').insert(m.sections.map(sectionRow)));
  if(blocks.length)await ack(()=>db().from('list_blocks').insert(mirrorsLast(blocks).map(blockRow) as never));if(m.items.length)await ack(()=>db().from('list_items').insert(m.items.map(itemRow) as never));
  commit({pages:[...snap.pages,...pages],sections:[...snap.sections,...m.sections],blocks:[...snap.blocks,...blocks],items:[...snap.items,...m.items]});made=m.rootPageId??m.firstSectionId;});return ok?made:null;}
export async function duplicateCardTemplate(id:string){const cur=snap.cardTemplates.find(t=>t.id===id);if(!cur)return null;return createCardTemplate(`${cur.name} copy`,structuredClone({preset:cur.preset,icon:cur.icon,fields:cur.fields,display:cur.display,preview:cur.preview,aside:cur.aside,look:cur.look,...(cur.parts?{parts:cur.parts}:{})}));}

/** Sample mode only: a folder, pages, a mirror and each widget, so every Spaces 2.0 screen can be opened. */
async function seedPages(){
 const trip=snap.lists.find(l=>l.title==='Sample · Weekend away'),home=snap.lists.find(l=>l.title==='Sample · Home Reset');if(!trip)return;
 const folder=await createFolder('Sample · Travel','✈️');if(folder)await moveListToFolder(trip.id,folder);
 const plan=await addPage(trip.id,null,'Sample · Trip board',{icon:'🗺️',description:'Everything in one place'}),memories=await addPage(trip.id,null,'Sample · Memories',{icon:'📷'});if(!plan)return;await addPage(trip.id,plan,'Sample · Day trips');
 const stamp=now(),day=stamp.slice(0,10),base={listId:trip.id,sectionId:null,createdAt:stamp,updatedAt:stamp,width:'full' as const},card=(title:string,date:string,cost:string,status:string,icon:string):ListBlock=>({...base,id:uuid(),pageId:plan,kind:'card',position:0,data:{preset:'info',title:`Sample · ${title}`,icon,fields:[{id:'date',label:'Date',type:'date',value:date},{id:'cost',label:'Cost',type:'money',value:cost},{id:'status',label:'Status',type:'choice',options:['To do','In progress','Done'],value:status}]}});
 const cards=[card('Museum tickets',shiftDate(day,3),'48','To do','calendar'),card('Dinner booking',shiftDate(day,3),'120','In progress','🍝'),card('Train passes',shiftDate(day,1),'64','Done','art::botanical')];
 for(const type of ['countdown','budget','board','itinerary','table'] as const)await saveBlock({...base,id:uuid(),pageId:plan,kind:'widget',position:0,data:{type,...(type==='budget'?{budget:'400'}:{})}});
 for(const b of cards)await saveBlock(b);
 await saveBlock({...base,id:uuid(),pageId:plan,kind:'note',position:0,data:{title:'Sample · Packing thoughts',head:'large',text:'Light layers and comfortable shoes.'}});
 await addMirror(cards[0].id,trip.id,null,memories);if(home)await addMirror(cards[0].id,home.id,null,null);
}
