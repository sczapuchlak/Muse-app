import {LinearGradient} from 'expo-linear-gradient';
import {spacePaint} from './paint';
import type {Paint} from '@/lib/planner-customization';
import {Icon} from '@native/components/Icon';
import {withAlpha} from '@native/theme/ink';
import {mixColor} from '@native/components/MusePrimitives';
import {MindspaceNav} from './MindspaceNav';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useBoardLayout} from './useBoardLayout';
import {arrange,moveCard,duplicateCard,cardSizes,type CardSize} from '@/lib/mindspace-board';
import {DraggableList,moved} from '@native/components/DraggableList';
import {FilterPill,MindspaceArchive,SearchPlus} from './MindspaceArchive';
import { PrivatePhoto, pickPrivatePhoto } from './media';
import { ChoiceMenu, MuseButton } from '@native/components/MusePrimitives';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { boardCards, boardPreferences, primaryTag, tagColor, defaultBoardFilter, newBoardCard, hashtag, reminderStatus, type BoardCard, type BoardFilter } from '@/lib/constellation-board';
import { noteAccents } from '@/lib/mindspace';
import { Screen, Sheet } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Check, Chip, Field, IconButton } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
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
  const layout=useBoardLayout(),[settings,setSettings]=useState(false),[dragging,setDragging]=useState(false),[editTag,setEditTag]=useState<string|null>(null),[tagName,setTagName]=useState('');
  const [filter, setFilter] = useState<BoardFilter>(defaultBoardFilter);
  const [preferencesReady,setPreferencesReady]=useState(false);
  useEffect(()=>{let live=true;void AsyncStorage.getItem('muse.constellations.layout').then(raw=>{if(live){setFilter(f=>({...f,...boardPreferences(raw)}));setPreferencesReady(true);}}).catch(()=>setPreferencesReady(true));return()=>{live=false;};},[]);
  useEffect(()=>{if(preferencesReady)void AsyncStorage.setItem('muse.constellations.layout',JSON.stringify({sort:filter.sort,layout:filter.layout})).catch(()=>{});},[preferencesReady,filter.sort,filter.layout]);
  const [editing, setEditing] = useState<BoardCard | null>(null);
  const filtered=useMemo(()=>boardCards(view.state,filter),[view.state,filter]);
  const cards=filter.sort==='custom'?arrange(filtered,layout.layout.order):filtered;
  const hasWide=cards.some(c=>['wide','large'].includes(layout.layout.sizes[c.id]??'')||layout.layout.phoneWide.includes(c.id));
  const rows:BoardCard[][]=[];for(const card of cards){const wide=['wide','large'].includes(layout.layout.sizes[card.id]??'')||layout.layout.phoneWide.includes(card.id),last=rows.at(-1);if(!phone&&!wide&&last?.length===1&&!['wide','large'].includes(layout.layout.sizes[last[0].id]??'')&&!layout.layout.phoneWide.includes(last[0].id))last.push(card);else rows.push([card]);}
  const columns = phone||filter.layout==='list'?[cards]:[cards.filter((_, i) => i % 2 === 0), cards.filter((_, i) => i % 2 === 1)];
  const create = () => { const c = newBoardCard(crypto.randomUUID(), new Date().toISOString()); store.dispatch({ type: 'card/save', card: c }); setEditing(c); };
  return (
    <Screen title="Mindspace" back toolbar={<MindspaceNav current="board"/>} actions={<SaveStatus view={view} />} onRefresh={() => refresh(store)}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {/* Constellations.tsx: one archive container — the Sticky Board hero, search with + beside it, the filter row, the tools, then the board */}
      <MindspaceArchive kicker="Sticky Board" title="Everything on your mind">
      <SearchPlus label="Search Sticky Board" placeholder="Search your thoughts..." value={filter.query} onChangeText={(query) => setFilter({ ...filter, query })} plusLabel="New card" onPlus={create} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
        <FilterPill label="All thoughts" on={!filter.tagIds.length && filter.kind === 'all' && !filter.reminders && !filter.pinned} onPress={() => setFilter({ ...filter, tagIds: [], kind: 'all', reminders: false, pinned: false })} />
        <FilterPill label="Checklists" on={filter.kind === 'checklist'} onPress={() => setFilter({ ...filter, kind: filter.kind === 'checklist' ? 'all' : 'checklist' })} />
        <FilterPill label="Reminders" on={filter.reminders} onPress={() => setFilter({ ...filter, reminders: !filter.reminders })} />
        {view.state.tags.map((t) => { const on = filter.tagIds.includes(t.id); return <FilterPill key={t.id} label={`#${t.name}`} on={on} onPress={() => setFilter({ ...filter, tagIds: on ? filter.tagIds.filter((x) => x !== t.id) : [...filter.tagIds, t.id] })} />; })}
        <FilterPill dashed label="+ Add Tag" onPress={() => setSettings(true)} />
        <FilterPill dashed label="Edit Tags" onPress={() => setSettings(true)} />
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <Text style={{ flex: 1, minWidth: 90, fontFamily: fonts.ui, fontSize: 12.5, color: theme.c.muted }}>{!view.loaded ? 'Loading Sticky Board…' : `${cards.length} ${cards.length === 1 ? 'thought' : 'thoughts'}`}</Text>
        <ChoiceMenu chip label="View options" value={filter.layout} options={[{id:'masonry',label:'Board'},{id:'compact',label:'Compact'},{id:'list',label:'List'},{id:'date',label:'Group by date'},{id:'tag',label:'Group by tag'}]} onSelect={mode=>setFilter({...filter,layout:mode})}/>
        <ChoiceMenu chip label="Sort cards" value={filter.sort} options={[{id:'newest',label:'Newest created'},{id:'oldest',label:'Oldest created'},{id:'updated',label:'Recently updated'},{id:'pinned',label:'Pinned first'},{id:'custom',label:'Your arrangement'}]} onSelect={sort=>setFilter({...filter,sort})}/>
        <ChoiceMenu chip icon="filter" label="Card type" value={filter.kind} options={[{id:'all',label:'All types'},{id:'text',label:'Text'},{id:'checklist',label:'Checklists'},{id:'image',label:'Photos'}]} onSelect={kind=>setFilter({...filter,kind})}/>
        <IconButton icon="settings" label="Board settings" onPress={()=>setSettings(true)}/>
      </View>
      {view.loaded && !cards.length ? <Card><Empty icon="pin" title="A clear board" detail="Little notes, lists and reminders." action={{ label: 'New card', onPress: create }} /></Card> : null}
      {layout.error?<ErrorState message={layout.error} onRetry={layout.retry}/>:null}
      {filter.layout==='date'||filter.layout==='tag'?<View style={{gap:10}}>{[...new Set(cards.map(c=>filter.layout==='date'?c.createdAt.slice(0,10):primaryTag(view.state,c)?.name??'Untagged'))].map(group=><View key={group} style={{gap:8}}><Text variant="label">{filter.layout==='tag'&&group!=='Untagged'?'#':''}{group}</Text>{cards.filter(c=>(filter.layout==='date'?c.createdAt.slice(0,10):primaryTag(view.state,c)?.name??'Untagged')===group).map(c=><BoardTile key={c.id} card={c} store={store} paints={layout.layout.tagPaints} showDates={layout.layout.settings.showDates} compactText={layout.layout.settings.compactText} size={layout.layout.sizes[c.id]??'standard'} onOpen={()=>setEditing(c)}/>)}</View>)}</View>:hasWide?<View style={{gap:10}}>{rows.map((row,i)=><View key={i} style={{flexDirection:'row',gap:10}}>{row.map(c=><View key={c.id} style={{flex:1}}><BoardTile card={c} store={store} paints={layout.layout.tagPaints} showDates={layout.layout.settings.showDates} compactText={layout.layout.settings.compactText||filter.layout==='compact'} size={layout.layout.sizes[c.id]??'standard'} onOpen={()=>setEditing(c)}/></View>)}</View>)}</View>:<View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        {columns.map((col, ci) => <View key={ci} style={{ flex: 1, gap: 10 }}>{col.map((c) => <BoardTile key={c.id} card={c} store={store} paints={layout.layout.tagPaints} showDates={layout.layout.settings.showDates} compactText={layout.layout.settings.compactText||filter.layout==='compact'} size={layout.layout.sizes[c.id]??'standard'} onOpen={() => setEditing(c)} />)}</View>)}
      </View>}
      </MindspaceArchive>
      <CardSheet card={editing ? view.state.cards.find((c) => c.id === editing.id) ?? null : null} store={store} onSize={size=>{if(!editing)return;void layout.save({...layout.layout,sizes:{...layout.layout.sizes,[editing.id]:size}});}} size={editing?layout.layout.sizes[editing.id]??'standard':'standard'} onMove={by=>{if(!editing)return;const at=cards.findIndex(c=>c.id===editing.id);setFilter({...filter,sort:'custom'});void layout.save({...layout.layout,order:moveCard(cards.map(c=>c.id),layout.layout.order,editing.id,at+by)});}} onClose={() => { setEditing(null); store.flush(); }} />
      <Sheet visible={settings} title="Board settings" onClose={()=>setSettings(false)} scrollEnabled={!dragging}><MuseButton label="Show dates" selected={layout.layout.settings.showDates} disabled={!layout.ready||layout.busy} onPress={()=>void layout.save({...layout.layout,settings:{...layout.layout.settings,showDates:!layout.layout.settings.showDates}})}/><MuseButton label="Compact text" selected={layout.layout.settings.compactText} disabled={!layout.ready||layout.busy} onPress={()=>void layout.save({...layout.layout,settings:{...layout.layout.settings,compactText:!layout.layout.settings.compactText}})}/><Text variant="label">Tags</Text>{view.state.tags.map(t=><View key={t.id} style={{gap:6}}><View style={{flexDirection:'row',gap:7,alignItems:'center'}}><Text variant="body" style={{flex:1}}>#{t.name}</Text><MuseButton label={`Edit #${t.name}`} onPress={()=>{setEditTag(t.id);setTagName(t.name);}}/><MuseButton label={`Delete #${t.name}`} onPress={()=>Alert.alert('Delete tag?','Your cards stay intact.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>store.dispatch({type:'tag/delete',id:t.id})}])}/></View>{editTag===t.id?<><Field label="Tag name" value={tagName} onChangeText={setTagName}/><View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{noteAccents.map(color=><Chip key={color} label={color} selected={t.color===color} onPress={()=>store.dispatch({type:'tag/save',tag:{...t,color}})}/>)}</View><MuseButton label="Save board tag" disabled={!hashtag(tagName)||view.state.tags.some(x=>x.id!==t.id&&x.name===hashtag(tagName))} onPress={()=>{store.dispatch({type:'tag/save',tag:{...t,name:hashtag(tagName)}});setEditTag(null);}}/></>:null}</View>)}<Text variant="label">Your arrangement</Text><DraggableList items={cards} keyOf={c=>c.id} render={c=><Text variant="body">{c.title||c.text.slice(0,50)||'Card'}</Text>} onDragging={setDragging} onMove={(from,to)=>{if(!layout.ready||layout.busy)return;setFilter({...filter,sort:'custom'});void layout.save({...layout.layout,order:[...moved(cards,from,to).map(c=>c.id),...layout.layout.order.filter(id=>!cards.some(c=>c.id===id))]});}}/><MuseButton label="Reset arrangement" disabled={!layout.ready||layout.busy} onPress={()=>Alert.alert('Reset arrangement?','Your cards and their content stay intact.',[{text:'Keep',style:'cancel'},{text:'Reset',onPress:()=>void layout.save({...layout.layout,order:[],sizes:{},phoneWide:[]})}])}/></Sheet>
    </Screen>
  );
}

function BoardTile({card,store,onOpen,showDates,compactText,size,paints}:{card:BoardCard;store:BStore;onOpen:()=>void;showDates:boolean;compactText:boolean;size:CardSize;paints:Record<string,Paint>}) {
  const { theme } = useTheme();
  const tag=primaryTag(store.getSnapshot().state,card);
  const tint = card.accent ? accentColor(theme,card.accent) : tag?accentColor(theme,tagColor(tag)):null;
  const paint=tag?paints[tag.id]:undefined,colors=spacePaint(theme,card.accent??(tag?tagColor(tag):'primary'),paint);
  const due = reminderStatus(card.reminder, new Date());
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} accessibilityLabel={card.title || card.text.slice(0, 40) || 'Card'} style={{padding:14,paddingTop:20,borderRadius:18,borderWidth:1,borderColor:mixColor(tint??theme.c.text,.42,theme.c.border),backgroundColor:theme.c.surface,overflow:'hidden',shadowColor:tint??theme.c.primary,shadowOpacity:.12,shadowRadius:12}}><LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:0}} style={{position:'absolute',top:0,left:0,right:0,height:6}}/><LinearGradient colors={[withAlpha(tint??theme.c.text,.26),'transparent']} start={{x:0,y:0}} end={{x:.7,y:.9}} style={{position:'absolute',inset:0}}/>
      <View style={{ gap: 6 }}>
        <View style={{flexDirection:'row',justifyContent:'flex-end',gap:12}}><Icon name="more" size={16}/><Icon name="pin" size={16} color={card.pinned?tint??undefined:undefined}/></View>
        {card.title ? <Text variant="heading" numberOfLines={2}>{card.pinned ? '📌 ' : ''}{card.title}</Text> : null}
        {card.text ? <Text variant="meta" tone="muted" numberOfLines={compactText?3:size==='tall'||size==='large'?14:6}>{card.text}</Text> : null}
        {card.items.slice(0, 6).map((it) => (
          <View key={it.id} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Check size={16} checked={it.complete} label={it.text} onPress={() => store.dispatch({ type: 'card/update', id: card.id, patch: { items: card.items.map((x) => (x.id === it.id ? { ...x, complete: !x.complete } : x)), updatedAt: new Date().toISOString() } })} />
            <Text variant="meta" numberOfLines={1} style={{ flex: 1, textDecorationLine: it.complete ? 'line-through' : 'none' }}>{it.text}</Text>
          </View>
        ))}
        {card.images[0]?<PrivatePhoto path={card.images[0].thumbnailPath} alt={card.images[0].alt} height={110}/>:null}
        <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>{store.getSnapshot().state.tags.filter(t=>card.tagIds.includes(t.id)).map(t=><View key={t.id} style={{paddingVertical:3,paddingHorizontal:9,borderRadius:99,backgroundColor:withAlpha(accentColor(theme,tagColor(t)),.2)}}><Text variant="meta" color={accentColor(theme,tagColor(t))}>#{t.name}</Text></View>)}{showDates?<Text variant="meta" tone="muted" style={{flex:1,textAlign:'right'}}>{new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'}).format(new Date(card.updatedAt))}</Text>:null}</View>
        {card.reminder ? <Text variant="meta" tone={due === 'due' || due === 'today' ? 'urgency' : 'muted'}>⏰ {card.reminder.date}{card.reminder.time ? ` ${card.reminder.time}` : ''}</Text> : null}
      </View>
    </Pressable>
  );
}

function CardSheet({card,store,onClose,size,onSize,onMove}:{card:BoardCard|null;store:BStore;onClose:()=>void;size:CardSize;onSize:(size:CardSize)=>void;onMove:(by:number)=>void}) {
  const profile = useProfile();
  const { theme } = useTheme();
  const [item, setItem] = useState('');
  const [tag, setTag] = useState('');
  const [timeDraft,setTimeDraft]=useState<{id:string;text:string}|null>(null);
  const [mediaBusy,setMediaBusy]=useState(false),[mediaError,setMediaError]=useState('');
  const [view] = useModule(stores.board);
  if (!card) return null;
  const now = () => new Date().toISOString();
  const patch = (p: Partial<BoardCard>) => store.dispatch({ type: 'card/update', id: card.id, patch: { ...p, updatedAt: now() } });
  const addTag = () => {
    const name = hashtag(tag); if (!name) return;
    const existing = view.state.tags.find((t) => t.name === name);
    const id = existing?.id ?? crypto.randomUUID();
    if (!existing) store.dispatch({ type: 'tag/save', tag: { id, name } });
    if (!card.tagIds.includes(id)) patch({ tagIds: [...card.tagIds, id] });
    setTag('');
  };
  return (
    <Sheet visible title="Card" onClose={onClose} onDone={onClose} doneLabel="Done">
      <View style={{flexDirection:'row',gap:8}}><ChoiceMenu label="Card size" value={size} options={cardSizes.map(s=>({id:s.id,label:s.label}))} onSelect={onSize} style={{flex:1}}/><MuseButton label="Move earlier" onPress={()=>onMove(-1)}/><MuseButton label="Move later" onPress={()=>onMove(1)}/></View><MuseButton label="Duplicate card" onPress={()=>{const copy=duplicateCard(card,crypto.randomUUID(),now());store.dispatch({type:'card/save',card:copy});onClose();}}/>
      <Field placeholder="Title" value={card.title} onChangeText={(title) => patch({ title })} maxLength={200} style={{ fontSize: 18 }} />
      <Field multiline placeholder="A note…" value={card.text} onChangeText={(text) => patch({ text })} maxLength={10000} />
      <View style={{ gap: 6 }}>
        {card.items.map((it) => (
          <View key={it.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Check size={20} checked={it.complete} label={it.text} onPress={() => patch({ items: card.items.map((x) => (x.id === it.id ? { ...x, complete: !x.complete } : x)) })} />
            <View style={{ flex: 1 }}><Field value={it.text} onChangeText={(text) => patch({ items: card.items.map((x) => (x.id === it.id ? { ...x, text } : x)) })} style={{ minHeight: 36 }} /></View>
            <IconButton icon="close" size={13} label="Remove item" onPress={() => patch({ items: card.items.filter((x) => x.id !== it.id) })} />
          </View>
        ))}
        <Field placeholder="Add a checklist item…" value={item} onChangeText={setItem} returnKeyType="done" blurOnSubmit={false} onSubmitEditing={() => { if (item.trim()) { patch({ items: [...card.items, { id: crypto.randomUUID(), text: item.trim(), complete: false }] }); setItem(''); } }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {card.tagIds.map((id) => { const t = view.state.tags.find((x) => x.id === id); return t ? <Chip key={id} label={`#${t.name}  ×`} onPress={() => patch({ tagIds: card.tagIds.filter((x) => x !== id) })} /> : null; })}
      </View>
      <Field placeholder="#tag" value={tag} onChangeText={setTag} returnKeyType="done" onSubmitEditing={addTag} autoCapitalize="none" />
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Pressable accessibilityLabel="No color" onPress={() => patch({ accent: undefined })} style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: !card.accent ? theme.c.focus : theme.c.border }} />
        {noteAccents.map((a) => <Pressable key={a} accessibilityLabel={a} onPress={() => patch({ accent: a })} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: accentColor(theme, a), borderWidth: card.accent === a ? 3 : 0, borderColor: theme.c.focus }} />)}
        <View style={{ flex: 1 }} />
        <Chip label={card.pinned ? '📌 Pinned' : 'Pin'} selected={card.pinned} onPress={() => patch({ pinned: !card.pinned })} />
      </View>
      <DateField label="Reminder" value={card.reminder?.date} optional emptyLabel="No reminder" onChange={(d) => patch({ reminder: d ? { date: d, timeZone: profile.timeZone, ...(card.reminder?.time ? { time: card.reminder.time } : {}) } : undefined })} />
      {card.images.map(image=><View key={image.id} style={{gap:6}}><PrivatePhoto path={image.path} alt={image.alt}/><Field label="Photo description" value={image.alt} onChangeText={alt=>patch({images:card.images.map(x=>x.id===image.id?{...x,alt}:x)})}/><MuseButton label="Remove photo" onPress={()=>patch({images:card.images.filter(x=>x.id!==image.id)})}/></View>)}<MuseButton label={mediaBusy?'Preparing photo…':'+ Photo'} disabled={mediaBusy||!!view.error} onPress={async()=>{setMediaBusy(true);setMediaError('');try{const image=await pickPrivatePhoto(profile.id,card.id);const current=store.getSnapshot();if(image&&current.state.cards.some(c=>c.id===card.id))store.dispatch({type:'card/update',id:card.id,patch:{images:[...(current.state.cards.find(c=>c.id===card.id)?.images??[]),image],updatedAt:now()}});}catch(e){setMediaError(e instanceof Error?e.message:'Photo could not be added.');}finally{setMediaBusy(false);}}}/>{mediaError?<Text variant="meta" tone="urgency">{mediaError}</Text>:null}<Field label="Reminder time · optional" placeholder="HH:mm" value={timeDraft?.id===card.id?timeDraft.text:card.reminder?.time??''} onChangeText={text=>setTimeDraft({id:card.id,text})} onBlur={()=>{const time=timeDraft?.id===card.id?timeDraft.text:card.reminder?.time??'';if(card.reminder&&(!time||/^([01]\d|2[0-3]):[0-5]\d$/.test(time))){patch({reminder:{...card.reminder,time:time||undefined}});setTimeDraft(null);}else if(time)setMediaError('Use HH:mm for the reminder time.');}}/>
      <Button kind="danger" icon="trash" label="Delete card" onPress={() => Alert.alert('Delete this card?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { store.dispatch({ type: 'card/delete', id: card.id }); onClose(); } }])} />
      <View style={{ height: layout.rowGap }} />
    </Sheet>
  );
}

