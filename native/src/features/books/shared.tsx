// Shared Books pieces (data cache, covers, logging), split out of BooksScreen to break import cycles.
import { CoverImage } from '@native/components/CoverImage';
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState, FlatList, Image, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { readWhimsy, type WhimsyRecords } from '@/lib/whimsy/persistence';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { bookPosition } from '@/lib/whimsy/books';
import { BOOK_STATUS_LABEL, BOOK_STATUS_SHORT, BOOK_STATUS_ORDER } from '@/lib/books/status';
import { completionEvents, sessionSeconds } from '@/lib/whimsy/reading-stats';
import { validateRows } from '@/lib/books/completion';
import { saveReadingPlan } from '@/lib/books/finish';
import { BookEditor } from './BookEditor';
import { ModuleNav } from '@native/components/ModuleNav';
import { moduleTabs } from '@native/navigation/moduleTabs';
import { Linking } from 'react-native';
import { webOrigin } from '@native/lib/supabase';
import { IconButton } from '@native/components/Controls';
import { Screen, Section } from '@native/components/Screen';
import { MuseModal } from '@native/components/MuseModal';
import { FinishBook } from './FinishBook';
import { promptFinish } from './FinishPrompt';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { useTheme } from '@native/theme/ThemeProvider';
import { Button, Chip, Field, Progress, Row, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { useToday, monthDay } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { currentProfile } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { layout, radius } from '@native/theme/tokens';
import { useInk } from '@native/theme/ink';
import { PREVIEW } from '@native/data/preview';
import { replaceSampleWhimsy } from '@native/data/sampleBackend';
type View_ = { records: WhimsyRecords | null; loading: boolean; error: string };
let cache: View_ = { records: null, loading: false, error: '' };
let owner = '';
let booksLoadedAt = 0;
const listeners = new Set<() => void>();
const publish = (n: Partial<View_>) => { cache = { ...cache, ...n }; for (const l of listeners) l(); };
export async function loadBooks(force = false) {
  const { id } = currentProfile();
  if (owner !== id) { owner = id; cache = { records: null, loading: false, error: '' }; }
  if (cache.loading || (cache.records && !force)) return;
  publish({ loading: true, error: '' });
  // Sample mode reads the same isolated local backend as every other screen (supabase() is that adapter in sample
  // mode), so Books settings saved there, such as the Daily Edit Bookshelf switch, are what the next read returns.
  try { const records=await readWhimsy(supabase()); if(owner!==id || currentProfile().id!==id)return; publish({ records, loading: false }); booksLoadedAt = Date.now(); }
  catch { if(owner===id && currentProfile().id===id)publish({ loading: false, error: 'Your books could not load. Check your connection and try again.' }); }
}
/** The records already in memory for this account, if any (no network). */
export const cachedWhimsy = () => (owner === currentProfile().id ? cache.records : null);
/** Refresh only when the loaded records are older than five minutes. */
export const refreshBooksIfStale = () => { if (Date.now() - booksLoadedAt > 5 * 60_000) void loadBooks(true); };
/** Apply a local change to the shared Whimsy records (preview writes, and optimistic updates before a reload). */
export function patchWhimsy(fn: (r: WhimsyRecords) => WhimsyRecords) {
  if (!cache.records) return;
  const records = fn(cache.records);
  if (PREVIEW) replaceSampleWhimsy(supabase(), records);
  publish({ records });
}
export function useBooks() {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => cache);
  useEffect(() => { void loadBooks(); const s = AppState.addEventListener('change', (x) => { if (x === 'active' && Date.now() - booksLoadedAt > 5 * 60_000) void loadBooks(true); }); return () => s.remove(); }, []);
  return v;
}
/** Where the reader is: worked out from the book and its sessions, like the web (lib/whimsy/books bookPosition). */
export const progressOf = (b: Book, sessions: readonly ReadingSession[]) => { const at = bookPosition(b, sessions as ReadingSession[]); return b.totalPages && at ? Math.min(1, at / b.totalPages) : 0; };

export function Cover({ book, size = 48 }: { book: Book; size?: number }) {
  const ink = useInk();
  return <CoverImage uri={book.coverUrl} style={{ width: size, height: size * 1.5, borderRadius: 4 }}
    fallback={<View style={{ width: size, height: size * 1.5, borderRadius: 4, backgroundColor: ink.fill, borderWidth: 1, borderColor: ink.line, alignItems: 'center', justifyContent: 'center', padding: 3 }}><Text variant="meta" numberOfLines={3} center style={{ fontSize: 9 }}>{book.title}</Text></View>} />;
}


export function LogSheet({ visible, book, sessions, onClose }: { visible: boolean; book: Book; sessions: readonly ReadingSession[]; onClose: () => void }) {
  const { theme } = useTheme();
  const profile = useProfile();
  const today = useToday();
  const [date, setDate] = useState(today);
  const [endPage, setEndPage] = useState('');
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [several, setSeveral] = useState(false);
  const start = bookPosition(book, sessions as ReadingSession[]);
  async function save() {
    const own = sessions.filter((s) => s.bookId === book.id && !s.reread);
    const { parsed, issues } = validateRows([{ key: 'row', date, startPage: '', endPage, minutes, notes: '' }], { totalPages: book.totalPages, today, firstStart: start, existing: own });
    const blocking = issues.find((i) => i.level === 'error');
    if (blocking || !parsed.length) { setError(blocking?.message ?? 'Enter the page you reached or the minutes you read.'); return; }
    setBusy(true); setError('');
    try {
      await saveReadingPlan(supabase(), { book, plan: { target: 'log', rows: parsed }, sessions, timeZone: profile.timeZone, today });
      await loadBooks(true);
      const reached = Number(endPage);
      setEndPage(''); setMinutes(''); onClose();
      // A session that reaches the last page opens Finish Book, as on the web (Bookshelf.tsx session save).
      if (book.status !== 'finished' && book.totalPages && endPage.trim() && reached >= book.totalPages) promptFinish(book.id, 'last-page');
    } catch (e) { setError(e instanceof Error ? e.message : 'Not saved. Nothing was changed.'); }
    finally { setBusy(false); }
  }
  if (visible && several) return <FinishBook book={book} today={today} timeZone={profile.timeZone} busy={busy} error={error} context="log" sessions={sessions} onClose={() => { setSeveral(false); setError(''); onClose(); }}
    onSave={({ plan }) => { if (busy) return; setBusy(true); setError('');
      void saveReadingPlan(supabase(), { book, plan, sessions, timeZone: profile.timeZone, today }).then(() => loadBooks(true)).then(() => { setSeveral(false); onClose(); })
        .catch((e: unknown) => { const m = (e as { message?: unknown } | null)?.message; setError(typeof m === 'string' && m ? m : 'Those sessions didn’t save. Nothing was changed.'); }).finally(() => setBusy(false)); }} />;
  return (
    <MuseModal visible={visible} title="Log reading" onClose={onClose} onDone={save} doneLabel={busy ? 'Saving…' : 'Save session'} doneDisabled={busy || (!endPage.trim() && !minutes.trim())}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <Text variant="meta" tone="muted">Starting from page {start}{book.totalPages ? ` of ${book.totalPages}` : ''}.</Text>
        <Pressable accessibilityRole="button" onPress={() => setSeveral(true)} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="plus" size={14} color={theme.c.primary} /><Text variant="meta" color={theme.c.primary}>Log several sessions at once</Text></Pressable>
      </View>
      <DateField label="Day" value={date} onChange={(d) => d && setDate(d)} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Reached page" keyboardType="number-pad" value={endPage} onChangeText={(t) => setEndPage(t.replace(/\D/g, ''))} /></View>
        <View style={{ flex: 1 }}><Field label="Minutes" keyboardType="number-pad" value={minutes} onChangeText={(t) => setMinutes(t.replace(/\D/g, ''))} /></View>
      </View>
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
    </MuseModal>
  );
}
