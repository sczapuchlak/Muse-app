import React,{useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {Alert,Pressable,View} from 'react-native';
import {emotionalRecords} from '@/lib/data/daily-store';
import {emotionCatalog} from '@/lib/emotions';
import {recordedFeelings} from '@/lib/feelings';
import {moodQuadrants,type EmotionQuadrant} from '@/lib/models';
import {moodSummary} from '@/lib/mood';
import {dayPulse} from '@/lib/data/daily-projections';
import {shiftDate,weekDates,dateLabel} from '@/lib/dates';
import {Screen} from '@native/components/Screen';
import {Text} from '@native/components/Text';
import {Button,IconButton,Row} from '@native/components/Controls';
import {ErrorState,Loading,SaveStatus} from '@native/components/Feedback';
import {useDay,useSelectedDate,shortDate} from '@native/data/hooks';
import {useTheme} from '@native/theme/ThemeProvider';
import {withAlpha} from '@native/theme/ink';
import {DailyCard,CardHeading} from '@native/features/today/DailyCard';
import {MoodCard} from '@native/features/today/cards/MoodCard';
import {DayInThreeCard} from '@native/features/today/cards/DayInThreeCard';
import {DayPulseCard} from '@native/features/today/cards/DayPulseCard';
import {WellnessNav,WellnessDate} from '@native/features/wellness/WellnessNav';
import {openModule} from '@native/navigation/openModule';

/** Same capture cards and composition as Web MoodCheckInLayout, backed by the one DailyStore. */
export function MoodScreen(){
 const sel=useSelectedDate(),daily=useDay(sel.date),store=daily.store,snapshot=useSyncExternalStore(store.subscribe,store.getSnapshot),{theme:{c}}=useTheme();
 const [history,setHistory]=useState(sel.date),[browse,setBrowse]=useState(false),[earlier,setEarlier]=useState(90),[picked,setPicked]=useState(sel.date);
 const week=weekDates(history),start=browse?shiftDate(history,-earlier):week[0]!;
 useEffect(()=>{void store.loadRange(start,week[6]!);},[store,start,week[6]]);
 const records=useMemo(()=>emotionalRecords(snapshot.days),[snapshot.days]);
 const active=records.find(r=>r.date===sel.date&&r.period===store.period(sel.date));
 const chosen=active?recordedFeelings(active,emotionCatalog):[];
 const summary=moodSummary(records,emotionCatalog,Object.entries(snapshot.days).map(([date,day])=>dayPulse(date,day)));
 const colors:Record<EmotionQuadrant,string>={red:c.moodRed,yellow:c.moodYellow,blue:c.moodBlue,green:c.moodGreen};
 const historyRecords=records.filter(r=>r.date>=start&&r.date<=week[6]!),day=week.includes(picked)?picked:week[0]!,selected=historyRecords.filter(r=>r.date===day);
 const status=daily.status;
 return <Screen title="Wellness" compactMantra back actions={<SaveStatus view={status??{}}/>} toolbar={<View style={{gap:16,marginTop:8,marginBottom:8}}><WellnessDate date={sel.date} today={sel.today} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday}/><WellnessNav current="mood" date={sel.date}/></View>}>
  {!status?.loaded&&!status?.error?<Loading/>:null}{status?.error?<ErrorState message={status.error} onRetry={()=>store.retry(sel.date)} onDiscard={status.conflict?()=>void store.discard(sel.date):undefined}/>:null}
  <MoodCard key={sel.date} date={sel.date}/>
  <DayInThreeCard date={sel.date}/><DayPulseCard date={sel.date}/>
  <DailyCard tone={2}><CardHeading title="Emotional Landscape" icon="mood"/><Text variant="body" tone="muted">Different families of feeling. More than one can belong.</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:10}}>{(['red','yellow','blue','green'] as const).map(q=><View key={q} style={{width:'47%',flexGrow:1,padding:12,gap:5,borderRadius:14,borderWidth:1,borderColor:withAlpha(colors[q],.55),backgroundColor:withAlpha(colors[q],.08)}}><Text variant="label" color={colors[q]}>● {moodQuadrants[q].label}</Text><Text variant="meta" tone="muted">{moodQuadrants[q].energy} energy · {moodQuadrants[q].pleasantness}</Text><Text variant="body">{chosen.filter(f=>f.quadrant===q).map(f=>f.name).join(' · ')||'—'}</Text></View>)}</View><Text variant="meta" tone="muted" style={{marginTop:8}}>These are emotional families, separate from your Day Pulse Energy score.</Text></DailyCard>
  <DailyCard tone={2}><CardHeading title="Your emotional history" icon="mood"/><Text variant="meta" tone="muted">Only the moments you’ve recorded. Each day’s full Dayprint lives in Insights.</Text><View style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{transform:[{rotate:'90deg'}]}}><IconButton icon="chevron" label="Previous history week" onPress={()=>{setBrowse(false);setHistory(shiftDate(history,-7));}}/></View><Text variant="meta" style={{flex:1}}>{shortDate(week[0]!)} – {shortDate(week[6]!)}</Text><View style={{transform:[{rotate:'-90deg'}]}}><IconButton icon="chevron" label="Next history week" onPress={()=>{setBrowse(false);setHistory(shiftDate(history,7));}}/></View></View><Button compact kind="ghost" label="Browse History" onPress={()=>setBrowse(!browse)}/>
  {browse?<View style={{gap:4}}>{[...new Set(historyRecords.map(r=>r.date))].sort().reverse().map(d=><Button key={d} compact kind="ghost" label={dateLabel(d)} onPress={()=>{setHistory(d);setPicked(d);setBrowse(false);}}/>)}<Button compact kind="ghost" label="Load earlier days" onPress={()=>setEarlier(n=>n+90)}/></View>:null}
  <View style={{flexDirection:'row',gap:3,marginVertical:8}}>{week.map((d,i)=>{const feelings=historyRecords.filter(r=>r.date===d).flatMap(r=>recordedFeelings(r,emotionCatalog));return <Pressable key={d} accessibilityRole="button" accessibilityLabel={`Mood history ${d}`} accessibilityState={{selected:d===day}} onPress={()=>setPicked(d)} style={{flex:1,minHeight:78,alignItems:'center',justifyContent:'center',gap:4,borderRadius:12,borderWidth:1,borderColor:d===day?c.selectedBorder:'transparent',backgroundColor:d===day?c.washPrimary:c.surfaceSubtle}}><Text variant="meta">{'MTWTFSS'[i]}</Text><Text variant="label">{Number(d.slice(-2))}</Text><Text>{feelings[0]?.emoji??'·'}</Text><View style={{flexDirection:'row',gap:2}}>{feelings.slice(0,4).map((f,j)=><View key={j} style={{width:4,height:4,borderRadius:2,backgroundColor:colors[f.quadrant]}}/>)}</View></Pressable>;})}</View>
  <Text variant="heading">{dateLabel(day)}</Text><Button compact kind="ghost" label="Open Dayprint" onPress={()=>openModule(`/insights?period=day&date=${day}`)}/>
  {!selected.length?<Text variant="meta" tone="muted">No check-in on this day. That’s allowed.</Text>:selected.map(r=><View key={r.id} style={{gap:6,paddingVertical:10,borderTopWidth:1,borderColor:c.divider}}><Row title={r.period==='morning'?'Morning':'Evening'} leading={<Text>{r.period==='morning'?'☀️':'🌙'}</Text>} trailing={<IconButton icon="trash" label={`Delete ${r.period} check-in on ${r.date}`} onPress={()=>Alert.alert('Delete this check-in?','Its feelings, influences and reflection will be removed. Other daily records stay intact.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>store.edit(r.date,{kind:'delete',id:r.id})}])}/>} onPress={()=>sel.set(r.date)}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{recordedFeelings(r,emotionCatalog).map(f=><View key={f.id} style={{padding:7,borderRadius:99,borderWidth:1,borderColor:colors[f.quadrant],backgroundColor:withAlpha(colors[f.quadrant],.1)}}><Text variant="meta">{f.emoji} {f.name}</Text></View>)}</View>{r.causeTagIds.length?<Text variant="meta" tone="muted">Alongside {r.causeTagIds.map(id=>snapshot.influences.find(i=>i.id===id)?.name).filter(Boolean).join(' · ')}</Text>:null}{r.reflection?<Text variant="body">{r.reflection}</Text>:null}</View>)}
  </DailyCard>
  <DailyCard tone={3}><CardHeading title="A few things you’ve noticed" icon="insights"/>{!summary.count?<Text variant="body" tone="muted">Your own patterns will appear as you log. No conclusions to rush into.</Text>:<><Text variant="eyebrow">Frequently Felt</Text>{summary.frequentFeelings.map(f=><Row key={f.id} title={`${f.emoji??''} ${f.name}`} trailing={<Text variant="meta">{f.count} selections</Text>}/>)}<Text variant="eyebrow">Day Pulse</Text>{(['energy','stress','overallDay'] as const).map(k=><Row key={k} title={k==='overallDay'?'Overall Day':k==='energy'?'Energy':'Stress'} detail={`${summary.signals[k].count} recorded days`} trailing={<Text variant="numeric">{summary.signals[k].average?.toFixed(1)??'—'}</Text>}/>)}</>}<Text variant="meta" tone="muted">{summary.count} recorded check-ins in loaded history. Influences are context, not proof of cause.</Text></DailyCard>
 </Screen>;
}
