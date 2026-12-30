import React from 'react';
import {Pressable,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Circle} from 'react-native-svg';
import type {MuseList,ListItem,ListSection,SpacePage} from '@/lib/lists/model';
import {isDone} from '@/lib/lists/model';
import type {ListEvent} from '@/lib/lists/schedule';
import type {ListBlock} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {mixColor} from '@native/components/MusePrimitives';
import {withAlpha} from '@native/theme/ink';
import {progress} from '@/lib/lists/model';
import {scheduleState} from '@/lib/lists/schedule';
import {dayLabel,docText,fieldValue,presetOf,siteName,type CardData,type ImagesData,type LinkData,type NoteData} from '@/lib/lists/blocks';
import {effectiveEvents} from '@/components/lists/taskLink';
import type {PlannerState} from '@/lib/planner';
import {spacePaint} from './paint';
import {SpaceScene} from './SpaceScene';
import {PrivatePhoto} from './media';
import {NO_SCENE,autoScene} from './SpaceLook';
export function SpaceFrame({list,children}:{list:Pick<MuseList,'accent'|'paint'>;children:React.ReactNode}){const {theme}=useTheme(),colors=spacePaint(theme,list.accent,list.paint);return <LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:1}} style={{borderRadius:20,padding:1,shadowColor:colors[0],shadowOpacity:.18,shadowRadius:12}}><View style={{borderRadius:19,backgroundColor:theme.c.surface,overflow:'hidden'}}><View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:5}}><LinearGradient colors={colors} style={{flex:1}}/></View>{children}</View></LinearGradient>;}
/** Lists.tsx stats(): progress, what is due, the next three (a trip's dated cards, else what's left to tick, else block lines), and the counts. */
export type SpaceStat={done:number;total:number;pct:number;due:number;sections:number;sectionNames:string[];next:string[];more:number;repeats:boolean;trip:boolean;home:boolean;gifts:boolean;asLines:boolean;words:string;blocks:{cards:number;notes:number;photos:number}};
const blockLine=(b:ListBlock)=>{
 if(b.kind==='card'){const c=b.data as CardData,p=presetOf(c.preset);return p.shape==='route'&&fieldValue(c,'from')?`${fieldValue(c,'from')} → ${fieldValue(c,'to')}${c.title?` · ${c.title}`:''}`:c.title;}
 if(b.kind==='note')return docText((b.data as NoteData).doc).split('\n').find(l=>l.trim())??'';
 if(b.kind==='link'){const l=b.data as LinkData;return l.title||(l.url?siteName(l.url):'');}
 if(b.kind==='images'){const n=(b.data as ImagesData).images.length;return n?`${n} photo${n===1?'':'s'}`:'';}
 return '';
};
export function spaceStat(l:MuseList,all:{items:ListItem[];sections:ListSection[];blocks:ListBlock[];events:ListEvent[];pages?:SpacePage[]},planner:PlannerState,today:string):SpaceStat{
 const items=all.items.filter(i=>i.listId===l.id),events=items.flatMap(i=>effectiveEvents(i,all.events,planner));
 const due=items.filter(i=>i.schedule?scheduleState(i.schedule,events.filter(e=>e.itemId===i.id),today).due:!i.completedAt&&!!i.dueDate&&i.dueDate<=today).length;
 const blocks=all.blocks.filter(b=>b.listId===l.id).sort((x,y)=>x.position-y.position);
 const open=items.filter(i=>!i.completedAt).sort((x,y)=>x.position-y.position).slice(0,3).map(i=>i.title);
 const lines=blocks.filter(b=>b.kind!=='checklist'&&b.kind!=='heading').map(blockLine).filter(Boolean);
 const dated=blocks.filter(b=>b.kind==='card').map(b=>{const c=b.data as CardData;return {line:blockLine(b),day:fieldValue(c,'date')||fieldValue(c,'checkin')||fieldValue(c,'when')};}).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.day)&&x.day>=today&&x.line).sort((x,y)=>x.day.localeCompare(y.day));
 const next=dated.length>=2?dated.slice(0,3).map(x=>`${dayLabel(x.day,{month:'short',day:'numeric'})} · ${x.line}`):open.length?open:lines.slice(0,3);
 const words=[...(all.pages??[]).filter(p=>p.listId===l.id).map(p=>`${p.title} ${p.description??''}`),...blocks.map(blockLine),...blocks.filter(b=>b.kind==='note').map(b=>(b.data as NoteData).text??''),...items.map(i=>i.title)].join(' ').toLowerCase();
 const has=(...ps:string[])=>blocks.some(b=>b.kind==='card'&&ps.includes((b.data as CardData).preset));
 const secs=all.sections.filter(x=>x.listId===l.id).sort((a,b)=>a.position-b.position);
 return {...progress(items,events,today),due,sections:secs.length,sectionNames:secs.map(x=>x.title),next,more:dated.length>=2?-1:open.length?0:Math.max(0,lines.length-3),repeats:items.some(i=>!!i.schedule),words,
  trip:blocks.some(b=>b.kind==='card'&&['route','stay'].includes(presetOf((b.data as CardData).preset).shape)),home:has('measurement','shopping'),gifts:has('gift'),asLines:dated.length>=2||!open.length,
  blocks:{cards:blocks.filter(b=>b.kind==='card').length,notes:blocks.filter(b=>b.kind==='note').length,photos:blocks.reduce((n,b)=>n+(b.kind==='images'?(b.data as ImagesData).images.length:0),0)}};
}
const ago=(iso:string)=>{const m=Math.max(0,Math.round((Date.now()-Date.parse(iso))/60000));return m<1?'just now':m<60?`${m}m ago`:m<1440?`${Math.round(m/60)}h ago`:`${Math.round(m/1440)}d ago`;};
/** Lists.tsx ListCard + Spaces.css: plain glass card with the 6px accent edge, the 118px scene, the 52px icon, kind · title · description,
 * the next three, the progress ring and chips, then "Updated …" with pin and more. */
export function SpaceLibraryCard({list,stat,pages=1,onOpen,onSettings,onPin}:{list:MuseList;stat:SpaceStat;/** How many pages it has, counting the main one. */pages?:number;onOpen:()=>void;onSettings:()=>void;onPin:()=>void}){
 const {theme}=useTheme(),c=theme.c,colors=spacePaint(theme,list.accent,list.paint),accent=colors[0],ink=c.cardInk,muted=c.cardMuted;
 const kind=list.scene&&list.scene!==NO_SCENE?list.scene:autoScene(list,stat);
 const chip=(label:string,due?:boolean)=><Text key={label} style={{paddingVertical:2,paddingHorizontal:8,borderRadius:99,overflow:'hidden',fontFamily:fonts.uiSemibold,fontSize:11.2,lineHeight:16.8,color:due?ink:muted,backgroundColor:due?withAlpha(mixColor(c.pop,.3,'#ffffff'),.65):'rgba(255,255,255,.55)'}}>{label}</Text>;
 const chips=[stat.due>0?chip(`${stat.due} due`,true):null,stat.sections>0?chip(`${stat.sections} section${stat.sections===1?'':'s'}`):null,stat.repeats?chip('↻ repeats'):null,stat.blocks.cards>0?chip(`${stat.blocks.cards} card${stat.blocks.cards===1?'':'s'}`):null,stat.blocks.notes>0?chip(`${stat.blocks.notes} note${stat.blocks.notes===1?'':'s'}`):null,stat.blocks.photos>0?chip(`${stat.blocks.photos} photo${stat.blocks.photos===1?'':'s'}`):null,list.isTemplate?chip(`${stat.total} item${stat.total===1?'':'s'}`):null].filter(Boolean);
 const extra=stat.more>0?stat.more:stat.more===0&&stat.total-stat.done>stat.next.length?stat.total-stat.done-stat.next.length:0;
 return <View style={{borderRadius:20,borderWidth:1,borderColor:withAlpha(mixColor(accent,.6,c.pop),.5),backgroundColor:withAlpha(c.surface,.9),overflow:'hidden',shadowColor:'rgb(40,60,50)',shadowOpacity:.12,shadowRadius:14,shadowOffset:{width:0,height:8}}}>
  <Pressable accessibilityRole="button" accessibilityLabel={`Open ${list.title}`} onPress={onOpen}>
   <View style={{height:118}}>
    {list.cover?<PrivatePhoto path={list.cover.image.thumbnailPath} height={118}/>:<SpaceScene colors={colors} seed={list.id} kind={kind} height={118}/>}
    <View style={{position:'absolute',bottom:-18,left:16,width:52,height:52,borderRadius:16,borderWidth:1,borderColor:withAlpha(accent,.55),backgroundColor:withAlpha(c.surface,.95),alignItems:'center',justifyContent:'center',shadowColor:'#000',shadowOpacity:.25,shadowRadius:9,shadowOffset:{width:0,height:8}}}>{list.icon?<Text style={{fontSize:26.4,lineHeight:32}}>{list.icon}</Text>:<Text style={{fontSize:22,color:accent}}>✦</Text>}</View>
    {list.pinned?<View style={{position:'absolute',top:10,right:10,flexDirection:'row',alignItems:'center',gap:4,paddingVertical:3,paddingHorizontal:8,borderRadius:99,backgroundColor:c.surfaceRaised}}><Icon name="pin" size={11} color={ink}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:11,color:ink}}>Pinned</Text></View>:null}
   </View>
   <View style={{paddingTop:36,paddingLeft:22,paddingRight:18,gap:4}}>
    <Text style={{fontFamily:fonts.uiBold,fontSize:10.56,lineHeight:15.8,letterSpacing:1.2,textTransform:'uppercase',color:muted}}>{list.isTemplate?'Template':stat.trip?'Trip':list.preset==='scheduled'?'Routine':list.preset==='project'?'Space':'Checklist'}{pages>1?` · ${pages} pages`:''}</Text>
    <Text style={{fontFamily:fonts.editorialSemibold,fontSize:22,lineHeight:27.6,color:ink}}>{list.title}</Text>
    {list.description?<Text style={{fontFamily:fonts.ui,fontSize:13.44,lineHeight:18.8,color:muted}}>{list.description}</Text>:null}
   </View>
   {stat.next.length?<View style={{paddingTop:10,paddingLeft:22,paddingRight:18}}>
    {stat.next.map((t,i)=><View key={i} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:32,borderBottomWidth:i<stat.next.length-1||extra?1:0,borderColor:withAlpha(ink,.08)}}>
     {stat.asLines?<View style={{width:15,alignItems:'center'}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:accent}}/></View>:<View style={{width:15,height:15,borderRadius:8,borderWidth:1,borderColor:mixColor(accent,.7,ink)}}/>}
     <Text numberOfLines={1} style={{flex:1,fontFamily:fonts.ui,fontSize:14,color:ink}}>{t}</Text></View>)}
    {extra?<Text style={{paddingTop:4,fontFamily:fonts.ui,fontSize:12.2,color:muted}}>+{extra} more</Text>:null}
   </View>:stat.total?<Text style={{paddingTop:10,paddingLeft:22,fontFamily:fonts.ui,fontSize:13.4,color:muted}}>Everything here is done.</Text>
    :<Text style={{paddingTop:10,paddingLeft:22,paddingRight:18,fontFamily:fonts.ui,fontSize:12.5,color:muted}}>{stat.sectionNames.length?stat.sectionNames.slice(0,6).join(' · '):'Nothing here yet. Open it and type the first thing.'}</Text>}
   <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:12,paddingTop:12,paddingBottom:14,paddingLeft:22,paddingRight:18}}>
    {!list.isTemplate&&stat.total>0?<View style={{flexDirection:'row',alignItems:'center',gap:10}} accessibilityLabel={`${stat.done} of ${stat.total} done`}>
     <View style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}><Svg width={40} height={40} style={{position:'absolute'}}><Circle cx={20} cy={20} r={18} fill="rgba(255,255,255,.7)" stroke={withAlpha(ink,.1)} strokeWidth={2.5}/><Circle cx={20} cy={20} r={18} fill="none" stroke={accent} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={`${stat.pct/100*113} 113`} transform="rotate(-90 20 20)"/></Svg><Text style={{fontFamily:fonts.uiBold,fontSize:10.5,color:ink}}>{Math.round(stat.pct)}%</Text></View>
     <View><Text style={{fontFamily:fonts.uiBold,fontSize:12.2,color:muted}}>{stat.done}<Text style={{fontFamily:fonts.uiMedium,fontSize:8.5,color:muted}}>/{stat.total}</Text></Text><Text style={{fontFamily:fonts.uiBold,fontSize:10,letterSpacing:1,textTransform:'uppercase',color:muted}}>{stat.done===stat.total?'all done':'done'}</Text></View>
    </View>:null}
    <View style={{flex:1,flexDirection:'row',flexWrap:'wrap',gap:5,justifyContent:'flex-end'}}>{chips}</View>
   </View>
  </Pressable>
  <View style={{flexDirection:'row',alignItems:'center',borderTopWidth:1,borderColor:withAlpha(ink,.08),paddingTop:6,paddingBottom:8,paddingLeft:22,paddingRight:10}}>
   <Text style={{flex:1,fontFamily:fonts.ui,fontSize:11.5,color:muted}}>Updated {ago(list.updatedAt)}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={list.pinned?`Unpin ${list.title}`:`Pin ${list.title}`} accessibilityState={{selected:!!list.pinned}} onPress={onPin} hitSlop={8} style={{width:32,height:32,alignItems:'center',justifyContent:'center'}}><Icon name="pin" size={13} color={list.pinned?accent:muted}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={`More for ${list.title}`} onPress={onSettings} hitSlop={8} style={{width:32,height:32,alignItems:'center',justifyContent:'center'}}><Icon name="more" size={14} color={muted}/></Pressable>
  </View>
  <View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:6}}><LinearGradient colors={[accent,mixColor(accent,.45,c.secondary)]} style={{flex:1}}/></View>
 </View>;
}
