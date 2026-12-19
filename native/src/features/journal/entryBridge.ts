import {useSyncExternalStore} from 'react';
import type {Companion} from './data';

/**
 * Production's Workspace owns its JournalToolbar, so while an entry is open the toolbar's Companion chip switches *that
 * entry's* companion and its ⋯ menu holds "This entry". Natively the header and the entry are siblings; the open entry
 * registers here and JournalHeader reads it.
 */
export type ActiveEntry={companion:Companion|null;choose:(c:Companion)=>void;details?:()=>void;redate?:()=>void;discard?:()=>void};
let current:ActiveEntry|null=null;const listeners=new Set<()=>void>();
export function setActiveEntry(next:ActiveEntry|null){current=next;listeners.forEach(l=>l());}
export function useActiveEntry(){return useSyncExternalStore(l=>{listeners.add(l);return()=>listeners.delete(l);},()=>current,()=>current);}
