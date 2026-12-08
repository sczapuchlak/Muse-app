import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { saveWhimsyRecord } from '@/lib/whimsy/persistence';
import type { PersonalCardMeaning, TarotReading } from '@/lib/whimsy/models';
import { appendTarotFollowup, readTarotExtras, saveDailyDraw, saveReversals, type TarotDailyDraw, type TarotFollowup } from '@/lib/whimsy/tarot-persistence';
import { tarotDeck, type TarotOrientation } from '@/lib/whimsy/tarot';
import { PREVIEW } from '@native/data/preview';
import { currentProfile } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { loadBooks, patchWhimsy, useBooks } from '@native/features/books/shared';

/**
 * Tarot's data, read where the web reads it: saved readings and personal meanings are Whimsy records (the shared
 * Whimsy cache), and the daily draw, the reversals preference and follow-ups are Tarot's own tables
 * (lib/whimsy/tarot-persistence). In preview every write lands in memory.
 */
export type Extras = { daily: TarotDailyDraw[]; includeReversed: boolean; followups: TarotFollowup[] };
type State = { extras: Extras; ready: boolean; error: string };
let state: State = { extras: { daily: [], includeReversed: false, followups: [] }, ready: false, error: '' };
const subs = new Set<() => void>();
const set = (n: Partial<State>) => { state = { ...state, ...n }; for (const s of subs) s(); };
let loading = false;

export async function reloadExtras() {
  if (loading) return; loading = true;
  try { set({ extras: PREVIEW ? (state.ready ? state.extras : previewExtras()) : await readTarotExtras(supabase(), currentProfile().id), ready: true, error: '' }); }
  catch (e) { set({ ready: false, error: e instanceof Error ? e.message : 'Your Tarot records could not load.' }); }
  finally { loading = false; }
}
export function useTarot() {
  const books = useBooks();
  const s = useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => state);
  useEffect(() => { void reloadExtras(); const sub = AppState.addEventListener('change', (x) => { if (x === 'active') void reloadExtras(); }); return () => sub.remove(); }, []);
  useEffect(() => { if (PREVIEW && books.records && !seeded) { seeded = true; patchWhimsy((r) => ({ ...r, tarot: r.tarot.length ? r.tarot : previewReadings() })); } }, [books.records]);
  const retry = useCallback(async () => { await loadBooks(true); await reloadExtras(); }, []);
  return { readings: books.records?.tarot ?? [], meanings: books.records?.meanings ?? [], loaded: !!books.records, recordsError: books.error, extras: s.extras, extrasReady: s.ready, extrasError: s.error, retry };
}
let seeded = false;

const owned = () => ({ userId: currentProfile().id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revision: 1 });
type ReadingDraft = Omit<TarotReading, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>;
export async function saveReading(record: ReadingDraft, expectedRevision: number, commandId: string) {
  if (PREVIEW) { const full = { ...owned(), ...record, revision: expectedRevision + 1 } as TarotReading; patchWhimsy((r) => ({ ...r, tarot: [full, ...r.tarot.filter((x) => x.id !== record.id)] })); return; }
  await saveWhimsyRecord(supabase(), 'tarot', { expectedRevision, commandId, record: record as never });
  await loadBooks(true);
}
export async function saveMeaning(record: Omit<PersonalCardMeaning, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>, expectedRevision: number) {
  if (PREVIEW) { const full = { ...owned(), ...record, revision: expectedRevision + 1 } as PersonalCardMeaning; patchWhimsy((r) => ({ ...r, meanings: [full, ...r.meanings.filter((x) => x.id !== record.id)] })); return; }
  await saveWhimsyRecord(supabase(), 'meanings', { expectedRevision, commandId: uuid(), record: record as never });
  await loadBooks(true);
}
export async function saveDaily(date: string, timeZone: string, cardId: string, orientation: TarotOrientation) {
  const saved: TarotDailyDraw = PREVIEW ? { user_id: currentProfile().id, activity_date: date, time_zone: timeZone, deck_id: tarotDeck.id, card_id: cardId, card_version: 1, orientation, drawn_at: new Date().toISOString() } as TarotDailyDraw
    : await saveDailyDraw(supabase(), currentProfile().id, date, timeZone, cardId, orientation);
  set({ extras: { ...state.extras, daily: [saved, ...state.extras.daily.filter((d) => d.activity_date !== date)] } });
  return saved;
}
export async function setReversals(value: boolean) {
  const out = PREVIEW ? value : await saveReversals(supabase(), currentProfile().id, value);
  set({ extras: { ...state.extras, includeReversed: out } });
  return out;
}
export async function addFollowup(readingId: string, text: string, id: string) {
  const saved: TarotFollowup = PREVIEW ? { id, user_id: currentProfile().id, reading_id: readingId, text: text.trim(), created_at: new Date().toISOString() } : await appendTarotFollowup(supabase(), currentProfile().id, readingId, text, id);
  set({ extras: { ...state.extras, followups: [...state.extras.followups.filter((f) => f.id !== saved.id), saved].sort((a, b) => a.created_at.localeCompare(b.created_at)) } });
}
export const uuid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));

// ---------- Preview ----------
function previewExtras(): Extras {
  return { daily: [], includeReversed: true, followups: [{ id: 'fu1', user_id: 'preview', reading_id: 'tr000001-0000-4000-8000-000000000001', text: 'Two weeks on: I did send the email. The Star was right about patience.', created_at: new Date(Date.now() - 3 * 864e5).toISOString() }] };
}
function previewReadings(): TarotReading[] {
  const day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const base = { userId: 'preview', timeZone: 'UTC', deckId: tarotDeck.id, revision: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  const c = (position: number, contentId: string, orientation: TarotOrientation = 'upright') => ({ position, card: { contentId, version: 1 }, orientation });
  return [
    { ...base, id: 'tr000001-0000-4000-8000-000000000001', date: day(16), readAt: new Date(Date.now() - 16 * 864e5).toISOString(), spreadId: 'situation-challenge-advice', question: 'What do I need to know about the new project?', reflection: 'The Star in the outcome felt like permission to be hopeful again. The Five of Wands is the team, all talking at once.', mood: 'hopeful', tags: ['work', 'new moon'],
      cards: [c(0, 'tarot-wands-05'), c(1, 'tarot-major-09', 'reversed'), c(2, 'tarot-major-17')] },
    { ...base, id: 'tr000002-0000-4000-8000-000000000002', date: day(4), readAt: new Date(Date.now() - 4 * 864e5).toISOString(), spreadId: 'daily', question: '', reflection: 'The High Priestess again. Trust the quiet.', mood: 'tender', tags: ['intuition'], cards: [c(0, 'tarot-major-02')] },
    { ...base, id: 'tr000003-0000-4000-8000-000000000003', date: day(1), readAt: new Date(Date.now() - 864e5).toISOString(), spreadId: 'daily', question: '', reflection: '', mood: '', tags: [], cards: [c(0, 'tarot-cups-03')] },
  ] as TarotReading[];
}
