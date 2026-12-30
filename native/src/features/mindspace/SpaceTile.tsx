import React,{useState} from 'react';
import {Pressable,ScrollView,TextInput,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {cardIcons,headStyles,type HeadStyle} from '@/lib/lists/blocks';
import {categoryLooks,materialLooks} from '@/lib/inner-compass/material-art';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {tap} from '@native/components/Controls';
import {mixColor} from '@native/components/MusePrimitives';
import {EmojiButton} from '@native/features/today/controls';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {LookTile} from './SpaceCardTools';

export type HeadChoice={icon?:string;head?:HeadStyle};
export const isMuseIcon=(v:string)=>(cardIcons as readonly string[]).includes(v);
/** Drawn illustrations any card or tile can use as its icon (CardIcon.tsx artIcons). */
const artName=(k:string)=>k.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
const artIcons=[...Object.keys(materialLooks).map(k=>({id:`art:${k}:`,label:artName(k)})),...Object.keys(categoryLooks).filter(c=>c!=='other').map(c=>({id:`art::${c}`,label:artName(c)}))];

/** IconChooser (components/lists/CardIcon.tsx): a Muse icon, an illustration, an emoji or none. Cards and tile headers share it. */
export function IconChooser({icon,onIcon,open}:{icon:string;onIcon:(icon:string)=>void;/** Show the icons straight away. */open?:boolean}){
 const {theme:{c}}=useTheme(),[picking,setPicking]=useState(!!open);
 const pick=(v:string)=>{tap();onIcon(v);if(!open)setPicking(false);};
 const cell=(id:string,label:string,tone:number)=><Pressable key={id} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{selected:icon===id}} onPress={()=>pick(id)} style={({pressed})=>({width:40,height:40,borderRadius:10,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:icon===id?c.selectedBorder:'transparent',backgroundColor:icon===id||pressed?c.washSecondary:'transparent'})}><LookTile icon={id} tone={tone} size={28}/></Pressable>;
 return <View style={{gap:6}}>
  <Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>Icon</Text>
  <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Choose a Muse icon" accessibilityState={{expanded:picking}} onPress={()=>setPicking(!picking)} style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:38,paddingHorizontal:8,borderRadius:12,borderWidth:1,borderColor:picking?c.selectedBorder:c.border,backgroundColor:c.surfaceControl}}>
    {icon==='none'?<Text style={{fontFamily:fonts.ui,fontSize:13,color:c.muted}}>None</Text>:<LookTile icon={icon} tone={3} size={26}/>}<Icon name="chevron" size={12} color={c.muted}/></Pressable>
   <View style={{flexDirection:'row',alignItems:'center',borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,paddingRight:10}}>
    <EmojiButton value={icon!=='none'&&!isMuseIcon(icon)&&!icon.startsWith('art:')?icon:null} onChange={e=>onIcon(e||'none')} label="Use an emoji"/><Text style={{fontFamily:fonts.uiMedium,fontSize:12.8,color:c.text}}>Emoji</Text></View>
   <Pressable accessibilityRole="button" accessibilityState={{selected:icon==='none'}} hitSlop={8} onPress={()=>{tap();onIcon('none');}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13,color:icon==='none'?c.text:c.link}}>No icon</Text></Pressable>
  </View>
  {picking?<View style={{maxHeight:228,borderWidth:1,borderColor:c.border,borderRadius:12,overflow:'hidden'}}><ScrollView nestedScrollEnabled contentContainerStyle={{padding:6}}>
   <View accessibilityRole="radiogroup" accessibilityLabel="Icons" style={{flexDirection:'row',flexWrap:'wrap',gap:3}}>{cardIcons.map((i,k)=>cell(i,i,(k%8)+1))}</View>
   <Text style={{marginTop:8,marginBottom:4,marginHorizontal:4,fontFamily:fonts.uiBold,fontSize:11.2,letterSpacing:.9,textTransform:'uppercase',color:c.muted}}>Illustrations</Text>
   <View accessibilityRole="radiogroup" accessibilityLabel="Illustrations" style={{flexDirection:'row',flexWrap:'wrap',gap:3}}>{artIcons.map(a=>cell(a.id,a.label,3))}</View>
  </ScrollView></View>:null}
 </View>;
}

/** HeaderOptions (components/lists/TileHead.tsx): how the name shows, and which icon. The default is the same for every tile. */
export function HeaderOptions({value,glyph,styles=headStyles,closed,onChange}:{value:HeadChoice;/** The icon this kind of tile wears until one is chosen. */glyph:string;styles?:typeof headStyles;/** Keep the icon grid folded until asked for (the card builder). */closed?:boolean;onChange:(patch:HeadChoice)=>void}){
 const {theme:{c}}=useTheme(),head=value.head??'standard',custom=!!value.head||!!value.icon;
 return <View style={{gap:12}}>
  <View accessibilityRole="radiogroup" accessibilityLabel="Header style" style={{flexDirection:'row',gap:6}}>{styles.map(h=>{const on=head===h.id;return <Pressable key={h.id} accessibilityRole="radio" accessibilityState={{selected:on}} accessibilityHint={h.detail} onPress={()=>{tap();onChange({head:h.id==='standard'?undefined:h.id});}}
   style={{flex:1,alignItems:'center',gap:6,paddingVertical:8,paddingHorizontal:4,borderRadius:12,borderWidth:1,borderColor:on?c.selectedBorder:c.border,backgroundColor:on?c.washSecondary:c.surfaceControl}}>
   <View style={{height:26,flexDirection:'row',alignItems:'center',gap:5}}>
    {h.id!=='plain'&&h.id!=='none'?<LinearGradient colors={[c.primary,c.secondary]} start={{x:0,y:0}} end={{x:1,y:1}} style={{width:16,height:16,borderRadius:5}}/>:null}
    {h.id==='none'?<View style={{width:28,borderTopWidth:2,borderStyle:'dashed',borderColor:c.muted}}/>:<Text style={h.id==='large'?{fontFamily:fonts.editorialItalic,fontSize:19.2,color:c.text}:{fontFamily:fonts.uiBold,fontSize:12.48,letterSpacing:.75,color:c.text}}>Aa</Text>}
   </View><Text style={{fontFamily:fonts.uiSemibold,fontSize:11.52,color:c.text}}>{h.label}</Text></Pressable>;})}</View>
  {head!=='plain'&&head!=='none'?<IconChooser open={!closed} icon={value.icon??glyph} onIcon={icon=>onChange({icon})}/>:null}
  {custom?<Pressable accessibilityRole="button" hitSlop={8} onPress={()=>onChange({icon:undefined,head:undefined})} style={{alignSelf:'flex-start'}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13,color:c.link}}>Back to the default</Text></Pressable>:null}
 </View>;
}

/**
 * The one header every tile on a Space page shares (TileHead.tsx): an icon you can change, then the name in the section
 * style, unless this tile was given its own header style. Tapping the name renames it in place.
 */
export function TileHead({icon,head='standard',glyph,tone,title,placeholder,label,max=80,onHead,onTitle,children,menu}:{icon?:string;head?:HeadStyle;glyph:string;tone:number;title:string;placeholder?:string;label:string;max?:number;onHead?:(patch:HeadChoice)=>unknown;onTitle?:(title:string)=>unknown;children?:React.ReactNode;menu?:React.ReactNode}){
 const {theme:{c}}=useTheme(),[open,setOpen]=useState(false),[naming,setNaming]=useState(false),[draft,setDraft]=useState(title);
 const shown=icon??glyph,showIcon=shown!=='none'&&head!=='plain'&&head!=='none';
 if(head==='none')return menu?<View style={{position:'absolute',top:4,right:4,zIndex:4}}>{menu}</View>:null;
 const type=head==='large'?{fontFamily:fonts.editorialItalic,fontSize:22,lineHeight:26.4,color:c.cardInk}:{fontFamily:fonts.uiBold,fontSize:12.8,lineHeight:19.2,letterSpacing:1.15,textTransform:'uppercase' as const,color:c.cardInk};
 const done=()=>{setNaming(false);const t=draft.trim().slice(0,max);if(t!==title)onTitle?.(t);};
 return <View style={{flexDirection:'row',alignItems:'center',gap:9,minHeight:32}}>
  {showIcon?<Pressable accessibilityRole="button" accessibilityLabel={`Change icon for ${title||label}`} disabled={!onHead} hitSlop={6} onPress={()=>{tap();setOpen(true);}}><LookTile icon={shown} tone={tone} size={28}/></Pressable>:null}
  <View style={{flex:1,minWidth:0}}>
   {naming?<TextInput autoFocus accessibilityLabel={label} value={draft} maxLength={max} placeholder={placeholder} placeholderTextColor={c.cardMuted} returnKeyType="done" onChangeText={setDraft} onSubmitEditing={done} onBlur={done} style={{minHeight:32,paddingHorizontal:8,borderRadius:8,borderWidth:1,borderColor:c.selectedBorder,fontFamily:fonts.uiBold,fontSize:14,color:c.cardInk}}/>
    :<Pressable accessibilityRole="button" accessibilityLabel={`${title||placeholder||label}. Rename`} disabled={!onTitle} onPress={()=>{setDraft(title);setNaming(true);}}><Text numberOfLines={2} style={type}>{title||placeholder}</Text></Pressable>}
   {children}
  </View>
  {menu}
  <Sheet popover visible={open} title={`Header for ${title||label}`} onClose={()=>setOpen(false)}>{open&&onHead?<HeaderOptions value={{icon,head:head==='standard'?undefined:head}} glyph={glyph} onChange={onHead}/>:null}</Sheet>
 </View>;
}

/** The dashed "Mirror · original in …" and "Also shows in 2 places" tag (.muse-space-mirror-tag). */
export function MirrorTag({label,accent,onPress}:{label:string;accent:string;onPress:()=>void}){const {theme:{c}}=useTheme();
 return <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:5,alignSelf:'flex-start',maxWidth:'100%',paddingVertical:4,paddingHorizontal:10,borderRadius:999,borderWidth:1,borderStyle:pressed?'solid':'dashed',borderColor:mixColor(accent,.55,c.border),backgroundColor:mixColor(accent,.08)})}><Icon name="link" size={11} color={c.cardMuted}/><Text numberOfLines={1} style={{flexShrink:1,fontFamily:fonts.uiSemibold,fontSize:11.5,color:c.cardMuted}}>{label}</Text></Pressable>;}
