import { isHidden } from '@/lib/module-visibility';
import {sampleMode} from '@native/data/previewMode';
import { useEffect, useSyncExternalStore } from 'react';
import type { Aspiration, AspirationUpdate } from '@/lib/aspirations/models';
import { addAspirationUpdate, deleteAspiration, deleteAspirationUpdate, loadAspirations, saveAspiration } from '@/lib/aspirations/persistence';
import { activePriorities, relatedPair, type Priority, type YearPlan } from '@/lib/aspirations/atlas';
import { addPriority, addSecondaryArea, linkRelated, loadAtlas, removeArea, removePriority, savePlan, saveVision, setPrimaryArea, unlinkRelated, updatePriority, type AtlasData, type PlanPatch } from '@/lib/aspirations/atlas-persistence';
import { isImage } from '@/lib/inner-compass/modules';
import { parseCover, presetFor, rangeLabel, type Cover } from '@/lib/inner-compass/stories';
import type { BoardImage } from '@/lib/constellation-board';
import { currentProfile } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { previewAtlas } from './preview-data';

/**
 * Native mirror of components/envision/aspirations/useAspirations + useLifeAtlas: one shared cache for the
 * aspirations, their journal and the Atlas records (areas, plans, priorities, visions, related). Every write goes
 * through the web's revision-checked persistence and merges the saved row, so what shows is what persisted.
 */
export type AreaChapter = { id: string; title: string; range: string; cover: Cover; closed: boolean };
export type AreaExperience = { id: string; title: string; date: string | null; cover: Cover; photo: BoardImage | null };
export type AreaStories = { chapters: AreaChapter[]; experiences: AreaExperience[] };
type State = AtlasData & {
  aspirations: Aspiration[]; updates: AspirationUpdate[]; stories: Record<string, AreaStories>;
  loaded: boolean; atlasLoaded: boolean; error: string; atlasError: string; saving: boolean; busy: boolean;
};
const empty: State = { areas: [], links: [], plans: [], priorities: [], visions: [], related: [], aspirations: [], updates: [], stories: {}, loaded: false, atlasLoaded: false, error: '', atlasError: '', saving: false, busy: false };
let state: State = empty;
let owner = '';
const subs = new Set<() => void>();
const set = (p: Partial<State> | ((s: State) => Partial<State>)) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; subs.forEach((f) => f()); };
const uid = () => currentProfile().id;
const bump = <T extends { revision: number }>(x: T): T => ({ ...x, revision: x.revision + 1 });

export async function reloadAtlas() {
  if (owner !== uid()) { owner = uid(); state = empty; }
  if (PREVIEW) { if (!state.loaded) set({ ...(sampleMode==='empty'?empty:previewAtlas()), loaded: true, atlasLoaded: true }); return; }
  const c = supabase();
  await Promise.all([
    loadAspirations(c, uid()).then((n) => set({ aspirations: n.aspirations, updates: n.updates, loaded: true, error: '' }))
      .catch((e) => { const code = (e as { code?: string })?.code; set({ loaded: true, error: code === 'PGRST205' || code === '42P01' ? 'Aspirations isn’t available on this server yet. Your habits are unaffected.' : e instanceof Error ? e.message : 'Aspirations couldn’t load.' }); }),
    loadAtlas(c).then((d) => set({ ...d, atlasLoaded: true, atlasError: '' }))
      .catch((e) => { const code = (e as { code?: string })?.code; set({ atlasLoaded: true, atlasError: code === 'PGRST205' || code === '42P01' || code === '42703' ? 'The Life Atlas isn’t available on this server yet. Your aspirations are safe.' : e instanceof Error ? e.message : 'The Life Atlas couldn’t load.' }); }),
    loadStories().catch(() => undefined),
  ]);
}
/** useAreaStoryCounts: Inner Compass Chapters and Experiences linked to each Life Area, read where they live. */
async function loadStories() {
  if (isHidden('inner-compass')) return;
  const c = supabase();
  const [l, ch, ex] = await Promise.all([
    c.from('inner_area_links').select('area_id,chapter_id,experience_id').limit(20000),
    c.from('inner_chapters').select('id,title,starts_on,ends_on,cover,closed_at,archived_at').is('archived_at', null).limit(2000),
    c.from('inner_experiences').select('id,title,happened_on,cover,photos,archived_at').is('archived_at', null).limit(5000),
  ]);
  if (l.error || ch.error || ex.error) return;
  const chapters = new Map((ch.data ?? []).map((x) => [x.id, { id: x.id, title: x.title, range: rangeLabel(x.starts_on, x.ends_on), cover: parseCover(x.cover, presetFor(x.id)), closed: !!x.closed_at } satisfies AreaChapter]));
  const experiences = new Map((ex.data ?? []).map((x) => {
    const cover = parseCover(x.cover, presetFor(x.id)), photos = Array.isArray(x.photos) ? (x.photos as unknown[]).filter(isImage) as BoardImage[] : [];
    return [x.id, { id: x.id, title: x.title, date: x.happened_on, cover, photo: cover.image ?? photos[0] ?? null } satisfies AreaExperience];
  }));
  const out: Record<string, AreaStories> = {};
  for (const r of l.data ?? []) {
    const s = (out[r.area_id] ??= { chapters: [], experiences: [] });
    const a = r.chapter_id ? chapters.get(r.chapter_id) : undefined, b = r.experience_id ? experiences.get(r.experience_id) : undefined;
    if (a) s.chapters.push(a); if (b) s.experiences.push(b);
  }
  for (const s of Object.values(out)) s.experiences.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  set({ stories: out });
}
export const hasStories = (s?: AreaStories) => !!s && (s.chapters.length > 0 || s.experiences.length > 0);

export function useAtlas() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
  useEffect(() => { void reloadAtlas(); }, []);
  return s;
}

async function run<T>(work: () => Promise<T>, flag: 'saving' | 'busy' = 'saving', errKey: 'error' | 'atlasError' = 'error'): Promise<T | null> {
  set({ [flag]: true, [errKey]: '' } as Partial<State>);
  try { const out = await work(); set({ [flag]: false } as Partial<State>); return out; }
  catch (e) { set({ [flag]: false, [errKey]: e instanceof Error ? e.message : 'That didn’t save. Try again.' } as Partial<State>); return null; }
}
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> { const next = queue.then(work, work); queue = next.catch(() => undefined); return next; }
const putPlan = (p: YearPlan) => set((s) => ({ plans: [...s.plans.filter((x) => x.year !== p.year), p].sort((a, b) => a.year - b.year) }));
const putPriority = (p: Priority) => set((s) => ({ priorities: [...s.priorities.filter((x) => x.id !== p.id), p] }));
const now = () => new Date().toISOString();
async function ensurePlan(year: number) {
  const current = state.plans.find((p) => p.year === year); if (current) return current;
  const saved = PREVIEW ? { user_id: owner, year, theme: '', vision_board_id: null, vision_board_name: null, feelings: [], focus: '', extraordinary: '', proud: '', letting_go: '', ritual_step: null, ritual_started_at: null, ritual_completed_at: null, established_at: null, revision: 1, created_at: now(), updated_at: now() } satisfies YearPlan : await savePlan(supabase(), year, {}, undefined);
  putPlan(saved); return saved;
}

/** Aspirations (useAspirations). */
export const A = {
  save: (a: Aspiration) => run(async () => { const saved = PREVIEW ? { ...bump(a), updatedAt: now() } : await saveAspiration(supabase(), uid(), a, a.revision); set((s) => ({ aspirations: [...s.aspirations.filter((x) => x.id !== saved.id), saved] })); return saved; }),
  remove: (a: Aspiration) => run(async () => {
    if (!PREVIEW) await deleteAspiration(supabase(), uid(), a);
    set((s) => ({ aspirations: s.aspirations.filter((x) => x.id !== a.id), updates: s.updates.filter((u) => u.aspirationId !== a.id) }));
    const images = [a.cover, a.keepsake].filter((x): x is NonNullable<typeof x> => !!x);
    if (images.length && !PREVIEW) { const { error } = await supabase().storage.from('constellation-images').remove(images.flatMap((i) => [i.path, i.thumbnailPath])); if (error) set({ error: 'Aspiration deleted, but its photos could not be removed from storage.' }); }
    Atlas.forget(a.id); return true;
  }),
  addUpdate: (u: Omit<AspirationUpdate, 'createdAt'>) => run(async () => { const saved = PREVIEW ? { ...u, createdAt: now() } : await addAspirationUpdate(supabase(), uid(), u); set((s) => ({ updates: [...s.updates, saved] })); return saved; }),
  removeUpdate: (id: string) => run(async () => { if (!PREVIEW) await deleteAspirationUpdate(supabase(), uid(), id); set((s) => ({ updates: s.updates.filter((u) => u.id !== id) })); return true; }),
};

/** The Atlas's own records (useLifeAtlas). */
export const Atlas = {
  updatePlan: (year: number, patch: PlanPatch) => run(() => serial(async () => { const cur = state.plans.find((p) => p.year === year); const saved = PREVIEW ? { ...(cur ?? await ensurePlan(year)), ...patch, revision: (cur?.revision ?? 0) + 1 } as YearPlan : await savePlan(supabase(), year, patch, cur); putPlan(saved); return saved; }), 'busy', 'atlasError'),
  chooseForYear: (a: { id: string; title: string }, year: number, areaId: string | null) => run(async () => {
    const existing = activePriorities(state.priorities).find((p) => p.year === year && p.aspiration_id === a.id); if (existing) return existing;
    await serial(() => ensurePlan(year));
    const area = state.areas.find((x) => x.id === areaId) ?? null;
    const saved = PREVIEW ? { id: crypto.randomUUID(), user_id: owner, year, aspiration_id: a.id, aspiration_name: a.title.slice(0, 120), area_id: area?.id ?? null, area_name: area?.label.slice(0, 40) ?? null, note: '', revision: 1, created_at: now(), updated_at: now(), removed_at: null } satisfies Priority : await addPriority(supabase(), year, a, area);
    putPriority(saved); return saved;
  }, 'busy', 'atlasError'),
  unchooseForYear: (aspirationId: string, year: number) => run(async () => { for (const p of activePriorities(state.priorities).filter((x) => x.year === year && x.aspiration_id === aspirationId)) putPriority(PREVIEW ? { ...bump(p), removed_at: now() } : await removePriority(supabase(), p)); return true; }, 'busy', 'atlasError'),
  notePriority: (p: Priority, note: string) => run(async () => { const saved = PREVIEW ? { ...bump(p), note } : await updatePriority(supabase(), p, { note }); putPriority(saved); return saved; }, 'busy', 'atlasError'),
  /** Moves an aspiration to a Life Area (the previous one stays as a secondary); current and future year snapshots follow. */
  setArea: (aspirationId: string, areaId: string | null, fromYear: number) => run(async () => {
    const area = state.areas.find((x) => x.id === areaId) ?? null;
    if (PREVIEW) {
      const prev = state.links.find((l) => l.aspiration_id === aspirationId && l.is_primary);
      set((s) => ({ links: [...s.links.filter((l) => l.aspiration_id !== aspirationId || (!l.is_primary && l.area_id !== areaId)), ...(prev && prev.area_id !== areaId ? [{ ...prev, is_primary: false }] : []), ...(areaId ? [{ aspiration_id: aspirationId, area_id: areaId, is_primary: true }] : [])] }));
      return true;
    }
    const c = supabase();
    await setPrimaryArea(c, aspirationId, areaId);
    for (const p of activePriorities(state.priorities).filter((x) => x.aspiration_id === aspirationId && x.year >= fromYear && x.area_id !== (area?.id ?? null))) putPriority(await updatePriority(c, p, { area_id: area?.id ?? null, area_name: area?.label.slice(0, 40) ?? null }));
    const links = await c.from('aspiration_life_areas').select('aspiration_id,area_id,is_primary'); if (links.error) throw links.error;
    set({ links: links.data ?? [] }); return true;
  }, 'busy', 'atlasError'),
  addSecondary: (aspirationId: string, areaId: string) => run(async () => { if (!PREVIEW) await addSecondaryArea(supabase(), aspirationId, areaId); set((s) => ({ links: [...s.links, { aspiration_id: aspirationId, area_id: areaId, is_primary: false }] })); return true; }, 'busy', 'atlasError'),
  unlinkArea: (aspirationId: string, areaId: string) => run(async () => { if (!PREVIEW) await removeArea(supabase(), aspirationId, areaId); set((s) => ({ links: s.links.filter((l) => !(l.aspiration_id === aspirationId && l.area_id === areaId)) })); return true; }, 'busy', 'atlasError'),
  writeVision: (year: number, areaId: string, vision: string) => run(async () => {
    await serial(() => ensurePlan(year));
    const cur = state.visions.find((v) => v.year === year && v.area_id === areaId);
    const saved = PREVIEW ? { user_id: owner, year, area_id: areaId, vision, revision: (cur?.revision ?? 0) + 1, created_at: now(), updated_at: now() } : await saveVision(supabase(), year, areaId, vision, cur);
    set((s) => ({ visions: [...s.visions.filter((v) => !(v.year === year && v.area_id === areaId)), saved] })); return saved;
  }, 'busy', 'atlasError'),
  relate: (a: string, b: string) => run(async () => { const pair = relatedPair(a, b); if (!PREVIEW) await linkRelated(supabase(), pair); set((s) => ({ related: [...s.related.filter((l) => !(l.aspiration_id === pair.aspiration_id && l.related_id === pair.related_id)), pair] })); return true; }, 'busy', 'atlasError'),
  unrelate: (a: string, b: string) => run(async () => { const pair = relatedPair(a, b); if (!PREVIEW) await unlinkRelated(supabase(), pair); set((s) => ({ related: s.related.filter((l) => !(l.aspiration_id === pair.aspiration_id && l.related_id === pair.related_id)) })); return true; }, 'busy', 'atlasError'),
  forget: (id: string) => set((s) => ({ links: s.links.filter((l) => l.aspiration_id !== id), related: s.related.filter((l) => l.aspiration_id !== id && l.related_id !== id), priorities: s.priorities.map((p) => (p.aspiration_id === id ? { ...p, aspiration_id: null } : p)) })),
};
export type AtlasState = State;
