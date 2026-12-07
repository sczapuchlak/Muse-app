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
import { BooksDashboard } from './BooksDashboard';
import { ReadingPlan } from './ReadingPlan';
import { ReadingAtlas } from './ReadingAtlas';
import { ModuleNav } from '@native/components/ModuleNav';
import { moduleTabs } from '@native/navigation/moduleTabs';
import { Linking } from 'react-native';
import { webOrigin } from '@native/lib/supabase';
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
import { loadBooks, useBooks, Cover, LogSheet, progressOf } from './shared';
export { loadBooks, useBooks, Cover, LogSheet } from './shared';

/** Books, sessions and goals: the same Whimsy records the web's Books reads (lib/whimsy/persistence.ts). */
type Tab = 'home' | 'library' | 'plan' | 'atlas';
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
      {records && tab === 'home' ? <BooksDashboard records={records} today={today} reload={() => void loadBooks(true)} onTab={(t) => setTab(t === 'library' ? 'library' : t)} /> : null}
      {records && tab === 'plan' ? <ReadingPlan records={records} today={today} /> : null}
      {records && tab === 'atlas' ? <ReadingAtlas records={records} today={today} reload={() => void loadBooks(true)} /> : null}
      {records && tab === 'library' ? (
        <>
          <Button compact kind="secondary" icon="plus" label="Add a book" onPress={() => setAdding(true)} style={{ alignSelf: 'flex-start' }} />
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
    <Screen title="Books" subtitle={tab === 'library' ? 'Everything you own, read and want.' : 'Your reading life, at a glance.'} scroll={false} actions={<IconButton icon="plus" filled label="Add a book" onPress={() => setAdding(true)} />} toolbar={<ModuleNav ns="books" ids={{ home: 'dashboard', plan: 'plans' }} value={tab} tabs={[{ id: 'home', label: 'Dashboard', icon: 'chart' }, { id: 'library', label: 'Library', icon: 'journal' }, { id: 'plan', label: 'Reading Plan', icon: 'calendar' }, { id: 'atlas', label: 'Reading Atlas', icon: 'map-pin' }]} onChange={(t) => setTab(t as Tab)} />}>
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

