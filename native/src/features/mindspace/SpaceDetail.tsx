import {SpaceProse} from './SpaceProse';
import React,{useRef,useState} from 'react';
import {ActionSheetIOS,Alert,KeyboardAvoidingView,Linking,Platform,Pressable,RefreshControl,ScrollView,TextInput,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Defs,RadialGradient,Rect,Stop} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {areaView} from '@/lib/lists/areas';
import {isDone,listAccents,pageDepth,PAGE_DEPTH,progress,type ListSection,type ListItem} from '@/lib/lists/model';
import {OverflowMenu,type OverflowAction} from '@native/components/OverflowMenu';
import {cardCosts,money,newCard,presetOf,safeHref,sectionGlyph,docText,headStyles,type CardData,type ListBlock,type BlockKind,type WidgetData} from '@/lib/lists/blocks';
import {frequencyGroups,itemGroups,itemSorts,sortItems,type ItemGroup,type ItemSort} from '@/lib/lists/order';
import {itemHistory,periodFor,plannedOn,scheduleState} from '@/lib/lists/schedule';
import {shiftDate} from '@/lib/dates';
import {shortDate} from '@/lib/display-date';
import {effectiveEvents,linkedTask,toggleViaPlanner} from '@/components/lists/taskLink';
import {Screen,Sheet} from '@native/components/Screen';
import {Divider} from '@native/components/Surfaces';
import {Text} from '@native/components/Text';
import {Icon,IconTile,type IconName} from '@native/components/Icon';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {Empty,ErrorState,Loading} from '@native/components/Feedback';
import {useToday} from '@native/data/hooks';
import {stores,useModule} from '@native/data/stores';
import {fonts,layout} from '@native/theme/tokens';
import {useTheme} from '@native/theme/ThemeProvider';
import {accentColor} from '@native/theme/accent';
import {spacePaint} from './paint';
import {SpaceInformation} from './SpaceInformation';
import {SolidChip} from './MindspaceArchive';
import {SpaceSettings} from './SpaceSettings';
import {SpaceContentPicker} from './SpaceContentPicker';
import {PrivatePhoto} from './media';
import {BlockEditor,SectionEditor,SpaceEditor,SpaceItemEditor} from './SpacesForms';
import {SaveTemplateButton} from './SpaceCardTools';
import {TemplateManager} from './SpaceTemplateManager';
import {MirrorBlock,MirrorDialog,MirrorNote,WidgetBlock,kindOf,openSpace} from './SpaceWidgets';
import {PageHero,PageTree,SpaceCrumbs,SubpageCards} from './SpacePages';
import {HeaderOptions,TileHead,type HeadChoice} from './SpaceTile';
import {SavePieceTemplate,UsePieceTemplate} from './SpaceTemplates';
import {SpaceCardLibrary} from './SpaceCardLibrary';
import {ShareDialog} from './SpaceShare';
import {NO_SCENE,sceneFor} from './SpaceLook';
import {SpaceScene} from './SpaceScene';
import {addItem,deleteSection,loadSpaces,moveSection,saveBlock,saveList,saveSection,deleteBlock,duplicateBlock,duplicateSection,moveBlockBy,moveBlockTo,removeEvent,toggleItem,useSpaces,addPage,patchBlock,realBlockId} from './spacesStore';

type View_='all'|'week'|'due'|'history';
const weekdayShort=(d:string)=>new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'}).format(new Date(`${d}T12:00:00Z`));
const shortDay=(d:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${d}T12:00:00Z`));
const mondayOf=(d:string)=>{const wd=new Date(`${d}T12:00:00Z`).getUTCDay();return shiftDate(d,-((wd+6)%7));};
const choose=(title:string,options:[string,()=>void,boolean?][])=>{
 if(Platform.OS==='ios')ActionSheetIOS.showActionSheetWithOptions({title,options:[...options.map(o=>o[0]),'Cancel'],cancelButtonIndex:options.length,destructiveButtonIndex:options.findIndex(o=>o[2])>=0?options.findIndex(o=>o[2]):undefined},i=>options[i]?.[1]());
 else Alert.alert(title,undefined,[...options.map(([text,onPress,destructive])=>({text,onPress,style:destructive?'destructive' as const:undefined})),{text:'Cancel',style:'cancel' as const}]);
};
/** Days until a dated space begins, or which day of it this is (SpaceHero countdown). */
function countdown(start:string|null|undefined,end:string|null|undefined,today:string){
 if(!start)return null;const d=(a:string,b:string)=>Math.round((Date.parse(`${b}T12:00:00Z`)-Date.parse(`${a}T12:00:00Z`))/86400000),until=d(today,start);
 if(until>1)return `in ${until} days`;if(until===1)return 'tomorrow';if(end&&today<=end)return `day ${d(start,today)+1} of ${d(start,end)+1}`;if(!end&&until===0)return 'today';return null;
}

/**
 * One space (components/lists/ListView.tsx at phone width, Spaces.css "Dec 4, phones"): ← All spaces; the compact hero
 * (icon tile, title, one-line description, chips, settings, the score); Group and Sort sharing one row; the section strip;
 * each section as a card with its colour down the left edge, its blocks and "Add content". Spaces 2.0: breadcrumbs, the
 * folding page tree, a page's own hero and subpage cards; "+ Add" holds content, cards, sections, pages and templates.
 */
export function SpaceScreen(){
 const {id,page:asked}=useLocalSearchParams<{id:string;page?:string}>(),s=useSpaces(),today=useToday(),[planner,plannerStore]=useModule(stores.planner),{theme}=useTheme(),c=theme.c,insets=useSafeAreaInsets();
 const [templates,setTemplates]=useState(false),[view,setView]=useState<View_>('all'),[settings,setSettings]=useState(false),[manage,setManage]=useState(false),[section,setSection]=useState<ListSection|null>(null),[item,setItem]=useState<ListItem|null>(null),[block,setBlock]=useState<ListBlock|null>(null),[addBlock,setAddBlock]=useState<string|null|undefined>(undefined),[addInto,setAddInto]=useState(false),[moving,setMoving]=useState<ListBlock|null>(null),[templateFrom,setTemplateFrom]=useState<CardData|null>(null);
 const [widget,setWidget]=useState<string|null>(null),[mirroring,setMirroring]=useState<string|null>(null),[heading,setHeading]=useState<string|null>(null),[naming,setNaming]=useState(false),[library,setLibrary]=useState<string|null|undefined>(undefined),[usingTpl,setUsingTpl]=useState(false),[sharing,setSharing]=useState(false),[savingSection,setSavingSection]=useState<ListSection|null>(null);
 const [adding,setAdding]=useState<Record<string,string>>({}),[newSection,setNewSection]=useState(''),[links,setLinks]=useState<Record<string,string>>({}),[heroSize,setHeroSize]=useState({w:0,h:0});
 const scroller=useRef<React.ComponentRef<typeof ScrollView>>(null),offsets=useRef(new Map<string,number>());
 const list=s.lists.find(l=>l.id===id);
 if(!s.loaded&&!s.error)return <Screen title="Space" back><Loading/></Screen>;
 if(!list)return <Screen title="Space" back>{s.error?<ErrorState message={s.error} onRetry={()=>void loadSpaces()}/>:<Empty icon="notes" title="This space is gone"/>}</Screen>;
 // Spaces 2.0: everything below reads this page only. Anything in a section follows its section's page.
 const pages=s.pages.filter(p=>p.listId===id),page=asked?pages.find(p=>p.id===asked)??null:null,pageId=page?.id??null,folder=s.folders.find(f=>f.id===list.folderId)??null;
 const sectionPage=new Map(s.sections.filter(x=>x.listId===id).map(x=>[x.id,x.pageId??null])),here=(x:{listId:string;sectionId:string|null;pageId?:string|null})=>x.listId===id&&(x.sectionId&&sectionPage.has(x.sectionId)?sectionPage.get(x.sectionId)!:x.pageId??null)===pageId;
 const sections=s.sections.filter(sec=>sec.listId===id&&(sec.pageId??null)===pageId).sort((a,b)=>a.position-b.position),allItems=s.items.filter(here),blocks=s.blocks.filter(here),onThisPage=s.pagesReady?{pageId}:{};
 const goPage=(to:string|null)=>{if(to!==pageId)openSpace(list.id,to);},canSubpage=!!pageId&&pageDepth(pages,pageId)<PAGE_DEPTH;
 const eventsOf=(i:ListItem)=>effectiveEvents(i,s.events,planner.state),order=(xs:ListItem[])=>sortItems(xs,list.itemSort,i=>eventsOf(allItems.find(it=>it.id===i)!),today),ready=s.loaded&&!s.error&&!s.busy;
 const paint=spacePaint(theme,list.accent,list.paint),accent=paint[0],accent2=paint[1]??mixColor(accent,.45,c.secondary);
 const prog=progress(allItems.filter(i=>i.linkKind!=='task'),s.events,today),pct=prog.total?prog.done/prog.total*100:0;
 const costs=cardCosts(blocks),when=countdown(list.startDate,list.endDate,today);
 const kinds={cards:blocks.filter(b=>b.kind==='card').length,notes:blocks.filter(b=>b.kind==='note').length,photos:blocks.reduce((n,b)=>n+(b.kind==='images'?((b.data as any).images??[]).length:0),0),links:blocks.filter(b=>b.kind==='link').length};
 const scheduled=allItems.some(i=>!!i.schedule),pageView=view==='all'&&list.itemGroup==='section';
 const unsorted=allItems.filter(i=>!i.sectionId||!sections.some(x=>x.id===i.sectionId));
 const weekDays=Array.from({length:7},(_,k)=>shiftDate(mondayOf(today),k)),weekEnd=weekDays[6];
 const anytime=view==='week'?allItems.filter(i=>{if(i.schedule?.mode!=='flexible')return false;const p=periodFor(i.schedule,today);return !!p&&p.start<=weekEnd&&p.end>=weekDays[0];}):[];
 const dueGroups:[string,ListItem[]][]=(()=>{if(view!=='due')return [];const soon=shiftDate(today,7),g:Record<string,ListItem[]>={'Missed or overdue':[],'Due now':[],'Coming up':[]};
  for(const it of allItems){if(it.schedule){const st=scheduleState(it.schedule,eventsOf(it),today);if(st.status==='completed'||st.status==='skipped')continue;if(st.overdue)g['Missed or overdue'].push(it);else if(st.due)g['Due now'].push(it);else if(st.planned&&st.planned<=soon)g['Coming up'].push(it);}
   else if(!it.completedAt&&it.dueDate){if(it.dueDate<today)g['Missed or overdue'].push(it);else if(it.dueDate===today)g['Due now'].push(it);else if(it.dueDate<=soon)g['Coming up'].push(it);}}
  return Object.entries(g).filter(([,x])=>x.length);})();
 const historyRows=view==='history'?allItems.filter(i=>i.schedule).flatMap(it=>itemHistory(it.schedule!,eventsOf(it),today,20).map(h=>({...h,item:it}))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,60):[];
 const allBlocks=s.blocks.filter(b=>b.listId===id),showTiles=pageView&&sections.length>0&&(list.sectionTiles??sections.length>=3);
 const newBlock=(sectionId:string|null,kind:BlockKind,data:any):ListBlock=>{const stamp=new Date().toISOString();return {id:crypto.randomUUID(),listId:list.id,...onThisPage,sectionId,kind,width:'full',position:blocks.filter(b=>b.sectionId===sectionId).length,data,createdAt:stamp,updatedAt:stamp};};

 // ── one row of a checklist (ItemRow): a square tick in the space's colour, the title, and its chips
 const itemRow=(it:ListItem,last:boolean)=>{
  const task=linkedTask(it,planner.state),effective={...it,...(task?{title:task.title,...(!it.schedule?{completedAt:task.complete?task.completedAt??'complete':null}:{})}:{})},events=eventsOf(it),done=isDone(effective,events,today),st=it.schedule?scheduleState(it.schedule,events,today):null;
  const chips:{text:string;tone?:'due'|'warn'}[]=[];
  if(st)chips.push({text:st.status==='skipped'?'Skipped':st.status==='completed'?'Done this period':st.overdue?`Missed ${st.missedSinceLast}`:st.planned&&st.planned!==today?new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'}).format(new Date(`${st.planned}T12:00:00Z`)):st.due?'Due':'Upcoming',tone:st.overdue&&!done?'warn':st.due&&!done?'due':undefined},{text:`↻ ${st.label.split(' · ')[0]}`});
  if(!st&&it.dueDate)chips.push({text:shortDate(it.dueDate),tone:!done&&it.dueDate<today?'warn':undefined});
  if(it.priority==='high')chips.push({text:'High',tone:'due'});
  for(const f of list.fields){const v=it.fieldValues[f.id];if(v!==undefined&&v!==null&&v!==''&&v!==false)chips.push({text:f.type==='checkbox'?f.name:f.type==='number'?`${f.name} ${v}`:String(v)});}
  if(it.linkKind==='task')chips.push({text:'Planner'});
  const toggle=()=>{if(!ready)return;if(it.linkKind==='task'){if(planner.loaded&&!planner.error&&task)toggleViaPlanner(it,plannerStore.dispatch,today);}else void toggleItem(it,today);};
  return <View key={it.id} style={{flexDirection:'row',alignItems:'flex-start',gap:8,paddingVertical:3,borderBottomWidth:last?0:1,borderStyle:'dashed',borderColor:c.divider}}>
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:done}} accessibilityLabel={`${done?'Mark not done':'Mark done'}: ${effective.title}`} onPress={toggle} style={{width:32,height:32,alignItems:'center',justifyContent:'center'}}>
    <View style={{width:18,height:18,borderRadius:5,borderWidth:1,borderColor:done?'transparent':mixColor(accent,.7,c.cardInk),backgroundColor:done?accent:'transparent',alignItems:'center',justifyContent:'center'}}>{done?<Icon name="check" size={12} color="#fff" strokeWidth={2.6}/>:null}</View>
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={`${effective.title}. Details`} onPress={()=>setItem(it)} style={{flex:1,minHeight:32,flexDirection:'row',flexWrap:'wrap',alignItems:'center',alignContent:'center',columnGap:8,rowGap:4}}>
    <Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:21.6,color:done?c.cardMuted:c.cardInk,textDecorationLine:done?'line-through':'none',textDecorationColor:mixColor(accent,.6)}}>{effective.title}</Text>
    {chips.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{chips.map((x,i)=><Text key={i} style={{paddingVertical:1,paddingHorizontal:7,borderWidth:1,borderRadius:999,borderColor:x.tone==='due'?c.selectedBorder:x.tone==='warn'?c.primary:c.border,color:x.tone==='due'?c.selectedText:x.tone==='warn'?c.primary:c.cardMuted,fontFamily:fonts.ui,fontSize:10.88,lineHeight:16.32}}>{x.text}</Text>)}</View>:null}
   </Pressable>
  </View>;
 };
 // ── "+ Add an item" (QuickAdd): a bare input after a bold +
 const quickAdd=(key:string,sectionId:string|null,blockId?:string)=>{
  const submit=async()=>{const text=adding[key]?.trim();if(!text)return;setAdding(a=>({...a,[key]:''}));await addItem(list.id,sectionId,text,blockId,pageId);};
  return <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{width:32,textAlign:'center',fontFamily:fonts.uiBold,fontSize:14,color:accent}}>+</Text>
   <TextInput accessibilityLabel="Add an item" placeholder="Add an item" placeholderTextColor={c.cardMuted} value={adding[key]??''} onChangeText={t=>setAdding(a=>({...a,[key]:t}))} onSubmitEditing={()=>void submit()} returnKeyType="done" style={{flex:1,minHeight:34,paddingVertical:1,paddingHorizontal:2,fontFamily:fonts.ui,fontSize:14.08,color:c.cardInk}}/></View>;
 };
 // ── block tools: on a touch screen Production keeps them visible at .75 in the block's corner
 // ── a block's one ⋯ (BlockShell's GlassPopover): edit, side by side / full width, move, move to section, shows as, duplicate, save as template, delete
 const tools=(b:ListBlock,inline?:boolean)=>{
  const area=blocks.filter(x=>x.sectionId===b.sectionId).sort((x,y)=>x.position-y.position),k=area.findIndex(x=>x.id===b.id),card=b.kind==='card'?b.data as CardData:null,mirror=b.kind==='mirror',src=mirror?s.blocks.find(x=>x.id===b.sourceId):undefined,list_=b.kind==='checklist',name=mirror?'mirror':b.kind==='images'?'photos':b.kind;
  const real=async(go:(rid:string)=>unknown)=>{const rid=await realBlockId(b.id,list.id,b.sectionId,pageId);if(rid)await go(rid);},count=list_?allItems.filter(i=>i.sectionId===b.sectionId&&(i.blockId===b.id||!i.blockId)).length:0;
  const acts:OverflowAction[]=[
   ...(list_||(mirror&&!src)?[]:[{id:'edit',icon:'edit',label:'Edit',onSelect:()=>b.kind==='widget'?setWidget(b.id):setBlock(src??b)}]),
   ...(['note','checklist','images','widget','card'].includes(b.kind)?[{id:'head',icon:'sparkle',label:list_&&!(b.data as any).title?'Name and icon…':'Header and icon…',onSelect:()=>void real(setHeading)}]:[]),
   ...(b.kind!=='heading'&&!b.virtual?[{id:'width',icon:'columns',label:b.width==='half'?'Full width':'Side by side',onSelect:()=>void real(rid=>{const cur=rid===b.id?b:null;if(cur)return saveBlock({...cur,width:cur.width==='half'?'full':'half',updatedAt:new Date().toISOString()});})}]:[]),
   ...(k>0&&!b.virtual?[{id:'up',icon:'arrow',iconRotate:-90,label:'Move up',onSelect:()=>void moveBlockBy(b.id,-1)}]:[]),
   ...(k>=0&&k<area.length-1?[{id:'down',icon:'arrow',iconRotate:90,label:'Move down',onSelect:()=>void moveBlockBy(b.id,1)}]:[]),
   ...(b.virtual?[]:[{id:'moveto',icon:'sort',label:'Move to section…',onSelect:()=>setMoving(b)}]),
   ...(card||src?[{id:'mirror',icon:'link',label:'Mirror to another place…',onSelect:()=>setMirroring(src?.id??b.id)}]:[]),
   ...(src?[{id:'orig',icon:'page',label:'Go to the original',onSelect:()=>openSpace(src.listId,src.pageId)}]:[]),
   ...(list_||(mirror&&!src)?[]:[{id:'dup',icon:'sparkle',label:card?'Duplicate (separate copy)':mirror?'Make a separate copy':'Duplicate',onSelect:()=>void duplicateBlock(b.id)}]),
   ...(card?[{id:'tpl',icon:'bookmark',label:'Save as card template…',onSelect:()=>setTemplateFrom(card)}]:[]),
   ...(b.virtual?[]:[{id:'delete',icon:'trash',label:mirror?'Remove mirror':list_&&count?`Delete checklist and its ${count} item${count===1?'':'s'}`:'Delete',destructive:true,onSelect:()=>void deleteBlock(b.id)}]),
  ];
  return <View style={inline?undefined:{position:'absolute',top:4,right:4,zIndex:4}}><OverflowMenu label={`this ${name}`} width={264} actions={acts}
   slot={card?{after:'moveto',render:close=><View accessibilityRole="radiogroup" accessibilityLabel="Shows as" style={{flexDirection:'row',gap:2,marginTop:2,marginHorizontal:4,marginBottom:4,padding:2,borderRadius:10,backgroundColor:c.surfaceControl}}>{([['card','Full card'],['collapsible','Collapsible'],['row','Compact row']] as const).map(([v,l])=>{const on=(card.display??'card')===v;return <Pressable key={v} accessibilityRole="radio" accessibilityState={{selected:on}} onPress={()=>{close();void saveBlock({...b,data:{...card,display:v==='card'?undefined:v},...(v==='row'?{width:'full' as const}:{}),updatedAt:new Date().toISOString()});}} style={{flex:1,minHeight:30,paddingHorizontal:6,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:on?c.surface:'transparent',boxShadow:on?`0 1px 3px ${mixColor(c.text,.15)}`:undefined}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:11.52,color:on?c.text:c.muted}}>{l}</Text></Pressable>;})}</View>}:undefined}
   trigger={(open,isOpen)=><Pressable accessibilityRole="button" accessibilityLabel={`Options for this ${name}`} accessibilityState={{expanded:isOpen}} hitSlop={6} onPress={open} style={{width:28,height:28,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:isOpen?c.washSecondary:'transparent'}}><Icon name="more" size={16} color={card?c.primary:c.cardMuted}/></Pressable>}/></View>;
 };
 const renderBlock=(b:ListBlock,items:ListItem[])=>{
  const d=b.data as any,head=(h:HeadChoice)=>patchBlock(b.id,h),rename=(title:string)=>patchBlock(b.id,{title:title||undefined});
  if(b.kind==='mirror')return <MirrorBlock key={b.id} block={b} accent={accent} onEdit={setBlock} menu={tools(b,true)}/>;
  if(b.kind==='widget')return <WidgetBlock key={b.id} block={b} today={today} paint={paint} editing={widget===b.id} onEditing={v=>setWidget(v?b.id:null)} menu={tools(b,true)} onOpen={cid=>{const x=s.blocks.find(y=>y.id===cid);if(x)setBlock(x);}}/>;
  if(b.kind==='card')return <View key={b.id} style={{gap:6}}><SpaceInformation data={d as CardData} accent={accent} onEdit={()=>setBlock(b)} menu={tools(b,true)}/><MirrorNote cardId={b.id} accent={accent}/></View>;
  if(b.kind==='checklist'){const sorted=order(items);return <View key={b.id} style={{gap:0}}>{d.title||d.icon?<TileHead icon={d.icon} head={d.head} glyph="checklist" tone={2} title={d.title??''} placeholder="Checklist name" label="Checklist name" onHead={head} onTitle={rename} menu={tools(b,true)}/>:sorted.length?tools(b):null}{sorted.map((it,i)=>itemRow(it,i===sorted.length-1))}{quickAdd(b.id,b.sectionId,b.virtual?undefined:b.id)}</View>;}
  if(b.kind==='images'){const images=d.images??[];return <View key={b.id} style={{gap:8}}>
   {d.title||d.icon?<TileHead icon={d.icon} head={d.head} glyph="camera" tone={1} title={d.title??''} placeholder="Name these photos" label="Photos name" onHead={head} onTitle={rename} menu={tools(b,true)}/>:tools(b)}
   {images.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10}}>{images.map((image:any)=><View key={image.id} style={{width:220,gap:6}}><PrivatePhoto path={image.path} alt={image.caption??''}/>{image.caption?<Text variant="meta" tone="muted">{image.caption}</Text>:null}</View>)}</ScrollView>
    :<Pressable accessibilityRole="button" accessibilityLabel="Add photos" onPress={()=>setBlock(b)} style={{alignItems:'center',gap:4,paddingVertical:22,paddingHorizontal:14,borderRadius:16,borderWidth:1.5,borderStyle:'dashed',borderColor:mixColor(accent,.35,c.border)}}>
     <View style={{width:92,height:56,marginBottom:4}}>{([[c.chart5,c.chart2,-14,-20],[c.chart1,c.chart3,0,0],[c.chart4,c.chart6,12,20]] as const).map(([a,z,rot,dx],i)=><View key={i} style={{position:'absolute',top:6,left:28,width:36,height:42,borderRadius:5,padding:4,paddingBottom:8,backgroundColor:c.surface,boxShadow:`0 0 0 1px ${c.border}, 0 6px 12px -8px ${c.cardInk}`,transform:[{rotate:`${rot}deg`},{translateX:dx}]}}><LinearGradient colors={[a??c.primary,z??c.secondary]} start={{x:.33,y:.03}} end={{x:.67,y:.97}} style={{flex:1,borderRadius:2}}/></View>)}</View>
     <Text style={{fontFamily:fonts.uiBold,fontSize:14.72,lineHeight:22.08,color:c.cardInk}}>Add photos</Text>
     <Text style={{fontFamily:fonts.ui,fontSize:12.16,lineHeight:18.24,color:c.cardMuted,textAlign:'center'}}>Choose or paste images. Screenshots of pins and posts work too.</Text>
    </Pressable>}
  </View>;}
  if(b.kind==='link'){
   if(!d.url){const save=()=>{const url=links[b.id]?.trim();if(url&&!b.virtual)void saveBlock({...b,data:{...d,url},updatedAt:new Date().toISOString()});};
    return <View key={b.id} style={{gap:8,paddingVertical:10,paddingHorizontal:12,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:mixColor(c.surface,.62),boxShadow:'inset 0 1px 0 rgba(255,255,255,.3)'}}>{tools(b)}
     <View style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,marginRight:30}}><Icon name="link" size={15} color={c.cardMuted}/>
      <TextInput accessibilityLabel="Paste a link" autoCapitalize="none" keyboardType="url" placeholder="Paste a link: Instagram, Pinterest, a shop…" placeholderTextColor={c.cardMuted} value={links[b.id]??''} onChangeText={t=>setLinks(x=>({...x,[b.id]:t}))} onSubmitEditing={save} onEndEditing={save} style={{flex:1,minHeight:44,fontFamily:fonts.ui,fontSize:14.08,color:c.cardInk}}/></View></View>;}
   return <View key={b.id}><Pressable accessibilityRole="link" onPress={()=>{const url=safeHref(d.url);if(url)void Linking.openURL(url);}} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10,paddingLeft:10,paddingRight:14,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle}}>
    <View style={{flex:1,gap:2,paddingRight:40}}><Text numberOfLines={2} style={{fontFamily:fonts.editorial,fontSize:16,lineHeight:20,color:c.cardInk}}>{d.title||d.url}</Text>{d.note?<Text numberOfLines={2} style={{fontFamily:fonts.ui,fontSize:13.44,color:c.cardInk}}>{d.note}</Text>:null}<Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:11.52,color:c.cardMuted}}>↗ {d.url}</Text></View></Pressable>{tools(b)}</View>;
  }
  if(b.kind==='note')return <View key={b.id} style={{gap:6}}>{d.title||d.icon?<TileHead icon={d.icon} head={d.head} glyph="quill" tone={6} title={d.title??''} placeholder="Name this note" label="Note name" onHead={head} onTitle={rename} menu={tools(b,true)}/>:tools(b)}{d.doc?<SpaceProse doc={d.doc} accent={accent} onEdit={()=>setBlock(b)}/>:d.text?.trim()?<Pressable accessibilityRole="button" accessibilityLabel="Edit note" onPress={()=>setBlock(b)}><Text style={{fontSize:15.2,lineHeight:25,color:c.cardInk}}>{d.text}</Text></Pressable>:<SpaceProse accent={accent} onEdit={()=>setBlock(b)}/>}</View>;
  if(b.kind==='heading')return d.style==='divider'?<View key={b.id} style={{minHeight:30,justifyContent:'center',paddingRight:36}}><Divider/>{tools(b)}</View>:<View key={b.id}><Pressable accessibilityRole="button" accessibilityHint="Edit heading" onPress={()=>setBlock(b)} style={{minHeight:32,justifyContent:'center',paddingRight:36}}><Text style={{fontFamily:fonts.editorial,fontSize:18,color:c.cardInk}}>{d.text}</Text></Pressable>{tools(b)}</View>;
  return null;
 };
 // ── "+ Add content" and "+ Another …" (AddBlock)
 const addRow=(sectionId:string|null,areaBlocks:ListBlock[],empty:boolean)=>{
  const here=[...new Set(areaBlocks.filter(b=>b.kind==='card'&&!(b.data as CardData).template).map(b=>(b.data as CardData).preset))].slice(0,2);
  return <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,...(empty?{paddingVertical:10,paddingHorizontal:12,borderWidth:1,borderStyle:'dashed',borderColor:c.border,borderRadius:14}:null)}}>
   <Pressable accessibilityRole="button" disabled={!ready||!s.blocksReady} onPress={()=>{setAddInto(false);setAddBlock(sectionId);}} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,minHeight:34,paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:mixColor(accent,.55,c.border),backgroundColor:mixColor(accent,pressed?.18:.1,c.surface)})}><Icon name="plus" size={14} color={accent}/><Text style={{fontFamily:fonts.uiBold,fontSize:12.48,color:c.cardInk}}>Add content</Text></Pressable>
   {empty?<Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.cardMuted}}>A checklist, note, photos, a link or an info card.</Text>
    :here.map(p=><Pressable key={p} accessibilityRole="button" disabled={!ready||!s.blocksReady} onPress={()=>setBlock(newBlock(sectionId,'card',newCard(p as CardData['preset'])))} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,minHeight:32,paddingHorizontal:12,borderRadius:999,borderWidth:1,borderStyle:'dashed',borderColor:mixColor(accent,.4,c.border),backgroundColor:pressed?mixColor(accent,.1):'transparent'})}><Icon name="plus" size={13} color={c.cardMuted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.48,color:c.cardMuted}}>Another {presetOf(p).add.toLowerCase()}</Text></Pressable>)}
  </View>;
 };
 // ── the section "…" (SectionBlock's GlassPopover): every action Production lists, with the colour swatches after "description"
 const sectionMenu=(sec:ListSection,i:number)=>{
  const acts:OverflowAction[]=[
   ...(s.blocksReady?[{id:'add',icon:'plus',label:'Add content…',onSelect:()=>{if(sec.collapsed)void saveSection({...sec,collapsed:false});setAddInto(false);setAddBlock(sec.id);}}]:[]),
   {id:'collapse',icon:sec.collapsed?'eye':'eye-off',label:sec.collapsed?'Expand section':'Collapse section',onSelect:()=>void saveSection({...sec,collapsed:!sec.collapsed})},
   {id:'icon',icon:'sparkle',label:sec.icon?'Change icon':'Add an icon',onSelect:()=>setSection(sec)},
   ...(sec.icon?[{id:'noicon',icon:'close',label:'Remove icon',onSelect:()=>void saveSection({...sec,icon:null})}]:[]),
   {id:'desc',icon:'edit',label:sec.description?'Edit description':'Add a description',onSelect:()=>setSection(sec)},
   ...(i>0?[{id:'up',icon:'arrow',iconRotate:-90,label:'Move up',onSelect:()=>void moveSection(sec.id,-1)}]:[]),
   ...(i<sections.length-1?[{id:'down',icon:'arrow',iconRotate:90,label:'Move down',onSelect:()=>void moveSection(sec.id,1)}]:[]),
   ...(s.spaceTemplatesReady?[{id:'tpl',icon:'bookmark',label:'Save as template…',onSelect:()=>setSavingSection(sec)}]:[]),
   ...(s.blocksReady?[{id:'dup',icon:'columns',label:'Duplicate structure',onSelect:()=>void duplicateSection(sec.id,false,today)},{id:'dupc',icon:'sparkle',label:'Duplicate with content',onSelect:()=>void duplicateSection(sec.id,true,today)}]:[]),
   {id:'delete',icon:'trash',label:'Delete section',destructive:true,onSelect:()=>void deleteSection(sec.id)},
  ];
  const swatch=(on:boolean,label:string,fill:React.ReactNode,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:on}} hitSlop={6} onPress={onPress} style={{width:22,height:22,borderRadius:11,borderWidth:2,borderColor:on?c.background:'transparent',overflow:'hidden',boxShadow:on?`0 0 0 2px ${c.selectedBorder}`:`0 0 0 1px ${c.border}`}}>{fill}</Pressable>;
  return <OverflowMenu label={sec.title} width={250} actions={acts} trigger={(open,isOpen)=><Pressable accessibilityRole="button" accessibilityLabel={`Options for ${sec.title}`} accessibilityState={{expanded:isOpen}} hitSlop={8} onPress={open} style={{width:30,height:28,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:isOpen?c.washSecondary:'transparent'}}><Icon name="more" size={16} color={c.cardMuted}/></Pressable>}
   slot={{after:'desc',render:()=><View accessibilityRole="radiogroup" accessibilityLabel={`Colour for ${sec.title}`} style={{flexDirection:'row',flexWrap:'wrap',gap:8,paddingTop:8,paddingHorizontal:12,paddingBottom:10}}>
    {swatch(!sec.accent,'List colour',<LinearGradient colors={[c.primary,c.secondary,c.pop??c.primary,c.primary]} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1}}/>,()=>void saveSection({...sec,accent:null}))}
    {listAccents.map(a=>swatch(sec.accent===a,a,<View style={{flex:1,backgroundColor:accentColor(theme,a)}}/>,()=>void saveSection({...sec,accent:a})))}
   </View>}}/>;
 };
 // ── one section card (SectionBlock): glass edge, the colour strip down the left, header, then its blocks
 const sectionCard=(sec:ListSection|null,items:ListItem[],i:number,title?:string)=>{
  const sorted=order(items),p=progress(sorted,sorted.flatMap(it=>eventsOf(it)),today),done=p.total>0&&p.done===p.total,collapsed=!!sec?.collapsed;
  const edgeA=sec?.accent?accentColor(theme,sec.accent):accent,edgeB=sec?.accent?mixColor(edgeA,.45,c.secondary):accent2,rootAlone=!sec&&!title&&!sections.length,pageMode=!title&&list.itemGroup==='section';
  const area=pageMode?areaView(list.id,sec?.id??null,blocks,items,!!sec||!sections.length):null;
  return <View key={sec?.id??title??'root'} onLayout={e=>{if(sec)offsets.current.set(sec.id,e.nativeEvent.layout.y);}}>
   <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{borderRadius:18,padding:1}}>
    <View style={{borderRadius:17,backgroundColor:c.surface,overflow:'hidden',paddingTop:rootAlone?6:12,paddingRight:12,paddingBottom:10,paddingLeft:rootAlone?12:20,gap:6}}>
     {rootAlone?null:<LinearGradient pointerEvents="none" colors={[edgeA,edgeB]} style={{position:'absolute',left:0,top:0,bottom:0,width:6}}/>}
     {rootAlone?null:<View style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:36}}>
      {sec?<>
       <Pressable accessibilityRole="button" accessibilityLabel={`Reorder ${sec.title}`} onPress={()=>choose(sec.title,[...(i>0?[['Move up',()=>void moveSection(sec.id,-1)] as [string,()=>void]]:[]),...(i<sections.length-1?[['Move down',()=>void moveSection(sec.id,1)] as [string,()=>void]]:[])])} style={{width:22,height:32,borderRadius:8,alignItems:'center',justifyContent:'center'}}><Icon name="grip" size={14} color={c.cardMuted}/></Pressable>
       {sec.icon?<Pressable accessibilityRole="button" accessibilityLabel={`Change icon for ${sec.title}`} onPress={()=>setSection(sec)} style={{width:34,height:34,borderRadius:11,alignItems:'center',justifyContent:'center',backgroundColor:mixColor(edgeA,.16),boxShadow:`inset 0 0 0 1px ${mixColor(edgeA,.3)}`}}><Text style={{fontSize:20,lineHeight:24}}>{sec.icon}</Text></Pressable>:null}
       <Pressable accessibilityRole="button" accessibilityLabel={`Section name: ${sec.title}. Edit`} onPress={()=>setSection(sec)} style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:12.8,lineHeight:19.2,letterSpacing:1.15,textTransform:'uppercase',color:c.cardInk}}>{sec.title}</Text>{sec.description?<Text numberOfLines={2} style={{fontFamily:fonts.ui,fontSize:12.16,color:c.cardMuted}}>{sec.description}</Text>:null}</Pressable>
      </>:<Text style={{flex:1,fontFamily:fonts.uiBold,fontSize:12.8,lineHeight:19.2,letterSpacing:1.15,textTransform:'uppercase',color:c.cardInk}}>{title??(blocks.some(x=>x.kind!=='checklist')?'On this page':'Items')}</Text>}
      {collapsed?<Text style={{fontFamily:fonts.ui,fontSize:11.52,color:c.cardMuted}}>Collapsed</Text>:null}
      {p.total>0?<Text style={{paddingVertical:1,paddingHorizontal:9,borderRadius:999,overflow:'hidden',backgroundColor:mixColor(done?c.secondary:edgeA,.14),fontFamily:fonts.ui,fontSize:11.52,lineHeight:17.28,color:c.cardMuted}}>{p.done}/{p.total}</Text>:null}
      {sec?sectionMenu(sec,i):null}
     </View>}
     {!collapsed?(area?<View style={{gap:8}}>
      {area.blocks.length?<View style={{gap:10}}>{area.blocks.map(b=>renderBlock(b,area.itemsOf.get(b.id)??[]))}</View>:null}
      {s.blocksReady?addRow(sec?.id??null,area.blocks,!items.length&&area.blocks.every(x=>x.virtual)):null}
     </View>:<View>{sorted.map((it,k)=>itemRow(it,k===sorted.length-1))}{quickAdd(`g:${sec?.id??title}`,sec?.id??null)}</View>):null}
    </View>
   </LinearGradient>
  </View>;
 };

 // ── the top of a page (ListView's RootTiles): what belongs to no section stands on its own, each block its own tile, never
 // gathered into an "Unsorted" box (her Dec 30 ask). An empty space keeps its invitation.
 const rootTiles=()=>{
  const area=areaView(list.id,null,blocks,unsorted,false),shown=area.blocks.filter(b=>!b.virtual||(area.itemsOf.get(b.id)??[]).length>0);
  if(!shown.length)return sections.length?null:sectionCard(null,unsorted,-1);
  return shown.map(b=>{const body=renderBlock(b,area.itemsOf.get(b.id)??[]);
   // Cards, widgets, mirrors and saved links are containers already; writing, checklists and photos get the section surface.
   return ['note','checklist','images'].includes(b.kind)?<View key={b.id} style={{paddingVertical:14,paddingHorizontal:16,borderRadius:18,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,overflow:'hidden'}}><View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:3,backgroundColor:accent}}/>{body}</View>:body;});
 };

 const headed=heading?blocks.find(b=>b.id===heading):undefined;
 const chip=(icon:string|null,label:React.ReactNode,key:string)=><View key={key} style={{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:3,paddingHorizontal:10,borderRadius:999,backgroundColor:c.surfaceControl}}>{icon?<Icon name={icon} size={12} color={c.cardMuted}/>:null}<Text style={{fontFamily:fonts.uiSemibold,fontSize:11.52,lineHeight:17.28,color:c.cardMuted}}>{label}</Text></View>;
 const tool=(label:string,value:string,options:{id:string;label:string}[],onSelect:(v:string)=>void)=><ChoiceMenu variant="tool" label={label} value={value} options={options} onSelect={onSelect} style={{flex:1,minWidth:0}}/>;

 return <Screen title="Spaces" back scroll={false}>
  <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
  <ScrollView ref={scroller} style={{flex:1}} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" stickyHeaderIndices={showTiles?[3]:undefined}
   contentContainerStyle={{paddingHorizontal:layout.gutter,paddingTop:2,paddingBottom:insets.bottom+16,gap:12}}
   refreshControl={<RefreshControl refreshing={false} onRefresh={()=>void loadSpaces()} tintColor={c.navIcon}/>}>
   {/* 0: ← All spaces (and any error / saving line) */}
   <View style={{gap:4}}>
    <SpaceCrumbs list={list} folder={folder} pages={pages} pageId={pageId} onLibrary={()=>router.navigate('/spaces')} onFolder={f=>router.navigate({pathname:'/spaces',params:{folder:f}})} onPage={goPage}/>
    {s.pagesReady&&pages.length?<PageTree list={list} pages={pages} pageId={pageId} onPage={goPage}/>:null}
    {s.error?<ErrorState message={s.error} onRetry={()=>void loadSpaces()}/>:null}{s.busy?<Text variant="meta" tone="muted">Saving…</Text>:null}
   </View>
   {/* 1: the hero */}
   {page?<PageHero key={page.id} list={list} pages={pages} page={page} accent={accent} today={today} onPage={goPage} onShare={list.isTemplate?undefined:()=>setSharing(true)}/>:<LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{borderRadius:20,padding:1,boxShadow:'0 8px 28px rgba(40,60,50,.12)'}}>
    <View onLayout={e=>setHeroSize({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})} style={{borderRadius:19,backgroundColor:c.surface,paddingVertical:12,paddingHorizontal:14,gap:8,overflow:'hidden'}}>
     {heroSize.w?<Svg pointerEvents="none" width={heroSize.w} height={heroSize.h} style={{position:'absolute',left:0,top:0}}>
      <Defs>
       <RadialGradient id="hw1" cx={heroSize.w} cy={0} r={heroSize.w*0.6} rx={heroSize.w*0.6} ry={heroSize.h*1.2} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={accent} stopOpacity={0.2}/><Stop offset="0.62" stopColor={accent} stopOpacity={0}/></RadialGradient>
       <RadialGradient id="hw2" cx={0} cy={heroSize.h} r={heroSize.w*0.4} rx={heroSize.w*0.4} ry={heroSize.h*0.9} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={accent2} stopOpacity={0.14}/><Stop offset="0.62" stopColor={accent2} stopOpacity={0}/></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={heroSize.w} height={heroSize.h} fill="url(#hw1)"/><Rect x={0} y={0} width={heroSize.w} height={heroSize.h} fill="url(#hw2)"/>
     </Svg>:null}
     {list.cover?<PrivatePhoto path={list.cover.image.path} height={120}/>:list.scene!==undefined&&list.scene!==NO_SCENE?<View style={{height:92,marginTop:-12,marginHorizontal:-14,overflow:'hidden'}}><SpaceScene seed={list.id} kind={sceneFor(list,allBlocks)} colors={paint} height={92}/></View>:null}
     <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
      <Pressable accessibilityRole="button" accessibilityLabel={list.icon?`Space icon: ${list.icon}`:'Space icon'} onPress={()=>setSettings(true)} style={{width:44,height:44,borderRadius:13,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:mixColor(accent,.45),overflow:'hidden',boxShadow:`0 12px 26px -14px ${accent}, inset 0 1px 0 rgba(255,255,255,.45)`}}>
       <LinearGradient colors={[mixColor(accent,.3,'#ffffff'),mixColor(accent,.16,'#ffffff')]} start={{x:.25,y:.07}} end={{x:.75,y:.93}} style={{position:'absolute',left:0,top:0,right:0,bottom:0}}/>
       {list.icon?<Text style={{fontSize:22.4,lineHeight:28}}>{list.icon}</Text>:<Icon name="plus" size={15} color={c.cardInk}/>}
      </Pressable>
      <View style={{flex:1,minWidth:0,gap:1,paddingRight:list.isTemplate?44:78}}>
       <Text style={{fontFamily:fonts.editorialItalic,fontSize:23.2,lineHeight:25.52,color:c.cardInk}}>{list.title}</Text>
       {list.description?<Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:12.8,lineHeight:19.2,color:c.cardMuted}}>{list.description}</Text>:<Text accessibilityRole="button" onPress={()=>setSettings(true)} style={{fontFamily:fonts.ui,fontStyle:'italic',fontSize:12.8,lineHeight:19.2,color:c.cardMuted}}>Add a description</Text>}
       {list.startDate||costs.count>0||kinds.cards+kinds.notes+kinds.photos+kinds.links>0?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:2}}>
        {list.startDate?chip('calendar',<>{shortDate(list.startDate)}{list.endDate&&list.endDate!==list.startDate?` – ${shortDate(list.endDate)}`:''}{when?<Text style={{fontFamily:fonts.uiBold}}> {when}</Text>:null}</>,'date'):null}
        {costs.count>0?chip('money',`${money(String(costs.total))} noted`,'money'):null}
        {kinds.cards?chip(null,`${kinds.cards} card${kinds.cards===1?'':'s'}`,'cards'):null}{kinds.notes?chip(null,`${kinds.notes} note${kinds.notes===1?'':'s'}`,'notes'):null}
        {kinds.photos?chip(null,`${kinds.photos} photo${kinds.photos===1?'':'s'}`,'photos'):null}{kinds.links?chip(null,`${kinds.links} link${kinds.links===1?'':'s'}`,'links'):null}
       </View>:null}
      </View>
      {!list.isTemplate?<Pressable accessibilityRole="button" accessibilityLabel="Share this space" onPress={()=>setSharing(true)} style={{position:'absolute',top:-2,right:38,width:32,height:32,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:'rgba(255,255,255,.32)',alignItems:'center',justifyContent:'center'}}><Icon name="share" size={16} color={c.cardInk}/></Pressable>:null}
      <Pressable accessibilityRole="button" accessibilityLabel="Space settings" onPress={()=>setManage(true)} style={{position:'absolute',top:-2,right:0,width:32,height:32,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:'rgba(255,255,255,.32)',alignItems:'center',justifyContent:'center'}}><Icon name="settings" size={16} color={c.cardInk}/></Pressable>
     </View>
     {prog.total>0?<View style={{marginTop:2,paddingTop:8,borderTopWidth:1,borderColor:c.divider,gap:4}}>
      <View style={{flexDirection:'row',alignItems:'baseline',gap:12}}><Text style={{fontFamily:fonts.editorial,fontSize:21.6,lineHeight:24,color:c.cardInk}}>{Math.round(pct)}%</Text><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.8,lineHeight:19.2,color:c.cardMuted}}>{prog.done} of {prog.total} done</Text></View>
      <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(pct)}} style={{height:5,borderRadius:999,backgroundColor:mixColor(c.cardInk,.12),overflow:'hidden'}}>{pct?<LinearGradient colors={paint.length>2?paint:[accent,c.secondary]} start={{x:0,y:0}} end={{x:1,y:0}} style={{width:`${pct}%`,height:5,borderRadius:999}}/>:null}</View>
     </View>:null}
    </View>
   </LinearGradient>}
   {/* 2: views (only for scheduled spaces), then Group and Sort sharing one row */}
   <View style={{gap:8}}>
    <SubpageCards pages={pages} parentId={pageId} listId={list.id} paint={paint} onPage={goPage}/>
    {scheduled?<View style={{flexDirection:'row',gap:6}}>{(['all','week','due','history'] as View_[]).map((v,k)=><SolidChip key={v} index={k} on={view===v} label={v==='all'?'Page':v==='week'?'This week':v==='due'?'Due':'History'} onPress={()=>setView(v)}/>)}</View>:null}
    {view==='all'?<View style={{flexDirection:'row',gap:8}}>
     <OverflowMenu label="this page" width={270} actions={[
      ...(s.blocksReady?[{id:'content',icon:'plus' as IconName,label:'Content: note, checklist, photos, widget',onSelect:()=>{setAddInto(true);setAddBlock(null);}},{id:'card',icon:'layers' as IconName,label:'Cards',onSelect:()=>setLibrary(null)}]:[]),
      {id:'section',icon:'columns',label:'Section',onSelect:()=>{setNewSection('');setNaming(true);}},
      ...(s.pagesReady?[{id:'page',icon:'page' as IconName,label:'Page',onSelect:()=>void addPage(list.id,null,'Untitled page').then(p=>{if(p)goPage(p);})},...(canSubpage?[{id:'sub',icon:'page' as IconName,label:'Subpage here',onSelect:()=>void addPage(list.id,pageId,'Untitled page').then(p=>{if(p)goPage(p);})}]:[])]:[]),
      ...(s.blocksReady&&s.spaceTemplatesReady?[{id:'tpl',icon:'bookmark' as IconName,label:'From a template',onSelect:()=>setUsingTpl(true)}]:[])]}
      trigger={(open,isOpen)=><Pressable accessibilityRole="button" accessibilityLabel="Add to this page" accessibilityState={{expanded:isOpen}} hitSlop={5} disabled={!ready} onPress={open} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,height:34,paddingHorizontal:14,borderRadius:10,backgroundColor:c.action,opacity:pressed?.8:1})}><Icon name="plus" size={14} color={c.onAccent}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.4,color:c.onAccent}}>Add</Text></Pressable>}/>
     {tool('Group by',list.itemGroup,itemGroups.map(g=>({id:g.id,label:`Group: ${g.label}`})),v=>void saveList({...list,itemGroup:v as ItemGroup,updatedAt:new Date().toISOString()}))}
     {tool('Sort by',list.itemSort,itemSorts.map(g=>({id:g.id,label:`Sort: ${g.label}`})),v=>void saveList({...list,itemSort:v as ItemSort,updatedAt:new Date().toISOString()}))}
    </View>:null}
   </View>
   {/* 3: the section strip (sticky while scrolling) */}
   {showTiles?<View style={{borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:mixColor(c.surface,.82),padding:6,boxShadow:`0 10px 28px -22px ${mixColor(c.cardInk,.6)}`}}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:4}}>
     {sections.map((sec,i)=>{const its=allItems.filter(x=>x.sectionId===sec.id),bl=blocks.filter(b=>b.sectionId===sec.id&&!b.virtual),count=its.length+bl.filter(b=>b.kind!=='checklist'&&b.kind!=='heading').length;
      return <Pressable key={sec.id} accessibilityRole="button" accessibilityLabel={`Jump to ${sec.title}`} onPress={()=>{const y=offsets.current.get(sec.id);if(y!==undefined)scroller.current?.scrollTo({y:Math.max(0,y-64),animated:true});}} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:8,paddingVertical:5,paddingLeft:6,paddingRight:12,borderRadius:13,backgroundColor:pressed?mixColor(c.primary,.1):'transparent'})}>
       <IconTile name={sectionGlyph(bl,its.length)} size={26} tone={((i%8)+1) as 1}/>
       <Text style={{fontFamily:fonts.uiSemibold,fontSize:12.48,lineHeight:18.72,color:c.cardMuted}}>{sec.title}</Text>
       {count>0?<Text style={{paddingVertical:1,paddingHorizontal:6,borderRadius:999,overflow:'hidden',backgroundColor:c.surfaceControl,fontFamily:fonts.uiSemibold,fontSize:10.56,lineHeight:15.84,color:c.cardMuted}}>{count}</Text>:null}
      </Pressable>;})}
    </ScrollView>
   </View>:<View style={{marginTop:-12}}/>}
   {/* 4: the page */}
   {view==='all'?<View style={{gap:12}}>
    {list.itemGroup==='section'?<>
     {rootTiles()}
     {sections.map((sec,i)=>sectionCard(sec,allItems.filter(it=>it.sectionId===sec.id),i))}
    </>:list.itemGroup==='frequency'?frequencyGroups(allItems).map((g,i)=>sectionCard(null,g.items,i,g.label)):sectionCard(null,allItems,0,'All items')}
   </View>
   :view==='week'?<View style={{gap:6}}>{weekDays.map(d=>{const on=allItems.filter(i=>i.schedule?plannedOn(i.schedule,eventsOf(i),d):i.dueDate===d);return <View key={d} accessibilityLabel={d} style={{gap:4,padding:8,borderWidth:1,borderColor:d===today?c.selectedBorder:c.border,borderRadius:12,backgroundColor:c.surface}}><Text style={{fontFamily:fonts.ui,fontSize:12,letterSpacing:.72,textTransform:'uppercase',color:c.muted}}>{weekdayShort(d)} {Number(d.slice(8))}</Text>{on.length?<View>{on.map((it,k)=>itemRow(it,k===on.length-1))}</View>:null}</View>;})}
    <View style={{gap:4,padding:8,borderWidth:1,borderColor:c.border,borderRadius:12,backgroundColor:c.surface}}><Text style={{fontFamily:fonts.ui,fontSize:12,letterSpacing:.72,textTransform:'uppercase',color:c.muted}}>Any day this week</Text>{anytime.length?<View>{anytime.map((it,k)=>itemRow(it,k===anytime.length-1))}</View>:<Text style={{fontFamily:fonts.ui,fontSize:11.52,color:c.muted}}>Nothing flexible this week.</Text>}</View></View>
   :view==='due'?(dueGroups.length?<View style={{gap:12}}>{dueGroups.map(([name,g])=><LinearGradient key={name} colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{borderRadius:18,padding:1}}><View style={{borderRadius:17,backgroundColor:c.surface,padding:12,gap:6}}><View style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:36}}><Text style={{fontFamily:fonts.uiBold,fontSize:12.8,lineHeight:19.2,letterSpacing:1.15,textTransform:'uppercase',color:c.cardInk}}>{name}</Text><Text style={{paddingVertical:1,paddingHorizontal:9,borderRadius:999,overflow:'hidden',backgroundColor:mixColor(accent,.14),fontFamily:fonts.ui,fontSize:11.52,lineHeight:17.28,color:c.cardMuted}}>{g.length}</Text></View><View>{g.map((it,k)=>itemRow(it,k===g.length-1))}</View></View></LinearGradient>)}</View>:<Text style={{textAlign:'center',paddingVertical:24,fontFamily:fonts.ui,fontSize:14,color:c.muted}}>Nothing due. Enjoy it.</Text>)
   :<View style={{gap:4}}>{historyRows.length?historyRows.map((r,k)=><View key={k} style={{flexDirection:'row',alignItems:'center',gap:6}}><Text style={{width:22,textAlign:'center',fontFamily:fonts.ui,fontSize:13.12,color:r.kind==='missed'?c.urgency:accent}}>{r.kind==='completed'?'✓':r.kind==='skipped'?'↷':'·'}</Text><View style={{flex:1,minWidth:0}}><Text style={{fontFamily:fonts.uiBold,fontSize:13.12,color:c.cardInk}}>{r.item.title}</Text><Text style={{fontFamily:fonts.ui,fontSize:11.5,color:c.muted}}>{r.kind==='completed'?`Done ${shortDay(r.date)}`:r.kind==='skipped'?`Skipped · ${shortDay(r.periodStart)}–${shortDay(r.periodEnd)}`:`Missed · ${shortDay(r.periodStart)}–${shortDay(r.periodEnd)}`}</Text></View>{r.kind!=='missed'&&r.item.linkKind!=='task'?<Pressable accessibilityRole="button" disabled={!ready} onPress={()=>void removeEvent(r.item.id,r.periodStart,r.kind as 'completed'|'skipped')} style={{minHeight:32,justifyContent:'center',paddingHorizontal:6}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.12,color:c.link}}>Undo</Text></Pressable>:null}</View>):<Text style={{fontFamily:fonts.ui,fontSize:11.52,color:c.muted}}>No history yet. Completed, skipped and missed periods show up here.</Text>}</View>}
  </ScrollView>
  </KeyboardAvoidingView>

  <Sheet popover visible={!!moving} title="Move to…" onClose={()=>setMoving(null)}>{moving?[{id:null as string|null,title:sections.length?'The page, on its own':'This page'},...sections].map(x=><MuseButton key={x.id??'root'} label={x.title} disabled={x.id===moving.sectionId||!ready} onPress={()=>{const m=moving;setMoving(null);void moveBlockTo(m.id,x.id);}}/>):null}</Sheet>
  {templateFrom?<SaveTemplateButton card={templateFrom} open onDone={()=>setTemplateFrom(null)}/>:null}
  <SpaceSettings list={list} today={today} visible={manage} onClose={()=>setManage(false)} onDetails={()=>setSettings(true)} onTemplates={()=>setTemplates(true)}/>
  {settings?<SpaceEditor initial={list} today={today} onClose={()=>setSettings(false)} onCreated={()=>{}}/>:null}{section?<SectionEditor key={section.id} section={section} onClose={()=>setSection(null)}/>:null}{item?<SpaceItemEditor key={item.id} item={item} list={list} today={today} onClose={()=>setItem(null)}/>:null}{block?<BlockEditor key={block.id} block={block} onClose={()=>setBlock(null)}/>:null}
  <Sheet popover visible={naming} title="New section" onClose={()=>setNaming(false)} doneLabel="Add" doneDisabled={!newSection.trim()||!ready} onDone={async()=>{const t=newSection.trim();if(t&&await saveSection({id:crypto.randomUUID(),listId:list.id,...onThisPage,title:t,description:null,icon:null,accent:null,position:(sections.at(-1)?.position??-1)+1,collapsed:false})){setNaming(false);setNewSection('');}}}>
   <TextInput autoFocus accessibilityLabel="New section name" value={newSection} maxLength={80} onChangeText={setNewSection} placeholder="Monday, Kitchen, Clothing…" placeholderTextColor={c.muted} style={{minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text}}/></Sheet>
  <Sheet popover visible={!!headed} title="Header and icon" onClose={()=>setHeading(null)}>{headed?<>
   {headed.kind!=='card'?<TextInput key={headed.id} accessibilityLabel="Name" defaultValue={(headed.data as any).title??''} maxLength={80} placeholder="Name (optional)" placeholderTextColor={c.muted} returnKeyType="done" onEndEditing={e=>{const t=e.nativeEvent.text.trim();if(t!==((headed.data as any).title??''))void patchBlock(headed.id,{title:t||undefined});}} style={{minHeight:44,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text}}/>:null}
   <HeaderOptions value={{icon:(headed.data as any).icon,head:(headed.data as any).head}} glyph={headed.kind==='card'?presetOf((headed.data as CardData).preset).icon:headed.kind==='widget'?kindOf((headed.data as WidgetData).type).icon:headed.kind==='note'?'quill':headed.kind==='images'?'camera':'checklist'} styles={headed.kind==='card'?headStyles.filter(h=>h.id!=='none'):undefined} onChange={h=>void patchBlock(headed.id,h)}/></>:null}</Sheet>
  {mirroring?<MirrorDialog cardId={mirroring} onClose={()=>setMirroring(null)}/>:null}
  {sharing?<ShareDialog list={list} pageId={pageId} today={today} onClose={()=>setSharing(false)}/>:null}
  {savingSection?<SavePieceTemplate kind="section" sourceId={savingSection.id} suggested={savingSection.title} onClose={()=>setSavingSection(null)}/>:null}
  {usingTpl?<UsePieceTemplate listId={list.id} pageId={pageId} canSubpage={canSubpage} today={today} onClose={()=>setUsingTpl(false)} onDone={made=>{setUsingTpl(false);if(made.kind==='page')goPage(made.id);}}/>:null}
  {library!==undefined?<SpaceCardLibrary onClose={()=>setLibrary(undefined)} onManage={()=>{setLibrary(undefined);setTemplates(true);}} onPick={card=>{const into=library;setLibrary(undefined);setBlock({...newBlock(into,'card',card),width:card.display==='row'?'full':presetOf(card.preset).width});}}/>:null}
  <TemplateManager visible={templates} onClose={()=>setTemplates(false)}/>
  <Sheet popover={!addInto} visible={addBlock!==undefined} title={addInto?'Add content':'Add content to this section'} onClose={()=>setAddBlock(undefined)}>
   {addInto?<View style={{gap:3}}><Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>Into</Text><ChoiceMenu variant="tool" label="Into" value={addBlock??''} options={[{id:'',label:sections.length?'The page, on its own':'This page'},...sections.map(x=>({id:x.id,label:x.title}))]} onSelect={v=>setAddBlock(v||null)}/></View>:null}
   <SpaceContentPicker onCards={()=>{const into=addBlock??null;setAddBlock(undefined);setLibrary(into);}} onPick={choice=>{const b={...newBlock(addBlock??null,choice.kind,choice.data),width:choice.width,...(choice.sourceId?{sourceId:choice.sourceId}:{})};setAddBlock(undefined);if(['checklist','images','mirror','widget'].includes(choice.kind))void saveBlock(b);else setBlock(b);}}/>
  </Sheet>
 </Screen>;
}
