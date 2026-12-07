import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { doneCount, holds, practised, rangeOf, shares, total, weekSummary, weeklyTotals, type Session } from '@/lib/routines/stats';
import { span } from '@/lib/routines/model';
import { Card } from '@native/components/Surfaces';
import { Section } from '@native/components/Screen';
import { Button, Row, Segmented } from '@native/components/Controls';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { monthDay } from '@native/data/hooks';
import { SessionSheet } from './SessionSheet';

type Range = 'week'|'last'|'month'|'all';
/** Same canonical practice totals as Web: rest and pauses are never practice time. */
export function Practice({ sessions, today }: { sessions:Session[]; today:string }) {
 const {theme} = useTheme(), c = theme.c;
 const [range,setRange] = useState<Range>('week'), [pick,setPick] = useState(''), [week,setWeek] = useState<number|null>(null);
 const hit = rangeOf(sessions,today,range), rows = shares(hit), timed = rows.filter(r=>r.seconds>0), sum = total(hit);
 const w = weekSummary(sessions,today), trend = weeklyTotals(sessions,today), max = Math.max(60,...w.days.flatMap(d=>[d.seconds,d.before])), top = Math.max(60,...trend.map(t=>t.seconds));
 const all = holds(sessions), h = all.find(x=>x.key===pick) ?? all[0], colors=[c.primary,c.secondary,c.pop,c.cardIcon2,c.focus,c.star1,c.star2,c.star3];
 const radius=43, circumference=2*Math.PI*radius; let offset=0;
 return <>
  <Card pad={12}><Section title="Where time went">
   <Segmented value={range} onChange={setRange} options={[{value:'week',label:'This week'},{value:'last',label:'Last week'},{value:'month',label:'30 days'},{value:'all',label:'All time'}]}/>
   {timed.length?<View style={{flexDirection:'row',alignItems:'center',gap:12}}>
    <View style={{width:104,height:104,alignItems:'center',justifyContent:'center'}} accessibilityLabel={`Practice time: ${span(sum)}`}><Svg width={104} height={104} style={{position:'absolute'}}>{timed.map((r,i)=>{const start=offset;offset+=r.seconds;return <Circle key={r.key} cx={52} cy={52} r={radius} fill="none" stroke={colors[i%colors.length]} strokeWidth={9} strokeDasharray={`${r.seconds/sum*circumference} ${circumference}`} strokeDashoffset={-start/sum*circumference} rotation={-90} origin="52,52"/>;})}</Svg><Text variant="heading">{sum<3600?Math.round(sum/60)||'<1':(sum/3600).toFixed(1)}</Text><Text variant="meta" tone="muted">{sum<3600?'minutes':'hours'}</Text></View>
    <View style={{flex:1}}><Pages items={timed} label="Activities" render={(r,i)=><View key={r.key} style={{flexDirection:'row',gap:6,paddingVertical:4,alignItems:'center'}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:colors[i%colors.length]}}/><View style={{flex:1}}><Text variant="label">{r.emoji?`${r.emoji} `:''}{r.name}</Text><Text variant="meta" tone="muted">{r.sessions} session{r.sessions===1?'':'s'}</Text></View><Text variant="label">{span(r.seconds)}</Text></View>}/></View>
   </View>:<Text variant="body" tone="muted">{rows.length?`${hit.length} sessions without a timer in this window.`:'Nothing recorded in this window.'}</Text>}
  </Section></Card>
  <Card pad={12}><Section title="Week by week" detail="This week beside last week, up to the same weekday">
   <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Text variant="numeric">{span(w.seconds)}</Text><Text variant="meta" tone="muted" style={{flex:1}}>{!w.before?'A fresh start beside last week.':`${span(Math.abs(w.seconds-w.beforeByNow))} ${w.seconds>=w.beforeByNow?'more':'less'} than this time last week.\nLast week held ${span(w.before)} in all.`}</Text></View>
   <View style={{flexDirection:'row',gap:6,height:74,alignItems:'flex-end'}}>{w.days.map((d,i)=><View key={d.date} accessibilityLabel={`${d.date}: ${span(d.seconds)}, last week ${span(d.before)}`} style={{flex:1,alignItems:'center',gap:3}}><View style={{flexDirection:'row',alignItems:'flex-end',gap:2,height:50}}><View style={{width:7,height:Math.max(2,d.before/max*50),backgroundColor:withAlpha(c.primary,.25),borderRadius:3}}/><View style={{width:7,height:Math.max(2,d.seconds/max*50),backgroundColor:c.primary,borderRadius:3}}/></View><Text variant="meta" tone="muted">{'MTWTFSS'[i]}</Text></View>)}</View>
   <Text variant="meta" tone="muted">{week===null?'Last eight weeks':`${monthDay(trend[week].start)} – ${monthDay(trend[week].end)} · ${span(trend[week].seconds)} · ${trend[week].sessions} sessions`}</Text>
   <View style={{height:54}}><Svg width="100%" height={54} viewBox="0 0 280 54" preserveAspectRatio="none"><Polyline points={trend.map((t,i)=>`${i*40},${48-t.seconds/top*40}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2}/></Svg><View style={{position:'absolute',inset:0,flexDirection:'row'}}>{trend.map((t,i)=><Pressable key={t.start} accessibilityRole="button" accessibilityLabel={`Week of ${monthDay(t.start)}: ${span(t.seconds)}, ${t.sessions} sessions`} onPress={()=>setWeek(i)} style={{flex:1,minHeight:44}}/>)}</View></View>
  </Section></Card>
  <Section title="Recent practice" detail={`${sessions.length} sessions in all`}><SessionHistory sessions={sessions} today={today}/></Section>
  <Card pad={12}><Section title="Hold history">
   {h?<><ChoiceMenu label="Movement" value={h.key} options={all.map(x=>({id:x.key,label:x.name}))} onSelect={setPick}/><View style={{flexDirection:'row',gap:12,justifyContent:'space-between'}}><View><Text variant="numeric">{span(h.best)}</Text><Text variant="meta" tone="muted">longest hold</Text></View><View><Text variant="numeric">{h.points.length}</Text><Text variant="meta" tone="muted">sessions</Text></View></View>
    <Pages items={[...h.points].reverse()} label="Holds" render={(p,i)=><Row key={p.at+i} title={monthDay(p.date)} detail={p.target?`Target that day: ${span(p.target)}`:undefined} trailing={<Text variant="label">{p.left!==null?`L ${span(p.left)} `:''}{p.right!==null?`R ${span(p.right)} `:''}{p.both!==null?span(p.both):''}</Text>}/>} />
   </>:<Text variant="body" tone="muted">Holds you time inside a routine collect here, one movement at a time.</Text>}
  </Section></Card>
 </>;
}
export function SessionHistory({sessions,today}:{sessions:Session[];today:string}) {
 const [id,setId] = useState<string|null>(null), session = sessions.find(s=>s.id===id);
 return <><Card pad={8}><Pages items={sessions} label="Sessions" render={s=>{const n=doneCount(s);return <Row key={s.id} title={`${s.emoji?`${s.emoji} `:''}${s.name}`} detail={`${monthDay(s.date)} · ${s.mode==='sequence'?`${n.done}/${n.total} steps`:s.mode}${s.notes?' · note':''}`} trailing={<View style={{alignItems:'flex-end'}}><Text variant="label">{span(practised(s))}</Text><Text variant="meta" tone="muted">{s.status==='complete'?'Complete':'Partial'}</Text></View>} onPress={()=>setId(s.id)}/>;}}/>{!sessions.length?<Text variant="meta" tone="muted">Sessions you save show up here.</Text>:null}</Card>{session?<SessionSheet key={session.id} session={session} today={today} onClose={()=>setId(null)}/>:null}</>;
}
function Pages<T>({items,label,render}:{items:T[];label:string;render:(value:T,index:number)=>React.ReactNode}) {
 const [page,setPage]=useState(0), last=Math.max(0,Math.ceil(items.length/5)-1), at=Math.min(page,last), start=at*5;
 return <>{items.slice(start,start+5).map((value,i)=>render(value,start+i))}{last>0?<View style={{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:6}}><Button compact kind="ghost" label={`Previous ${label}`} disabled={!at} onPress={()=>setPage(at-1)}/><Text variant="meta" tone="muted">{start+1}–{Math.min(items.length,start+5)} of {items.length}</Text><Button compact kind="ghost" label={`Next ${label}`} disabled={at===last} onPress={()=>setPage(at+1)}/></View>:null}</>;
}
