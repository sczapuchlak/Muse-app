import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { loadJournal, type JournalState } from '@/lib/journal/persistence';
import type { Conversation } from '@/lib/journal/model';
import { supabase } from '@native/lib/supabase';
import { currentProfile } from '@native/data/stores';

/**
 * Journal metadata cache for the phone (messages load per entry). Same reads as the web's Journal
 * (lib/journal/persistence.ts); every write goes through that module too, so nothing is duplicated.
 */
type View = { state: JournalState | null; loading: boolean; error: string };
let view: View = { state: null, loading: false, error: '' };
let owner = '';
const listeners = new Set<() => void>();
const publish = (next: Partial<View>) => { view = { ...view, ...next }; for (const l of listeners) l(); };

export async function loadJournalCache(force = false) {
  const { id } = currentProfile();
  if (owner !== id) { owner = id; view = { state: null, loading: false, error: '' }; }
  if (view.loading || (view.state && !force)) return;
  publish({ loading: true, error: '' });
  try { publish({ state: await loadJournal(supabase(), id), loading: false }); }
  catch { publish({ loading: false, error: 'Your journal could not load. Check your connection and try again.' }); }
}
/** Keep one entry current after a write, without reloading the whole archive. */
export function putConversation(c: Conversation) {
  if (!view.state) return;
  const list = view.state.conversations.some((x) => x.id === c.id) ? view.state.conversations.map((x) => (x.id === c.id ? c : x)) : [c, ...view.state.conversations];
  publish({ state: { ...view.state, conversations: list } });
}
export function dropConversation(id: string) {
  if (view.state) publish({ state: { ...view.state, conversations: view.state.conversations.filter((x) => x.id !== id) } });
}
export function useJournal() {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => view);
  useEffect(() => {
    void loadJournalCache();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void loadJournalCache(true); });
    return () => sub.remove();
  }, []);
  return v;
}
