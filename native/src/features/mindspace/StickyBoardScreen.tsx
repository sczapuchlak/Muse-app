import {LinearGradient} from 'expo-linear-gradient';
import {spacePaint} from './paint';
import type {Paint} from '@/lib/planner-customization';
import {Icon} from '@native/components/Icon';
import {withAlpha} from '@native/theme/ink';
import {mixColor} from '@native/components/MusePrimitives';
import {MindspaceNav} from './MindspaceNav';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useBoardLayout} from './useBoardLayout';
import { PaintPicker } from '@native/features/futurelog/marks';
import {arrange,moveCard,duplicateCard,cardSizes,type CardSize} from '@/lib/mindspace-board';
import {DraggableList,moved} from '@native/components/DraggableList';
import {FilterPill,MindspaceArchive,SearchPlus,solidTag} from './MindspaceArchive';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PrivatePhoto, pickPrivatePhoto } from './media';
import { ChoiceMenu, MuseButton } from '@native/components/MusePrimitives';
import { OverflowMenu, type OverflowAction } from '@native/components/OverflowMenu';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { boardCards, boardPreferences, primaryTag, tagColor, defaultBoardFilter, newBoardCard, hashtag, reminderStatus, type BoardCard, type BoardFilter } from '@/lib/constellation-board';
import { noteAccents } from '@/lib/mindspace';
import { Screen, Sheet } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Check, Chip, Field, IconButton, tap } from '@native/components/Controls';
import { DateField, TimeField } from '@native/components/DateField';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule, refresh } from '@native/data/stores';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { useProfile } from '@native/data/session';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts, layout } from '@native/theme/tokens';

type BStore = ReturnType<typeof stores.board>;

/** Mindspace's Sticky Board (constellations): the web's ConstellationsStore and boardReducer, as two columns of cards. */
export function StickyBoardScreen() {
  const { theme } = useTheme();
  const [view, store] = useModule(stores.board);
  const phone=useWindowDimensions().width<=420;
  const layout=useBoardLayout(),[settings,setSettings]=useState(false),[dragging,setDragging]=useState(false);
  const [filter, setFilter] = useState<BoardFilter>(defaultBoardFilter);
  const [preferencesReady,setPreferencesReady]=useState(false);
  useEffect(()=>{let live=true;void AsyncStorage.getItem('muse.constellations.layout').then(raw=>{if(live){setFilter(f=>({...f,...boardPreferences(raw)}));setPreferencesReady(true);}}).catch(()=>setPreferencesReady(true));return()=>{live=false;};},[]);
  useEffect(()=>{if(preferencesReady)void AsyncStorage.setItem('muse.constellations.layout',JSON.stringify({sort:filter.sort,layout:filter.layout})).catch(()=>{});},[preferencesReady,filter.sort,filter.layout]);
  const [addTag,setAddTag]=useState(false),[editTags,setEditTags]=useState(false),[confirmReset,setConfirmReset]=useState(false);
  const [editing, setEditing] = useState<BoardCard | null>(null),[creating,setCreating]=useState(false),[removing,setRemoving]=useState<BoardCard|null>(null);
  const filtered=useMemo(()=>boardCards(view.state,filter),[view.state,filter]);
  const cards=filter.sort==='custom'?arrange(filtered,layout.layout.order):filtered;
  const isWide=(id:string)=>phone?layout.layout.phoneWide.includes(id):['wide','large'].includes(layout.layout.sizes[id]??'');
  // Constellations.css #101: the phone board is two equal columns; a card spans both only when "On phone: full width"
  // is chosen in its ⋯ menu. Runs of ordinary cards between full-width ones pack as two columns.
  const segments:({wide:BoardCard}|{cols:BoardCard[][]})[]=[];for(const card of cards){const last=segments.at(-1);if(isWide(card.id))segments.push({wide:card});else if(last&&'cols' in last){const [a,b]=last.cols;(a.length<=b.length?a:b).push(card);}else segments.push({cols:[[card],[]]});}
  const sizeOf=(id:string):CardSize=>layout.layout.sizes[id]??'standard';
  const place=(id:string,to:number)=>{if(!layout.ready||layout.busy)return;setFilter(f=>({...f,sort:'custom'}));void layout.save({...layout.layout,order:moveCard(cards.map(c=>c.id),layout.layout.order,id,to)});};
  const resize=(id:string,size:CardSize)=>{const sizes={...layout.layout.sizes};if(size==='standard')delete sizes[id];else sizes[id]=size;void layout.save({...layout.layout,sizes});};
  const togglePhoneWide=(id:string)=>void layout.save({...layout.layout,phoneWide:layout.layout.phoneWide.includes(id)?layout.layout.phoneWide.filter(x=>x!==id):[...layout.layout.phoneWide,id]});
  const duplicate=(card:BoardCard)=>{const copy=duplicateCard(card,crypto.randomUUID(),new Date().toISOString());store.dispatch({type:'card/save',card:copy});if(filter.sort==='custom'){const at=cards.findIndex(c=>c.id===card.id)+1;void layout.save({...layout.layout,order:moveCard([...cards.map(c=>c.id),copy.id],layout.layout.order,copy.id,at)});}};
  /** Constellations.tsx MuseOverflowMenu actions, in Production's order. */
  const menu=(card:BoardCard):OverflowAction[]=>{const at=cards.findIndex(c=>c.id===card.id);return [
    {id:'edit',label:'Edit thought',onSelect:()=>setEditing(card)},
    {id:'duplicate',label:'Duplicate',onSelect:()=>duplicate(card)},
    {id:'earlier',label:'Move earlier',disabled:at<=0,onSelect:()=>place(card.id,Math.max(0,at-1))},
    {id:'later',label:'Move later',disabled:at>=cards.length-1,onSelect:()=>place(card.id,at+1)},
    ...(phone&&filter.layout!=='list'?[{id:'phone-width',label:layout.layout.phoneWide.includes(card.id)?'On phone: one column':'On phone: full width',onSelect:()=>togglePhoneWide(card.id)}]:[]),
    ...cardSizes.filter(z=>z.id!==sizeOf(card.id)).map(z=>({id:`size-${z.id}`,label:`Size: ${z.label}`,onSelect:()=>resize(card.id,z.id)})),
    {id:'delete',label:'Delete card…',destructive:true,onSelect:()=>setRemoving(card)},
  ];};
  const tile=(c:BoardCard)=><BoardTile key={c.id} card={c} store={store} paints={layout.layout.tagPaints} showDates={layout.layout.settings.showDates} compactText={layout.layout.settings.compactText||filter.layout==='compact'} size={sizeOf(c.id)} phone={phone} menu={menu(c)} onOpen={()=>setEditing(c)}/>;
  const create = () => { const c = newBoardCard(crypto.randomUUID(), new Date().toISOString()); setCreating(true); setEditing(c); };
  return (
    <Screen title="Mindspace" back toolbar={<MindspaceNav current="board"/>} actions={<SaveStatus view={view} />} onRefresh={() => refresh(store)}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {/* Constellations.tsx: one archive container — the Sticky Board hero, search with + beside it, the filter row, the tools, then the board */}
      <MindspaceArchive kicker="Sticky Board" title="Everything on your mind" wash={theme.c.warm ?? theme.c.chart4}>
      <SearchPlus label="Search Sticky Board" placeholder="Search your thoughts..." value={filter.query} onChangeText={(query) => setFilter({ ...filter, query })} plusLabel="New card" onPlus={create} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 4 }} style={{ marginHorizontal: -4 }}>
        <FilterPill label="All thoughts" on={!filter.tagIds.length && filter.kind === 'all' && !filter.reminders && !filter.pinned} onPress={() => setFilter({ ...filter, tagIds: [], kind: 'all', reminders: false, pinned: false })} />
        <FilterPill index={1} label="Checklists" on={filter.kind === 'checklist'} onPress={() => setFilter({ ...filter, kind: filter.kind === 'checklist' ? 'all' : 'checklist' })} />
        <FilterPill index={2} label="Reminders" on={filter.reminders} onPress={() => setFilter({ ...filter, reminders: !filter.reminders })} />
        {view.state.tags.map((t) => { const on = filter.tagIds.includes(t.id); return <FilterPill key={t.id} tone={accentColor(theme, tagColor(t))} label={`#${t.name}`} on={on} onPress={() => setFilter({ ...filter, tagIds: on ? filter.tagIds.filter((x) => x !== t.id) : [...filter.tagIds, t.id] })} />; })}
        <FilterPill dashed index={3 + view.state.tags.length} label="+ Add Tag" onPress={() => setAddTag(true)} />
        <FilterPill dashed index={4 + view.state.tags.length} label="Edit Tags" onPress={() => setEditTags(true)} />
      </ScrollView>
      {/* .muse-constellation-tools on a phone: the count on its own line, then View · Sort · filters · settings in one row */}
      <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: 11.5, lineHeight: 17.3, color: theme.c.muted }}>{!view.loaded ? 'Loading Sticky Board…' : `${cards.length} ${cards.length === 1 ? 'thought' : 'thoughts'}`}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <ChoiceMenu variant="tool" style={{ flex: 1 }} label="View options" value={filter.layout} options={[{id:'masonry',label:'Board'},{id:'compact',label:'Compact'},{id:'list',label:'List'},{id:'date',label:'Group by date'},{id:'tag',label:'Group by tag'}]} onSelect={mode=>setFilter({...filter,layout:mode})}/>
          <ChoiceMenu variant="tool" style={{ flex: 1.1 }} label="Sort cards" value={filter.sort} options={[{id:'newest',label:'Newest created'},{id:'oldest',label:'Oldest created'},{id:'updated',label:'Recently updated'},{id:'pinned',label:'Pinned first'},{id:'custom',label:'Your arrangement'}]} onSelect={sort=>setFilter({...filter,sort})}/>
          <ChoiceMenu variant="ghost" icon="filter" label="More card filters" value={filter.kind} options={[{id:'all',label:'All types'},{id:'text',label:'Text'},{id:'checklist',label:'Checklists'},{id:'image',label:'Photos'}]} onSelect={kind=>setFilter({...filter,kind})}/>
          <Pressable accessibilityRole="button" accessibilityLabel="Board settings" onPress={()=>{tap();setSettings(true);}} style={({pressed})=>({width:36,height:34,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:pressed?theme.c.washSecondary:'transparent'})}><Icon name="settings" size={16} color={theme.c.muted}/></Pressable>
        </View>
      </View>
      {view.loaded && !cards.length ? <Card><Empty icon="pin" title="A clear board" detail="Little notes, lists and reminders." action={{ label: 'New card', onPress: create }} /></Card> : null}
      {layout.error?<ErrorState message={layout.error} onRetry={layout.retry}/>:null}
      {filter.layout==='date'||filter.layout==='tag'?<View style={{gap:10}}>{[...new Set(cards.map(c=>filter.layout==='date'?c.createdAt.slice(0,10):primaryTag(view.state,c)?.name??'Untagged'))].map(group=><View key={group} style={{gap:8}}><Text variant="label">{filter.layout==='tag'&&group!=='Untagged'?'#':''}{group}</Text>{cards.filter(c=>(filter.layout==='date'?c.createdAt.slice(0,10):primaryTag(view.state,c)?.name??'Untagged')===group).map(tile)}</View>)}</View>
        :filter.layout==='list'?<View style={{gap:10}}>{cards.map(tile)}</View>
        :<View style={{gap:10}}>{segments.map((seg,i)=>'wide' in seg?<View key={seg.wide.id}>{tile(seg.wide)}</View>:<View key={i} style={{flexDirection:'row',gap:10,alignItems:'flex-start'}}>{seg.cols.map((col,ci)=><View key={ci} style={{flex:1,minWidth:0,gap:10}}>{col.map(tile)}</View>)}</View>)}</View>}
      </MindspaceArchive>
      <CardSheet card={editing ? (creating ? editing : view.state.cards.find((c) => c.id === editing.id) ?? null) : null} isNew={creating} store={store} onClose={() => { setEditing(null); setCreating(false); }} />
      <DeleteCard card={removing} store={store} onClose={()=>setRemoving(null)}/>
      {/* Constellations.tsx #constellation-board-settings */}
      <Sheet popover visible={settings} title="Board settings" scrollEnabled={!dragging} onClose={()=>{setSettings(false);setConfirmReset(false);}}>
        <CheckRow label="Show dates on cards" on={layout.layout.settings.showDates} disabled={!layout.ready} onPress={()=>void layout.save({...layout.layout,settings:{...layout.layout.settings,showDates:!layout.layout.settings.showDates}})}/>
        <CheckRow label="Compact text" on={layout.layout.settings.compactText} disabled={!layout.ready} onPress={()=>void layout.save({...layout.layout,settings:{...layout.layout.settings,compactText:!layout.layout.settings.compactText}})}/>
        <Text variant="meta" tone="muted">Drag cards below to arrange them, or use Move earlier/later. Choose a size in a card’s menu to make it wide or tall.</Text>
        <DraggableList items={cards} keyOf={c=>c.id} render={c=><Text variant="body" numberOfLines={1}>{c.title||c.text.slice(0,50)||'Card'}</Text>} onDragging={setDragging} onMove={(from,to)=>{if(!layout.ready||layout.busy)return;setFilter({...filter,sort:'custom'});void layout.save({...layout.layout,order:[...moved(cards,from,to).map(c=>c.id),...layout.layout.order.filter(id=>!cards.some(c=>c.id===id))]});}}/>
        {confirmReset?<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:12}}><Text variant="meta" tone="muted">Forget your arrangement and sizes? Cards stay.</Text><TextButton label="Keep" onPress={()=>setConfirmReset(false)}/><TextButton label="Reset" onPress={()=>{void layout.save({...layout.layout,order:[],sizes:{}});setConfirmReset(false);}}/></View>
          :<MuseButton label="Reset arrangement…" disabled={!layout.layout.order.length&&!Object.keys(layout.layout.sizes).length} onPress={()=>setConfirmReset(true)}/>}
      </Sheet>
      <AddTagPopover visible={addTag} store={store} onClose={()=>setAddTag(false)}/>
      <EditTagsPopover visible={editTags} store={store} layout={layout} onClose={()=>setEditTags(false)}/>
    </Screen>
  );
}

/** Constellations.css .muse-thought-card: glass (surface 90%) with a 6px band (tone → 45% toward secondary) across the top and the tone
 * washing in from the top-left corner (26%, gone by 64%); Jakarta 650 title, 74% ink body, solid #tags, a small date. */
function BoardTile({card,store,onOpen,showDates,compactText,size,paints,phone,menu}:{card:BoardCard;store:BStore;onOpen:()=>void;showDates:boolean;compactText:boolean;size:CardSize;paints:Record<string,Paint>;phone:boolean;menu:OverflowAction[]}) {
  const { theme } = useTheme();
  const c=theme.c;
  const [box,setBox]=useState({w:0,h:0});
  const tag=primaryTag(store.getSnapshot().state,card);
  const tone = card.accent ? accentColor(theme,card.accent) : tag?accentColor(theme,tagColor(tag)):c.primary;
  const paint=tag?paints[tag.id]:undefined,band=paint?spacePaint(theme,card.accent??(tag?tagColor(tag):'primary'),paint):[tone,mixColor(tone,.55,c.secondary)] as const;
  const due = reminderStatus(card.reminder, new Date());
  const doneCount=card.items.filter(i=>i.complete).length;
  const toggle=(id:string)=>store.dispatch({ type: 'card/update', id: card.id, patch: { items: card.items.map((x) => (x.id === id ? { ...x, complete: !x.complete } : x)), updatedAt: new Date().toISOString() } });
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} accessibilityLabel={card.title || card.text.slice(0, 40) || 'Card'} onLayout={e=>setBox({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})}
      style={{paddingTop:20,paddingHorizontal:phone?10:16,paddingBottom:phone?10:12,borderRadius:18,borderWidth:1,borderColor:withAlpha(mixColor(tone,.6,'rgb(161,140,162)'),.6),backgroundColor:withAlpha(c.surface,.9),overflow:'hidden',shadowColor:'#000',shadowOpacity:.18,shadowRadius:8,shadowOffset:{width:0,height:6}}}>
      {box.w?<Svg pointerEvents="none" style={{position:'absolute',top:0,left:0}} width={box.w} height={box.h}><Defs><RadialGradient id={`tw${card.id}`} cx={0} cy={0} fx={0} fy={0} r={box.w*1.4} rx={box.w*1.4} ry={box.h} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={tone} stopOpacity={.26}/><Stop offset="0.64" stopColor={tone} stopOpacity={0}/></RadialGradient></Defs><Rect x={0} y={0} width={box.w} height={box.h} fill={`url(#tw${card.id})`}/></Svg>:null}
      <LinearGradient colors={band as unknown as [string,string,...string[]]} start={{x:0,y:0}} end={{x:1,y:0}} style={{position:'absolute',top:0,left:0,right:0,height:6}}/>
      {/* .muse-thought-actions: more + pin, top right */}
      <View style={{position:'absolute',top:6,right:4,flexDirection:'row',alignItems:'center',zIndex:2}}>
        <OverflowMenu label={card.title||'Thought'} actions={menu} trigger={(open,isOpen)=><Pressable accessibilityRole="button" accessibilityLabel={`More options for ${card.title||'thought'}`} hitSlop={6} onPress={open} style={({pressed})=>({width:32,height:28,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:pressed||isOpen?c.washSecondary:'transparent'})}><Icon name="more" size={15} color={isOpen?c.text:c.muted}/></Pressable>}/>
        <Pressable accessibilityRole="button" accessibilityLabel={`${card.pinned?'Unpin':'Pin'} ${card.title||'thought'}`} accessibilityState={{selected:card.pinned}} hitSlop={6} onPress={()=>{tap();store.dispatch({type:'card/update',id:card.id,patch:{pinned:!card.pinned,updatedAt:new Date().toISOString()}});}} style={({pressed})=>({width:30,height:28,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:pressed?c.washSecondary:'transparent'})}><Icon name="pin" size={15} color={card.pinned?tone:c.muted}/></Pressable></View>
      <View>
        {card.title ? <Text numberOfLines={2} style={{fontFamily:fonts.uiBold,fontSize:16,lineHeight:20.8,color:c.text,paddingRight:56}}>{card.title}</Text> : null}
        {card.text ? <Text numberOfLines={compactText?3:size==='tall'||size==='large'?14:6} style={{marginTop:card.title?5:0,fontFamily:fonts.ui,fontSize:13.8,lineHeight:20.6,color:withAlpha(c.text,.74),paddingRight:card.title?0:56}}>{card.text}</Text> : null}
        {card.items.length?<Text style={{marginTop:14,fontFamily:fonts.uiBold,fontSize:10.6,lineHeight:15.8,color:mixColor(tone,.6,c.text)}}>{doneCount} of {card.items.length} done</Text>:null}
        {card.items.length?<View style={{marginTop:6,gap:6}}>{card.items.slice(0, 6).map((it) => (
          <Pressable key={it.id} accessibilityRole="checkbox" accessibilityState={{checked:it.complete}} accessibilityLabel={it.text} onPress={()=>{tap();toggle(it.id);}} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight:22 }}>
            <View style={{width:18,height:18,borderRadius:9,borderWidth:it.complete?0:1.5,borderColor:withAlpha(c.muted,.6),backgroundColor:it.complete?tone:'transparent',alignItems:'center',justifyContent:'center'}}>{it.complete?<Icon name="check" size={11} color="#fff" strokeWidth={3}/>:null}</View>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily:fonts.ui,fontSize:13.8,lineHeight:18.6,color:c.muted, textDecorationLine: it.complete ? 'line-through' : 'none' }}>{it.text}</Text>
          </Pressable>
        ))}</View>:null}
        {card.images[0]?<View style={{marginTop:10}}><PrivatePhoto path={card.images[0].thumbnailPath} alt={card.images[0].alt} height={110}/></View>:null}
        {card.reminder ? <Text style={{marginTop:10,fontFamily:fonts.ui,fontSize:11.8,color:due === 'due' || due === 'today' ? c.urgency : c.muted}}>⏰ {card.reminder.date}{card.reminder.time ? ` ${card.reminder.time}` : ''}</Text> : null}
        <View style={{marginTop:14,flexDirection:'row',alignItems:'center',gap:6,flexWrap:'wrap'}}>{store.getSnapshot().state.tags.filter(t=>card.tagIds.includes(t.id)).map(t=><View key={t.id} style={{paddingVertical:2,paddingHorizontal:9,borderRadius:99,backgroundColor:solidTag(theme,accentColor(theme,tagColor(t))).backgroundColor}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:11.2,lineHeight:16.8,color:c.text}}>#{t.name}</Text></View>)}{showDates?<Text style={{flex:1,textAlign:'right',fontFamily:fonts.uiSemibold,fontSize:10.6,color:c.muted}}>{new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'}).format(new Date(card.createdAt))}</Text>:null}</View>
      </View>
    </Pressable>
  );
}

/** Constellations.tsx "Edit thought" MuseModal: Title (optional), Thought, the Checklist / Image / Reminder tools,
 * Hashtags with + Add tag, then Cancel / Save changes. Edits a draft; nothing is written until Save changes. */
function CardSheet({card,isNew,store,onClose}:{card:BoardCard|null;isNew:boolean;store:BStore;onClose:()=>void}) {
  const profile = useProfile();
  const { theme } = useTheme();
  const c=theme.c;
  const [view] = useModule(stores.board);
  const [draft,setDraft]=useState<BoardCard|null>(card);
  const [checklistOpen,setChecklistOpen]=useState(false),[reminderOpen,setReminderOpen]=useState(false),[tagsOpen,setTagsOpen]=useState(false),[tagText,setTagText]=useState('');
  const [mediaBusy,setMediaBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{setDraft(card);setChecklistOpen(!!card?.items.length);setReminderOpen(!!card?.reminder);setTagsOpen(false);setTagText('');setError('');},[card?.id]);// eslint-disable-line react-hooks/exhaustive-deps
  if (!card||!draft) return null;
  const change=(p:Partial<BoardCard>)=>setDraft(d=>d?{...d,...p}:d);
  const tagPaint=(id:string)=>{const t=view.state.tags.find(x=>x.id===id);return t?solidTag(theme,accentColor(theme,tagColor(t))).backgroundColor:c.surfaceControl;};
  const createTag=()=>{const name=hashtag(tagText);if(!name)return;const existing=view.state.tags.find(t=>t.name===name),id=existing?.id??crypto.randomUUID();if(!existing)store.dispatch({type:'tag/save',tag:{id,name}});change({tagIds:[...new Set([...draft.tagIds,id])]});setTagText('');setTagsOpen(false);};
  const save=()=>{const now=new Date().toISOString(),next={title:draft.title.trim(),text:draft.text,items:draft.items.filter(i=>i.text.trim()),images:draft.images,tagIds:draft.tagIds,reminder:draft.reminder,pinned:draft.pinned,updatedAt:now};if(isNew){if(!next.title&&!next.text.trim()&&!next.items.length&&!next.images.length){onClose();return;}store.dispatch({type:'card/save',card:{...draft,...next}});}else store.dispatch({type:'card/update',id:card.id,patch:next});store.flush();onClose();};
  const textButton=(label:string,onPress:()=>void,disabled?:boolean)=><Pressable accessibilityRole="button" disabled={disabled} onPress={()=>{tap();onPress();}} hitSlop={6} style={{alignSelf:'flex-start',minHeight:32,justifyContent:'center',opacity:disabled?.5:1}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.6,color:c.link??c.primary}}>{label}</Text></Pressable>;
  const choice=(label:string,on:boolean,onPress:()=>void,disabled?:boolean)=><MuseButton key={label} label={label} selected={on} disabled={disabled} height={36} onPress={onPress} style={{paddingHorizontal:14}}/>;
  return (
    <Sheet visible title="Edit thought" onClose={onClose} onDone={save} doneLabel="Save changes" doneDisabled={mediaBusy}>
      <Field label="Title (optional)" value={draft.title} onChangeText={title=>change({title})} maxLength={250}/>
      <Field label="Thought" multiline value={draft.text} onChangeText={text=>change({text})} maxLength={100000} style={{minHeight:84}}/>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
        {choice('Checklist',checklistOpen,()=>setChecklistOpen(v=>!v))}
        {choice(mediaBusy?'Uploading image…':'Image',false,async()=>{setMediaBusy(true);setError('');try{const image=await pickPrivatePhoto(profile.id,card.id);if(image)setDraft(d=>d?{...d,images:[...d.images,image]}:d);}catch(e){setError(e instanceof Error?e.message:'Image could not be added.');}finally{setMediaBusy(false);}},mediaBusy||!!view.error)}
        {choice('Reminder',reminderOpen,()=>setReminderOpen(v=>!v))}
      </View>
      {checklistOpen?<View style={{gap:6}}>
        {draft.items.map((it,index)=><View key={it.id} style={{flexDirection:'row',gap:6,alignItems:'center'}}>
          <Check size={20} checked={it.complete} label={`Complete ${it.text||'checklist item'}`} onPress={()=>change({items:draft.items.map(x=>x.id===it.id?{...x,complete:!x.complete}:x)})}/>
          <View style={{flex:1}}><Field accessibilityLabel={`Checklist item ${index+1}`} value={it.text} maxLength={1000} onChangeText={text=>change({items:draft.items.map(x=>x.id===it.id?{...x,text}:x)})} style={{minHeight:38}}/></View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Move item ${index+1} up`} disabled={!index} onPress={()=>{const items=[...draft.items];[items[index-1],items[index]]=[items[index]!,items[index-1]!];change({items});}} style={{width:32,height:32,alignItems:'center',justifyContent:'center',opacity:index?1:.35}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:15,color:c.muted}}>↑</Text></Pressable>
          <IconButton icon="close" size={14} label={`Remove item ${index+1}`} onPress={()=>change({items:draft.items.filter(x=>x.id!==it.id)})}/>
        </View>)}
        {textButton('+ Checklist item',()=>change({items:[...draft.items,{id:crypto.randomUUID(),text:'',complete:false}]}))}
      </View>:null}
      {draft.images.map(image=><View key={image.id} style={{gap:6}}><PrivatePhoto path={image.path} alt={image.alt}/><Field label="Caption / alt text" value={image.alt} maxLength={1000} onChangeText={alt=>change({images:draft.images.map(x=>x.id===image.id?{...x,alt}:x)})}/>{textButton('Remove attachment',()=>change({images:draft.images.filter(x=>x.id!==image.id)}))}</View>)}
      <View style={{gap:8}}>
        <Text variant="label">Hashtags</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,alignItems:'center'}}>
          {view.state.tags.filter(t=>draft.tagIds.includes(t.id)).map(t=><Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`Remove #${t.name} from this thought`} onPress={()=>change({tagIds:draft.tagIds.filter(id=>id!==t.id)})} style={{paddingVertical:5,paddingHorizontal:11,borderRadius:999,backgroundColor:tagPaint(t.id)}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.5,color:c.text}}>#{t.name} ×</Text></Pressable>)}
          {textButton('+ Add tag',()=>setTagsOpen(v=>!v))}
        </View>
        {tagsOpen?<View style={{gap:8}}>
          <View accessibilityLabel="Card hashtags" style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{view.state.tags.map(t=>{const on=draft.tagIds.includes(t.id);return <Pressable key={t.id} accessibilityRole="button" accessibilityState={{selected:on}} onPress={()=>change({tagIds:on?draft.tagIds.filter(id=>id!==t.id):[...draft.tagIds,t.id]})} style={{paddingVertical:5,paddingHorizontal:11,borderRadius:999,borderWidth:1,borderColor:on?c.selectedBorder:'transparent',backgroundColor:tagPaint(t.id)}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.5,color:c.text}}>#{t.name}</Text></Pressable>;})}</View>
          <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><View style={{flex:1}}><Field accessibilityLabel="New editor hashtag" placeholder="#new-tag" autoCapitalize="none" maxLength={40} value={tagText} onChangeText={setTagText} onSubmitEditing={createTag}/></View>{textButton('Create and assign',createTag,!tagText.trim())}</View>
        </View>:null}
      </View>
      {reminderOpen?<View style={{gap:8}}>
        <DateField label="Reminder date" value={draft.reminder?.date} optional emptyLabel="Choose a date" onChange={d=>change({reminder:d?{date:d,time:draft.reminder?.time,timeZone:profile.timeZone}:undefined})}/>
        {draft.reminder?<><TimeField label="Time (optional)" value={draft.reminder.time} onChange={time=>change({reminder:{...draft.reminder!,time}})}/>{textButton('Remove reminder',()=>change({reminder:undefined}))}</>:null}
      </View>:null}
      {mediaBusy?<Text variant="meta" tone="muted">Uploading image…</Text>:null}{error?<Text variant="meta" tone="urgency">{error}</Text>:null}
    </Sheet>
  );
}

/** Constellations.tsx "Delete card?" MuseModal. */
function DeleteCard({card,store,onClose}:{card:BoardCard|null;store:BStore;onClose:()=>void}){
  return <Sheet visible={!!card} title="Delete this card?" onClose={onClose}>
    <Text variant="body" tone="muted">This permanently deletes this Sticky Board card. Your Notes are unaffected.</Text>
    <View style={{flexDirection:'row',justifyContent:'flex-end',gap:8}}><MuseButton label="Keep card" onPress={onClose} style={{paddingHorizontal:18}}/><MuseButton label="Delete card" onPress={()=>{if(card)store.dispatch({type:'card/delete',id:card.id});onClose();}} style={{paddingHorizontal:18}}/></View>
  </Sheet>;
}

/** .muse-check-row: an 18px accent checkbox beside .92rem text. */
function CheckRow({label,on,onPress,disabled}:{label:string;on:boolean;onPress:()=>void;disabled?:boolean}){
  const {theme}=useTheme(),c=theme.c;
  return <Pressable accessibilityRole="checkbox" accessibilityState={{checked:on,disabled}} disabled={disabled} onPress={()=>{tap();onPress();}} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:32,opacity:disabled?.5:1}}>
    <View style={{width:18,height:18,borderRadius:4,borderWidth:on?0:1.5,borderColor:c.muted,backgroundColor:on?c.primary:'transparent',alignItems:'center',justifyContent:'center'}}>{on?<Icon name="check" size={12} color="#fff" strokeWidth={3}/>:null}</View>
    <Text style={{flex:1,fontFamily:fonts.ui,fontSize:14.7,lineHeight:21.3,color:c.text}}>{label}</Text>
  </Pressable>;
}
function TextButton({label,onPress,disabled}:{label:string;onPress:()=>void;disabled?:boolean}){
  const {theme}=useTheme(),c=theme.c;
  return <Pressable accessibilityRole="button" disabled={disabled} hitSlop={6} onPress={()=>{tap();onPress();}} style={{minHeight:32,justifyContent:'center',opacity:disabled?.5:1}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.6,color:c.link??c.primary}}>{label}</Text></Pressable>;
}
/** ColorSwatches: the note accents as 28px dots. */
function Swatches({value,onSelect,label}:{value:string;onSelect:(a:typeof noteAccents[number])=>void;label:string}){
  const {theme}=useTheme(),c=theme.c;
  return <View accessibilityLabel={label} style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{noteAccents.map(a=><Pressable key={a} accessibilityRole="button" accessibilityLabel={a} accessibilityState={{selected:value===a}} onPress={()=>{tap();onSelect(a);}} style={{width:28,height:28,borderRadius:14,backgroundColor:accentColor(theme,a),borderWidth:value===a?2:1,borderColor:value===a?c.text:withAlpha(c.text,.15)}}/>)}</View>;
}
function TagChip({name,tone}:{name:string;tone:string}){
  const {theme}=useTheme();
  return <View style={{alignSelf:'flex-start',paddingVertical:4,paddingHorizontal:11,borderRadius:999,backgroundColor:solidTag(theme,tone).backgroundColor}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.5,color:theme.c.text}}>#{name}</Text></View>;
}
/** Constellations.tsx #constellation-add-tag: Name with a # prefix, colour swatches, a preview, Cancel / Create tag. */
function AddTagPopover({visible,store,onClose}:{visible:boolean;store:BStore;onClose:()=>void}){
  const {theme}=useTheme();
  const [view]=useModule(stores.board);
  const [draft,setDraft]=useState(''),[color,setColor]=useState<typeof noteAccents[number]>('primary'),[error,setError]=useState('');
  const name=hashtag(draft);
  const create=()=>{if(!name||view.state.tags.some(t=>t.name===name)){setError(name?'That hashtag already exists.':'Enter a hashtag with letters or numbers.');return;}store.dispatch({type:'tag/save',tag:{id:crypto.randomUUID(),name,color}});setDraft('');setError('');onClose();};
  return <Sheet popover visible={visible} title="Create hashtag" onClose={()=>{setError('');onClose();}} onDone={create} doneLabel="Create tag" doneDisabled={!view.loaded}>
    <Field label="Name" accessibilityLabel="Hashtag name" placeholder="#ideas" autoCapitalize="none" maxLength={40} value={draft?`#${draft}`:''} onChangeText={t=>setDraft(t.replace(/^#+/,''))} onSubmitEditing={create}/>
    <Swatches label="Hashtag color" value={color} onSelect={setColor}/>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text variant="meta" tone="muted">Preview</Text><TagChip name={name||'ideas'} tone={accentColor(theme,color)}/></View>
    {error?<Text variant="meta" tone="urgency">{error}</Text>:null}
  </Sheet>;
}
/** Constellations.tsx #constellation-edit-tags: each tag with its card count, Rename, colour, a custom paint, Delete tag…. */
function EditTagsPopover({visible,store,layout,onClose}:{visible:boolean;store:BStore;layout:ReturnType<typeof useBoardLayout>;onClose:()=>void}){
  const {theme}=useTheme(),c=theme.c;
  const [view]=useModule(stores.board);
  const [renames,setRenames]=useState<Record<string,string>>({}),[pending,setPending]=useState<string|null>(null),[paintOpen,setPaintOpen]=useState<string|null>(null),[error,setError]=useState('');
  return <Sheet popover visible={visible} title="Edit Tags" onClose={()=>{setError('');setPending(null);onClose();}}>
    {!view.state.tags.length?<Text variant="meta" tone="muted">No hashtags yet. Add one beside the board filters.</Text>:null}
    {view.state.tags.map((tag,i)=><View key={tag.id} style={{gap:8,paddingTop:i?12:0,borderTopWidth:i?1:0,borderColor:c.divider}}>
      <View style={{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between'}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:14.5,color:c.text}}>#{tag.name}</Text><Text variant="meta" tone="muted">{view.state.cards.filter(x=>x.tagIds.includes(tag.id)).length} cards</Text></View>
      <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{flex:1}}><Field accessibilityLabel={`Rename ${tag.name}`} autoCapitalize="none" maxLength={40} value={renames[tag.id]??tag.name} onChangeText={t=>setRenames(r=>({...r,[tag.id]:t}))}/></View><TextButton label="Rename" onPress={()=>{const name=hashtag(renames[tag.id]??tag.name);if(!name||view.state.tags.some(t=>t.id!==tag.id&&t.name===name)){setError('Use a unique hashtag.');return;}store.dispatch({type:'tag/save',tag:{...tag,name}});setRenames(r=>{const n={...r};delete n[tag.id];return n;});setError('');}}/></View>
      <Swatches label={`Color for ${tag.name}`} value={tagColor(tag)} onSelect={color=>{store.dispatch({type:'tag/save',tag:{...tag,color}});const tagPaints={...layout.layout.tagPaints};delete tagPaints[tag.id];void layout.save({...layout.layout,tagPaints});}}/>
      <TextButton label={`${paintOpen===tag.id?'▾':'▸'} Custom color or gradient`} onPress={()=>setPaintOpen(p=>p===tag.id?null:tag.id)}/>
      {paintOpen===tag.id?<View style={{gap:8}}><MuseButton label="Theme color" selected={!layout.layout.tagPaints[tag.id]} onPress={()=>{const tagPaints={...layout.layout.tagPaints};delete tagPaints[tag.id];void layout.save({...layout.layout,tagPaints});}}/><PaintPicker label={`Custom color for ${tag.name}`} value={layout.layout.tagPaints[tag.id]??{kind:'solid',color:tagColor(tag)}} onChange={paint=>void layout.save({...layout.layout,tagPaints:{...layout.layout.tagPaints,[tag.id]:paint}})}/></View>:null}
      {pending===tag.id?<View style={{flexDirection:'row',alignItems:'center',gap:12}}><Text variant="meta" tone="muted">Cards stay.</Text><TextButton label="Cancel" onPress={()=>setPending(null)}/><TextButton label="Remove tag" onPress={()=>{store.dispatch({type:'tag/delete',id:tag.id});setPending(null);}}/></View>:<TextButton label="Delete tag…" onPress={()=>setPending(tag.id)}/>}
    </View>)}
    {error?<Text variant="meta" tone="urgency">{error}</Text>:null}
  </Sheet>;
}
