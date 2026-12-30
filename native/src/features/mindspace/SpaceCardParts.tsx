import React,{useState} from 'react';
import {Modal,Pressable,ScrollView,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {BLOCK_LIMITS,PART_LIMITS,docText,type CardPart} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {Icon,type IconName} from '@native/components/Icon';
import {tap} from '@native/components/Controls';
import {mixColor} from '@native/components/MusePrimitives';
import {useProfile} from '@native/data/session';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {NoteDocument} from './NoteDocument';
import {SpaceProse} from './SpaceProse';
import {pickPrivatePhoto,PrivatePhoto} from './media';

type Kind=CardPart['kind'];
const kinds:{id:Kind;label:string;icon:IconName}[]=[{id:'text',label:'Writing',icon:'notes'},{id:'table',label:'Table',icon:'columns'},{id:'checklist',label:'Checklist',icon:'check'},{id:'gallery',label:'Photos',icon:'photo'}];
const uid=()=>crypto.randomUUID().replace(/-/g,'').slice(0,12);
const known=(p:CardPart)=>kinds.some(k=>k.id===p.kind);
function blankPart(kind:Kind):CardPart{const id=uid();
 if(kind==='table')return {id,kind,columns:[{id:uid(),label:'Item'},{id:uid(),label:'Details'}],rows:[{id:uid(),cells:{}},{id:uid(),cells:{}}]};
 if(kind==='checklist')return {id,kind,items:[]};if(kind==='gallery')return {id,kind,images:[]};return {id,kind:'text'};}
const partEmpty=(p:CardPart)=>p.kind==='table'?!p.rows.some(r=>Object.values(r.cells).some(v=>v.trim())):p.kind==='checklist'?!p.items.length:p.kind==='gallery'?!p.images.length:p.kind==='text'?!docText(p.doc??{type:'doc'}).trim()&&!JSON.stringify(p.doc??{}).includes('"table"'):false;
const colWidth=(n:number)=>n<=2?undefined:112;

/** Read mode (CardPartsView): parts in order. Empty parts don't show. */
export function CardPartsView({parts,accent}:{parts:CardPart[];accent:string}){
 const {theme:{c}}=useTheme(),insets=useSafeAreaInsets(),[photo,setPhoto]=useState<{path:string;caption?:string}|null>(null),shown=parts.filter(p=>known(p)&&!partEmpty(p));if(!shown.length)return null;
 return <View style={{gap:10}}>
  {shown.map(p=><View key={p.id} style={{gap:7,paddingVertical:10,paddingHorizontal:12,borderRadius:14,backgroundColor:mixColor(accent,.07,c.surfaceControl)}}>
   {p.title?<Text accessibilityRole="header" style={{fontFamily:fonts.uiSemibold,fontSize:11,letterSpacing:.77,textTransform:'uppercase',color:c.cardMuted}}>{p.title}</Text>:null}
   {p.kind==='text'?<SpaceProse doc={p.doc} accent={accent}/>:null}
   {p.kind==='table'?<TableRead columns={p.columns} rows={p.rows.filter(r=>Object.values(r.cells).some(v=>v.trim()))}/>:null}
   {p.kind==='checklist'?<View style={{gap:2}}>{p.items.map(it=><View key={it.id} accessibilityLabel={`${it.text}${it.done?', done':''}`} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:28}}><Tick on={it.done} accent={accent}/><Text style={{flex:1,fontFamily:fonts.ui,fontSize:14.08,lineHeight:20,color:it.done?c.cardMuted:c.cardInk,textDecorationLine:it.done?'line-through':'none'}}>{it.text}</Text></View>)}</View>:null}
   {p.kind==='gallery'?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{p.images.map((img,i)=><Pressable key={img.id} accessibilityRole="imagebutton" accessibilityLabel={img.caption||`Open photo ${i+1}`} onPress={()=>setPhoto(img)} style={{width:96,flexGrow:1,maxWidth:'50%'}}><PrivatePhoto path={img.thumbnailPath||img.path} alt={img.caption??''} height={78}/></Pressable>)}</View>:null}
  </View>)}
  <Modal visible={!!photo} transparent animationType="fade" onRequestClose={()=>setPhoto(null)}><Pressable accessibilityLabel="Close photo" onPress={()=>setPhoto(null)} style={{flex:1,backgroundColor:'rgba(0,0,0,.88)',justifyContent:'center',padding:14,paddingTop:insets.top+14,gap:12}}>{photo?<><PrivatePhoto path={photo.path} alt={photo.caption??''} height={460}/>{photo.caption?<Text style={{color:'#fff',textAlign:'center',fontFamily:fonts.ui,fontSize:14}}>{photo.caption}</Text>:null}</>:null}</Pressable></Modal>
 </View>;
}
export function Tick({on,accent}:{on:boolean;accent:string}){const {theme:{c}}=useTheme();return <View style={{width:18,height:18,borderRadius:6,borderWidth:1.5,borderColor:on?'transparent':mixColor(accent,.7,c.cardMuted),backgroundColor:on?accent:'transparent',alignItems:'center',justifyContent:'center'}}>{on?<Icon name="check" size={11} color="#fff" strokeWidth={2.6}/>:null}</View>;}

/** .muse-card-table[data-read]: two columns share the width; more scroll sideways inside the card. */
export function TableRead({columns,rows,onRow,head}:{columns:{id:string;label:string}[];rows:{id:string;cells:Record<string,string>}[];onRow?:(id:string)=>void;/** Sortable headers (data table widget). */head?:(col:{id:string;label:string})=>React.ReactNode}){
 const {theme:{c}}=useTheme(),w=colWidth(columns.length),cell=w?{width:w}:{flex:1};
 const body=<View style={w?undefined:{width:'100%'}}>
  <View style={{flexDirection:'row',borderBottomWidth:1,borderColor:c.border}}>{columns.map(col=><View key={col.id} style={[cell,{paddingVertical:6,paddingHorizontal:8}]}>{head?head(col):<Text style={{fontFamily:fonts.uiSemibold,fontSize:11,letterSpacing:.55,textTransform:'uppercase',color:c.cardMuted}}>{col.label}</Text>}</View>)}</View>
  {rows.map((r,ri)=><Pressable key={r.id} disabled={!onRow} accessibilityRole={onRow?'button':undefined} onPress={()=>onRow?.(r.id)} style={({pressed})=>({flexDirection:'row',borderBottomWidth:ri===rows.length-1?0:1,borderColor:mixColor(c.border,.7),backgroundColor:pressed?c.washSecondary:'transparent'})}>{columns.map((col,ci)=><View key={col.id} style={[cell,{paddingVertical:7,paddingHorizontal:8}]}><Text style={{fontFamily:ci?fonts.ui:fonts.uiSemibold,fontSize:13.5,lineHeight:18.5,color:c.cardInk}}>{r.cells[col.id]??''}</Text></View>)}</Pressable>)}
 </View>;
 return w?<ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>{body}</ScrollView>:body;
}

/** The card builder's Content pane (CardPartsEditor): writing, tables, checklists and photos below the fields. Parts from a newer Muse are kept untouched. */
export function CardPartsEditor({parts,accent,onChange}:{parts:CardPart[];accent:string;onChange:(update:(parts:CardPart[])=>CardPart[])=>void}){
 const {theme:{c}}=useTheme(),full=parts.length>=PART_LIMITS.parts;
 const set=(id:string,fn:(p:CardPart)=>CardPart)=>onChange(ps=>ps.map(p=>p.id===id?fn(p):p));
 const move=(id:string,by:number)=>onChange(ps=>{const i=ps.findIndex(p=>p.id===id),j=i+by;if(i<0||j<0||j>=ps.length)return ps;const n=[...ps];[n[i],n[j]]=[n[j],n[i]];return n;});
 const mini=(icon:IconName,label:string,onPress:()=>void,rotate=0,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={5} onPress={()=>{tap();onPress();}} style={{width:28,height:28,alignItems:'center',justifyContent:'center',opacity:disabled?.35:1}}><View style={{transform:[{rotate:`${rotate}deg`}]}}><Icon name={icon} size={13} color={c.muted}/></View></Pressable>;
 return <View style={{gap:8}}>
  {!parts.length?<Text style={{fontFamily:fonts.ui,fontSize:12.8,color:c.muted}}>Add writing, a table, a checklist or photos under the fields.</Text>:null}
  {parts.map((p,i)=>{const k=kinds.find(x=>x.id===p.kind);return <View key={p.id} style={{gap:8,padding:10,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceSubtle}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:4}}><Icon name={k?.icon??'page'} size={14} color={c.muted}/>
    <TextInput accessibilityLabel="Part title" value={p.title??''} maxLength={80} placeholder={k?.label??'Part'} placeholderTextColor={c.muted} onChangeText={t=>set(p.id,x=>({...x,title:t||undefined}))} style={{flex:1,minHeight:32,paddingHorizontal:6,fontFamily:fonts.uiSemibold,fontSize:13.5,color:c.text}}/>
    {k?<Pressable accessibilityRole="button" accessibilityLabel={p.width==='half'?'Half width':'Full width'} onPress={()=>set(p.id,x=>({...x,width:x.width==='half'?undefined:'half'}))} style={{minWidth:40,minHeight:28,paddingHorizontal:8,borderRadius:999,borderWidth:1,borderColor:p.width==='half'?c.selectedBorder:c.border,alignItems:'center',justifyContent:'center'}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:11.5,color:p.width==='half'?c.text:c.muted}}>{p.width==='half'?'½':'Full'}</Text></Pressable>:null}
    {mini('arrow','Move up',()=>move(p.id,-1),-90,i===0)}{mini('arrow','Move down',()=>move(p.id,1),90,i===parts.length-1)}{mini('trash',`Remove ${p.title||'this part'}`,()=>onChange(ps=>ps.filter(x=>x.id!==p.id)))}
   </View>
   {p.kind==='text'?<NoteDocument rich document={p.doc??{type:'doc',content:[{type:'paragraph'}]}} onChange={doc=>set(p.id,x=>x.kind==='text'?{...x,doc}:x)}/>
    :p.kind==='table'?<TableEditor columns={p.columns} rows={p.rows} onChange={fn=>set(p.id,x=>x.kind==='table'?{...x,...fn(x)}:x)}/>
    :p.kind==='checklist'?<ChecklistEditor part={p} accent={accent} onChange={fn=>set(p.id,x=>x.kind==='checklist'?fn(x):x)}/>
    :p.kind==='gallery'?<GalleryEditor part={p} onChange={fn=>set(p.id,x=>x.kind==='gallery'?fn(x):x)}/>
    :<Text style={{fontFamily:fonts.ui,fontSize:12.8,color:c.muted}}>This part was made in a newer version of Muse. It’s kept as it is.</Text>}
  </View>;})}
  <View accessibilityLabel="Add content" style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{kinds.map(k=><Pressable key={k.id} accessibilityRole="button" accessibilityLabel={`Add ${k.label.toLowerCase()}`} disabled={full} onPress={()=>{tap();onChange(ps=>[...ps,blankPart(k.id)]);}} style={({pressed})=>({flexGrow:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:38,paddingHorizontal:10,borderRadius:12,borderWidth:1,borderStyle:'dashed',borderColor:c.border,backgroundColor:pressed?c.washSecondary:'transparent',opacity:full?.4:1})}><Icon name={k.icon} size={14} color={c.muted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.8,color:c.text}}>{k.label}</Text></Pressable>)}</View>
  {full?<Text style={{fontFamily:fonts.ui,fontSize:12,color:c.muted}}>A card holds up to {PART_LIMITS.parts} parts.</Text>:null}
 </View>;
}

type TableShape={columns:{id:string;label:string}[];rows:{id:string;cells:Record<string,string>}[]};
export function TableEditor({columns,rows,onChange}:TableShape&{onChange:(fn:(t:TableShape)=>TableShape)=>void}){
 const {theme:{c}}=useTheme(),w=Math.max(112,columns.length<=2?126:112),input={width:w,minHeight:36,paddingHorizontal:8,fontFamily:fonts.ui,fontSize:13.5,color:c.text} as const;
 const x=(label:string,onPress:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={5} onPress={onPress} style={{width:26,height:36,alignItems:'center',justifyContent:'center'}}><Icon name="close" size={10} color={c.muted}/></Pressable>;
 const addRow=()=>onChange(t=>t.rows.length>=PART_LIMITS.rows?t:{...t,rows:[...t.rows,{id:uid(),cells:{}}]});
 return <View style={{gap:6}}><ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"><View style={{borderWidth:1,borderColor:c.border,borderRadius:10,overflow:'hidden'}}>
  <View style={{flexDirection:'row',backgroundColor:c.surfaceControl,borderBottomWidth:1,borderColor:c.border}}>{columns.map((col,ci)=><View key={col.id} style={{flexDirection:'row',borderRightWidth:1,borderColor:c.border}}><TextInput accessibilityLabel={`Column ${ci+1} name`} value={col.label} maxLength={60} placeholder={`Column ${ci+1}`} placeholderTextColor={c.muted} onChangeText={label=>onChange(t=>({...t,columns:t.columns.map(y=>y.id===col.id?{...y,label}:y)}))} style={[input,{fontFamily:fonts.uiSemibold,fontSize:12.5,width:columns.length>1?w-26:w}]}/>{columns.length>1?x(`Remove column ${col.label||ci+1}`,()=>onChange(t=>({columns:t.columns.filter(y=>y.id!==col.id),rows:t.rows.map(r=>{const cells={...r.cells};delete cells[col.id];return {...r,cells};})}))):null}</View>)}
   <Pressable accessibilityRole="button" accessibilityLabel="Add a column" disabled={columns.length>=PART_LIMITS.columns} onPress={()=>onChange(t=>t.columns.length>=PART_LIMITS.columns?t:{...t,columns:[...t.columns,{id:uid(),label:''}]})} style={{width:34,alignItems:'center',justifyContent:'center',opacity:columns.length>=PART_LIMITS.columns?.35:1}}><Icon name="plus" size={13} color={c.text}/></Pressable></View>
  {rows.map((r,ri)=><View key={r.id} style={{flexDirection:'row',borderBottomWidth:ri===rows.length-1?0:1,borderColor:c.border}}>{columns.map((col,ci)=><View key={col.id} style={{borderRightWidth:1,borderColor:c.border}}><TextInput accessibilityLabel={`Row ${ri+1}, ${col.label||`column ${ci+1}`}`} value={r.cells[col.id]??''} maxLength={PART_LIMITS.cell} multiline onChangeText={v=>onChange(t=>({...t,rows:t.rows.map(y=>y.id===r.id?{...y,cells:{...y.cells,[col.id]:v}}:y)}))} style={[input,{paddingVertical:8}]}/></View>)}<View style={{width:34,alignItems:'center'}}>{x(`Remove row ${ri+1}`,()=>onChange(t=>({...t,rows:t.rows.filter(y=>y.id!==r.id)})))}</View></View>)}
 </View></ScrollView>
 <Pressable accessibilityRole="button" disabled={rows.length>=PART_LIMITS.rows} onPress={addRow} style={{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',minHeight:32,paddingHorizontal:6}}><Icon name="plus" size={13} color={c.primary}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.5,color:c.primary}}>Add a row</Text></Pressable></View>;
}
type ListPart=Extract<CardPart,{kind:'checklist'}>;
function ChecklistEditor({part,accent,onChange}:{part:ListPart;accent:string;onChange:(fn:(p:ListPart)=>ListPart)=>void}){
 const {theme:{c}}=useTheme(),[text,setText]=useState(''),field={flex:1,minHeight:34,paddingHorizontal:6,fontFamily:fonts.ui,fontSize:14,color:c.text} as const;
 const add=()=>{const v=text.trim();if(!v)return;onChange(p=>p.items.length>=PART_LIMITS.items?p:{...p,items:[...p.items,{id:uid(),text:v.slice(0,300),done:false}]});setText('');};
 return <View>{part.items.map(it=><View key={it.id} style={{flexDirection:'row',alignItems:'center',gap:6}}><Pressable accessibilityRole="checkbox" accessibilityState={{checked:it.done}} accessibilityLabel={`Done: ${it.text}`} hitSlop={8} onPress={()=>onChange(p=>({...p,items:p.items.map(x=>x.id===it.id?{...x,done:!x.done}:x)}))}><Tick on={it.done} accent={accent}/></Pressable>
  <TextInput accessibilityLabel="Item" value={it.text} maxLength={300} onChangeText={t=>onChange(p=>({...p,items:p.items.map(x=>x.id===it.id?{...x,text:t}:x)}))} style={[field,it.done?{textDecorationLine:'line-through',color:c.muted}:null]}/>
  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${it.text}`} hitSlop={8} onPress={()=>onChange(p=>({...p,items:p.items.filter(x=>x.id!==it.id)}))}><Icon name="close" size={11} color={c.muted}/></Pressable></View>)}
  <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="plus" size={15} color={accent}/><TextInput accessibilityLabel="New item" value={text} maxLength={300} placeholder="Add an item" placeholderTextColor={c.muted} returnKeyType="done" blurOnSubmit={false} onChangeText={setText} onSubmitEditing={add} onBlur={add} style={field}/></View></View>;
}
type GalleryPart=Extract<CardPart,{kind:'gallery'}>;
function GalleryEditor({part,onChange}:{part:GalleryPart;onChange:(fn:(p:GalleryPart)=>GalleryPart)=>void}){
 const {theme:{c}}=useTheme(),profile=useProfile(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const add=async()=>{setBusy(true);setError('');try{const img=await pickPrivatePhoto(profile.id,part.id.length===36?part.id:crypto.randomUUID());if(img)onChange(p=>({...p,images:[...p.images,{id:img.id,path:img.path,thumbnailPath:img.thumbnailPath,width:img.width,height:img.height,mime:img.mime}].slice(0,BLOCK_LIMITS.images)}));}catch(e){setError(e instanceof Error?e.message:'Photo could not be added.');}finally{setBusy(false);}};
 return <View style={{gap:6}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{part.images.map(img=><View key={img.id} style={{width:92}}><PrivatePhoto path={img.thumbnailPath||img.path} height={70}/><Pressable accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={6} onPress={()=>onChange(p=>({...p,images:p.images.filter(x=>x.id!==img.id)}))} style={{position:'absolute',top:4,right:4,width:24,height:24,borderRadius:12,backgroundColor:'rgba(0,0,0,.55)',alignItems:'center',justifyContent:'center'}}><Icon name="close" size={11} color="#fff"/></Pressable></View>)}
  <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void add()} style={{width:92,height:70,borderRadius:12,borderWidth:1,borderStyle:'dashed',borderColor:c.border,alignItems:'center',justifyContent:'center',gap:4}}><Icon name="photo" size={17} color={c.muted}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:11.5,color:c.muted}}>{busy?'Adding…':'Add photos'}</Text></Pressable></View>
  {error?<Text variant="meta" tone="urgency">{error}</Text>:null}</View>;
}
