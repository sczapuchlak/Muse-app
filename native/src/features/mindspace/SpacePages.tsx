import React,{useMemo,useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {canMovePage,PAGE_DEPTH,pageDepth,pageTrail,pageTree,type ListAccent,type MuseList,type SpaceFolder,type SpacePage} from '@/lib/lists/model';
import {Text} from '@native/components/Text';
import {Icon,type IconName} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {tap} from '@native/components/Controls';
import {PaintPicker} from '@native/features/futurelog/marks';
import {useProfile} from '@native/data/session';
import {pageCountLabel,pagesHeading} from '@/lib/lists/display';
import {pickPrivatePhoto,PrivatePhoto} from './media';
import {spacePaint} from './paint';
import {OptionPills,skyGlow,SpaceHead,TileGrid,useColumns,ViewSwitch} from './SpaceHead';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {skyTheme,useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {SavePieceTemplate} from './SpaceTemplates';
import {addPage,deletePage,duplicatePage,movePage,movePageBy,pageDeletion,saveList,updatePage,useSpaces} from './spacesStore';

/** components/lists/SpacePages.tsx on the phone: crumbs, the tree folded into one "Pages" button, a page's hero and the subpage cards. */
export const homeTitle=(list:MuseList)=>list.homeTitle?.trim()||'Overview';
const plural=(n:number,one:string)=>`${n} ${one}${n===1?'':'s'}`;

export function SpaceCrumbs({list,folder,pages,pageId,onLibrary,onFolder,onPage}:{list:MuseList;folder:SpaceFolder|null;pages:SpacePage[];pageId:string|null;onLibrary:()=>void;onFolder:(id:string)=>void;onPage:(id:string|null)=>void}){
 const {theme}=useTheme(),c=skyTheme(theme).c,page=pages.find(p=>p.id===pageId),steps:{key:string;label:string;go?:()=>void}[]=[{key:'all',label:'Spaces',go:onLibrary},...(folder?[{key:folder.id,label:`${folder.icon?`${folder.icon} `:''}${folder.title}`,go:()=>onFolder(folder.id)}]:[]),{key:list.id,label:list.title,go:page?()=>onPage(null):undefined},...(page?pageTrail(pages,page.id).map(p=>({key:p.id,label:p.title,go:()=>onPage(p.id)})):[]),...(page?[{key:page.id,label:page.title}]:[])];
 return <View accessibilityLabel="Breadcrumb" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:6}}>{steps.map((x,i)=><View key={x.key} style={{flexDirection:'row',alignItems:'center',gap:6,maxWidth:'70%'}}>{i?<Text style={{fontSize:13,color:c.muted,...skyGlow(theme)}}>›</Text>:null}
  <Pressable accessibilityRole={x.go?'link':'text'} disabled={!x.go} onPress={x.go} hitSlop={{top:8,bottom:8,left:3,right:3}} style={{minHeight:30,justifyContent:'center',flexShrink:1}}><Text numberOfLines={1} style={{fontFamily:x.go?fonts.uiMedium:fonts.uiSemibold,fontSize:13,color:x.go?c.muted:c.text,...skyGlow(theme)}}>{x.label}</Text></Pressable></View>)}</View>;
}

/** The page tree in its folded form: "Pages · N", and which one is open. Press and hold a page to rename it (double-click on the web). */
export function PageTree({list,pages,pageId,onPage}:{list:MuseList;pages:SpacePage[];pageId:string|null;onPage:(id:string|null)=>void}){
 const {theme:{c}}=useTheme(),s=useSpaces(),rows=useMemo(()=>pageTree(pages,list.id),[pages,list.id]),[open,setOpen]=useState(false),[closed,setClosed]=useState<string[]>([]),[naming,setNaming]=useState<{id:string|null;text:string}|null>(null);
 const hidden=(p:SpacePage)=>{let cur=p.parentId;while(cur){if(closed.includes(cur))return true;cur=pages.find(x=>x.id===cur)?.parentId??null;}return false;};
 const add=async(parent:string|null)=>{const id=await addPage(list.id,parent,'Untitled page');if(id){setOpen(false);onPage(id);}};
 const named=()=>{const n=naming;setNaming(null);if(!n)return;const t=n.text.trim();if(n.id)void updatePage(n.id,{title:t||'Untitled page'});else void saveList({...list,homeTitle:t||null,updatedAt:new Date().toISOString()});};
 const row=(id:string|null,title:string,icon:string|null,depth:number,kids:boolean,priv?:boolean)=>{const on=pageId===id,shut=!!id&&closed.includes(id);return <View key={id??'home'} style={{flexDirection:'row',alignItems:'center',paddingLeft:Math.max(0,depth-1)*14}}>
  {kids?<Pressable accessibilityRole="button" accessibilityLabel={`${shut?'Expand':'Collapse'} ${title}`} hitSlop={6} onPress={()=>setClosed(x=>shut?x.filter(y=>y!==id):[...x,id!])} style={{width:22,height:40,alignItems:'center',justifyContent:'center'}}><View style={{transform:[{rotate:shut?'-90deg':'0deg'}]}}><Icon name="chevron" size={12} color={c.muted}/></View></Pressable>:<View style={{width:22}}/>}
  {naming&&naming.id===id?<TextInput autoFocus accessibilityLabel="Page name" value={naming.text} maxLength={id?120:80} returnKeyType="done" onChangeText={text=>setNaming({id,text})} onBlur={named} onSubmitEditing={named} style={{flex:1,minHeight:40,paddingHorizontal:8,borderRadius:10,borderWidth:1,borderColor:c.selectedBorder,fontFamily:fonts.ui,fontSize:14.4,color:c.text}}/>
   :<Pressable accessibilityRole="button" accessibilityState={{selected:on}} accessibilityHint="Press and hold to rename" onPress={()=>{setOpen(false);onPage(id);}} onLongPress={()=>{if(id||list.homeTitle!==undefined)setNaming({id,text:title});}} style={({pressed})=>({flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:8,minHeight:40,paddingHorizontal:8,borderRadius:10,borderWidth:1,borderColor:on?c.selectedBorder:'transparent',backgroundColor:on||pressed?c.washSecondary:'transparent'})}>{icon?<Text style={{fontSize:15}}>{icon}</Text>:<Icon name={id?'page':'home'} size={14} color={c.muted}/>}<Text numberOfLines={1} style={{flex:1,fontFamily:on?fonts.uiSemibold:fonts.uiMedium,fontSize:14.4,color:c.text}}>{title}</Text>{priv?<Icon name="eye-off" size={12} color={c.muted}/>:null}</Pressable>}
  {id&&depth<PAGE_DEPTH?<Pressable accessibilityRole="button" accessibilityLabel={`Add a subpage to ${title}`} disabled={s.busy} onPress={()=>void add(id)} style={{width:36,height:40,alignItems:'center',justifyContent:'center'}}><Icon name="plus" size={13} color={c.muted}/></Pressable>:null}</View>;};
 const current=pages.find(p=>p.id===pageId);
 return <View style={{borderWidth:1,borderColor:c.border,borderRadius:16,backgroundColor:mixColor(c.surface,.88),overflow:'hidden'}}>
  <Pressable accessibilityRole="button" accessibilityLabel={`${current?.title??homeTitle(list)}, ${pageCountLabel(rows.length)}. Choose a page`} accessibilityState={{expanded:open}} onPress={()=>{tap();setOpen(!open);}} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:46,paddingHorizontal:14}}><Icon name="layers" size={18} color={c.cardMuted}/><Text numberOfLines={1} style={{flexShrink:1,fontFamily:fonts.uiSemibold,fontSize:15,color:c.cardInk}}>{current?.title??homeTitle(list)}</Text><View style={{transform:[{rotate:open?'180deg':'0deg'}]}}><Icon name="chevron" size={14} color={c.cardMuted}/></View><View style={{flex:1}}/><Text style={{fontFamily:fonts.ui,fontSize:13.4,color:c.cardMuted}}>{pageCountLabel(rows.length)}</Text></Pressable>
  {open?<View style={{padding:8,paddingTop:2,gap:2,borderTopWidth:1,borderColor:c.divider}}>{row(null,homeTitle(list),list.icon,0,false)}{rows.filter(x=>!hidden(x.page)).map(({page:p,depth})=>row(p.id,p.title,p.icon,depth,pages.some(x=>x.parentId===p.id),p.shareHidden))}
   <Pressable accessibilityRole="button" disabled={s.busy} onPress={()=>void add(null)} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:42,paddingLeft:30}}><Icon name="plus" size={13} color={c.link}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.6,color:c.link}}>Add page</Text></Pressable></View>:null}
 </View>;
}

/** A page's own header: icon, name, a line about it, and its options. */
export function PageHero({list,pages,page,accent,today,onPage,onShare}:{list:MuseList;pages:SpacePage[];page:SpacePage;accent:string;today:string;onPage:(id:string|null)=>void;onShare?:()=>void}){
 const {theme}=useTheme(),c=theme.c,s=useSpaces(),[editing,setEditing]=useState<{title:string;description:string}|null>(null),[moving,setMoving]=useState(false),[target,setTarget]=useState<string|null>(page.parentId),[confirm,setConfirm]=useState(false),[saving,setSaving]=useState(false),[looking,setLooking]=useState(false),profile=useProfile(),[photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState('');
 const depth=pageDepth(pages,page.id),kids=pages.filter(p=>p.parentId===page.id).length,sibs=pages.filter(p=>p.parentId===page.parentId).sort((a,b)=>a.position-b.position),at=sibs.findIndex(p=>p.id===page.id),edit=()=>setEditing({title:page.title,description:page.description??''});
 const n=confirm?pageDeletion(page.id):null,gone=n?[n.pages>1?plural(n.pages-1,'subpage'):'',n.sections?plural(n.sections,'section'):'',n.blocks?plural(n.blocks,'block'):'',n.items?plural(n.items,'item'):''].filter(Boolean):[];
 const options=[{id:null as string|null,title:`Top level of ${list.title}`,depth:0},...pageTree(pages,list.id).map(({page:p,depth:d})=>({id:p.id as string|null,title:p.title,depth:d}))].filter(o=>o.id!==page.id&&canMovePage(pages,page.id,o.id));
 const input={paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text} as const;
 const photo=async()=>{setPhotoBusy(true);setPhotoError('');try{const image=await pickPrivatePhoto(profile.id,page.id);if(image)await updatePage(page.id,{cover:{image,focus:50}});}catch(e){setPhotoError(e instanceof Error?e.message:'Photo could not be added.');}finally{setPhotoBusy(false);}};
 return <><SpaceHead accent={page.paint?spacePaint(theme,'primary',page.paint)[0]:accent} art={page.cover?<View pointerEvents="none" style={{position:'absolute',top:0,right:0,bottom:0,left:0}}><PrivatePhoto backdrop path={page.cover.image.path} focus={page.cover.focus}/></View>:undefined} icon={page.icon} glyph="page" iconLabel="Page icon" onIcon={icon=>void updatePage(page.id,{icon})} title={page.title} description={page.description} placeholder="Add a date or a line about this page" onEdit={edit} menuLabel={page.title} menu={[
   ...(depth<PAGE_DEPTH?[{id:'sub',icon:'plus' as IconName,label:'Add a subpage',onSelect:()=>void addPage(list.id,page.id,'Untitled page').then(id=>{if(id)onPage(id);})}]:[]),{id:'edit',icon:'edit',label:'Rename',onSelect:edit},
   ...(page.icon?[{id:'noicon',icon:'close' as IconName,label:'Remove icon',onSelect:()=>void updatePage(page.id,{icon:null})}]:[]),
   {id:'look',icon:'themes',label:'Colour and photo…',onSelect:()=>setLooking(true)},
   ...(at>0?[{id:'up',icon:'arrow' as IconName,iconRotate:-90,label:'Move up',onSelect:()=>void movePageBy(page.id,-1)}]:[]),...(at<sibs.length-1?[{id:'down',icon:'arrow' as IconName,iconRotate:90,label:'Move down',onSelect:()=>void movePageBy(page.id,1)}]:[]),
   {id:'move',icon:'layers',label:'Move to…',onSelect:()=>{setTarget(page.parentId);setMoving(true);}},{id:'dup',icon:'columns',label:'Duplicate page',onSelect:()=>void duplicatePage(page.id,today).then(id=>{if(id)onPage(id);})},
   ...(onShare?[{id:'share',icon:'share' as IconName,label:'Share this page…',onSelect:onShare}]:[]),...(s.spaceTemplatesReady?[{id:'tpl',icon:'bookmark' as IconName,label:'Save as template…',onSelect:()=>setSaving(true)}]:[]),{id:'del',icon:'trash',label:'Delete page…',onSelect:()=>setConfirm(true)}]}/>
  <Sheet visible={looking} title={`Look of “${page.title}”`} onClose={()=>setLooking(false)}><View style={{gap:10}}>
   <PaintPicker label="Colour" value={page.paint??{kind:'solid',color:'primary'}} onChange={p=>void updatePage(page.id,{paint:p??null})}/>
   {page.paint?<MuseButton height={36} label="Automatic colour" onPress={()=>void updatePage(page.id,{paint:null})} style={{alignSelf:'flex-start'}}/>:null}
   {page.cover?<OptionPills label="Photo framing" options={[{id:'0',label:'Top'},{id:'50',label:'Middle'},{id:'100',label:'Bottom'}] as const} value={String(page.cover.focus) as '50'} onPick={v=>void updatePage(page.id,{cover:{...page.cover!,focus:Number(v)}})}/>:null}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><MuseButton label={photoBusy?'Adding…':page.cover?'Change photo':'Add a photo'} disabled={photoBusy} onPress={()=>void photo()}/>{page.cover?<MuseButton label="Remove photo" onPress={()=>void updatePage(page.id,{cover:null})}/>:null}</View>
   {photoError?<Text variant="meta" tone="urgency">{photoError}</Text>:null}<MuseButton primary label="Done" onPress={()=>setLooking(false)}/></View></Sheet>
  <Sheet popover visible={!!editing} title="Page" onClose={()=>setEditing(null)} doneDisabled={s.busy} onDone={async()=>{if(editing&&await updatePage(page.id,{title:editing.title.trim()||'Untitled page',description:editing.description.trim()||null}))setEditing(null);}}>{editing?<><TextInput autoFocus accessibilityLabel="Page name" value={editing.title} maxLength={120} selectTextOnFocus={editing.title==='Untitled page'} onChangeText={title=>setEditing({...editing,title})} style={[input,{minHeight:46}]}/><TextInput multiline accessibilityLabel="Page description" value={editing.description} maxLength={500} placeholder="Add a line about this page" placeholderTextColor={c.muted} onChangeText={description=>setEditing({...editing,description})} style={[input,{minHeight:76,paddingVertical:10,textAlignVertical:'top'}]}/></>:null}</Sheet>
  <Sheet visible={moving} title={`Move “${page.title}”`} onClose={()=>setMoving(false)} doneLabel="Move here" doneDisabled={target===page.parentId||s.busy} onDone={async()=>{if(await movePage(page.id,target,9999))setMoving(false);}}><Text variant="meta" tone="muted">Choose where it goes. Its subpages come with it.</Text>
   <View accessibilityRole="radiogroup" style={{gap:4}}>{options.map(o=><Pressable key={o.id??'top'} accessibilityRole="radio" accessibilityState={{checked:target===o.id}} onPress={()=>setTarget(o.id)} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,paddingRight:10,paddingLeft:10+o.depth*16,borderRadius:12,borderWidth:1,borderColor:target===o.id?c.selectedBorder:'transparent',backgroundColor:target===o.id?c.washSecondary:'transparent'}}><Icon name={o.id?'page':'layers'} size={14} color={c.muted}/><Text numberOfLines={1} style={{flex:1,fontFamily:fonts.uiMedium,fontSize:14.4,color:c.text}}>{o.title}</Text></Pressable>)}</View></Sheet>
  <Sheet visible={confirm} title={`Delete “${page.title}”?`} onClose={()=>setConfirm(false)}><Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:22,color:c.text}}>{gone.length?`This permanently deletes the page and everything on it: ${gone.join(', ')}.`:'This page is empty, so nothing else goes with it.'} The rest of the space stays as it is.</Text><View style={{flexDirection:'row',gap:8}}><MuseButton primary label="Delete page" disabled={s.busy} onPress={async()=>{const parent=page.parentId;if(await deletePage(page.id)){setConfirm(false);onPage(parent);}}}/><MuseButton label="Keep it" onPress={()=>setConfirm(false)}/></View></Sheet>
  {saving?<SavePieceTemplate kind="page" sourceId={page.id} suggested={page.title} onClose={()=>setSaving(false)}/>:null}
 </>;
}

/** Without a colour of its own, a page takes the next one round, so neighbours never look alike. */
const TONES:ListAccent[]=['primary','warm','info','secondary','pop'];
/**
 * The pages below this one, in their own area under its header: Grid (two across), List or Compact, the space's own
 * choice. Each wears its own icon, colour or photo, never the space's header art. Tap the heading to put it in your words.
 */
export function SubpageCards({list,pages,parentId,onPage}:{list:MuseList;pages:SpacePage[];parentId:string|null;onPage:(id:string)=>void}){
 const {theme}=useTheme(),c=theme.c,view=list.pageView??'grid',cols=useColumns(view),[q,setQ]=useState(''),[naming,setNaming]=useState<string|null>(null),kids=pages.filter(p=>p.listId===list.id&&p.parentId===parentId).sort((a,b)=>a.position-b.position);if(!kids.length)return null;
 const many=kids.length>12,words=q.trim().toLowerCase(),shown=many&&words?kids.filter(p=>`${p.title} ${p.description??''}`.toLowerCase().includes(words)):kids,title=pagesHeading(parentId?{title:''}:list,kids),canName=!parentId&&list.pagesTitle!==undefined,save=(patch:Partial<MuseList>)=>void saveList({...list,...patch,updatedAt:new Date().toISOString()});
 const named=()=>{const t=naming?.trim();setNaming(null);if(t!==undefined&&t!==title)save({pagesTitle:t||null});},head={flex:1,fontFamily:fonts.editorialItalic,fontSize:22.4,lineHeight:27,color:skyTheme(theme).c.text,...skyGlow(theme)} as const;
 const tile=(p:SpacePage)=>{const n=pages.filter(x=>x.parentId===p.id).length,line=p.description||(n?plural(n,'subpage'):''),tone=spacePaint(theme,TONES[kids.indexOf(p)%TONES.length],p.paint),compact=view==='compact',row=view==='list',size=compact?32:38;
  return <LinearGradient key={p.id} colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{...theme.lift, flex:1,borderRadius:compact||row?15:18,padding:1}}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${p.title}${line?`, ${line}`:''}`} onPress={()=>{tap();onPage(p.id);}} style={({pressed})=>({flex:1,flexDirection:compact?'column':'row',alignItems:'center',justifyContent:compact?'center':'flex-start',gap:compact?6:10,minHeight:row?54:82,padding:row?7:compact?8:11,borderRadius:compact||row?14:17,overflow:'hidden',backgroundColor:mixColor(tone[0],pressed?.2:.1,c.surface)})}>
   <View style={{width:size,height:size,borderRadius:size*.32,overflow:'hidden',alignItems:'center',justifyContent:'center'}}><LinearGradient colors={p.paint?tone:[tone[0],tone[0]]} start={{x:0,y:0}} end={{x:1,y:1}} style={{position:'absolute',top:0,right:0,bottom:0,left:0}}/>{p.cover?<PrivatePhoto backdrop path={p.cover.image.thumbnailPath} focus={p.cover.focus}/>:p.icon?<Text style={{fontSize:size*.55,lineHeight:size*.7}}>{p.icon}</Text>:<Icon name="page" size={size*.46} color="#fff"/>}</View>
   <View style={compact?{alignSelf:'stretch'}:{flex:1,minWidth:0,gap:2}}><Text numberOfLines={row?1:compact?2:3} style={{fontFamily:compact?fonts.uiSemibold:fonts.editorial,fontSize:compact?12.5:16,lineHeight:compact?15.6:19.5,textAlign:compact?'center':'left',color:c.cardInk}}>{p.title}</Text>{line&&!compact?<Text numberOfLines={row?1:2} style={{fontFamily:fonts.ui,fontSize:12.8,lineHeight:16.6,color:c.cardMuted}}>{line}</Text>:null}</View>
   {row?<View style={{transform:[{rotate:'-90deg'}],marginRight:6}}><Icon name="chevron" size={13} color={c.cardMuted}/></View>:null}
  </Pressable></LinearGradient>;};
 return <View accessibilityLabel={title} style={{gap:10}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:10}}>{naming!==null?<TextInput autoFocus accessibilityLabel="Heading for these pages" value={naming} maxLength={60} placeholder="Pages" placeholderTextColor={c.muted} returnKeyType="done" onChangeText={setNaming} onSubmitEditing={named} onBlur={named} style={[head,{color:c.text,textShadowRadius:0,lineHeight:undefined,minHeight:42,paddingHorizontal:10,borderRadius:10,borderWidth:1,borderColor:c.selectedBorder,backgroundColor:c.surfaceControl}]}/>
    :canName?<Pressable accessibilityRole="button" accessibilityLabel={`${title}. Rename this heading`} onPress={()=>setNaming(title)} style={{flex:1,minHeight:40,justifyContent:'center'}}><Text accessibilityRole="header" numberOfLines={1} style={[head,{flex:undefined}]}>{title}</Text></Pressable>:<Text accessibilityRole="header" style={head}>{title}</Text>}
   {list.pageView!==undefined?<ViewSwitch label="Show pages as" value={view} onChange={v=>save({pageView:v==='grid'?null:v})}/>:null}</View>
  {many?<View style={{flexDirection:'row',alignItems:'center',gap:8,height:42,paddingHorizontal:12,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl}}><Icon name="search" size={14} color={c.muted}/><TextInput accessibilityLabel="Find a page" value={q} onChangeText={setQ} placeholder={`Find in ${kids.length} pages`} placeholderTextColor={c.muted} clearButtonMode="while-editing" style={{flex:1,height:40,fontFamily:fonts.ui,fontSize:14,color:c.text}}/></View>:null}
  <TileGrid cols={cols} gap={view==='grid'?10:8} fill={view==='grid'&&cols===2}>{shown.map(tile)}</TileGrid>
  {many&&!shown.length?<Text variant="meta" tone="muted">No page matches.</Text>:null}
 </View>;
}
