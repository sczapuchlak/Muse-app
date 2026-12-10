import React from 'react';
import {Pressable,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Text} from './Text';
import {tap} from './Controls';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {mixColor} from './MusePrimitives';
/** Production 464d6e77: app/design-language.css .muse-segmented; optional .muse-glance-mode sizing.
 * Native hit targets retain 44pt, while the original 36/30pt visual pill stays centered within them. */
export function MuseSegmented<T extends string>({label,value,options,onChange,compact=false,fill=false}:{label:string;value:T;options:readonly {id:T;label:string}[];onChange:(v:T)=>void;compact?:boolean;fill?:boolean}){
 const {theme}=useTheme();return <View accessibilityRole="tablist" accessibilityLabel={label} style={{flexDirection:'row',flexWrap:fill?'nowrap':'wrap',alignSelf:fill?'stretch':'flex-start',maxWidth:'100%',gap:compact?2:3,padding:compact?2:3,borderWidth:1,borderColor:theme.c.border,borderRadius:999,backgroundColor:theme.c.surface}}>{options.map(o=>{const selected=value===o.id;return <Pressable key={o.id} accessibilityRole="tab" accessibilityLabel={o.label} accessibilityState={{selected}} onPress={()=>{tap();onChange(o.id);}} style={fill?{flexGrow:1,flexShrink:o.label.includes(' ')?1:0,flexBasis:'auto',minWidth:0,minHeight:44,justifyContent:'center'}:{flexShrink:0,minHeight:44,justifyContent:'center'}}><View style={{minHeight:compact?30:36,justifyContent:'center',alignItems:'center',paddingVertical:compact?3:6,paddingHorizontal:fill?6:compact?11:14,borderRadius:999,borderWidth:1,borderColor:selected?theme.c.selectedBorder:'transparent',overflow:'hidden',...(selected?{boxShadow:`0 0 16px ${mixColor(theme.c.primary,0.15)}`}:null)}}>{selected&&theme.selected?<LinearGradient {...theme.selected} style={{position:'absolute',inset:0}}/>:null}<Text numberOfLines={fill?2:1} style={{textAlign:'center',fontFamily:selected?fonts.uiSemibold:fonts.uiMedium,fontSize:compact?12.48:13.12,lineHeight:compact?15:15.744,color:selected?theme.c.selectedText:theme.c.muted}}>{o.label}</Text></View></Pressable>;})}</View>;
}
