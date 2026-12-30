import {useSyncExternalStore} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {PageView} from '@/lib/lists/model';
/** components/lists/libraryView.ts: how the Spaces library shows (Grid, List or Compact), remembered on this phone. */
const KEY='muse-spaces-view',listeners=new Set<()=>void>();let view:PageView='grid',read=false;
const tell=()=>listeners.forEach(l=>l());
export function setLibraryView(v:PageView){view=v;read=true;tell();void AsyncStorage.setItem(KEY,v).catch(()=>undefined);}
export const useLibraryView=()=>useSyncExternalStore(l=>{listeners.add(l);if(!read){read=true;void AsyncStorage.getItem(KEY).then(v=>{if(v==='list'||v==='compact'){view=v;tell();}}).catch(()=>undefined);}return()=>{listeners.delete(l);};},()=>view);
