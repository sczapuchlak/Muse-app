import {useTheme} from '@native/theme/ThemeProvider';
import {useInk} from '@native/theme/ink';
/** surfaces.css rebinds all eight chart inks inside Astral's original light cards. */
export function useJournalPalette(){
 const {theme}=useTheme(),ink=useInk(),colors=theme.c as unknown as Record<string,string>;
 return (n:number)=>colors[`${ink.inCard&&theme.id==='astral'?'cardChart':'chart'}${n}`]??colors.primary;
}
