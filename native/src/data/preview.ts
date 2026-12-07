import { NotesStore } from '@/lib/data/notes-store';
import { emptyNotesState } from '@/lib/data/notes';
import { ConstellationsStore } from '@/lib/data/constellations-store';
import { emptyBoard } from '@/lib/constellation-board';
/**
 * Development-only preview data (EXPO_PUBLIC_MUSE_PREVIEW=1). Lets a native screen render with the web's own stores and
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
import type { RitualState } from '@/lib/rituals';

export const PREVIEW = typeof __DEV__ !== 'undefined' && __DEV__ && process.env.EXPO_PUBLIC_MUSE_PREVIEW === '1';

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
  let snapshot = { revision: 1, state: samplePlanner() };
  return new PlannerStore({
    read: async () => snapshot,
    write: async (_revision, _id, action) => { snapshot = { revision: snapshot.revision + 1, state: plannerReducer(snapshot.state, action) }; return snapshot.revision; },
  }, timeZone);
}

/** Rituals with the web's reducer applied in memory. */
export function previewRituals() {
  const today = iso(new Date());
  const r = (id: string, name: string, groupId: string, extra: Record<string, unknown> = {}) => ({ id, name, groupId, type: 'checkbox', goal: 1, unit: '', recurrence: { kind: 'daily' }, startDate: '2026-01-01', createdAt: '2026-01-01T00:00:00Z', ...extra });
  const state = {
    groups: [{ id: 'g1', name: 'Morning', accent: 'primary', icon: 'sparkle', collapsed: false }, { id: 'g2', name: 'Body', accent: 'pop', icon: 'movement', collapsed: false }],
    rituals: [r('r1', 'Make the bed', 'g1', { emoji: '🛏️' }), r('r2', 'Vitamins', 'g1', { emoji: '💊' }), r('r3', 'Walk', 'g2', { type: 'duration', goal: 30, unit: 'min', emoji: '🚶‍♀️' }), r('r4', 'Stretch', 'g2')],
    entries: [{ ritualId: 'r1', date: today, value: 1 }, { ritualId: 'r3', date: today, value: 12 }], celebratedMilestones: [], categoriesEnabled: true, connectionsEnabled: true,
  } as unknown as RitualState;
  let snapshot = { revision: 1, state };
  return new RitualsStore({ read: async () => snapshot, write: async (_rev, _id, next) => { snapshot = { revision: snapshot.revision + 1, state: next }; return snapshot.revision; } });
}

/** Wellness (water, movement, meals) with the web's own store applying actions in memory. */
export function previewWellness() {
  const today = iso(new Date());
  const types = sampleMovementTypes.filter((t) => t.source === 'starter');
  const state: WellnessState = { ...emptyWellness(), goals: [], movementOutcomes: true, types, quickIds: types.slice(0, 6).map((t) => t.id), water: [{ date: today, total: 48, goal: 80, unit: 'oz' } as never], movement: [{ date: today, typeIds: types.slice(0, 2).map((t) => t.id) }] };
  let snapshot = { revision: 1, state };
  return new WellnessStore({ read: async () => snapshot, write: async (_rev: number, _id: string, next: WellnessState) => { snapshot = { revision: snapshot.revision + 1, state: next }; return snapshot.revision; } } as never);
}

/** The Daily store surface the screens read (record, priorities by day), in memory. */
export function previewDaily() {
  const today = iso(new Date());
  const priority = (id: string, text: string, position: number, done: boolean) => ({ id, text, position, task_id: null, standalone_complete: done, revision: 1 });
  let snap = { days: { [today]: { record: { intention_emoji: '🌷', intention_text: 'Slow and steady.',day_in_three:[],energy:null,stress:null,overall_day:null }, priorities: [priority('p1', 'Send the proposal', 0, true), priority('p2', 'Book the dentist', 1, false)], checkins: [] } }, statuses: { [today]: { loaded: true } }, influences: [], rangeErrors: {}, ranges: {} } as unknown as DailySnapshot;
  const listeners = new Set<() => void>();
  return {
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, getSnapshot: () => snap,
    load: async () => undefined, hasPending: () => false, loadRange: async (_s: string, _e: string) => undefined, refresh: () => undefined, subscribeChanges: () => () => undefined, setProfile: () => undefined,
    edit: (date: string, job: { kind: string; patch?: Record<string, unknown>; items?: { id: string; text: string; complete: boolean | null; taskId?: string | null }[] }) => {
      const day = (snap.days[date] ?? { record: null, priorities: [], checkins: [] }) as unknown as { record: Record<string, unknown> | null; priorities: unknown[]; checkins: unknown[] };
      let next = job.kind === 'daily' ? { ...day, record: { day_in_three:[],energy:null,stress:null,overall_day:null,...(day.record ?? {}), ...job.patch } } : job.kind === 'priorities' ? { ...day, priorities: (job.items ?? []).map((i, position) => ({ id: i.id, text: i.text, position, task_id: i.taskId ?? null, standalone_complete: i.complete, revision: 1 })) } : day;
      if (job.kind === 'morning' || job.kind === 'evening') {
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
 let snapshot={revision:1,state:emptyMoney()};
 snapshot.state.categories=[{id:'food',name:'Food',accent:'primary',archived:false,subcategories:[{id:'groceries',name:'Groceries'}]},{id:'travel',name:'Travel',accent:'secondary',archived:false,subcategories:[]}];
 snapshot.state.tags=[{id:'essential',name:'Essential',archived:false}];
 return new MoneyStore({read:async()=>snapshot,write:async(_rev,_id,state)=>{snapshot={revision:snapshot.revision+1,state};return snapshot.revision;}});
}

export function previewNotes(){let snapshot={revision:1,state:emptyNotesState()};return new NotesStore({read:async()=>snapshot,write:async(_rev,_id,state)=>{snapshot={revision:snapshot.revision+1,state};return snapshot.revision;}});}
export function previewBoard(){let snapshot={revision:1,state:emptyBoard()};return new ConstellationsStore({read:async()=>snapshot,write:async(_rev,_id,state)=>{snapshot={revision:snapshot.revision+1,state};return snapshot.revision;}});}
