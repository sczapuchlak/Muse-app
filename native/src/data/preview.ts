/**
 * Development-only preview data (EXPO_PUBLIC_MUSE_PREVIEW=1). Lets a native screen render with the web's own stores and
 * reducers but an in-memory repository, so layouts can be compared against Muse Web without signing in or touching any
 * Supabase project. Never set in an EAS profile; nothing here reaches a backend.
 */
import { PlannerStore } from '@/lib/data/planner-store';
import { plannerReducer, type PlannerState } from '@/lib/planner';
import type { DailySnapshot } from '@/lib/data/daily-store';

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

/** The Daily store surface the Planner reads (priorities by day), empty in preview. */
export function previewDaily() {
  const snap: DailySnapshot = { days: {}, statuses: {}, influences: [], rangeErrors: {}, ranges: {} };
  return { subscribe: (_fn: () => void) => () => undefined, getSnapshot: () => snap, load: async () => undefined, hasPending: () => false, loadRange: async (_s: string, _e: string) => undefined, refresh: () => undefined, subscribeChanges: () => () => undefined, setProfile: () => undefined };
}
