import React,{useState} from 'react';
import {Alert,View} from 'react-native';
import {cardFromTemplate,presetOf,templateFields,type CardData,type CardTemplate} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {MuseButton} from '@native/components/MusePrimitives';
import {MuseModal} from '@native/components/MuseModal';
import {OverflowMenu} from '@native/components/OverflowMenu';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {LookTile} from './SpaceCardTools';
import {SpaceCardEditor} from './SpaceCardEditor';
import {createCardTemplate,deleteCardTemplate,updateCardTemplate,useSpaces} from './spacesStore';

/**
 * My card templates (components/lists/SpaceTemplates.tsx TemplateManager): edit a template's name, look and fields,
 * duplicate, reorder or delete it. Cards already made keep their own fields.
 */
export function TemplateManager({visible,onClose}:{visible:boolean;onClose:()=>void}){
 const {theme:{c}}=useTheme(),s=useSpaces(),[edit,setEdit]=useState<{id:string;data:CardData}|null>(null);
 const mine=[...s.cardTemplates].sort((a,b)=>a.position-b.position||a.name.localeCompare(b.name));
 const move=(t:CardTemplate,by:-1|1)=>{const other=mine[mine.indexOf(t)+by];if(other)void updateCardTemplate(t.id,{position:other.position}).then(()=>updateCardTemplate(other.id,{position:t.position}));};
 const open=(t:CardTemplate)=>setEdit({id:t.id,data:{...cardFromTemplate(t),title:t.name}});
 // The template's card content (its empty tables and checklists) isn't shown here, so it is never rewritten here.
 const save=async()=>{if(!edit)return;const {parts:_,...next}=templateFields(edit.data);if(await updateCardTemplate(edit.id,{...next,name:edit.data.title.trim()}))setEdit(null);};
 if(edit)return <MuseModal visible={visible} size="tall" title={`Edit “${s.cardTemplates.find(t=>t.id===edit.id)?.name??'template'}”`} onClose={()=>setEdit(null)} onDone={()=>void save()} doneLabel="Save template" doneDisabled={s.busy||!edit.data.title.trim()}>
  <SpaceCardEditor template data={edit.data} onChange={data=>setEdit({...edit,data})}/></MuseModal>;
 return <MuseModal visible={visible} title="My card templates" onClose={onClose}>
  <Text style={{fontFamily:fonts.ui,fontSize:14,color:c.muted}}>Cards made from a template keep their own fields. Editing or deleting a template only changes future cards.</Text>
  {mine.length?null:<Text style={{fontFamily:fonts.ui,fontSize:14,color:c.text}}>No card templates yet. Choose Save as card template in any card’s ⋯ menu.</Text>}
  {mine.map((t,i)=>{const p=presetOf(t.preset);return <View key={t.id} style={{flexDirection:'row',alignItems:'center',gap:10,paddingTop:i?10:0,borderTopWidth:i?1:0,borderColor:c.divider}}>
   <LookTile icon={t.icon&&t.icon!=='none'?t.icon:p.icon} tone={p.tone} size={28}/>
   <View style={{flex:1,minWidth:0}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:15,color:c.text}}>{t.name}</Text><Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:12,color:c.muted}}>{t.fields.map(f=>f.label).slice(0,5).join(' · ')}{t.fields.length>5?' …':''}</Text></View>
   <MuseButton height={36} label="Edit" accessibilityLabel={`Edit ${t.name}`} onPress={()=>open(t)}/>
   <OverflowMenu label={t.name} width={220} actions={[{id:'copy',icon:'plus',label:'Duplicate',onSelect:()=>void createCardTemplate(`${t.name} (copy)`,templateFields(cardFromTemplate(t)))},
    ...(i?[{id:'up',icon:'arrow' as const,label:'Move up',onSelect:()=>move(t,-1)}]:[]),...(i<mine.length-1?[{id:'down',icon:'arrow' as const,label:'Move down',onSelect:()=>move(t,1)}]:[]),
    {id:'delete',icon:'trash',label:'Delete',destructive:true,onSelect:()=>Alert.alert(`Delete “${t.name}”?`,'Cards you already made from it stay exactly as they are.',[{text:'Keep it',style:'cancel'},{text:'Delete template',style:'destructive',onPress:()=>void deleteCardTemplate(t.id)}])}]}/></View>;})}
 </MuseModal>;
}
