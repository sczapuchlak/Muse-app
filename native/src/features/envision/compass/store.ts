import {sampleMode} from '@native/data/previewMode';
import { useEffect, useSyncExternalStore } from 'react';
import * as P from '@/lib/inner-compass/persistence';
import { pair, type AreaLink, type Discovery, type Link, type Reflection, type Response, type Version } from '@/lib/inner-compass/model';
import { emptyManifesto, type Manifesto, type ManifestoVersion } from '@/lib/inner-compass/manifesto';
import { currentProfile } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { previewCompass } from './preview-data';

/**
 * Native mirror of components/envision/compass/useInnerCompass: the signed-in person's Inner World, loaded once and
 * filtered on the device. Every write goes through the web's revision-checked persistence; Life Areas are read, never
 * seeded, so visiting creates nothing.
 */
export type LifeAreaLite = { id: string; label: string; color: string; position: number };
export type CompassState = {
  discoveries: Discovery[]; versions: Version[]; links: Link[]; areaLinks: AreaLink[]; areas: LifeAreaLite[]; reflections: Reflection[]; responses: Response[];
  manifesto: Manifesto; manifestoVersions: ManifestoVersion[]; loaded: boolean; error: string; saving: boolean;
};
const empty: CompassState = { discoveries: [], versions: [], links: [], areaLinks: [], areas: [], reflections: [], responses: [], manifesto: emptyManifesto(), manifestoVersions: [], loaded: false, error: '', saving: false };
let state: CompassState = empty;
let owner = '';
const subs = new Set<() => void>();
const set = (p: Partial<CompassState> | ((s: CompassState) => Partial<CompassState>)) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; subs.forEach((f) => f()); };
const uid = () => currentProfile().id;
const missing = (e: unknown) => { const c = (e as { code?: string })?.code; return c === 'PGRST205' || c === '42P01'; };
const now = () => new Date().toISOString();
const bump = <T extends { revision: number }>(x: T): T => ({ ...x, revision: x.revision + 1, updatedAt: now() } as T);

export async function reloadCompass() {
  if (owner !== uid()) { owner = uid(); state = empty; }
  if (PREVIEW) { if (!state.loaded) set({ ...(sampleMode==='empty'?empty:previewCompass()), loaded: true }); return; }
  try {
    const c = supabase();
    const [w, a] = await Promise.all([
      P.loadInnerWorld(c, uid()),
      c.from('life_areas').select('id,label,color,position,archived_at').eq('user_id', uid()).is('archived_at', null).order('position'),
    ]);
    set({ discoveries: w.discoveries, versions: w.versions, links: w.links, areaLinks: w.areas, reflections: w.reflections, responses: w.responses,
      manifesto: w.manifesto ?? emptyManifesto(), manifestoVersions: w.manifestoVersions,
      areas: a.error ? [] : (a.data ?? []).map((x) => ({ id: x.id, label: x.label, color: x.color, position: x.position })), loaded: true, error: '' });
  } catch (e) {
    set({ loaded: true, error: missing(e) ? 'Inner Compass isn’t available on this server yet. Everything else in Life Atlas is unaffected.' : e instanceof Error ? e.message : 'Your Inner World couldn’t load.' });
  }
}
export function useCompass() {
  useEffect(() => { if (!state.loaded || owner !== uid()) void reloadCompass(); }, []);
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}
export const compassNow = () => state;

async function run<T>(work: () => Promise<T>): Promise<T | null> {
  set({ saving: true, error: '' });
  try { const out = await work(); set({ saving: false }); return out; }
  catch (e) { set({ saving: false, error: e instanceof Error ? e.message : 'That didn’t save. Try again.' }); return null; }
}
const put = (d: Discovery) => set((s) => ({ discoveries: [d, ...s.discoveries.filter((x) => x.id !== d.id)] }));
const one = (d: Discovery) => (PREVIEW ? Promise.resolve(bump(d)) : P.saveDiscovery(supabase(), uid(), d));
const areasOf = (id: string) => state.areaLinks.filter((l) => l.discoveryId === id).map((l) => l.areaId);

let manifestoQueue: Promise<unknown> = Promise.resolve();
export const C = {
  areasOf,
  save: (d: Discovery) => run(async () => { const saved = await one(d); put(saved); return saved; }),
  /** Several new discoveries at once (an exploration or the word garden); stops at the first failure. */
  saveMany: (list: Discovery[]) => run(async () => { const out: Discovery[] = []; for (const d of list) { const s = await one(d); put(s); out.push(s); } return out; }),
  remove: (d: Discovery) => run(async () => {
    if (!PREVIEW) await P.deleteDiscovery(supabase(), uid(), d);
    set((s) => ({ discoveries: s.discoveries.filter((x) => x.id !== d.id), versions: s.versions.filter((x) => x.discoveryId !== d.id), links: s.links.filter((x) => x.a !== d.id && x.b !== d.id),
      areaLinks: s.areaLinks.filter((x) => x.discoveryId !== d.id), reflections: s.reflections.map((x) => (x.discoveryId === d.id ? { ...x, discoveryId: null } : x)) }));
    return true;
  }),
  evolve: (d: Discovery, e: P.Evolution) => run(async () => {
    const out = PREVIEW
      ? { discovery: { ...bump(d), title: e.title.trim(), meaning: e.meaning, details: e.details, evolvedAt: now() }, version: { id: crypto.randomUUID(), discoveryId: d.id, title: d.title, meaning: d.meaning, details: d.details, nextTitle: e.title.trim(), nextMeaning: e.meaning, reason: e.reason.trim(), reflection: e.reflection.trim(), evolvedOn: e.evolvedOn, createdAt: now() } }
      : await P.recordEvolution(supabase(), d, e);
    put(out.discovery); set((s) => ({ versions: [...s.versions, out.version] })); return out.discovery;
  }),
  removeVersion: (id: string) => run(async () => { if (!PREVIEW) await P.deleteVersion(supabase(), uid(), id); set((s) => ({ versions: s.versions.filter((x) => x.id !== id) })); return true; }),
  connect: (x: string, y: string) => run(async () => {
    const [a, b] = pair(x, y); const l = PREVIEW ? { a, b, createdAt: now() } : await P.connect(supabase(), uid(), x, y);
    set((s) => ({ links: [...s.links.filter((k) => !(k.a === l.a && k.b === l.b)), l] })); return true;
  }),
  disconnect: (x: string, y: string) => run(async () => { if (!PREVIEW) await P.disconnect(supabase(), uid(), x, y); const [a, b] = pair(x, y); set((s) => ({ links: s.links.filter((k) => !(k.a === a && k.b === b)) })); return true; }),
  setDiscoveryAreas: (id: string, next: string[]) => run(async () => {
    if (!PREVIEW) await P.setAreas(supabase(), uid(), id, next, areasOf(id));
    set((s) => ({ areaLinks: [...s.areaLinks.filter((x) => x.discoveryId !== id), ...next.map((areaId) => ({ discoveryId: id, areaId }))] })); return true;
  }),
  saveReflection: (r: Reflection) => run(async () => { const s = PREVIEW ? bump(r) : await P.saveReflection(supabase(), uid(), r); set((st) => ({ reflections: [s, ...st.reflections.filter((x) => x.id !== s.id)] })); return s; }),
  removeReflection: (id: string) => run(async () => { if (!PREVIEW) await P.deleteReflection(supabase(), uid(), id); set((s) => ({ reflections: s.reflections.filter((x) => x.id !== id) })); return true; }),
  saveResponse: (r: Response) => run(async () => { const s = PREVIEW ? bump(r) : await P.saveResponse(supabase(), uid(), r); set((st) => ({ responses: [s, ...st.responses.filter((x) => x.id !== s.id)] })); return s; }),
  removeResponse: (id: string) => run(async () => {
    if (!PREVIEW) await P.deleteResponse(supabase(), uid(), id);
    set((s) => ({ responses: s.responses.filter((x) => x.id !== id), reflections: s.reflections.map((x) => (x.responseId === id ? { ...x, responseId: null } : x)) })); return true;
  }),
  /** Saves the live manifesto (autosave) one after another, so a quick second save builds on the first one's revision. */
  saveManifesto: (m: Pick<Manifesto, 'title' | 'blocks'>) => {
    const next = manifestoQueue.then(() => run(async () => {
      const merged = { ...state.manifesto, ...m };
      const s = PREVIEW ? { ...merged, revision: merged.revision + 1, updatedAt: now() } : await P.saveManifesto(supabase(), uid(), merged);
      set({ manifesto: s }); return s;
    }));
    manifestoQueue = next; return next;
  },
  keepVersion: (note: string) => run(async () => {
    const m = state.manifesto;
    const v = PREVIEW ? { id: crypto.randomUUID(), title: m.title, blocks: m.blocks, note: note.trim(), savedAt: now() } : await P.keepManifestoVersion(supabase(), uid(), m, note);
    set((s) => ({ manifestoVersions: [v, ...s.manifestoVersions] })); return v;
  }),
  removeManifestoVersion: (id: string) => run(async () => { if (!PREVIEW) await P.deleteManifestoVersion(supabase(), uid(), id); set((s) => ({ manifestoVersions: s.manifestoVersions.filter((x) => x.id !== id) })); return true; }),
};
/** Save a new discovery and its Life Areas, as InnerCompass.addDiscovery. */
export async function addDiscovery(d: Discovery, areaIds: string[]) { const saved = await C.save(d); if (saved && areaIds.length) await C.setDiscoveryAreas(saved.id, areaIds); return !!saved; }

/** Journal saves through canonical persistence; update this derived view without a second write or fixture reset. */
export async function receiveSavedDiscovery(discovery:Discovery){
 if(owner!==uid()||!state.loaded)await reloadCompass();
 put(discovery);
}
