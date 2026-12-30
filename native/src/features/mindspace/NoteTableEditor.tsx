import React,{useRef,useState} from 'react';
import {Pressable,ScrollView,TextInput,View} from 'react-native';
import type {NoteDocument as Doc} from '@/lib/notes';
import {docText} from '@/lib/lists/blocks';
import {changeNode,changeTable,inlineText,isEvenTable,isWriting,typeInto,type TableAction} from './document';
import {NoteWords} from './SpaceProse';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {MuseButton} from '@native/components/MusePrimitives';
import {OverflowMenu} from '@native/components/OverflowMenu';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';

const words=(cell:Doc)=>(cell.content??[]).filter(isWriting);
function Grid({table,at,onPick,width}:{table:Doc;at?:[number,number];onPick?:(r:number,c:number)=>void;width?:number}){
 const {theme:{c}}=useTheme(),ink=useInk(),rows=table.content??[];
 return <View style={{borderWidth:1,borderColor:c.border,borderRadius:12,overflow:'hidden',...(width?null:{width:'100%' as const})}}>{rows.map((r,ri)=><View key={ri} style={{flexDirection:'row',borderTopWidth:ri?1:0,borderColor:c.border}}>{(r.content??[]).map((x,ci)=>{
  const span=x.attrs?.colspan??1,head=x.type==='tableHeader',on=at?.[0]===ri&&at[1]===ci,base={fontFamily:head?fonts.uiSemibold:fonts.ui,fontSize:14.4,lineHeight:20,color:ink.text};
  const body=<Text style={base}>{words(x).map((p,i)=><React.Fragment key={i}>{i?'\n':''}<NoteWords nodes={p.content} base={{}}/></React.Fragment>)}</Text>;
  const box={...(width?{width:width*span}:{flex:span}),minHeight:40,paddingHorizontal:8,paddingVertical:9,borderLeftWidth:ci?1:0,borderColor:c.border,backgroundColor:on?c.washSecondary:head?c.surfaceControl:'transparent'};
  return onPick?<Pressable key={ci} accessibilityRole="button" accessibilityLabel={`Row ${ri+1}, column ${ci+1}: ${docText(x)||'empty'}`} accessibilityState={{selected:on}} onPress={()=>onPick(ri,ci)} style={box}>{body}{on?<View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,bottom:0,borderWidth:2,borderColor:c.selectedBorder}}/>:null}</Pressable>:<View key={ci} style={box}>{body}</View>;})}</View>)}</View>;
}
const columns=(t:Doc)=>Math.max(1,...(t.content??[]).map(r=>(r.content??[]).reduce((n,x)=>n+(x.attrs?.colspan??1),0)));
/** The table inside a note being written: it reads as it will look, and one button opens the editor. */
export function NoteTableView({table,onEdit}:{table:Doc;onEdit?:()=>void}){
 const wide=columns(table)>3,grid=<Grid table={table} width={wide?116:undefined}/>;
 return <View style={{gap:6,marginVertical:8}}>{wide?<ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>{grid}</ScrollView>:grid}{onEdit?<MuseButton label="Edit table" onPress={onEdit} style={{alignSelf:'flex-start'}}/>:null}</View>;
}
/**
 * Editing a table on a phone: tap a cell and write in the bar underneath, with arrows and Next to move along. Cells keep
 * their formatting. The ⋯ holds the web's six Table options (SpaceNote.tsx).
 */
export function NoteTableEditor({table,onChange,onClose}:{table:Doc;onChange:(next:Doc|null,typing?:boolean)=>void;onClose:()=>void}){
 const {theme:{c}}=useTheme(),ink=useInk(),rows=table.content??[],[pick,setPick]=useState<[number,number]>([0,0]),field=useRef<React.ComponentRef<typeof TextInput>>(null);
 const r=Math.min(pick[0],rows.length-1),cells=rows[r]?.content??[],k=Math.min(pick[1],cells.length-1),cell=cells[k],even=isEvenTable(table),lines=(cell?.content??[]).flatMap((n,i)=>isWriting(n)?[i]:[]);
 const go=(row:number,col:number)=>{setPick([row,col]);field.current?.focus();};
 const last=r===rows.length-1&&k===cells.length-1;
 const run=(action:TableAction)=>{const next=changeTable(table,r,k,action);onChange(next);if(next&&action==='row')setPick([r+1,0]);if(next&&action==='column')setPick([r,k+1]);};
 const next=()=>{if(k<cells.length-1)return go(r,k+1);if(r<rows.length-1)return go(r+1,0);if(even)run('row');};
 const arrow=(label:string,turn:string,off:boolean,row:number,col:number)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:off}} disabled={off} onPress={()=>go(row,col)} style={({pressed})=>({width:40,height:40,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:pressed?c.washSecondary:c.surfaceControl,opacity:off?.35:1})}><View style={{transform:[{rotate:turn}]}}><Icon name="chevron" size={16} color={ink.text}/></View></Pressable>;
 const fit=columns(table)<=3,grid=<Grid table={table} at={[r,k]} onPick={go} width={fit?undefined:124}/>;
 return <Sheet visible title="Edit table" onClose={onClose}>
  {fit?grid:<ScrollView horizontal nestedScrollEnabled keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false}>{grid}</ScrollView>}
  <View style={{gap:8,padding:10,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.washSecondary}}>
   <View style={{flexDirection:'row',alignItems:'center'}}><Text accessibilityLiveRegion="polite" style={{flex:1,fontFamily:fonts.uiSemibold,fontSize:13,color:ink.muted}}>Row {r+1} · Column {k+1}</Text>
    <OverflowMenu label="this table" width={236} actions={[...(even?[{id:'row',icon:'plus' as const,label:'Add a row',onSelect:()=>run('row')},{id:'column',icon:'columns' as const,label:'Add a column',onSelect:()=>run('column')},{id:'dropRow',icon:'close' as const,label:'Remove this row',onSelect:()=>run('dropRow')},{id:'dropColumn',icon:'close' as const,label:'Remove this column',onSelect:()=>run('dropColumn')},{id:'header',icon:'edit' as const,label:'Header row on/off',onSelect:()=>run('header')}]:[]),{id:'delete',icon:'trash' as const,label:'Delete table',destructive:true,onSelect:()=>run('delete')}]}/></View>
   {lines.length?lines.map((i,n)=>{const p=cell.content![i];return <TextInput key={`${r}.${k}.${i}`} ref={n?undefined:field} accessibilityLabel={`Row ${r+1}, column ${k+1}`} multiline value={inlineText(p.content)} placeholder="Write in this cell" placeholderTextColor={ink.muted} onChangeText={text=>onChange(changeNode(table,[r,k,i],x=>typeInto(x,text)),true)} style={{minHeight:44,maxHeight:120,paddingHorizontal:12,paddingVertical:11,borderRadius:10,borderWidth:1,borderColor:c.selectedBorder,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:ink.text}}/>;}):<Text style={{fontSize:13,color:ink.muted}}>This cell holds something only the website can edit.</Text>}
   <View style={{flexDirection:'row',gap:6}}>{arrow('Cell to the left','90deg',k<=0,r,k-1)}{arrow('Cell to the right','-90deg',k>=cells.length-1,r,k+1)}{arrow('Cell above','180deg',r<=0,r-1,k)}{arrow('Cell below','0deg',r>=rows.length-1,r+1,k)}<MuseButton label={last&&even?'+ Row':'Next'} disabled={last&&!even} onPress={next} style={{flex:1}}/><MuseButton primary label="Done" onPress={onClose} style={{flex:1}}/></View>
  </View>
  {even?null:<Text style={{fontSize:12.5,color:ink.muted}}>This table has merged cells. You can write in it here; change its rows and columns on the website.</Text>}
 </Sheet>;
}
