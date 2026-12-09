import React,{useRef,useState} from 'react';
import {ActionSheetIOS,Alert,KeyboardAvoidingView,Linking,Platform,Pressable,RefreshControl,ScrollView,TextInput,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Defs,RadialGradient,Rect,Stop} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {areaView} from '@/lib/lists/areas';
import {isDone,progress,type ListSection,type ListItem} from '@/lib/lists/model';
import {cardCosts,cardPresets,money,newCard,presetOf,safeHref,sectionGlyph,docText,type CardData,type ListBlock,type BlockKind} from '@/lib/lists/blocks';
import {frequencyGroups,itemGroups,itemSorts,sortItems,type ItemGroup,type ItemSort} from '@/lib/lists/order';
import {scheduleState} from '@/lib/lists/schedule';
import {shortDate} from '@/lib/display-date';
import {effectiveEvents,linkedTask,toggleViaPlanner} from '@/components/lists/taskLink';
import {Screen,Sheet} from '@native/components/Screen';
import {Divider} from '@native/components/Surfaces';
import {Text} from '@native/components/Text';
import {Icon,IconTile} from '@native/components/Icon';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {Empty,ErrorState,Loading} from '@native/components/Feedback';
import {useToday} from '@native/data/hooks';
import {stores,useModule} from '@native/data/stores';
import {fonts,layout} from '@native/theme/tokens';
import {useTheme} from '@native/theme/ThemeProvider';
import {accentColor} from '@native/theme/accent';
import {spacePaint} from './paint';
import {MindspaceNav} from './MindspaceNav';
import {SpaceInformation} from './SpaceInformation';
import {PrivatePhoto} from './media';
import {BlockEditor,SectionEditor,SpaceEditor,SpaceItemEditor} from './SpacesForms';
import {TemplateChoices,TemplateManager} from './SpaceCardTools';
import {addItem,copyList,deleteList,deleteSection,loadSpaces,moveList,moveSection,saveBlock,saveList,saveSection,toggleItem,useSpaces} from './spacesStore';

type View_='all'|'due'|'history';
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
 * each section as a card with its colour down the left edge, its blocks and "Add content"; then a new section and
 * "Add content" at the foot.
 */
export function SpaceScreen(){
 const {id}=useLocalSearchParams<{id:string}>(),s=useSpaces(),today=useToday(),[planner,plannerStore]=useModule(stores.planner),{theme}=useTheme(),c=theme.c,insets=useSafeAreaInsets();
 const [templates,setTemplates]=useState(false),[view,setView]=useState<View_>('all'),[settings,setSettings]=useState(false),[manage,setManage]=useState(false),[section,setSection]=useState<ListSection|null>(null),[item,setItem]=useState<ListItem|null>(null),[block,setBlock]=useState<ListBlock|null>(null),[addBlock,setAddBlock]=useState<string|null|undefined>(undefined),[blockKind,setBlockKind]=useState<BlockKind>('checklist'),[cardPreset,setCardPreset]=useState('info');
 const [adding,setAdding]=useState<Record<string,string>>({}),[newSection,setNewSection]=useState(''),[links,setLinks]=useState<Record<string,string>>({}),[heroSize,setHeroSize]=useState({w:0,h:0});
 const scroller=useRef<React.ComponentRef<typeof ScrollView>>(null),offsets=useRef(new Map<string,number>());
 const list=s.lists.find(l=>l.id===id);
 if(!s.loaded&&!s.error)return <Screen title="Space" back><Loading/></Screen>;
 if(!list)return <Screen title="Space" back>{s.error?<ErrorState message={s.error} onRetry={()=>void loadSpaces()}/>:<Empty icon="notes" title="This space is gone"/>}</Screen>;
 const sections=s.sections.filter(sec=>sec.listId===id).sort((a,b)=>a.position-b.position),allItems=s.items.filter(i=>i.listId===id),blocks=s.blocks.filter(b=>b.listId===id);
 const eventsOf=(i:ListItem)=>effectiveEvents(i,s.events,planner.state),order=(xs:ListItem[])=>sortItems(xs,list.itemSort,i=>eventsOf(allItems.find(it=>it.id===i)!),today),ready=s.loaded&&!s.error&&!s.busy;
 const paint=spacePaint(theme,list.accent,list.paint),accent=paint[0],accent2=paint[1]??mixColor(accent,.45,c.secondary);
 const prog=progress(allItems.filter(i=>i.linkKind!=='task'),s.events,today),pct=prog.total?prog.done/prog.total*100:0;
 const costs=cardCosts(blocks),when=countdown(list.startDate,list.endDate,today),rootBlocks=blocks.filter(b=>!b.sectionId);
 const kinds={cards:blocks.filter(b=>b.kind==='card').length,notes:blocks.filter(b=>b.kind==='note').length,photos:blocks.reduce((n,b)=>n+(b.kind==='images'?((b.data as any).images??[]).length:0),0),links:blocks.filter(b=>b.kind==='link').length};
 const scheduled=allItems.some(i=>!!i.schedule),pageView=view==='all'&&list.itemGroup==='section';
 const unsorted=allItems.filter(i=>!i.sectionId||!sections.some(x=>x.id===i.sectionId));
 const showTiles=pageView&&sections.length>0&&(list.sectionTiles??sections.length>=3);
 const newBlock=(sectionId:string|null,kind:BlockKind,data:any):ListBlock=>{const stamp=new Date().toISOString();return {id:crypto.randomUUID(),listId:list.id,sectionId,kind,width:'full',position:blocks.filter(b=>b.sectionId===sectionId).length,data,createdAt:stamp,updatedAt:stamp};};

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
   <Pressable accessibilityRole="button" accessibilityLabel={`${effective.title}. Details`} onPress={()=>setItem(it)} style={{flex:1,minHeight:32,flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:8,rowGap:4}}>
    <Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:21.6,color:done?c.cardMuted:c.cardInk,textDecorationLine:done?'line-through':'none',textDecorationColor:mixColor(accent,.6)}}>{effective.title}</Text>
    {chips.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{chips.map((x,i)=><Text key={i} style={{paddingVertical:1,paddingHorizontal:7,borderWidth:1,borderRadius:999,borderColor:x.tone==='due'?c.selectedBorder:x.tone==='warn'?c.primary:c.border,color:x.tone==='due'?c.selectedText:x.tone==='warn'?c.primary:c.cardMuted,fontFamily:fonts.ui,fontSize:10.88,lineHeight:16.32}}>{x.text}</Text>)}</View>:null}
   </Pressable>
  </View>;
 };
 // ── "+ Add an item" (QuickAdd): a bare input after a bold +
 const quickAdd=(key:string,sectionId:string|null,blockId?:string)=>{
  const submit=async()=>{const text=adding[key]?.trim();if(!text)return;setAdding(a=>({...a,[key]:''}));await addItem(list.id,sectionId,text,blockId);};
  return <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{width:32,textAlign:'center',fontFamily:fonts.uiBold,fontSize:14,color:c.cardMuted}}>+</Text>
   <TextInput accessibilityLabel="Add an item" placeholder="Add an item" placeholderTextColor={c.cardMuted} value={adding[key]??''} onChangeText={t=>setAdding(a=>({...a,[key]:t}))} onSubmitEditing={()=>void submit()} returnKeyType="done" style={{flex:1,minHeight:34,paddingVertical:1,paddingHorizontal:2,fontFamily:fonts.ui,fontSize:14.08,color:c.cardInk}}/></View>;
 };
 // ── block tools: on a touch screen Production keeps them visible at .75 in the block's corner
 const tools=(b:ListBlock)=>b.virtual||b.kind==='checklist'?null:<Pressable accessibilityRole="button" accessibilityLabel={`Edit ${b.kind}`} hitSlop={6} onPress={()=>setBlock(b)} style={{position:'absolute',top:4,right:4,zIndex:4,width:28,height:28,borderRadius:8,alignItems:'center',justifyContent:'center',opacity:.75}}><Icon name="more" size={16} color={c.cardMuted}/></Pressable>;
 const renderBlock=(b:ListBlock,items:ListItem[])=>{
  const d=b.data as any;
  if(b.kind==='card')return <SpaceInformation key={b.id} data={d as CardData} onEdit={()=>setBlock(b)}/>;
  if(b.kind==='checklist'){const sorted=order(items);return <View key={b.id} style={{gap:0}}>{d.title?<Text style={{fontFamily:fonts.uiExtraBold,fontSize:11.52,lineHeight:17.28,letterSpacing:1.15,textTransform:'uppercase',color:c.cardMuted,marginBottom:6}}>{d.title}</Text>:null}{sorted.map((it,i)=>itemRow(it,i===sorted.length-1))}{quickAdd(b.id,b.sectionId,b.virtual?undefined:b.id)}</View>;}
  if(b.kind==='images'){const images=d.images??[];return <View key={b.id} style={{gap:8}}>
   <Text style={{fontFamily:fonts.uiExtraBold,fontSize:11.52,lineHeight:17.28,letterSpacing:1.15,textTransform:'uppercase',color:c.cardMuted}}>{d.title||'Inspiration'}</Text>{tools(b)}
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
   return <Pressable key={b.id} accessibilityRole="link" onPress={()=>{const url=safeHref(d.url);if(url)void Linking.openURL(url);}} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10,paddingLeft:10,paddingRight:14,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle}}>{tools(b)}
    <View style={{flex:1,gap:2,paddingRight:40}}><Text numberOfLines={2} style={{fontFamily:fonts.editorial,fontSize:16,lineHeight:20,color:c.cardInk}}>{d.title||d.url}</Text>{d.note?<Text numberOfLines={2} style={{fontFamily:fonts.ui,fontSize:13.44,color:c.cardInk}}>{d.note}</Text>:null}<Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:11.52,color:c.cardMuted}}>↗ {d.url}</Text></View></Pressable>;
  }
  if(b.kind==='note')return <Pressable key={b.id} accessibilityRole="button" accessibilityLabel="Edit note" onPress={()=>setBlock(b)} style={{padding:12,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle}}><Text variant="body" selectable>{d.doc?docText(d.doc):d.text??''}</Text></Pressable>;
  if(b.kind==='heading')return d.style==='divider'?<Divider key={b.id}/>:<Pressable key={b.id} onPress={()=>setBlock(b)}><Text style={{fontFamily:fonts.editorial,fontSize:18,color:c.cardInk}}>{d.text}</Text></Pressable>;
  return null;
 };
 // ── "+ Add content" and "+ Another …" (AddBlock)
 const addRow=(sectionId:string|null,areaBlocks:ListBlock[],empty:boolean)=>{
  const here=[...new Set(areaBlocks.filter(b=>b.kind==='card'&&!(b.data as CardData).template).map(b=>(b.data as CardData).preset))].slice(0,2);
  return <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6}}>
   <Pressable accessibilityRole="button" disabled={!ready||!s.blocksReady} onPress={()=>setAddBlock(sectionId)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,minHeight:34,paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:mixColor(accent,.55,c.border),backgroundColor:mixColor(accent,pressed?.18:.1,c.surface)})}><Icon name="plus" size={14} color={accent}/><Text style={{fontFamily:fonts.uiBold,fontSize:12.48,color:c.cardInk}}>Add content</Text></Pressable>
   {empty?<Text style={{fontFamily:fonts.ui,fontSize:11.52,color:c.cardMuted}}>A checklist, note, photos, a link or an info card.</Text>
    :here.map(p=><Pressable key={p} accessibilityRole="button" disabled={!ready||!s.blocksReady} onPress={()=>setBlock(newBlock(sectionId,'card',newCard(p as CardData['preset'])))} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,minHeight:32,paddingHorizontal:12,borderRadius:999,borderWidth:1,borderStyle:'dashed',borderColor:mixColor(accent,.4,c.border),backgroundColor:pressed?mixColor(accent,.1):'transparent'})}><Icon name="plus" size={13} color={c.cardMuted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.48,color:c.cardMuted}}>Another {presetOf(p).add.toLowerCase()}</Text></Pressable>)}
  </View>;
 };
 const sectionMenu=(sec:ListSection,i:number)=>choose(sec.title,[
  ...(s.blocksReady?[['Add content…',()=>{if(sec.collapsed)void saveSection({...sec,collapsed:false});setAddBlock(sec.id);}] as [string,()=>void]]:[]),
  [sec.collapsed?'Expand section':'Collapse section',()=>void saveSection({...sec,collapsed:!sec.collapsed})],
  ['Icon, description and colour…',()=>setSection(sec)],
  ...(i>0?[['Move up',()=>void moveSection(sec.id,-1)] as [string,()=>void]]:[]),
  ...(i<sections.length-1?[['Move down',()=>void moveSection(sec.id,1)] as [string,()=>void]]:[]),
  ['Delete section…',()=>Alert.alert(`Delete “${sec.title}”?`,'Its items and blocks move to the top of the page. Nothing else is deleted.',[{text:'Keep it',style:'cancel'},{text:'Delete section',style:'destructive',onPress:()=>void deleteSection(sec.id)}]),true],
 ]);
 // ── one section card (SectionBlock): glass edge, the colour strip down the left, header, then its blocks
 const sectionCard=(sec:ListSection|null,items:ListItem[],i:number,title?:string)=>{
  const sorted=order(items),p=progress(sorted,sorted.flatMap(it=>eventsOf(it)),today),done=p.total>0&&p.done===p.total,collapsed=!!sec?.collapsed;
  const edgeA=sec?.accent?accentColor(theme,sec.accent):accent,edgeB=sec?.accent?mixColor(edgeA,.45,c.secondary):accent2,rootAlone=!sec&&!title&&!sections.length,pageMode=!title&&list.itemGroup==='section';
  const area=pageMode?areaView(list.id,sec?.id??null,s.blocks,items,!!sec||!sections.length):null;
  return <View key={sec?.id??title??'root'} onLayout={e=>{if(sec)offsets.current.set(sec.id,e.nativeEvent.layout.y);}}>
   <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{borderRadius:18,padding:1}}>
    <View style={{borderRadius:17,backgroundColor:c.surface,overflow:'hidden',paddingTop:12,paddingRight:12,paddingBottom:10,paddingLeft:rootAlone?12:20,gap:6}}>
     {rootAlone?null:<LinearGradient pointerEvents="none" colors={[edgeA,edgeB]} style={{position:'absolute',left:0,top:0,bottom:0,width:6}}/>}
     <View style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:36}}>
      {sec?<>
       <Pressable accessibilityRole="button" accessibilityLabel={`Reorder ${sec.title}`} onPress={()=>choose(sec.title,[...(i>0?[['Move up',()=>void moveSection(sec.id,-1)] as [string,()=>void]]:[]),...(i<sections.length-1?[['Move down',()=>void moveSection(sec.id,1)] as [string,()=>void]]:[])])} style={{width:22,height:32,borderRadius:8,alignItems:'center',justifyContent:'center'}}><Icon name="grip" size={14} color={c.cardMuted}/></Pressable>
       {sec.icon?<Pressable accessibilityRole="button" accessibilityLabel={`Change icon for ${sec.title}`} onPress={()=>setSection(sec)} style={{width:34,height:34,borderRadius:11,alignItems:'center',justifyContent:'center',backgroundColor:mixColor(edgeA,.16),boxShadow:`inset 0 0 0 1px ${mixColor(edgeA,.3)}`}}><Text style={{fontSize:20,lineHeight:24}}>{sec.icon}</Text></Pressable>:null}
       <Pressable accessibilityRole="button" accessibilityLabel={`Section name: ${sec.title}. Edit`} onPress={()=>setSection(sec)} style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:12.8,lineHeight:19.2,letterSpacing:1.15,textTransform:'uppercase',color:c.cardInk}}>{sec.title}</Text>{sec.description?<Text numberOfLines={2} style={{fontFamily:fonts.ui,fontSize:12.16,color:c.cardMuted}}>{sec.description}</Text>:null}</Pressable>
      </>:<Text style={{flex:1,fontFamily:fonts.uiBold,fontSize:12.8,lineHeight:19.2,letterSpacing:1.15,textTransform:'uppercase',color:c.cardInk}}>{title??(sections.length?'Unsorted':blocks.some(x=>x.kind!=='checklist')?'On this page':'Items')}</Text>}
      {collapsed?<Text style={{fontFamily:fonts.ui,fontSize:11.52,color:c.cardMuted}}>Collapsed</Text>:null}
      {p.total>0?<Text style={{paddingVertical:1,paddingHorizontal:9,borderRadius:999,overflow:'hidden',backgroundColor:mixColor(done?c.secondary:edgeA,.14),fontFamily:fonts.ui,fontSize:11.52,lineHeight:17.28,color:c.cardMuted}}>{p.done}/{p.total}</Text>:null}
      {sec?<Pressable accessibilityRole="button" accessibilityLabel={`Options for ${sec.title}`} onPress={()=>sectionMenu(sec,i)} style={{width:30,height:28,borderRadius:8,alignItems:'center',justifyContent:'center'}}><Icon name="more" size={16} color={c.cardMuted}/></Pressable>:null}
     </View>
     {!collapsed?(area?<View style={{gap:8}}>
      {area.blocks.length?<View style={{gap:10}}>{area.blocks.map(b=>renderBlock(b,area.itemsOf.get(b.id)??[]))}</View>:null}
      {s.blocksReady?addRow(sec?.id??null,area.blocks,!items.length&&area.blocks.every(x=>x.virtual)):null}
     </View>:<View>{sorted.map((it,k)=>itemRow(it,k===sorted.length-1))}{quickAdd(`g:${sec?.id??title}`,sec?.id??null)}</View>):null}
    </View>
   </LinearGradient>
  </View>;
 };

 const chip=(icon:string|null,label:React.ReactNode,key:string)=><View key={key} style={{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:3,paddingHorizontal:10,borderRadius:999,backgroundColor:'rgba(255,255,255,.55)'}}>{icon?<Icon name={icon} size={12} color={c.cardMuted}/>:null}<Text style={{fontFamily:fonts.uiSemibold,fontSize:11.52,lineHeight:17.28,color:c.cardMuted}}>{label}</Text></View>;
 const tool=(label:string,value:string,options:{id:string;label:string}[],onSelect:(v:string)=>void)=><ChoiceMenu variant="tool" label={label} value={value} options={options} onSelect={onSelect} style={{flex:1,minWidth:0}}/>;

 return <Screen title="Mindspace" back toolbar={<MindspaceNav current="spaces"/>} scroll={false}>
  <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
  <ScrollView ref={scroller} style={{flex:1}} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" stickyHeaderIndices={showTiles?[3]:undefined}
   contentContainerStyle={{paddingHorizontal:layout.gutter,paddingTop:2,paddingBottom:insets.bottom+16,gap:12}}
   refreshControl={<RefreshControl refreshing={false} onRefresh={()=>void loadSpaces()} tintColor={c.navIcon}/>}>
   {/* 0: ← All spaces (and any error / saving line) */}
   <View style={{gap:4}}>
    <Pressable accessibilityRole="link" onPress={()=>router.canGoBack()?router.back():router.replace('/mindspace/spaces')} style={{alignSelf:'flex-start',minHeight:44,justifyContent:'center',paddingHorizontal:8,marginLeft:-8,marginVertical:-12}}><Text style={{fontFamily:fonts.ui,fontSize:12,color:c.link,textDecorationLine:'underline'}}>← All spaces</Text></Pressable>
    {s.error?<ErrorState message={s.error} onRetry={()=>void loadSpaces()}/>:null}{s.busy?<Text variant="meta" tone="muted">Saving…</Text>:null}
   </View>
   {/* 1: the hero */}
   <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{borderRadius:20,padding:1,boxShadow:'0 8px 28px rgba(40,60,50,.12)'}}>
    <View onLayout={e=>setHeroSize({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})} style={{borderRadius:19,backgroundColor:c.surface,paddingVertical:12,paddingHorizontal:14,gap:8,overflow:'hidden'}}>
     {heroSize.w?<Svg pointerEvents="none" width={heroSize.w} height={heroSize.h} style={{position:'absolute',left:0,top:0}}>
      <Defs>
       <RadialGradient id="hw1" cx={heroSize.w} cy={0} r={heroSize.w*0.6} rx={heroSize.w*0.6} ry={heroSize.h*1.2} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={accent} stopOpacity={0.2}/><Stop offset="0.62" stopColor={accent} stopOpacity={0}/></RadialGradient>
       <RadialGradient id="hw2" cx={0} cy={heroSize.h} r={heroSize.w*0.4} rx={heroSize.w*0.4} ry={heroSize.h*0.9} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={accent2} stopOpacity={0.14}/><Stop offset="0.62" stopColor={accent2} stopOpacity={0}/></RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={heroSize.w} height={heroSize.h} fill="url(#hw1)"/><Rect x={0} y={0} width={heroSize.w} height={heroSize.h} fill="url(#hw2)"/>
     </Svg>:null}
     {list.cover?<PrivatePhoto path={list.cover.image.path} height={120}/>:null}
     <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
      <Pressable accessibilityRole="button" accessibilityLabel={list.icon?`Space icon: ${list.icon}`:'Space icon'} onPress={()=>setSettings(true)} style={{width:44,height:44,borderRadius:13,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:mixColor(accent,.45),overflow:'hidden',boxShadow:`0 12px 26px -14px ${accent}, inset 0 1px 0 rgba(255,255,255,.45)`}}>
       <LinearGradient colors={[mixColor(accent,.3,'#ffffff'),mixColor(accent,.16,'#ffffff')]} start={{x:.25,y:.07}} end={{x:.75,y:.93}} style={{position:'absolute',left:0,top:0,right:0,bottom:0}}/>
       {list.icon?<Text style={{fontSize:22.4,lineHeight:28}}>{list.icon}</Text>:<Icon name="plus" size={15} color={c.cardInk}/>}
      </Pressable>
      <View style={{flex:1,minWidth:0,gap:1,paddingRight:44}}>
       <Text style={{fontFamily:fonts.editorialItalic,fontSize:23.2,lineHeight:25.52,color:c.cardInk}}>{list.title}</Text>
       {list.description?<Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:12.8,lineHeight:19.2,color:c.cardMuted}}>{list.description}</Text>:null}
       {list.startDate||costs.count>0||kinds.cards+kinds.notes+kinds.photos+kinds.links>0?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:2}}>
        {list.startDate?chip('calendar',<>{shortDate(list.startDate)}{list.endDate&&list.endDate!==list.startDate?` – ${shortDate(list.endDate)}`:''}{when?<Text style={{fontFamily:fonts.uiBold}}> {when}</Text>:null}</>,'date'):null}
        {costs.count>0?chip('money',`${money(String(costs.total))} noted`,'money'):null}
        {kinds.cards?chip(null,`${kinds.cards} card${kinds.cards===1?'':'s'}`,'cards'):null}{kinds.notes?chip(null,`${kinds.notes} note${kinds.notes===1?'':'s'}`,'notes'):null}
        {kinds.photos?chip(null,`${kinds.photos} photo${kinds.photos===1?'':'s'}`,'photos'):null}{kinds.links?chip(null,`${kinds.links} link${kinds.links===1?'':'s'}`,'links'):null}
       </View>:null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Space settings" onPress={()=>setManage(true)} style={{position:'absolute',top:-2,right:0,width:32,height:32,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:'rgba(255,255,255,.32)',alignItems:'center',justifyContent:'center'}}><Icon name="settings" size={16} color={c.cardInk}/></Pressable>
     </View>
     {prog.total>0?<View style={{marginTop:2,paddingTop:8,borderTopWidth:1,borderColor:c.divider,gap:4}}>
      <View style={{flexDirection:'row',alignItems:'baseline',gap:12}}><Text style={{fontFamily:fonts.editorial,fontSize:21.6,lineHeight:24,color:c.cardInk}}>{Math.round(pct)}%</Text><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.8,lineHeight:19.2,color:c.cardMuted}}>{prog.done} of {prog.total} done</Text></View>
      <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(pct)}} style={{height:5,borderRadius:999,backgroundColor:mixColor(c.cardInk,.12),overflow:'hidden'}}>{pct?<LinearGradient colors={paint.length>2?paint:[accent,c.secondary]} start={{x:0,y:0}} end={{x:1,y:0}} style={{width:`${pct}%`,height:5,borderRadius:999}}/>:null}</View>
     </View>:null}
    </View>
   </LinearGradient>
   {/* 2: views (only for scheduled spaces), then Group and Sort sharing one row */}
   <View style={{gap:8}}>
    {scheduled?<View style={{flexDirection:'row',gap:6}}>{(['all','due','history'] as View_[]).map(v=><MuseButton key={v} selected={view===v} label={v==='all'?'Page':v==='due'?'Due':'History'} onPress={()=>setView(v)} height={34} style={{paddingHorizontal:14,borderRadius:999}}/>)}</View>:null}
    {view==='all'?<View style={{flexDirection:'row',gap:8}}>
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
       {count>0?<Text style={{paddingVertical:1,paddingHorizontal:6,borderRadius:999,overflow:'hidden',backgroundColor:'rgba(255,255,255,.55)',fontFamily:fonts.uiSemibold,fontSize:10.56,lineHeight:15.84,color:c.cardMuted}}>{count}</Text>:null}
      </Pressable>;})}
    </ScrollView>
   </View>:<View/>}
   {/* 4: the page */}
   {view==='all'?<View style={{gap:12}}>
    {list.itemGroup==='section'?<>
     {unsorted.length>0||rootBlocks.length>0||sections.length===0?sectionCard(null,unsorted,-1):null}
     {sections.map((sec,i)=>sectionCard(sec,allItems.filter(it=>it.sectionId===sec.id),i))}
    </>:list.itemGroup==='frequency'?frequencyGroups(allItems).map((g,i)=>sectionCard(null,g.items,i,g.label)):sectionCard(null,allItems,0,'All items')}
    {/* New section + Add content (.muse-space-page-add, phone: stacked) */}
    <View style={{gap:10}}>
     <View style={{justifyContent:'center'}}>
      <Text pointerEvents="none" style={{position:'absolute',left:18,zIndex:1,fontFamily:fonts.uiSemibold,fontSize:19.2,color:accent}}>+</Text>
      <TextInput accessibilityLabel="Add a section" placeholder="New section: Monday, Kitchen, Clothing…" placeholderTextColor={c.cardMuted} value={newSection} onChangeText={setNewSection} returnKeyType="done"
       onSubmitEditing={()=>{const t=newSection.trim();if(!t||!ready)return;setNewSection('');void saveSection({id:crypto.randomUUID(),listId:list.id,title:t,description:null,icon:null,accent:null,position:sections.length,collapsed:false});}}
       style={{minHeight:52,paddingVertical:14,paddingRight:18,paddingLeft:44,borderRadius:18,borderWidth:1.5,borderStyle:'dashed',borderColor:mixColor(accent,.45,c.border),backgroundColor:mixColor(c.surface,.6),fontFamily:fonts.ui,fontSize:14.72,color:c.cardInk}}/>
     </View>
     {s.blocksReady?<Pressable accessibilityRole="button" disabled={!ready} onPress={()=>setAddBlock(sections.at(-1)?.id??null)} style={({pressed})=>({minHeight:44,borderRadius:18,borderWidth:1,borderColor:c.border,backgroundColor:pressed?c.washSecondary:'rgba(255,255,255,.32)',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6})}><Icon name="plus" size={14} color={c.cardInk}/><Text style={{fontFamily:fonts.uiMedium,fontSize:12.8,color:c.cardInk}}>Add content</Text></Pressable>:null}
    </View>
   </View>
   :view==='due'?sectionCard(null,allItems.filter(i=>i.schedule?scheduleState(i.schedule,eventsOf(i),today).due:!i.completedAt&&!!i.dueDate&&i.dueDate<=today),0,'Due')
   :<View style={{gap:6,padding:14,borderRadius:18,borderWidth:1,borderColor:c.border,backgroundColor:c.surface}}>{s.events.filter(e=>e.listId===list.id).slice().sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt)).slice(0,60).map(e=><Text key={e.id} style={{fontFamily:fonts.ui,fontSize:13.44,color:c.cardInk}}>{e.kind==='completed'?'✓':e.kind==='skipped'?'↷':'·'} {allItems.find(i=>i.id===e.itemId)?.title??'Item'} · {e.occurredOn??e.periodStart}</Text>)}{!s.events.some(e=>e.listId===list.id)?<Text variant="meta" tone="muted">Nothing recorded yet.</Text>:null}</View>}
  </ScrollView>
  </KeyboardAvoidingView>

  <Sheet visible={manage} title="Space settings" onClose={()=>setManage(false)}><MuseButton label="Edit space details" onPress={()=>{setManage(false);setSettings(true);}}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><MuseButton label="Duplicate space" disabled={!ready} onPress={async()=>{const next=await copyList(list.id,{title:`${list.title} copy`,isTemplate:false,today});if(next)router.push({pathname:'/mindspace/space/[id]',params:{id:next}});}}/><MuseButton label="Save as template" disabled={!ready} onPress={()=>void copyList(list.id,{title:list.title,isTemplate:true,today})}/><MuseButton label="My card templates" onPress={()=>{setManage(false);setTemplates(true);}}/><MuseButton label="Move earlier in Spaces" disabled={!ready} onPress={()=>void moveList(list.id,-1)}/><MuseButton label="Move later in Spaces" disabled={!ready} onPress={()=>void moveList(list.id,1)}/>{list.sectionTiles===false?<MuseButton label="Show section tiles" disabled={!ready} onPress={()=>void saveList({...list,sectionTiles:null,updatedAt:new Date().toISOString()})}/>:null}<MuseButton label={list.archivedAt?'Restore space':'Archive space'} disabled={!ready} onPress={()=>void saveList({...list,archivedAt:list.archivedAt?null:new Date().toISOString()})}/><MuseButton label="Delete space" disabled={!ready} onPress={()=>Alert.alert('Delete this space?','Its sections, items and written content will be removed.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{if(await deleteList(list.id))router.back();}}])}/></View></Sheet>
  {settings?<SpaceEditor initial={list} today={today} onClose={()=>setSettings(false)} onCreated={()=>{}}/>:null}{section?<SectionEditor key={section.id} section={section} onClose={()=>setSection(null)}/>:null}{item?<SpaceItemEditor key={item.id} item={item} list={list} today={today} onClose={()=>setItem(null)}/>:null}{block?<BlockEditor key={block.id} block={block} onClose={()=>setBlock(null)}/>:null}
  <TemplateManager visible={templates} onClose={()=>setTemplates(false)}/>
  <Sheet visible={addBlock!==undefined} title="Add to this space" onClose={()=>setAddBlock(undefined)}><ChoiceMenu label="Block type" value={blockKind} options={['checklist','note','images','link','heading','card'].map(id=>({id:id as BlockKind,label:id==='card'?'Information card':id}))} onSelect={setBlockKind}/>{blockKind==='card'?<TemplateChoices onManage={()=>{setAddBlock(undefined);setTemplates(true);}} onPick={card=>{const b=newBlock(addBlock??null,'card',card);setAddBlock(undefined);setBlock(b);}}/>:null}{blockKind==='card'?<ChoiceMenu label="Card type" value={cardPreset} options={presetsFor()} onSelect={setCardPreset}/>:null}<MuseButton label="Add block" primary disabled={!ready||!s.blocksReady} onPress={()=>{const b=newBlock(addBlock??null,blockKind,blockKind==='card'?newCard(cardPreset as CardData['preset']):blockKind==='images'?{images:[]}:blockKind==='heading'?{text:'',style:'title'}:blockKind==='link'?{url:''}:{});setAddBlock(undefined);setBlock(b);}}/></Sheet>
 </Screen>;
}
const presetsFor=()=>cardPresets.map(p=>({id:p.id,label:p.label}));
