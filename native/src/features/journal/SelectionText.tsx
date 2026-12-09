import {JournalReveal} from './JournalReveal';
import React,{useState} from 'react';
import {Platform,Pressable,TextInput,View,type TextStyle} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Text} from '@native/components/Text';
import {Icon} from '@native/components/Icon';
import {fonts} from '@native/theme/tokens';
import {messageSelection} from './selection';
type Selection={start:number;end:number;text:string};
/** UIKit's read-only selectable text layer exposes native ranges without changing the rendered editorial prose. */
export function SelectionText({body,paragraph,offset,style,colors,onHighlight,children}:{body:string;paragraph:string;offset:number;style:TextStyle;colors:[string,string];onHighlight:(selection:Selection)=>Promise<void>;children:React.ReactNode}){
 const [selected,setSelected]=useState<Selection|null>(null),[busy,setBusy]=useState(false);
 // Android keeps RN Text's existing native selection; its message menu exposes the same passage editor.
 if(Platform.OS==='android')return <>{children}</>;
 const save=async()=>{if(!selected||busy)return;setBusy(true);try{await onHighlight(selected);setSelected(null);}catch{/* The parent retains the selection and presents the save error. */}finally{setBusy(false);}};
 return <View style={{position:'relative',overflow:'visible',zIndex:selected?20:undefined,paddingBottom:selected?44:0}}>
 {children}
 <TextInput accessibilityLabel="Select a passage" accessible={false} importantForAccessibility="no" value={paragraph} multiline editable={false} scrollEnabled={false} caretHidden contextMenuHidden={false} allowFontScaling maxFontSizeMultiplier={2} selectionColor="rgba(70,130,210,.28)" onSelectionChange={event=>{const range=event.nativeEvent.selection;setSelected(messageSelection(body,offset,paragraph,range.start,range.end));}} style={[{position:'absolute',top:0,right:0,bottom:0,left:0},style,{color:'transparent',backgroundColor:'transparent',padding:0,margin:0,textAlignVertical:'top'}]}/>
 {selected?<JournalReveal kind="pill" duration={200} style={{position:'absolute',right:0,bottom:0,zIndex:30}}><Pressable accessibilityRole="button" accessibilityLabel="Highlight selected passage" accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>void save()} style={{minHeight:44,justifyContent:'center'}}><LinearGradient colors={colors} start={{x:0,y:0}} end={{x:1,y:1}} style={{minHeight:38,paddingLeft:12,paddingRight:15,borderRadius:999,flexDirection:'row',alignItems:'center',gap:7,boxShadow:`0px 12px 28px -12px ${colors[0]}`}}><Icon name="bookmark" size={15} color="#fff"/><Text color="#fff" style={{fontFamily:fonts.uiSemibold,fontSize:13.76}}>{busy?'Saving…':'Highlight'}</Text></LinearGradient></Pressable></JournalReveal>:null}
 </View>;
}
