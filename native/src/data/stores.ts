import { useEffect, useSyncExternalStore } from 'react';
import { FeelingLibraryStore } from './feeling-library-store';
import { emotionCatalog } from '@/lib/emotions';
import { createCustomFeeling, updateCustomFeeling, deleteCustomFeeling, readCustomFeelings, readCatalogFavorites, setCatalogFavorite } from '@/lib/feelings-store';
import { quadrantEmoji, type CustomFeeling } from '@/lib/feelings';
import { AppState } from 'react-native';
import { PlannerStore } from '@/lib/data/planner-store';
import { RitualsStore } from '@/lib/data/rituals-store';
import { readRituals, writeRituals } from '@/lib/data/rituals';
import { WellnessStore } from '@/lib/data/wellness-store';
import { readWellness, writeWellness } from '@/lib/data/wellness';
import { MoneyStore } from '@/lib/data/money-store';
import { readMoney, writeMoney } from '@/lib/data/money';
import { NotesStore } from '@/lib/data/notes-store';
import { readNotes, writeNotes } from '@/lib/data/notes';
import { DailyStore, type DailyProfile } from '@/lib/data/daily-store';
import { ConstellationsStore } from '@/lib/data/constellations-store';
import { readConstellations, writeConstellations } from '@/lib/data/constellations';
import { supabase } from '@native/lib/supabase';
import { PREVIEW, previewDaily, previewPlanner, previewRituals, previewWellness, previewMoney, previewNotes, previewBoard } from './preview';

/**
 * The web app's own stores, unchanged: same RPCs, same revisions, same command ids (so a retried write
 * never duplicates), same conflict handling. Each module's store is created the first time a screen
 * asks for it, so Today never waits on Money. One registry per signed-in user.
 */
type Registry = {
  userId: string; feelings?: FeelingLibraryStore;
  planner?: PlannerStore; board?: ConstellationsStore; rituals?: RitualsStore; wellness?: WellnessStore; money?: MoneyStore; notes?: NotesStore; daily?: DailyStore;
};
let registry: Registry | null = null;
let profile: DailyProfile | null = null;

export function startRegistry(p: DailyProfile) {
  if (registry?.userId !== p.id) registry = { userId: p.id };
  profile = p;
  registry.planner?.setTimeZone(p.timeZone);
  registry.daily?.setProfile(p);
}
export function clearRegistry() { registry = null; profile = null; }
function reg(): Registry & { profile: DailyProfile } {
  if (!registry || !profile) throw new Error('Muse data was requested before sign-in finished.');
  return Object.assign(registry, { profile });
}

export const stores = {
  feelings: () => {
    const r = reg();
    if (!r.feelings) {
      if (PREVIEW) {
        let custom: CustomFeeling[] = [], favorites: string[] = [];
        r.feelings = new FeelingLibraryStore({
          read: async () => ({ custom, favorites }),
          create: async draft => { const c = { ...draft, id: crypto.randomUUID(), emoji: quadrantEmoji[draft.quadrant], favorite: false }; custom = [...custom,c]; return c; },
          update: async (id, patch) => { custom = custom.map(c => c.id === id ? { ...c, ...patch, ...(patch.quadrant ? { emoji: quadrantEmoji[patch.quadrant] } : {}) } : c); return custom.find(c => c.id === id)!; },
          remove: async id => { custom = custom.filter(c => c.id !== id); },
          favorite: async (id,on) => { favorites = on ? [...favorites,id] : favorites.filter(x => x !== id); },
        }, emotionCatalog);
      } else {
        const c = supabase();
        r.feelings = new FeelingLibraryStore({ read: async () => { const [custom,favorites] = await Promise.all([readCustomFeelings(c),readCatalogFavorites(c)]); return { custom,favorites }; }, create: draft => createCustomFeeling(c,draft), update: (id,patch) => updateCustomFeeling(c,id,patch), remove: id => deleteCustomFeeling(c,id), favorite: (id,on) => setCatalogFavorite(c,id,on) }, emotionCatalog);
      }
    }
    return r.feelings;
  },
  planner: () => { const r = reg(); if (PREVIEW) return (r.planner ??= previewPlanner(r.profile.timeZone)); if (!r.planner) { r.planner = PlannerStore.forClient(supabase(), r.profile.timeZone); link(r); } return r.planner; },
  rituals: () => { const r = reg(); if (PREVIEW) return (r.rituals ??= previewRituals()); const c = supabase(); return (r.rituals ??= new RitualsStore({ read: () => readRituals(c), write: (v, id, s, a) => writeRituals(c, v, id, s, a) })); },
  wellness: () => { const r = reg(); if (PREVIEW) return (r.wellness ??= previewWellness()); const c = supabase(); return (r.wellness ??= new WellnessStore({ read: () => readWellness(c), write: (v, id, s) => writeWellness(c, v, id, s) })); },
  money: () => { const r = reg(); if(PREVIEW)return (r.money??=previewMoney()); const c = supabase(); return (r.money ??= new MoneyStore({ read: () => readMoney(c), write: (v, id, s) => writeMoney(c, v, id, s) })); },
  notes: () => { const r = reg(); if(PREVIEW)return (r.notes??=previewNotes()); const c = supabase(); return (r.notes ??= new NotesStore({ read: () => readNotes(c), write: (v, id, s) => writeNotes(c, v, id, s) })); },
  board: () => { const r = reg(); if(PREVIEW)return (r.board??=previewBoard()); const c = supabase(); return (r.board ??= new ConstellationsStore({ read: () => readConstellations(c), write: (v, id, s) => writeConstellations(c, v, id, s) })); },
  daily: () => { const r = reg(); if (PREVIEW) return (r.daily ??= previewDaily(r.profile.timeZone) as unknown as DailyStore); if (!r.daily) { r.daily = new DailyStore(supabase(), r.profile); link(r); } return r.daily; },
};

/** Same coupling as components/PlannerStore.tsx: priorities live in both, so each refreshes the other. */
let linked: Registry | null = null;
function link(r: Registry) {
  if (!r.planner || !r.daily || linked === r) return;
  linked = r;
  const planner = r.planner, daily = r.daily;
  daily.subscribeChanges((kind) => { if (kind === 'priorities') void planner.load(true); });
  planner.setOnChange(() => daily.refresh());
}
export const currentProfile = () => reg().profile;

type Loadable<V> = { subscribe: (fn: () => void) => () => void; getSnapshot: () => V; load: (force?: boolean) => Promise<void> | undefined; hasPending: () => boolean };

/**
 * Subscribe a screen to one shared store. Loads on first use; when the app returns to the foreground
 * it re-reads (unless edits are pending), so a change made on the web shows up on the phone.
 */
export function useModule<S extends Loadable<any>>(get: () => S): [ReturnType<S['getSnapshot']>, S] { // eslint-disable-line @typescript-eslint/no-explicit-any
  const store = get();
  const view = useSyncExternalStore(store.subscribe, store.getSnapshot) as ReturnType<S['getSnapshot']>;
  useEffect(() => {
    void store.load();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active' && !store.hasPending()) void store.load(true); });
    return () => sub.remove();
  }, [store]);
  return [view, store];
}
export const refresh = (store: { load: (force?: boolean) => Promise<void> | undefined; hasPending: () => boolean }) => { if (!store.hasPending()) void store.load(true); };
