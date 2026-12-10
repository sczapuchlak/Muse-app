import React,{useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {listAccents,type ListField,type MuseList} from '@/lib/lists/model';
import {LIMITS} from '@/lib/lists/model';
import {Sheet} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {DateField} from '@native/components/DateField';
import {PaintPicker} from '@native/features/futurelog/marks';
import {useAtlas} from '@native/features/envision/atlas/store';
import {useProfile} from '@native/data/session';
import {useTheme} from '@native/theme/ThemeProvider';
import {accentColor} from '@native/theme/accent';
import {fonts} from '@native/theme/tokens';
import {pickPrivatePhoto,PrivatePhoto} from './media';
import {copyList,deleteList,moveList,resetChecklist,saveList,useSpaces} from './spacesStore';

/**
 * ListSettings in components/lists/ListView.tsx, opened from the hero's settings button as Production's
 * GlassPopover "Space settings": cover photo, section tiles, colour, dates, fields, show elsewhere, the aspiration it
 * supports, then the plain action list (reset, duplicate, save as template, archive, delete…). Changes save as you go.
 */
export function SpaceSettings({list,today,visible,onClose,onDetails,onTemplates}:{list:MuseList;today:string;visible:boolean;onClose:()=>void;/** name, icon and description (edited inline on the web) */onDetails:()=>void;onTemplates:()=>void}){
 const {theme}=useTheme(),c=theme.c,s=useSpaces(),profile=useProfile(),atlas=useAtlas();
 const [field,setField]=useState({name:'',type:'text' as ListField['type'],options:''}),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const ready=s.loaded&&!s.error&&!s.busy;
 const update=(patch:Partial<MuseList>)=>void saveList({...list,...patch,updatedAt:new Date().toISOString()});
 const label=(t:string)=><Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted,marginBottom:-2}}>{t}</Text>;
 const check=(on:boolean,text:string,onPress:()=>void,disabled?:boolean)=><Pressable accessibilityRole="checkbox" accessibilityState={{checked:on,disabled}} disabled={disabled} onPress={onPress} style={{flexDirection:'row',alignItems:'flex-start',gap:10,minHeight:32,paddingVertical:4,opacity:disabled?.5:1}}>
  <View style={{width:18,height:18,marginTop:2,borderRadius:4,borderWidth:1.5,borderColor:on?c.primary:mixColor(c.text,.35),backgroundColor:on?c.primary:'transparent',alignItems:'center',justifyContent:'center'}}>{on?<Icon name="check" size={12} color="#fff" strokeWidth={2.6}/>:null}</View>
  <Text style={{flex:1,fontFamily:fonts.ui,fontSize:14.72,lineHeight:21,color:c.text}}>{text}</Text></Pressable>;
 const row=(text:string,onPress:()=>void,danger?:boolean)=><Pressable key={text} accessibilityRole="button" disabled={!ready} onPress={onPress} style={({pressed})=>({minHeight:36,justifyContent:'center',paddingVertical:8,paddingHorizontal:10,borderRadius:8,backgroundColor:pressed?c.washSecondary:'transparent',opacity:ready?1:.5})}><Text style={{fontFamily:fonts.ui,fontSize:13.6,color:danger?c.urgency:c.text}}>{text}</Text></Pressable>;
 const addField=()=>{const name=field.name.trim();if(!name||list.fields.length>=LIMITS.fields)return;
  const id=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'field',unique=list.fields.some(f=>f.id===id)?`${id}-${list.fields.length+1}`:id;
  const def:ListField={id:unique,name:name.slice(0,40),type:field.type,...(field.type==='select'?{options:field.options.split(',').map(o=>o.trim()).filter(Boolean).slice(0,20)}:{})};
  update({fields:[...list.fields,def]});setField({name:'',type:'text',options:''});};
 const cover=async()=>{setBusy(true);setError('');try{const image=await pickPrivatePhoto(profile.id,list.id);if(image)update({cover:{image,focus:list.cover?.focus??50}});}catch(e){setError(e instanceof Error?e.message:'Photo could not be added.');}finally{setBusy(false);}};
 const ghost=(icon:string,text:string,onPress:()=>void,disabled:boolean)=><MuseButton key={text} accessibilityLabel={text} disabled={disabled} onPress={onPress} style={{alignSelf:'flex-start'}}><Icon name={icon} size={14} color={c.text}/><Text style={{fontFamily:fonts.uiMedium,fontSize:12.8,color:c.text}}>{text}</Text></MuseButton>;
 const input={minHeight:38,paddingHorizontal:10,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:13.6,color:c.text} as const;

 return <>
  <Sheet popover visible={visible&&!confirm} title="Space settings" onClose={onClose}>
   <View style={{gap:8}}>
    <MuseButton label="Name, icon and description" onPress={()=>{onClose();onDetails();}}/>
    {list.cover!==undefined?<View style={{gap:8}}>{label('Cover photo')}
     {list.cover?<><View style={{borderRadius:12,overflow:'hidden'}}><PrivatePhoto path={list.cover.image.path} height={96}/></View>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{fontFamily:fonts.ui,fontSize:11.84,color:c.muted}}>Framing</Text>
       {[['Top',0],['Middle',50],['Bottom',100]].map(([t,v])=><MuseButton key={t} label={t as string} selected={list.cover!.focus===v} height={32} onPress={()=>update({cover:{...list.cover!,focus:v as number}})}/>)}</View>
      <View style={{flexDirection:'row',gap:8}}>{ghost('photo',busy?'Adding…':'Change',()=>void cover(),busy||!ready)}{ghost('close','Remove',()=>update({cover:null}),!ready)}</View></>
     :ghost('photo',busy?'Adding…':'Add a cover photo',()=>void cover(),busy||!ready)}
     {error?<Text variant="meta" tone="urgency">{error}</Text>:null}</View>:null}
    {list.sectionTiles!==undefined?<View style={{gap:8}}>{label('Section tiles at the top')}
     <MuseSegmented label="Section tiles at the top" value={list.sectionTiles===null?'auto':list.sectionTiles?'always':'hidden'} options={[{id:'auto',label:'Automatic'},{id:'always',label:'Always'},{id:'hidden',label:'Hidden'}]} onChange={v=>update({sectionTiles:v==='auto'?null:v==='always'})}/></View>:null}
    {list.paint!==undefined?<PaintPicker label="Colour" value={list.paint??{kind:'solid',color:list.accent}} onChange={p=>update(!p||(p.kind==='solid'&&(listAccents as readonly string[]).includes(p.color))?{paint:null,...(p?.kind==='solid'?{accent:p.color as MuseList['accent']}:{})}:{paint:p})}/>
     :<View style={{gap:8}}>{label('Colour')}<View accessibilityRole="radiogroup" accessibilityLabel="Space colour" style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{listAccents.map(a=><Pressable key={a} accessibilityRole="radio" accessibilityLabel={a} accessibilityState={{selected:list.accent===a}} hitSlop={6} onPress={()=>update({accent:a})} style={{width:26,height:26,borderRadius:13,backgroundColor:accentColor(theme,a),borderWidth:2,borderColor:list.accent===a?c.background:'transparent',boxShadow:list.accent===a?`0 0 0 2px ${c.selectedBorder}`:`0 0 0 1px ${c.border}`}}/>)}</View></View>}
    <View style={{flexDirection:'row',gap:8}}>
     <View style={{flex:1}}><DateField label="Starts" optional value={list.startDate??undefined} onChange={d=>update({startDate:d??null})}/></View>
     <View style={{flex:1}}><DateField label="Ends" optional value={list.endDate??undefined} onChange={d=>update({endDate:d??null})}/></View>
    </View>
    {label('Fields')}
    {list.fields.length?<View style={{gap:4}}>{list.fields.map(f=><View key={f.id} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
     <Text style={{flex:1,fontFamily:fonts.ui,fontSize:13.44,color:c.text}}>{f.name} <Text style={{fontFamily:fonts.ui,fontSize:11.5,color:c.muted}}>{f.type}{f.options?.length?` · ${f.options.join(', ')}`:''}</Text></Text>
     <Pressable accessibilityRole="button" accessibilityLabel={`Remove field ${f.name}`} hitSlop={8} disabled={!ready} onPress={()=>update({fields:list.fields.filter(x=>x.id!==f.id)})}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13.12,color:c.link}}>Remove</Text></Pressable></View>)}</View>:null}
    {list.fields.length<LIMITS.fields?<View style={{gap:6}}>
     <View style={{flexDirection:'row',gap:6}}>
      <TextInput accessibilityLabel="Field name" value={field.name} maxLength={40} placeholder="Field name (Qty, Status…)" placeholderTextColor={c.muted} onChangeText={name=>setField({...field,name})} style={[input,{flex:1}]}/>
      <ChoiceMenu variant="tool" label="Field type" value={field.type} options={(['text','number','date','select','url','checkbox'] as const).map(id=>({id,label:id}))} onSelect={type=>setField({...field,type})} style={{width:112}}/>
     </View>
     {field.type==='select'?<TextInput accessibilityLabel="Options" value={field.options} placeholder="Options, comma separated" placeholderTextColor={c.muted} onChangeText={options=>setField({...field,options})} style={input}/>:null}
     <MuseButton label="Add field" disabled={!field.name.trim()||!ready} onPress={addField} style={{alignSelf:'flex-start'}}/>
    </View>:null}
    {check(list.tableView,'Table view (desktop)',()=>update({tableView:!list.tableView}),!list.fields.length)}
    {label('Show elsewhere')}
    {check(list.showInDaily,'Daily Edit: a short summary when items are due',()=>update({showInDaily:!list.showInDaily}))}
    {check(list.showInAgenda,'Agenda: items planned for a day',()=>update({showInAgenda:!list.showInAgenda}))}
    <View style={{gap:3}}><Text style={{fontFamily:fonts.ui,fontSize:11.84,color:c.muted}}>Supports an aspiration</Text>
     <ChoiceMenu variant="tool" label="Supports an aspiration" value={list.aspirationId??''} options={[{id:'',label:'None'},...atlas.aspirations.filter(a=>a.status!=='archived').map(a=>({id:a.id,label:a.title}))]} onSelect={v=>update({aspirationId:v||null})}/></View>
    <View style={{gap:2,marginTop:4}}>
     {row('Reset one-off checkboxes',()=>void resetChecklist(list.id))}
     {row(list.isTemplate?'Use template':'Duplicate',()=>void copyList(list.id,{title:list.isTemplate?list.title:`${list.title} (copy)`,isTemplate:false,today}).then(id=>{onClose();if(id)router.push({pathname:'/mindspace/space/[id]',params:{id}});}))}
     {!list.isTemplate?row('Save as template',()=>void copyList(list.id,{title:list.title,isTemplate:true,today}).then(()=>onClose())):null}
     {row('My card templates',()=>{onClose();onTemplates();})}
     {row('Move earlier in Spaces',()=>void moveList(list.id,-1))}
     {row('Move later in Spaces',()=>void moveList(list.id,1))}
     {row(list.archivedAt?'Restore':'Archive',()=>{update({archivedAt:list.archivedAt?null:new Date().toISOString()});onClose();if(!list.archivedAt)router.back();})}
     {row('Delete space…',()=>setConfirm(true),true)}
    </View>
   </View>
  </Sheet>
  <Sheet visible={confirm} title={`Delete “${list.title}”?`} onClose={()=>setConfirm(false)}>
   <Text style={{fontFamily:fonts.ui,fontSize:14.4,lineHeight:22,color:c.text}}>This permanently deletes the space: its sections, notes, cards, photos, items and history. Linked Planner tasks stay in the Planner.</Text>
   <View style={{flexDirection:'row',gap:8}}><MuseButton primary label="Delete space" disabled={!ready} onPress={async()=>{setConfirm(false);onClose();if(await deleteList(list.id))router.back();}}/><MuseButton label="Keep it" onPress={()=>setConfirm(false)}/></View>
  </Sheet>
 </>;
}
