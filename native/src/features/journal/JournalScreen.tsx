import React,{useRef,useState} from 'react';
import {RefreshControl,ScrollView} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useLocalSearchParams} from 'expo-router';
import {Screen} from '@native/components/Screen';
import {ErrorState,Loading} from '@native/components/Feedback';
import {useToday} from '@native/data/hooks';
import {layout} from '@native/theme/tokens';
import {useJournal,loadJournalCache} from './data';
import {EntryScreen,type EntryParams} from './EntryScreen';
import {JournalHeader,JournalToday,type JournalTab} from './JournalHeader';
import {JournalInsights} from './JournalInsights';
import {JournalHistory} from './JournalHistory';
/** One Journal workspace; History and Insights retain the original owners and open entries on this page. */
export function JournalScreen(){
 const params=useLocalSearchParams<{view?:string;journal?:string;tag?:string;week?:string}>(),insets=useSafeAreaInsets(),today=useToday(),{state,loading,error}=useJournal();
 const [journalId,setJournalId]=useState(params.journal??''),[tagId,setTagId]=useState(params.tag??''),[tab,setTab]=useState<JournalTab>(params.view==='history'||params.view==='insights'?params.view:'today'),[workspace,setWorkspace]=useState<(EntryParams&{key:number})|null>(null),[pageH,setPageH]=useState(0),[insightWeek,setInsightWeek]=useState<string|undefined>(params.week);
 const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null),openWorkspace=(p:EntryParams)=>{setWorkspace({...p,key:Date.now()});setTab('today');};
 return <Screen title="Journal" scroll={false} toolbar={<JournalHeader state={state} tab={tab} setTab={setTab} journalId={journalId} setJournalId={setJournalId} onNew={journal=>openWorkspace({id:'new',journal})}/>}>
  {tab==='today'&&workspace?<EntryScreen key={workspace.key} initial={workspace} embedded onClose={()=>setWorkspace(null)}/>:<ScrollView ref={scroll} onLayout={e=>setPageH(e.nativeEvent.layout.height)} contentContainerStyle={{paddingHorizontal:layout.gutter,paddingBottom:insets.bottom+96}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshControl={<RefreshControl refreshing={loading&&!!state} onRefresh={()=>void loadJournalCache(true)}/>}>
   {error?<ErrorState message={error} onRetry={()=>void loadJournalCache(true)}/>:null}
   {!state?<Loading label="Opening your journal…"/>:tab==='today'?<JournalToday state={state} today={today} journalId={journalId} onHistory={()=>setTab('history')} height={Math.max(0,pageH-insets.bottom-100)} onWrite={(text,date,journal)=>openWorkspace({id:'new',text,date,journal})} onOpen={id=>openWorkspace({id})}/>:tab==='history'?<JournalHistory state={state} today={today} initialJournal={journalId} initialTag={tagId} onOpen={id=>openWorkspace({id})} onInsights={start=>{setInsightWeek(start);setTab('insights');}} onJump={y=>scroll.current?.scrollTo({y,animated:true})}/>:<JournalInsights key={insightWeek??'current'} initialWeek={insightWeek} state={state} today={today} onOpen={id=>openWorkspace({id})} onFilter={(kind,id)=>{if(kind==='journal')setJournalId(id);else setTagId(id);setTab('history');}}/>}
  </ScrollView>}
 </Screen>;
}
