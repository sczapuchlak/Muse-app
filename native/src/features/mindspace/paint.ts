import type {Paint} from '@/lib/planner-customization';
import type {MuseTheme} from '@native/theme/ThemeProvider';
import {accentColor} from '@native/theme/accent';
import {mixColor} from '@native/components/MusePrimitives';
/** Stored custom paint remains literal; semantic accents follow the actual theme, not icon colours. */
export function spacePaint(theme:MuseTheme,accent:string,paint?:Paint|null):[string,string,...string[]]{if(paint?.kind==='gradient')return paint.gradient.colors.filter(Boolean) as [string,string,...string[]];const a=accentColor(theme,paint?.kind==='solid'?paint.color:accent);return [a,mixColor(a,.4,theme.c.secondary)];}
