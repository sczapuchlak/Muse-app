import { useEffect } from 'react';
import { deleteWhimsyRecord, saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { assignFortuneOnce } from '@/lib/whimsy/connected';
import type { FortuneAssignment, SavedDiscovery } from '@/lib/whimsy/models';
import { PREVIEW } from '@native/data/preview';
import { currentProfile } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { loadBooks, patchWhimsy, useBooks } from '@native/features/books/shared';

/**
 * Fortunes & Nonsense reads and writes where the web does: draws are `fortunes` Whimsy records and keepsakes are
 * `saved` records (lib/whimsy/persistence), both in the shared Whimsy cache. The daily cookie goes through
 * assignFortuneOnce, so one cookie a day stays one cookie a day. Preview keeps every write in memory.
 */
export function useFortunes() {
  const books = useBooks();
  useEffect(() => { void loadBooks(); }, []);
  useEffect(() => { if (PREVIEW && books.records && !seeded) { seeded = true; patchWhimsy((r) => ({ ...r, fortunes: r.fortunes.length ? r.fortunes : previewDraws(), saved: r.saved.length ? r.saved : previewSaved() })); } }, [books.records]);
  return { records: books.records, loaded: !!books.records, error: books.error, retry: () => loadBooks(true) };
}
let seeded = false;
export const uuid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
const owned = (revision: number) => ({ userId: currentProfile().id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revision });

type Draw = Omit<FortuneAssignment, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>;
type Keep = Omit<SavedDiscovery, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>;

/** One draw. The daily cookie is assigned once per local day; every other draw is its own slot. */
export async function openDraw(record: Draw, commandId: string, daily: boolean, existing: FortuneAssignment[]): Promise<FortuneAssignment> {
  if (PREVIEW) {
    const prior = daily ? existing.find((f) => f.date === record.date && f.kind === record.kind && (!f.slot || f.slot === 'daily')) : undefined;
    if (prior) return prior;
    const full = { ...owned(1), ...record } as FortuneAssignment; patchWhimsy((r) => ({ ...r, fortunes: [...r.fortunes, full] })); return full;
  }
  const out = daily ? await assignFortuneOnce(supabase(), record as never, commandId) : await saveWhimsyRecord(supabase(), 'fortunes', { record: record as never, expectedRevision: 0, commandId });
  await loadBooks(true); return out as FortuneAssignment;
}
export async function keepDiscovery(record: Keep, expectedRevision: number, commandId: string) {
  if (PREVIEW) { const full = { ...owned(expectedRevision + 1), ...record } as SavedDiscovery; patchWhimsy((r) => ({ ...r, saved: [...r.saved.filter((s) => s.id !== record.id), full] })); return; }
  await saveWhimsyRecord(supabase(), 'saved', { record: record as never, expectedRevision, commandId }); await loadBooks(true);
}
export async function removeDiscovery(item: SavedDiscovery) {
  if (PREVIEW) { patchWhimsy((r) => ({ ...r, saved: r.saved.filter((s) => s.id !== item.id) })); return; }
  await deleteWhimsyRecord(supabase(), 'saved', item.id, item.revision, uuid()); await loadBooks(true);
}
export async function setFortuneWidget(enabled: boolean, prior: { id: string; revision: number } | undefined, commandId: string) {
  const record = { id: prior?.id ?? uuid(), experience: 'fortunes' as const, enabled };
  if (PREVIEW) { patchWhimsy((r) => ({ ...r, widgets: [...r.widgets.filter((w) => w.experience !== 'fortunes'), { ...owned((prior?.revision ?? 0) + 1), ...record } as never] })); return; }
  await saveWhimsyRecord(supabase(), 'widgets', { record: record as never, expectedRevision: prior?.revision ?? 0, commandId }); await loadBooks(true);
}

// ---------- Preview ----------
const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const at = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
const base = (n: number) => ({ userId: 'preview', timeZone: 'UTC', revision: 1, createdAt: at(n), updatedAt: at(n), date: day(n) });
function previewDraws(): FortuneAssignment[] {
  return [
    { ...base(9), id: 'fa000001-0000-4000-8000-000000000001', kind: 'cookie', content: { contentId: 'fortune-cookie-001', version: 1 }, shownAt: at(9), slot: 'daily', category: 'Cosmic Encouragement' },
    { ...base(5), id: 'fa000002-0000-4000-8000-000000000002', kind: 'oracle', content: { contentId: 'fortune-oracle-001', version: 1 }, shownAt: at(5), slot: 'p1', category: 'Affirmative' },
    { ...base(3), id: 'fa000003-0000-4000-8000-000000000003', kind: 'prophecy', content: { contentId: 'fortune-prophecy-001', version: 1 }, shownAt: at(3), slot: 'p2', category: 'Romance' },
    { ...base(2), id: 'fa000004-0000-4000-8000-000000000004', kind: 'curiosity', content: { contentId: 'fortune-curiosity-001', version: 1 }, shownAt: at(2), slot: 'p3', category: 'Scientific Oddities' },
  ];
}
function previewSaved(): SavedDiscovery[] {
  return [
    { ...base(9), id: 'sd000001-0000-4000-8000-000000000001', assignmentId: 'fa000001-0000-4000-8000-000000000001', savedAt: at(9), note: 'Taped this to the fridge.', category: 'Cosmic Encouragement', snapshot: { title: 'Cosmic Encouragement', body: 'You have survived every awkward introduction so far. Your record is impeccable.' } },
    { ...base(5), id: 'sd000002-0000-4000-8000-000000000002', assignmentId: 'fa000002-0000-4000-8000-000000000002', savedAt: at(5), question: 'Should I sign up for the pottery class?', note: '', category: 'Affirmative', snapshot: { title: 'Affirmative', body: 'The stars say yes. Try not to make it weird.' } },
    { ...base(3), id: 'sd000003-0000-4000-8000-000000000003', assignmentId: 'fa000003-0000-4000-8000-000000000003', savedAt: at(3), note: '', category: 'Romance', snapshot: { title: 'Romance', body: 'A compliment arrives when you least expect to be noticed.' } },
    { ...base(2), id: 'sd000004-0000-4000-8000-000000000004', assignmentId: 'fa000004-0000-4000-8000-000000000004', savedAt: at(2), note: '', category: 'Scientific Oddities', snapshot: { title: 'A day longer than a year', body: 'Venus rotates so slowly that one spin takes 243 Earth days, longer than its 225-Earth-day orbit around the Sun.', sourceUrl: 'https://science.nasa.gov/venus/venus-facts/' } },
  ];
}
