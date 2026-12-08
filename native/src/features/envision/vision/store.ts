import {sampleMode} from '@native/data/previewMode';
import { useEffect, useSyncExternalStore } from 'react';
import { usedPaths, type VisionBoard } from '@/lib/vision-boards/model';
import { deleteBoard, loadBoard, loadBoards, missingTable, saveBoard } from '@/lib/vision-boards/persistence';
import { currentProfile } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { previewBoards } from './preview-data';

/**
 * Native mirror of components/envision/vision/useVisionBoards: the signed-in person's Visions, through the web's
 * revision-checked persistence. A duplicate shares its source's files; a file is only removed once no board uses it.
 */
type Status = { loaded: boolean; error: string; saving: boolean; unavailable: boolean };
type State = { boards: VisionBoard[]; status: Status };
/** lib/data/constellation-images' bucket (that module pulls in the browser client, so the name is repeated here). */
export const boardImageBucket = 'constellation-images';
const empty: State = { boards: [], status: { loaded: false, error: '', saving: false, unavailable: false } };
let state = empty, owner = '';
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
const status = (p: Partial<Status>) => set({ status: { ...state.status, ...p } });
const uid = () => currentProfile().id;
const newId = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));

export async function reloadBoards() {
  if (owner !== uid()) { owner = uid(); state = empty; }
  if (PREVIEW) { if (!state.status.loaded) set({ boards: sampleMode==='empty'?[]:previewBoards(), status: { ...state.status, loaded: true } }); return; }
  try {
    set({ boards: await loadBoards(supabase()) });
    status({ loaded: true, error: '', unavailable: false });
  } catch (e) {
    status({ loaded: true, unavailable: missingTable(e), error: missingTable(e) ? 'Visions aren’t available on this server yet. Your aspirations and bucket list are unaffected.' : e instanceof Error ? e.message : 'Your Visions couldn’t load.' });
  }
}
export function useVisionBoards() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
  useEffect(() => { if (!state.status.loaded || owner !== uid()) void reloadBoards(); }, []);
  return s;
}

async function run<T>(work: () => Promise<T>): Promise<T | null> {
  status({ saving: true, error: '' });
  try { const out = await work(); status({ saving: false }); return out; }
  catch (e) { status({ saving: false, error: e instanceof Error ? e.message : 'That didn’t save. Try again.' }); return null; }
}
/** Keeps the library in step with a board saved elsewhere. */
export const putBoard = (b: VisionBoard) => set({ boards: [b, ...state.boards.filter((x) => x.id !== b.id)] });
const persist = async (b: VisionBoard) => PREVIEW ? { ...b, revision: b.revision + 1, updatedAt: new Date().toISOString() } : saveBoard(supabase(), b);

export const Boards = {
  newId,
  save: (b: VisionBoard) => run(async () => { const saved = await persist(b); putBoard(saved); return saved; }),
  duplicate: (b: VisionBoard) => run(async () => {
    const now = new Date().toISOString();
    const copy = await persist({ ...b, id: newId(), title: `${b.title} (copy)`.slice(0, 120), revision: 0, createdAt: now, updatedAt: now });
    putBoard(copy);
    return copy;
  }),
  remove: (b: VisionBoard) => run(async () => {
    if (!PREVIEW) await deleteBoard(supabase(), b);
    const rest = state.boards.filter((x) => x.id !== b.id);
    set({ boards: rest });
    if (!PREVIEW) await sweepFiles(b.id, usedPaths(rest)).catch(() => undefined); // files stay private; account deletion removes them
    return true;
  }),
  clearError: () => status({ error: '' }),
  /** The latest saved copy (after a conflict). */
  latest: async (id: string) => { if (PREVIEW) return state.boards.find((b) => b.id === id) ?? null; const b = await loadBoard(supabase(), id); if (b) putBoard(b); return b; },
  /** The editor's autosave: revision-checked, throws on a conflict so the studio can offer Load latest / Keep mine. */
  persist: async (b: VisionBoard) => { const saved = await persist(b); putBoard(saved); return saved; },
};
/** Removes a board's own files that no board uses any more (what it dropped, and interrupted uploads). */
async function sweepFiles(boardId: string, keep: Set<string>) {
  const storage = supabase().storage.from(boardImageBucket), folder = `${uid()}/${boardId}`;
  const { data, error } = await storage.list(folder, { limit: 1000 });
  if (error) throw error;
  const stale = (data ?? []).filter((f) => f.id).map((f) => `${folder}/${f.name}`).filter((p) => !keep.has(p));
  if (stale.length) await storage.remove(stale);
}
