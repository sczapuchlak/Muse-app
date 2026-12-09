import React,{useEffect,useRef,useState} from 'react';
import {TextInput,View} from 'react-native';
import {IconButton} from '@native/components/Controls';
import {Icon} from '@native/components/Icon';
import {Text} from '@native/components/Text';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
/** Production Composer's single writing frame and compact mic/photo/Send/Finish row. */
export function JournalComposer({value,onChange,onSend,onPhotos,label,placeholder,busy=false,photoBusy=false,photoCount=0,onFinish,status}:{value:string;onChange:(text:string)=>void;onSend:()=>void;onPhotos:()=>void;label:string;placeholder:string;busy?:boolean;photoBusy?:boolean;photoCount?:number;onFinish?:()=>void;status?:string}){
 const {theme}=useTheme(),ink=useInk(),input=useRef<React.ComponentRef<typeof TextInput>>(null),[height,setHeight]=useState(50),[dictation,setDictation]=useState(false);
 useEffect(()=>{if(!value)setHeight(50);},[value]);
 return <View accessibilityLabel="Journal composer" style={{gap:4}}><View style={{borderWidth:1,borderColor:theme.c.border,borderRadius:18,backgroundColor:mixColor(ink.text,.04,theme.c.surface),overflow:'hidden'}}>
 <TextInput ref={input} value={value} onChangeText={text=>{setDictation(false);onChange(text);}} multiline accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={ink.muted} selectionColor={theme.c.focus} onContentSizeChange={e=>setHeight(Math.max(50,Math.min(144,e.nativeEvent.contentSize.height)))} style={{height,minHeight:50,maxHeight:144,paddingHorizontal:12,paddingTop:8,paddingBottom:4,fontFamily:fonts.ui,fontSize:16,lineHeight:26,color:ink.text,textAlignVertical:'top'}}/>
 <View style={{flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:4,paddingBottom:3,minHeight:44}}>
 <IconButton icon="mic" label="Voice typing" disabled={busy} onPress={()=>{input.current?.focus();setDictation(true);}}/>
 <IconButton icon="photo" label={`Add photos (${photoCount} of 7)`} disabled={busy||photoBusy||photoCount>=7} onPress={onPhotos}/>
 <View style={{flex:1}}/>{onFinish?<MuseButton label="Finish entry" height={44} disabled={busy||photoBusy} onPress={onFinish} style={{marginRight:5}}/>:null}
 <MuseButton primary accessibilityLabel="Send" height={44} disabled={busy||photoBusy||(!value.trim()&&!photoCount)} onPress={onSend}><Text style={{fontFamily:fonts.uiMedium,fontSize:13,color:theme.c.onAccent}}>{busy?'Sending…':'Send'}</Text><Icon name="arrow" size={15} color={theme.c.onAccent}/></MuseButton>
 </View></View>{dictation?<Text variant="meta" tone="muted" accessibilityLiveRegion="polite">Use the microphone on your keyboard to dictate.</Text>:status?<Text variant="meta" tone="muted" accessibilityLiveRegion="polite">{status}</Text>:null}</View>;
}
