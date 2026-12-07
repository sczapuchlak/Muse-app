import React, { useState } from 'react';
import { View } from 'react-native';
import { validDate } from '@/lib/dates';
import { isComplete, type StepResult } from '@/lib/routines/engine';
import { parseSpan, span } from '@/lib/routines/model';
import { addMark, removeMark, practised, rested, elapsedOf, type RitualMark, type Session, type SessionLink } from '@/lib/routines/stats';
import { Sheet } from '@native/components/Screen';
import { Button, Chip, Field, Row } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { stores, useModule } from '@native/data/stores';
import { deleteSession, saveLinks, updateSession, useRoutines } from './store';
const words = { done: 'Done', partial: 'Started', skipped: 'Skipped', todo: 'Not reached' } as const;
const marks = (s: Session) => s.links.filter((l): l is RitualMark => l.kind === 'ritual');
const markWord = (m: RitualMark) => m.state === 'applied' ? m.effect === 'minutes' ? `${m.amount} min added` : m.effect === 'check' ? 'checked off' : 'counted' : m.state === 'already' ? 'was already done' : m.state === 'unavailable' ? 'couldn’t be added that day' : m.state === 'reversed' ? 'taken back' : 'not added yet';
/** Read saved snapshots first. Corrections never alter a routine or another day's history. */
export function SessionSheet({ session, today, onClose }: { session: Session; today: string; onClose: () => void }) {
 const s = useRoutines(), [view, store] = useModule(stores.rituals);
 const [editing,setEditing] = useState(false), [confirm,setConfirm] = useState(false), [takeBack,setTakeBack] = useState(true), [busy,setBusy] = useState(false), [error,setError] = useState('');
 const [notes,setNotes] = useState(session.notes ?? ''), [date,setDate] = useState(session.date), [times,setTimes] = useState<Record<string,string>>({}), [statuses,setStatuses] = useState<Record<string,StepResult['status']>>({});
 const real = session.results.filter(r => r.type !== 'rest'), timed = (r: StepResult) => r.type === 'countdown' || r.type === 'stopwatch';
 const value = (r: StepResult) => times[r.key] === undefined ? r.seconds : !times[r.key].trim() || times[r.key].trim() === '0' ? 0 : parseSpan(times[r.key], 'm');
 const undo = marks(session).filter(m => m.state === 'applied'), canWrite = view.loaded && !view.error;
 const results = session.results.map(r => ({ ...r, ...(timed(r) && r.type !== 'rest' ? {seconds:value(r) ?? 0} : {}), ...(statuses[r.key] ? {status:statuses[r.key]} : {}) }));
 const changedTime = practised({results}) !== practised(session), moved = date !== session.date;
 const bad = !validDate(date) || date > today || real.some(r => timed(r) && value(r) === null) || (!!undo.length && (moved || changedTime) && !canWrite);
 const write = (m:RitualMark,on:string,v:number|null) => store.dispatch({type:'entry/set',ritualId:m.id,date:on,value:v,today,now:new Date().toISOString()});
 async function reverse(ms:RitualMark[]) {
  for (const m of ms) {
   const other = m.effect === 'check' ? s.sessions.find(x => x.id !== session.id && x.date === session.date && marks(x).some(y => y.id === m.id && (y.state === 'already' || y.state === 'applied'))) : undefined;
   if (other) { await saveLinks(other.id,other.links.map(l => l.kind === 'ritual' && l.id === m.id ? {...l,state:'applied'} : l)); continue; }
   const r = removeMark(m,session.date,store.getSnapshot().state); if (r) write(m,session.date,r.value);
  }
 }
 async function save() {
  if (bad || busy) return; setBusy(true); setError('');
  try {
   const status = isComplete(results) ? 'complete' : 'partial';
   if (!(await updateSession(session.id,{results,date,status,notes:notes.trim() || null}))) return;
   const before = practised(session), after = practised({results});
   const follow = undo.filter(m => moved || (m.effect === 'minutes' && after !== before));
   if (follow.length) {
    if (moved) await reverse(follow);
    const links:SessionLink[] = session.links.map(l => {
     if (l.kind !== 'ritual' || !follow.includes(l)) return l;
     const amount = l.effect === 'minutes' ? Math.max(0,Math.round(l.amount * (before ? after/before : 1))) : l.amount;
     if (moved) { const next = {...l,amount,state:'pending' as const}, r = addMark(next,date,store.getSnapshot().state); if (typeof r === 'string') return {...next,state:r}; write(l,date,r.value); return {...next,state:'applied' as const}; }
     const now = store.getSnapshot().state.entries.find(e => e.ritualId === l.id && e.date === date); if (now && !now.outcome) write(l,date,Math.max(0,now.value-l.amount+amount) || null);
     return {...l,amount};
    });
    await saveLinks(session.id,links);
   }
   onClose();
  } catch { setError('The correction saved, but its Ritual links need attention. Reopen the session before trying again.'); }
  finally { setBusy(false); }
 }
 async function remove() {
  if (busy || (takeBack && undo.length && !canWrite)) return; setBusy(true);
  try { if (await deleteSession(session.id)) { if (takeBack && canWrite) await reverse(undo); onClose(); } } catch { setError('The session was removed, but its Ritual entries need attention.'); } finally { setBusy(false); }
 }
 async function addNow(m:RitualMark) {
  if (!canWrite || busy) return; setBusy(true);
  try { const r=addMark(m,session.date,store.getSnapshot().state); await saveLinks(session.id,session.links.map(l => l.kind==='ritual' && l.id===m.id ? {...m,state:typeof r==='string'?r:'applied'} : l)); if(typeof r!=='string')write(m,session.date,r.value); onClose(); } catch {setError('That Ritual link didn’t save. Try again.');} finally{setBusy(false);}
 }
 const facts=[{label:session.mode==='pomodoro'?'Focus':'Practice',value:practised(session)},{label:session.mode==='pomodoro'?'Breaks':'Rest',value:rested(session)},{label:'Paused',value:session.pausedSeconds},{label:'Start to finish',value:elapsedOf(session)}];
 return <Sheet visible title={session.name} onClose={onClose}>
  <View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}><Text variant="heading">{session.date}</Text><Text variant="label">{session.status==='complete'?'Complete':'Partial'}</Text></View>
  <Text variant="meta" tone="muted">{new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:session.timeZone}).format(new Date(session.startedAt))} – {new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:session.timeZone}).format(new Date(session.endedAt))} · {session.timeZone}</Text>
  <Card pad={10}><View style={{flexDirection:'row',flexWrap:'wrap',gap:12,justifyContent:'space-between'}}>{facts.filter((f,i)=>!i||f.value>0).map(f=><View key={f.label}><Text variant="heading">{span(f.value)}</Text><Text variant="meta" tone="muted">{f.label}</Text></View>)}</View></Card>
  {editing ? <>
   <DateField label="Day" value={date} onChange={d=>d&&setDate(d)} />
   {real.map(r=><Card key={r.key} pad={10}><View style={{gap:6}}><Text variant="label">{r.name}{r.side?` · ${r.side}`:''}{r.set?` · ${r.set}`:''}</Text>{timed(r)?<Field label="Time" accessibilityLabel={`Time for ${r.name}`} value={times[r.key]??span(r.seconds)} onChangeText={v=>setTimes({...times,[r.key]:v})}/>:null}<View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{(Object.keys(words) as StepResult['status'][]).map(k=><Chip key={k} label={words[k]} selected={(statuses[r.key]??r.status)===k} onPress={()=>setStatuses({...statuses,[r.key]:k})}/>)}</View></View></Card>)}
   <Field label="Note" accessibilityLabel="Session note" value={notes} onChangeText={setNotes} multiline maxLength={2000}/>
   {bad?<Text variant="meta" tone="urgency">Use a day up to today and times like 45s, 5 min or 1:30. Linked Rituals must be available before moving their marks.</Text>:null}
   <View style={{flexDirection:'row',gap:8}}><Button label="Save correction" disabled={bad||busy} busy={busy} onPress={()=>void save()} style={{flex:1}}/><Button kind="secondary" label="Cancel edit" onPress={()=>setEditing(false)}/></View>
  </> : <>
   {session.notes?<Text variant="quote">{session.notes}</Text>:null}
   <Card pad={8}>{real.map(r=><Row key={r.key} title={`${r.emoji?`${r.emoji} `:''}${r.name}${r.side?` · ${r.side}`:''}${r.set?` · ${r.set}`:''}`} detail={words[r.status]} trailing={<Text variant="label">{r.seconds?span(r.seconds):'—'}{r.target?` / ${span(r.target)}`:''}</Text>}/>)}</Card>
   {session.links.map(l=><Row key={l.kind+l.id} title={l.name} detail={l.kind==='ritual'?markWord(l):'practised toward'} trailing={l.kind==='ritual'&&l.state==='pending'?<Button compact label="Add it now" disabled={!canWrite||busy} onPress={()=>void addNow(l)}/>:undefined}/>)}
   {confirm?<Card><View style={{gap:8}}><Text variant="body">Remove this session from your history?</Text>{undo.length?<Row title="Also take back Ritual marks" detail={undo.map(m=>m.name).join(', ')} trailing={<Chip label={takeBack?'Yes':'No'} selected={takeBack} onPress={()=>setTakeBack(!takeBack)}/>}/>:null}{takeBack&&undo.length&&!canWrite?<Text variant="meta" tone="urgency">Wait for Rituals to load before taking back its marks.</Text>:null}<View style={{flexDirection:'row',gap:8}}><Button label="Keep it" kind="secondary" onPress={()=>setConfirm(false)} style={{flex:1}}/><Button label="Remove session" kind="danger" busy={busy} disabled={!!(takeBack&&undo.length&&!canWrite)} onPress={()=>void remove()} style={{flex:1}}/></View></View></Card>:<View style={{flexDirection:'row',gap:8}}><Button label="Correct it" kind="secondary" onPress={()=>setEditing(true)} style={{flex:1}}/><Button label="Remove" kind="ghost" onPress={()=>setConfirm(true)}/></View>}
  </>}
  {error||s.error?<Text variant="meta" tone="urgency">{error||s.error}</Text>:null}
 </Sheet>;
}
