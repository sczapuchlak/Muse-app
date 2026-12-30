import React,{useEffect,useMemo,useState} from 'react';
import {Pressable,ScrollView,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {cardFromTemplate,presetOf,type CardData,type CardTemplate} from '@/lib/lists/blocks';
import {parseFields,searchStarters,starterCard,starterCategories,starters,type Starter} from '@/lib/lists/starters';
import {Text} from '@native/components/Text';
import {MuseButton} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {LookTile} from './SpaceCardTools';
import {FilterPill} from './MindspaceArchive';
import {SearchBox} from './SpaceWidgets';
import {useSpaces} from './spacesStore';

/** components/lists/CardLibrary.tsx: starter cards by category, search, favourites, My cards and Recent. Favourites stay on this device, as on the web. */
const FAV='muse.spaces.cardFavourites',RECENT='muse.spaces.cardRecent';
const read=async(k:string):Promise<string[]>=>{try{const v=JSON.parse(await AsyncStorage.getItem(k)??'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,40):[];}catch{return [];}};
const write=(k:string,v:string[])=>void AsyncStorage.setItem(k,JSON.stringify(v.slice(0,40))).catch(()=>{});
type Entry={key:string;name:string;detail:string;icon:string;tone:number;make:()=>CardData;starter?:Starter;mine?:CardTemplate};
const fromStarter=(s:Starter):Entry=>({key:s.id,name:s.name,detail:s.detail,icon:s.icon,tone:s.tone,make:()=>starterCard(s),starter:s});
const fromMine=(t:CardTemplate):Entry=>{const p=presetOf(t.preset);return {key:`mine:${t.id}`,name:t.name,detail:`${t.fields.length} field${t.fields.length===1?'':'s'}${t.parts?.length?` · ${t.parts.length} part${t.parts.length===1?'':'s'}`:''}`,icon:t.icon??p.icon,tone:p.tone,make:()=>cardFromTemplate(t),mine:t};};
const contents=(e:Entry)=>{if(e.mine)return [...e.mine.fields.map(f=>f.label),...(e.mine.parts??[]).map(p=>p.title||p.kind)].slice(0,8);const s=e.starter!,fields=s.fields!==undefined?parseFields(s.fields).map(f=>f.label):s.base?presetOf(s.base).fields.map(f=>f.label):[];
 return [...fields,...(s.parts??[]).map(p=>p.title||(p.kind==='text'?'Writing':p.kind==='table'?'Table':p.kind==='checklist'?'Checklist':'Photos'))].slice(0,8);};
type View_='Favourites'|'My cards'|'Recent'|(typeof starterCategories)[number];
export function SpaceCardLibrary({onPick,onManage}:{onPick:(card:CardData)=>void;onManage?:()=>void}){
 const {theme:{c}}=useTheme(),s=useSpaces(),[fav,setFav]=useState<string[]>([]),[recent,setRecent]=useState<string[]>([]),[view,setView]=useState<View_>('Travel'),[q,setQ]=useState(''),[sel,setSel]=useState<string|null>(null);
 useEffect(()=>{let live=true;void Promise.all([read(FAV),read(RECENT)]).then(([f,r])=>{if(!live)return;setFav(f);setRecent(r);if(f.length)setView('Favourites');});return()=>{live=false;};},[]);
 const mine=useMemo(()=>[...s.cardTemplates].sort((a,b)=>a.position-b.position||a.name.localeCompare(b.name)).map(fromMine),[s.cardTemplates]),byKey=useMemo(()=>new Map([...starters.map(fromStarter),...mine].map(e=>[e.key,e])),[mine]),known=(keys:string[])=>keys.map(k=>byKey.get(k)).filter((e):e is Entry=>!!e);
 const of=(v:View_)=>v==='Favourites'?known(fav):v==='Recent'?known(recent):v==='My cards'?mine:starters.filter(x=>x.cat===v).map(fromStarter),shown=q.trim()?[...searchStarters(q).map(fromStarter),...mine.filter(m=>m.name.toLowerCase().includes(q.trim().toLowerCase()))]:of(view),chosen=sel?byKey.get(sel):undefined;
 const insert=(e:Entry)=>{write(RECENT,[e.key,...recent.filter(k=>k!==e.key)].slice(0,12));onPick(e.make());},star=(k:string)=>{const next=fav.includes(k)?fav.filter(x=>x!==k):[k,...fav];setFav(next);write(FAV,next);};
 return <View style={{gap:8}}><SearchBox value={q} onChange={v=>{setQ(v);setSel(null);}} placeholder="Search cards: flight, budget, ritual…" label="Search starter cards"/>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>{(['Favourites','My cards','Recent',...starterCategories] as View_[]).map((v,i)=><FilterPill key={v} label={v} count={of(v).length} index={i} on={!q&&view===v} onPress={()=>{setQ('');setView(v);setSel(null);}}/>)}</ScrollView>
  {view==='My cards'&&!q&&mine.length&&onManage?<Text accessibilityRole="button" onPress={onManage} style={{alignSelf:'flex-end',fontFamily:fonts.uiSemibold,fontSize:13,color:c.link}}>Manage</Text>:null}
  {shown.map(e=>{const on=sel===e.key,has=on?contents(e):[];return <View key={e.key} style={{borderRadius:14,borderWidth:1,borderColor:on?c.selectedBorder:c.border,backgroundColor:on?c.washSecondary:'transparent'}}><View style={{flexDirection:'row',alignItems:'center'}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}. ${e.detail}`} accessibilityState={{expanded:on}} onPress={()=>setSel(on?null:e.key)} style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:10,minHeight:50,paddingLeft:10,paddingVertical:6}}><LookTile icon={e.icon==='none'?'sparkle':e.icon} tone={e.tone} size={30}/><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:13.8,color:c.text}}>{e.name}</Text><Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:11.8,color:c.muted}}>{e.detail}</Text></View></Pressable>
   <Pressable accessibilityRole="button" accessibilityState={{selected:fav.includes(e.key)}} accessibilityLabel={`${fav.includes(e.key)?'Remove':'Add'} ${e.name} ${fav.includes(e.key)?'from':'to'} favourites`} onPress={()=>star(e.key)} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:17,color:fav.includes(e.key)?c.primary:c.muted}}>{fav.includes(e.key)?'★':'☆'}</Text></Pressable></View>
   {on?<View style={{gap:8,paddingHorizontal:10,paddingBottom:10}}>{has.length?<Text style={{fontFamily:fonts.ui,fontSize:12.4,lineHeight:18,color:c.muted}}>{has.join(' · ')}</Text>:null}<MuseButton primary label="Add card" onPress={()=>insert(e)}/></View>:null}</View>;})}
  {!shown.length?<Text style={{fontFamily:fonts.ui,fontSize:13.4,lineHeight:19,color:c.muted}}>{q.trim()?'No cards match. Try another word, or start a blank card.':view==='Favourites'?'Tap ☆ on any card to keep it here.':view==='My cards'?'Cards you save with “Save as my card” appear here, in every space.':'Cards you add appear here.'}</Text>:null}
  {!chosen?<MuseButton label="Blank card" onPress={()=>insert(fromStarter(starters.find(x=>x.id==='custom')!))}/>:null}
 </View>;
}
