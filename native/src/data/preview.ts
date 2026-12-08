import { NotesStore } from '@/lib/data/notes-store';
import { emptyNotesState } from '@/lib/data/notes';
import { ConstellationsStore } from '@/lib/data/constellations-store';
import { emptyBoard } from '@/lib/constellation-board';
/**
 * Expo development sample data (toggle, or EXPO_PUBLIC_MUSE_PREVIEW=1). Lets a native screen render with the web's own stores and
 * reducers but an in-memory repository, so layouts can be compared against Muse Web without signing in or touching any
 * Supabase project. Never set in an EAS profile; nothing here reaches a backend.
 */
import { MoneyStore } from '@/lib/data/money-store';
import { emptyMoney } from '@/lib/data/money';
import { PlannerStore } from '@/lib/data/planner-store';
import { plannerReducer, type PlannerState } from '@/lib/planner';
import type { DailySnapshot } from '@/lib/data/daily-store';
import { RitualsStore } from '@/lib/data/rituals-store';
import { WellnessStore } from '@/lib/data/wellness-store';
import { emptyWellness, type WellnessState } from '@/lib/wellness';
import { sampleMovementTypes } from '@/lib/sample-taxonomies';
import {emotionCatalog} from '@/lib/emotions';
import {shiftDate} from '@/lib/dates';
import {defaultMoodPeriod,type MoodPeriod} from '@/lib/mood';
import type { RitualState } from '@/lib/rituals';

export {PREVIEW} from './previewMode';
import {sampleMode} from './previewMode';
import {sampleRecords} from './samples';

const iso = (d: Date) => d.toISOString().slice(0, 10);
function samplePlanner(): PlannerState {
  const today = iso(new Date());
  const t = (id: string, title: string, extra: Record<string, unknown> = {}) => ({ id, kind: 'task' as const, title, complete: false, workspaceId: 'w1', tagIds: [] as string[], actualMinutes: 0, subtasks: [], createdAt: `${today}T08:00:00Z`, plannedDate: today, ...extra });
  return {
    workspaces: [{ id: 'w1', name: 'Personal', accent: 'primary', icon: 'home' }, { id: 'w2', name: 'Studio', accent: 'secondary', icon: 'sparkle' }],
    groups: [], tags: [{ id: 'g1', name: 'Errands', accent: 'pop' }, { id: 'g2', name: 'Writing', accent: 'secondary' }],
    tasks: [
      t('t1', 'Morning pages', { complete: true, completedAt: `${today}T09:00:00Z`, tagIds: ['g2'] }),
      t('t2', 'Pick up the framed print', { tagIds: ['g1'], estimatedMinutes: 30 }),
      t('t3', 'Draft the chapter outline', { workspaceId: 'w2', estimatedMinutes: 60 }),
      t('t4', 'Call the vet', { plannedDate: undefined }),
      t('t5', 'Return library books', { plannedDate: undefined, tagIds: ['g1'] }),
    ],
    events: [{ id: 'e1', kind: 'event', title: 'Pilates', date: today, dateTime: `${today}T07:30`, time: '7:30 AM' }],
    activeTimer: null, occurrences: [], eventExceptions: [], completionHistory: [],
  } as PlannerState;
}

export function previewPlanner(timeZone: string) {
  let snapshot = { revision: 1, state: sampleMode==='empty'?{...samplePlanner(),tasks:[],events:[],tags:[],workspaces:[]}:samplePlanner() };
  return new PlannerStore({
    read: async () => snapshot,
    write: async (_revision, _id, action) => { snapshot = { revision: snapshot.revision + 1, state: plannerReducer(snapshot.state, action) }; return snapshot.revision; },
  }, timeZone);
}

/** Rituals with the web's reducer applied in memory. */
export function previewRituals() {
  const today = iso(new Date());
  const state=sampleMode==='empty'?{groups:[],rituals:[],entries:[],celebratedMilestones:[]}:sampleRecords().rituals;
  let snapshot = { revision: 1, state };
  return new RitualsStore({ read: async () => snapshot, write: async (_rev, _id, next) => { snapshot = { revision: snapshot.revision + 1, state: next }; return snapshot.revision; } });
}

/** Wellness (water, movement, meals) with the web's own store applying actions in memory. */
export function previewWellness() {
  const today = iso(new Date());
  const types = sampleMovementTypes.filter((t) => t.source === 'starter');

  const state=sampleMode==='empty'?emptyWellness():{...sampleRecords().wellness,types,quickIds:types.slice(0,6).map(t=>t.id)};
  let snapshot = { revision: 1, state };
  return new WellnessStore({ read: async () => snapshot, write: async (_rev: number, _id: string, next: WellnessState) => { snapshot = { revision: snapshot.revision + 1, state: next }; return snapshot.revision; } } as never);
}

/** The Daily store surface the screens read (record, priorities by day), in memory. */
export function previewDaily(timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const periods=new Map<string,MoodPeriod>();
  const today = iso(new Date());
  const priority = (id: string, text: string, position: number, done: boolean) => ({ id, text, position, task_id: null, standalone_complete: done, revision: 1 });
  let snap = { days: { [today]: { record: { intention_emoji: '🌷', intention_text: 'Slow and steady.',day_in_three:[],energy:null,stress:null,overall_day:null }, priorities: [priority('p1', 'Send the proposal', 0, true), priority('p2', 'Book the dentist', 1, false)], checkins: [] } }, statuses: { [today]: { loaded: true } }, influences: [], rangeErrors: {}, ranges: {} } as unknown as DailySnapshot;
  if(sampleMode==='empty')snap={...snap,days:{},statuses:{}};
  else {
   const days:Record<string,unknown>={},statuses:Record<string,unknown>={};
   for(let i=0;i<35;i++){
    const date=shiftDate(today,-i),emotion=emotionCatalog.find(e=>e.quadrant===['green','yellow','blue','red'][i%4])!;
    days[date]={record:{id:'sample-day-'+i,local_date:date,revision:1,intention_emoji:['🌷','✨','☀️'][i%3],intention_text:'Sample · '+['Leave room for joy.','One thing at a time.','Make a little space.'][i%3],day_in_three:['📖','☀️','🌷'],energy:4+i%6,stress:2+i%5,overall_day:7+i%3},priorities:[priority('sample-priority-'+i+'a','Sample · Make something small',0,i%3!==0),priority('sample-priority-'+i+'b','Sample · Get outside',1,i%2===0)],checkins:['morning','evening'].map(period=>({id:'sample-checkin-'+i+'-'+period,local_date:date,period,captured_time_zone:'America/Los_Angeles',reflection:'Sample · A little time to breathe and begin again.',feelings:[{id:emotion.id,name:emotion.name,emoji:emotion.emoji,quadrant:emotion.quadrant}],checkin_emotions:[{emotion_id:emotion.id}],checkin_influences:[],created_at:date+'T08:00:00Z',updated_at:date+'T08:00:00Z'}))};statuses[date]={loaded:true,pending:false,error:'',discarded:0,refreshing:false,saving:false,conflict:false};
   }
   snap={...snap,days:days as DailySnapshot['days'],statuses:statuses as DailySnapshot['statuses']};
  }
  const listeners = new Set<() => void>();
  return {
    period:(date:string)=>{let value=periods.get(date);if(!value){value=defaultMoodPeriod(new Date(),timeZone);periods.set(date,value);}return value;},
    loadInfluences:async()=>undefined,
    createInfluence:async(name:string)=>{const id=crypto.randomUUID();snap={...snap,influences:[...snap.influences,{id,name}],influencesLoaded:true};listeners.forEach(l=>l());return id;},
    retry:(_date:string)=>undefined,discard:async(_date:string)=>undefined,pause:()=>undefined,setOnChange:()=>undefined,
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, getSnapshot: () => snap,
    load: async (date:string) => {snap={...snap,statuses:{...snap.statuses,[date]:{loaded:true,pending:false,error:'',discarded:0,refreshing:false,saving:false,conflict:false}}};listeners.forEach(l=>l());}, hasPending: () => false, loadRange: async (start: string, end: string) => {snap={...snap,ranges:{...snap.ranges,[`${start}/${end}`]:true}};listeners.forEach(l=>l());}, refresh: () => undefined, subscribeChanges: () => () => undefined, setProfile: (profile:{timeZone:string}) => {timeZone=profile.timeZone;},
    edit: (date: string, job: { kind: string; patch?: Record<string, unknown>; id?:string; items?: { id: string; text: string; complete: boolean | null; taskId?: string | null }[] }) => {
      const day = (snap.days[date] ?? { record: null, priorities: [], checkins: [] }) as unknown as { record: Record<string, unknown> | null; priorities: unknown[]; checkins: unknown[] };
      let next = job.kind === 'daily' ? { ...day, record: { day_in_three:[],energy:null,stress:null,overall_day:null,...(day.record ?? {}), ...job.patch } } : job.kind === 'priorities' ? { ...day, priorities: (job.items ?? []).map((i, position) => ({ id: i.id, text: i.text, position, task_id: i.taskId ?? null, standalone_complete: i.complete, revision: 1 })) } : day;
      if(job.kind==='delete')next={...day,checkins:day.checkins.filter(r=>(r as {id:string}).id!==job.id)};
      if (job.kind === 'morning' || job.kind === 'evening') {
        periods.set(date,job.kind);
        const previous = day.checkins.find(r => (r as {period:string}).period === job.kind) as Record<string,unknown> | undefined;
        const patch = job.patch ?? {}, now = new Date().toISOString();
        const checkin = { ...previous, id: previous?.id ?? crypto.randomUUID(), period: job.kind, captured_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone, created_at: previous?.created_at ?? now, updated_at: now,
          reflection: patch.reflection ?? previous?.reflection ?? '', feelings: patch.feelings ?? previous?.feelings ?? [],
          checkin_emotions: Array.isArray(patch.emotionIds) ? patch.emotionIds.map(emotion_id => ({emotion_id})) : previous?.checkin_emotions ?? [],
          checkin_influences: Array.isArray(patch.causeTagIds) ? patch.causeTagIds.map((influence_id,position) => ({influence_id,position})) : previous?.checkin_influences ?? [] };
        next = { ...day, checkins: [...day.checkins.filter(r => (r as {period:string}).period !== job.kind),checkin] };
      }
      snap = { ...snap, days: { ...snap.days, [date]: next as never } }; listeners.forEach((l) => l());
    },
  };
}

export function previewMoney() {
 let snapshot={revision:1,state:sampleMode==='empty'?emptyMoney():sampleRecords().money};
 return new MoneyStore({read:async()=>snapshot,write:async(_rev,_id,state)=>{snapshot={revision:snapshot.revision+1,state};return snapshot.revision;}});
}

export function previewNotes(){let snapshot={revision:1,state:emptyNotesState()};return new NotesStore({read:async()=>snapshot,write:async(_rev,_id,state)=>{snapshot={revision:snapshot.revision+1,state};return snapshot.revision;}});}
export function previewBoard(){const stamp=new Date().toISOString();let snapshot={revision:1,state:sampleMode==='empty'?emptyBoard():{tags:[{id:'meals',name:'meals',color:'pop' as const},{id:'home',name:'home',color:'warm' as const}],cards:[{id:'sample-board-1',title:'Sample · Dinners for the week',text:'Lemon herb salmon bowl\nPesto pasta with peas\nLentil soup',items:[],images:[],tagIds:['meals'],pinned:false,createdAt:stamp,updatedAt:stamp},{id:'sample-board-2',title:'Sample · Apartment ideas',text:'A softer corner for reading.',items:[{id:'sample-check1',text:'Choose a lamp',complete:true},{id:'sample-check2',text:'Measure the bookcase',complete:false}],images:[],tagIds:['home'],pinned:true,createdAt:stamp,updatedAt:stamp}]}};return new ConstellationsStore({read:async()=>snapshot,write:async(_rev,_id,state)=>{snapshot={revision:snapshot.revision+1,state};return snapshot.revision;}});}
