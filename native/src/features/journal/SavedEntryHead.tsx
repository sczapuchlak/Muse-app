import React,{useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {deleteConversation,updateMeta} from '@/lib/journal/persistence';
import {entryTitle,type Conversation} from '@/lib/journal/model';
import {formatDayIn,formatShort} from '@/components/journal/format';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {OverflowMenu} from '@native/components/OverflowMenu';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {JournalPanel} from '@native/features/whimsy/JournalKit';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {supabase} from '@native/lib/supabase';
import {useProfile} from '@native/data/session';
import {dropConversation,putConversation,useJournal} from './data';
import {useJournalPalette} from './palette';

const sourceNames:Record<string,string>={rosebud:'Rosebud',dayone:'Day One',text:'a text file'};
const clock12=(iso:string,timeZone:string)=>{try{return new Intl.DateTimeFormat('en-US',{timeZone,hour:'numeric',minute:'2-digit'}).format(new Date(iso));}catch{return '';}};

/**
 * components/journal/EntryView.tsx `.mj-entry-head.muse-journal-hero`: ← Back with Continue from here, the favorite heart
 * and Entry options on the right; the day (tap to change), journal and companion; the title (Edit title in the menu);
 * words · messages; Continues / Continued in; then Analysis | Conversation beside the Journal menu.
 */
export function SavedEntryHead({c,today,tab,onTab,onBack,onContinue,onOpen,onRedate,onError,timeUnknown,source}:{c:Conversation;today:string;tab:'analysis'|'conversation';onTab:(t:'analysis'|'conversation')=>void;onBack:()=>void;onContinue:(c:Conversation)=>void;onOpen:(id:string)=>void;onRedate:()=>void;onError:(text:string)=>void;timeUnknown:boolean;source:string}){
 const {state}=useJournal(),profile=useProfile(),{theme}=useTheme(),ink=useInk(),c2=theme.c,chart=useJournalPalette();
 const [editing,setEditing]=useState(false),[title,setTitle]=useState(c.title);
 if(!state)return null;
 const journal=state.journals.find(x=>x.id===c.journalId),tone=journal?.tone??5,a=chart(tone),b=chart(tone%8+1);
 const save=(next:Conversation)=>updateMeta(supabase(),profile.id,next).then(x=>{putConversation(x);return x;}).catch(e=>{onError(e instanceof Error?e.message:'Not saved.');return null;});
 const children=state.conversations.filter(x=>x.continuesId===c.id).sort((x,y)=>x.localDate.localeCompare(y.localDate));
 const continues=c.continuesId||c.continuesTitle,sourceEntry=c.continuesId?state.conversations.find(x=>x.id===c.continuesId):undefined;
 const link=(label:string,onPress:()=>void)=><Text variant="meta" accessibilityRole="link" onPress={onPress} style={{color:c2.link??c2.primary,textDecorationLine:'underline'}}>{label}</Text>;
 return <JournalPanel glow={[a,b]}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10}}>
   <Pressable accessibilityRole="button" onPress={onBack} hitSlop={6} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,minHeight:40,paddingHorizontal:8,marginLeft:-8,borderRadius:10,opacity:pressed?.6:1})}>
    <Text style={{fontSize:15,color:ink.text}}>←</Text><Text style={{fontFamily:fonts.uiMedium,fontSize:14,color:ink.text}}>Back</Text>
   </Pressable>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Continue from here" accessibilityHint="Start a new entry with this one as background" onPress={()=>onContinue(c)}
     style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:7,minHeight:38,paddingHorizontal:10,borderRadius:999,borderWidth:1,borderColor:mixColor(a,.45,c2.border),backgroundColor:mixColor(a,pressed?.18:.1,mixColor(ink.text,.04,c2.surface))})}>
     <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M15 10l5 5-5 5M20 15H10a6 6 0 0 1 0-12h3" fill="none" stroke={ink.text} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/></Svg>
     <Text style={{fontFamily:fonts.uiMedium,fontSize:13.4,color:ink.text}}>Continue from here</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityState={{selected:c.favorite}} accessibilityLabel={c.favorite?'Remove from favorites':'Add to favorites'} onPress={()=>void save({...c,favorite:!c.favorite})} hitSlop={4} style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}>
     <Icon name="favorite" size={18} color={c.favorite?(c2.warm??c2.primary):ink.muted}/>
    </Pressable>
    <OverflowMenu label="Entry options" actions={[
     {id:'title',label:'Edit title',onSelect:()=>{setTitle(c.title);setEditing(true);}},
     {id:'date',label:'Change date & time',onSelect:onRedate},
     {id:'memory',label:c.excludeFromMemory?'Let future conversations use this entry':'Keep this entry out of future AI context',onSelect:()=>void save({...c,excludeFromMemory:!c.excludeFromMemory})},
     {id:'delete',label:'Delete entry',destructive:true,onSelect:()=>void deleteConversation(supabase(),profile.id,c.id).then(()=>{dropConversation(c.id);onBack();}).catch(e=>onError(e instanceof Error?e.message:'Not deleted.'))},
    ]}/>
   </View>
  </View>
  <View style={{gap:8}}>
   <Text variant="eyebrow" tone="muted"><Text variant="eyebrow" tone="muted" accessibilityRole="button" accessibilityLabel="Change date & time" onPress={onRedate}>{formatDayIn(c.localDate,today)}{timeUnknown?'':` · ${clock12(c.startedAt,c.timeZone)}`} ✎</Text>{` · ${journal?.name??'Journal'}`}{c.companionName?` · with ${c.companionName}`:''}{c.origin==='playground'?' · kept from the Studio':''}{c.origin==='import'?` · imported${sourceNames[source]?` from ${sourceNames[source]}`:''}`:''}</Text>
   {editing?<View style={{gap:8}}>
    <TextInput accessibilityLabel="Title" value={title} maxLength={200} onChangeText={setTitle} autoFocus style={{fontFamily:fonts.display,fontSize:26,color:ink.text,borderBottomWidth:1,borderColor:c2.border,paddingVertical:4}}/>
    <View style={{flexDirection:'row',gap:8}}><MuseButton primary label="Save" onPress={()=>void save({...c,title:title.trim(),titleSource:'user'}).then(x=>{if(x)setEditing(false);})}/><MuseButton label="Cancel" onPress={()=>{setTitle(c.title);setEditing(false);}}/></View>
   </View>:<Text accessibilityRole="header" style={{fontFamily:fonts.display,fontSize:26,lineHeight:31,color:ink.text}}>{entryTitle(c)}</Text>}
   <Text variant="meta" tone="muted">{c.userWords} words · {c.messageCount} messages{c.titleSource==='ai'?' · title by AI':''}{c.titleSource==='import'&&source==='rosebud'?' · title from Rosebud':''}{c.excludeFromMemory?' · kept out of AI context':''}</Text>
   {continues||children.length?<View style={{flexDirection:'row',flexWrap:'wrap',columnGap:16,rowGap:4,marginTop:4}}>
    {continues?<Text variant="meta" tone="muted">Continues {sourceEntry?link(`“${c.continuesTitle||'an earlier entry'}”`,()=>onOpen(sourceEntry.id)):`“${c.continuesTitle||'an earlier entry'}” (no longer in your journal)`}{c.continuesDate?` · ${formatShort(c.continuesDate)}`:''}</Text>:null}
    {children.length?<Text variant="meta" tone="muted">Continued in {children.map((x,i)=><Text key={x.id} variant="meta" tone="muted">{i?', ':''}{link(`“${entryTitle(x,'an entry in progress')}”`,()=>onOpen(x.id))} · {formatShort(x.localDate)}</Text>)}</Text>:null}
   </View>:null}
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10}}>
   <MuseSegmented label="Entry view" value={tab} options={[{id:'analysis',label:'Analysis'},{id:'conversation',label:'Conversation'}]} onChange={onTab}/>
   <ChoiceMenu label="Journal" icon="notes" value={c.journalId} options={state.journals.map(x=>({id:x.id,label:x.name}))} onSelect={id=>void save({...c,journalId:id})}/>
  </View>
 </JournalPanel>;
}
