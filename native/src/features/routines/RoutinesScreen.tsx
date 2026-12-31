import { Pressable } from 'react-native';
import { fonts, layout } from '@native/theme/tokens';
import { useInks } from './Runner';
import { PaintPicker } from '@native/features/futurelog/marks';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { LinearGradient } from 'expo-linear-gradient';
import { RoutineConnections } from './Connections';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { useEditorDraft } from './useEditorDraft';
import { PrivatePhoto, pickPrivatePhoto } from '@native/features/mindspace/media';
import { useProfile } from '@native/data/session';
import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { parseStepLine, activityToSequence, duplicateRoutine, defaultPomodoro, parseSpan, clockText, newStep, stepTypes, span, LIMITS, type Routine, type Step, type StepType } from '@/lib/routines/model';
import { weekSummary, practiceTitle } from '@/lib/routines/stats';
import { linkable } from '@/lib/routines/stats';
import { MuseSheet, panelBleed } from '@native/components/MuseSheet';
import { Screen, Section, Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Row, Segmented, Stepper } from '@native/components/Controls';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { DraggableList, moved } from '@native/components/DraggableList';
import { RitualsNav } from '@native/features/rituals/RitualsWeekScreen';
import { useToday, monthDay } from '@native/data/hooks';
import { stores, useModule } from '@native/data/stores';
import { archiveRoutine, beginRoutine, beginTimer, deleteRoutine, loadRoutines, orderRoutines, saveRoutine, saveSettings, saveTemplate, deleteTemplate, openRun, useRoutineLibrary } from './store';

import { Practice, SessionHistory } from './Practice';
import { IconTile, Icon } from '@native/components/Icon';
import { MuseButton } from '@native/components/MusePrimitives';

/** Routines & timers: start one, start a quick timer, reorder your library, see this week's practice. */
export function RoutinesScreen() {
  const s = useRoutineLibrary();
  const today = useToday();
  const {theme}=useTheme();
  const [quick, setQuick] = useState(false), [making,setMaking]=useState(false);
  const [filter,setFilter] = useState<'all'|'sequence'|'activity'|'archived'>('all'), [search,setSearch] = useState('');
  const active = s.routines.filter(r => (filter==='archived'?!!r.archivedAt:!r.archivedAt) && (filter==='all'||filter==='archived'||r.kind===filter) && `${r.name} ${r.description??''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const create=(kind:Routine['kind'])=>{setMaking(false);router.push({pathname:'/routines/edit',params:{kind}});};
  return (
    <Screen loose title="Rituals" back
      onRefresh={() => void loadRoutines(true)}>
      {/* One short panel (web MuseCanvas top): tabs, then the library's actions and filters. The routines follow it, loose. */}
      <MuseSheet top>
          <RitualsNav current="routines" />
          {/* Directly under the Rituals/Routines tabs: Quick start and New routine (no second "My routines" heading). */}
          {s.loaded?<View style={{gap:8}}>
            <View style={{flexDirection:'row',gap:8}}>
              <MuseButton accessibilityLabel="Quick start" selected={quick} style={{flex:1}} onPress={()=>{if(s.run||s.finishing)openRun();else setQuick(!quick);}}><Icon name="timer" size={18} color={quick?theme.c.selectedText:theme.c.text}/><Text variant="label" color={quick?theme.c.selectedText:theme.c.text}>{s.run||s.finishing?'Return to session':'Quick start'}</Text><View style={{transform:[{rotate:quick?'180deg':'0deg'}]}}><Icon name="chevron" size={14}/></View></MuseButton>
              <MuseButton accessibilityLabel="New routine" style={{flex:1}} onPress={()=>setMaking(true)}><Icon name="plus" size={18}/><Text variant="label">New routine</Text></MuseButton>
            </View>
            {quick&&!s.run&&!s.finishing?<QuickTimer inline visible onClose={()=>setQuick(false)} presets={s.settings.presets} pomodoro={s.settings.pomodoro}/>:null}
            {s.routines.length?<><Field accessibilityLabel="Search routines" placeholder="Search routines…" value={search} onChangeText={setSearch}/>
            <Segmented value={filter} onChange={setFilter} options={[{value:'all',label:'All'},{value:'sequence',label:'Routines'},{value:'activity',label:'Activities'},{value:'archived',label:'Archived'}]}/></>:null}
          </View>:null}
      </MuseSheet>
      {s.error ? <ErrorState message={s.error} onRetry={() => void loadRoutines(true)} /> : null}
      {!s.loaded && !s.error ? <Loading label="Opening your routines…" /> : null}
      {s.loaded ? (
        <View style={{marginHorizontal:panelBleed,gap:layout.sectionGap}}>
          <View style={{gap:8}}>
            {active.length ? (
              <Card pad={8}>
                <DraggableList items={active} keyOf={(r) => r.id} onMove={(a, b) => void orderRoutines(moved(active, a, b).map((r) => r.id))}
                  render={(r) => <RoutineRow r={r} />} />
              </Card>
            ) : s.routines.length||filter==='archived'?<Card><Empty icon="timer" title={filter==='archived'?'Nothing archived':'No matching routines'}/></Card>:<Card pad={12}><View style={{gap:10}}><Text variant="section">Save something you come back to</Text><Text variant="body" tone="muted">Pick one to start. You can add the other later.</Text><CreateChoices onCreate={create}/></View></Card>}
          </View>
          {s.sessions.length>0?<Practice sessions={s.sessions} today={today}/>:null}
        </View>
      ) : null}
      <Sheet popover visible={making} title="Create" onClose={()=>setMaking(false)}><CreateChoices onCreate={create}/></Sheet>
    </Screen>
  );
}
function CreateChoices({onCreate}:{onCreate:(kind:Routine['kind'])=>void}) {
 return <View style={{gap:8}}>{([{kind:'sequence',title:'A routine',detail:'Steps in order, like a morning reset or a stretch.',icon:'hourglass'},{kind:'activity',title:'An activity',detail:'One thing you time, like knitting or studying.',icon:'clock'}] as const).map(x=><MuseButton key={x.kind} accessibilityLabel={x.title} height={78} onPress={()=>onCreate(x.kind)}><IconTile name={x.icon} size={36} tone={2}/><View style={{flex:1,gap:4}}><Text variant="heading">{x.title}</Text><Text variant="meta" tone="muted">{x.detail}</Text></View></MuseButton>)}</View>;
}

function RoutineRow({ r }: { r: Routine }) {
  const detail = r.kind === 'activity' ? (r.timer.mode === 'pomodoro' ? 'Pomodoro' : r.timer.mode === 'stopwatch' ? 'Stopwatch' : `Countdown · ${span(r.timer.seconds ?? 0)}`) : `${r.steps.length} step${r.steps.length === 1 ? '' : 's'}`;
  return (
    <Row title={`${r.emoji ? `${r.emoji} ` : ''}${r.name}`} detail={detail}
      trailing={<IconButton icon="play" filled label={`Start ${r.name}`} onPress={() => { if (r.timer.books) { router.push('/books'); return; } if (!beginRoutine(r)) Alert.alert('A session is already running', 'Finish or discard it first.'); }} />}
      onPress={() => router.push({ pathname: '/routines/[id]', params: { id: r.id } })} />
  );
}

function QuickTimer({ inline=false, visible, onClose, presets, pomodoro }: { inline?:boolean; visible: boolean; onClose: () => void; presets: number[]; pomodoro: { focus: number; short: number; long: number; rounds: number } }) {
  const [mode, setMode] = useState<'countdown' | 'stopwatch' | 'pomodoro'>('countdown');
  const [minutes, setMinutes] = useState(presets.includes(25)?25:presets[0]??15),[custom,setCustom]=useState(''),[options,setOptions]=useState(false);
  const seconds=custom.trim()?parseSpan(custom,'m'):minutes*60;
  const blocked=mode==='countdown'&&!seconds;
  const [name, setName] = useState('');
  const [pomo,setPomo] = useState(pomodoro), [presetText,setPresetText] = useState(presets.join(', '));
  useEffect(()=>{if(visible){setPomo(pomodoro);setPresetText(presets.join(', '));}},[visible,pomodoro,presets]);
  const start = () => {
    if(blocked)return;
    const ok = beginTimer({ name: name.trim() || (mode === 'pomodoro' ? 'Focus' : 'Timer'), mode, ...(mode === 'countdown' ? { seconds: seconds! } : {}), ...(mode === 'pomodoro' ? { pomodoro:pomo } : {}) });
    if (!ok) Alert.alert('A session is already running', 'Finish or discard it first.');
    onClose();
  };
  const content = <View style={{gap:10}}>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'countdown', label: 'Countdown' }, { value: 'stopwatch', label: 'Stopwatch' }, { value: 'pomodoro', label: 'Pomodoro' }]} />
      <Field accessibilityLabel="Activity name" placeholder="What are you doing? (optional)" value={name} onChangeText={setName} maxLength={120} />
      {mode === 'countdown' ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{presets.map((p) => <Chip key={p} label={`${p} min`} selected={!custom.trim()&&minutes === p} onPress={() => {setMinutes(p);setCustom('');}} />)}</View>
          <Field accessibilityLabel="Custom length" placeholder="1:30, 45m…" value={custom} onChangeText={setCustom}/>
        </View>
      ) : null}
      {mode === 'pomodoro' ? <PomodoroFields value={pomo} onChange={setPomo}/> : null}
      <Button compact kind="ghost" label="Timer options" icon="settings" onPress={()=>setOptions(!options)}/>
      {options?<><Field label="Presets in minutes, separated by commas" accessibilityLabel="Timer presets" value={presetText} onChangeText={setPresetText}/>
      <Button compact kind="secondary" label="Save timer defaults" disabled={!presetText.trim()||presetText.split(',').some(v=>!Number.isFinite(Number(v))||Number(v)<1||Number(v)>1440)||presetText.split(',').length>LIMITS.presets} onPress={()=>void saveSettings({presets:presetText.split(',').map(Number),pomodoro:pomo})}/></>:null}
      <Button label={mode==='countdown'?`Start ${seconds?clockText(seconds):''}`:'Start'} accessibilityLabel="Start quick timer" disabled={blocked} icon="play" onPress={start}/>
    </View>;
  return inline?<Card pad={12}>{content}</Card>:<Sheet visible={visible} title="Quick start" onClose={onClose}>{content}</Sheet>;
}

/** Build or edit a routine: typed lines become steps ("Pigeon 60s each side"), drag to reorder, tap to edit. */
export function RoutineEditor() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const s = useRoutineLibrary();
  const [rituals] = useModule(stores.rituals);
  const existing = s.routines.find((r) => r.id === id);
  const [draft, setDraft] = useState<Routine | null>(null);
  const recovery=useEditorDraft(s.userId,id??`new-${kind??'sequence'}`,draft);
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
  async function save() { if (!valid || busy) return; setBusy(true); const ok = await saveRoutine(draft!); setBusy(false); if (ok) {await recovery.saved();router.back();} }
  const ritualLinks = rituals.state.rituals.filter(linkable);
  return (
    <Screen title={existing ? 'Edit routine' : 'New routine'} back actions={<Button compact label="Save" onPress={save} busy={busy} disabled={!valid} />}>
      {s.error ? <ErrorState message={s.error} /> : null}
      {recovery.recovery?<Card><Text variant="body">An unsaved routine draft is here.</Text><View style={{flexDirection:'row',gap:8}}><MuseButton label="Restore draft" onPress={()=>{const saved=recovery.restore();if(saved)setDraft(!id&&s.routines.some(r=>r.id===saved.id)?{...saved,id:crypto.randomUUID()}:saved);}}/><MuseButton label="Discard draft" onPress={()=>void recovery.discard()}/></View></Card>:null}{recovery.error?<Text variant="meta" tone="urgency">{recovery.error}</Text>:null}
      <Card>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ width: 64 }}><Field label="Emoji" value={draft.emoji ?? ''} onChangeText={(t) => set({ emoji: Array.from(t).slice(-2).join('') || null })} style={{ textAlign: 'center', fontSize: 20 }} /></View>
            <View style={{ flex: 1 }}><Field accessibilityLabel="Routine name" label="Name" value={draft.name} onChangeText={(name) => set({ name })} maxLength={LIMITS.name} placeholder="Morning stretch" autoFocus={!existing} /></View>
          </View>
          <Field label="About (optional)" value={draft.description ?? ''} onChangeText={(t) => set({ description: t || null })} maxLength={LIMITS.description} />
          <RoutineColours paint={draft.paint} seed={draft.id} onChange={(paint) => set({ paint })} />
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
      <RoutineConnections links={draft.links} onChange={links=>set({links})}/>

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
  const profile=useProfile();
  const [ritualView]=useModule(stores.rituals);
  const [photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState('');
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
      {x.type!=='rest'?<ChoiceMenu label="Ritual this step marks" value={c.ritual?.id??''} options={[{id:'',label:'None'},...ritualView.state.rituals.filter(linkable).map(r=>({id:r.id,label:r.name})),...(c.ritual&&!ritualView.state.rituals.some(r=>r.id===c.ritual!.id)?[{id:c.ritual.id,label:c.ritual.name}]:[])]} onSelect={id=>{const r=ritualView.state.rituals.find(r=>r.id===id);setC({ritual:r?{id:r.id,name:r.name}:id===c.ritual?.id?c.ritual:undefined});}}/>:null}
      <Button compact kind="secondary" label="Save to My steps" disabled={!x.name.trim()} onPress={()=>void saveTemplate({...x,id:crypto.randomUUID()})}/>
      {c.image?<View style={{gap:7}}><PrivatePhoto path={c.image.path} alt={x.name}/><Button compact kind="secondary" label="Remove step photo" onPress={()=>setC({image:undefined})}/></View>:null}<Button compact kind="secondary" label={photoBusy?'Preparing photo…':'Add step photo'} disabled={photoBusy} onPress={async()=>{setPhotoBusy(true);setPhotoError('');try{const image=await pickPrivatePhoto(profile.id,x.id);if(image)setX(current=>current?.id===x.id?{...current,config:{...current.config,image:{id:image.id,path:image.path,thumbnailPath:image.thumbnailPath,width:image.width,height:image.height,mime:'image/webp'}}}:current);}catch(e){setPhotoError(e instanceof Error?e.message:'Photo could not be added.');}finally{setPhotoBusy(false);}}}/>{photoError?<Text variant="meta" tone="urgency">{photoError}</Text>:null}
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
 return <><Button compact kind="secondary" label="My steps" disabled={disabled} onPress={()=>setOpen(true)}/><Sheet popover visible={open} title="My steps" onClose={()=>setOpen(false)}><Field accessibilityLabel="Search My steps" placeholder="Search steps…" value={query} onChangeText={setQuery}/>{templates.filter(t=>t.name.toLowerCase().includes(query.toLowerCase())).map(t=><Row key={t.id} title={t.name} detail={stepDetail(t)} onPress={()=>{onPick(t);setOpen(false);}} trailing={<IconButton icon="trash" label={`Remove template ${t.name}`} onPress={()=>Alert.alert('Remove this saved step?','Steps already in routines and history stay.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>void deleteTemplate(t.id)}])}/>}/>)}{!templates.length?<Text variant="meta" tone="muted">Save a step from its editor to reuse it here.</Text>:null}</Sheet></>;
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

/** The editor's Colours swatch (RoutineEditor .muse-rt-swatch + MusePaintPicker "Border and accents", Theme by default). */
function RoutineColours({ paint, seed, onChange }: { paint: Routine['paint']; seed: string; onChange: (p: Routine['paint']) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const inks = useInks(paint, seed);
  const [open, setOpen] = React.useState(false);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Colours" onPress={() => setOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
      <View style={{ width: 30, height: 30, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}><LinearGradient colors={inks} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} /></View>
      <Text style={{ flex: 1, fontFamily: fonts.uiMedium, fontSize: 15, color: c.text }}>Colours</Text>
      <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: c.muted }}>{paint ? paint.kind === 'gradient' ? 'Gradient' : 'Solid' : 'Theme'}</Text>
    </Pressable>
    <Sheet popover visible={open} title="Colours" onClose={() => setOpen(false)}>
      <View style={{ gap: 12 }}>
        <MuseButton label="Theme" selected={!paint} onPress={() => onChange(null)} />
        <PaintPicker label="Border and accents" value={paint ?? { kind: 'solid', color: 'primary' }} onChange={(p) => onChange(p)} />
      </View>
    </Sheet>
  </>;
}
