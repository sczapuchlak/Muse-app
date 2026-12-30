import React,{useEffect,useRef,useState} from 'react';
import {Linking,Platform,Pressable,ScrollView,TextInput,View} from 'react-native';
import type {NoteDocument as Doc} from '@/lib/notes';
import {BLOCK_LIMITS,docText,safeHref} from '@/lib/lists/blocks';
import {blockTypes,changeNode,indentItem,inlineText,isWriting,markRange,newTable,nodeAt,rangeHas,removeEmpty,setBlock,splitBlock,textChange,typeInto,writingPaths} from './document';
import {NoteWords} from './SpaceProse';
import {NoteTableEditor,NoteTableView} from './NoteTableEditor';
import {Text} from '@native/components/Text';
import {Icon,type IconName} from '@native/components/Icon';
import {Check} from '@native/components/Controls';
import {Sheet} from '@native/components/Screen';
import {Field} from '@native/components/Controls';
import {mixColor,MuseButton} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';

type Path=number[];type Spot={path:Path;start:number;end:number};
const same=(a:Path,b:Path)=>a.join('.')===b.join('.');

/**
 * Writing in a note (components/notes/NoteToolbar.tsx + components/lists/SpaceNote.tsx): the web's toolbar in one
 * scrolling row, then the document as you'll read it. Each paragraph is its own field with its real formatting; Return
 * starts the next line or list item. `rich` (Spaces) adds H1–H3, theme colours, highlights and tables, as on the web.
 */
export function NoteDocument({document,onChange,editable=true,rich}:{document:Doc;onChange:(doc:Doc,text:string)=>void;editable?:boolean;rich?:boolean}){
 const ink=useInk(),{theme:{c}}=useTheme(),chart=[c.chart1,c.chart2,c.chart3,c.chart4,c.chart5,c.chart6];
 const [spot,setSpot]=useState<Spot|null>(null),[panel,setPanel]=useState<null|'tone'|'glow'|'link'>(null),[url,setUrl]=useState(''),[urlError,setUrlError]=useState(''),[table,setTable]=useState<Path|null>(null),[full,setFull]=useState(false),[,redraw]=useState(0);
 const inputs=useRef(new Map<string,React.ComponentRef<typeof TextInput>>()),want=useRef<{path:Path;at?:number}|null>(null),past=useRef<Doc[]>([]),future=useRef<Doc[]>([]),lastEdit=useRef(0);
 useEffect(()=>{const w=want.current;if(!w)return;want.current=null;const field=inputs.current.get(w.path.join('.'));field?.focus();if(w.at===undefined||!field)return;const f=field as unknown as {setSelection?:(a:number,b:number)=>void;setSelectionRange?:(a:number,b:number)=>void};(f.setSelection??f.setSelectionRange)?.call(f,w.at,w.at);});
 const write=(doc:Doc,typing=false)=>{
  if(rich&&JSON.stringify(doc).length>BLOCK_LIMITS.noteJson){setFull(true);return;}setFull(false);
  const now=Date.now();if(!typing||now-lastEdit.current>900){past.current=[...past.current.slice(-49),document];}lastEdit.current=typing?now:0;future.current=[];onChange(doc,docText(doc));};
 const moved=(next:{doc:Doc;path:Path}|null,at?:number)=>{if(!next)return;want.current={path:next.path,...(at!==undefined?{at}:{})};setSpot({path:next.path,start:at??0,end:at??0});write(next.doc);};
 const step=(from:React.MutableRefObject<Doc[]>,to:React.MutableRefObject<Doc[]>)=>{const doc=from.current.at(-1);if(!doc)return;from.current=from.current.slice(0,-1);to.current=[...to.current,document];lastEdit.current=0;redraw(n=>n+1);onChange(doc,docText(doc));};
 // The last place written in; a tap on the toolbar before any writing works on the first line.
 const here=():Spot|null=>{if(spot&&isWriting(nodeAt(document,spot.path)))return spot;const path=writingPaths(document).find(p=>nodeAt(document,p.slice(0,1))?.type!=='table');return path?{path,start:0,end:0}:null;};
 const at=here(),node=at?nodeAt(document,at.path):undefined,size=inlineText(node?.content).length;
 // With nothing selected a style applies to the whole paragraph.
 const from=at&&at.end>at.start?Math.min(at.start,size):0,to=at&&at.end>at.start?Math.min(at.end,size):size;
 const mark=(type:string,attrs?:Record<string,unknown>|null)=>{if(!at||!node)return;write(changeNode(document,at.path,n=>markRange(n,from,to,type,attrs)));};
 const has=(type:string)=>!!spot&&rangeHas(node,from,to,type),blocks=spot&&at?blockTypes(document,at.path):[];
 const type=(path:Path,text:string)=>{
  const n=nodeAt(document,path)!,before=inlineText(n.content),diff=textChange(before,text);
  if(diff.insert==='\n'&&n.type!=='codeBlock'){const trimmed=typeInto(n,before.slice(0,diff.start)+before.slice(diff.end));return moved(splitBlock(changeNode(document,path,()=>trimmed),path,diff.start),0);}
  write(changeNode(document,path,x=>typeInto(x,text)),true);};
 const writing=(n:Doc,path:Path)=>{const key=path.join('.'),level=n.attrs?.level??2,heading=n.type==='heading',big=level===1?26.4:level===2?20.8:17,value=inlineText(n.content);
  const base=heading?{fontFamily:level===1?fonts.editorialItalic:fonts.editorialSemibold??fonts.editorial,fontSize:big,lineHeight:big*1.2,color:ink.text}:n.type==='codeBlock'?{fontFamily:'Menlo',fontSize:13,lineHeight:19,color:ink.text}:{fontFamily:fonts.ui,fontSize:16,lineHeight:25,color:ink.text};
  // iPhone draws the real formatting inside the field; the browser preview's field can only hold plain words.
  const words=Platform.OS==='web'?{value,rows:value.split('\n').length}:value?{children:<NoteWords nodes={n.content} base={base}/>}:{value:''};
  return <TextInput key={key} ref={f=>{if(f)inputs.current.set(key,f);else inputs.current.delete(key);}} accessibilityLabel={heading?`Heading ${level}`:'Note text'} editable={editable} multiline scrollEnabled={false} placeholder={heading?'Heading':path.length===1&&(document.content?.length??0)===1?'Write anything…':undefined} placeholderTextColor={ink.muted}
   onFocus={()=>setSpot(s=>s&&same(s.path,path)?s:{path,start:0,end:0})} onSelectionChange={e=>{const {start,end}=e.nativeEvent.selection;setSpot(s=>s&&same(s.path,path)&&s.start===start&&s.end===end?s:{path,start,end});}}
   onKeyPress={e=>{if(e.nativeEvent.key==='Backspace'&&!value){const up=removeEmpty(document,path);if(up)moved(up,inlineText(nodeAt(up.doc,up.path)?.content).length);}}} onChangeText={text=>type(path,text)} style={[base,{padding:0,paddingVertical:heading?3:2,minHeight:28,...(Platform.OS==='web'?{outlineStyle:'none'} as object:null)}]} {...words}/>;};
 const render=(n:Doc,path:Path,parent?:Doc):React.ReactNode=>{
  const key=path.join('.');
  if(isWriting(n))return n.type==='codeBlock'?<View key={key} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl}}>{writing(n,path)}</View>:writing(n,path);
  if(n.type==='horizontalRule')return <View key={key} style={{height:1,backgroundColor:ink.line,marginVertical:10}}/>;
  if(n.type==='table')return <NoteTableView key={key} table={n} onEdit={editable&&rich?()=>setTable(path):undefined}/>;
  if(n.type==='text')return <Text key={key} style={{fontFamily:fonts.ui,fontSize:16,lineHeight:25,color:ink.text}}><NoteWords nodes={[n]} base={{}}/></Text>;
  if(n.type==='image')return typeof n.attrs?.src==='string'?<MuseButton key={key} label={String(n.attrs?.alt||'Open image')} onPress={()=>{const link=safeHref(n.attrs!.src);if(link)void Linking.openURL(link);}}/>:null;
  const kids=(n.content??[]).map((x,i)=>render(x,[...path,i],n));
  if(n.type==='taskItem')return <View key={key} style={{flexDirection:'row',gap:9,alignItems:'flex-start'}}><Check checked={n.attrs?.checked===true} label={inlineText(n.content?.[0]?.content)||'Checklist item'} onPress={()=>editable&&write(changeNode(document,path,x=>({...x,attrs:{...x.attrs,checked:!x.attrs?.checked}})))}/><View style={{flex:1,minWidth:0}}>{kids}</View></View>;
  if(n.type==='listItem')return <View key={key} style={{flexDirection:'row',gap:8,alignItems:'flex-start'}}><Text style={{minWidth:14,paddingTop:2,fontFamily:fonts.ui,fontSize:16,lineHeight:25,color:parent?.type==='orderedList'?ink.text:ink.accent}}>{parent?.type==='orderedList'?`${Number(parent.attrs?.start??1)+path.at(-1)!}.`:'•'}</Text><View style={{flex:1,minWidth:0}}>{kids}</View></View>;
  return <View key={key} style={n.type==='blockquote'?{borderLeftWidth:2,borderColor:ink.accent,paddingLeft:12,marginVertical:4}:{marginVertical:path.length===1?3:0}}>{kids}</View>;
 };
 const tool=(label:string,face:string|IconName|React.ReactNode,run:()=>void,o:{on?:boolean;off?:boolean;icon?:boolean;look?:object}={})=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:!!o.on,disabled:!!o.off}} disabled={o.off} hitSlop={{top:5,bottom:5}} onPress={run}
  style={({pressed})=>({minWidth:34,height:34,paddingHorizontal:6,alignItems:'center',justifyContent:'center',borderRadius:9,borderWidth:1,borderColor:o.on?c.selectedBorder:'transparent',backgroundColor:o.on||pressed?c.washSecondary:'transparent',opacity:o.off?.35:1})}>{o.icon?<Icon name={face as IconName} size={16} color={ink.text}/>:typeof face==='string'?<Text style={[{fontFamily:fonts.uiBold,fontSize:14.5,color:ink.text},o.look]}>{face}</Text>:face}</Pressable>;
 const block=(t:Parameters<typeof setBlock>[2],level?:number)=>()=>{if(at)moved(setBlock(document,at.path,t,level),spot?at.end:size);};
 const swatches=(glow:boolean)=><View accessibilityRole="radiogroup" accessibilityLabel={glow?'Highlight':'Text colour'} style={{flexDirection:'row',flexWrap:'wrap',gap:6,padding:4}}>{[0,1,2,3,4,5,6].map(t=><Pressable key={t} accessibilityRole="radio" accessibilityLabel={t?`${glow?'Highlight':'Colour'} ${t}`:glow?'No highlight':'Default colour'} accessibilityState={{selected:false}} hitSlop={4} onPress={()=>{mark(glow?'museGlow':'museTone',t?{tone:String(t)}:null);setPanel(null);}}
  style={{width:36,height:36,alignItems:'center',justifyContent:'center',borderRadius:9,borderWidth:1,borderColor:c.border,backgroundColor:glow&&t?mixColor(chart[t-1],.3,c.surfaceControl):c.surfaceControl}}>{glow&&!t?<Icon name="close" size={13} color={ink.text}/>:<Text style={{fontFamily:fonts.uiBold,fontSize:glow?12:14,color:!glow&&t?mixColor(chart[t-1],.78,ink.text):ink.text}}>{glow?'ab':'A'}</Text>}</Pressable>)}</View>;
 const linkAt=()=>{const part=(node?.content??[]).flatMap(n=>n.marks??[]).find(m=>m.type==='link');setUrl(has('link')?String(part?.attrs?.href??''):'');setUrlError('');setPanel('link');};
 const applyLink=()=>{const raw=url.trim(),link=safeHref(/^[a-z][a-z0-9+.-]*:/i.test(raw)?raw:`https://${raw}`);if(!raw||!link)return setUrlError('Use a full https://, http:// or mailto: link.');mark('link',{href:link});setPanel(null);};
 const insertTable=()=>{const top=at?at.path[0]:(document.content?.length??1)-1,content=document.content??[],next=[...content.slice(0,top+1),newTable(),...(top===content.length-1?[{type:'paragraph'} as Doc]:[]),...content.slice(top+1)];write({...document,content:next});setTable([top+1]);};
 const inList=blocks.includes('listItem')||blocks.includes('taskItem');
 return <View style={{gap:8}}>
  {editable?<View style={{borderWidth:1,borderColor:c.border,borderRadius:12,backgroundColor:c.surfaceControl,overflow:'hidden'}}><ScrollView horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:2,padding:3}}>
   {tool('Bold','B',()=>mark('bold',has('bold')?null:undefined),{on:has('bold')})}{tool('Italic','I',()=>mark('italic',has('italic')?null:undefined),{on:has('italic'),look:{fontStyle:'italic'}})}{tool('Underline','U',()=>mark('underline',has('underline')?null:undefined),{on:has('underline'),look:{textDecorationLine:'underline'}})}{tool('Strikethrough','S',()=>mark('strike',has('strike')?null:undefined),{on:has('strike'),look:{textDecorationLine:'line-through'}})}
   {rich?[1,2,3].map(l=>tool(`Heading ${l}`,`H${l}`,block('heading',l),{on:blocks.includes(`h${l}`)})):tool('Heading','H',block('heading',2),{on:blocks.some(b=>/^h\d$/.test(b))})}
   {tool('Bulleted list','•',block('bulletList'),{on:blocks.includes('bulletList'),look:{fontSize:20,lineHeight:22}})}{tool('Numbered list','1.',block('orderedList'),{on:blocks.includes('orderedList')})}{tool('Checklist','check',block('taskList'),{on:blocks.includes('taskList'),icon:true})}
   {inList?tool('Move item in','→',()=>{if(at)moved(indentItem(document,at.path),at.end);},{off:!at||!indentItem(document,at.path)}):null}
   {tool('Quote','“',block('blockquote'),{on:blocks.includes('blockquote'),look:{fontFamily:fonts.editorial,fontSize:22,lineHeight:26,paddingTop:9}})}{tool('Insert or edit link','link',linkAt,{on:has('link'),off:!size,icon:true})}
   {rich?<>{tool('Text colour','A',()=>setPanel('tone'),{on:has('museTone'),off:!size,look:{textDecorationLine:'underline',textDecorationColor:c.chart1}})}{tool('Highlight',<Text style={{paddingHorizontal:3,fontFamily:fonts.uiBold,fontSize:12.8,color:ink.text,backgroundColor:mixColor(c.chart3,.4)}}>ab</Text>,()=>setPanel('glow'),{on:has('museGlow'),off:!size})}{tool('Insert a table','columns',insertTable,{icon:true})}</>:null}
   {tool('Undo edit','undo',()=>step(past,future),{off:!past.current.length,icon:true})}{tool('Redo edit',<View style={{transform:[{scaleX:-1}]}}><Icon name="undo" size={16} color={ink.text}/></View>,()=>step(future,past),{off:!future.current.length})}
  </ScrollView></View>:null}
  <View style={{minHeight:150}}>{(document.content??[]).map((n,i)=>render(n,[i]))}
   {editable?<Pressable accessibilityRole="button" accessibilityLabel="Write at the end" onPress={()=>{const content=document.content??[],last=content.at(-1);if(last&&isWriting(last)&&!inlineText(last.content))inputs.current.get(String(content.length-1))?.focus();else moved({doc:{...document,content:[...content,{type:'paragraph'}]},path:[content.length]},0);}} style={{minHeight:44,flexGrow:1}}/>:null}</View>
  {full?<Text accessibilityRole="alert" tone="urgency" style={{fontSize:13}}>That’s more than one note can hold, so the last change wasn’t kept. Start another note for the rest.</Text>:null}
  <Sheet popover visible={panel==='tone'} title="Text colour" onClose={()=>setPanel(null)}>{swatches(false)}</Sheet>
  <Sheet popover visible={panel==='glow'} title="Highlight" onClose={()=>setPanel(null)}>{swatches(true)}</Sheet>
  <Sheet popover visible={panel==='link'} title="Note link" onClose={()=>setPanel(null)} onDone={applyLink} doneLabel="Apply"><Field label="Link address" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" placeholder="https://…"/>{urlError?<Text tone="urgency" style={{fontSize:13}}>{urlError}</Text>:null}{has('link')?<MuseButton label="Remove link" onPress={()=>{mark('link',null);setPanel(null);}}/>:null}</Sheet>
  {table&&nodeAt(document,table)?.type==='table'?<NoteTableEditor table={nodeAt(document,table)!} onClose={()=>setTable(null)} onChange={(next,typing)=>{if(next)return write(changeNode(document,table,()=>next),typing);setTable(null);const content=(document.content??[]).filter((_,i)=>i!==table[0]);write(table.length===1?{...document,content:content.length?content:[{type:'paragraph'}]}:changeNode(document,table,()=>({type:'paragraph'})));}}/>:null}
 </View>;
}
