import { useCallback, useEffect, useState } from 'react';
import { deleteWhimsyRecord, saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { readQuestPreference, saveQuestPreference, type SavedQuestPreference } from '@/lib/whimsy/quest-preferences';
import { defaultQuestPreference, type QuestPreference } from '@/lib/whimsy/side-quests';
import type { QuestCompletion, QuestWeek } from '@/lib/whimsy/models';
import { PREVIEW } from '@native/data/preview';
import { currentProfile } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { loadBooks, patchWhimsy, useBooks } from '@native/features/books/shared';

/**
 * Weekly Side Quests, where the web keeps them: the week and its completions are `questWeeks` and
 * `questCompletions` Whimsy records (shared Whimsy cache); the draw preference is its own revisioned row
 * (lib/whimsy/quest-preferences). Preview keeps every write in memory.
 */
let previewPreference: SavedQuestPreference = { ...defaultQuestPreference, revision: 0 };
export function useSideQuests() {
  const books = useBooks();
  const [preference, setPreference] = useState<SavedQuestPreference>({ ...defaultQuestPreference, revision: 0 });
  const [preferenceLoaded, setPreferenceLoaded] = useState(false), [preferenceError, setPreferenceError] = useState('');
  const loadPreference = useCallback(async () => {
    setPreferenceLoaded(false); setPreferenceError('');
    try { setPreference(PREVIEW ? previewPreference : await readQuestPreference(supabase())); setPreferenceLoaded(true); }
    catch (e) { setPreferenceError(e instanceof Error ? e.message : 'Draw preferences could not load.'); }
  }, []);
  useEffect(() => { void loadBooks(); void loadPreference(); }, [loadPreference]);
  useEffect(() => { if (PREVIEW && books.records && !seeded) { seeded = true; patchWhimsy((r) => ({ ...r, questWeeks: r.questWeeks.length ? r.questWeeks : previewWeeks(), questCompletions: r.questCompletions.length ? r.questCompletions : previewCompletions() })); } }, [books.records]);
  return { records: books.records, loaded: !!books.records, error: books.error, retry: () => loadBooks(true), preference, setPreference, preferenceLoaded, preferenceError, loadPreference };
}
let seeded = false;
export const uuid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));

export async function savePreference(value: QuestPreference, expectedRevision: number, commandId: string): Promise<SavedQuestPreference> {
  if (PREVIEW) { previewPreference = { ...value, revision: expectedRevision + 1 }; return previewPreference; }
  return saveQuestPreference(supabase(), value, expectedRevision, commandId);
}
export async function saveWeek(next: QuestWeek, expectedRevision: number, commandId: string): Promise<QuestWeek> {
  if (PREVIEW) {
    const now = new Date().toISOString();
    const full = { ...next, userId: currentProfile().id, createdAt: next.createdAt || now, updatedAt: now, revision: expectedRevision + 1 } as QuestWeek;
    patchWhimsy((r) => ({ ...r, questWeeks: [...r.questWeeks.filter((w) => w.id !== next.id), full] })); return full;
  }
  const { userId: _u, revision: _r, createdAt: _c, updatedAt: _d, ...record } = next;
  const saved = await saveWhimsyRecord(supabase(), 'questWeeks', { expectedRevision, commandId, record: record as never });
  void loadBooks(true); return saved as QuestWeek;
}
export async function addCompletion(record: Omit<QuestCompletion, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>, commandId: string) {
  if (PREVIEW) { const now = new Date().toISOString(); patchWhimsy((r) => ({ ...r, questCompletions: [...r.questCompletions, { ...record, userId: currentProfile().id, createdAt: now, updatedAt: now, revision: 1 } as QuestCompletion] })); return; }
  await saveWhimsyRecord(supabase(), 'questCompletions', { expectedRevision: 0, commandId, record: record as never }); await loadBooks(true);
}
export async function removeCompletion(existing: QuestCompletion, commandId: string) {
  if (PREVIEW) { patchWhimsy((r) => ({ ...r, questCompletions: r.questCompletions.filter((c) => c.id !== existing.id) })); return; }
  await deleteWhimsyRecord(supabase(), 'questCompletions', existing.id, existing.revision, commandId); await loadBooks(true);
}

// ---------- Preview: two earlier sealed weeks, so Earlier adventures has history. This week starts fresh. ----------
const monday = (weeksAgo: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - weeksAgo * 7); return d.toISOString().slice(0, 10); };
const ref = (id: string) => ({ contentId: id, version: 1 });
function previewWeeks(): QuestWeek[] {
  const base = { userId: 'preview', revision: 1, createdAt: '', updatedAt: '', timeZone: 'UTC', revealedIds: [], chosenSlots: [] };
  return [
    { ...base, id: 'qw000001-0000-4000-8000-000000000001', weekStart: monday(1), draws: ['quest-build-a-blanket-nest', 'quest-take-the-unfamiliar-turn', 'quest-write-a-six-line-scene', 'quest-the-specific-thank-you', 'quest-the-dramatic-errand', 'quest-the-good-mug-ceremony'].map(ref), selectedIds: ['quest-build-a-blanket-nest', 'quest-write-a-six-line-scene', 'quest-the-dramatic-errand'], committedAt: new Date(Date.now() - 9 * 864e5).toISOString(), swaps: [] },
    { ...base, id: 'qw000002-0000-4000-8000-000000000002', weekStart: monday(2), draws: ['quest-the-mystery-shelf', 'quest-ask-a-better-question', 'quest-invent-a-book-cover', 'quest-official-snack-judging', 'quest-window-weather-watch', 'quest-one-color-collage', 'quest-the-ridiculous-hat-walk'].map(ref), selectedIds: ['quest-ask-a-better-question', 'quest-the-ridiculous-hat-walk', 'quest-window-weather-watch'], committedAt: new Date(Date.now() - 16 * 864e5).toISOString(), swaps: [{ from: 'quest-official-snack-judging', to: ref('quest-the-ridiculous-hat-walk'), at: new Date(Date.now() - 14 * 864e5).toISOString() }] },
  ];
}
function previewCompletions(): QuestCompletion[] {
  const base = { userId: 'preview', revision: 1, createdAt: '', updatedAt: '', timeZone: 'UTC' };
  return [
    { ...base, id: 'qc000001-0000-4000-8000-000000000001', date: monday(1), weekId: 'qw000001-0000-4000-8000-000000000001', quest: ref('quest-build-a-blanket-nest'), category: 'Cozy', completedAt: new Date(Date.now() - 8 * 864e5).toISOString() },
    { ...base, id: 'qc000002-0000-4000-8000-000000000002', date: monday(1), weekId: 'qw000001-0000-4000-8000-000000000001', quest: ref('quest-write-a-six-line-scene'), category: 'Creative', completedAt: new Date(Date.now() - 7 * 864e5).toISOString() },
    { ...base, id: 'qc000003-0000-4000-8000-000000000003', date: monday(2), weekId: 'qw000002-0000-4000-8000-000000000002', quest: ref('quest-ask-a-better-question'), category: 'Social', completedAt: new Date(Date.now() - 15 * 864e5).toISOString() },
  ];
}
