import React,{useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import type {SpaceTemplate,TemplateKind} from '@/lib/lists/templates';
import {Text} from '@native/components/Text';
import {Icon,IconTile} from '@native/components/Icon';
import {Sheet} from '@native/components/Screen';
import {MuseButton} from '@native/components/MusePrimitives';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {applySpaceTemplate,deleteSpaceTemplate,renameSpaceTemplate,saveSpaceTemplate,templateFits,useSpaces} from './spacesStore';

/** components/lists/SpacePieceTemplates.tsx: your own section and page templates. */
const plural=(n:number,one:string)=>`${n} ${one}${n===1?'':'s'}`;
export function templateSummary(t:SpaceTemplate){const p=t.payload,cards=p.blocks.filter(b=>b.kind==='card').length,other=p.blocks.filter(b=>b.kind!=='card'&&b.kind!=='checklist').length;
 return [t.kind==='page'&&p.pages.length>1?plural(p.pages.length-1,'subpage'):'',p.sections.length&&t.kind==='page'?plural(p.sections.length,'section'):'',cards?plural(cards,'card'):'',other?plural(other,'block'):'',p.items.length?plural(p.items.length,'checklist item'):''].filter(Boolean).join(' · ')||'Empty';}
const Mark=({t}:{t:Pick<SpaceTemplate,'kind'|'icon'>})=>t.icon&&!/^[a-z-]+$/.test(t.icon)?<Text style={{width:30,textAlign:'center',fontSize:21,lineHeight:27}}>{t.icon}</Text>:<IconTile name={t.kind==='page'?'page':'columns'} tone={t.kind==='page'?4:6} size={30}/>;
function Line({t,children}:{t:SpaceTemplate;children:React.ReactNode}){const {theme:{c}}=useTheme();return <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:10,padding:10,borderWidth:1,borderColor:c.border,borderRadius:14,backgroundColor:c.surfaceControl}}><Mark t={t}/><View style={{flex:1,minWidth:130}}><Text style={{fontFamily:fonts.uiBold,fontSize:14,color:c.text}}>{t.name}</Text><Text style={{fontFamily:fonts.ui,fontSize:12,color:c.muted}}>{t.kind==='page'?'Page':'Section'} · {templateSummary(t)}{t.filled?' · with content':''}</Text></View><View style={{flexDirection:'row',gap:6}}>{children}</View></View>;}

export function SavePieceTemplate({kind,sourceId,suggested,onClose}:{kind:TemplateKind;sourceId:string;suggested:string;onClose:()=>void}){
 const {theme:{c}}=useTheme(),s=useSpaces(),[name,setName]=useState(suggested),[filled,setFilled]=useState(false),[saved,setSaved]=useState(false),what=kind==='page'?'page':'section';
 const option=(on:boolean,title:string,detail:string,go:()=>void)=><Pressable accessibilityRole="radio" accessibilityState={{checked:on}} onPress={go} style={{gap:2,padding:12,borderRadius:14,borderWidth:1,borderColor:on?c.selectedBorder:c.border,backgroundColor:on?c.washSecondary:'transparent'}}><Text style={{fontFamily:fonts.uiBold,fontSize:14,color:c.text}}>{title}</Text><Text style={{fontFamily:fonts.ui,fontSize:12.5,lineHeight:17.5,color:c.muted}}>{detail}</Text></Pressable>;
 return <Sheet visible title={saved?'Template saved':`Save ${what} as a template`} onClose={onClose} onDone={saved?undefined:async()=>{if(await saveSpaceTemplate(kind,sourceId,name.trim()||suggested,filled))setSaved(true);}} doneLabel="Save template" doneDisabled={s.busy}>
  {saved?<><Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:21,color:c.text}}>“{name.trim()||suggested}” is saved. Use it from <Text style={{fontFamily:fonts.uiBold}}>+ Add → From a template</Text> on any page, in any space. Editing this {what} won’t change the template, and the template won’t change this {what}.</Text><MuseButton primary label="Done" onPress={onClose}/></>:<>
   <Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>Template name</Text><TextInput accessibilityLabel="Template name" value={name} maxLength={80} onChangeText={setName} placeholder={kind==='page'?'Gathering, Room plan, City day…':'Packing, Daily plan…'} placeholderTextColor={c.muted} style={{minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text}}/>
   <Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>What comes along</Text>
   {option(!filled,'Just the layout',`${kind==='page'?'Subpages, sections, ':'Its '}blocks, card fields, colours and gradients, with nothing filled in`,()=>setFilled(false))}
   {option(filled,'Everything as it is',`Also what’s written: notes, card details, checklist items${kind==='page'?', photos and covers':' and photos'}. Ticks start fresh.`,()=>setFilled(true))}
   <Text variant="meta" tone="muted">A template is a separate copy. Anything made from it is its own, too: nothing stays linked.</Text>{s.error?<Text variant="meta" tone="urgency">{s.error}</Text>:null}</>}
 </Sheet>;
}

/** + Add → From a template: pick a section or page template and where it goes. */
export function UsePieceTemplate({listId,pageId,canSubpage,today,onDone,onClose}:{listId:string;pageId:string|null;canSubpage:boolean;today:string;onDone:(made:{kind:TemplateKind;id:string})=>void;onClose:()=>void}){
 const {theme:{c}}=useTheme(),s=useSpaces(),[tab,setTab]=useState<'all'|TemplateKind>('all'),shown=s.spaceTemplates.filter(t=>(tab==='all'||t.kind===tab)&&(s.pagesReady||t.kind==='section'));
 const use=async(t:SpaceTemplate,under:string|null)=>{const id=await applySpaceTemplate(t.id,listId,under,today);if(id)onDone({kind:t.kind,id});};
 return <Sheet visible title="Add from a template" onClose={onClose}>
  {s.spaceTemplates.length?<MuseSegmented label="Show" value={tab} options={[{id:'all',label:'All'},{id:'section',label:'Sections'},{id:'page',label:'Pages'}]} onChange={setTab}/>:null}
  {shown.map(t=><Line key={t.id} t={t}>{t.kind==='section'?<MuseButton height={36} label="Add here" disabled={s.busy} onPress={()=>void use(t,pageId)}/>:<><MuseButton height={36} label="Add as page" disabled={s.busy||!templateFits(t,null)} onPress={()=>void use(t,null)}/>{canSubpage&&pageId?<MuseButton height={36} label="As subpage" disabled={s.busy||!templateFits(t,pageId)} onPress={()=>void use(t,pageId)}/>:null}</>}</Line>)}
  {!shown.length?<Text style={{fontFamily:fonts.ui,fontSize:14,lineHeight:21,color:c.muted}}><Text style={{fontFamily:fonts.uiBold,color:c.text}}>No {tab==='page'?'page':tab==='section'?'section':'section or page'} templates yet.</Text> Open any section’s or page’s ⋯ menu and choose Save as template. It’ll be here, in every space.</Text>:null}
  <Text variant="meta" tone="muted">Each one adds a fresh copy you can change freely. The template stays as it is.</Text>{s.error?<Text variant="meta" tone="urgency">{s.error}</Text>:null}
 </Sheet>;
}

/** The library's Templates tab: section and page templates, with rename and delete. */
export function PieceTemplateShelf(){
 const {theme:{c}}=useTheme(),s=useSpaces(),[renaming,setRenaming]=useState<{id:string;name:string}|null>(null),[confirm,setConfirm]=useState<SpaceTemplate|null>(null);if(!s.spaceTemplatesReady)return null;
 const mini=(icon:string,label:string,go:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={4} onPress={go} style={{width:36,height:36,alignItems:'center',justifyContent:'center'}}><Icon name={icon} size={15} color={c.muted}/></Pressable>;
 return <View style={{gap:8}}><Text accessibilityRole="header" style={{fontFamily:fonts.uiSemibold,fontSize:11.5,letterSpacing:1.4,textTransform:'uppercase',color:c.inkPrimary}}>Section & page templates</Text>
  {s.spaceTemplates.map(t=><Line key={t.id} t={t}>{mini('edit',`Rename ${t.name}`,()=>setRenaming({id:t.id,name:t.name}))}{mini('trash',`Delete ${t.name}`,()=>setConfirm(t))}</Line>)}
  {!s.spaceTemplates.length?<Text style={{fontFamily:fonts.ui,fontSize:13,lineHeight:19,color:c.muted}}>Save any section or page as a template from its ⋯ menu, then add it anywhere with + Add → From a template.</Text>:null}
  <Sheet popover visible={!!renaming} title="Rename template" onClose={()=>setRenaming(null)} doneDisabled={!renaming?.name.trim()||s.busy} onDone={async()=>{if(renaming&&await renameSpaceTemplate(renaming.id,renaming.name))setRenaming(null);}}>{renaming?<TextInput autoFocus accessibilityLabel="Name" value={renaming.name} maxLength={80} onChangeText={name=>setRenaming({...renaming,name})} style={{minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:16,color:c.text}}/>:null}</Sheet>
  <Sheet visible={!!confirm} title={`Delete “${confirm?.name??''}”?`} onClose={()=>setConfirm(null)}><Text style={{fontFamily:fonts.ui,fontSize:14.4,color:c.text}}>Anything you already made from it stays exactly as it is.</Text><View style={{flexDirection:'row',gap:8}}><MuseButton primary label="Delete template" disabled={s.busy} onPress={async()=>{if(confirm&&await deleteSpaceTemplate(confirm.id))setConfirm(null);}}/><MuseButton label="Keep it" onPress={()=>setConfirm(null)}/></View></Sheet>
 </View>;
}
