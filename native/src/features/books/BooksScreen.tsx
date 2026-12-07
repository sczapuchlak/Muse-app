import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState, FlatList, Image, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { readWhimsy, type WhimsyRecords } from '@/lib/whimsy/persistence';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { BOOK_STATUS_LABEL, BOOK_STATUS_SHORT, BOOK_STATUS_ORDER } from '@/lib/books/status';
import { completionEvents, sessionSeconds } from '@/lib/whimsy/reading-stats';
import { validateRows } from '@/lib/books/completion';
import { saveReadingPlan } from '@/lib/books/finish';
import { BookEditor } from './BookEditor';
import { IconButton } from '@native/components/Controls';
import { Screen, Section, Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, Progress, Row, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { useToday, monthDay } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { currentProfile } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { layout, radius } from '@native/theme/tokens';
import { useInk } from '@native/theme/ink';

/** Books, sessions and goals: the same Whimsy records the web's Books reads (lib/whimsy/persistence.ts). */
type View_ = { records: WhimsyRecords | null; loading: boolean; error: string };
let cache: View_ = { records: null, loading: false, error: '' };
let owner = '';
const listeners = new Set<() => void>();
const publish = (n: Partial<View_>) => { cache = { ...cache, ...n }; for (const l of listeners) l(); };
export async function loadBooks(force = false) {
  const { id } = currentProfile();
  if (owner !== id) { owner = id; cache = { records: null, loading: false, error: '' }; }
  if (cache.loading || (cache.records && !force)) return;
  publish({ loading: true, error: '' });
  try { publish({ records: await readWhimsy(supabase()), loading: false }); }
  catch { publish({ loading: false, error: 'Your books could not load. Check your connection and try again.' }); }
}
export function useBooks() {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => cache);
  useEffect(() => { void loadBooks(); const s = AppState.addEventListener('change', (x) => { if (x === 'active') void loadBooks(true); }); return () => s.remove(); }, []);
  return v;
}
const progressOf = (b: Book) => (b.totalPages && b.currentPage ? Math.min(1, b.currentPage / b.totalPages) : 0);

function Cover({ book, size = 48 }: { book: Book; size?: number }) {
  const ink = useInk();
  return book.coverUrl ? <Image source={{ uri: book.coverUrl }} style={{ width: size, height: size * 1.5, borderRadius: 4 }} accessibilityIgnoresInvertColors />
    : <View style={{ width: size, height: size * 1.5, borderRadius: 4, backgroundColor: ink.fill, borderWidth: 1, borderColor: ink.line, alignItems: 'center', justifyContent: 'center', padding: 3 }}><Text variant="meta" numberOfLines={3} center style={{ fontSize: 9 }}>{book.title}</Text></View>;
}

type Tab = 'home' | 'library';
export function BooksScreen() {
  const insets = useSafeAreaInsets();
  const today = useToday();
  const { records, loading, error } = useBooks();
  const [tab, setTab] = useState<Tab>('home');
  const [status, setStatus] = useState<Book['status'] | ''>('');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [archived, setArchived] = useState(false);
  const all = records?.books ?? [];
  const books = all.filter((b) => !b.archivedAt);
  const library = useMemo(() => (archived ? all.filter((b) => !!b.archivedAt) : books).filter((b) => (!status || b.status === status) && (!query.trim() || `${b.title} ${b.author ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))), [books, all, archived, status, query]);
  const reading = books.filter((b) => b.status === 'reading');
  const year = today.slice(0, 4);
  const finishedThisYear = completionEvents(books).filter((e) => e.completion.finishedOn.startsWith(year));
  const yearGoal = records?.goals.find((g) => g.period === 'year' && g.unit === 'books' && g.start <= today && today <= g.end);
  const header = (
    <View style={{ gap: 12, paddingBottom: 10 }}>
      {error ? <ErrorState message={error} onRetry={() => void loadBooks(true)} /> : null}
      {!records && loading ? <Loading label="Opening your shelves…" /> : null}
      {records && tab === 'home' ? (
        <>
          <Card>
            <Section title={`${year} in books`} detail={yearGoal ? `${finishedThisYear.length} of ${yearGoal.target} books` : `${finishedThisYear.length} finished`}>
              {yearGoal ? <Progress value={finishedThisYear.length / yearGoal.target} /> : null}
            </Section>
          </Card>
          <Section title="Currently reading">
            {reading.map((b) => (
              <Card key={b.id} onPress={() => router.push({ pathname: '/books/[id]', params: { id: b.id } })} accessibilityLabel={b.title}>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Cover book={b} size={44} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text variant="heading" numberOfLines={2}>{b.title}</Text>
                    {b.author ? <Text variant="meta" tone="muted">{b.author}</Text> : null}
                    {b.totalPages ? <><Progress value={progressOf(b)} /><Text variant="meta" tone="muted">Page {b.currentPage ?? 0} of {b.totalPages}</Text></> : null}
                  </View>
                </View>
              </Card>
            ))}
            {!reading.length ? <Card><Empty icon="bookshelf" title="Nothing on the go" detail="Start a book on Muse Web or pick one from your library." /></Card> : null}
          </Section>
          <Section title="Recently finished">
            <Card pad={10}>
              {finishedThisYear.slice(-5).reverse().map((e, i) => <View key={`${e.book.id}-${e.completion.id}`}>{i ? <Divider /> : null}<Row title={e.book.title} detail={`${monthDay(e.completion.finishedOn)}${e.completion.rating ? ` · ${e.completion.rating}★` : ''}${e.reread ? ' · reread' : ''}`} onPress={() => router.push({ pathname: '/books/[id]', params: { id: e.book.id } })} /></View>)}
              {!finishedThisYear.length ? <Text variant="meta" tone="muted">No finished books yet this year.</Text> : null}
            </Card>
          </Section>
        </>
      ) : null}
      {records && tab === 'library' ? (
        <>
          <Field placeholder="Search titles and authors" value={query} onChangeText={setQuery} clearButtonMode="while-editing" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip label={`All ${books.length}`} selected={!status} onPress={() => setStatus('')} />
            {BOOK_STATUS_ORDER.map((s) => <Chip key={s} label={`${BOOK_STATUS_SHORT[s]} ${books.filter((b) => b.status === s).length}`} selected={status === s} onPress={() => setStatus(s)} />)}
            {all.length > books.length ? <Chip label={`Archived ${all.length - books.length}`} selected={archived} onPress={() => setArchived(!archived)} /> : null}
          </View>
        </>
      ) : null}
    </View>
  );
  return (
    <Screen title="Books" back scroll={false} actions={<IconButton icon="plus" filled label="Add a book" onPress={() => setAdding(true)} />} toolbar={<Segmented<Tab> value={tab} onChange={setTab} options={[{ value: 'home', label: 'Dashboard' }, { value: 'library', label: 'Library' }]} />}>
      <FlatList
        data={tab === 'library' ? library : []}
        keyExtractor={(b) => b.id}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <Row title={item.title} detail={[item.author, BOOK_STATUS_SHORT[item.status]].filter(Boolean).join(' · ')} leading={<Cover book={item} size={28} />}
            onPress={() => router.push({ pathname: '/books/[id]', params: { id: item.id } })} />
        )}
        ListEmptyComponent={tab === 'library' && records ? <Empty icon="bookshelf" title="No books match" /> : undefined}
        contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + 96 }}
        initialNumToRender={20} windowSize={11} removeClippedSubviews keyboardDismissMode="on-drag"
        refreshing={loading && !!records} onRefresh={() => void loadBooks(true)}
      />
      <BookEditor book={null} visible={adding} onClose={() => setAdding(false)} onSaved={() => void loadBooks(true)} />
    </Screen>
  );
}

/** One book: progress, reads, recent sessions, and logging reading through the web's own write (saveReadingPlan). */
export function BookDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records } = useBooks();
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState(false);
  const book = records?.books.find((b) => b.id === id);
  if (!records) return <Screen title="Book" back><Loading /></Screen>;
  if (!book) return <Screen title="Book" back><Empty icon="bookshelf" title="This book is gone" /></Screen>;
  const sessions = records.sessions.filter((s) => s.bookId === book.id).sort((a, b) => b.date.localeCompare(a.date));
  const minutes = Math.round(sessions.reduce((n, s) => n + sessionSeconds(s), 0) / 60);
  return (
    <Screen title={book.title} eyebrow={`${BOOK_STATUS_LABEL[book.status]}${book.archivedAt ? ' · archived' : ''}`} back actions={<IconButton icon="edit" label="Edit book" onPress={() => setEditing(true)} />}>
      <Card>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <Cover book={book} size={70} />
          <View style={{ flex: 1, gap: 4 }}>
            {book.author ? <Text variant="quote">{book.author}</Text> : null}
            {book.totalPages ? <><Progress value={progressOf(book)} /><Text variant="meta" tone="muted">Page {book.currentPage ?? 0} of {book.totalPages}</Text></> : null}
            <Text variant="meta" tone="muted">{sessions.length} sessions · {Math.floor(minutes / 60)}h {minutes % 60}m</Text>
            {book.rating ? <Text variant="meta" tone="muted">{book.rating}★{book.reviewEmojis.length ? ` ${book.reviewEmojis.join('')}` : ''}</Text> : null}
          </View>
        </View>
      </Card>
      {book.status === 'reading' || book.status === 'paused' ? <Button icon="bookmark" label="Log reading" onPress={() => setLogging(true)} /> : null}
      {book.finalThoughts ? <Card><Section title="Final thoughts"><Text variant="reading">{book.finalThoughts}</Text></Section></Card> : null}
      <Card>
        <Section title="Sessions">
          {sessions.slice(0, 30).map((s, i) => <View key={s.id}>{i ? <Divider /> : null}<Row title={monthDay(s.date)} detail={[s.pages ? `${s.pages} pages` : null, sessionSeconds(s) ? `${Math.round(sessionSeconds(s) / 60)} min` : null, s.reread ? 'reread' : null].filter(Boolean).join(' · ') || undefined} /></View>)}
          {!sessions.length ? <Text variant="meta" tone="muted">No reading sessions yet.</Text> : null}
        </Section>
      </Card>
      <Text variant="meta" tone="muted" center>Edit to change status, pages, dates, rating and thoughts. Timers and rereads: Muse Web.</Text>
      <BookEditor book={book} visible={editing} onClose={() => setEditing(false)} onSaved={() => void loadBooks(true)} />
      <LogSheet visible={logging} book={book} sessions={records.sessions} onClose={() => setLogging(false)} />
    </Screen>
  );
}

function LogSheet({ visible, book, sessions, onClose }: { visible: boolean; book: Book; sessions: readonly ReadingSession[]; onClose: () => void }) {
  const profile = useProfile();
  const today = useToday();
  const [date, setDate] = useState(today);
  const [endPage, setEndPage] = useState('');
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const start = book.currentPage ?? book.startingPage ?? 0;
  async function save() {
    const own = sessions.filter((s) => s.bookId === book.id && !s.reread);
    const { parsed, issues } = validateRows([{ key: 'row', date, startPage: '', endPage, minutes, notes: '' }], { totalPages: book.totalPages, today, firstStart: start, existing: own });
    const blocking = issues.find((i) => i.level === 'error');
    if (blocking || !parsed.length) { setError(blocking?.message ?? 'Enter the page you reached or the minutes you read.'); return; }
    setBusy(true); setError('');
    try {
      await saveReadingPlan(supabase(), { book, plan: { target: 'log', rows: parsed }, sessions, timeZone: profile.timeZone, today });
      await loadBooks(true);
      setEndPage(''); setMinutes(''); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Not saved. Nothing was changed.'); }
    finally { setBusy(false); }
  }
  return (
    <Sheet visible={visible} title="Log reading" onClose={onClose} onDone={save} doneDisabled={busy || (!endPage.trim() && !minutes.trim())}>
      <Text variant="meta" tone="muted">Starting from page {start}{book.totalPages ? ` of ${book.totalPages}` : ''}.</Text>
      <DateField label="Day" value={date} onChange={(d) => d && setDate(d)} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Reached page" keyboardType="number-pad" value={endPage} onChangeText={(t) => setEndPage(t.replace(/\D/g, ''))} /></View>
        <View style={{ flex: 1 }}><Field label="Minutes" keyboardType="number-pad" value={minutes} onChangeText={(t) => setMinutes(t.replace(/\D/g, ''))} /></View>
      </View>
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Button label="Save session" onPress={save} busy={busy} />
      <View style={{ height: radius.sm }} />
    </Sheet>
  );
}
