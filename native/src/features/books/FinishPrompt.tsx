// Finish Book, opened automatically when a sitting or a logged session reaches the last page — the web's
// setFinishing({reason:'last-page'}) in components/whimsy/Bookshelf.tsx (saveFinished and the session save). Mounted once
// for the whole app, so it opens wherever the page was reached: Books, a book's page, the Today card or the Live Activity.
import React, { useState, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';
import { shareableReads } from '@/lib/books/finish-card';
import { ShareBookCard } from './share/ShareBookCard';
import { saveReadingPlan } from '@/lib/books/finish';
import { supabase } from '@native/lib/supabase';
import { useToday } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { FinishBook, type FinishContext } from './FinishBook';
import { cachedWhimsy, loadBooks, useBooks } from './shared';

type Prompt = { bookId: string; context: FinishContext } | null;
let prompt: Prompt = null;
let shareId: string | null = null;
const listeners = new Set<() => void>();
const set = (p: Prompt) => { prompt = p; listeners.forEach((l) => l()); };
const setShare = (id: string | null) => { shareId = id; listeners.forEach((l) => l()); };

/** Opens Finish Book for a book that just reached its last page (unless it is already finished). */
export function promptFinish(bookId: string, context: FinishContext = 'last-page') { set({ bookId, context }); }

export function FinishPrompt() {
  const p = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => prompt);
  const share = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => shareId);
  const { records } = useBooks(), profile = useProfile(), today = useToday();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const book = p ? records?.books.find((b) => b.id === p.bookId) : undefined;
  const shared = share ? records?.books.find((b) => b.id === share) : undefined;
  if (shared && records) return <ShareBookCard book={shared} sessions={records.sessions} today={today} onClose={() => setShare(null)} />;
  if (!p || !book || book.status === 'finished' || !records) return null;
  const close = () => { setError(''); set(null); };
  return <FinishBook book={book} today={today} timeZone={profile.timeZone} busy={busy} error={error} context={p.context} sessions={records.sessions} onClose={close}
    onSave={({ plan }) => { if (busy) return; setBusy(true); setError('');
      void saveReadingPlan(supabase(), { book, plan, sessions: records.sessions, timeZone: profile.timeZone, today })
        .then(() => loadBooks(true)).then(() => { close(); const fresh = cachedWhimsy();
          // Production's "Finished “…”. Share it" message after a finish.
          const done = fresh?.books.find((b) => b.id === book.id) ?? book;
          if (done.status === 'finished' && shareableReads(done).length) Alert.alert(`Finished “${book.title}”.`, undefined, [{ text: 'Done', style: 'cancel' }, { text: 'Share it', onPress: () => setShare(book.id) }]); })
        .catch((e: unknown) => { const m = (e as { message?: unknown } | null)?.message; setError(typeof m === 'string' && m ? m : 'That read didn’t save. Nothing was changed.'); })
        .finally(() => setBusy(false)); }} />;
}
