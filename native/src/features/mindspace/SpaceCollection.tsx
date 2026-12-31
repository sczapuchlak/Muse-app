import React,{useState} from 'react';
import {Pressable,ScrollView,TextInput,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {BLOCK_LIMITS,clock,collectionViews,dayLabel,money,safeHref,siteName,type CardData,type CardFieldType,type ListBlock,type WidgetData} from '@/lib/lists/blocks';
import {allColumns,collectionsIn,columnsOf,datesLabel,defaultRow,durationIsWorkedOut,durationLabel,fieldNamed,newRow,rowsOf,sortRows,withCell,withDates,withOptions,type Column} from '@/lib/lists/collections';
import {cardName,fieldFor} from '@/lib/lists/widgets';
import {Text} from '@native/components/Text';
import {Icon,type IconName} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {tap} from '@native/components/Controls';
import {OverflowMenu} from '@native/components/OverflowMenu';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {DateField} from '@native/components/DateField';
import {PaintPicker} from '@native/features/futurelog/marks';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {spacePaint} from './paint';
import {FieldControl,FieldLabel,fieldInput} from './SpaceFields';
import {OptionPills} from './SpaceHead';
import {SpaceInformation,StatusChip} from './SpaceInformation';
import {CardPartsEditor,partEmpty} from './SpaceCardParts';
import {addRow,changeCard,deleteBlock,moveRow,updateRows,useSpaces} from './spacesStore';

/**
 * components/lists/SpaceCollection.tsx on the phone: rows shown as a table, a table with the chosen row underneath, or
 * small cards. Rows are ordinary cards, so every widget over them shows the same thing. The name column and the ⋯ stay
 * put while the rest scrolls sideways; a tap on a cell edits just that cell.
 */
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const an=(noun:string)=>`${/^[aeiou]/i.test(noun)?'an':'a'} ${noun}`;
const isBlank=(c:CardData)=>!c.title.trim()&&c.fields.every(f=>!f.value.trim())&&!c.image&&(c.parts??[]).every(partEmpty);
export const newCollection=():WidgetData=>({type:'collection',collection:crypto.randomUUID(),row:defaultRow()});
export const rowCount=(n:number,noun='row')=>`${n} ${n===1?noun:`${noun}s`}`.replace(/hs$/,'hes').replace(/([^aeiou])ys$/,'$1ies');

export function CollectionView({block,accent,onOpenPage,onBuild}:{block:ListBlock;accent:string;onOpenPage:(page:string)=>void;/** The full card builder. */onBuild:(id:string)=>void}){
 const {blocks,pages}=useSpaces(),{theme:{c}}=useTheme(),w=block.data as WidgetData,rows=rowsOf(blocks,block.listId,w.collection),noun=w.noun||'row',cols=columnsOf(rows,w);
 const [picked,setPicked]=useState<string|null>(null),[open,setOpen]=useState<{id:string;write:boolean}|null>(null),[q,setQ]=useState(''),[sort,setSort]=useState<{key:string;dir:1|-1}|null>(null),[status,setStatus]=useState('');
 const choice=cols.find(x=>x.type==='choice'),many=rows.length>6&&w.view!=='tiles',words=q.trim().toLowerCase();
 const found=rows.filter(r=>{const d=r.data as CardData;return (!many||!words||`${d.title} ${d.fields.map(f=>f.value).join(' ')}`.toLowerCase().includes(words))&&(!many||!status||!choice||fieldNamed(d,choice.key)?.value===status);});
 const shown=sort?sortRows(found,cols.find(x=>x.key===sort.key)??null,sort.dir):found,arranged=!sort&&shown.length===rows.length;
 const current=w.view==='detail'?shown.find(r=>r.id===picked)??shown[0]:undefined,opened=rows.find(r=>r.id===open?.id);
 const add=async(title:string)=>{const id=await addRow(block.id,title);if(id){setPicked(id);setSort(null);setStatus('');setQ('');}};
 const empty=(t:string)=><Text style={{fontFamily:fonts.ui,fontSize:13,lineHeight:19,color:c.cardMuted}}>{t}</Text>;
 return <View style={{gap:12}}>
  {w.form?<EntryForm key={rows.length} w={w} rows={rows} cols={cols} noun={noun} onSave={d=>void addRow(block.id,d.title,fresh=>({...fresh,...d,collection:fresh.collection,parts:fresh.parts}))}/>:null}
  {many?<View style={{flexDirection:'row',gap:8}}><View style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,height:42,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl}}><Icon name="search" size={14} color={c.muted}/><TextInput accessibilityLabel={`Find ${an(noun)}`} value={q} onChangeText={setQ} placeholder={`Find ${an(noun)}`} placeholderTextColor={c.muted} clearButtonMode="while-editing" style={{flex:1,minWidth:0,height:40,fontFamily:fonts.ui,fontSize:14,color:c.text}}/></View>
   {choice?<ChoiceMenu variant="tool" label={`Show by ${choice.label.toLowerCase()}`} value={status} options={[{id:'',label:`Any ${choice.label.toLowerCase()}`},...(choice.options??[]).map(o=>({id:o,label:o}))]} onSelect={setStatus} style={{width:124}}/>:null}</View>:null}
  {w.view==='tiles'?<Tiles rows={shown} numbered={!!w.numbered} noun={noun} onOpen={r=>setOpen({id:r.id,write:isBlank(r.data as CardData)})}/>
   :rows.length?<CollectionTable rows={shown} order={rows} cols={cols} w={w} noun={noun} accent={accent} arranged={arranged} sort={sort} onSort={key=>setSort(sort?.key!==key?{key,dir:1}:sort.dir===1?{key,dir:-1}:null)} current={current?.id} onPick={w.view==='detail'?setPicked:undefined} onOpen={id=>setOpen({id,write:false})}/>:null}
  {many&&!shown.length?empty('Nothing matches.'):null}{!rows.length?empty(`Nothing here yet. Add your first ${noun} below.`):null}
  {current?<RowDetails key={current.id} row={current} noun={noun} accent={accent} onEdit={()=>setOpen({id:current.id,write:true})}/>:null}
  <QuickRow noun={noun} accent={accent} onAdd={add}/>
  {w.page&&pages.some(p=>p.id===w.page)?<MuseButton onPress={()=>onOpenPage(w.page!)} accessibilityLabel={w.pageLabel||'See everything'}><Text style={{fontFamily:fonts.uiSemibold,fontSize:14,color:c.text}}>{w.pageLabel||'See everything'}</Text><Icon name="arrow" size={14} color={c.text}/></MuseButton>:null}
  {opened?<RowModal key={opened.id} row={opened} n={w.numbered?rows.indexOf(opened)+1:undefined} noun={noun} write={open!.write} accent={accent} onBuild={()=>{setOpen(null);onBuild(opened.id);}} onClose={()=>setOpen(null)}/>:null}
 </View>;
}
/** Type a name, press Done: the quickest way to catch an idea. */
function QuickRow({noun,accent,onAdd}:{noun:string;accent:string;onAdd:(t:string)=>Promise<unknown>}){const {theme:{c}}=useTheme(),[text,setText]=useState(''),go=()=>{const t=text.trim();if(!t)return;setText('');void onAdd(t);};
 return <View style={{flexDirection:'row',alignItems:'center',gap:8,height:44,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}><Icon name="plus" size={14} color={accent}/><TextInput accessibilityLabel={`Add ${an(noun)}`} value={text} maxLength={BLOCK_LIMITS.title} onChangeText={setText} onSubmitEditing={go} blurOnSubmit={false} returnKeyType="done" placeholder={`Add ${an(noun)}`} placeholderTextColor={c.muted} style={{flex:1,minWidth:0,height:42,fontFamily:fonts.ui,fontSize:14.4,color:c.text}}/>{text.trim()?<Pressable accessibilityRole="button" accessibilityLabel={`Save ${noun}`} hitSlop={10} onPress={go}><Text style={{fontFamily:fonts.uiBold,fontSize:13.5,color:c.link}}>Add</Text></Pressable>:null}</View>;}

/* ── Table ── */
const NAME_W=132,TOOLS_W=40,ROW_H=54,HEAD_H=36,widthOf=(t:Column['type'])=>t==='duration'?92:t==='checkbox'||t==='rating'?86:t==='longtext'?168:t==='choice'?124:126;
function CollectionTable({rows,order,cols,w,noun,accent,arranged,sort,onSort,current,onPick,onOpen}:{rows:ListBlock[];order:ListBlock[];cols:Column[];w:WidgetData;noun:string;accent:string;arranged:boolean;sort:{key:string;dir:1|-1}|null;onSort:(k:string)=>void;current?:string;onPick?:(id:string)=>void;onOpen:(id:string)=>void}){
 const {theme:{c}}=useTheme(),[cell,setCell]=useState<{id:string;key:string}|null>(null),[gone,setGone]=useState<string|null>(null),rest=cols.slice(1),line=mixColor(c.border,.7),name=cols[0];
 const on=(r:ListBlock)=>current===r.id,bg=(r:ListBlock)=>on(r)?mixColor(accent,.13,c.surface):c.surfaceControl,edge=(i:number)=>({borderBottomWidth:i===rows.length-1?0:1,borderColor:line});
 const head=(x:Column,width:number)=><Pressable key={x.key} accessibilityRole="button" accessibilityLabel={`Sort by ${x.label}`} onPress={()=>{tap();onSort(x.key);}} style={{width,height:HEAD_H,paddingHorizontal:10,justifyContent:'center'}}><Text numberOfLines={1} style={{fontFamily:fonts.uiSemibold,fontSize:11,letterSpacing:.55,textTransform:'uppercase',color:c.cardMuted}}>{x.label}{sort?.key===x.key?sort.dir===1?' ↑':' ↓':''}</Text></Pressable>;
 const editing=cell?rows.find(r=>r.id===cell.id):undefined,editCol=cols.find(x=>x.key===cell?.key),del=order.find(r=>r.id===gone);
 return <View style={{flexDirection:'row',borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,overflow:'hidden'}}>
  <View style={{width:NAME_W,borderRightWidth:1,borderColor:line}}><View style={{borderBottomWidth:1,borderColor:c.border}}>{head(name,NAME_W-1)}</View>
   {rows.map((r,i)=>{const d=r.data as CardData,at=order.findIndex(x=>x.id===r.id);return <Pressable key={r.id} accessibilityRole="button" accessibilityState={onPick?{selected:on(r)}:undefined} accessibilityLabel={onPick?`Show details for ${cardName(d)}`:`Open ${cardName(d)}`} onPress={()=>{tap();if(onPick)onPick(r.id);else onOpen(r.id);}} style={[{height:ROW_H,paddingLeft:12,paddingRight:6,justifyContent:'center',backgroundColor:bg(r)},edge(i)]}>
    {on(r)?<View style={{position:'absolute',left:0,top:0,bottom:0,width:3,backgroundColor:accent}}/>:null}<Text numberOfLines={2} style={{fontFamily:d.title?fonts.uiBold:fonts.uiMedium,fontSize:13.5,lineHeight:18,color:d.title?c.cardInk:c.cardMuted}}>{d.title||cap(`${noun}${w.numbered?` ${at+1}`:''}`)}</Text></Pressable>;})}</View>
  <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{flexGrow:1}}><View style={{flexGrow:1}}><View style={{flexDirection:'row',borderBottomWidth:1,borderColor:c.border}}>{rest.map(x=>head(x,widthOf(x.type)))}</View>
   {rows.map((r,i)=>{const d=r.data as CardData;return <View key={r.id} style={[{flexDirection:'row',height:ROW_H,backgroundColor:bg(r)},edge(i)]}>{rest.map(x=>{const fixed=x.type==='duration'&&durationIsWorkedOut(d),v=cellText(d,x);
    return <Pressable key={x.key} disabled={fixed} accessibilityRole="button" accessibilityLabel={`${x.label} for ${cardName(d)}: ${v||'empty'}. Edit`} onPress={()=>{onPick?.(r.id);const f=fieldNamed(d,x.key);if(x.type==='checkbox'||f?.type==='checkbox'){tap();void changeCard(r.id,z=>withCell(z,x,f?.value==='true'?'':'true'));}else setCell({id:r.id,key:x.key});}} style={({pressed})=>({width:widthOf(x.type),paddingHorizontal:10,justifyContent:'center',backgroundColor:pressed?c.washSecondary:'transparent'})}><CellRead d={d} col={x} text={v}/></Pressable>;})}</View>;})}</View></ScrollView>
  <View style={{width:TOOLS_W,borderLeftWidth:1,borderColor:line}}><View style={{height:HEAD_H+1,borderBottomWidth:1,borderColor:c.border}}/>
   {rows.map((r,i)=>{const d=r.data as CardData,at=order.findIndex(x=>x.id===r.id),n=cardName(d);return <View key={r.id} style={[{height:ROW_H,backgroundColor:bg(r)},edge(i)]}><OverflowMenu label={n} width={210} actions={[
     {id:'open',icon:'page',label:'Open',onSelect:()=>onOpen(r.id)},{id:'name',icon:'edit',label:'Rename',onSelect:()=>setCell({id:r.id,key:name.key})},
     ...(arranged&&at>0?[{id:'up',icon:'arrow',iconRotate:-90,label:'Move up',onSelect:()=>void moveRow(r.id,at-1)}]:[]),...(arranged&&at<order.length-1?[{id:'down',icon:'arrow',iconRotate:90,label:'Move down',onSelect:()=>void moveRow(r.id,at+1)}]:[]),
     {id:'del',icon:'trash',label:'Delete',destructive:true,onSelect:()=>{if(isBlank(d))void deleteBlock(r.id);else setGone(r.id);}}]}
     trigger={(show,isOpen)=><Pressable accessibilityRole="button" accessibilityLabel={`Options for ${n}`} accessibilityState={{expanded:isOpen}} onPress={show} style={{width:TOOLS_W-1,height:ROW_H-1,alignItems:'center',justifyContent:'center'}}><Icon name="more" size={15} color={c.cardMuted}/></Pressable>}/></View>;})}</View>
  {editing&&editCol?<CellEditor key={`${editing.id}|${editCol.key}`} row={editing} col={editCol} onClose={()=>setCell(null)}/>:null}
  <Sheet visible={!!del} title={`Delete “${del?cardName(del.data as CardData):''}”?`} onClose={()=>setGone(null)}><Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:22,color:c.text}}>Its notes and photos go with it, everywhere it shows. This can’t be undone.</Text><View style={{flexDirection:'row',gap:8}}><MuseButton label="Delete" onPress={()=>{const id=gone;setGone(null);if(id)void deleteBlock(id);}}/><MuseButton label="Keep it" onPress={()=>setGone(null)}/></View></Sheet>
 </View>;
}
function cellText(d:CardData,col:Column){if(col.type==='dates')return datesLabel(d);if(col.type==='duration')return durationLabel(d);const f=fieldNamed(d,col.key),v=f?.value.trim()??'';if(!f||!v)return '';
 return f.type==='money'?money(v):f.type==='date'?dayLabel(v):f.type==='time'?clock(v):f.type==='rating'?'★'.repeat(Math.round(Number(v)||0)):f.type==='checkbox'?v==='true'?'✓':'':f.type==='url'?(safeHref(v)?`${siteName(safeHref(v)!)} ↗`:v):v;}
function CellRead({d,col,text}:{d:CardData;col:Column;text:string}){const {theme:{c}}=useTheme(),f=fieldNamed(d,col.key),type=f?.type??col.type;
 if(!text)return type==='choice'?<View style={{alignSelf:'flex-start',paddingVertical:4,paddingHorizontal:11,borderRadius:999,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:12,color:c.cardMuted}}>Choose</Text></View>:type==='checkbox'?<View style={{width:18,height:18,borderRadius:6,borderWidth:1.5,borderColor:c.cardMuted}}/>:<Text numberOfLines={1} style={{fontFamily:fonts.uiMedium,fontSize:13,color:c.cardMuted}}>{type==='dates'?'Add dates':type==='url'?'Add a link':type==='aspiration'?'Link':'–'}</Text>;
 if(type==='choice')return <StatusChip f={f} value={text}/>;
 return <Text numberOfLines={2} style={{fontFamily:fonts.ui,fontSize:13.2,lineHeight:17.6,color:type==='url'||type==='aspiration'?c.link:c.cardInk}}>{text}</Text>;}
/** One cell, on its own. Choices and links save as you pick them; words and dates when you press Save. */
function CellEditor({row,col,onClose}:{row:ListBlock;col:Column;onClose:()=>void}){
 const {theme:{c}}=useTheme(),d=row.data as CardData,key=col.type==='duration'?'Duration':col.key,f=col.type==='name'?undefined:fieldNamed(d,key),[v,setV]=useState(col.type==='name'?d.title:f?.value??''),[a,setA]=useState(fieldFor(d,'date')?.value??''),[b,setB]=useState(fieldFor(d,'end')?.value??''),{busy}=useSpaces();
 const type=(f?.type??(col.type==='name'||col.type==='duration'||col.type==='dates'?'text':col.type)) as CardFieldType,now=type==='choice'||type==='rating'||type==='aspiration',save=async(fn:(x:CardData)=>CardData)=>{if(await changeCard(row.id,fn))onClose();};
 const done=()=>void save(x=>col.type==='dates'?withDates(x,a,a&&b&&b<a?a:b):withCell(x,col,v.trim(),f?.ref));
 return <Sheet popover visible title={`${col.label} · ${cardName(d)}`} onClose={onClose} onDone={now?undefined:done} doneDisabled={busy}>
  {col.type==='dates'?<View style={{gap:10}}><DateField label={fieldFor(d,'date')?.label??'Start'} optional value={a||undefined} onChange={x=>setA(x??'')}/><DateField label={fieldFor(d,'end')?.label??'End'} optional value={b||undefined} onChange={x=>setB(x??'')}/></View>
   :col.type==='name'?<TextInput autoFocus accessibilityLabel={col.label} value={v} maxLength={BLOCK_LIMITS.title} onChangeText={setV} onSubmitEditing={done} returnKeyType="done" style={fieldInput(c)}/>
   :<FieldControl autoFocus f={{type,value:v,options:f?.options??col.options,colors:f?.colors,ref:f?.ref}} label={`${col.label} for ${cardName(d)}`} onChange={(x,ref)=>{setV(x);if(now)void save(z=>withCell(z,col,x,ref));}}/>}
 </Sheet>;
}

/* ── Small cards ── one row each, so a whole wish can be read; two across once there's room (an odd last one takes the whole row). */
function Tiles({rows,numbered,noun,onOpen}:{rows:ListBlock[];numbered:boolean;noun:string;onOpen:(r:ListBlock)=>void}){
 const {theme}=useTheme(),c=theme.c,[width,setWidth]=useState(0),cols=width>=620?2:1,pairs:ListBlock[][]=[];for(let i=0;i<rows.length;i+=cols)pairs.push(rows.slice(i,i+cols));
 return <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{gap:8}}>{pairs.map((p,k)=><View key={p[0].id} style={{flexDirection:'row',gap:8}}>{p.map((r,j)=>{const d=r.data as CardData,n=k*cols+j+1,blank=isBlank(d),tone=d.look?.border??d.look?.bg,ink=spacePaint(theme,'primary',tone),line=d.fields.find(f=>f.value.trim());
  return <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${numbered?`${cap(noun)} ${n}: `:''}${d.title||(blank?'not written yet':'untitled')}. Open`} onPress={()=>{tap();onOpen(r);}} style={({pressed})=>({flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:12,minHeight:60,paddingVertical:10,paddingHorizontal:12,borderRadius:16,borderWidth:1,borderColor:pressed?c.selectedBorder:mixColor(ink[0],.42,c.border),overflow:'hidden'})}>
   <LinearGradient colors={[mixColor(ink[0],.2,c.surfaceControl),mixColor(ink[0],.05,c.surfaceControl)]} start={{x:0,y:0}} end={{x:1,y:1}} style={{position:'absolute',top:0,right:0,bottom:0,left:0}}/>
   {numbered?<LinearGradient colors={ink} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center'}}><Text style={{fontFamily:fonts.editorialSemibold,fontSize:16,lineHeight:20,color:'#fff',textShadowColor:'rgba(0,0,0,.42)',textShadowRadius:3,textShadowOffset:{width:0,height:1}}}>{n}</Text></LinearGradient>:null}
   <View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={4} style={{fontFamily:blank?fonts.editorialItalic:fonts.editorialSemibold,fontSize:16,lineHeight:20.8,color:blank?c.cardMuted:c.cardInk}}>{d.title||(blank?`Write ${noun}${numbered?` ${n}`:''}`:`${cap(noun)}${numbered?` ${n}`:''}`)}</Text>{line?<Text numberOfLines={3} style={{fontFamily:fonts.ui,fontSize:13.5,lineHeight:18.9,color:c.cardMuted}}>{line.type==='date'?dayLabel(line.value):line.value}</Text>:null}</View>
  </Pressable>;})}</View>)}</View>;
}

/* ── One row, in full ── */
/** Master-detail: everything about the chosen row, under the table. */
function RowDetails({row,noun,accent,onEdit}:{row:ListBlock;noun:string;accent:string;onEdit:()=>void}){
 const {theme:{c}}=useTheme(),d=row.data as CardData,missing=[...d.fields.filter(f=>!f.value.trim()&&!(f.label==='Duration'&&durationIsWorkedOut(d))).map(f=>f.label),...(d.parts??[]).filter(partEmpty).map(p=>p.title||'')].filter(Boolean);
 return <View accessibilityLabel={`Details for ${cardName(d)}`} style={{gap:10,padding:12,borderRadius:16,borderWidth:1,borderTopWidth:3,borderColor:c.border,borderTopColor:accent,backgroundColor:mixColor(accent,.06,c.surfaceControl)}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{fontFamily:fonts.uiExtraBold,fontSize:10.9,letterSpacing:1.2,textTransform:'uppercase',color:c.cardMuted}}>{cap(noun)}</Text><MuseButton height={36} label={`Edit ${noun}`} onPress={onEdit}/></View>
  <SpaceInformation bare data={{...d,display:undefined}} accent={accent} onEdit={onEdit} menu={<></>} onParts={fn=>void changeCard(row.id,x=>({...x,parts:fn(x.parts??[])}))}/>
  {missing.length?<View accessibilityLabel="Add to it" style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{missing.map(m=><Pressable key={m} accessibilityRole="button" accessibilityLabel={`Add ${m}`} onPress={onEdit} hitSlop={4} style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:34,paddingHorizontal:12,borderRadius:999,borderWidth:1,borderStyle:'dashed',borderColor:c.border}}><Icon name="plus" size={11} color={c.cardMuted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.5,color:c.cardMuted}}>{m}</Text></Pressable>)}</View>:null}
 </View>;
}
/** A row on its own: read first, then a plain form. Fields, photo and look open in the full card builder. */
function RowModal({row,n,noun,write,accent,onBuild,onClose}:{row:ListBlock;n?:number;noun:string;write:boolean;accent:string;onBuild:()=>void;onClose:()=>void}){
 const {theme:{c}}=useTheme(),{busy,error}=useSpaces(),d=row.data as CardData,[draft,setDraft]=useState<CardData|null>(write?d:null),kicker=`${cap(noun)}${n?` ${n}`:''}`,x=draft??d,tone=x.look?.border??x.look?.bg;
 const save=async(then:()=>void)=>{const next=draft;if(!next||await changeCard(row.id,cur=>({...cur,title:next.title.trim(),fields:next.fields,parts:next.parts,look:next.look})))then();};
 if(!draft)return <Sheet visible title={d.title||kicker} onClose={onClose}><View style={{gap:14}}>{isBlank({...d,title:''})?<Text style={{fontFamily:fonts.ui,fontSize:14,color:c.muted}}>Nothing more written yet.</Text>:<SpaceInformation bare data={{...d,title:'',icon:'none',head:undefined,display:undefined,template:{id:'',name:kicker}}} accent={tone?spacePaintOf(tone,accent):accent} onEdit={()=>setDraft(d)} menu={<></>} onParts={fn=>void changeCard(row.id,z=>({...z,parts:fn(z.parts??[])}))}/>}<MuseButton label="Edit" onPress={()=>setDraft(d)}/></View></Sheet>;
 return <Sheet visible title={kicker} size={x.parts?.length?'tall':undefined} onClose={onClose} onDone={()=>void save(onClose)} doneLabel="Done" doneDisabled={busy}><View style={{gap:12}}>
  <View style={{gap:5}}><FieldLabel>{noun==='row'?'Title':`Your ${noun}`}</FieldLabel><TextInput accessibilityLabel={noun==='row'?'Title':`Your ${noun}`} placeholder={kicker} placeholderTextColor={c.muted} autoFocus={!d.title} value={x.title} maxLength={BLOCK_LIMITS.title} onChangeText={title=>setDraft({...x,title})} style={fieldInput(c)}/></View>
  {x.fields.map(f=><View key={f.id} style={{gap:5}}><FieldLabel>{f.label}</FieldLabel><FieldControl f={f} label={f.label} onChange={(value,ref)=>setDraft(cur=>({...cur!,fields:cur!.fields.map(y=>{if(y.id!==f.id)return y;const {ref:_r,...rest}=y;void _r;return {...rest,value,...(ref?{ref}:{})};})}))}/></View>)}
  {x.parts?.length?<CardPartsEditor parts={x.parts} accent={accent} onChange={fn=>setDraft(cur=>({...cur!,parts:fn(cur!.parts??[])}))}/>:null}
  <PaintPicker label="Colour" value={tone??{kind:'solid',color:'primary'}} onChange={p=>setDraft({...x,look:{...x.look,border:p,iconBg:p,placement:x.look?.placement??'left'}})}/>{tone?<MuseButton height={36} label="Use the theme colour" onPress={()=>setDraft({...x,look:undefined})} style={{alignSelf:'flex-start'}}/>:null}
  {error?<Text variant="meta" tone="urgency">{error}</Text>:null}
  <MuseButton label="Photo, fields and look…" disabled={busy} onPress={()=>void save(onBuild)}/>
 </View></Sheet>;
}
const spacePaintOf=(p:NonNullable<NonNullable<CardData['look']>['border']>,fallback:string)=>p.kind==='solid'?(p.color.startsWith('#')?p.color:fallback):p.gradient.colors[0];

/* ── Entry form above the rows ── */
function EntryForm({w,rows,cols,noun,onSave}:{w:WidgetData;rows:ListBlock[];cols:Column[];noun:string;onSave:(c:CardData)=>void}){
 const {theme:{c}}=useTheme(),[d,setD]=useState<CardData>(()=>newRow(rows,w)),ready=!!d.title.trim()||d.fields.some(f=>f.value.trim());
 return <View style={{gap:10,padding:12,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl}}>{cols.map(col=>{const f=fieldNamed(d,col.key);return <View key={col.key} style={{gap:5}}><FieldLabel>{col.label}</FieldLabel>
  {col.type==='name'?<TextInput accessibilityLabel={col.label} value={d.title} maxLength={BLOCK_LIMITS.title} onChangeText={title=>setD({...d,title})} style={fieldInput(c)}/>
   :col.type==='dates'?<View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><DateField label="Start" optional value={fieldFor(d,'date')?.value||undefined} onChange={v=>setD(withDates(d,v??'',fieldFor(d,'end')?.value??''))}/></View><View style={{flex:1}}><DateField label="End" optional value={fieldFor(d,'end')?.value||undefined} onChange={v=>setD(withDates(d,fieldFor(d,'date')?.value??'',v??''))}/></View></View>
   :<FieldControl f={{type:col.type==='duration'?'text':col.type,value:f?.value??'',options:f?.options??col.options,ref:f?.ref}} label={col.label} onChange={(v,ref)=>setD(x=>withCell(x,col,v,ref))}/>}</View>;})}
  <MuseButton primary label={`Save ${noun==='row'?'entry':noun}`} disabled={!ready} onPress={()=>onSave(d)}/></View>;
}

/* ── Settings ── */
const addable:{id:CardFieldType;label:string}[]=[{id:'text',label:'Text'},{id:'longtext',label:'Long text'},{id:'date',label:'Date'},{id:'choice',label:'Status'},{id:'money',label:'Amount'},{id:'number',label:'Number'},{id:'url',label:'Link'},{id:'checkbox',label:'Checkbox'},{id:'rating',label:'Rating'},{id:'aspiration',label:'Life Atlas link'}];
function Line({label,value,placeholder,max=40,onSave}:{label:string;value:string;placeholder?:string;max?:number;onSave:(v:string)=>void}){const {theme:{c}}=useTheme(),[t,setT]=useState(value);return <View style={{flex:1,gap:4}}><FieldLabel>{label}</FieldLabel><TextInput accessibilityLabel={label} value={t} maxLength={max} placeholder={placeholder} placeholderTextColor={c.muted} returnKeyType="done" onChangeText={setT} onEndEditing={()=>{if(t.trim()!==value)onSave(t.trim());}} style={fieldInput(c)}/></View>;}
export function CollectionSettings({block,onSave}:{block:ListBlock;onSave:(p:Partial<WidgetData>)=>unknown}){
 const {blocks,pages}=useSpaces(),{theme:{c}}=useTheme(),w=block.data as WidgetData,rows=rowsOf(blocks,block.listId,w.collection),all=allColumns(rows,w),on=columnsOf(rows,w).slice(1).map(x=>x.key);
 const others=collectionsIn(blocks.filter(b=>b.id!==block.id),block.listId).filter(x=>x.id!==w.collection),mine=pages.filter(p=>p.listId===block.listId&&p.id!==(block.pageId??null)),[label,setLabel]=useState(''),[type,setType]=useState<CardFieldType>('text');
 const addColumn=async()=>{const l=label.trim().slice(0,40);if(!l||all.some(x=>x.label.toLowerCase()===l.toLowerCase()))return;setLabel('');setType('text');const id=`${l.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,24)||'field'}-${crypto.randomUUID().slice(0,4)}`;
  await updateRows(block.id,x=>fieldNamed(x,l)||x.fields.length>=BLOCK_LIMITS.fields?x:{...x,fields:[...x.fields,{id,label:l,type,value:'',...(type==='choice'?{options:['To do','Done']}:{})}]});await onSave({fields:[...on,l].slice(0,8)});};
 const toggle=(name:string,state:boolean,set:(v:boolean)=>void)=><Pressable accessibilityRole="switch" accessibilityState={{checked:state}} onPress={()=>{tap();set(!state);}} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44}}><Text style={{fontFamily:fonts.uiMedium,fontSize:14.4,color:c.text}}>{name}</Text><Text style={{fontFamily:fonts.uiBold,fontSize:13,color:state?c.link:c.muted}}>{state?'On':'Off'}</Text></Pressable>;
 return <View style={{gap:12}}>
  <Line label="Title" value={w.title??''} placeholder="Collection" max={120} onSave={v=>void onSave({title:v||undefined})}/>
  <View style={{gap:4}}><FieldLabel>Shows as</FieldLabel><MuseSegmented label="Shows as" value={w.view??'table'} options={collectionViews.map(v=>({id:v.id,label:v.label}))} onChange={v=>void onSave({view:v==='table'?undefined:v})}/></View>
  {others.length?<View style={{gap:4}}><FieldLabel>Rows</FieldLabel><ChoiceMenu variant="tool" label="Rows" value="" options={[{id:'',label:rows.length?`Its own (${rows.length})`:'Its own'},...others.map(o=>({id:o.id,label:`Same rows as “${o.title}”`}))]} onSelect={v=>{const o=others.find(x=>x.id===v);if(o){const d=o.widget.data as WidgetData;void onSave({collection:o.id,row:d.row,noun:d.noun,nameLabel:d.nameLabel,title:w.title||d.title});}}}/>{rows.length?<Text style={{fontFamily:fonts.ui,fontSize:12,color:c.muted}}>Switching leaves these rows on the page as cards.</Text>:null}</View>:null}
  <View style={{flexDirection:'row',gap:8}}><Line label="One row is a…" value={w.noun??''} placeholder="row" max={30} onSave={v=>void onSave({noun:v.toLowerCase()||undefined})}/><Line label="First column" value={w.nameLabel??''} placeholder="Name" onSave={v=>void onSave({nameLabel:v||undefined})}/></View>
  <View style={{gap:6}}><FieldLabel>Columns</FieldLabel><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{all.map(x=>{const has=on.includes(x.key);return <MuseButton key={x.key} height={36} label={x.label} selected={has} onPress={()=>void onSave({fields:has?on.filter(k=>k!==x.key):[...on,x.key].slice(0,8)})}/>;})}</View></View>
  <View style={{flexDirection:'row',gap:8,alignItems:'center'}}><TextInput accessibilityLabel="New column name" value={label} maxLength={40} placeholder="Add a column" placeholderTextColor={c.muted} onChangeText={setLabel} style={[fieldInput(c),{flex:1,minWidth:0}]}/><ChoiceMenu variant="tool" label="New column type" value={type} options={addable} onSelect={setType} style={{width:104}}/><MuseButton height={42} label="Add" disabled={!label.trim()} onPress={()=>void addColumn()}/></View>
  {all.filter(x=>x.type==='choice').map(x=><Choices key={x.key} col={x} widgetId={block.id}/>)}
  {toggle('An entry form above the rows',!!w.form,v=>void onSave({form:v||undefined}))}{w.view==='tiles'?toggle('Number them',!!w.numbered,v=>void onSave({numbered:v||undefined})):null}
  {mine.length?<View style={{gap:4}}><FieldLabel>Link to a page</FieldLabel><ChoiceMenu variant="tool" label="Link to a page" value={w.page??''} options={[{id:'',label:'No link'},...mine.map(p=>({id:p.id,label:p.title}))]} onSelect={v=>void onSave({page:v||undefined})}/></View>:null}
  {w.page?<Line label="The link says" value={w.pageLabel??''} placeholder="See everything" max={60} onSave={v=>void onSave({pageLabel:v||undefined})}/>:null}
 </View>;
}
/** A column's choices: rename (its rows follow), add, remove. */
function Choices({col,widgetId}:{col:Column;widgetId:string}){
 const {theme:{c}}=useTheme(),options=col.options??[],[text,setText]=useState(''),set=(next:string[],renamed?:{from:string;to:string})=>void updateRows(widgetId,x=>withOptions(x,col.key,next,renamed)),add=()=>{const t=text.trim().slice(0,40);setText('');if(t&&!options.includes(t))set([...options,t].slice(0,24));};
 return <View style={{gap:6}}><FieldLabel>{col.label} choices</FieldLabel>{options.map(o=><Choice key={o} o={o} onRename={to=>{if(to&&!options.includes(to))set(options.map(x=>x===o?to:x),{from:o,to});}} onRemove={()=>set(options.filter(x=>x!==o))}/>)}
  <TextInput accessibilityLabel={`Add a choice to ${col.label}`} value={text} maxLength={40} placeholder="Add a choice" placeholderTextColor={c.muted} returnKeyType="done" onChangeText={setText} onSubmitEditing={add} onBlur={add} style={fieldInput(c)}/></View>;
}
function Choice({o,onRename,onRemove}:{o:string;onRename:(to:string)=>void;onRemove:()=>void}){const {theme:{c}}=useTheme(),[t,setT]=useState(o);
 return <View style={{flexDirection:'row',alignItems:'center',gap:4}}><TextInput accessibilityLabel={`Rename ${o}`} value={t} maxLength={40} returnKeyType="done" onChangeText={setT} onEndEditing={()=>{const v=t.trim();if(!v)setT(o);else if(v!==o)onRename(v);}} style={[fieldInput(c),{flex:1,minHeight:38}]}/><Pressable accessibilityRole="button" accessibilityLabel={`Remove ${o}`} accessibilityHint="Rows keep it until you change them" onPress={onRemove} style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}><Icon name="close" size={12} color={c.muted}/></Pressable></View>;}
