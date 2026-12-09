import React from 'react';
import {Pressable,View} from 'react-native';
import {Text} from './Text';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';

/**
 * globals.css `.muse-week-jump`: one bordered control (radius 12, surface-control) holding ‹ | This week | ›, joined by
 * hairlines, each segment 40px tall and at least 44px wide.
 */
export function WeekJump({label,current,isCurrent,onPrev,onCurrent,onNext,nextDisabled}:{label:string;current:string;isCurrent:boolean;onPrev:()=>void;onCurrent:()=>void;onNext:()=>void;nextDisabled?:boolean}){
 const {theme}=useTheme(),ink=useInk(),c=theme.c;
 const seg=(text:string,onPress:()=>void,disabled:boolean,a11y:string,first=false)=><Pressable accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={({pressed})=>({minHeight:40,minWidth:44,paddingHorizontal:text.length>1?16:0,alignItems:'center',justifyContent:'center',borderLeftWidth:first?0:1,borderColor:c.border,backgroundColor:pressed?c.surfaceSubtle:'transparent'})}>
  <Text style={{fontFamily:fonts.uiMedium,fontSize:14,color:disabled?ink.muted:ink.text,opacity:disabled?.6:1}}>{text}</Text>
 </Pressable>;
 return <View accessibilityLabel={label} style={{alignSelf:'flex-start',flexDirection:'row',alignItems:'stretch',borderWidth:1,borderColor:c.border,borderRadius:12,overflow:'hidden',backgroundColor:c.surfaceControl??c.surface}}>
  {seg('‹',onPrev,false,`Previous ${label.toLowerCase()}`,true)}
  {seg(current,onCurrent,isCurrent,current)}
  {seg('›',onNext,!!nextDisabled,`Next ${label.toLowerCase()}`)}
 </View>;
}
