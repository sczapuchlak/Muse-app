import React,{forwardRef,useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {Icon} from '@native/components/Icon';
import {Text} from '@native/components/Text';
import {MuseButton,mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk,withAlpha} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {useJournalPalette} from './palette';

/**
 * Production's Composer (components/journal/Composer.tsx + Journal.css, phone container ≤640px), in two parts like the web:
 * the writing line sits on the page (`.mj-ws-page .mj-composer textarea`: no box, a 2px left rule in the journal's ink at 30%,
 * full ink while focused), and the dock rests under it (`.mj-live-compose` / `.mj-composer-dock`): 44px mic and photo tiles,
 * then Send on the right, or Finish | Send (the wider one) once the entry has words.
 */
export const JournalWriter=forwardRef<React.ComponentRef<typeof TextInput>,{value:string;onChange:(text:string)=>void;label:string;placeholder:string;tone:number;disabled?:boolean}>(function JournalWriter({value,onChange,label,placeholder,tone,disabled},ref){
 const {theme}=useTheme(),ink=useInk(),chart=useJournalPalette(),a=chart(tone),[focused,setFocused]=useState(false);
 return <TextInput ref={ref} value={value} onChangeText={onChange} editable={!disabled} multiline scrollEnabled={false} accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={ink.muted} selectionColor={theme.c.focus}
  onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
  style={{minHeight:54,paddingTop:6,paddingBottom:6,paddingLeft:16,paddingRight:0,borderLeftWidth:2,borderLeftColor:focused?a:withAlpha(a,.3),fontFamily:fonts.ui,fontSize:16,lineHeight:26,color:ink.text,textAlignVertical:'top',...({outlineStyle:'none'} as object)}}/>;
});

type DockProps={onSend:()=>void;onPhotos?:()=>void;onMic?:()=>void;sendLabel:string;canSend:boolean;busy?:boolean;photoBusy?:boolean;photoCount?:number;secondary?:{label:string;disabled?:boolean;onPress:()=>void};hint?:string;alert?:boolean};
export function JournalDock({onSend,onPhotos,onMic,sendLabel,canSend,busy=false,photoBusy=false,photoCount=0,secondary,hint,alert}:DockProps){
 const {theme}=useTheme(),ink=useInk(),c=theme.c,tile=mixColor(ink.text,.04,c.surface);
 const tileStyle=(disabled?:boolean)=>({pressed}:{pressed:boolean})=>({width:44,height:44,borderRadius:22,borderWidth:1,borderColor:c.border,backgroundColor:tile,alignItems:'center' as const,justifyContent:'center' as const,opacity:disabled?.45:1,transform:[{scale:pressed?.94:1}]});
 const send=<MuseButton primary accessibilityLabel={sendLabel} height={secondary?44:42} disabled={busy||photoBusy||!canSend} onPress={onSend} style={secondary?{flex:1,justifyContent:'center'}:{paddingHorizontal:18}}>
  <Text style={{fontFamily:fonts.uiMedium,fontSize:14,color:c.onAccent}} numberOfLines={1}>{busy?'Sending…':sendLabel}</Text><Icon name="arrow" size={16} color={c.onAccent}/>
 </MuseButton>;
 const photoOff=busy||photoBusy||photoCount>=7;
 return <View style={{gap:4}}>
  {hint?<View accessibilityLiveRegion="polite" style={{paddingVertical:6,paddingHorizontal:8,borderRadius:10,backgroundColor:mixColor(ink.text,.04,c.surface)}}><Text style={{fontSize:12.8,color:alert?ink.text:ink.muted}}>{hint}</Text></View>:null}
  <View accessibilityLabel="Journal composer" style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <View style={{flexDirection:'row',gap:6}}>
    {onMic?<Pressable accessibilityRole="button" accessibilityLabel="Voice typing" disabled={busy} onPress={onMic} style={tileStyle(busy)}><Icon name="mic" size={18} color={ink.muted}/></Pressable>:null}
    {onPhotos?<Pressable accessibilityRole="button" accessibilityLabel={`Add photos (${photoCount} of 7)`} disabled={photoOff} onPress={onPhotos} style={tileStyle(photoOff)}>
     <Icon name="photo" size={18} color={ink.muted}/>
     {photoCount?<View style={{position:'absolute',top:-3,right:-3,minWidth:17,height:17,paddingHorizontal:4,borderRadius:999,backgroundColor:c.primary,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:10.5,color:'#fff',fontFamily:fonts.uiBold}}>{photoCount}</Text></View>:null}
    </Pressable>:null}
   </View>
   {secondary?<View style={{flex:1,flexDirection:'row',gap:10}}>
    <MuseButton label={secondary.label} height={44} disabled={secondary.disabled} onPress={secondary.onPress} style={{paddingHorizontal:16,justifyContent:'center'}}/>
    {send}
   </View>:<View style={{flex:1,flexDirection:'row',justifyContent:'flex-end'}}>{send}</View>}
  </View>
 </View>;
}

/** The blank page's composer: the writing line, then the dock under a hairline. */
export function JournalComposer({value,onChange,onSend,onPhotos,label,placeholder,tone=5,busy=false,photoBusy=false,photoCount=0,status,pinDock=false}:{value:string;onChange:(text:string)=>void;onSend:()=>void;onPhotos:()=>void;label:string;placeholder:string;tone?:number;busy?:boolean;photoBusy?:boolean;photoCount?:number;status?:string;/** .mj-live-compose on a phone: the dock sits at the bottom of the page, above the bottom bar */pinDock?:boolean}){
 const ink=useInk(),input=React.useRef<React.ComponentRef<typeof TextInput>>(null),[dictation,setDictation]=useState(false);
 return <View style={{gap:12,...(pinDock?{flex:1}:{})}}>
  <JournalWriter ref={input} value={value} onChange={t=>{setDictation(false);onChange(t);}} label={label} placeholder={placeholder} tone={tone}/>
  <View style={{borderTopWidth:1,borderColor:withAlpha(ink.text,.12),paddingTop:10,...(pinDock?{marginTop:'auto'}:{})}}>
   <JournalDock onSend={onSend} onPhotos={onPhotos} onMic={()=>{input.current?.focus();setDictation(true);}} sendLabel="Send" canSend={!!value.trim()||photoCount>0} busy={busy} photoBusy={photoBusy} photoCount={photoCount} hint={dictation?'Use the microphone on your keyboard to dictate.':status}/>
  </View>
 </View>;
}
