import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { parseStepLine, activityToSequence, duplicateRoutine, defaultPomodoro, newStep, stepTypes, span, LIMITS, type Routine, type Step, type StepType } from '@/lib/routines/model';
import { weekSummary, practiceTitle } from '@/lib/routines/stats';
import { linkable } from '@/lib/routines/stats';
import { Screen, Section, Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Row, Segmented, Stepper } from '@native/components/Controls';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { DraggableList, moved } from '@native/components/DraggableList';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { useToday, monthDay } from '@native/data/hooks';
import { stores, useModule } from '@native/data/stores';
import { archiveRoutine, beginRoutine, beginTimer, deleteRoutine, loadRoutines, orderRoutines, saveRoutine, saveSettings, saveTemplate, deleteTemplate, useRoutineLibrary } from './store';

import { Practice, SessionHistory } from './Practice';

/** Routines & timers: start one, start a quick timer, reorder your library, see this week's practice. */
export function RoutinesScreen() {
  const s = useRoutineLibrary();
  const today = useToday();
  const [quick, setQuick] = useState(false);
  const [filter,setFilter] = useState<'all'|'sequence'|'activity'|'archived'>('all'), [search,setSearch] = useState('');
  const active = s.routines.filter(r => (filter==='archived'?!!r.archivedAt:!r.archivedAt) && (filter==='all'||filter==='archived'||r.kind===filter) && `${r.name} ${r.description??''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const week = weekSummary(s.sessions, today);
  return (
    <Screen title="Rituals" back toolbar={<ModuleTabs tabs={moduleTabs.rituals} current="routines" />} actions={<><IconButton icon="timer" label="Quick timer" onPress={() => setQuick(true)} /><IconButton icon="plus" filled label="New routine" onPress={() => router.push('/routines/edit')} /></>}
      onRefresh={() => void loadRoutines(true)}>
      {s.error ? <ErrorState message={s.error} onRetry={() => void loadRoutines(true)} /> : null}
      {!s.loaded && !s.error ? <Loading label="Opening your routines…" /> : null}
      {s.loaded ? (
        <>
          <Card>
            <Section title={practiceTitle(week)} detail={`${span(week.seconds)} this week · ${week.sessions} session${week.sessions === 1 ? '' : 's'}`}>
              <WeekBars days={week.days} />
            </Section>
          </Card>
          <Section title="Your routines" detail={active.length ? 'Hold the grip to reorder' : undefined}>
            <Field accessibilityLabel="Search routines" placeholder="Search routines…" value={search} onChangeText={setSearch}/>
            <Segmented value={filter} onChange={setFilter} options={[{value:'all',label:'All'},{value:'sequence',label:'Sequences'},{value:'activity',label:'Activities'},{value:'archived',label:'Archived'}]}/>
            {active.length ? (
              <Card pad={8}>
                <DraggableList items={active} keyOf={(r) => r.id} onMove={(a, b) => void orderRoutines(moved(active, a, b).map((r) => r.id))}
                  render={(r) => <RoutineRow r={r} />} />
              </Card>
            ) : <Card><Empty icon="timer" title={search||filter!=='all'?'No matching routines':'No routines yet'} detail="A morning sequence, a stretch, a focus block." action={{ label: 'Build one', onPress: () => router.push('/routines/edit') }} /></Card>}
          </Section>
          <Practice sessions={s.sessions} today={today}/>
        </>
      ) : null}
      <QuickTimer visible={quick} onClose={() => setQuick(false)} presets={s.settings.presets} pomodoro={s.settings.pomodoro} />
    </Screen>
  );
}
function WeekBars({ days }: { days: { date: string; seconds: number }[] }) {
  const { theme } = useTheme();
  const max = Math.max(1, ...days.map((d) => d.seconds));
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end', height: 46 }} accessibilityLabel={days.map((d) => `${monthDay(d.date)}: ${span(d.seconds)}`).join(', ')}>
      {days.map((d) => (
        <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
          <View style={{ width: '70%', height: Math.max(3, (d.seconds / max) * 30), borderRadius: 3, backgroundColor: d.seconds ? theme.c.cardIcon2 : withAlpha(theme.c.cardMuted, 0.2) }} />
          <Text variant="meta" tone="muted" style={{ fontSize: 10 }}>{monthDay(d.date).split(' ')[1]}</Text>
        </View>
      ))}
    </View>
  );
}

function RoutineRow({ r }: { r: Routine }) {
  const detail = r.kind === 'activity' ? (r.timer.mode === 'pomodoro' ? 'Pomodoro' : r.timer.mode === 'stopwatch' ? 'Stopwatch' : `Countdown · ${span(r.timer.seconds ?? 0)}`) : `${r.steps.length} step${r.steps.length === 1 ? '' : 's'}`;
  return (
    <Row title={`${r.emoji ? `${r.emoji} ` : ''}${r.name}`} detail={detail}
      trailing={<IconButton icon="play" filled label={`Start ${r.name}`} onPress={() => { if (r.timer.books) { router.push('/books'); return; } if (!beginRoutine(r)) Alert.alert('A session is already running', 'Finish or discard it first.'); }} />}
      onPress={() => router.push({ pathname: '/routines/[id]', params: { id: r.id } })} />
  );
}

function QuickTimer({ visible, onClose, presets, pomodoro }: { visible: boolean; onClose: () => void; presets: number[]; pomodoro: { focus: number; short: number; long: number; rounds: number } }) {
  const [mode, setMode] = useState<'countdown' | 'stopwatch' | 'pomodoro'>('countdown');
  const [minutes, setMinutes] = useState(presets[0] ?? 15);
  const [name, setName] = useState('');
  const [pomo,setPomo] = useState(pomodoro), [presetText,setPresetText] = useState(presets.join(', '));
  useEffect(()=>{if(visible){setPomo(pomodoro);setPresetText(presets.join(', '));}},[visible,pomodoro,presets]);
  const start = () => {
    const ok = beginTimer({ name: name.trim() || (mode === 'pomodoro' ? 'Focus' : 'Timer'), mode, ...(mode === 'countdown' ? { seconds: minutes * 60 } : {}), ...(mode === 'pomodoro' ? { pomodoro:pomo } : {}) });
    if (!ok) Alert.alert('A session is already running', 'Finish or discard it first.');
    onClose();
  };
  return (
    <Sheet visible={visible} title="Quick timer" onClose={onClose} onDone={start} doneLabel="Start">
      <Segmented value={mode} onChange={setMode} options={[{ value: 'countdown', label: 'Countdown' }, { value: 'stopwatch', label: 'Stopwatch' }, { value: 'pomodoro', label: 'Pomodoro' }]} />
      <Field label="Name (optional)" value={name} onChangeText={setName} maxLength={120} placeholder="Reading, stretching…" />
      {mode === 'countdown' ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{presets.map((p) => <Chip key={p} label={`${p} min`} selected={minutes === p} onPress={() => setMinutes(p)} />)}</View>
          <Stepper label="minutes" unit="min" value={minutes} min={1} max={600} onChange={setMinutes} />
        </View>
      ) : null}
      {mode === 'pomodoro' ? <PomodoroFields value={pomo} onChange={setPomo}/> : null}
      <Field label="Presets in minutes, separated by commas" accessibilityLabel="Timer presets" value={presetText} onChangeText={setPresetText}/>
      <Button compact kind="secondary" label="Save timer defaults" disabled={!presetText.trim()||presetText.split(',').some(v=>!Number.isFinite(Number(v))||Number(v)<1||Number(v)>1440)||presetText.split(',').length>LIMITS.presets} onPress={()=>void saveSettings({presets:presetText.split(',').map(Number),pomodoro:pomo})}/>
      <Button label="Start" icon="play" onPress={start} />
    </Sheet>
  );
}

/** Build or edit a routine: typed lines become steps ("Pigeon 60s each side"), drag to reorder, tap to edit. */
export function RoutineEditor() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const s = useRoutineLibrary();
  const [rituals] = useModule(stores.rituals);
  const existing = s.routines.find((r) => r.id === id);
  const [draft, setDraft] = useState<Routine | null>(null);
  const [line, setLine] = useState('');
  const [editing, setEditing] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (draft || (id && !s.loaded)) return;
    const stamp = new Date().toISOString();
    setDraft(existing ?? { id: crypto.randomUUID(), kind: kind==='activity'?'activity':'sequence', name: '', emoji: null, description: null, paint: null, timer: { mode: 'countdown', seconds: 600 }, links: [], autoAdvance: false, position: s.routines.length, archivedAt: null, createdAt: stamp, updatedAt: stamp, steps: [] });
  }, [s.loaded, existing]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!draft) return <Screen title="Routine" back><Loading /></Screen>;
  const set = (p: Partial<Routine>) => setDraft({ ...draft, ...p });
  const addLine = () => { const st = parseStepLine(line); if (st && draft.steps.length < LIMITS.steps) { set({ steps: [...draft.steps, st] }); setLine(''); } };
  const valid = !!draft.name.trim() && (draft.kind === 'activity' || draft.steps.length > 0);
  async function save() { if (!valid || busy) return; setBusy(true); const ok = await saveRoutine(draft!); setBusy(false); if (ok) router.back(); }
  const ritualLinks = rituals.state.rituals.filter(linkable);
  return (
    <Screen title={existing ? 'Edit routine' : 'New routine'} back actions={<Button compact label="Save" onPress={save} busy={busy} disabled={!valid} />}>
      {s.error ? <ErrorState message={s.error} /> : null}
      <Card>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ width: 64 }}><Field label="Emoji" value={draft.emoji ?? ''} onChangeText={(t) => set({ emoji: Array.from(t).slice(-2).join('') || null })} style={{ textAlign: 'center', fontSize: 20 }} /></View>
            <View style={{ flex: 1 }}><Field accessibilityLabel="Routine name" label="Name" value={draft.name} onChangeText={(name) => set({ name })} maxLength={LIMITS.name} placeholder="Morning stretch" autoFocus={!existing} /></View>
          </View>
          <Field label="About (optional)" value={draft.description ?? ''} onChangeText={(t) => set({ description: t || null })} maxLength={LIMITS.description} />
          {!existing ? <Segmented value={draft.kind} onChange={(kind) => set({ kind })} options={[{ value: 'sequence', label: 'Steps' }, { value: 'activity', label: 'Just a timer' }]} /> : null}
          {draft.kind === 'activity' ? (
            <View style={{ gap: 8 }}>
              <Segmented value={draft.timer.mode} onChange={(mode) => set({ timer: { ...draft.timer, mode } })} options={[{ value: 'countdown', label: 'Countdown' }, { value: 'stopwatch', label: 'Stopwatch' }, { value: 'pomodoro', label: 'Pomodoro' }]} />
              {draft.timer.mode === 'pomodoro' ? <PomodoroFields value={draft.timer.pomodoro??s.settings.pomodoro} onChange={pomodoro=>set({timer:{...draft.timer,pomodoro}})}/> : null}
              {draft.timer.mode === 'countdown' ? <Stepper label="minutes" unit="min" value={Math.round((draft.timer.seconds ?? 600) / 60)} min={1} max={600} onChange={(m) => set({ timer: { ...draft.timer, seconds: m * 60 } })} /> : null}
            </View>
          ) : (
            <Row title="Move on by itself" detail="Five seconds to wait or cancel after a countdown ends" trailing={<Chip label={draft.autoAdvance ? 'On' : 'Off'} selected={draft.autoAdvance} onPress={() => set({ autoAdvance: !draft.autoAdvance })} />} />
          )}
        </View>
      </Card>
      {draft.kind === 'activity' ? <Button compact kind="secondary" label="Grow into a sequence" onPress={()=>setDraft(activityToSequence(draft))}/> : null}
      {draft.kind === 'sequence' ? (
        <Section title="Steps" action={<TemplatePicker templates={s.templates} onPick={x=>set({steps:[...draft.steps,newStep(x.type,x.name,x.config)]})} disabled={draft.steps.length>=LIMITS.steps}/>} detail={`${draft.steps.length} · ${span(draft.steps.reduce((n, x) => n + (x.config.seconds ?? 0) * (x.config.reps ?? 1) * (x.config.bothSides ? 2 : 1), 0))}`}>
          <Card pad={8}>
            <DraggableList items={draft.steps} keyOf={(x) => x.id} onMove={(a, b) => set({ steps: moved(draft.steps, a, b) })}
              render={(x) => <Row title={`${x.config.emoji ? `${x.config.emoji} ` : ''}${x.name}`} detail={stepDetail(x)} onPress={() => setEditing(x)} />} />
            {!draft.steps.length ? <Text variant="meta" tone="muted">Type a step below, like “Pigeon 60s each side” or “Brush teeth”.</Text> : null}
          </Card>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Field accessibilityLabel="Add a step" placeholder="Add a step… (e.g. Plank 45s × 3)" value={line} onChangeText={setLine} returnKeyType="done" blurOnSubmit={false} onSubmitEditing={addLine} /></View>
            <IconButton icon="plus" filled label="Add step" onPress={addLine} />
          </View>
        </Section>
      ) : null}
      {ritualLinks.length ? (
        <Section title="Counts toward" detail="Saving a session checks these off (or adds minutes)">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {ritualLinks.map((r) => { const on = draft.links.some((l) => l.kind === 'ritual' && l.id === r.id); return <Chip key={r.id} label={r.name} selected={on} onPress={() => set({ links: on ? draft.links.filter((l) => !(l.kind === 'ritual' && l.id === r.id)) : [...draft.links, { kind: 'ritual', id: r.id, name: r.name }] })} />; })}
          </View>
        </Section>
      ) : null}
      {existing ? (
        <View style={{ gap: 8 }}>
          <Button kind="secondary" label={existing.archivedAt ? 'Restore' : 'Archive'} onPress={() => { void archiveRoutine(existing.id, !existing.archivedAt); router.back(); }} />
          <Button kind="danger" icon="trash" label="Delete routine" onPress={() => Alert.alert('Delete this routine?', 'Its saved sessions stay in your history.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteRoutine(existing.id); router.back(); } }])} />
        </View>
      ) : null}
      <StepSheet step={editing} onClose={() => setEditing(null)} onSave={(x) => { set({ steps: draft.steps.map((y) => (y.id === x.id ? x : y)) }); setEditing(null); }} onDelete={(x) => { set({ steps: draft.steps.filter((y) => y.id !== x.id) }); setEditing(null); }} onDuplicate={(x) => { if (draft.steps.length>=LIMITS.steps)return; const i = draft.steps.findIndex((y) => y.id === x.id); const copy = newStep(x.type, x.name, x.config); const steps = [...draft.steps]; steps.splice(i + 1, 0, copy); set({ steps }); setEditing(null); }} />
    </Screen>
  );
}
const stepDetail = (x: Step) => [stepTypes.find((t) => t.id === x.type)?.label, x.config.seconds ? span(x.config.seconds) : null, x.config.reps ? `× ${x.config.reps}` : null, x.config.bothSides ? 'each side' : null, x.config.optional ? 'optional' : null].filter(Boolean).join(' · ');

function StepSheet({ step, onClose, onSave, onDelete, onDuplicate }: { step: Step | null; onClose: () => void; onSave: (s: Step) => void; onDelete: (s: Step) => void; onDuplicate: (s: Step) => void }) {
  const [x, setX] = useState<Step | null>(step);
  useEffect(() => setX(step), [step]);
  if (!x) return null;
  const c = x.config, timed = x.type === 'countdown' || x.type === 'rest';
  const setC = (p: Partial<Step['config']>) => setX({ ...x, config: { ...c, ...p } });
  return (
    <Sheet visible={!!step} title="Step" onClose={onClose} onDone={() => x.name.trim() && onSave(newStepLike(x))} doneDisabled={!x.name.trim()}>
      <Field label="Name" value={x.name} onChangeText={(name) => setX({ ...x, name })} maxLength={LIMITS.step} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{stepTypes.map((t) => <Chip key={t.id} label={t.label} selected={x.type === t.id} onPress={() => setX({ ...x, type: t.id as StepType })} />)}</View>
      <Text variant="meta" tone="muted">{stepTypes.find((t) => t.id === x.type)?.hint}</Text>
      {timed ? <Stepper label="seconds" unit="s" step={5} min={5} max={LIMITS.seconds} value={c.seconds ?? 60} onChange={(seconds) => setC({ seconds })} /> : null}
      {x.type !== 'rest' && x.type !== 'stopwatch' ? <Stepper label="repetitions" unit="×" min={1} max={LIMITS.reps} value={c.reps ?? 1} onChange={(reps) => setC({ reps: reps > 1 ? reps : undefined })} /> : null}
      {x.type === 'countdown' ? <Row title="Each side" detail="Left, then right, timed separately" trailing={<Chip label={c.bothSides ? 'On' : 'Off'} selected={!!c.bothSides} onPress={() => setC({ bothSides: !c.bothSides })} />} /> : null}
      {x.type === 'countdown' && (c.reps || c.bothSides) ? <Stepper label="rest between" unit="s" step={5} min={0} max={3600} value={c.restSeconds ?? 0} onChange={(v) => setC({ restSeconds: v || undefined })} /> : null}
      <Row title="Optional" detail="Doesn’t hold the session back from complete" trailing={<Chip label={c.optional ? 'On' : 'Off'} selected={!!c.optional} onPress={() => setC({ optional: !c.optional })} />} />
      <Button compact kind="secondary" label="Save to My steps" disabled={!x.name.trim()} onPress={()=>void saveTemplate({...x,id:crypto.randomUUID()})}/>
      <Field label="Instructions" multiline value={c.instructions ?? ''} onChangeText={(instructions) => setC({ instructions: instructions || undefined })} maxLength={LIMITS.instructions} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button compact kind="secondary" label="Duplicate" onPress={() => onDuplicate(x)} style={{ flex: 1 }} />
        <Button compact kind="danger" label="Remove" onPress={() => onDelete(x)} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}
/** Re-clean the config for the (possibly changed) type, keeping the step's id and its history. */
const newStepLike = (x: Step): Step => ({ ...newStep(x.type, x.name.trim(), x.config), id: x.id });

function PomodoroFields({value,onChange}:{value:typeof defaultPomodoro;onChange:(p:typeof defaultPomodoro)=>void}) {
 return <View style={{gap:6}}>{([{key:'focus',label:'Focus',max:180},{key:'short',label:'Short break',max:60},{key:'long',label:'Long break',max:120},{key:'rounds',label:'Rounds',max:12}] as const).map(x=><Stepper key={x.key} label={x.label} unit={x.key==='rounds'?'rounds':'min'} value={value[x.key]} min={1} max={x.max} onChange={n=>onChange({...value,[x.key]:n})}/>)}</View>;
}
function TemplatePicker({templates,onPick,disabled}:{templates:Step[];onPick:(s:Step)=>void;disabled:boolean}) {
 const [open,setOpen]=useState(false), [query,setQuery]=useState('');
 return <><Button compact kind="secondary" label="My steps" disabled={disabled} onPress={()=>setOpen(true)}/><Sheet visible={open} title="My steps" onClose={()=>setOpen(false)}><Field accessibilityLabel="Search My steps" placeholder="Search steps…" value={query} onChangeText={setQuery}/>{templates.filter(t=>t.name.toLowerCase().includes(query.toLowerCase())).map(t=><Row key={t.id} title={t.name} detail={stepDetail(t)} onPress={()=>{onPick(t);setOpen(false);}} trailing={<IconButton icon="trash" label={`Remove template ${t.name}`} onPress={()=>Alert.alert('Remove this saved step?','Steps already in routines and history stay.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>void deleteTemplate(t.id)}])}/>}/>)}{!templates.length?<Text variant="meta" tone="muted">Save a step from its editor to reuse it here.</Text>:null}</Sheet></>;
}

/** Read-only routine home: saved definition, original steps and this routine's own practice snapshots. */
export function RoutineDetail() {
 const {id}=useLocalSearchParams<{id:string}>(), s=useRoutineLibrary(), today=useToday(), r=s.routines.find(x=>x.id===id);
 if(!s.loaded)return <Screen title="Routine" back><Loading/></Screen>;
 if(!r)return <Screen title="Routine" back><Empty title="Routine unavailable" detail="Its saved sessions remain in practice history."/></Screen>;
 const sessions=s.sessions.filter(x=>x.routineId===r.id);
 return <Screen title={r.name} back actions={<IconButton icon="edit" label="Edit routine" onPress={()=>router.push({pathname:'/routines/edit',params:{id:r.id}})}/>}>
  <Card pad={12}><View style={{gap:8}}><Text variant="section">{r.emoji?`${r.emoji} `:''}{r.name}</Text>{r.description?<Text variant="body" tone="muted">{r.description}</Text>:null}<Text variant="meta" tone="muted">{r.kind==='sequence'?`${r.steps.length} step${r.steps.length===1?'':'s'}`:r.timer.mode} · {sessions.length} saved sessions{r.archivedAt?' · Archived':''}</Text><Button label={r.timer.books?'Open Books':'Begin'} icon="play" onPress={()=>{if(r.timer.books){router.push('/books');return;}if(!beginRoutine(r))Alert.alert('A session is already running','Finish or discard it first.');}}/><View style={{flexDirection:'row',gap:8}}><Button compact kind="secondary" label="Duplicate" onPress={async()=>{const copy=duplicateRoutine(r,new Date().toISOString(),s.routines.length);if(await saveRoutine(copy))router.replace({pathname:'/routines/edit',params:{id:copy.id}});}} style={{flex:1}}/><Button compact kind="secondary" label={r.archivedAt?'Restore':'Archive'} onPress={()=>void archiveRoutine(r.id,!r.archivedAt)} style={{flex:1}}/></View></View></Card>
  {r.steps.length?<Section title="Steps"><Card pad={8}>{r.steps.map((x,i)=><View key={x.id}><Row title={`${i+1}. ${x.config.emoji?`${x.config.emoji} `:''}${x.name}`} detail={stepDetail(x)}/>{x.config.instructions?<Text variant="body" tone="muted">{x.config.instructions}</Text>:null}</View>)}</Card></Section>:null}
  {r.links.length?<Section title="Counts toward">{r.links.map(l=><Text key={l.kind+l.id} variant="body">{l.name} · {l.kind}</Text>)}</Section>:null}
  <Section title="Practice history"><SessionHistory sessions={sessions} today={today}/></Section>
  {s.error?<ErrorState message={s.error}/>:null}
 </Screen>;
}
