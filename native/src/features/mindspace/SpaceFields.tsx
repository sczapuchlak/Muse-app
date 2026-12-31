import React,{useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {BLOCK_LIMITS,type CardField,type CardFieldType} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {tap} from '@native/components/Controls';
import {MuseButton} from '@native/components/MusePrimitives';
import {DateField} from '@native/components/DateField';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {useAtlas} from '@native/features/envision/atlas/store';
import {openEnvision} from '@native/features/envision/openEnvision';
import {StatusChip} from './SpaceInformation';
import {Tick} from './SpaceCardParts';

/** One field's control, by its type (FieldInput, components/lists/SpaceCollection.tsx): rows, entry forms and the card builder share it. */
export function FieldControl({f,label,onChange,autoFocus}:{f:Pick<CardField,'type'|'value'|'options'|'colors'|'ref'>;label:string;onChange:(v:string,ref?:string)=>void;autoFocus?:boolean}){
 const {theme:{c}}=useTheme();
 if(f.type==='aspiration')return <AspirationField value={f.value} linked={f.ref} label={label} onChange={onChange}/>;
 if(f.type==='choice'){const all=[...new Set([...(f.options??[]),...(f.value?[f.value]:[])])];return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{all.map(o=>{const on=f.value===o;return <Pressable key={o} accessibilityRole="radio" accessibilityLabel={o} accessibilityState={{checked:on}} onPress={()=>{tap();onChange(on?'':o);}} style={{minHeight:40,paddingHorizontal:7,borderRadius:12,borderWidth:1.5,borderColor:on?c.selectedBorder:c.border,backgroundColor:on?c.washSecondary:'transparent',justifyContent:'center'}}><StatusChip f={f} value={o}/></Pressable>;})}</View>;}
 if(f.type==='checkbox')return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked:f.value==='true'}} onPress={()=>{tap();onChange(f.value==='true'?'':'true');}} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:40}}><Tick on={f.value==='true'} accent={c.primary}/><Text style={{fontFamily:fonts.ui,fontSize:14.4,color:c.text}}>{f.value==='true'?'Yes':'No'}</Text></Pressable>;
 if(f.type==='rating')return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{flexDirection:'row',gap:2}}>{[1,2,3,4,5].map(n=><Pressable key={n} accessibilityRole="radio" accessibilityLabel={`${n} of 5`} accessibilityState={{checked:Number(f.value)===n}} onPress={()=>onChange(Number(f.value)===n?'':String(n))} style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:22,lineHeight:27,color:Number(f.value)>=n?c.primary:c.divider}}>★</Text></Pressable>)}</View>;
 if(f.type==='date')return <DateField label={label} hideLabel optional value={f.value||undefined} onChange={d=>onChange(d??'')}/>;
 const long=f.type==='longtext';
 return <TextInput accessibilityLabel={label} autoFocus={autoFocus} value={f.value} multiline={long} maxLength={long?BLOCK_LIMITS.longValue:f.type==='url'?BLOCK_LIMITS.url:BLOCK_LIMITS.fieldValue} onChangeText={v=>onChange(v)} placeholder={f.type==='url'?'https://…':f.type==='money'?'0.00':f.type==='time'?'09:30':undefined} placeholderTextColor={c.muted}
  keyboardType={f.type==='number'||f.type==='money'?'decimal-pad':f.type==='url'?'url':f.type==='phone'?'phone-pad':f.type==='email'?'email-address':'default'} autoCapitalize={f.type==='url'||f.type==='email'?'none':'sentences'} style={[fieldInput(c),long?{minHeight:84,paddingVertical:10,textAlignVertical:'top'}:null]}/>;
}
export const fieldInput=(c:{border:string;surfaceControl:string;text:string})=>({minHeight:42,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:15,color:c.text}) as const;
export const FieldLabel=({children}:{children:React.ReactNode})=>{const {theme:{c}}=useTheme();return <Text style={{fontFamily:fonts.uiSemibold,fontSize:12.5,lineHeight:16,color:c.muted}}>{children}</Text>;};

/** Points at a Life Atlas aspiration. Only its id and name are kept; the aspiration stays where it lives. */
export function AspirationField({value,linked,label,onChange}:{value:string;linked?:string;label:string;onChange:(v:string,ref?:string)=>void}){
 const {theme:{c}}=useTheme(),[open,setOpen]=useState(false);
 return <><Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value||'not linked'}. Change`} onPress={()=>setOpen(true)} style={[fieldInput(c),{flexDirection:'row',alignItems:'center',gap:8}]}><Icon name="compass" size={14} color={c.muted}/><Text numberOfLines={1} style={{flex:1,fontFamily:fonts.ui,fontSize:15,color:value?c.text:c.muted}}>{value||'Link an aspiration'}</Text></Pressable>
  <Sheet popover visible={open} title="Link an aspiration" onClose={()=>setOpen(false)}>{open?<AspirationList linked={linked} onLeave={()=>setOpen(false)} onPick={(v,ref)=>{setOpen(false);onChange(v,ref);}}/>:null}</Sheet></>;
}
function AspirationList({linked,onPick,onLeave}:{linked?:string;onPick:(v:string,ref?:string)=>void;onLeave:()=>void}){
 const {theme:{c}}=useTheme(),{aspirations,loaded,error}=useAtlas(),[q,setQ]=useState(''),list=aspirations.filter(a=>a.status!=='archived'&&a.title.toLowerCase().includes(q.trim().toLowerCase())).slice(0,80);
 return <View style={{gap:8}}><TextInput accessibilityLabel="Find an aspiration" value={q} onChangeText={setQ} placeholder="Find an aspiration" placeholderTextColor={c.muted} clearButtonMode="while-editing" style={fieldInput(c)}/>
  {linked?<View style={{flexDirection:'row',gap:8}}><MuseButton height={38} label="Open in Level 10 Life" onPress={()=>{onLeave();openEnvision(`/envision?view=aspirations&open=${linked}`);}}/><MuseButton height={38} label="Unlink" onPress={()=>onPick('')}/></View>:null}
  <View>{list.map(a=><Pressable key={a.id} accessibilityRole="button" accessibilityState={{selected:a.id===linked}} onPress={()=>onPick(a.title.slice(0,200),a.id)} style={({pressed})=>({minHeight:44,paddingHorizontal:10,paddingVertical:8,borderRadius:12,justifyContent:'center',backgroundColor:pressed||a.id===linked?c.washSecondary:'transparent'})}><Text style={{fontFamily:fonts.uiMedium,fontSize:14.4,lineHeight:19,color:c.text}}>{a.title}</Text></Pressable>)}</View>
  {!list.length?<Text style={{fontFamily:fonts.ui,fontSize:13,color:c.muted}}>{error||(!loaded?'Loading…':aspirations.length?'None match.':'Level 10 Life has no aspirations yet.')}</Text>:null}</View>;
}
