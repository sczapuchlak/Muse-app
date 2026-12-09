import React,{useEffect,useState} from 'react';
import {Modal,Pressable,View} from 'react-native';
import {Image} from 'expo-image';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {MessageImage} from '@/lib/journal/model';
import {IMAGE_BUCKET} from '@/lib/journal/persistence';
import {supabase} from '@native/lib/supabase';
import {useTheme} from '@native/theme/ThemeProvider';
import {MuseButton} from '@native/components/MusePrimitives';
import {Text} from '@native/components/Text';
export function JournalPhotoImage({path,contain=false,alt='Journal photo'}:{path:string;contain?:boolean;alt?:string}){
 const [uri,setUri]=useState(''),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;setUri('');setFailed(false);if(/^(file:|blob:|data:)/.test(path)){setUri(path);return;}
 void supabase().storage.from(IMAGE_BUCKET).createSignedUrl(path,300).then(({data,error})=>{if(live){if(error)setFailed(true);else setUri(data.signedUrl);}}).catch(()=>{if(live)setFailed(true);});return()=>{live=false;};},[path,attempt]);
 return failed?<MuseButton label="Retry photo" onPress={()=>setAttempt(n=>n+1)}/>:uri?<Image source={{uri}} accessibilityLabel={alt} contentFit={contain?'contain':'cover'} style={{width:'100%',height:'100%'}} onError={()=>setFailed(true)}/>:<Text variant="meta" tone="muted">Loading photo…</Text>;
}
/** Original MessagePhotos grid, full-image lightbox, and explicit reattachment action. */
export function JournalPhotos({images,onReattach}:{images:MessageImage[];onReattach?:(image:MessageImage)=>void}){
 const {theme}=useTheme(),insets=useSafeAreaInsets(),[large,setLarge]=useState<MessageImage|null>(null),[width,setWidth]=useState(260),single=images.length===1,columns=Math.max(1,Math.floor((Math.min(width,520)+8)/128)),cell=single?Math.min(width,260):(Math.min(width,520)-(columns-1)*8)/columns;
 if(!images.length)return null;
 return <><View accessibilityLabel={`${images.length} ${single?'photo':'photos'}`} onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{width:'100%',maxWidth:520,flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:4}}>{images.map(image=><Pressable key={image.id} accessibilityRole="button" accessibilityLabel="Open photo" onPress={()=>setLarge(image)} style={{width:cell,height:single?cell*.75:cell,borderRadius:14,borderWidth:1,borderColor:theme.c.border,backgroundColor:theme.c.surfaceSubtle,overflow:'hidden'}}><JournalPhotoImage path={image.thumbnailPath}/></Pressable>)}</View><Modal visible={!!large} transparent animationType="fade" onRequestClose={()=>setLarge(null)}><View accessibilityViewIsModal accessibilityLabel="Photo" style={{flex:1,backgroundColor:'rgba(0,0,0,.88)',paddingTop:insets.top+12,paddingBottom:insets.bottom+12,paddingHorizontal:12,alignItems:'center',gap:14}}><View style={{width:'100%',maxWidth:1000,flex:1}}>{large?<JournalPhotoImage path={large.path} contain/>:null}</View><View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>{onReattach&&large?<MuseButton label="Ask about this again" onPress={()=>{onReattach(large);setLarge(null);}}/>:null}<MuseButton primary label="Close" onPress={()=>setLarge(null)}/></View></View></Modal></>;
}
