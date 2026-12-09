import {GroceryArt} from './GroceryArt';
import {MealIdeas} from './MealIdeas';
import React, { useRef, useState } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { fonts } from '@native/theme/tokens';
import {weekDates,shiftDate} from '@/lib/dates';
import {visibleGrocerySections} from '@/lib/grocery-sections';
import {DailyCard,CardHeading,chartOf} from '@native/features/today/DailyCard';
import {WellnessNav,WellnessDate} from './WellnessNav';
import {WaterCard} from '@native/features/today/cards/WaterCard';
import {MovementCard} from '@native/features/today/cards/MovementCard';
import {useTheme} from '@native/theme/ThemeProvider';
import {withAlpha} from '@native/theme/ink';
import {Icon} from '@native/components/Icon';
import {MuseButton,ChoiceMenu,mixColor,rem} from '@native/components/MusePrimitives';
import { mealSlots, mealLabels, type MealSlot, type DailyMealAssignment } from '@/lib/models';
import { createGroceryItem, groceryItemsFor } from '@/lib/nourish';
import { Screen, Section, Sheet } from '@native/components/Screen';
import { Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Check, Chip, Field, IconButton, Row } from '@native/components/Controls';
import { ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { IconTile } from '@native/components/Icon';
import { stores, useModule, refresh } from '@native/data/stores';
import { useSelectedDate } from '@native/data/hooks';

import { Goals } from './Goals';
import { WellnessWeek } from './Week';
import { WellnessTrends } from './Trends';
import { MealLibrary } from './MealLibrary';
import { MealOccurrence } from './MealOccurrence';
import { GroceryEditor } from './GroceryEditor';
import type { GroceryItem } from '@/lib/nourish';

type WStore = ReturnType<typeof stores.wellness>;
type WView = ReturnType<WStore['getSnapshot']>;
type Tab = 'goals' | 'plan' | 'grocery';

/** Wellness opens on Mood, as Muse Web's Nourish does with no view chosen; Goals, Meals and Grocery are tabs. */
export function WellnessScreen() {
  const { tab, date } = useLocalSearchParams<{ tab?: string; date?: string }>();
  if (tab !== 'goals' && tab !== 'plan' && tab !== 'grocery') return <Redirect href={(date ? `/mood?date=${date}` : '/mood') as never} />;
  return <WellnessSections />;
}

/** Wellness: water, movement and meals for a day, plus the grocery list. One store, one revision. */
function WellnessSections() {
  const sel = useSelectedDate();
  const { tab: raw } = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = raw === 'plan' || raw === 'grocery' ? raw : 'goals';
  const [view, store] = useModule(stores.wellness);
  return (
    <Screen title="Wellness" compactMantra back actions={<SaveStatus view={view} />}
      toolbar={<View style={{ gap:16,marginTop:8,marginBottom:8 }}>
        <WellnessDate date={sel.date} today={sel.today} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday}/><WellnessNav current={tab} date={sel.date}/>
      </View>}
      onRefresh={() => refresh(store)}>
      {!view.loaded && !view.error ? <Loading /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {view.loaded && tab === 'goals' ? <><Goals state={view.state} store={store} date={sel.date} today={sel.today}/><WellnessWeek state={view.state} store={store} date={sel.date} today={sel.today} onDate={sel.set} renderDay={date=><><WaterCard date={date}/><MovementCard date={date}/></>}/><WellnessTrends state={view.state} today={sel.today}/></> : null}
      {view.loaded && tab === 'plan' ? <><Meals date={sel.date} today={sel.today} onDate={sel.set} view={view} store={store}/><MealIdeas date={sel.date}/><DailyCard tone={4}><MealLibrary state={view.state} store={store}/></DailyCard></> : null}
      {view.loaded && tab === 'grocery' ? <Grocery view={view} store={store} /> : null}
    </Screen>
  );
}

const mealMarks={breakfast:{icon:'sun',tone:4},lunch:{icon:'leaf',tone:1},dinner:{icon:'crescent',tone:6},snacks:{icon:'cookie',tone:2}} as const;
function Meals({date,today,onDate,view,store}:{date:string;today:string;onDate:(d:string)=>void;view:WView;store:WStore}){
 const {theme}=useTheme(),[adding,setAdding]=useState<{date:string;slot:MealSlot}|null>(null),[editing,setEditing]=useState<DailyMealAssignment|null>(null),[title,setTitle]=useState('');
 const dates=weekDates(date);
 function add(name:string,savedMealId?:string){if(!adding||!name.trim())return;const saved=view.state.savedMeals.find(m=>m.id===savedMealId),assignment:DailyMealAssignment={id:crypto.randomUUID(),date:adding.date,slot:adding.slot,title:name.trim(),recipeId:null,...(saved?{savedMealId:saved.id,...(saved.nutrition?{nutrition:saved.nutrition}:{})}:{}),order:view.state.assignments.filter(m=>m.date===adding.date&&m.slot===adding.slot).length};store.dispatch({kind:'meal',action:{type:'assignment/save',assignment}});setAdding(null);setTitle('');}
 return <>
 <View style={{flexDirection:'row',alignItems:'center',gap:6}}><View style={{transform:[{rotate:'90deg'}]}}><IconButton icon="chevron" label="Previous meals week" onPress={()=>onDate(shiftDate(date,-7))}/></View><View style={{flex:1}}><Text variant="section" center>{dates.includes(today)?'This week':date>today?'Planning ahead':'Looking back'}</Text><Text variant="meta" tone="muted" center>{new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(dates[0]+'T12:00Z'))} – {new Intl.DateTimeFormat('en-US',{day:'numeric',timeZone:'UTC'}).format(new Date(dates[6]+'T12:00Z'))}</Text></View><View style={{transform:[{rotate:'-90deg'}]}}><IconButton icon="chevron" label="Next meals week" onPress={()=>onDate(shiftDate(date,7))}/></View></View>
 <View style={{flexDirection:'row',gap:3}}>{dates.map((d,i)=><Pressable key={d} accessibilityRole="button" accessibilityLabel={`Select meals ${d}`} accessibilityState={{selected:date===d}} onPress={()=>onDate(d)} style={{flex:1,minHeight:64,alignItems:'center',justifyContent:'center',gap:5,borderRadius:14,borderWidth:1,borderColor:date===d?theme.c.selectedBorder:'transparent',backgroundColor:'transparent'}}><Text variant="meta">{'MTWTFSS'[i]}</Text><Text variant="heading">{Number(d.slice(-2))}</Text><View style={{flexDirection:'row',gap:3}}>{mealSlots.map(slot=><View key={slot} style={{width:5,height:5,borderRadius:3,backgroundColor:view.state.assignments.some(m=>m.date===d&&m.slot===slot)?chartOf(theme,mealMarks[slot].tone):theme.c.divider}}/>)}</View></Pressable>)}</View>
 <View>{dates.filter(d=>d===date).map(d=><View key={d}><DailyCard tone={4}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8}}><Text variant="section">{new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00Z'))}</Text><Text variant="label" tone="muted">{new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00Z'))}</Text></View>{mealSlots.map(slot=>{const mark=mealMarks[slot],ink=chartOf(theme,mark.tone),list=view.state.assignments.filter(m=>m.date===d&&m.slot===slot).sort((a,b)=>(a.order??0)-(b.order??0));return <View key={slot} style={{gap:5,paddingVertical:10,borderBottomWidth:1,borderBottomColor:theme.c.divider}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><IconTile name={mark.icon} tone={mark.tone} size={26} glyph={15}/><Text variant="label" color={ink} style={{flex:1}}>{mealLabels[slot]}</Text>{list.length?<IconButton icon="plus" label={d===date?`Add ${mealLabels[slot]}`:`Add ${mealLabels[slot]} on ${d}`} onPress={()=>setAdding({date:d,slot})}/>:null}</View>{list.length?list.map(m=><View key={m.id} style={{paddingHorizontal:8,borderLeftWidth:2,borderColor:ink,backgroundColor:withAlpha(ink,.05)}}><Row title={m.title} detail={m.nutrition?.calories!==undefined?`${m.nutrition.calories} cal`:m.note} onPress={()=>setEditing(m)} trailing={<IconButton icon="close" label={`Remove ${m.title}`} onPress={()=>store.dispatch({kind:'meal',action:{type:'assignment/remove',id:m.id}})}/>}/></View>):<MuseButton label="+ Add" accessibilityLabel={`Add ${mealLabels[slot]}`} onPress={()=>setAdding({date:d,slot})} style={{width:'100%',borderStyle:'dashed',backgroundColor:'transparent',borderColor:withAlpha(ink,.4)}}/>}</View>;})}</DailyCard></View>)}</View>
 {editing?<MealOccurrence key={editing.id} meal={editing} store={store} onClose={()=>setEditing(null)}/>:null}
 <Sheet visible={!!adding} title={adding?`Add ${mealLabels[adding.slot]}`:''} onClose={()=>setAdding(null)} onDone={()=>add(title)} doneLabel="Add" doneDisabled={!title.trim()}><Field label="What did you have?" value={title} onChangeText={setTitle} autoFocus maxLength={160} returnKeyType="done" onSubmitEditing={()=>add(title)}/>{view.state.savedMeals.length?<Section title="Saved meals"><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{view.state.savedMeals.filter(m=>!adding||!m.mealTypes.length||m.mealTypes.includes(adding.slot)).slice(0,30).map(m=><Chip key={m.id} label={m.name} onPress={()=>add(m.name,m.id)}/>)}</View></Section>:null}</Sheet>
 </>;
}

function Grocery({view,store}:{view:WView;store:WStore}){
 const {theme}=useTheme(),c=theme.c,[editing,setEditing]=useState<GroceryItem|null>(null),[removed,setRemoved]=useState<GroceryItem[]>([]),[name,setName]=useState(''),[quantity,setQuantity]=useState(''),[newSection,setNewSection]=useState('unsorted'),[showAll,setShowAll]=useState(false),[collapsed,setCollapsed]=useState<string[]>([]);
 const nourish={assignments:view.state.assignments,savedMeals:view.state.savedMeals,groceryItems:view.state.groceryItems,grocerySections:view.state.grocerySections},done=view.state.groceryItems.filter(i=>i.complete);
 const add=(value:string,sectionId?:string)=>{if(!value.trim())return;const item=createGroceryItem(value,crypto.randomUUID(),new Date().toISOString());store.dispatch({kind:'meal',action:{type:'grocery/save',item:{...item,sectionId:sectionId??newSection,...(!sectionId&&quantity.trim()?{quantity:quantity.trim()}:{})}}});if(!sectionId){setName('');setQuantity('');}};
 const categories=showAll?view.state.grocerySections:view.state.grocerySections.filter(sec=>view.state.groceryItems.some(i=>i.sectionId===sec.id));
 return <>
 <DailyCard tone={2}><GroceryArt/><CardHeading title="Grocery list" icon="basket" tone={2} actions={<Button compact kind="ghost" label="Clear completed" disabled={!done.length} onPress={()=>{setRemoved(done);store.dispatch({kind:'meal',action:{type:'grocery/clear-completed'}});}}/>}/><Text variant="body" tone="muted">{view.state.groceryItems.length?'A little list. Something lovely to bring home.':'Start with a few essentials. There’s room for the extras.'}</Text><View style={{flexDirection:'row',gap:8,alignItems:'center',marginTop:8}}><View style={{flex:1}}><Field placeholder="Add to the list…" value={name} onChangeText={setName} returnKeyType="done" onSubmitEditing={()=>add(name)} blurOnSubmit={false} maxLength={160}/></View><IconButton icon="plus" filled label="Add item" onPress={()=>add(name)}/></View><View style={{flexDirection:'row',gap:8,marginTop:8}}><View style={{flex:1}}><Field label="Quantity (optional)" value={quantity} onChangeText={setQuantity} placeholder="e.g. 2 cartons"/></View><View style={{flex:1,gap:5}}><Text variant="meta" tone="muted">Category</Text><ChoiceMenu label="New grocery category" value={newSection} options={view.state.grocerySections.map(sec=>({id:sec.id,label:sec.name}))} onSelect={setNewSection}/></View></View></DailyCard>
 {removed.length?<View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text variant="meta" style={{flex:1}}>{removed.length} {removed.length===1?'item':'items'} removed</Text><Button compact kind="ghost" label="Undo clear" onPress={()=>{store.dispatch({kind:'meal',action:{type:'grocery/restore',items:removed}});setRemoved([]);}}/><IconButton icon="close" label="Dismiss undo" onPress={()=>setRemoved([])}/></View>:null}
 <View style={{flexDirection:'row',alignItems:'center'}}><Text variant="eyebrow" tone="muted" style={{flex:1}}>Shopping categories</Text><Button compact kind="ghost" label={showAll?'Show relevant categories':'Show all categories'} onPress={()=>setShowAll(!showAll)}/></View>
 {categories.map(section=><GrocerySection key={section.id} section={section} items={groceryItemsFor(nourish,section.id)} closed={collapsed.includes(section.id)} onToggle={()=>setCollapsed(v=>v.includes(section.id)?v.filter(id=>id!==section.id):[...v,section.id])} onAdd={value=>add(value,section.id)} onEdit={setEditing} onRemove={item=>{setRemoved([item]);store.dispatch({kind:'meal',action:{type:'grocery/remove',id:item.id}});}} onCheck={item=>store.dispatch({kind:'meal',action:{type:'grocery/complete',id:item.id,complete:!item.complete}})}/>)}
 {editing?<GroceryEditor key={editing.id} item={editing} sections={view.state.grocerySections} store={store} onClose={()=>setEditing(null)}/>:null}
 </>;
}

/**
 * Nourish.css .muse-grocery-section: a glass panel (16px radius, 12×16 padding); the summary is the category in small
 * aqua capitals with "remaining / total" and a chevron. Rows: a 19px rounded check, the name (.8rem, 500) with its
 * quantity beside it, muted edit/remove icons, a hairline under each. "+ Add item" opens a small capture (GroceryQuickAdd).
 */
function GrocerySection({section,items,closed,onToggle,onAdd,onEdit,onRemove,onCheck}:{section:{id:string;name:string};items:GroceryItem[];closed:boolean;onToggle:()=>void;onAdd:(name:string)=>void;onEdit:(item:GroceryItem)=>void;onRemove:(item:GroceryItem)=>void;onCheck:(item:GroceryItem)=>void}){
 const {theme}=useTheme(),c=theme.c,[open,setOpen]=useState(false),[draft,setDraft]=useState('');
 const submit=()=>{if(!draft.trim())return;onAdd(draft);setDraft('');};
 return <View style={{backgroundColor:c.planningContainer,borderWidth:1,borderColor:c.border,borderRadius:16,paddingVertical:12,paddingHorizontal:16,...(Platform.OS==='web'?{boxShadow:`0 12px 28px -22px ${mixColor(c.text,0.5)}`}:{})}}>
  <Pressable accessibilityRole="button" accessibilityLabel={`${closed?'Expand':'Collapse'} ${section.name}`} accessibilityState={{expanded:!closed}} onPress={onToggle} style={{flexDirection:'row',gap:8,alignItems:'center',minHeight:44}}>
   <Text style={{flex:1,color:c.navText,fontFamily:fonts.uiHeading,fontSize:rem(0.72),letterSpacing:rem(0.72)*0.05,textTransform:'uppercase'}}>{section.name}</Text>
   <Text style={{color:c.muted,fontFamily:fonts.ui,fontSize:rem(0.6)}}>{items.length?`${items.filter(i=>!i.complete).length} / ${items.length}`:'0 items'}</Text>
   <View style={{transform:[{rotate:closed?'-90deg':'0deg'}]}}><Icon name="chevron" size={14} color={c.navText}/></View>
  </Pressable>
  {closed?null:<>{items.map(item=><View key={item.id} style={{flexDirection:'row',alignItems:'center',gap:4,borderBottomWidth:1,borderColor:c.divider}}>
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:item.complete}} accessibilityLabel={`${item.complete?'Uncheck':'Check off'} ${item.name}`} onPress={()=>onCheck(item)} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>
    <View style={{width:19,height:19,borderRadius:6,borderWidth:1,borderColor:item.complete?c.success:c.border,backgroundColor:item.complete?c.success:c.surfaceControl,alignItems:'center',justifyContent:'center'}}>{item.complete?<Icon name="check" size={13} color={c.onAccent}/>:null}</View>
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${item.name}`} onPress={()=>onEdit(item)} style={{flex:1,minWidth:0,minHeight:44,paddingVertical:4,flexDirection:'row',flexWrap:'wrap',alignItems:'center',alignContent:'center',columnGap:8}}>
    <Text style={{color:item.complete?c.muted:c.text,fontFamily:fonts.uiMedium,fontSize:rem(0.8),textDecorationLine:item.complete?'line-through':'none'}}>{item.name}</Text>
    {item.quantity?<Text style={{color:c.muted,fontFamily:fonts.ui,fontSize:rem(0.72)}}>{item.quantity}</Text>:null}
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${item.name}`} onPress={()=>onEdit(item)} style={{width:36,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="edit" size={16} color={c.muted}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.name}`} onPress={()=>onRemove(item)} style={{width:36,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="trash" size={16} color={c.muted}/></Pressable>
  </View>)}
  <View style={{marginTop:8,gap:8}}>{open?<><Field label="Item name" value={draft} onChangeText={setDraft} placeholder="What do you need?" autoFocus maxLength={120} returnKeyType="done" blurOnSubmit={false} onSubmitEditing={submit}/><View style={{flexDirection:'row',gap:8}}><Button compact label="Add" disabled={!draft.trim()} onPress={submit}/><Button compact kind="ghost" label="Cancel" onPress={()=>{setOpen(false);setDraft('');}}/></View></>:<View style={{alignItems:'flex-start'}}><Button compact kind="ghost" label="+ Add item" accessibilityLabel={`Add item to ${section.name}`} onPress={()=>setOpen(true)}/></View>}</View></>}
 </View>;
}
