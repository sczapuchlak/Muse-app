import {withAlpha} from '@native/theme/ink';
import {useTheme} from '@native/theme/ThemeProvider';
/** Money panels inherit the original registered-card CSS inks, including Astral's cream-card palette. */
export function useMoneyCardTheme(){
 const value=useTheme(),base=value.theme.c,c={...base,text:base.cardInk,muted:base.cardMuted};
 if(value.theme.id==='astral'){
  for(let n=1;n<=8;n++)(c as unknown as Record<string,string>)[`chart${n}`]=(base as unknown as Record<string,string>)[`cardChart${n}`];
  Object.assign(c,{link:base.cardAccent,selectedText:base.cardInk,focus:base.cardAccent,border:withAlpha(base.cardInk,.20),surfaceSubtle:'rgba(255,255,255,.32)',surfaceControl:'rgba(255,255,255,.58)'});
 }
 return {...value,theme:{...value.theme,c}};
}
