import React from 'react';
import {Pressable,View} from 'react-native';
import type {MuseList,ListItem,PageView,SpacePage} from '@/lib/lists/model';
import type {ListEvent} from '@/lib/lists/schedule';
import {scheduleState} from '@/lib/lists/schedule';
import {docText,fieldValue,presetOf,siteName,type CardData,type ImagesData,type LinkData,type ListBlock,type NoteData} from '@/lib/lists/blocks';
import {pageCountLabel} from '@/lib/lists/display';
import {effectiveEvents} from '@/components/lists/taskLink';
import type {PlannerState} from '@/lib/planner';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {LinearGradient} from 'expo-linear-gradient';
import {tap} from '@native/components/Controls';
import {OverflowMenu,type OverflowAction} from '@native/components/OverflowMenu';
import {mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {withAlpha} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {spacePaint} from './paint';
import {Ring,SpaceArt} from './SpaceHead';
import {sceneFor} from './SpaceLook';

/** Lists.tsx stats: what search and sorting need. Tiles themselves only say the name and how many pages. */
export type SpaceStat={due:number;words:string;pages:number;scene:string};
const blockLine=(b:ListBlock)=>{
 if(b.kind==='card'){const c=b.data as CardData,p=presetOf(c.preset);return p.shape==='route'&&fieldValue(c,'from')?`${fieldValue(c,'from')} → ${fieldValue(c,'to')}${c.title?` · ${c.title}`:''}`:c.title;}
 if(b.kind==='note')return docText((b.data as NoteData).doc).split('\n').find(l=>l.trim())??'';
 if(b.kind==='link'){const l=b.data as LinkData;return l.title||(l.url?siteName(l.url):'');}
 if(b.kind==='images'){const n=(b.data as ImagesData).images.length;return n?`${n} photo${n===1?'':'s'}`:'';}
 return '';
};
export function spaceStat(l:MuseList,all:{items:ListItem[];blocks:ListBlock[];events:ListEvent[];pages:SpacePage[]},planner:PlannerState,today:string):SpaceStat{
 const items=all.items.filter(i=>i.listId===l.id),events=items.flatMap(i=>effectiveEvents(i,all.events,planner)),blocks=all.blocks.filter(b=>b.listId===l.id),pages=all.pages.filter(p=>p.listId===l.id);
 const due=items.filter(i=>i.schedule?scheduleState(i.schedule,events.filter(e=>e.itemId===i.id),today).due:!i.completedAt&&!!i.dueDate&&i.dueDate<=today).length;
 const words=[...pages.map(p=>`${p.title} ${p.description??''}`),...blocks.map(blockLine),...blocks.filter(b=>b.kind==='note').map(b=>(b.data as NoteData).text??''),...items.map(i=>i.title)].join(' ').toLowerCase();
 return {due,words,pages:pages.length,scene:sceneFor(l,blocks)};
}

/** One space in the library (`.muse-lib-tile`): its picture, icon, name and how many pages. What's inside stays inside. */
export function SpaceLibraryCard({list,stat,view,onOpen,menu}:{list:MuseList;stat:SpaceStat;view:PageView;onOpen:()=>void;menu:OverflowAction[]}){
 const {theme}=useTheme(),c=theme.c,accent=spacePaint(theme,list.accent,list.paint)[0];
 const line=stat.pages?pageCountLabel(stat.pages):list.description||(list.isTemplate?'Template':list.preset==='scheduled'?'Routine':list.preset==='checklist'?'Checklist':'Space');
 const art=<SpaceArt cover={list.cover} scene={stat.scene} seed={list.id} accent={list.accent} paint={list.paint}/>;
 const badge=(size:number,style:object)=><View style={[{width:size,height:size,borderRadius:size*.3,alignItems:'center',justifyContent:'center',borderWidth:1.5,borderColor:withAlpha(accent,.55),backgroundColor:mixColor(c.background,.86,accent)},style]}>{list.icon?<Text style={{fontSize:size*.52,lineHeight:size*.66}}>{list.icon}</Text>:<Icon name="layers" size={size*.45} color={accent}/>}</View>;
 const pin=(size:number,style:object)=>list.pinned?<View style={[{position:'absolute',width:size,height:size,borderRadius:size/2,backgroundColor:'rgba(16,9,22,.55)',alignItems:'center',justifyContent:'center'},style]}><Icon name="pin" size={size/2} color="#fff"/></View>:null;
 const name=(size:number,lines:number,center?:boolean)=><Text numberOfLines={lines} style={{fontFamily:view==='compact'?fonts.uiSemibold:fonts.editorialItalic,fontSize:size,lineHeight:size*1.2,textAlign:center?'center':'left',color:c.cardInk}}>{list.title}</Text>;
 const small=<Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:13,lineHeight:17.6,color:c.cardMuted}}>{line}</Text>;
 return <Ring radius={view==='compact'?16:view==='list'?18:20} style={{flex:1}}>
  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${list.title}${stat.pages?`, ${pageCountLabel(stat.pages)}`:''}${list.pinned?', pinned':''}`} onPress={()=>{tap();onOpen();}} style={({pressed})=>({flex:1,opacity:pressed?.85:1})}>
   {view==='grid'?<><View style={{width:'100%',aspectRatio:1.7,overflow:'hidden'}}>{art}<LinearGradient pointerEvents="none" colors={[withAlpha(c.surface,0),c.surface]} style={{position:'absolute',left:0,right:0,bottom:0,height:'50%'}}/><LinearGradient pointerEvents="none" colors={['rgba(10,5,16,.5)','rgba(10,5,16,0)']} start={{x:1,y:0}} end={{x:.55,y:.7}} style={{position:'absolute',top:0,right:0,bottom:0,left:0}}/>{pin(24,{top:10,left:10})}</View>
     {badge(40,{marginTop:-28,marginLeft:12})}<View style={{paddingTop:7,paddingHorizontal:13,paddingBottom:14,gap:3}}>{name(17.6,2)}{small}</View></>
   :view==='list'?<View style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:60,padding:6,paddingRight:50}}><View style={{width:72,height:50,borderRadius:14,overflow:'hidden',alignItems:'center',justifyContent:'center'}}>{art}{badge(32,{})}</View><View style={{flex:1,minWidth:0,gap:2}}>{name(17.6,1)}{small}</View>{pin(20,{top:4,left:4})}</View>
   :<View style={{flex:1,alignItems:'center',gap:7,minHeight:104,paddingTop:16,paddingHorizontal:8,paddingBottom:10}}><View style={{position:'absolute',top:0,left:0,right:0,height:42,overflow:'hidden'}}>{art}</View>{badge(40,{})}{name(12.5,2,true)}{pin(20,{top:4,left:4})}</View>}
  </Pressable>
  <View style={view==='list'?{position:'absolute',top:8,right:4}:{position:'absolute',top:0,right:0}}><OverflowMenu label={list.title} actions={menu} width={240} trigger={(open,isOpen)=><Pressable accessibilityRole="button" accessibilityLabel={`More for ${list.title}`} accessibilityState={{expanded:isOpen}} onPress={open} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>{view==='compact'?<View style={{width:26,height:26,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(16,9,22,.5)'}}><Icon name="more" size={15} color="#fff"/></View>:<Icon name="more" size={18} color={view==='list'?c.cardMuted:'#fff'}/>}</Pressable>}/></View>
 </Ring>;
}
