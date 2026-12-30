import React,{useEffect,useMemo,useState} from 'react';
import {Linking,Pressable,Share,View} from 'react-native';
import {isDone,pageSubtree,pageTree,type MuseList} from '@/lib/lists/model';
import {shareSnapshot} from '@/lib/lists/share';
import {allThemes} from '@/lib/themes';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {ChoiceMenu,MuseButton} from '@native/components/MusePrimitives';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {PREVIEW} from '@native/data/preview';
import {webAuthHeaders,webOrigin} from '@native/lib/supabase';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {updatePage,useSpaces} from './spacesStore';

type Link={id:string;pageId:string|null;includeSubpages:boolean;theme:string|null;showCosts:boolean;createdAt:string;lastViewedAt:string|null;url:string|null};
const when=(iso:string)=>new Date(iso).toLocaleDateString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
async function call(path:string,init?:{method:string;body?:string}){
 if(PREVIEW)throw Error('Sample mode can’t make real links.');
 const headers=await webAuthHeaders(!!init?.body);if(!headers)throw Error('Sign in again to share this.');
 const r=await fetch(`${webOrigin}/api/spaces/share${path}`,{...init,headers,credentials:'omit'}).catch(()=>null),body=await r?.json().catch(()=>null);
 if(!r?.ok)throw Error(body?.error??'Muse couldn’t reach your links. Please try again.');return body;
}

/** components/lists/ShareDialog.tsx: a read-only link to a space or one page. It says what stays private before anything is shared. */
export function ShareDialog({list,pageId,today,onClose}:{list:MuseList;pageId:string|null;today:string;onClose:()=>void}){
 const s=useSpaces(),{theme}=useTheme(),c=theme.c,tree=useMemo(()=>pageTree(s.pages,list.id),[s.pages,list.id]),page=s.pages.find(p=>p.id===pageId);
 const under=useMemo(()=>{if(!pageId)return [];const ids=pageSubtree(s.pages,pageId),top=tree.find(x=>x.page.id===pageId)?.depth??0;return tree.filter(x=>x.page.id!==pageId&&ids.has(x.page.id)).map(x=>({...x,depth:x.depth-top}));},[s.pages,tree,pageId]);
 const [whole,setWhole]=useState(!page),[subpages,setSubpages]=useState(true),[costs,setCosts]=useState(false),[look,setLook]=useState<string>(allThemes.some(t=>t.id===theme.id)?theme.id:allThemes[0].id),[links,setLinks]=useState<Link[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[ending,setEnding]=useState<string|null>(null);
 useEffect(()=>{let live=true;call(`?list=${list.id}`).then(r=>{if(live)setLinks(r.links);},(e:Error)=>{if(live){setLinks([]);setError(e.message);}});return()=>{live=false;};},[list.id]);
 const choices=whole?tree:under;
 // The very same filter the server uses, run here to say what a visitor would and wouldn't get.
 const preview=useMemo(()=>shareSnapshot({list,pages:s.pages.filter(p=>p.listId===list.id),sections:s.sections,blocks:s.blocks,items:s.items,done:i=>isDone(i,s.events,today)},{pageId:whole?null:pageId,includeSubpages:subpages,showCosts:costs},{photo:p=>p}),[list,s,whole,pageId,subpages,costs,today]);
 const w=preview?.withheld,kept=w?[w.privateFields.length?`Private details: ${w.privateFields.slice(0,6).join(', ')}${w.privateFields.length>6?'…':''}`:'',w.costs?'Costs and budgets':'',w.notes?'Notes inside checklist items':'',w.mirrors?`${w.mirrors} ${w.mirrors===1?'card':'cards'} mirrored from somewhere that isn’t shared`:'',whole&&w.pages.length?`Pages left out: ${w.pages.slice(0,4).join(', ')}${w.pages.length>4?'…':''}`:''].filter(Boolean):[];
 const send=(url:string)=>void Share.share({url}).catch(()=>{});
 const make=async()=>{setBusy(true);setError('');try{const {link}=await call('',{method:'POST',body:JSON.stringify({listId:list.id,pageId:whole?null:pageId,includeSubpages:subpages,theme:look,showCosts:costs})});setLinks(x=>[link,...(x??[])]);}catch(e){setError((e as Error).message);}setBusy(false);};
 const end=async(id:string)=>{setError('');try{await call(`?id=${id}`,{method:'DELETE'});setLinks(x=>(x??[]).filter(l=>l.id!==id));}catch(e){setError((e as Error).message);}setEnding(null);};
 const nameOf=(l:Link)=>l.pageId?s.pages.find(p=>p.id===l.pageId)?.title??'A page':`All of ${list.title}`;
 const check=(key:string,on:boolean,text:string,go:()=>void,indent=0)=><Pressable key={key} accessibilityRole="checkbox" accessibilityState={{checked:on}} disabled={s.busy} onPress={go} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:38,paddingLeft:indent}}><View style={{width:20,height:20,borderRadius:6,borderWidth:1.5,borderColor:on?c.primary:c.muted,backgroundColor:on?c.primary:'transparent',alignItems:'center',justifyContent:'center'}}>{on?<Icon name="check" size={12} color="#fff" strokeWidth={2.6}/>:null}</View><Text style={{flex:1,fontFamily:fonts.ui,fontSize:14.4,color:c.text}}>{text}</Text></Pressable>;
 const small=(t:string)=><Text style={{fontFamily:fonts.ui,fontSize:12.4,lineHeight:17.5,color:c.muted}}>{t}</Text>,textButton=(t:string,go:()=>void)=><Pressable accessibilityRole="button" hitSlop={8} onPress={go}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.2,color:c.link}}>{t}</Text></Pressable>;
 return <Sheet visible title="Share a read-only link" onClose={onClose}>
  {small('Anyone with the link can look, without an account. Nobody can change anything, and it always shows the current version.')}
  {page?<MuseSegmented label="What to share" value={whole?'all':'page'} options={[{id:'page',label:'This page'},{id:'all',label:'The whole space'}]} onChange={v=>setWhole(v==='all')}/>:null}
  {choices.length?check('sub',subpages,`Include ${whole?'its pages':'its subpages'}`,()=>setSubpages(!subpages)):null}
  {subpages&&choices.length?<View style={{padding:10,borderRadius:14,borderWidth:1,borderColor:c.border}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:12.6,color:c.text}}>Pages in every link to this space</Text>{choices.map(({page:p,depth})=>check(p.id,!p.shareHidden,p.title,()=>void updatePage(p.id,{shareHidden:!p.shareHidden}),(depth-1)*16))}{small('A page left out takes its subpages with it. Pages you add or move in later start left out until you tick them here.')}</View>:null}
  {check('costs',costs,'Show costs and budgets',()=>setCosts(!costs))}
  <View style={{gap:4}}>{small('Theme visitors see')}<ChoiceMenu variant="tool" label="Theme visitors see" value={look} options={allThemes.map(t=>({id:t.id as string,label:t.name}))} onSelect={setLook}/></View>
  <View style={{gap:5,padding:12,borderRadius:14,backgroundColor:c.surfaceControl}}>{!preview?small('This page is left out of shared links, or sits under one that is. Choose the whole space above to include it.'):<><View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="eye-off" size={14} color={c.text}/><Text style={{fontFamily:fonts.uiBold,fontSize:13.6,color:c.text}}>Stays private</Text></View>{kept.length?kept.map(k=><Text key={k} style={{fontFamily:fonts.ui,fontSize:13,lineHeight:18,color:c.text}}>• {k}</Text>):<Text style={{fontFamily:fonts.ui,fontSize:13,lineHeight:18,color:c.text}}>Nothing here is marked private, so everything {whole?'in this space':'on this page'} will show.</Text>}{small('Muse can’t tell what’s private inside notes and free text, so give those a quick read.')}</>}</View>
  <MuseButton primary label={busy?'Making your link…':'Make a link'} disabled={busy||!preview||s.busy} onPress={()=>void make()}/>
  {error?<Text variant="meta" tone="urgency" accessibilityRole="alert">{error}</Text>:null}
  {links?.length?<View style={{gap:8}}><Text accessibilityRole="header" style={{fontFamily:fonts.editorialSemibold,fontSize:17,color:c.text}}>Links that are on</Text>{links.map(l=><View key={l.id} style={{gap:8,padding:12,borderRadius:14,borderWidth:1,borderColor:c.border}}><View><Text style={{fontFamily:fonts.uiBold,fontSize:14,color:c.text}}>{nameOf(l)}</Text>{small(`Made ${when(l.createdAt)} · ${l.lastViewedAt?`last opened ${when(l.lastViewedAt)}`:'not opened yet'}${l.showCosts?' · shows costs':''}`)}</View>
   {ending===l.id?<>{small('Anyone using it loses access now. It can’t be turned back on.')}<View style={{flexDirection:'row',alignItems:'center',gap:14}}><MuseButton height={36} label="Turn it off" onPress={()=>void end(l.id)}/>{textButton('Keep it on',()=>setEnding(null))}</View></>
    :<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:14}}>{l.url?<><MuseButton height={36} label="Copy or send link" onPress={()=>send(l.url!)}/>{textButton('See what they see',()=>void Linking.openURL(l.url!))}</>:small('This link still works, but can’t be shown again. Turn it off and make a new one to copy it.')}{textButton('Turn off…',()=>setEnding(l.id))}</View>}</View>)}</View>:null}
 </Sheet>;
}
