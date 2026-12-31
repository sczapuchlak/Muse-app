import { CardSky } from '@native/components/CardSky';
import React,{useMemo,useState} from 'react';
import {Pressable,ScrollView,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Circle} from 'react-native-svg';
import {cardIsEmpty,clock,dayLabel,money,presetOf,type BoardColumn,type CardData,type ListBlock,type WidgetData,type WidgetType} from '@/lib/lists/blocks';
import {NO_STATUS,boardColumns,boardLanes,budget,cardName,cellOf,countdownTo,itinerary,mirrorsOf,recordsFor,reorder,sortRecs,tableColumns,valueFor,withStatus,type Rec} from '@/lib/lists/widgets';
import {Text} from '@native/components/Text';
import {Icon,type IconName} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {OverflowMenu,type OverflowAction} from '@native/components/OverflowMenu';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {DateField} from '@native/components/DateField';
import {PaintPicker} from '@native/features/futurelog/marks';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {spacePaint} from './paint';
import {LookTile} from './SpaceCardTools';
import {TableRead} from './SpaceCardParts';
import {SpaceInformation} from './SpaceInformation';
import {MirrorTag,TileHead} from './SpaceTile';
import {addMirror,changeCard,patchBlock,useSpaces} from './spacesStore';
import {rowsOf} from '@/lib/lists/collections';
import {CollectionSettings,CollectionView,newCollection,rowCount} from './SpaceCollection';
import {WeeklyHighlights} from './SpaceWeekly';
import {ConnectView} from './SpaceConnect';

/** components/lists/SpaceWidgets.tsx: mirrors, the card finder and the five widgets, with the Project Board. */
export const widgetKinds:{type:WidgetType;label:string;detail:string;icon:IconName;tone:number}[]=[
 {type:'board',label:'Project board',detail:'Cards in columns by status',icon:'columns',tone:6},
 {type:'itinerary',label:'Itinerary',detail:'Cards by their dates',icon:'calendar',tone:3},
 {type:'table',label:'Data table',detail:'Cards as sortable rows',icon:'checklist',tone:5},
 {type:'budget',label:'Budget',detail:'Adds up card costs',icon:'wallet',tone:1},
 {type:'countdown',label:'Countdown',detail:'Days to the next date',icon:'sparkle',tone:2},
 {type:'collection',label:'Collection',detail:'Your own table or tiles',icon:'columns',tone:4},
 {type:'weekly',label:'Weekly highlights',detail:'One win, memory, gratitude',icon:'sparkle',tone:7},
 {type:'connect',label:'From Life Atlas',detail:'A board or a Level 10 year',icon:'compass',tone:6},
];
/** Widgets with content of their own: they don't read the page's cards. */
const ownContent=(t:WidgetType)=>t==='collection'||t==='weekly'||t==='connect';
/** What a newly added widget starts as (SpaceTemplates.tsx). */
export const newWidget=(type:WidgetType):WidgetData=>type==='collection'?newCollection():type==='connect'?{type,ref:{kind:'vision-board'}}:{type};
export const kindOf=(t:WidgetType)=>widgetKinds.find(k=>k.type===t)??widgetKinds[2];
export const openSpace=(id:string,page?:string|null)=>router.push({pathname:'/spaces/[id]',params:page?{id,page}:{id}});

function usePlace(){const {lists,pages}=useSpaces();return (b:Pick<ListBlock,'listId'|'pageId'>)=>[lists.find(l=>l.id===b.listId)?.title??'A space',b.pageId?pages.find(p=>p.id===b.pageId)?.title:null].filter(Boolean).join(' › ');}
const useEmpty=()=>{const {theme:{c}}=useTheme();return (t:string)=><Text style={{fontFamily:fonts.ui,fontSize:13,lineHeight:19,color:c.cardMuted}}>{t}</Text>;};

/* ── Mirrors ── */

/** A mirror: the original card, live. Editing here edits the original (and every other mirror). */
export function MirrorBlock({block,accent,onEdit,menu}:{block:ListBlock;accent:string;onEdit:(source:ListBlock)=>void;menu:React.ReactNode}){
 const {blocks}=useSpaces(),{theme:{c}}=useTheme(),place=usePlace(),src=blocks.find(b=>b.id===block.sourceId&&b.kind==='card');
 if(!src)return <View style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:10,paddingHorizontal:12,borderRadius:14,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}><Icon name="link" size={13} color={c.cardMuted}/><Text style={{flex:1,fontFamily:fonts.ui,fontSize:13,color:c.cardMuted}}>The original card isn’t available any more.</Text>{menu}</View>;
 return <View style={{gap:6}}><SpaceInformation data={src.data as CardData} accent={accent} onEdit={()=>onEdit(src)} menu={menu} onParts={fn=>void changeCard(src.id,x=>({...x,parts:fn(x.parts??[])}))}/><MirrorTag accent={accent} label={`Mirror · original in ${place(src)}`} onPress={()=>openSpace(src.listId,src.pageId)}/></View>;
}

/** Under an original card: where else it shows. */
export function MirrorNote({cardId,accent}:{cardId:string;accent:string}){
 const {blocks}=useSpaces(),{theme:{c}}=useTheme(),place=usePlace(),[open,setOpen]=useState(false),mirrors=mirrorsOf(blocks,cardId);
 if(!mirrors.length)return null;
 return <><MirrorTag accent={accent} label={`Also shows in ${mirrors.length} ${mirrors.length===1?'place':'places'}`} onPress={()=>setOpen(true)}/>
  <Sheet popover visible={open} title="Where this card also shows" onClose={()=>setOpen(false)}><Text style={{fontFamily:fonts.ui,fontSize:12.5,color:c.muted}}>Mirrors show this same card. Editing any of them edits this one.</Text>
   {mirrors.map(m=><MuseButton key={m.id} label={place(m)} onPress={()=>{setOpen(false);openSpace(m.listId,m.pageId);}}/>)}</Sheet></>;
}

/** Choose a space, page and section, then show the card there as a mirror. */
export function MirrorDialog({cardId,onClose}:{cardId:string;onClose:()=>void}){
 const s=useSpaces(),{theme:{c}}=useTheme(),card=s.blocks.find(b=>b.id===cardId),spaces=s.lists.filter(l=>!l.archivedAt&&!l.isTemplate);
 const [listId,setListId]=useState(card?.listId??spaces[0]?.id??''),[pageId,setPageId]=useState<string|null>(null),[sectionId,setSectionId]=useState<string|null>(null),[done,setDone]=useState('');
 const pages=s.pages.filter(p=>p.listId===listId),sections=s.sections.filter(x=>x.listId===listId&&(x.pageId??null)===pageId);
 const pick=(label:string,value:string,options:{id:string;label:string}[],on:(v:string)=>void)=><View style={{gap:4}}><Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>{label}</Text><ChoiceMenu variant="tool" label={label} value={value} options={options} onSelect={on}/></View>;
 return <Sheet visible title="Mirror this card" onClose={onClose}>
  <Text style={{fontFamily:fonts.ui,fontSize:13.6,lineHeight:20,color:c.text}}><Text style={{fontFamily:fonts.uiBold}}>A mirror</Text> shows this same card somewhere else. Edit it in either place and both change. <Text style={{fontFamily:fonts.uiBold}}>Duplicate</Text> (in the card’s menu) makes a separate copy instead.</Text>
  {done?<><Text accessibilityLiveRegion="polite" style={{fontFamily:fonts.uiSemibold,fontSize:14,color:c.text}}>Mirrored to {done}.</Text><MuseButton primary label="Done" onPress={onClose}/></>:<>
   {pick('Space',listId,spaces.map(l=>({id:l.id,label:l.title})),v=>{setListId(v);setPageId(null);setSectionId(null);})}
   {pages.length?pick('Page',pageId??'',[{id:'',label:'Main page'},...pages.map(p=>({id:p.id,label:p.title}))],v=>{setPageId(v||null);setSectionId(null);}):null}
   {sections.length?pick('Section',sectionId??'',[{id:'',label:'Top of the page'},...sections.map(x=>({id:x.id,label:x.title}))],v=>setSectionId(v||null)):null}
   {s.error?<Text variant="meta" tone="urgency">{s.error}</Text>:null}
   <View style={{flexDirection:'row',gap:8}}><MuseButton primary label="Mirror here" disabled={s.busy||!listId} onPress={async()=>{if(await addMirror(cardId,listId,sectionId,pageId))setDone(spaces.find(l=>l.id===listId)?.title??'there');}}/><MuseButton label="Cancel" onPress={onClose}/></View></>}
 </Sheet>;
}

/** Pick any card from any space. */
export function CardFinder({onPick}:{onPick:(cardId:string)=>void}){
 const {blocks}=useSpaces(),{theme:{c}}=useTheme(),place=usePlace(),[q,setQ]=useState(''),cards=blocks.filter(b=>b.kind==='card'&&!cardIsEmpty(b.data as CardData));
 const shown=cards.filter(b=>`${cardName(b.data as CardData)} ${place(b)}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0,60);
 return <View style={{gap:8}}><SearchBox value={q} onChange={setQ} placeholder="Find a card in any space" label="Find a card"/>
  {shown.map(b=>{const d=b.data as CardData,p=presetOf(d.preset);return <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={`${cardName(d)}, in ${place(b)}`} onPress={()=>onPick(b.id)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingHorizontal:8,borderRadius:12,backgroundColor:pressed?c.washSecondary:'transparent'})}><CardMark d={d} p={p} size={28}/><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:13.6,color:c.text}}>{cardName(d)}</Text><Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:11.8,color:c.muted}}>{place(b)}</Text></View></Pressable>;})}
  {!shown.length?<Text style={{fontFamily:fonts.ui,fontSize:13,color:c.muted}}>{cards.length?'No cards match.':'Make a card first; then it can show here too.'}</Text>:null}</View>;
}
export function SearchBox({value,onChange,placeholder,label}:{value:string;onChange:(v:string)=>void;placeholder:string;label:string}){const {theme:{c}}=useTheme();
 return <View style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:42,paddingHorizontal:12,borderRadius:999,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl}}><Icon name="search" size={14} color={c.muted}/><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted} clearButtonMode="while-editing" style={{flex:1,minHeight:40,fontFamily:fonts.ui,fontSize:14,color:c.text}}/></View>;}
/** A card's own icon, or nothing when its owner chose none. */
const CardMark=({d,p,size}:{d:CardData;p:ReturnType<typeof presetOf>;size:number})=>(d.icon??p.icon)==='none'?null:<LookTile icon={d.icon??p.icon} tone={p.tone} size={size} look={d.look}/>;

/* ── Widgets ── */

/** A widget: reads the cards on this page (or the whole space) through their roles. */
export function WidgetBlock({block,editing,onEditing,today,paint,onOpen,menu}:{block:ListBlock;editing:boolean;onEditing:(v:boolean)=>void;today:string;paint:[string,string,...string[]];onOpen:(cardId:string)=>void;menu:React.ReactNode}){
 const {blocks}=useSpaces(),{theme}=useTheme(),c=theme.c,empty=useEmpty(),w=block.data as WidgetData,k=kindOf(w.type),accent=paint[0];
 const recs=useMemo(()=>recordsFor(blocks,block,w.scope),[blocks,block,w.scope]),save=(patch:Partial<WidgetData>)=>patchBlock(block.id,patch),open=(r:Rec)=>onOpen(r.id);
 return <View style={{gap:10,padding:12,...theme.lift,borderRadius:18,borderWidth:1,borderColor:c.border,backgroundColor:theme.page?c.surface:mixColor(c.surfaceRaised,.92)}}><CardSky radius={18}/>
  <TileHead icon={w.icon} head={w.head} glyph={k.icon} tone={k.tone} title={w.title??''} placeholder={k.label} label={`${k.label} name`} max={120} onHead={save} onTitle={t=>save({title:t||undefined})} menu={menu}>
   <Text style={{fontFamily:fonts.ui,fontSize:11.5,color:c.cardMuted}}>{w.type==='collection'?rowCount(rowsOf(blocks,block.listId,w.collection).length,w.noun):w.type==='weekly'?'Kept in Reflections':w.type==='connect'?'Lives in Life Atlas':`${w.scope==='space'?'Whole space':'This page'} · ${recs.length} ${recs.length===1?'card':'cards'}`}</Text></TileHead>
  {w.type==='itinerary'?<ItineraryView recs={recs} accent={accent} onOpen={open}/>:w.type==='budget'?<BudgetView recs={recs} goal={w.budget} paint={paint}/>:w.type==='countdown'?<CountdownView recs={recs} today={today} target={w.target} paint={paint}/>
   :w.type==='table'?<TableWidget recs={recs} fields={w.fields} onOpen={open}/>:w.type==='board'?<Board w={w} recs={recs} accent={accent} onSave={save} onOpen={open}/>
   :w.type==='collection'?<CollectionView block={block} accent={accent} onOpenPage={page=>openSpace(block.listId,page)} onBuild={onOpen}/>:w.type==='weekly'?<WeeklyHighlights key={w.year} year={w.year??Number(today.slice(0,4))} today={today} paint={paint}/>:w.type==='connect'?<ConnectView w={w} today={today} onSave={save}/>:null}
  {!recs.length&&w.type!=='countdown'&&!ownContent(w.type)?empty(`No cards ${w.scope==='space'?'in this space':'on this page'} yet. Add cards (or mirrors of cards) and they appear here.`):null}
  <Sheet popover visible={editing} title={`${k.label} settings`} onClose={()=>onEditing(false)}>{editing?w.type==='collection'?<CollectionSettings block={block} onSave={save}/>:<WidgetSettings w={w} recs={recs} onSave={save}/>:null}</Sheet>
 </View>;
}

function WidgetSettings({w,recs,onSave}:{w:WidgetData;recs:Rec[];onSave:(p:Partial<WidgetData>)=>unknown}){
 const {theme:{c}}=useTheme(),labels=[...new Set(recs.flatMap(r=>r.data.fields.map(f=>f.label)))].slice(0,30),chosen=tableColumns(recs,w.fields),[title,setTitle]=useState(w.title??''),[goal,setGoal]=useState(w.budget??''),[year,setYear]=useState(String(w.year??new Date().getFullYear()));
 const lbl=(t:string)=><Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>{t}</Text>,input={minHeight:42,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:15,color:c.text} as const;
 return <View style={{gap:10}}>
  <View style={{gap:4}}>{lbl('Title')}<TextInput accessibilityLabel="Title" value={title} maxLength={120} placeholder={kindOf(w.type).label} placeholderTextColor={c.muted} onChangeText={setTitle} onEndEditing={()=>onSave({title:title.trim()||undefined})} returnKeyType="done" style={input}/></View>
  {ownContent(w.type)?null:<View style={{gap:4}}>{lbl('Reads cards from')}<MuseSegmented label="Reads cards from" value={w.scope==='space'?'space':'page'} options={[{id:'page',label:'This page'},{id:'space',label:'Whole space'}]} onChange={v=>onSave({scope:v==='space'?'space':undefined})}/></View>}
  {w.type==='weekly'?<View style={{gap:4}}>{lbl('Year')}<TextInput accessibilityLabel="Year" value={year} keyboardType="number-pad" maxLength={4} onChangeText={setYear} onEndEditing={()=>{const y=Number(year);if(Number.isInteger(y)&&y>1900&&y<2200)onSave({year:y});}} style={input}/></View>:null}
  {w.type==='budget'?<View style={{gap:4}}>{lbl('Budget')}<TextInput accessibilityLabel="Budget" value={goal} keyboardType="decimal-pad" placeholder="3200" placeholderTextColor={c.muted} onChangeText={setGoal} onEndEditing={()=>onSave({budget:goal.trim()||undefined})} style={input}/></View>:null}
  {w.type==='countdown'?<View style={{gap:4}}><DateField label="Count down to" optional value={w.target} onChange={d=>onSave({target:d||undefined})}/>{lbl('Leave empty for the next dated card.')}</View>:null}
  {w.type==='table'&&labels.length?<View style={{gap:6}}>{lbl('Columns')}<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{labels.map(l=>{const on=chosen.includes(l);return <MuseButton key={l} height={34} label={l} selected={on} onPress={()=>onSave({fields:on?chosen.filter(x=>x!==l):[...chosen,l].slice(0,8)})}/>;})}</View></View>:null}
  {w.type==='board'?lbl('Rename, recolour, add or reorder columns from each column’s ⋯. Renaming a column updates the cards in it.'):null}
 </View>;
}

function ItineraryView({recs,accent,onOpen}:{recs:Rec[];accent:string;onOpen:(r:Rec)=>void}){
 const {theme:{c}}=useTheme(),empty=useEmpty(),{days,undated}=itinerary(recs);
 if(!days.length)return recs.length?empty('None of these cards has a date yet. Give a card a date and it lands on its day.'):null;
 return <View style={{gap:8}}>{days.map(d=><View key={d.day} style={{gap:6,padding:10,borderRadius:14,backgroundColor:mixColor(accent,.07,c.surfaceControl)}}>
  <View style={{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between'}}><Text accessibilityRole="header" style={{fontFamily:fonts.editorialSemibold,fontSize:15,color:c.cardInk}}>{dayLabel(d.day,{weekday:'short',day:'numeric'})}</Text><Text style={{fontFamily:fonts.ui,fontSize:11.5,color:c.cardMuted}}>{dayLabel(d.day,{month:'short',year:'numeric'})}</Text></View>
  {d.stops.map((s,i)=>{const x=s.rec.data,p=presetOf(x.preset),line=[s.kind==='end'?(p.shape==='stay'?'Check-out':'Ends'):s.kind==='start'&&p.shape==='stay'?'Check-in':'',s.time?clock(s.time):'',valueFor(x,'location')].filter(Boolean).join(' · ');
   return <Pressable key={`${s.rec.id}-${i}`} accessibilityRole="button" accessibilityLabel={`${cardName(x)}${line?`, ${line}`:''}`} onPress={()=>onOpen(s.rec)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:9,padding:7,borderRadius:12,borderWidth:1,borderColor:pressed?c.selectedBorder:c.border,backgroundColor:c.surfaceControl})}><CardMark d={x} p={p} size={26}/><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:13.5,color:c.cardInk}}>{cardName(x)}</Text>{line?<Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:12,color:c.cardMuted}}>{line}</Text>:null}</View></Pressable>;})}
 </View>)}{undated>0?<Text style={{fontFamily:fonts.ui,fontSize:11.8,color:c.cardMuted}}>{undated} {undated===1?'card has':'cards have'} no date yet.</Text>:null}</View>;
}

function BudgetView({recs,goal,paint}:{recs:Rec[];goal?:string;paint:[string,string,...string[]]}){
 const {theme:{c}}=useTheme(),empty=useEmpty(),b=budget(recs,goal),accent=paint[0];
 if(!b.lines.length)return recs.length?empty('No costs yet. Fill in a card’s Cost (or any field marked as cost) and it adds up here.'):null;
 const pct=b.goal?Math.round(b.total/b.goal*100):0,round=2*Math.PI*29;
 return <View style={{gap:10}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:14}}>
   {b.goal?<View accessibilityLabel={`${pct}% of the budget`} style={{width:64,height:64,alignItems:'center',justifyContent:'center'}}><Svg width={64} height={64} style={{position:'absolute'}}><Circle cx={32} cy={32} r={29} fill="none" stroke={mixColor(accent,.16,c.surfaceControl)} strokeWidth={5}/><Circle cx={32} cy={32} r={29} fill="none" stroke={accent} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${Math.min(1,b.total/b.goal)*round} ${round}`} transform="rotate(-90 32 32)"/></Svg><Text style={{fontFamily:fonts.uiBold,fontSize:13,color:c.cardInk}}>{pct}%</Text></View>:null}
   <View style={{flex:1}}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:17,lineHeight:21,color:c.cardInk}}>{money(String(b.total))}{b.goal?` of ${money(String(b.goal))}`:''}</Text><Text style={{fontFamily:fonts.ui,fontSize:12.5,color:c.cardMuted}}>{b.goal?(b.left>=0?`${money(String(b.left))} left`:`${money(String(-b.left))} over`):`${b.lines.length} ${b.lines.length===1?'cost':'costs'} so far`}</Text></View>
  </View>
  {b.groups.map(g=><View key={g.label} style={{flexDirection:'row',alignItems:'center',gap:10}}><Text numberOfLines={1} style={{width:92,fontFamily:fonts.ui,fontSize:13,color:c.cardInk}}>{g.label}</Text><View style={{flex:1,height:7,borderRadius:99,overflow:'hidden',backgroundColor:mixColor(accent,.14,c.surfaceControl)}}><LinearGradient colors={paint} start={{x:0,y:0}} end={{x:1,y:0}} style={{height:7,borderRadius:99,width:`${Math.max(4,g.amount/b.total*100)}%`}}/></View><Text style={{fontFamily:fonts.uiSemibold,fontSize:13,color:c.cardInk}}>{money(String(g.amount))}</Text></View>)}
 </View>;
}

function CountdownView({recs,today,target,paint}:{recs:Rec[];today:string;target?:string;paint:[string,string,...string[]]}){
 const {theme:{c}}=useTheme(),empty=useEmpty(),x=countdownTo(recs,today,target);
 if(!x)return empty('Nothing dated ahead. Give a card a date, or choose a date in Edit.');
 return <View style={{flexDirection:'row',alignItems:'center',gap:14}}><LinearGradient colors={paint} start={{x:0,y:0}} end={{x:1,y:1}} style={{minWidth:64,height:64,paddingHorizontal:10,borderRadius:20,alignItems:'center',justifyContent:'center'}}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:28,lineHeight:34,color:'#fff',textShadowColor:'rgba(0,0,0,.25)',textShadowRadius:3,textShadowOffset:{width:0,height:1}}}>{x.days}</Text></LinearGradient>
  <View style={{flex:1}}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:17,lineHeight:21,color:c.cardInk}}>{x.days===0?'Today':x.days===1?'day to go':'days to go'}</Text><Text style={{fontFamily:fonts.ui,fontSize:12.5,lineHeight:17,color:c.cardMuted}}>{[x.label,dayLabel(x.day,{weekday:'short',month:'short',day:'numeric',year:'numeric'})].filter(Boolean).join(' · ')}</Text></View></View>;
}

function TableWidget({recs,fields,onOpen}:{recs:Rec[];fields?:string[];onOpen:(r:Rec)=>void}){
 const {theme:{c}}=useTheme(),cols=tableColumns(recs,fields),[sort,setSort]=useState<{key:string|null;dir:1|-1}>({key:null,dir:1}),[q,setQ]=useState('');if(!recs.length)return null;
 const rows=sortRecs(recs.filter(r=>!q.trim()||`${cardName(r.data)} ${r.data.fields.map(f=>f.value).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase())),sort.key,sort.dir);
 const text=(r:Rec,label:string)=>{const f=cellOf(r.data,label),v=f?.value??'';return !v?'':f!.type==='money'?money(v):f!.type==='date'?dayLabel(v):f!.type==='time'?clock(v):f!.type==='rating'?'★'.repeat(Math.round(Number(v)||0)):f!.type==='checkbox'?(v==='true'?'✓':''):v;};
 return <View style={{gap:8}}>{recs.length>5?<SearchBox value={q} onChange={setQ} placeholder="Filter" label="Filter rows"/>:null}
  <TableRead columns={[{id:'__name',label:'Name'},...cols.map(l=>({id:l,label:l}))]} rows={rows.map(r=>({id:r.id,cells:{__name:cardName(r.data),...Object.fromEntries(cols.map(l=>[l,text(r,l)]))}}))} onRow={id=>{const r=recs.find(x=>x.id===id);if(r)onOpen(r);}}
   head={col=><Pressable accessibilityRole="button" accessibilityLabel={`Sort by ${col.label}`} hitSlop={8} onPress={()=>setSort({key:col.id,dir:sort.key===col.id&&sort.dir===1?-1:1})}><Text style={{fontFamily:fonts.uiSemibold,fontSize:11,letterSpacing:.55,textTransform:'uppercase',color:c.cardMuted}}>{col.label}{sort.key===col.id?(sort.dir===1?' ↑':' ↓'):''}</Text></Pressable>}/></View>;
}

/* ── Project Board ── on the phone each lane is 82% wide and the board scrolls sideways; cards move from their ⋯ (the web's own route without a mouse). */
const nextLabel=(cols:BoardColumn[])=>{let n=cols.length+1,l='New column';while(cols.some(x=>x.label===l))l=`New column ${n++}`;return l;};
function Board({w,recs,accent,onSave,onOpen}:{w:WidgetData;recs:Rec[];accent:string;onSave:(p:Partial<WidgetData>)=>Promise<unknown>;onOpen:(r:Rec)=>void}){
 const {theme}=useTheme(),c=theme.c,s=useSpaces(),columns=boardColumns(recs,w.columns),{lanes,loose}=boardLanes(recs,columns,w.order),[width,setWidth]=useState(0),[naming,setNaming]=useState<{id:string;text:string}|null>(null),[painting,setPainting]=useState<string|null>(null);
 const laneColor=(x:BoardColumn)=>x.paint?spacePaint(theme,'primary',x.paint)[0]:accent;
 const move=async(id:string,laneId:string,index:number)=>{const col=columns.find(x=>x.id===laneId),rec=recs.find(r=>r.id===id);if(!col||!rec)return;
  if(valueFor(rec.data,'status').toLowerCase()!==col.label.toLowerCase()&&!await patchBlock(rec.id,withStatus(rec.data,col.label,columns)))return;
  const from=(lanes.get(laneId)??[]).findIndex(r=>r.id===id),at=from>=0&&from<index?index-1:index;await onSave({order:reorder(w.order??[],lanes,id,laneId,at),...(w.columns?{}:{columns})});};
 const setColumns=async(next:BoardColumn[],rename?:{from:string;to:string})=>{if(!await onSave({columns:next}))return;if(rename)for(const r of recs)if(valueFor(r.data,'status').toLowerCase()===rename.from.toLowerCase())await patchBlock(r.id,withStatus(r.data,rename.to,next));};
 const shift=(i:number,by:number)=>{const n=[...columns],j=i+by;if(j<0||j>=n.length)return;[n[i],n[j]]=[n[j],n[i]];void setColumns(n);};
 const named=()=>{const x=naming;setNaming(null);if(!x)return;const to=x.text.trim().slice(0,40),old=columns.find(k=>k.id===x.id);if(!old||!to||to===old.label||columns.some(k=>k.id!==x.id&&k.label.toLowerCase()===to.toLowerCase()))return;void setColumns(columns.map(k=>k.id===x.id?{...k,label:to}:k),{from:old.label,to});};
 const dots=(label:string,actions:OverflowAction[])=><OverflowMenu label={label} width={230} actions={actions} trigger={(open,on)=><Pressable accessibilityRole="button" accessibilityLabel={`Options for ${label}`} accessibilityState={{expanded:on}} hitSlop={8} onPress={open} style={{width:28,height:30,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:on?c.washSecondary:'transparent'}}><Icon name="more" size={14} color={c.cardMuted}/></Pressable>}/>;
 const card=(r:Rec,lane:string,i:number,size:number,color:string)=>{const d=r.data,p=presetOf(d.preset),date=valueFor(d,'date'),cost=valueFor(d,'cost'),line=[date&&dayLabel(date),cost&&money(cost),valueFor(d,'person')].filter(Boolean).join(' · ');
  return <View key={r.id} style={{flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:c.border,borderLeftWidth:4,borderLeftColor:color,borderRadius:12,backgroundColor:c.surfaceRaised}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`${cardName(d)}. Open card`} onPress={()=>onOpen(r)} style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:9,paddingVertical:8,paddingLeft:9,paddingRight:4}}><CardMark d={d} p={p} size={26}/><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:13.5,color:c.cardInk}}>{cardName(d)}</Text>{line?<Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:12,color:c.cardMuted}}>{line}</Text>:null}</View></Pressable>
   {dots(cardName(d),[...columns.filter(x=>x.id!==lane).map(x=>({id:x.id,icon:'arrow' as IconName,label:`Move to ${x.label}`,disabled:s.busy,onSelect:()=>void move(r.id,x.id,9999)})),...(lane!==NO_STATUS&&i>0?[{id:'up',icon:'arrow' as IconName,iconRotate:-90,label:'Move up',disabled:s.busy,onSelect:()=>void move(r.id,lane,i-1)}]:[]),...(lane!==NO_STATUS&&i<size-1?[{id:'down',icon:'arrow' as IconName,iconRotate:90,label:'Move down',disabled:s.busy,onSelect:()=>void move(r.id,lane,i+2)}]:[])])}</View>;};
 const lane=(id:string,label:string,cards:Rec[],color:string,menu?:React.ReactNode)=><View key={id} accessibilityLabel={`${label}, ${cards.length} cards`} style={{width:width?width*.82:240,gap:8,padding:10,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:mixColor(c.surfaceControl,.85)}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:30}}><View style={{width:10,height:10,borderRadius:5,backgroundColor:color}}/>
   <Text numberOfLines={1} style={{flex:1,fontFamily:fonts.uiSemibold,fontSize:13.5,color:c.cardInk}}>{label}</Text>
   <Text style={{fontFamily:fonts.ui,fontSize:12,color:c.cardMuted}}>{cards.length}</Text>{menu}</View>
  <View style={{gap:6,minHeight:40}}>{cards.map((r,i)=>card(r,id,i,cards.length,color))}</View></View>;
 const painted=columns.find(x=>x.id===painting);
 return <View onLayout={e=>setWidth(e.nativeEvent.layout.width)}><ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} snapToInterval={width?width*.82+10:undefined} decelerationRate="fast" contentContainerStyle={{gap:10,paddingBottom:4,alignItems:'stretch'}}>
  {columns.map((x,i)=>lane(x.id,x.label,lanes.get(x.id)??[],laneColor(x),dots(`the ${x.label} column`,[
   {id:'name',icon:'edit',label:'Rename',onSelect:()=>setNaming({id:x.id,text:x.label})},{id:'paint',icon:'themes',label:'Colour…',onSelect:()=>setPainting(x.id)},
   ...(i>0?[{id:'left',icon:'arrow' as IconName,iconRotate:180,label:'Move left',onSelect:()=>shift(i,-1)}]:[]),...(i<columns.length-1?[{id:'right',icon:'arrow' as IconName,label:'Move right',onSelect:()=>shift(i,1)}]:[]),
   ...(columns.length>1?[{id:'gone',icon:'trash' as IconName,label:'Remove column',onSelect:()=>void setColumns(columns.filter(k=>k.id!==x.id))}]:[])])))}
  {loose.length?lane(NO_STATUS,'No status',loose,c.cardMuted):null}
  <Pressable accessibilityRole="button" accessibilityLabel="Add a column" disabled={s.busy} onPress={()=>void setColumns([...columns,{id:`c${Date.now().toString(36)}`,label:nextLabel(columns)}])} style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,alignSelf:'flex-start',minWidth:120,minHeight:44,borderWidth:1.5,borderStyle:'dashed',borderColor:c.border,borderRadius:16}}><Icon name="plus" size={14} color={c.cardMuted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:13,color:c.cardMuted}}>Column</Text></Pressable>
 </ScrollView>
 <Sheet popover visible={!!naming} title="Column name" onClose={()=>setNaming(null)} onDone={named} doneDisabled={!naming?.text.trim()||s.busy}>{naming?<TextInput autoFocus accessibilityLabel="Column name" value={naming.text} maxLength={40} selectTextOnFocus returnKeyType="done" onChangeText={text=>setNaming({...naming,text})} onSubmitEditing={named} style={{minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text}}/>:null}</Sheet>
 <Sheet popover visible={!!painted} title={`Colour for ${painted?.label??'column'}`} onClose={()=>setPainting(null)}>{painted?<><PaintPicker label="Colour" value={painted.paint??{kind:'solid',color:'primary'}} onChange={paint=>void setColumns(columns.map(k=>k.id===painted.id?{...k,paint}:k))}/>{painted.paint?<MuseButton label="Use the theme colour" onPress={()=>void setColumns(columns.map(k=>k.id===painted.id?{...k,paint:undefined}:k))}/>:null}</>:null}</Sheet></View>;
}
