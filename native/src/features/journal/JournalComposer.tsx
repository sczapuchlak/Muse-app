import React,{forwardRef,useState} from 'react';
import {Pressable,TextInput,View,useWindowDimensions} from 'react-native';
import {Icon} from '@native/components/Icon';
import {Text} from '@native/components/Text';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk,withAlpha} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {useJournalPalette} from './palette';

type Props={value:string;onChange:(text:string)=>void;placeholder:string;tone:number;disabled?:boolean;onSend:()=>void;onPhotos?:()=>void;onMic?:()=>void;sendLabel:string;canSend:boolean;busy?:boolean;photoBusy?:boolean;photoCount?:number;/** Thumbnails waiting to be sent */ photos?:React.ReactNode;secondary?:{label:string;disabled?:boolean;onPress:()=>void};hint?:string};
/**
 * Production's composer (components/journal/Composer.tsx, `.mj-compose` ≤760px): one field at the container's foot. The words
 * take the first line and grow to a third of the screen; mic and photo sit under them, with Send, or Finish and Go deeper.
 */
export const JournalComposer=forwardRef<React.ComponentRef<typeof TextInput>,Props>(function JournalComposer({value,onChange,placeholder,tone,disabled,onSend,onPhotos,onMic,sendLabel,canSend,busy=false,photoBusy=false,photoCount=0,photos,secondary,hint},ref){
 const {theme}=useTheme(),ink=useInk(),c=theme.c,chart=useJournalPalette(),a=chart(tone),{height}=useWindowDimensions(),[focused,setFocused]=useState(false),photoOff=busy||photoBusy||photoCount>=7;
 const tool=(off:boolean)=>({pressed}:{pressed:boolean})=>({width:44,height:44,borderRadius:22,alignItems:'center' as const,justifyContent:'center' as const,opacity:off?.45:pressed?.6:1});
 return <View accessibilityLabel="Journal composer" style={{gap:5}}>
  <View style={{gap:2,paddingTop:6,paddingHorizontal:8,paddingBottom:8,borderWidth:1,borderRadius:20,borderColor:mixColor(a,focused?.72:.34,c.border),backgroundColor:mixColor(ink.text,.04,c.surface)}}>
   {photos}
   <TextInput ref={ref} value={value} onChangeText={onChange} editable={!disabled} multiline accessibilityLabel="Write or dictate" placeholder={placeholder} placeholderTextColor={ink.muted} selectionColor={c.focus}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
    style={{minHeight:42,maxHeight:Math.round(height*.3),paddingTop:8,paddingBottom:6,paddingHorizontal:8,fontFamily:fonts.ui,fontSize:16,lineHeight:25,color:ink.text,textAlignVertical:'top',...({outlineStyle:'none'} as object)}}/>
   <View style={{flexDirection:'row',alignItems:'center',gap:2}}>
    {onMic?<Pressable accessibilityRole="button" accessibilityLabel="Voice typing" disabled={busy} onPress={onMic} style={tool(busy)}><Icon name="mic" size={19} color={ink.muted}/></Pressable>:null}
    {onPhotos?<Pressable accessibilityRole="button" accessibilityLabel={`Add photos (${photoCount} of 7)`} disabled={photoOff} onPress={onPhotos} style={tool(photoOff)}><Icon name="photo" size={19} color={ink.muted}/>
     {photoCount?<View style={{position:'absolute',top:2,right:0,minWidth:17,height:17,paddingHorizontal:4,borderRadius:999,backgroundColor:c.primary,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:10.5,color:'#fff',fontFamily:fonts.uiBold}}>{photoCount}</Text></View>:null}</Pressable>:null}
    <View style={{flex:1,flexDirection:'row',justifyContent:'flex-end',gap:8}}>
     {secondary?<MuseButton label={secondary.label} height={44} disabled={secondary.disabled} onPress={secondary.onPress} style={{paddingHorizontal:14}}/>:null}
     <MuseButton primary accessibilityLabel={sendLabel} height={44} disabled={busy||photoBusy||!canSend} onPress={onSend} style={{paddingHorizontal:14}}><Text style={{fontFamily:fonts.uiMedium,fontSize:14,color:c.onAccent}} numberOfLines={1}>{busy?'Sending…':sendLabel}</Text><Icon name="arrow" size={16} color={c.onAccent}/></MuseButton>
    </View>
   </View>
  </View>
  {hint?<Text accessibilityLiveRegion="polite" style={{paddingHorizontal:14,fontSize:12.8,color:ink.muted}}>{hint}</Text>:null}
 </View>;
});
/** The composer's place: at the container's foot, under a hairline. */
export function JournalFoot({children}:{children:React.ReactNode}){const ink=useInk();return <View style={{gap:10,paddingTop:8,paddingBottom:8,paddingHorizontal:7,borderTopWidth:1,borderColor:withAlpha(ink.text,.12)}}>{children}</View>;}
