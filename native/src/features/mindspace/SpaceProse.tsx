import React from 'react';
import {Linking,Pressable,ScrollView,View} from 'react-native';
import type {JSONContent} from '@tiptap/core';
import {docText,safeHref} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';

/**
 * A space note as Production shows it when not editing (SpaceNote.tsx `.muse-space-note` + `.muse-space-prose`): no box,
 * body .95rem/1.65, editorial headings (h1 1.65rem italic, h2 1.3rem, h3 1.06rem in the space accent at 55%), bullets in
 * the accent. A note with no words is the dashed "Write something here" button.
 */
export function SpaceProse({doc,accent,onEdit}:{doc?:JSONContent;accent:string;/** Without it the note only reads (card parts). */onEdit?:()=>void}){
 const {theme}=useTheme(),ink=useInk(),c=theme.c;
 const blank=!doc||!docText(doc).trim()&&!JSON.stringify(doc).includes('"table"');
 if(blank&&!onEdit)return null;
 if(blank)return <Pressable accessibilityRole="button" onPress={onEdit} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:8,minHeight:54,paddingHorizontal:14,borderWidth:1,borderStyle:'dashed',borderColor:pressed?c.selectedBorder:c.border,borderRadius:14})}>
  <Icon name="edit" size={15} color={ink.muted}/><Text style={{fontSize:13.8,color:ink.muted}}>Write something here</Text></Pressable>;
 const inline=(nodes:JSONContent[]|undefined,base:object)=><NoteWords nodes={nodes} base={base} links={!onEdit}/>;
 const body={fontFamily:fonts.ui,fontSize:15.2,lineHeight:25,color:ink.text};
 const block=(n:JSONContent,i:number,first:boolean):React.ReactNode=>{
  if(n.type==='heading'){const l=n.attrs?.level??2,size=l===1?26.4:l===2?20.8:17;const st={fontFamily:l===1?fonts.editorialItalic:fonts.editorialSemibold??fonts.editorial,fontSize:size,lineHeight:size*1.2,color:l===3?mixColor(accent,.55,ink.text):ink.text};
   return <Text key={i} accessibilityRole="header" style={[st,{marginTop:first?0:size*.9,marginBottom:size*.3}]}>{inline(n.content,st)}</Text>;}
  if(n.type==='paragraph')return n.content?.length?<Text key={i} style={[body,{marginVertical:5}]}>{inline(n.content,body)}</Text>:null;
  if(n.type==='bulletList'||n.type==='orderedList'||n.type==='taskList')return <View key={i} style={{marginVertical:4,gap:2}}>{(n.content??[]).map((li,j)=><View key={j} style={{flexDirection:'row',gap:8,paddingLeft:6}}>
   <Text style={[body,{color:n.type==='orderedList'?ink.text:accent}]}>{n.type==='orderedList'?`${j+1}.`:n.type==='taskList'?(li.attrs?.checked?'☑':'☐'):'•'}</Text>
   <View style={{flex:1}}>{(li.content??[]).map((x,k)=>block(x,k,true))}</View></View>)}</View>;
  if(n.type==='blockquote')return <View key={i} style={{borderLeftWidth:2,borderColor:accent,paddingLeft:12,marginVertical:4}}>{(n.content??[]).map((x,k)=>block(x,k,true))}</View>;
  if(n.type==='table')return <NoteTable key={i} node={n} cell={x=>(x.content??[]).map((y,k)=>block(y,k,true))}/>;
  if(n.type==='codeBlock')return <View key={i} style={{marginVertical:6,padding:10,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl}}><Text style={{fontFamily:'Menlo',fontSize:13,lineHeight:19,color:ink.text}}>{(n.content??[]).map(x=>x.text??'').join('')}</Text></View>;
  if(n.type==='horizontalRule')return <View key={i} style={{height:1,backgroundColor:c.divider,marginVertical:10}}/>;
  return n.content?<View key={i}>{n.content.map((x,k)=>block(x,k,k===0))}</View>:null;};
 const body_=<View>{(doc?.content??[]).map((n,i)=>block(n,i,i===0))}</View>;
 return onEdit?<Pressable accessibilityRole="button" accessibilityLabel="Edit note" onPress={onEdit}>{body_}</Pressable>:body_;
}
/** Words with their marks, the same reading and writing: bold, italic, underline, strike, code, links, and the six theme
 *  colours and highlights (Spaces.css `.muse-tone` 78% toward the text, `.muse-glow` 30%). */
export function NoteWords({nodes,base,links}:{nodes?:JSONContent[];base:object;links?:boolean}){
 const {theme:{c}}=useTheme(),ink=useInk(),chart=[c.chart1,c.chart2,c.chart3,c.chart4,c.chart5,c.chart6];
 return <>{(nodes??[]).map((n,i)=>{if(n.type==='hardBreak')return '\n';const m=new Map((n.marks??[]).map(x=>[x.type,x.attrs??{}])),tone=chart[Number(m.get('museTone')?.tone)-1],glow=m.has('museGlow')?chart[Number(m.get('museGlow')?.tone??3)-1]??chart[2]:null,url=m.has('link')?safeHref(m.get('link')?.href):null;
  const line=[m.has('underline')||m.has('link')?'underline':'',m.has('strike')?'line-through':''].filter(Boolean).join(' ');
  return <Text key={i} {...(url&&links?{accessibilityRole:'link' as const,onPress:()=>void Linking.openURL(url)}:{})} style={[base,m.has('bold')?{fontFamily:fonts.uiBold}:null,m.has('italic')?{fontStyle:'italic'}:null,m.has('code')?{fontFamily:'Menlo',fontSize:13.5}:null,m.has('link')?{color:ink.accent}:null,tone?{color:mixColor(tone,.78,ink.text)}:null,glow?{backgroundColor:mixColor(glow,.3)}:null,line?{textDecorationLine:line as 'underline'}:null]}>{n.text??''}</Text>;})}</>;
}
/** A table inside a note: its header row tinted, scrolling sideways when it has more than three columns. */
function NoteTable({node,cell}:{node:JSONContent;cell:(n:JSONContent)=>React.ReactNode}){
 const {theme:{c}}=useTheme(),rows=node.content??[],cols=Math.max(1,...rows.map(r=>(r.content??[]).reduce((n,x)=>n+(x.attrs?.colspan??1),0))),w=cols>3?116:undefined;
 const grid=<View style={{borderWidth:1,borderColor:c.border,borderRadius:10,overflow:'hidden',...(w?null:{width:'100%' as const})}}>{rows.map((r,ri)=><View key={ri} style={{flexDirection:'row',borderTopWidth:ri?1:0,borderColor:c.border}}>{(r.content??[]).map((x,ci)=>{const span=x.attrs?.colspan??1;return <View key={ci} style={{...(w?{width:w*span}:{flex:span}),minHeight:36,paddingHorizontal:8,paddingVertical:3,borderLeftWidth:ci?1:0,borderColor:c.border,backgroundColor:x.type==='tableHeader'?c.surfaceControl:'transparent'}}>{cell(x)}</View>;})}</View>)}</View>;
 return <View style={{marginVertical:8}}>{w?<ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>{grid}</ScrollView>:grid}</View>;
}
