import {sampleMode} from '@native/data/previewMode';
import { useEffect, useSyncExternalStore } from 'react';
import * as S from '@/lib/inner-compass/stories-persistence';
import type { Chapter, Collection, Experience, Module } from '@/lib/inner-compass/stories';
import { currentProfile } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { previewStories } from './preview-data';

/**
 * Native mirror of components/envision/compass/stories/useStories: Chapters, Experiences and Collections, loaded once.
 * Every write goes through the web's revision-checked ./stories-persistence; links are join rows, so "remove from"
 * never deletes a record. Saves to one module run in order, each on the latest revision.
 */
export type StoriesState = {
  chapters: Chapter[]; experiences: Experience[]; collections: Collection[]; chapterExperiences: S.Join[]; collectionExperiences: S.Join[]; modules: Module[]; areas: S.AreaLink[];
  loaded: boolean; error: string; saving: boolean;
};
const empty: StoriesState = { chapters: [], experiences: [], collections: [], chapterExperiences: [], collectionExperiences: [], modules: [], areas: [], loaded: false, error: '', saving: false };
let state: StoriesState = empty;
let owner = '';
const subs = new Set<() => void>();
const set = (p: Partial<StoriesState> | ((s: StoriesState) => Partial<StoriesState>)) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; subs.forEach((f) => f()); };
const uid = () => currentProfile().id;
const missing = (e: unknown) => { const c = (e as { code?: string })?.code; return c === 'PGRST205' || c === '42P01'; };
const now = () => new Date().toISOString();
const bump = <T extends { revision: number }>(x: T): T => ({ ...x, revision: x.revision + 1, updatedAt: now(), ...('createdAt' in x && !(x as { createdAt?: string }).createdAt ? { createdAt: now() } : {}) } as T);

export async function reloadStories() {
  if (owner !== uid()) { owner = uid(); state = empty; }
  if (PREVIEW) { if (!state.loaded) set({ ...(sampleMode==='empty'?empty:previewStories()), loaded: true }); return; }
  try {
    const w = await S.loadStories(supabase(), uid());
    set({ ...w, loaded: true, error: '' });
  } catch (e) {
    set({ loaded: true, error: missing(e) ? 'Chapters and Experiences aren’t available on this server yet. My Inner World is unaffected.' : e instanceof Error ? e.message : 'Your Chapters couldn’t load.' });
  }
}
export function useStories() {
  useEffect(() => { if (!state.loaded || owner !== uid()) void reloadStories(); }, []);
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}
export const storiesNow = () => state;

async function run<T>(work: () => Promise<T>): Promise<T | null> {
  set({ saving: true, error: '' });
  try { const out = await work(); set({ saving: false }); return out; }
  catch (e) { set({ saving: false, error: e instanceof Error ? e.message : 'That didn’t save. Try again.' }); return null; }
}
const upsert = <T extends { id: string }>(list: T[], x: T) => (list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [x, ...list]);
const c = () => supabase();
const saveC = (x: Chapter) => (PREVIEW ? Promise.resolve(bump(x)) : S.saveChapter(c(), uid(), x));
const saveE = (x: Experience) => (PREVIEW ? Promise.resolve(bump(x)) : S.saveExperience(c(), uid(), x));
const saveK = (x: Collection) => (PREVIEW ? Promise.resolve(bump(x)) : S.saveCollection(c(), uid(), x));
const linkCE = (a: string, b: string, pos: number) => (PREVIEW ? Promise.resolve() : S.linkChapterExperience(c(), uid(), a, b, pos));
const linkKE = (a: string, b: string, pos: number) => (PREVIEW ? Promise.resolve() : S.linkCollectionExperience(c(), uid(), a, b, pos));
const queues = new Map<string, Promise<unknown>>();

export const areasOf = (o: { chapterId?: string; experienceId?: string }) => state.areas.filter((a) => (o.chapterId ? a.chapterId === o.chapterId : a.experienceId === o.experienceId)).map((a) => a.areaId);
export const modulesOf = (s: StoriesState, kind: 'chapter' | 'experience', id: string) => s.modules.filter((m) => m.owner.kind === kind && m.owner.id === id).sort((a, b) => a.position - b.position);

export const St = {
  // ---------- Chapters ----------
  saveChapter: (x: Chapter) => run(async () => { const s = await saveC(x); set((st) => ({ chapters: upsert(st.chapters, s) })); return s; }),
  /** Makes one Chapter primary, clearing any other first (the database allows only one). */
  makePrimary: (x: Chapter | null) => run(async () => {
    for (const other of state.chapters.filter((y) => y.isPrimary && y.id !== x?.id)) { const s = await saveC({ ...other, isPrimary: false }); set((st) => ({ chapters: upsert(st.chapters, s) })); }
    if (x && !x.isPrimary) { const s = await saveC({ ...x, isPrimary: true }); set((st) => ({ chapters: upsert(st.chapters, s) })); }
    return true;
  }),
  removeChapter: (x: Chapter) => run(async () => {
    if (!PREVIEW) await S.deleteChapter(c(), uid(), x);
    set((st) => ({ chapters: st.chapters.filter((y) => y.id !== x.id), chapterExperiences: st.chapterExperiences.filter((j) => j.a !== x.id),
      modules: st.modules.filter((m) => !(m.owner.kind === 'chapter' && m.owner.id === x.id)), areas: st.areas.filter((a) => a.chapterId !== x.id) }));
    return true;
  }),
  // ---------- Experiences ----------
  saveExperience: (x: Experience) => run(async () => { const s = await saveE(x); set((st) => ({ experiences: upsert(st.experiences, s) })); return s; }),
  removeExperience: (x: Experience) => run(async () => {
    if (!PREVIEW) await S.deleteExperience(c(), uid(), x);
    set((st) => ({ experiences: st.experiences.filter((y) => y.id !== x.id), chapterExperiences: st.chapterExperiences.filter((j) => j.b !== x.id), collectionExperiences: st.collectionExperiences.filter((j) => j.b !== x.id),
      modules: st.modules.filter((m) => !(m.owner.kind === 'experience' && m.owner.id === x.id)), areas: st.areas.filter((a) => a.experienceId !== x.id) }));
    return true;
  }),
  /** A new Experience already linked to a Chapter and/or Collection (the Experience stays its own record). */
  createExperience: (x: Experience, links: { chapterId?: string; collectionId?: string } = {}) => run(async () => {
    const s = await saveE(x); set((st) => ({ experiences: upsert(st.experiences, s) }));
    if (links.chapterId) { const pos = state.chapterExperiences.filter((j) => j.a === links.chapterId).length; await linkCE(links.chapterId, s.id, pos); set((st) => ({ chapterExperiences: [...st.chapterExperiences, { a: links.chapterId!, b: s.id, position: pos }] })); }
    if (links.collectionId) { const pos = state.collectionExperiences.filter((j) => j.a === links.collectionId).length; await linkKE(links.collectionId, s.id, pos); set((st) => ({ collectionExperiences: [...st.collectionExperiences, { a: links.collectionId!, b: s.id, position: pos }] })); }
    return s;
  }),
  // ---------- Collections ----------
  saveCollection: (x: Collection) => run(async () => { const s = await saveK(x); set((st) => ({ collections: upsert(st.collections, s) })); return s; }),
  removeCollection: (id: string) => run(async () => { if (!PREVIEW) await S.deleteCollection(c(), uid(), id); set((st) => ({ collections: st.collections.filter((y) => y.id !== id), collectionExperiences: st.collectionExperiences.filter((j) => j.a !== id) })); return true; }),
  // ---------- Links ----------
  linkChapter: (chapterId: string, experienceId: string) => run(async () => { const pos = state.chapterExperiences.filter((j) => j.a === chapterId).length; await linkCE(chapterId, experienceId, pos); set((st) => ({ chapterExperiences: [...st.chapterExperiences.filter((j) => !(j.a === chapterId && j.b === experienceId)), { a: chapterId, b: experienceId, position: pos }] })); return true; }),
  unlinkChapter: (chapterId: string, experienceId: string) => run(async () => { if (!PREVIEW) await S.unlinkChapterExperience(c(), uid(), chapterId, experienceId); set((st) => ({ chapterExperiences: st.chapterExperiences.filter((j) => !(j.a === chapterId && j.b === experienceId)) })); return true; }),
  linkCollection: (collectionId: string, experienceId: string) => run(async () => { const pos = state.collectionExperiences.filter((j) => j.a === collectionId).length; await linkKE(collectionId, experienceId, pos); set((st) => ({ collectionExperiences: [...st.collectionExperiences.filter((j) => !(j.a === collectionId && j.b === experienceId)), { a: collectionId, b: experienceId, position: pos }] })); return true; }),
  unlinkCollection: (collectionId: string, experienceId: string) => run(async () => { if (!PREVIEW) await S.unlinkCollectionExperience(c(), uid(), collectionId, experienceId); set((st) => ({ collectionExperiences: st.collectionExperiences.filter((j) => !(j.a === collectionId && j.b === experienceId)) })); return true; }),
  /** Manual order inside a Collection: rewrites positions for that Collection only. */
  orderCollection: (collectionId: string, ids: string[]) => run(async () => { for (const [i, id] of ids.entries()) await linkKE(collectionId, id, i); set((st) => ({ collectionExperiences: [...st.collectionExperiences.filter((j) => j.a !== collectionId), ...ids.map((b, i) => ({ a: collectionId, b, position: i }))] })); return true; }),
  setAreasFor: (o: { chapterId?: string; experienceId?: string }, next: string[]) => run(async () => {
    if (!PREVIEW) await S.setAreaLinks(c(), uid(), o, next, areasOf(o));
    set((st) => ({ areas: [...st.areas.filter((a) => (o.chapterId ? a.chapterId !== o.chapterId : a.experienceId !== o.experienceId)), ...next.map((areaId) => ({ areaId, chapterId: o.chapterId ?? null, experienceId: o.experienceId ?? null }))] }));
    return true;
  }),
  // ---------- Modules ----------
  /** Saves one module; saves to the same module run in order, each on the latest revision. */
  saveModule: (m: Module) => {
    const prev = queues.get(m.id) ?? Promise.resolve();
    const next = prev.then(() => run(async () => {
      const latest = state.modules.find((x) => x.id === m.id);
      const draft = { ...m, revision: latest ? latest.revision : 0 };
      const s = PREVIEW ? { ...draft, revision: draft.revision + 1, updatedAt: now() } : await S.saveModule(c(), uid(), draft);
      set((st) => ({ modules: st.modules.some((x) => x.id === s.id) ? st.modules.map((x) => (x.id === s.id ? s : x)) : [...st.modules, s] }));
      return s;
    }));
    queues.set(m.id, next);
    return next;
  },
  removeModule: (m: Module) => run(async () => { if (!PREVIEW) await S.deleteModule(c(), uid(), m.id); set((st) => ({ modules: st.modules.filter((x) => x.id !== m.id) })); return true; }),
  /** New order for one owner's modules; only modules whose position changed are saved. */
  orderModules: async (list: Module[]) => { for (const [i, m] of list.entries()) if (m.position !== i) await St.saveModule({ ...m, position: i }); },
};
