import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { accentPresets, isHexColor, validAccent, validGradient, type AccentColor, type CustomGradient } from '@/lib/appearance-values';
import { ritualGradients, type RitualDefinition, type RitualGradient, type RitualGroupDefinition } from '@/lib/rituals';
import { extraIcons } from '@/lib/icon-catalog';
import { stores } from '@native/data/stores';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Field } from '@native/components/Controls';
import { MuseButton, ChoiceMenu, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

type Store=ReturnType<typeof stores.rituals>;
type Snapshot=ReturnType<Store['getSnapshot']>;
const basics=[['sparkle','Muse star'],['home','Home'],['rituals','Ritual'],['movement','Movement'],['water','Water'],['meals','Meals'],['notes','Notes'],['calendar','Calendar'],['moon','Moon'],['money','Money'],['mood','Feeling']] as const;
const icons=[...basics.map(([id,label])=>({id,label,category:'Everyday'})),...Object.entries(extraIcons).map(([id,[label,category]])=>({id,label,category}))];
export function RitualActions({ritual,view,store,today,onClose,onEdit}:{ritual:RitualDefinition|null;view:Snapshot;store:Store;today:string;onClose:()=>void;onEdit:(r:RitualDefinition)=>void}){
 const [confirm,setConfirm]=useState(false);
 if(!ritual)return null;const status=ritual.status??'active',peers=view.state.rituals.filter(r=>r.groupId===ritual.groupId),index=peers.findIndex(r=>r.id===ritual.id);
 const life=(operation:'pause'|'resume'|'archive'|'restore'|'delete')=>{store.dispatch({type:'ritual/lifecycle',id:ritual.id,operation,today});setConfirm(false);onClose();};
 return <Sheet visible title={ritual.name} onClose={()=>{setConfirm(false);onClose();}}>
  <MuseButton label="Edit ritual" disabled={!!view.error} onPress={()=>{onEdit(ritual);onClose();}}/>
  {status==='archived'?<MuseButton label="Restore ritual" onPress={()=>life('restore')}/>:<><MuseButton label={status==='paused'?'Resume ritual':'Pause ritual'} onPress={()=>life(status==='paused'?'resume':'pause')}/><MuseButton label="Archive ritual" onPress={()=>life('archive')}/></>}
  <View style={{flexDirection:'row',gap:8}}><MuseButton label="Move earlier" disabled={index<=0} onPress={()=>{store.dispatch({type:'ritual/move',id:ritual.id,groupId:ritual.groupId,before:peers[index-1]!.id});onClose();}}/><MuseButton label="Move later" disabled={index<0||index>=peers.length-1} onPress={()=>{store.dispatch({type:'ritual/move',id:ritual.id,groupId:ritual.groupId,before:peers[index+2]?.id??null});onClose();}}/></View>
  <Text variant="meta" tone="muted">Move to group</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{view.state.groups.map(g=><MuseButton key={g.id} label={g.name} selected={ritual.groupId===g.id} onPress={()=>{store.dispatch({type:'ritual/move',id:ritual.id,groupId:g.id,before:null});onClose();}}/>)}</View>
  <MuseButton label="Delete ritual" onPress={()=>setConfirm(true)}/>
  {confirm?<><Text variant="body">Delete this ritual and all its recorded history? This cannot be undone.</Text><View style={{flexDirection:'row',gap:8}}><MuseButton label="Delete ritual and history" onPress={()=>life('delete')}/><MuseButton label="Keep ritual" onPress={()=>setConfirm(false)}/></View></>:null}
 </Sheet>;
}
export function RitualGroupManager({visible,view,store,onClose}:{visible:boolean;view:Snapshot;store:Store;onClose:()=>void}){
 const {theme:{c}}=useTheme();
 const [editing,setEditing]=useState<RitualGroupDefinition|'new'|null>(null),[removing,setRemoving]=useState<string|null>(null);
 return <Sheet visible={visible} title="Your ritual groups" onClose={()=>{setEditing(null);setRemoving(null);onClose();}}>
  {view.error?<Text accessibilityRole="alert">{view.error}</Text>:null}
  {view.state.groups.map(g=>{const occupied=view.state.rituals.some(r=>r.groupId===g.id)||view.state.groups.length<=1;return <View key={g.id} style={{gap:8,paddingBottom:8,borderBottomWidth:1,borderColor:c.divider}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name={g.icon} size={20}/><Text variant="label" style={{flex:1}}>{g.name}</Text><MuseButton accessibilityLabel={`Edit ${g.name} group`} onPress={()=>setEditing(g)}><Icon name="edit" size={16}/></MuseButton><MuseButton accessibilityLabel={`Delete ${g.name} group`} disabled={occupied} onPress={()=>setRemoving(g.id)}><Icon name="trash" size={16}/></MuseButton></View>
   {removing===g.id?<View style={{flexDirection:'row',gap:8}}><MuseButton label="Delete empty group" disabled={occupied} onPress={()=>{store.dispatch({type:'group/delete',id:g.id});setRemoving(null);}}/><MuseButton label="Keep it" onPress={()=>setRemoving(null)}/></View>:null}
   {editing && editing!=='new' && editing.id===g.id?<GroupEditor key={g.id} initial={g} view={view} store={store} onClose={()=>setEditing(null)}/>:null}
  </View>;})}
  {editing==='new'?<GroupEditor key="new" view={view} store={store} onClose={()=>setEditing(null)}/>:<MuseButton label="+ New group" onPress={()=>setEditing('new')}/>}
  <Text variant="meta" tone="muted">Move rituals before deleting a group. At least one group stays.</Text>
 </Sheet>;
}
function GroupEditor({initial,view,store,onClose}:{initial?:RitualGroupDefinition;view:Snapshot;store:Store;onClose:()=>void}){
 const {theme:{c}}=useTheme();const colors={primary:c.primary,secondary:c.secondary,pop:c.pop,warm:c.warm,info:c.info};
 const [name,setName]=useState(initial?.name??''),[accent,setAccent]=useState<string>(initial?.accent??'primary'),[icon,setIcon]=useState(initial?.icon??'rituals');
 const [gradient,setGradient]=useState<RitualGradient>(initial?.gradient??'primary-secondary');
 const [iconOpen,setIconOpen]=useState(false),[query,setQuery]=useState(''),[category,setCategory]=useState('All');
 const custom=typeof gradient==='object'?gradient:null;
 const [customHex,setCustomHex]=useState(isHexColor(accent)?accent:c.primary);
 const input={minHeight:44,paddingHorizontal:10,borderWidth:1,borderColor:c.border,borderRadius:10,color:c.text,fontFamily:fonts.ui};
 const canSave=name.trim()&&validAccent(accent)&&(typeof gradient==='string'||validGradient(gradient));
 const save=()=>{if(!canSave)return;const pinned=(isHexColor(accent)?accent:colors[accent as keyof typeof colors]) as AccentColor;store.dispatch({type:'group/save',group:{...initial,id:initial?.id??crypto.randomUUID(),name:name.trim(),accent:pinned,gradient,icon,collapsed:initial?.collapsed??false}});onClose();};
 return <View style={{gap:10,padding:10,borderRadius:14,borderWidth:1,borderColor:c.divider}}>
  <Field accessibilityLabel="Group name" label="Group name" value={name} onChangeText={setName} maxLength={40}/>
  <MuseButton label="Choose group icon" onPress={()=>setIconOpen(!iconOpen)}><Icon name={icon} size={18}/><Text variant="label">Choose icon</Text></MuseButton>
  {iconOpen?<View style={{gap:8}}><TextInput accessibilityLabel="Search group icons" value={query} onChangeText={setQuery} placeholder="Search icons" placeholderTextColor={c.muted} style={input}/><ChoiceMenu label="Icon category" value={category} options={['All',...new Set(icons.map(i=>i.category))].map(id=>({id,label:id}))} onSelect={setCategory}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{icons.filter(i=>(category==='All'||i.category===category)&&i.label.toLowerCase().includes(query.toLowerCase())).map(i=><Pressable key={i.id} accessibilityRole="button" accessibilityLabel={`Group icon: ${i.label}`} onPress={()=>{setIcon(i.id as RitualGroupDefinition['icon']);setIconOpen(false);}} style={{width:46,height:46,borderRadius:10,borderWidth:1,borderColor:icon===i.id?c.selectedBorder:c.border,alignItems:'center',justifyContent:'center'}}><Icon name={i.id} size={22}/></Pressable>)}</View></View>:null}
  <Text variant="label">Appearance</Text><Text variant="meta" tone="muted">Accent colors the controls; the banner has its own gradient.</Text>
  <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{accentPresets.map(a=><Pressable key={a} accessibilityRole="button" accessibilityLabel={`${a} accent`} accessibilityState={{selected:accent===a}} onPress={()=>setAccent(a)} style={{width:44,height:44,borderRadius:22,borderWidth:accent===a?3:1,borderColor:c.text,backgroundColor:colors[a]}}/>)}</View>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}><TextInput accessibilityLabel="Custom accent hex" value={customHex} maxLength={7} onChangeText={t=>{setCustomHex(t);if(isHexColor(t))setAccent(t);}} style={[input,{flex:1}]} autoCapitalize="none"/><View style={{width:28,height:28,borderRadius:14,backgroundColor:validAccent(accent)?isHexColor(accent)?accent:colors[accent]:c.surfaceSubtle}}/></View>
  <Text variant="label">Banner gradient</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{ritualGradients.map(g=><MuseButton key={g} label={g.replace('-',' → ')} selected={gradient===g} onPress={()=>setGradient(g)}/>)}<MuseButton label="Custom gradient" selected={!!custom} onPress={()=>setGradient({colors:[c.primary as `#${string}`,c.secondary as `#${string}`],angle:135})}/></View>
  {custom?<>
   <LinearGradient colors={(custom.colors.every(x=>!!x&&isHexColor(x))?custom.colors:[c.primary,c.secondary]) as [string,string,...string[]]} start={{x:0,y:0}} end={{x:1,y:1}} style={{height:28,borderRadius:10}}/>
   {custom.colors.map((color,i)=><TextInput key={i} accessibilityLabel={`Gradient color ${i+1}`} value={color??''} maxLength={7} autoCapitalize="none" onChangeText={t=>setGradient({...custom,colors:custom.colors.map((c,n)=>n===i?t:c) as CustomGradient['colors']})} style={input}/>)}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[45,90,135,180].map(angle=><MuseButton key={angle} label={`${angle}°`} selected={custom.angle===angle} onPress={()=>setGradient({...custom,angle})}/>)}<MuseButton label={custom.colors.length===2?'Add third color':'Remove third color'} onPress={()=>setGradient({...custom,colors:custom.colors.length===2?[custom.colors[0],custom.colors[1],c.pop as `#${string}`]:[custom.colors[0],custom.colors[1]]})}/></View>
  </>:null}
  <View style={{flexDirection:'row',gap:8}}><MuseButton label={initial?'Save group':'Add group'} selected disabled={!view.loaded||!!view.error||!canSave} onPress={save}/><MuseButton label="Cancel" onPress={onClose}/></View>
 </View>;
}
