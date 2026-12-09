import React,{useRef,useState} from 'react';
import {Modal,Pressable,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {Conversation} from '@/lib/journal/model';
import {supabase} from '@native/lib/supabase';
import {useProfile} from '@native/data/session';
import {Text} from '@native/components/Text';
import {Field} from '@native/components/Controls';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {Sheet} from '@native/components/Screen';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {PREVIEW} from '@native/data/preview';
import {pickJournalPhotos,uploadJournalPhoto,type JournalPhoto} from './media';
import {JournalPhotoImage} from './JournalPhotos';
import {addEntryPhotos,captionEntryPhoto,removeEntryPhoto} from './entry-photo-actions';
import {putConversation} from './data';
/** Exact EntryImages ownership and actions: photos on the saved entry, separate from photos sent to its companion. */
export function EntryPhotos({conversation:c}:{conversation:Conversation}){
 const {theme}=useTheme(),ink=useInk(),profile=useProfile(),insets=useSafeAreaInsets(),[width,setWidth]=useState(300),[largeId,setLargeId]=useState<string|null>(null),[caption,setCaption]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[removing,setRemoving]=useState(false);
 const pending=useRef<JournalPhoto[]>([]),lock=useRef(false),large=c.images.find(i=>i.id===largeId),columns=Math.max(1,Math.floor((width+8)/128)),cell=(width-(columns-1)*8)/columns;
 async function run(work:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await work();}catch(e){setError(e instanceof Error?e.message:'The photo could not save.');}finally{lock.current=false;setBusy(false);}}
 const add=()=>run(async()=>{if(!pending.current.length)pending.current=await pickJournalPhotos(Math.max(0,20-c.images.length));if(!pending.current.length)return;putConversation(await addEntryPhotos(supabase(),profile.id,c,pending.current,uploadJournalPhoto,PREVIEW));pending.current=[];});
 const saveCaption=()=>run(async()=>{if(!large)return;putConversation(await captionEntryPhoto(supabase(),profile.id,c,large.id,caption));});
 const remove=()=>run(async()=>{if(!large)return;const result=await removeEntryPhoto(supabase(),profile.id,c,large.id,PREVIEW);putConversation(result.conversation);setRemoving(false);setLargeId(null);if(result.cleanupDeferred)setError('Removed from the entry; the file will be cleaned up later.');});
 return <View accessibilityLabel="Entry photos" style={{gap:10}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}><Text style={{fontFamily:fonts.uiSemibold,fontSize:10.88,letterSpacing:1.5232,textTransform:'uppercase',color:ink.kicker}}>Photos</Text><MuseButton label={busy?'Adding…':pending.current.length?'Retry adding photos':'Add photos'} disabled={busy||c.images.length>=20} style={{backgroundColor:'transparent',borderColor:'transparent'}} onPress={()=>void add()}/></View>
 {error?<Text accessibilityRole="alert" tone="urgency">{error}</Text>:null}
 <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{width:'100%',flexDirection:'row',flexWrap:'wrap',gap:8}}>{c.images.map(image=><View key={image.id} style={{width:cell,gap:4}}><Pressable accessibilityRole="button" accessibilityLabel={image.caption||'Open entry photo'} onPress={()=>{setCaption(image.caption);setLargeId(image.id);setError('');}} style={{width:cell,height:cell,borderRadius:14,borderWidth:1,borderColor:theme.c.border,backgroundColor:mixColor(ink.text,.04,theme.c.surface),overflow:'hidden'}}><JournalPhotoImage path={image.thumbnailPath} alt={image.alt||'Entry photo'}/></Pressable>{image.caption?<Text tone="muted" style={{fontSize:12.16}}>{image.caption}</Text>:null}</View>)}</View>
 <Modal visible={!!large} transparent animationType="fade" onRequestClose={()=>{if(!busy)setLargeId(null);}}><View accessibilityViewIsModal accessibilityLabel="Entry photo" style={{flex:1,backgroundColor:'rgba(0,0,0,.70)',paddingTop:insets.top+12,paddingBottom:insets.bottom+12,paddingHorizontal:12,gap:12}}><View style={{flex:1,backgroundColor:theme.c.surface,borderRadius:20,padding:12,gap:10}}><View style={{flex:1}}>{large?<JournalPhotoImage path={large.path} alt={large.alt||'Entry photo'} contain/>:null}</View><Field accessibilityLabel="Caption" placeholder="Add a caption" value={caption} maxLength={300} onChangeText={setCaption}/><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}><MuseButton label="Save caption" disabled={busy||caption===(large?.caption??'')} onPress={()=>void saveCaption()}/><MuseButton label="Remove photo" disabled={busy} onPress={()=>setRemoving(true)}/><MuseButton primary label="Close" disabled={busy} onPress={()=>setLargeId(null)}/></View>{error?<Text accessibilityRole="alert" tone="urgency">{error}</Text>:null}</View></View>
 <Sheet visible={removing} title="Remove this photo from the entry?" onClose={()=>{if(!busy)setRemoving(false);}}><View style={{flexDirection:'row',gap:8}}><MuseButton label="Keep photo" disabled={busy} onPress={()=>setRemoving(false)}/><MuseButton primary label="Remove photo from entry" disabled={busy} onPress={()=>void remove()}/></View></Sheet></Modal></View>;
}
