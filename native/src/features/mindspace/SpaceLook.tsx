import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import type {Paint} from '@/lib/planner-customization';
import {listAccents,type ListAccent,type MuseList} from '@/lib/lists/model';
import {presetOf,type CardData,type ListBlock,type SpaceCover} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {MuseButton} from '@native/components/MusePrimitives';
import {PaintPicker} from '@native/features/futurelog/marks';
import {useProfile} from '@native/data/session';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {pickPrivatePhoto,PrivatePhoto} from './media';
import {spacePaint} from './paint';
import {artForName,spaceArt} from '@/lib/lists/art';
import {SpaceScene} from './SpaceScene';

/** components/lists/SpaceLook.tsx: the drawn header scenes, chosen by vibe and painted in any colour, or a photo. */
export const SCENES=[{id:'trip',label:'Journey'},{id:'home',label:'Home'},{id:'space',label:'Moonlit'},{id:'routine',label:'Starry'},{id:'checklist',label:'Clouds'},{id:'gifts',label:'Celebration'}] as const;
export const NO_SCENE='none';
export const autoScene=(list:Pick<MuseList,'title'|'isTemplate'|'preset'>,stat:{trip:boolean;home:boolean;gifts:boolean})=>artForName(list.title)??(list.isTemplate?'template':stat.trip?'trip':stat.home?'home':stat.gifts?'gifts':list.preset==='scheduled'?'routine':list.preset==='checklist'?'checklist':'space');
export function sceneFor(list:MuseList,blocks:ListBlock[]){if(list.scene&&list.scene!==NO_SCENE)return list.scene;const cards=blocks.filter(b=>b.kind==='card').map(b=>b.data as CardData),has=(...p:string[])=>cards.some(x=>p.includes(x.preset));
 return autoScene(list,{trip:cards.some(x=>['route','stay'].includes(presetOf(x.preset).shape)),home:has('measurement','shopping'),gifts:has('gift')});}

export function LookEditor({seed,accent,paint,scene,autoScene:auto,cover,photoOwner,allowNone,onPaint,onScene,onCover}:{seed:string;accent:ListAccent;paint:Paint|null|undefined;scene:string|null|undefined;autoScene:string;cover:SpaceCover|null|undefined;photoOwner:string;allowNone?:boolean;onPaint:(paint:Paint|null,accent?:ListAccent)=>void;/** `dropPhoto`: a photo is covering the scene, so choosing one takes the photo off. */onScene:(scene:string|null,dropPhoto?:boolean)=>void;onCover:(cover:SpaceCover|null)=>void}){
 const {theme}=useTheme(),c=theme.c,profile=useProfile(),[busy,setBusy]=useState(false),[error,setError]=useState(''),colors=spacePaint(theme,accent,paint),off=scene===NO_SCENE&&!cover;
 const label=(t:string)=><Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>{t}</Text>;
 const vibe=(id:string|null,name:string,kind:string|null)=>{const on=!cover&&(scene??null)===id;return <Pressable key={id??'auto'} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{checked:on}} onPress={()=>onScene(id,!!cover)} style={{width:'23%',flexGrow:1,maxWidth:'32%',gap:4,padding:4,borderRadius:12,borderWidth:1.5,borderColor:on?c.selectedBorder:c.border}}><View style={{height:36,borderRadius:8,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:c.surfaceControl}}>{kind?<SpaceScene seed={seed} kind={kind} colors={colors} height={36}/>:<Icon name="close" size={14} color={c.muted}/>}</View><Text numberOfLines={1} style={{textAlign:'center',fontFamily:fonts.uiMedium,fontSize:11,color:c.text}}>{name}</Text></Pressable>;};
 const photo=async()=>{setBusy(true);setError('');try{const image=await pickPrivatePhoto(profile.id,photoOwner);if(image)onCover({image,focus:50});}catch(e){setError(e instanceof Error?e.message:'Photo could not be added.');}finally{setBusy(false);}};
 return <View style={{gap:8}}>
  <View style={{height:96,borderRadius:14,overflow:'hidden',borderWidth:1,borderColor:c.border,alignItems:'center',justifyContent:'center'}}>{off?<Text style={{fontFamily:fonts.ui,fontSize:13,color:c.muted}}>No header</Text>:cover?<View style={{width:'100%'}}><PrivatePhoto path={cover.image.path} height={96} focus={cover.focus}/></View>:<SpaceScene seed={seed} kind={scene&&scene!==NO_SCENE?scene:auto} colors={colors} height={96} wide/>}</View>
  {scene!==undefined?<>{label('Pictures')}<View accessibilityRole="radiogroup" accessibilityLabel="Pictures" style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{spaceArt.map(x=>vibe(x.id,x.label,x.id))}</View>{label('Drawn in your colours')}<View accessibilityRole="radiogroup" accessibilityLabel="Drawn in your colours" style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{vibe(null,'Automatic',auto)}{SCENES.map(x=>vibe(x.id,x.label,x.id))}{allowNone?vibe(NO_SCENE,'No header',null):null}</View></>:null}
  {paint!==undefined?<PaintPicker label="Colour" value={paint??{kind:'solid',color:accent}} onChange={p=>!p||(p.kind==='solid'&&(listAccents as readonly string[]).includes(p.color))?onPaint(null,p?.kind==='solid'?p.color as ListAccent:undefined):onPaint(p)}/>:null}
  {cover!==undefined?<>{label('Photo')}{cover?<View style={{flexDirection:'row',alignItems:'center',gap:6}}>{([['Top',0],['Middle',50],['Bottom',100]] as const).map(([t,v])=><MuseButton key={t} label={t} height={32} selected={cover.focus===v} onPress={()=>onCover({...cover,focus:v})}/>)}</View>:null}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><MuseButton label={busy?'Adding…':cover?'Change photo':'Use a photo instead'} disabled={busy} onPress={()=>void photo()}/>{cover?<MuseButton label="Use the drawing" onPress={()=>onCover(null)}/>:null}</View>{error?<Text variant="meta" tone="urgency">{error}</Text>:null}</>:null}
 </View>;
}
