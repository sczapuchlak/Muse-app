import React,{useEffect,useState} from 'react';
import { router,useLocalSearchParams } from 'expo-router';
import { readWhimsy } from '@/lib/whimsy/persistence';
import { readReadingTimer } from '@/lib/whimsy/reading-timer';
import { useProfile } from '@native/data/session';
import { currentProfile } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { useToday } from '@native/data/hooks';
import { cachedWhimsy, loadBooks } from '@native/features/books/shared';
import { loadTimer,startTimer } from '@native/features/books/ReadingTimer';
import { Screen } from '@native/components/Screen';
import { Loading,ErrorState } from '@native/components/Feedback';
import { Button } from '@native/components/Controls';
import { launchDecision } from './model';
import { selectReadingWidgetBook } from './native';

/** Intent URLs are untrusted: reload the account's records before any canonical timer operation. */
export function ReadingLaunch() {
  const params=useLocalSearchParams<{id:string;mode?:string;session?:string}>();
  const {id:owner,timeZone}=useProfile(), today=useToday();
  const [error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let alive=true;
    const work=async()=>{
      setError('');
      // The timer is always re-read (it's small and decides everything); the book list comes from memory when it's
      // already loaded, so a widget tap doesn't wait on the whole reading archive.
      const cached=cachedWhimsy();
      const [records,timer]=await Promise.all([cached?Promise.resolve(cached):readWhimsy(supabase()),readReadingTimer(supabase())]);
      if(!alive || currentProfile().id!==owner)return;
      const id=typeof params.id==='string'?params.id:'';
      const book=records.books.find(b=>b.id===id);
      const decision=launchDecision(book,timer,params.mode??'open',params.session);
      if(decision.kind==='empty'){router.replace('/books');return;}
      if(decision.kind==='start' && book){
        await loadTimer();
        if(!alive || currentProfile().id!==owner)return;
        await startTimer(book,records.sessions,today,timeZone,()=>{void loadBooks(true);});
      }
      if(!alive || currentProfile().id!==owner)return;
      void loadBooks(true);
      if(book?.status==='reading')void selectReadingWidgetBook(owner,book.id);
      router.replace({pathname:'/books/[id]',params:{id:decision.bookId,reading:'1'}});
    };
    void work().catch(()=>{if(alive)setError('Your reading session could not load. Check your connection and try again.');});
    return()=>{alive=false;};
  },[owner,timeZone,today,params.id,params.mode,params.session,attempt]);
  return <Screen title="Your reading sitting" back>{error?<><ErrorState message={error} onRetry={()=>setAttempt(n=>n+1)}/><Button label="Open Books" onPress={()=>router.replace('/books')}/></>:<Loading label="Opening your book and reading timer…"/>}</Screen>;
}
