import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { deleteWhimsyRecord, saveWhimsyRecord } from '@/lib/whimsy/persistence';
import type { DreamEntry } from '@/lib/whimsy/models';
import { assignDreamSeries, createDreamSeries, createDreamSymbol, emptyDreamExtras, readDreamExtras, removeDreamSeries, saveDreamMeaning, type DreamExtras } from '@/lib/whimsy/dream-persistence';
import { dreamSymbols, type DreamSymbol } from '@/lib/whimsy/dreams';
import { PREVIEW } from '@native/data/preview';
import { sampleMode } from '@native/data/previewMode';
import { currentProfile } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { loadBooks, patchWhimsy, useBooks } from '@native/features/books/shared';

/**
 * Dreamscapes' data where the web keeps it: dreams are Whimsy records (the shared Whimsy cache); custom symbols,
 * personal meanings, series and series links are Dreamscapes' own tables (lib/whimsy/dream-persistence). Preview keeps
 * every write in memory.
 */
type State = { extras: DreamExtras; ready: boolean; error: string };
let state: State = { extras: emptyDreamExtras, ready: false, error: '' };
const subs = new Set<() => void>();
const set = (n: Partial<State>) => { state = { ...state, ...n }; for (const s of subs) s(); };
let loading = false, seeded = false;
const uid = () => currentProfile().id;

export async function reloadDreamExtras() {
  if (loading) return; loading = true;
  try { set({ extras: PREVIEW ? (state.ready ? state.extras : previewExtras()) : await readDreamExtras(supabase(), uid()), ready: true, error: '' }); }
  catch (e) { set({ ready: false, error: e instanceof Error ? e.message : 'Dream details could not load.' }); }
  finally { loading = false; }
}
export function useDreams() {
  const books = useBooks();
  const s = useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => state);
  useEffect(() => { void reloadDreamExtras(); const sub = AppState.addEventListener('change', (x) => { if (x === 'active') void reloadDreamExtras(); }); return () => sub.remove(); }, []);
  useEffect(() => { if (PREVIEW && books.records && !seeded) { seeded = true; patchWhimsy((r) => ({ ...r, dreams: sampleMode === 'empty' ? r.dreams : previewDreams() })); } }, [books.records]);
  const retry = useCallback(async () => { await loadBooks(true); await reloadDreamExtras(); }, []);
  const dreams = books.records?.dreams ?? [];
  const custom: DreamSymbol[] = s.extras.custom.map((x) => ({ id: x.id, name: x.name, category: 'Your symbols', description: 'Your own dream symbol.', aliases: [], associations: [], context: '', question: '', version: 1, source: 'Personal', provider: 'personal' as const, interpretations: [] }));
  const symbols = [...dreamSymbols, ...custom];
  const symbolName = (id: string) => symbols.find((x) => x.id === id)?.name ?? 'Unavailable symbol';
  const seriesOf = (dreamId: string) => s.extras.links.find((l) => l.dream_id === dreamId)?.series_id ?? '';
  return { dreams, records: books.records, loaded: !!books.records, recordsError: books.error, extras: s.extras, extrasReady: s.ready, extrasError: s.error, retry, symbols, custom, symbolName, seriesOf };
}

const owned = () => ({ userId: uid(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
type DreamDraft = Omit<DreamEntry, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>;
export async function saveDream(record: DreamDraft, expectedRevision: number, commandId: string) {
  if (PREVIEW) { const full = { ...owned(), ...record, revision: expectedRevision + 1 } as DreamEntry; patchWhimsy((r) => ({ ...r, dreams: [full, ...r.dreams.filter((x) => x.id !== record.id)] })); return; }
  await saveWhimsyRecord(supabase(), 'dreams', { record: record as never, expectedRevision, commandId });
}
export async function deleteDream(entry: DreamEntry, commandId: string) {
  if (PREVIEW) { patchWhimsy((r) => ({ ...r, dreams: r.dreams.filter((x) => x.id !== entry.id) })); set({ extras: { ...state.extras, links: state.extras.links.filter((l) => l.dream_id !== entry.id) } }); return; }
  await deleteWhimsyRecord(supabase(), 'dreams', entry.id, entry.revision, commandId);
}
export async function setDreamSeries(dreamId: string, seriesId: string) {
  if (PREVIEW) { const links = state.extras.links.filter((l) => l.dream_id !== dreamId); set({ extras: { ...state.extras, links: seriesId ? [...links, { user_id: uid(), dream_id: dreamId, series_id: seriesId, linked_at: new Date().toISOString() }] : links } }); return; }
  await assignDreamSeries(supabase(), uid(), dreamId, seriesId || null);
}
export async function addSymbol(id: string, name: string) {
  if (PREVIEW) { set({ extras: { ...state.extras, custom: [...state.extras.custom, { id, user_id: uid(), name: name.trim(), created_at: new Date().toISOString() }] } }); return; }
  await createDreamSymbol(supabase(), uid(), id, name);
}
export async function addSeries(id: string, name: string) {
  if (PREVIEW) { const now = new Date().toISOString(); set({ extras: { ...state.extras, series: [...state.extras.series, { id, user_id: uid(), name: name.trim(), revision: 1, created_at: now, updated_at: now }] } }); return; }
  await createDreamSeries(supabase(), uid(), id, name);
}
export async function deleteSeries(id: string) {
  if (PREVIEW) { set({ extras: { ...state.extras, series: state.extras.series.filter((x) => x.id !== id), links: state.extras.links.filter((l) => l.series_id !== id) } }); return; }
  await removeDreamSeries(supabase(), uid(), id);
}
export async function saveMeaning(symbolId: string, meaning: string, expectedRevision: number) {
  const saved = PREVIEW ? { user_id: uid(), symbol_id: symbolId, meaning, revision: expectedRevision + 1, updated_at: new Date().toISOString() } : await saveDreamMeaning(supabase(), uid(), symbolId, meaning, expectedRevision);
  set({ extras: { ...state.extras, meanings: [...state.extras.meanings.filter((m) => m.symbol_id !== symbolId), saved] } });
}

// ---------- Preview ----------
const P = (n: number) => `d0000000-0000-4000-8000-00000000000${n}`;
function previewExtras(): DreamExtras {
  const now = new Date().toISOString();
  return { custom: [{ id: 'c0000000-0000-4000-8000-000000000001', user_id: 'preview', name: 'Grandma’s blue kitchen', created_at: now }], meanings: [{ user_id: 'preview', symbol_id: 'dream-house', meaning: 'Houses are always me: the rooms I haven’t opened yet.', revision: 1, updated_at: now }],
    series: [{ id: 's0000000-0000-4000-8000-000000000001', user_id: 'preview', name: 'The house with extra rooms', revision: 1, created_at: now, updated_at: now }],
    links: [P(1), P(4)].map((dream_id) => ({ user_id: 'preview', dream_id, series_id: 's0000000-0000-4000-8000-000000000001', linked_at: now })) };
}
function previewDreams(): DreamEntry[] {
  const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const base = (n: number, d: number) => ({ id: P(n), userId: 'preview', date: day(d), timeZone: 'UTC', loggedAt: new Date(Date.now() - d * 864e5).toISOString(), revision: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  return [
    { ...base(1, 1), title: 'The house with a door I’d never seen', text: 'I was back in my childhood house, but the hallway kept going. There was a blue door at the end and behind it a whole floor of rooms full of plants and morning light. I knew I had always owned them.', symbolIds: ['dream-house', 'dream-key', 'dream-forest'], emotions: ['emotion-peaceful', 'emotion-nostalgic'], interpretation: 'More room in my life than I let myself use.', classifications: ['Vivid', 'Recurring'], overallFeeling: 'Calm', intensity: 4, people: [], places: ['Childhood house'], themes: ['discovery'], tags: ['home'], notes: '' },
    { ...base(2, 3), title: '', text: 'Flying low over the ocean at night, the water glowing where my hands touched it. I realised I was dreaming and went higher, towards the moon.', symbolIds: ['dream-flying', 'dream-ocean'], emotions: ['emotion-joyful', 'emotion-hopeful'], interpretation: '', classifications: ['Lucid'], overallFeeling: 'Free', intensity: 5, notes: '' },
    { ...base(3, 9), title: 'Missed train', text: 'Running for a train that kept leaving the platform. My phone wouldn’t unlock to show the ticket.', symbolIds: ['dream-train', 'dream-phone', 'dream-running'], emotions: ['emotion-anxious', 'emotion-frustrated'], interpretation: '', classifications: ['Nightmare'], overallFeeling: 'Rushed', intensity: 3, notes: 'Before the big presentation.' },
    { ...base(4, 34), title: 'The extra rooms again', text: 'The house again. This time the blue door was open and Grandma was in a kitchen I don’t remember, making tea.', symbolIds: ['dream-house', 'dream-family-member', 'c0000000-0000-4000-8000-000000000001'], emotions: ['emotion-nostalgic', 'emotion-calm'], interpretation: '', classifications: ['Recurring'], intensity: 3, notes: '' },
  ] as DreamEntry[];
}
