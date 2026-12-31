import { CardSky } from '@native/components/CardSky';
import {GroceryArt} from './GroceryArt';
import {MealIdeas} from './MealIdeas';
import React, { useRef, useState } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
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
import {MuseButton,MuseStar,ChoiceMenu,mixColor,rem} from '@native/components/MusePrimitives';
import { mealSlots, mealLabels, type MealSlot, type DailyMealAssignment } from '@/lib/models';
import { createGroceryItem, groceryItemsFor, nutritionFields } from '@/lib/nourish';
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
      nav={<WellnessNav current={tab} date={sel.date}/>} toolbar={<WellnessDate date={sel.date} today={sel.today} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday}/>}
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
 // ⋯ on a planned meal (MealSlot.tsx): Edit, Move (both in the occurrence editor) and Remove from this day.
 const remove=(m:DailyMealAssignment)=>store.dispatch({kind:'meal',action:{type:'assignment/remove',id:m.id}});
 const mealMenu=(m:DailyMealAssignment)=>{if(Platform.OS==='ios')ActionSheetIOS.showActionSheetWithOptions({title:m.title,options:['Edit meal','Move to another day','Remove from this day','Cancel'],cancelButtonIndex:3,destructiveButtonIndex:2},i=>{if(i===0||i===1)setEditing(m);if(i===2)remove(m);});else if(Platform.OS==='android')Alert.alert(m.title,undefined,[{text:'Edit meal',onPress:()=>setEditing(m)},{text:'Remove from this day',style:'destructive',onPress:()=>remove(m)},{text:'Cancel',style:'cancel'}]);else setEditing(m);};
 function add(name:string,savedMealId?:string){if(!adding||!name.trim())return;const saved=view.state.savedMeals.find(m=>m.id===savedMealId),assignment:DailyMealAssignment={id:crypto.randomUUID(),date:adding.date,slot:adding.slot,title:name.trim(),recipeId:null,...(saved?{savedMealId:saved.id,...(saved.nutrition?{nutrition:saved.nutrition}:{})}:{}),order:view.state.assignments.filter(m=>m.date===adding.date&&m.slot===adding.slot).length};store.dispatch({kind:'meal',action:{type:'assignment/save',assignment}});setAdding(null);setTitle('');}
 return <>
 <View style={{flexDirection:'row',alignItems:'center',gap:6}}><View style={{transform:[{rotate:'90deg'}]}}><IconButton icon="chevron" label="Previous meals week" onPress={()=>onDate(shiftDate(date,-7))}/></View><View style={{flex:1}}><Text variant="section" center>{dates.includes(today)?'This week':date>today?'Planning ahead':'Looking back'}</Text><Text variant="meta" tone="muted" center>{new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(dates[0]+'T12:00Z'))} – {new Intl.DateTimeFormat('en-US',{day:'numeric',timeZone:'UTC'}).format(new Date(dates[6]+'T12:00Z'))}</Text></View><View style={{transform:[{rotate:'-90deg'}]}}><IconButton icon="chevron" label="Next meals week" onPress={()=>onDate(shiftDate(date,7))}/></View></View>
 {/* .muse-ww-strip (phones): weekday, editorial date (today in accent), a ring per meal filled when planned; the
     selected day wears the card's gradient ring. */}
 <View style={{flexDirection:'row',gap:4}}>{dates.map((d,i)=>{const on=d===date,inner=<View style={{minHeight:68,paddingTop:8,paddingBottom:6,alignItems:'center',gap:2,borderRadius:14.5,backgroundColor:on?theme.c.surface:'transparent'}}><Text style={{fontFamily:fonts.ui,fontSize:rem(0.72),color:theme.c.muted}}>{'MTWTFSS'[i]}</Text><Text style={{fontFamily:fonts.editorialSemibold,fontSize:rem(1.2),lineHeight:rem(1.2)*1.25,color:d===today?theme.c.primary:theme.c.text}}>{Number(d.slice(-2))}</Text><View style={{flexDirection:'row',gap:3,marginTop:2}}>{mealSlots.map(slot=>{const ink=chartOf(theme,mealMarks[slot].tone),done=view.state.assignments.some(m=>m.date===d&&m.slot===slot);return <View key={slot} style={{width:7,height:7,borderRadius:3.5,borderWidth:1.5,borderColor:ink,backgroundColor:done?ink:'transparent'}}/>;})}</View></View>;return <Pressable key={d} accessibilityRole="button" accessibilityLabel={`Select meals ${d}`} accessibilityState={{selected:on}} onPress={()=>onDate(d)} style={{flex:1}}>{on?<LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{...theme.lift, borderRadius:16,padding:1.5}}>{inner}</LinearGradient>:<View style={{padding:1.5}}>{inner}</View>}</Pressable>;})}</View>
 {/* MealWeek.css phone: the selected day's planner — editorial weekday with its date (accent + star on today), then each
     meal: a small mark and tinted capitals, its meals as tinted gradient cards (title, known macros, ⋯), "+" beside the
     name once something is planned and a dashed "+ Add" when empty. Known nutrition closes the day. */}
 <View>{dates.filter(d=>d===date).map(d=>{const isToday=d===today,accentInk=mixColor(theme.c.primary,0.62,theme.c.text);return <View key={d}><DailyCard><View style={{gap:14}}><View style={{flexDirection:'row',alignItems:'baseline',gap:6,minHeight:28}}><Text style={{flex:1,fontFamily:fonts.editorialSemibold,fontSize:rem(1.35),lineHeight:rem(1.35)*1.1,color:isToday?accentInk:theme.c.text}}>{new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00Z'))}</Text><Text style={{fontFamily:fonts.ui,fontSize:rem(0.72),color:isToday?accentInk:theme.c.muted}}>{new Intl.DateTimeFormat('en-US',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T12:00Z'))}</Text>{isToday?<View accessibilityLabel="Today"><MuseStar size={14} color="aqua"/></View>:null}</View>{mealSlots.map(slot=>{const mark=mealMarks[slot],ink=chartOf(theme,mark.tone),list=view.state.assignments.filter(m=>m.date===d&&m.slot===slot).sort((a,b)=>(a.order??0)-(b.order??0)),label=slot==='snacks'?'snack':slot;return <View key={slot} style={{gap:6}}><View style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:22}}><IconTile name={mark.icon} tone={mark.tone} size={18} glyph={11}/><Text numberOfLines={1} style={{flex:1,fontFamily:fonts.uiExtraBold,fontSize:rem(0.64),letterSpacing:rem(0.64)*0.09,textTransform:'uppercase',color:mixColor(ink,0.62,theme.c.text)}}>{mealLabels[slot]}</Text>{list.length?<Pressable accessibilityRole="button" accessibilityLabel={`Add another ${label} on ${d}`} onPress={()=>setAdding({date:d,slot})} style={{width:32,height:32,borderRadius:16,alignItems:'center',justifyContent:'center'}}><Icon name="plus" size={13} color={theme.c.muted}/></Pressable>:null}</View>{list.length?list.map(m=>{const known=nutritionFields.filter(f=>m.nutrition?.[f]!==undefined);return <LinearGradient key={m.id} colors={[mixColor(ink,0.2),mixColor(ink,0.07)]} start={{x:0,y:0}} end={{x:0.77,y:1}} style={{borderRadius:12,borderWidth:1,borderColor:mixColor(ink,0.34),backgroundColor:theme.c.surface,paddingVertical:6,paddingLeft:10,paddingRight:4}}><View style={{flexDirection:'row',alignItems:'flex-start',gap:2}}><Pressable accessibilityRole="button" accessibilityLabel={`Edit ${m.title}`} onPress={()=>setEditing(m)} style={{flex:1,minWidth:0,paddingVertical:2}}><Text numberOfLines={3} style={{fontFamily:fonts.uiHeading,fontSize:rem(0.95),lineHeight:rem(0.95)*1.28,color:theme.c.text}}>{m.title}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`${m.title}: more actions`} onPress={()=>mealMenu(m)} style={{width:32,height:32,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:18,lineHeight:20,color:theme.c.muted}}>⋯</Text></Pressable></View>{known.length?<Text style={{marginTop:2,fontFamily:fonts.ui,fontSize:rem(0.64),color:theme.c.muted}}>{known.map(f=>`${f==='calories'?'Cal':f==='protein'?'P':f==='carbs'?'C':'F'} ${m.nutrition![f]}${f==='calories'?'':'g'}`).join(' · ')}</Text>:null}</LinearGradient>;}):<Pressable accessibilityRole="button" accessibilityLabel={`Add ${label} on ${d}`} onPress={()=>setAdding({date:d,slot})} style={{minHeight:40,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,borderRadius:10,borderWidth:1,borderStyle:'dashed',borderColor:mixColor(ink,0.38,theme.c.border)}}><Icon name="plus" size={13} color={theme.c.muted}/><Text style={{fontFamily:fonts.ui,fontSize:rem(0.74),color:theme.c.muted}}>Add</Text></Pressable>}</View>;})}</View></DailyCard></View>;})}</View>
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
 return <View style={{backgroundColor:c.planningContainer,borderWidth:1,borderColor:c.border,borderRadius:16,paddingVertical:12,paddingHorizontal:16,...(Platform.OS==='web'?{boxShadow:`0 12px 28px -22px ${mixColor(c.text,0.5)}`}:{})}}><CardSky radius={16} />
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
