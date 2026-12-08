import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { deleteFutureEntry, monthKey, presentEntry, readFutureLog, resolveFutureSources, saveFutureEntry, sortEntries, sourceKey, type FutureEntry, type FutureSource, type ResolvedSource } from '@/lib/future-log';
import { deleteMark, readLibrary, readMarks, saveLibrary, saveMark } from '@/lib/planner-week';
import { changeLibrary as applyLibrary, emptyLibrary, type Library, type LibraryChange } from '@/lib/planner-customization';
import type { MuseMark } from '@/lib/muse-marks';
import { shiftDate } from '@/lib/dates';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { forgetFutureReference, onFutureLogChange } from './refs';

/**
 * components/planner/FutureLog.tsx + AgendaData.tsx, for the Future Log only: the year's entries (one shared in-memory
 * view), the Muse Marks that fall in that year, and the person's saved styles (My Marks and palette). Entries never
 * become events or tasks on their own; references show their source's current title, dates and done state.
 */
type Snap = { byYear: Record<string, FutureEntry[]>; marks: Record<string, MuseMark[]>; library: Library; libraryRevision: number; error: string; status: string; v: number };
let snap: Snap = { byYear: {}, marks: {}, library: emptyLibrary(), libraryRevision: 0, error: '', status: '', v: 0 };
const listeners = new Set<() => void>(), pending = new Map<string, Promise<void>>();
const emit = (patch: Partial<Snap>) => { snap = { ...snap, ...patch, v: snap.v + 1 }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
let uid: Promise<string> | null = null;
const userId = () => (uid ??= supabase().auth.getUser().then(({ data }) => { if (!data.user) { uid = null; throw Error('Sign in to see your Future Log.'); } return data.user.id; }));

/* ---------- Preview (EXPO_PUBLIC_MUSE_PREVIEW=1): a filled year, kept in memory ---------- */
const previewYear = String(new Date().getFullYear());
const pe = (id: string, month: string, title: string, extra: Partial<FutureEntry> = {}): FutureEntry => ({ id, month: `${previewYear}-${month}`, date: null, title, note: null, icon: null, color: 'primary', done: false, position: 0, revision: 1, ...extra });
const previewEntries = (): FutureEntry[] => [
  pe('p1', '01', 'Lunar New Year dinner', { date: `${previewYear}-01-29`, icon: 'people', color: 'pop' }),
  pe('p2', '03', 'Mom’s birthday', { date: `${previewYear}-03-14`, icon: 'cake', color: 'secondary', note: 'Book the little Italian place' }),
  pe('p3', '03', 'Renew passport', { done: true }),
  pe('p4', '05', 'Lisbon trip', { date: `${previewYear}-05-08`, endDate: `${previewYear}-05-15`, icon: 'suitcase', color: '#ff7aa2', gradient: { colors: ['#ff7aa2', '#ffd166'], angle: 135 }, note: 'Book flights by March…' }),
  pe('p5', '07', 'Concert in the park'),
  pe('p6', '09', 'See the northern lights', { source: { kind: 'bucket', id: 'bucket-aurora' } }),
  pe('p7', '12', 'Holiday market', { date: `${previewYear}-12-12`, icon: 'flower', color: 'warm' }),
  pe('p8', '12', 'Solstice dinner', { date: `${previewYear}-12-21`, icon: 'star', color: 'primary' }),
  pe('p9', '12', 'Wrap the year in the Journal'),
];
const pm = (id: string, date: string, icon: MuseMark['icon'], label: string, extra: Partial<MuseMark> = {}): MuseMark => ({ id, date: `${previewYear}-${date}`, icon, color: 'info', label, revision: 1, ...extra });
const previewMarks = (): MuseMark[] => [
  pm('m1', '08-10', 'sun', 'Beach week', { endDate: `${previewYear}-08-14`, gradient: { colors: ['#2ec4b6', '#ffd166'], angle: 135 }, color: '#2ec4b6', meaning: 'Time off and trips for fun' }),
  pm('m2', '10-04', 'trophy', 'Half marathon', { color: 'pop' }),
];
const previewResolved = new Map<string, ResolvedSource>([['bucket:bucket-aurora', { title: 'See the northern lights', date: null, endDate: null, done: false, missing: false }]]);

function load(year: string, force = false) {
  if (!force && snap.byYear[year]) return; if (pending.has(year)) return pending.get(year);
  const run = (async () => {
    if (PREVIEW) { emit({ byYear: { ...snap.byYear, [year]: year === previewYear ? previewEntries() : [] }, marks: { ...snap.marks, [year]: year === previewYear ? previewMarks() : [] }, error: '' }); return; }
    try {
      const [list, marks] = await Promise.all([readFutureLog(supabase(), year), userId().then((id) => readMarks(supabase(), id, `${year}-01-01`, `${year}-12-31`)).catch((e) => { emit({ status: message(e, 'Marks couldn’t load.') }); return null; })]);
      emit({ byYear: { ...snap.byYear, [year]: list }, ...(marks ? { marks: { ...snap.marks, [year]: marks } } : {}), error: '' });
    } catch (e) { emit({ error: message(e, 'The Future Log couldn’t load.') }); }
  })().finally(() => pending.delete(year));
  pending.set(year, run); return run;
}
let libraryLoaded = false, libraryQueue: Promise<void> = Promise.resolve();
function loadLibrary() {
  if (libraryLoaded || PREVIEW) return; libraryLoaded = true;
  void userId().then((id) => readLibrary(supabase(), id)).then((lib) => emit({ library: lib.library, libraryRevision: lib.revision }), (e) => { libraryLoaded = false; emit({ status: message(e, 'Your saved styles couldn’t load.') }); });
}
// A "Show in Future Log" toggle elsewhere (Bucket List, Aspirations) reloads the year it touched.
onFutureLogChange((year) => { if (snap.byYear[year] || pending.has(year)) void load(year, true); });
const put = (year: string, list: FutureEntry[]) => emit({ byYear: { ...snap.byYear, [year]: list } });
const none: FutureEntry[] = [], noMarks: MuseMark[] = [];

export function useFutureLog(year: string) {
  const s = useSyncExternalStore(subscribe, () => snap);
  useEffect(() => { void load(year); loadLibrary(); }, [year]);
  const entries = s.byYear[year];
  const save = useCallback(async (e: FutureEntry, isNew: boolean) => {
    const saved = PREVIEW ? { ...e, title: e.title.trim(), revision: e.revision + (isNew ? 0 : 1) } : await saveFutureEntry(supabase(), e, isNew), y = saved.month.slice(0, 4);
    put(y, [...(snap.byYear[y] ?? []).filter((x) => x.id !== saved.id), saved]);
    if (!isNew && e.month.slice(0, 4) !== year) put(year, (snap.byYear[year] ?? []).filter((x) => x.id !== saved.id));
    return saved;
  }, [year]);
  const resolved = useResolvedSources(entries ?? none, save);
  const forMonth = useCallback((m: string) => sortEntries((entries ?? []).filter((e) => e.month === m).map((e) => presentEntry(e, resolved))), [entries, resolved]);
  const remove = useCallback(async (id: string) => {
    const gone = (snap.byYear[year] ?? []).find((x) => x.id === id);
    if (!PREVIEW) await deleteFutureEntry(supabase(), id);
    put(year, (snap.byYear[year] ?? []).filter((x) => x.id !== id)); if (gone?.source) forgetFutureReference(gone.source);
  }, [year]);
  return { loaded: !!entries, error: s.error, status: s.status, entries: entries ?? none, marks: s.marks[year] ?? noMarks, forMonth, save, remove, retry: () => load(year, true) };
}

/** Reads the referenced records; when a source's date moved to another month the reference follows it (one quiet update). */
const resolvedCache = new Map<string, ResolvedSource>();
function useResolvedSources(entries: FutureEntry[], save: (e: FutureEntry, isNew: boolean) => Promise<FutureEntry>) {
  const [map, setMap] = useState<Map<string, ResolvedSource>>(() => new Map(PREVIEW ? previewResolved : resolvedCache));
  const sources = entries.filter((e) => e.source).map((e) => e.source!), key = sources.map(sourceKey).sort().join('|');
  useEffect(() => {
    if (!sources.length || PREVIEW) return; let live = true;
    resolveFutureSources(supabase(), sources).then((next) => {
      if (!live) return; for (const [k, v] of next) resolvedCache.set(k, v); setMap(next);
      for (const e of entries) {
        const r = e.source && next.get(sourceKey(e.source));
        if (r?.date && (monthKey(r.date) !== e.month || r.date !== e.date)) void save({ ...e, title: r.title, month: monthKey(r.date), date: r.date, endDate: r.endDate && r.endDate > r.date && r.endDate <= shiftDate(r.date, 366) ? r.endDate : null }, false).catch(() => undefined);
      }
    }, () => undefined);
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the referenced records, not array identity
  }, [key]);
  return map;
}

/* ---------- Muse Marks (AgendaData saveMark/removeMark) and the saved-styles library ---------- */
export async function saveMuseMark(mark: Omit<MuseMark, 'revision'> & { revision?: number }): Promise<string> {
  try {
    const saved: MuseMark = PREVIEW ? { ...mark, revision: (mark.revision ?? 0) + 1 } : await saveMark(supabase(), await userId(), mark);
    const year = saved.date.slice(0, 4), next = { ...snap.marks };
    for (const y of Object.keys(next)) next[y] = next[y]!.filter((m) => m.id !== saved.id);
    next[year] = [...(next[year] ?? []), saved];
    if (saved.endDate && saved.endDate.slice(0, 4) !== year) { const y2 = saved.endDate.slice(0, 4); next[y2] = [...(next[y2] ?? []), saved]; }
    emit({ marks: next }); return '';
  } catch (e) { return message(e, 'That Mark didn’t save.'); }
}
export async function removeMuseMark(id: string): Promise<string> {
  try {
    if (!PREVIEW) await deleteMark(supabase(), await userId(), id);
    const next = { ...snap.marks }; for (const y of Object.keys(next)) next[y] = next[y]!.filter((m) => m.id !== id);
    emit({ marks: next }); return '';
  } catch (e) { return message(e, 'That Mark wasn’t removed.'); }
}
export function useMarkLibrary() {
  const s = useSyncExternalStore(subscribe, () => snap);
  useEffect(() => { loadLibrary(); }, []);
  // Edits apply at once and save in order; a failed save restores the last saved library.
  const change = useCallback((c: LibraryChange) => {
    const before = snap.library, next = applyLibrary(before, c); if (next === before) return;
    emit({ library: next }); if (PREVIEW) return;
    libraryQueue = libraryQueue.then(async () => {
      try { const saved = await saveLibrary(supabase(), await userId(), snap.library, snap.libraryRevision); emit({ library: saved.library, libraryRevision: saved.revision }); }
      catch (e) { emit({ library: before, status: message(e, 'Your saved styles didn’t save.') }); }
    });
  }, []);
  return { library: s.library, changeLibrary: change };
}
export type { FutureSource };
