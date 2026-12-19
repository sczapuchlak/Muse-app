import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useBooks, refreshBooksIfStale } from '@native/features/books/shared';
import { useReadingTimer, loadTimer, resetReadingTimer } from '@native/features/books/ReadingTimer';
import { useProfile } from '@native/data/session';
import { useToday } from '@native/data/hooks';
import { PREVIEW } from '@native/data/preview';
import { clearReadingSurfaces, publishReadingSurfaces, readingScheme, readingSelectionKey, subscribeReadingSelection } from './native';

/** One signed-in app-wide subscription, including while Books is not the selected tab. */
export function ReadingSurfaces() {
  const {id,timeZone}=useProfile();
  const books=useBooks(), timer=useReadingTimer(), today=useToday();
  const [selection,setSelection]=useState<{owner:string;bookId:string|null}|null>(null);
  useEffect(()=>{
    let alive=true;
    resetReadingTimer(id);
    void loadTimer();
    const select=()=>{void AsyncStorage.getItem(readingSelectionKey(id)).then(bookId=>{if(alive)setSelection({owner:id,bookId});});};
    select();const off=subscribeReadingSelection(select);
    const sub=AppState.addEventListener('change',s=>{if(s==='active'){refreshBooksIfStale();void loadTimer();}});
    return()=>{alive=false;off();sub.remove();resetReadingTimer('');void clearReadingSurfaces();};
  },[id]);
  useEffect(()=>{
    if(PREVIEW || !books.records || !timer.loaded || books.loading || selection?.owner!==id)return;
    void publishReadingSurfaces({books:books.records.books,sessions:books.records.sessions,timer:timer.timer,preferred:books.records.widgets.find(w=>w.experience==='bookshelf')?.featuredBookId??null,timeZone,scope:`${readingScheme()}.${id}`});
  },[id,timeZone,today,books.records,books.loading,timer.timer,timer.loaded,selection]);
  return null;
}
