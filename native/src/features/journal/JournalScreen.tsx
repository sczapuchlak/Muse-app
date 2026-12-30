import React,{useEffect,useRef,useState} from 'react';
import {RefreshControl,ScrollView,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useLocalSearchParams} from 'expo-router';
import {Text} from '@native/components/Text';
import {MuseButton} from '@native/components/MusePrimitives';
import {entryTitle,type Conversation} from '@/lib/journal/model';
import {Screen} from '@native/components/Screen';
import {ErrorState,Loading} from '@native/components/Feedback';
import {useToday} from '@native/data/hooks';
import {layout,header} from '@native/theme/tokens';
import {useJournal,loadJournalCache} from './data';
import type {JournalPhoto} from './media';
import {EntryScreen,type EntryParams} from './EntryScreen';
import {JournalHeader,JournalToday,type JournalTab} from './JournalHeader';
import {JournalInsights} from './JournalInsights';
import {JournalHistory} from './JournalHistory';
/** One Journal workspace; History and Insights retain the original owners and open entries on this page. */
export function JournalScreen(){
 const params=useLocalSearchParams<{view?:string;journal?:string;tag?:string;week?:string;entry?:string;continue?:string;highlight?:string;message?:string}>(),insets=useSafeAreaInsets(),today=useToday(),{state,loading,error}=useJournal();
 const [journalId,setJournalId]=useState(params.journal??''),[saved,setSaved]=useState<Conversation|null>(null),[tagId,setTagId]=useState(params.tag??''),[tab,setTab]=useState<JournalTab>(params.view==='history'||params.view==='insights'?params.view:'today'),[workspace,setWorkspace]=useState<(EntryParams&{key:number;photos?:JournalPhoto[]})|null>(null),[pageH,setPageH]=useState(0),[insightWeek,setInsightWeek]=useState<string|undefined>(params.week);
 const scroll=useRef<React.ComponentRef<typeof ScrollView>>(null),openWorkspace=(p:EntryParams&{photos?:JournalPhoto[]})=>{setSaved(null);setWorkspace({...p,key:Date.now()});setTab('today');};
 const handledRoute=useRef('');
 useEffect(()=>{const key=JSON.stringify(params);if(handledRoute.current===key)return;if((params.entry||params.continue)&&!state)return;handledRoute.current=key;
  if(params.entry)openWorkspace({id:params.entry,highlight:params.highlight,message:params.message});
  else if(params.continue)openWorkspace({id:'new',continueFrom:params.continue,journal:state?.conversations.find(c=>c.id===params.continue)?.journalId});
  else if(params.view==='history'){setWorkspace(null);setTab('history');if(params.tag)setTagId(params.tag);if(params.journal)setJournalId(params.journal);}
  else if(params.view==='insights'){setWorkspace(null);setTab('insights');if(params.week)setInsightWeek(params.week);}
 },[params.entry,params.continue,params.view,params.tag,params.journal,params.week,params.highlight,params.message,state]);
 return <Screen title="Journal" scroll={false} toolbar={<JournalHeader state={state} tab={tab} setTab={setTab} journalId={journalId} setJournalId={setJournalId} onNew={journal=>openWorkspace({id:'new',journal})}/>}>
  {tab==='today'&&workspace?<EntryScreen key={workspace.key} initial={workspace} initialPhotos={workspace.photos} onOpenEntry={id=>openWorkspace({id})} onContinue={c=>openWorkspace({id:'new',journal:c.journalId,continueFrom:c.id})} onFinished={c=>{setSaved(c);setWorkspace(null);setTab('today');}} onFilter={id=>{setTagId(id);setWorkspace(null);setTab('history');}} embedded onClose={()=>setWorkspace(null)}/>:<ScrollView ref={scroll} onLayout={e=>setPageH(e.nativeEvent.layout.height)} contentContainerStyle={{paddingHorizontal:layout.gutter,paddingTop:header.content,paddingBottom:12}} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets refreshControl={<RefreshControl refreshing={loading&&!!state} onRefresh={()=>void loadJournalCache(true)}/>}>
   {error?<ErrorState message={error} onRetry={()=>void loadJournalCache(true)}/>:null}
   {tab==='today'&&saved?<View accessibilityLiveRegion="polite" style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap',paddingVertical:8}}><Text variant="meta">Saved “{entryTitle(saved)}”.{saved.analysisStatus==='pending'?' · the analysis is on its way':''}</Text><MuseButton label="Open it" onPress={()=>openWorkspace({id:saved.id})}/></View>:null}
   {!state?<Loading label="Opening your journal…"/>:tab==='today'?<JournalToday state={state} today={today} journalId={journalId} onHistory={()=>setTab('history')} height={Math.max(0,pageH-12-header.content)} onWrite={(text,date,journal,photos)=>openWorkspace({id:'new',text,date,journal,photos})} onOpen={id=>openWorkspace({id})}/>:tab==='history'?<JournalHistory state={state} today={today} initialJournal={journalId} initialTag={tagId} onOpen={(id,highlight)=>openWorkspace({id,highlight})} onInsights={start=>{setInsightWeek(start);setTab('insights');}} onJump={y=>scroll.current?.scrollTo({y,animated:true})}/>:<JournalInsights key={insightWeek??'current'} initialWeek={insightWeek} state={state} today={today} onOpen={id=>openWorkspace({id})} onFilter={(kind,id)=>{if(kind==='journal')setJournalId(id);else setTagId(id);setTab('history');}}/>}
  </ScrollView>}
 </Screen>;
}
