import React,{useState} from 'react';
import {Linking,ScrollView,TextInput,View} from 'react-native';
import type {NoteDocument as Doc} from '@/lib/notes';
import {docText,safeHref} from '@/lib/lists/blocks';
import {changeNode,markBlock,textBlock} from './document';
import {Text} from '@native/components/Text';
import {Check} from '@native/components/Controls';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';

export function NoteDocument({document,onChange,editable=true}:{document:Doc;onChange:(doc:Doc,text:string)=>void;editable?:boolean}){
 const ink=useInk(),[focused,setFocused]=useState(0),[kind,setKind]=useState('paragraph');
 const write=(doc:Doc)=>onChange(doc,docText(doc));
 const change=(path:number[],fn:(node:Doc)=>Doc)=>write(changeNode(document,path,fn));
 const render=(node:Doc,path:number[]):React.ReactNode=>{
  const key=path.join('.');
  if(node.type==='text')return <TextInput key={key} accessibilityLabel={`Note text ${key}`} editable={editable} multiline value={node.text??''} onFocus={()=>setFocused(path[0]??0)} onChangeText={text=>change(path,n=>({...n,text}))} style={{color:ink.text,fontFamily:node.marks?.some(m=>m.type==='bold')?fonts.uiSemibold:fonts.ui,fontSize:16,lineHeight:24,padding:0,minHeight:28,fontStyle:node.marks?.some(m=>m.type==='italic')?'italic':'normal',textDecorationLine:node.marks?.some(m=>m.type==='strike')?'line-through':node.marks?.some(m=>m.type==='underline')?'underline':'none'}}/>;
  if(node.type==='horizontalRule')return <View key={key} style={{height:1,backgroundColor:ink.line,marginVertical:10}}/>;
  const kids=node.content??[],isLeaf=['paragraph','heading','codeBlock'].includes(node.type??'')&&!kids.length;
  const children=isLeaf?<TextInput key={`${key}.0`} accessibilityLabel={`Empty note block ${key}`} editable={editable} multiline placeholder="Write it down…" placeholderTextColor={ink.muted} onFocus={()=>setFocused(path[0]??0)} onChangeText={text=>change(path,n=>({...n,content:text?[{type:'text',text}]:[]}))} style={{color:ink.text,fontFamily:fonts.ui,fontSize:16,minHeight:30,padding:0}}/>:kids.map((n,i)=>render(n,[...path,i]));
  const list=node.type==='bulletList'||node.type==='orderedList'||node.type==='taskList';
  return <View key={key} style={{gap:4,marginVertical:path.length===1?5:0,paddingLeft:list?10:0,...(node.type==='blockquote'?{borderLeftWidth:2,borderColor:ink.accent,paddingLeft:12}:{})}}>{node.type==='heading'?<Text variant="meta" tone="muted">H{node.attrs?.level??2}</Text>:null}{node.type==='taskItem'?<View style={{flexDirection:'row',gap:9,alignItems:'flex-start'}}><Check checked={node.attrs?.checked===true} label={`Checklist item ${key}`} onPress={()=>editable&&change(path,n=>({...n,attrs:{...n.attrs,checked:!n.attrs?.checked}}))}/><View style={{flex:1,gap:3}}>{children}</View></View>:children}{node.type==='image'&&typeof node.attrs?.src==='string'?<MuseButton label={String(node.attrs?.alt??'Open image')} onPress={()=>{const url=safeHref(node.attrs!.src);if(url)void Linking.openURL(url);}}/>:null}</View>;
 };
 const content=document.content??[];
 return <View style={{gap:8}}>{editable?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>{['bold','italic','underline','strike','code'].map(mark=><MuseButton key={mark} label={mark==='bold'?'B':mark==='italic'?'I':mark==='underline'?'U':mark==='strike'?'S̶':'</>'} accessibilityLabel={`Toggle ${mark} on block`} onPress={()=>change([focused],n=>markBlock(n,mark))}/>)}<MuseButton label="↑" accessibilityLabel="Move block up" disabled={focused<=0} onPress={()=>{const next=[...content];next.splice(focused-1,0,next.splice(focused,1)[0]);write({...document,content:next});setFocused(focused-1);}}/><MuseButton label="↓" accessibilityLabel="Move block down" disabled={focused>=content.length-1} onPress={()=>{const next=[...content];next.splice(focused+1,0,next.splice(focused,1)[0]);write({...document,content:next});setFocused(focused+1);}}/></ScrollView>:null}
  <View style={{minHeight:180}}>{content.map((n,i)=>render(n,[i]))}</View>
  {editable?<View style={{flexDirection:'row',gap:8}}><ChoiceMenu label="Add note block" value={kind} options={[{id:'paragraph',label:'Paragraph'},{id:'heading',label:'Heading'},{id:'bulletList',label:'Bullet list'},{id:'orderedList',label:'Numbered list'},{id:'taskList',label:'Checklist'},{id:'blockquote',label:'Quote'},{id:'codeBlock',label:'Code'},{id:'horizontalRule',label:'Divider'}]} onSelect={setKind} style={{flex:1}}/><MuseButton label="+ Add block" onPress={()=>{write({...document,content:[...content,textBlock(kind)]});setFocused(content.length);}}/><MuseButton label="Remove block" disabled={content.length<2} onPress={()=>{write({...document,content:content.filter((_,i)=>i!==focused)});setFocused(Math.max(0,focused-1));}}/></View>:null}
 </View>;
}
