import React,{useState} from 'react';
import {Pressable,View,useWindowDimensions} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import type {Paint} from '@/lib/planner-customization';
import type {MuseList,PageView} from '@/lib/lists/model';
import type {SpaceCover} from '@/lib/lists/blocks';
import type {Display} from '@/lib/lists/display';
import {Text} from '@native/components/Text';
import {Icon,type IconName} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {tap} from '@native/components/Controls';
import {OverflowMenu,type OverflowAction} from '@native/components/OverflowMenu';
import {mixColor} from '@native/components/MusePrimitives';
import {EmojiButton} from '@native/features/today/controls';
import {useTheme,type MuseTheme} from '@native/theme/ThemeProvider';
import {withAlpha} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {PrivatePhoto} from './media';
import {spacePaint} from './paint';
import {SpaceScene} from './SpaceScene';
import {saveList} from './spacesStore';

/** components/lists/SpaceHead.tsx, SpaceDisplay.tsx and SpaceShell.css at phone width: the pieces every space, folder and page shares. */
const fill={position:'absolute',top:0,right:0,bottom:0,left:0} as const;

/** The theme's gradient edge (`.muse-ring`). */
export function Ring({radius=20,children,style}:{radius?:number;children:React.ReactNode;style?:object}){const {theme}=useTheme();
 return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={[{borderRadius:radius,padding:1},style]}><View style={{flex:1,borderRadius:radius-1,backgroundColor:theme.c.surface,overflow:'hidden'}}>{children}</View></LinearGradient>;}

/** The picture, photo or drawn scene behind a header or on a tile. */
export function SpaceArt({cover,scene,seed,accent,paint,wide}:{cover?:SpaceCover|null;scene:string;seed:string;accent:string;paint?:Paint|null;wide?:boolean}){const {theme}=useTheme(),colors=spacePaint(theme,accent,paint);
 return <View pointerEvents="none" style={[fill,{overflow:'hidden'}]}><LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:1}} style={fill}/>{cover?<PrivatePhoto backdrop focus={cover.focus} path={wide?cover.image.path:cover.image.thumbnailPath}/>:<SpaceScene kind={scene} seed={seed} colors={colors} height="100%" wide={wide}/>}</View>;}

/** The compact header: artwork (its own, never repeated below) behind an icon tile, the name and one line about it, with everything else in one ⋯. */
export function SpaceHead({art,icon,glyph='layers',iconLabel,onIcon,title,description,placeholder,onEdit,chips,progress,menuLabel,menu,accent}:{art?:React.ReactNode;icon:string|null;glyph?:IconName;iconLabel:string;onIcon?:(icon:string|null)=>void;title:string;description?:string|null;placeholder?:string;/** Tapping the words edits them. */onEdit?:()=>void;chips?:{icon?:IconName;text:string}[];progress?:{done:number;total:number;pct:number}|null;menuLabel:string;menu:OverflowAction[];accent:string}){
 const {theme}=useTheme(),c=theme.c,ink=art?'#ffffff':c.cardInk,soft=art?'rgba(255,255,255,.86)':c.cardMuted,shadow=art?{textShadowColor:'rgba(10,5,16,.6)',textShadowRadius:12,textShadowOffset:{width:0,height:1}}:null,has=!!progress&&progress.total>0;
 const words=<><Text accessibilityRole="header" style={[{fontFamily:fonts.editorialItalic,fontSize:25.6,lineHeight:29,color:ink},shadow]}>{title}</Text>{description||(placeholder&&onEdit)?<Text numberOfLines={2} style={[{fontFamily:description?fonts.ui:fonts.uiItalic,fontSize:13.76,lineHeight:18.6,color:soft},shadow]}>{description||placeholder}</Text>:null}</>;
 return <Ring><View style={{minHeight:art?134:84,padding:13,paddingHorizontal:14,flexDirection:'row',alignItems:art?'flex-end':'center',gap:12}}>
  {art?<>{art}<LinearGradient pointerEvents="none" colors={['rgba(10,5,16,.06)','rgba(10,5,16,.72)']} locations={[.2,1]} style={fill}/><LinearGradient pointerEvents="none" colors={['rgba(10,5,16,.42)','rgba(10,5,16,0)']} locations={[0,.72]} start={{x:0,y:0}} end={{x:1,y:0}} style={fill}/></>:null}
  <View style={{width:52,height:52,borderRadius:15,borderWidth:1.5,borderColor:withAlpha(ink,.34),backgroundColor:art?'rgba(16,9,22,.52)':mixColor(accent,.16,c.surface),alignItems:'center',justifyContent:'center'}}>
   {onIcon?<EmojiButton value={icon} label={iconLabel} onChange={onIcon} hideClear/>:icon?<Text style={{fontSize:26,lineHeight:32}}>{icon}</Text>:<Icon name={glyph} size={24} color={ink}/>}</View>
  <View style={{flex:1,minWidth:0,gap:3,paddingRight:art?30:34}}>
   {onEdit?<Pressable accessibilityRole="button" accessibilityLabel={`${title}. Edit name and description`} onPress={onEdit} style={{gap:3}}>{words}</Pressable>:words}
   {chips?.length||has?<View style={{flexDirection:'row',flexWrap:'wrap',gap:5,marginTop:3}}>{[...(chips??[]),...(has?[{text:`${progress!.done} of ${progress!.total} done`}]:[])].map((x:{icon?:IconName;text:string})=><View key={x.text} style={{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:2,paddingHorizontal:9,borderRadius:999,backgroundColor:art?'rgba(16,9,22,.5)':c.surfaceControl}}>{x.icon?<Icon name={x.icon} size={12} color={soft}/>:null}<Text style={{fontFamily:fonts.uiSemibold,fontSize:11.52,lineHeight:17,color:soft}}>{x.text}</Text></View>)}</View>:null}
  </View>
  <View style={{position:'absolute',top:3,right:3}}><OverflowMenu label={menuLabel} actions={menu} width={250} trigger={(open,isOpen)=><Pressable accessibilityRole="button" accessibilityLabel={`Options for ${menuLabel}`} accessibilityState={{expanded:isOpen}} onPress={open} style={({pressed})=>({width:44,height:44,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:pressed?withAlpha(ink,.16):'transparent'})}><Icon name="more" size={18} color={ink}/></Pressable>}/></View>
  {has?<View accessibilityRole="progressbar" accessibilityLabel="Progress" accessibilityValue={{min:0,max:100,now:Math.round(progress!.pct)}} style={{position:'absolute',left:0,right:0,bottom:0,height:4,backgroundColor:withAlpha(ink,.18)}}><LinearGradient colors={[accent,c.secondary]} start={{x:0,y:0}} end={{x:1,y:0}} style={{height:4,width:`${progress!.pct}%`}}/></View>:null}
 </View></Ring>;
}

const views:{id:PageView;label:string;icon:IconName}[]=[{id:'grid',label:'Grid',icon:'grid'},{id:'list',label:'List',icon:'rows'},{id:'compact',label:'Compact',icon:'dense'}];
/** Grid, List or Compact: one small switch for the library, folders and pages. `children` adds a button on its end. */
export function ViewSwitch({value,onChange,label,children}:{value:PageView;onChange:(v:PageView)=>void;label:string;children?:React.ReactNode}){const {theme:{c}}=useTheme();
 return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{flexDirection:'row',alignItems:'center',gap:2,padding:3,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:withAlpha(c.surface,.78)}}>
  {views.map(v=><SwitchButton key={v.id} icon={v.icon} label={v.label} role="radio" on={value===v.id} onPress={()=>onChange(v.id)}/>)}{children}</View>;}
export function SwitchButton({icon,label,on,onPress,role='button'}:{icon:IconName;label:string;on?:boolean;onPress:()=>void;role?:'radio'|'button'}){const {theme:{c}}=useTheme();
 return <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityState={role==='radio'?{checked:!!on}:undefined} hitSlop={{top:5,bottom:5}} onPress={()=>{tap();onPress();}} style={({pressed})=>({width:33,height:34,borderRadius:11,borderWidth:1.5,borderColor:on?c.selectedBorder:'transparent',backgroundColor:on||pressed?c.washSecondary:'transparent',alignItems:'center',justifyContent:'center'})}><Icon name={icon} size={17} color={on?c.text:c.muted}/></Pressable>;}

/** Text set straight on the page: Astral's night sky runs from black to cream, so its light inks carry a soft dark edge there. */
export const skyGlow=(theme:MuseTheme)=>theme.sky?{textShadowColor:'rgba(8,10,34,.9)',textShadowRadius:7,textShadowOffset:{width:0,height:0}}:{};
/** Tiles in even columns: every row the same height, every gap the same, whatever the count. */
export function TileGrid({cols,gap,label,fill,children}:{cols:number;gap:number;label?:string;/** A lone last tile takes the whole row. */fill?:boolean;children:React.ReactNode}){
 const all=React.Children.toArray(children),rows:React.ReactNode[][]=[];for(let i=0;i<all.length;i+=cols)rows.push(all.slice(i,i+cols));
 return <View accessibilityLabel={label} style={{gap}}>{rows.map((r,i)=><View key={i} style={{flexDirection:'row',gap}}>{r.map((x,k)=><View key={k} style={{flex:1,minWidth:0}}>{x}</View>)}{Array.from({length:fill&&r.length===1?0:cols-r.length},(_,k)=><View key={`e${k}`} style={{flex:1}}/>)}</View>)}</View>;}
/** How many across: two on an iPhone (three when compact), more as the window widens. */
export function useColumns(view:PageView){const {width}=useWindowDimensions();return view==='list'?width>=760?2:1:Math.max(view==='compact'?3:2,Math.min(view==='compact'?7:4,Math.floor(width/(view==='compact'?136:236))));}

/** A labelled row of choices inside a display menu. */
export function OptionPills<T extends string>({label,options,value,onPick}:{label:string;options:readonly {id:T;label:string}[];value:T;onPick:(v:T)=>void}){const {theme:{c}}=useTheme();
 return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{gap:6}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.5,color:c.muted}}>{label}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{options.map(o=>{const on=o.id===value;return <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{checked:on}} onPress={()=>{tap();onPick(o.id);}} style={{minHeight:40,paddingHorizontal:14,borderRadius:12,borderWidth:1.5,borderColor:on?c.selectedBorder:c.border,backgroundColor:on?c.washSecondary:c.surfaceSubtle,alignItems:'center',justifyContent:'center'}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.4,color:c.text}}>{o.label}</Text></Pressable>;})}</View></View>;}

/** Beside + Add: how this page is grouped and sorted. Only choices that work here, and only checklist items ever move. */
export function DisplayMenu({list,display}:{list:MuseList;display:Display}){
 const {theme:{c}}=useTheme(),[open,setOpen]=useState(false),changed=display.group!=='section'||display.sort!=='manual',save=(patch:Partial<MuseList>)=>void saveList({...list,...patch,updatedAt:new Date().toISOString()});
 return <><Pressable accessibilityRole="button" accessibilityLabel={`Display options${changed?', changed':''}`} accessibilityState={{expanded:open}} onPress={()=>{tap();setOpen(true);}} style={({pressed})=>({width:46,height:46,borderRadius:15,borderWidth:1,borderColor:changed?c.selectedBorder:c.border,backgroundColor:pressed?c.washSecondary:withAlpha(c.surface,.9),alignItems:'center',justifyContent:'center'})}><Icon name="filter" size={18} color={c.text}/>{changed?<View style={{position:'absolute',top:7,right:7,width:7,height:7,borderRadius:4,backgroundColor:c.primary}}/>:null}</Pressable>
  <Sheet popover visible={open} title="Display options" onClose={()=>setOpen(false)}><View style={{gap:14}}>
   {display.groups.length>1?<OptionPills label="Group by" options={display.groups} value={display.group} onPick={v=>save({itemGroup:v})}/>:null}
   {display.sorts.length>1?<OptionPills label="Sort by" options={display.sorts} value={display.sort} onPick={v=>save({itemSort:v})}/>:null}
   <Text style={{fontFamily:fonts.ui,fontSize:12.8,lineHeight:18,color:c.muted}}>{display.sorts.length>1?'Only checklist items regroup. Cards, notes and photos stay put.':'My order. Everything stays where you put it. A card’s ⋯ menu moves it up or down.'}</Text>
  </View></Sheet></>;
}
