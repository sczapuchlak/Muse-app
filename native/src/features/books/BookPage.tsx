import React, { useEffect, useMemo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { deleteWhimsyRecord, saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { deleteBookWithSessions } from '@/lib/whimsy/reading-timer';
import { activeSeconds, bookPosition, bookReadingStats } from '@/lib/whimsy/books';
import { bookCompletions } from '@/lib/whimsy/reading-stats';
import { bookReads, isFavoriteRead, preserveOpinions, readOpinion, readStats, shelfMove, unlinkedSessions, withReadEmojis, withReadFavorite } from '@/lib/whimsy/reading-cycles';
import { fullBookRecord, saveReadingPlan } from '@/lib/books/finish';
import { BOOK_STATUS_LABEL, BOOK_STATUS_ORDER } from '@/lib/books/status';
import { seriesCompletion, seriesShelf, shelfStateLabel, type ShelfEntry } from '@/lib/books/series-view';
import { deleteBookJournalEntry, readBookJournal, saveBookJournalEntry, type BookJournalEntry, type JournalDraft } from '@/lib/books/journal';
import { Screen } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Button, Field, Segmented, tap } from '@native/components/Controls';
import { ChoiceMenu, MuseButton } from '@native/components/MusePrimitives';
import { SubTabs } from '@native/components/SubTabs';
import { Sheet } from '@native/components/Screen';
import { DateField } from '@native/components/DateField';
import { Empty, Loading } from '@native/components/Feedback';
import { useToday } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { loadBooks, useBooks, LogSheet } from './shared';
import { BookEditor } from './BookEditor';
import { SessionSheet } from './BooksEditors';
import { ReadingTimerCard, startTimer, useReadingTimer } from './ReadingTimer';
import { AddToPlanSheet } from './PlacePicker';
import { LibCover, MenuButton, RatingStars, STATUS_COLOR, StatusDot, useCollections, loadCollections } from './Library';
import { openStreamShare, streamComposerReady } from '@native/features/stream-share/ShareToStream';

type Tab = 'sessions' | 'journal' | 'reads' | 'details';
const duration = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} hr ${Math.round((s % 3600) / 60)} min` : `${Math.max(1, Math.round(s / 60))} min`);
const longDate = (iso?: string) => {
  if (!iso) return ''; if (/^\d{4}$/.test(iso)) return iso;
  const d = new Date(`${iso.length === 7 ? `${iso}-01` : iso.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat('en-US', { year: 'numeric', ...(iso.length > 7 ? { month: 'long', day: 'numeric' } : iso.length === 7 ? { month: 'long' } : {}), timeZone: 'UTC' }).format(d);
};
const yearOf = (iso?: string) => iso?.match(/\b(1[5-9]\d\d|20\d\d)\b/)?.[1];
const formatLabel: Record<NonNullable<Book['format']>, string> = { physical: 'Print', ebook: 'Ebook', audiobook: 'Audiobook' };
const md = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
function readRange(start?: string | null, end?: string | null) {
  if (!start) return end ? `Finished ${md(end)}, ${end.slice(0, 4)}` : 'Start not recorded';
  if (!end) return `${md(start)}, ${start.slice(0, 4)} – now`;
  if (start.slice(0, 4) !== end.slice(0, 4)) return `${md(start)}, ${start.slice(0, 4)} – ${md(end)}, ${end.slice(0, 4)}`;
  if (start === end) return `${md(start)}, ${start.slice(0, 4)}`;
  return start.slice(0, 7) === end.slice(0, 7) ? `${md(start)} – ${Number(end.slice(8))}, ${end.slice(0, 4)}` : `${md(start)} – ${md(end)}, ${end.slice(0, 4)}`;
}
const clock = (s: number) => (s < 60 ? (s ? '<1m' : '—') : s < 3600 ? `${Math.round(s / 60)}m` : `${Math.floor(s / 3600)}h${Math.round((s % 3600) / 60) ? ` ${Math.round((s % 3600) / 60)}m` : ''}`);
const write = (book: Book, changes: Partial<Book>, kind: string) => saveWhimsyRecord(supabase(), 'books', { record: fullBookRecord(book, changes) as never, expectedRevision: book.revision, commandId: `${kind}:${book.id}:${book.revision}:${crypto.randomUUID()}` });

/** One small labelled chip (.muse-book-chip). */
function BookChip({ label, tone }: { label: string; tone?: 'accent' | 'done' }) {
  const { theme } = useTheme();
  const ink = useInk();
  const c = tone === 'done' ? STATUS_COLOR.finished.tone : tone === 'accent' ? theme.c.primary : ink.line;
  return <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, borderWidth: 1, borderColor: withAlpha(c, tone ? 0.6 : 1), backgroundColor: tone ? withAlpha(c, 0.16) : ink.fill }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: ink.text }}>{label}</Text></View>;
}

/**
 * A book's own page (components/whimsy/BookPage.tsx): hero (cover, series chip, title, author, facts, genres, status
 * menu, Edit, More), Your reading panel (pages meter, dates, live sitting or Start, Log reading / Write a thought),
 * Sittings · Journal · Reads · Details, About this book and the series strip. Same records and writes as the web.
 */
export function BookPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const ink = useInk();
  const today = useToday();
  const profile = useProfile();
  const { records } = useBooks();
  const timerView = useReadingTimer();
  const collection = useCollections();
  const [tab, setTab] = useState<Tab>('sessions');
  const [aboutOpen, setAboutOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [editSession, setEditSession] = useState<ReadingSession | null>(null);
  const [finishing, setFinishing] = useState<'current' | 'past' | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const book = records?.books.find((b) => b.id === id);
  if (!records) return <Screen title="Book" back><Loading label="Loading your books…" /></Screen>;
  if (!book) return <Screen title="Book" back><Empty icon="bookshelf" title="This book is gone" /></Screen>;
  const sessions = records.sessions;
  const books = records.books;
  const own = sessions.filter((s) => s.bookId === book.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const stats = bookReadingStats(book, sessions, today);
  const finished = book.status === 'finished';
  const rawPosition = bookPosition(book, sessions);
  const position = finished && book.totalPages ? Math.max(rawPosition, book.totalPages) : rawPosition;
  const percent = book.totalPages ? Math.min(100, Math.round((position / book.totalPages) * 100)) : finished ? 100 : null;
  const reads = bookCompletions(book);
  const timer = timerView.timer;
  const active = timer?.bookId === book.id;
  const elsewhere = !!timer && !active;
  const timerBook = timer ? books.find((b) => b.id === timer.bookId) ?? null : null;
  const year = yearOf(book.publishedDate);
  const facts = [year, book.publisher, book.totalPages ? `${book.totalPages} pages` : null, book.format ? formatLabel[book.format] : null].filter(Boolean) as string[];
  const genres = (book.genre ?? '').split(',').map((g) => g.trim()).filter(Boolean);
  const synopsis = book.description?.trim() ?? '';
  const longSynopsis = synopsis.length > 520 || synopsis.split('\n').length > 4;
  // Series: the first book series this book belongs to, from the account's collection records.
  const memberships = collection.records.seriesMembers.filter((m) => m.book_id === book.id && !m.hidden).map((m) => ({ member: m, series: collection.records.series.find((s) => s.id === m.series_id) })).filter((x): x is { member: typeof x.member; series: NonNullable<typeof x.series> } => !!x.series);
  const primary = memberships.find((m) => m.series.kind === 'book') ?? memberships[0] ?? null;
  const shelf = primary ? seriesShelf(primary.series, collection.records.seriesMembers.filter((m) => m.series_id === primary.series.id), books, today) : null;
  const current = shelf?.additional.find((e) => e.book?.id === book.id);
  const strip = shelf ? (current ? [...shelf.primary, current].sort((a, b) => (a.position ?? 999) - (b.position ?? 999)) : shelf.primary) : [];
  const isPrimary = !!shelf?.primary.some((e) => e.book?.id === book.id);
  const positionText = primary && primary.member.position_known ? `#${Number(primary.member.sequence)}${isPrimary && shelf?.primaryCount ? ` of ${shelf.primaryCount}` : ''}` : primary ? 'Part of' : '';
  const reload = () => { void loadBooks(true); };

  async function run(task: () => Promise<unknown>, done?: string) {
    if (busy) return; setBusy(true); setError(''); setMessage('');
    try { await task(); await loadBooks(true); if (done) setMessage(done); } catch (e) { setError(e instanceof Error ? e.message : 'That change didn’t save.'); } finally { setBusy(false); }
  }
  function move(next: Book['status']) {
    if (!book || next === book.status) return;
    if (next === 'finished') { setFinishing('current'); return; }
    if (active && next !== 'reading') { setError('Finish or cancel the active timer before moving this book to another shelf.'); return; }
    const base = preserveOpinions(book);
    void run(() => write(book, shelfMove(base, next, today), 'book-status'), `Moved “${book.title}” to ${BOOK_STATUS_LABEL[next]}.`);
  }
  function archive(restore = false) {
    if (!book) return;
    if (!restore && active) { setError('Finish or cancel the active timer before archiving this book.'); return; }
    void run(() => write(book, { archivedAt: restore ? undefined : new Date().toISOString() }, restore ? 'book-restore' : 'book-archive'),
      restore ? `Restored “${book.title}” to your library.` : `Archived “${book.title}”. Its reading history still counts; restore it from My Library → Archived.`);
  }
  function archiveOrDelete() {
    if (!book) return;
    const hasHistory = own.length > 0 || reads.length > 0;
    const remove = () => Alert.alert('Delete this book?', hasHistory ? 'This deletes the book and all of its reading sessions. Archive keeps its history in your statistics.' : 'This removes the book from your library.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void run(async () => { await deleteBookWithSessions(supabase(), book.id, book.revision, crypto.randomUUID()); router.back(); }, 'Book and sessions deleted.') },
    ]);
    if (!hasHistory) { remove(); return; }
    Alert.alert('Archive or delete', `“${book.title}” has reading history.`, [
      { text: 'Archive (keep history)', onPress: () => archive() },
      { text: 'Delete forever', style: 'destructive', onPress: remove },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }
  function more() {
    if (!book) return;
    const options: [string, () => void][] = [
      ['Add to a reading plan…', () => setPlanOpen(true)],
      ...(streamComposerReady() ? [['Share to Stream', () => openStreamShare({ kind: 'book', id: book.id })] as [string, () => void]] : []),
      book.archivedAt ? ['Restore to library', () => archive(true)] : [own.length || reads.length ? 'Archive or delete' : 'Delete book', archiveOrDelete],
    ];
    if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ options: [...options.map((o) => o[0]), 'Cancel'], cancelButtonIndex: options.length, destructiveButtonIndex: book.archivedAt ? undefined : options.length - 1 }, (i) => options[i]?.[1]());
    else Alert.alert('More for this book', undefined, [...options.map(([text, onPress]) => ({ text, onPress })), { text: 'Cancel', style: 'cancel' as const }]);
  }
  function deleteSession(s: ReadingSession) {
    Alert.alert('Delete this reading session?', 'Its time and pages will be removed from your totals.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void run(() => deleteWhimsyRecord(supabase(), 'sessions', s.id, s.revision, crypto.randomUUID()), 'Reading session deleted.') }]);
  }
  function sittingMenu(s: ReadingSession) {
    const label = longDate(s.date);
    if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ title: `Sitting on ${label}`, options: ['Edit sitting', 'Delete', 'Cancel'], cancelButtonIndex: 2, destructiveButtonIndex: 1 }, (i) => { if (i === 0) setEditSession(s); if (i === 1) deleteSession(s); });
    else Alert.alert(`Sitting on ${label}`, undefined, [{ text: 'Edit sitting', onPress: () => setEditSession(s) }, { text: 'Delete', style: 'destructive', onPress: () => deleteSession(s) }, { text: 'Cancel', style: 'cancel' }]);
  }
  const openEntry = (entry: ShelfEntry) => { if (entry.book && entry.book.id !== book.id) router.push({ pathname: '/books/[id]', params: { id: entry.book.id } }); };

  return (
    <Screen title="Books" back refreshing={busy} onRefresh={() => { reload(); void loadCollections(true); }}>
      {/* Hero */}
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <View style={{ shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 3, height: 10 } }}><LibCover book={book} width={112} /></View>
        <View style={{ flex: 1, gap: 5, minWidth: 0 }}>
          {primary ? (
            <Pressable accessibilityRole="button" onPress={() => { /* series pages: see notes */ }} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, backgroundColor: withAlpha(theme.c.primary, 0.14) }}>
              <Icon name="series" size={13} color={theme.c.selectedText} /><Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 11.5, color: theme.c.selectedText }}>{positionText} {positionText === 'Part of' ? '' : '·'} {primary.series.title}</Text>
            </Pressable>
          ) : null}
          <Text variant="title" style={{ fontSize: 21, lineHeight: 25 }}>{book.title}</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: theme.c.muted }}>{book.author ? <>by <Text style={{ fontFamily: fonts.uiSemibold, color: theme.c.text }}>{book.author}</Text></> : 'Author not recorded'}</Text>
          {facts.length ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: theme.c.muted }}>{facts.join('  ·  ')}</Text> : null}
          {genres.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>{genres.map((g) => <BookChip key={g} label={g} />)}</View> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <StatusDot status={book.status} size={12} />
          <ChoiceMenu label="Reading status" value={book.status} options={BOOK_STATUS_ORDER.map((s) => ({ id: s, label: BOOK_STATUS_LABEL[s] }))} onSelect={move} style={{ flex: 1 }} />
        </View>
        <MuseButton onPress={() => setEditing(true)} style={{ paddingHorizontal: 12 }} accessibilityLabel="Edit"><View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}><Icon name="edit" size={15} /><Text variant="label">Edit</Text></View></MuseButton>
        <MuseButton onPress={more} style={{ width: 44 }} accessibilityLabel="More for this book"><Icon name="more" size={18} /></MuseButton>
      </View>
      {book.archivedAt ? <Text variant="meta" tone="muted">Archived · kept in your statistics. <Text variant="meta" tone="link" onPress={() => archive(true)}>Restore to library</Text></Text> : null}
      {error ? <Text variant="meta" color={theme.c.moodRed} accessibilityLiveRegion="assertive">{error}</Text> : null}
      {message ? <Text variant="meta" tone="muted" accessibilityLiveRegion="polite">{message}</Text> : null}

      {/* Your reading */}
      <Card>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="eyebrow" tone="muted">Your reading</Text>
            {reads.length ? <Text variant="meta" tone="muted">{reads.length === 1 ? 'Read once' : `Read ${reads.length} times`}</Text> : null}
          </View>
          <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: theme.c.muted }}>
            <Text style={{ fontFamily: fonts.editorialNumeric, fontSize: 24, color: theme.c.text }}>{position}</Text> / {book.totalPages ?? '?'} pages{percent !== null ? <Text style={{ fontFamily: fonts.editorialItalic, color: theme.c.text }}>   {percent}%</Text> : null}
          </Text>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent ?? 0 }} style={{ height: 6, borderRadius: 3, backgroundColor: ink.fill, overflow: 'hidden' }}><View style={{ width: `${percent ?? 0}%`, height: 6, backgroundColor: STATUS_COLOR.reading.tone }} /></View>
          <Text variant="meta" tone="muted">
            {book.status === 'finished' && book.finishedOn ? `Finished ${longDate(book.finishedOn)}` : book.startedOn ? `Started ${longDate(book.startedOn)}` : book.status === 'planned' ? 'Not started yet' : 'Start date not recorded'}
            {!book.totalPages ? <Text variant="meta" tone="link" onPress={() => setEditing(true)}> · Add page count</Text> : null}
          </Text>
          {active ? <ReadingTimerCard books={books} sessions={sessions} onBooks={reload} /> : null}
          {elsewhere ? (
            <View style={{ gap: 4, padding: 10, borderRadius: 12, backgroundColor: ink.fill }}>
              <Text variant="eyebrow" tone="muted">A sitting is open</Text>
              <Text variant="body">You’re reading <Text style={{ fontFamily: fonts.uiSemibold }}>{timerBook?.title ?? 'another book'}</Text> right now. Finish or pause it there to start this one.</Text>
              {timerBook ? <Button compact kind="secondary" label="Go to that book" onPress={() => router.push({ pathname: '/books/[id]', params: { id: timerBook.id } })} /> : null}
            </View>
          ) : null}
          {!timer && timerView.loaded ? <SittingChoice heading={finished ? 'Read it again?' : undefined} busy={busy} onStart={(m) => void run(() => startTimer(book, sessions, today, profile.timeZone, reload, m))} /> : null}
          {!timerView.loaded ? <Text variant="meta" tone="muted">Checking for an open sitting…</Text> : null}
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Button compact kind="secondary" icon="plus" label="Log reading" onPress={() => setLogging(true)} />
            <Button compact kind="secondary" icon="edit" label="Write a thought" onPress={() => setTab('journal')} />
          </View>
        </View>
      </Card>

      {/* Your time with this book */}
      <Card>
        <View style={{ gap: 10 }}>
          <SubTabs value={tab} onChange={setTab} tabs={[{ id: 'sessions', label: `Sittings${own.length ? ` · ${own.length}` : ''}` }, { id: 'journal', label: 'Journal' }, { id: 'reads', label: `Reads${reads.length ? ` · ${reads.length}` : ''}` }, { id: 'details', label: 'Details' }]} />
          {tab === 'sessions' ? (own.length === 0 ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Icon name="openbook" size={26} prismatic />
              <View style={{ flex: 1, gap: 4 }}><Text variant="heading">Your sittings will gather here.</Text><Text variant="meta" tone="muted">Every session keeps its pages, minutes and a note, so you can see how this book unfolded.</Text>
                <Button compact kind="secondary" icon="plus" label="Log a past sitting" onPress={() => setLogging(true)} style={{ alignSelf: 'flex-start' }} /></View>
            </View>
          ) : (
            <View style={{ gap: 4 }}>
              <Text variant="meta" tone="muted"><Text style={{ fontFamily: fonts.uiBold, color: theme.c.text }}>{own.length}</Text> {own.length === 1 ? 'sitting' : 'sittings'}{stats.seconds ? <> · <Text style={{ fontFamily: fonts.uiBold, color: theme.c.text }}>{duration(stats.seconds)}</Text></> : null} · <Text style={{ fontFamily: fonts.uiBold, color: theme.c.text }}>{stats.pages}</Text> pages</Text>
              {own.map((s, i) => {
                const secs = activeSeconds(s.activeSegments);
                const d = new Date(`${s.date}T12:00:00Z`);
                return (
                  <View key={s.id}>{i ? <Divider /> : null}
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 6 }}>
                      <View style={{ width: 38, alignItems: 'center' }}><Text variant="eyebrow" tone="muted">{new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(d)}</Text><Text style={{ fontFamily: fonts.editorialNumeric, fontSize: 20, lineHeight: 22, color: theme.c.text }}>{d.getUTCDate()}</Text></View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={{ fontFamily: fonts.ui, fontSize: 13.5, color: theme.c.muted }}>
                          <Text style={{ fontFamily: fonts.uiBold, color: theme.c.text }}>{s.pages} {s.pages === 1 ? 'page' : 'pages'}</Text>{'  '}{secs ? duration(secs) : 'time not recorded'}
                          {s.startingPage !== undefined && s.endingPage !== undefined ? `  p. ${s.startingPage}–${s.endingPage}` : ''}{s.manual ? '  · logged' : ''}{s.reread ? '  · reread' : ''}
                        </Text>
                        {s.notes ? <Text variant="quote" style={{ fontSize: 14, lineHeight: 20, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: theme.c.primary }}>{s.notes}</Text> : null}
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Sitting on ${longDate(s.date)}: edit or delete`} hitSlop={8} onPress={() => sittingMenu(s)} style={{ width: 36, height: 32, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 18, color: theme.c.muted }}>⋯</Text></Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )) : null}
          {tab === 'journal' ? <BookJournal book={book} sessions={sessions} today={today} userId={profile.id} /> : null}
          {tab === 'reads' ? (
            <View style={{ gap: 10 }}>
              <ReadHistory book={book} sessions={sessions} today={today} onEditSession={setEditSession}
                onSaveFavorite={(readId, favorite) => run(() => write(book, withReadFavorite(book, readId, favorite), 'read-favorite'), favorite ? 'Added to your reading-log favourites.' : 'Removed from your reading-log favourites.')}
                onSaveEmojis={(readId, emojis) => run(() => write(book, withReadEmojis(book, readId, emojis), 'read-emojis'), 'Emojis saved for that read.')} />
              <Button compact kind="secondary" icon="plus" label="Add a past read" onPress={() => setFinishing('past')} style={{ alignSelf: 'flex-start' }} />
              <Text variant="eyebrow" tone="muted">Read it before? Record when, with just the dates or the sessions you have.</Text>
            </View>
          ) : null}
          {tab === 'details' ? (
            <View style={{ gap: 6 }}>
              {([['Published', book.publishedDate ? longDate(book.publishedDate) : 'Not listed'], ['Publisher', book.publisher || 'Not listed'], ['Format', book.format ? formatLabel[book.format] : 'Not recorded'], ['Pages', book.totalPages ? String(book.totalPages) : 'Not recorded'], ['ISBN', book.isbn || 'Not listed'], ['Added', longDate(book.createdAt.slice(0, 10))]] as const).map(([k, v]) => (
                <View key={k} style={{ flexDirection: 'row', gap: 10 }}><Text variant="meta" tone="muted" style={{ width: 84 }}>{k}</Text><Text variant="body" style={{ flex: 1 }}>{v}</Text></View>
              ))}
              <Text variant="eyebrow" tone="muted">{book.metadataSource ? `Catalog details from ${book.metadataSource.provider === 'google-books' ? 'Google Books' : book.metadataSource.provider === 'open-library' ? 'Open Library' : 'Hardcover'}${book.metadataSource.hardcoverId && book.metadataSource.provider !== 'hardcover' ? ' and Hardcover' : ''}. Everything stays editable.` : 'Entered by you. Everything stays editable.'}</Text>
              <Button compact kind="secondary" label="Edit details" onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start' }} />
            </View>
          ) : null}
        </View>
      </Card>

      {/* About + series */}
      <Card>
        <View style={{ gap: 8 }}>
          <Text variant="section">About this book</Text>
          {synopsis ? <>
            <Text variant="reading" numberOfLines={longSynopsis && !aboutOpen ? 7 : undefined}>{synopsis.split(/\n{2,}|\n/).join('\n\n')}</Text>
            {longSynopsis ? <Text variant="label" tone="link" onPress={() => setAboutOpen(!aboutOpen)}>{aboutOpen ? 'Show less' : 'Read more'}</Text> : null}
          </> : <Text variant="meta" tone="muted">No synopsis is available from the catalog for this edition. <Text variant="meta" tone="link" onPress={() => setEditing(true)}>Add your own</Text></Text>}
          {primary && shelf ? (
            <View style={{ gap: 8, marginTop: 6 }}>
              <Text variant="eyebrow" tone="muted">{positionText ? `${positionText} in the series${isPrimary ? '' : ' · additional work'}` : 'The series'}</Text>
              <Text variant="section">{primary.series.title}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                {shelf.primaryCount > 0 ? <BookChip tone="accent" label={`${shelf.primaryCount} primary ${shelf.primaryCount === 1 ? 'book' : 'books'}`} /> : null}
                {shelf.additional.length ? <BookChip label={`+${shelf.additional.length} additional ${shelf.additional.length === 1 ? 'work' : 'works'}`} /> : null}
                {seriesCompletion(shelf).badge ? <BookChip tone="done" label={`✓ ${seriesCompletion(shelf).badge}`} /> : <BookChip label={`${shelf.readCount} of ${shelf.primaryCount} read`} />}
              </View>
              <View style={{ height: 5, borderRadius: 3, backgroundColor: ink.fill, overflow: 'hidden' }}><View style={{ width: `${shelf.percent}%`, height: 5, backgroundColor: theme.c.primary }} /></View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
                {strip.map((entry) => {
                  const here = entry.book?.id === book.id;
                  return (
                    <Pressable key={entry.key} disabled={here || !entry.book} onPress={() => openEntry(entry)} accessibilityLabel={`${entry.positionLabel ? `${entry.positionLabel} ` : ''}${entry.title}, ${here ? 'this book' : shelfStateLabel[entry.state]}`} style={{ width: 62, gap: 3, opacity: entry.book ? 1 : 0.55 }}>
                      <View style={{ borderWidth: here ? 2 : 0, borderColor: theme.c.selectedBorder, borderRadius: 9 }}><LibCover book={{ title: entry.title, coverUrl: entry.coverUrl }} width={here ? 58 : 62} /></View>
                      {entry.positionLabel ? <Text style={{ position: 'absolute', top: 3, left: 3, fontFamily: fonts.uiBold, fontSize: 10, color: '#fff', backgroundColor: 'rgba(0,0,0,.55)', paddingHorizontal: 4, borderRadius: 6, overflow: 'hidden' }}>{entry.positionLabel}</Text> : null}
                      {entry.state === 'read' ? <View style={{ position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: STATUS_COLOR.finished.tone, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={11} color={STATUS_COLOR.finished.ink} strokeWidth={2.6} /></View> : null}
                      {here || entry.state !== 'missing' ? <Text numberOfLines={2} style={{ fontFamily: fonts.uiMedium, fontSize: 10, color: theme.c.muted }}>{here ? 'This book' : entry.state === 'upcoming' && entry.year ? `Coming ${entry.year}` : shelfStateLabel[entry.state]}</Text> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
              {shelf.next && shelf.next.book?.id !== book.id ? <Text variant="meta" tone="muted">Next in order: <Text style={{ fontFamily: fonts.uiSemibold, color: theme.c.text }}>{shelf.next.title}</Text>{!shelf.next.book ? ' · not on your shelf yet' : ''}</Text> : null}
            </View>
          ) : null}
        </View>
      </Card>

      <BookEditor book={book} visible={editing} onClose={() => setEditing(false)} onSaved={reload} />
      <LogSheet visible={logging} book={book} sessions={sessions} onClose={() => setLogging(false)} />
      <SessionSheet session={editSession} onClose={() => setEditSession(null)} onSaved={reload} />
      <AddToPlanSheet visible={planOpen} books={[book]} today={today} onClose={() => setPlanOpen(false)} />
      {finishing ? <FinishSheet book={book} sessions={sessions} today={today} timeZone={profile.timeZone} target={finishing} onClose={() => setFinishing(null)} onSaved={(text) => { setFinishing(null); setMessage(text); reload(); }} /> : null}
    </Screen>
  );
}

/** BookSittingChoice (panel variant): start a sitting, open-ended or with a target of minutes. */
function SittingChoice({ heading, busy, onStart }: { heading?: string; busy: boolean; onStart: (targetMinutes?: number) => void }) {
  const [target, setTarget] = useState<string>('');
  return (
    <View style={{ gap: 6, marginTop: 2 }}>
      {heading ? <Text variant="heading">{heading}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Button icon="play" label={busy ? 'Starting…' : 'Start reading'} disabled={busy} onPress={() => onStart(target ? Number(target) : undefined)} style={{ flex: 1 }} />
        <MenuButton label="Sitting target" icon="timer" trigger={target ? `${target} min` : 'Open'} value={target} options={[{ id: '', label: 'Open-ended' }, ...[10, 15, 20, 30, 45, 60].map((m) => ({ id: String(m), label: `${m} min` }))]} onSelect={setTarget} height={44} />
      </View>
    </View>
  );
}

/** ReadHistory: each read with its dates, rating, review, emojis, favourite and statistics; unlinked sessions after. */
function ReadHistory({ book: saved, sessions, today, onEditSession, onSaveEmojis, onSaveFavorite }: { book: Book; sessions: ReadingSession[]; today: string; onEditSession: (s: ReadingSession) => void; onSaveEmojis: (readId: string, emojis: string[]) => Promise<unknown>; onSaveFavorite: (readId: string, favorite: boolean) => Promise<unknown> }) {
  const { theme } = useTheme();
  const ink = useInk();
  const [editing, setEditing] = useState<{ id: string; emojis: string } | null>(null);
  const book = preserveOpinions(saved);
  const reads = bookReads(book);
  const unlinked = unlinkedSessions(book, sessions);
  if (!reads.length && !unlinked.length) return <Text variant="meta" tone="muted">No reads recorded yet.</Text>;
  return (
    <View style={{ gap: 8 }}>
      {reads.map((read) => {
        const st = readStats(book, sessions, read, today);
        const opinion = read.completion ? readOpinion(book, read.completion) : {};
        const fav = read.completion ? isFavoriteRead(book, read.completion) : false;
        return (
          <View key={read.id} style={{ gap: 5, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: read.open ? withAlpha(STATUS_COLOR.reading.tone, 0.6) : ink.line, backgroundColor: ink.fill }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text variant="heading" style={{ flex: 1 }}>Read {read.number}</Text>
              {read.completion ? <Pressable accessibilityRole="button" accessibilityLabel={fav ? 'Remove from favourites' : 'Add to favourites'} hitSlop={8} onPress={() => void onSaveFavorite(read.id, !fav)}><Icon name="favorite" size={17} color={fav ? theme.c.pop : theme.c.muted} fill={fav ? theme.c.pop : undefined} /></Pressable> : null}
              <Text variant="meta" tone="muted">{read.open ? 'In progress' : '✦ Finished'}</Text>
            </View>
            <Text variant="meta" tone="muted">{readRange(read.startedOn, read.finishedOn)}</Text>
            {opinion.rating ? <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}><RatingStars value={opinion.rating} size={14} /><Text variant="meta" tone="muted">{opinion.rating.toFixed(1)}</Text></View> : null}
            {opinion.review ? <Text variant="quote" style={{ fontSize: 14, lineHeight: 20 }}>{opinion.review}</Text> : null}
            {read.completion ? (editing?.id === read.id ? (
              <View style={{ gap: 6 }}>
                <Field placeholder="Up to 3 emojis" value={editing.emojis} onChangeText={(v) => setEditing({ id: read.id, emojis: v })} />
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Button compact label="Save emojis" onPress={() => { const list = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(editing.emojis.replace(/\s/g, ''))].map((x) => x.segment).slice(0, 3); void onSaveEmojis(read.id, list).then(() => setEditing(null)); }} />
                  <Button compact kind="secondary" label="Cancel" onPress={() => setEditing(null)} />
                </View>
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => setEditing({ id: read.id, emojis: (opinion.emojis ?? []).join('') })}><Text variant="label" tone="link">{opinion.emojis?.length ? `${opinion.emojis.join(' ')}  · Edit emojis` : 'Add emojis'}</Text></Pressable>
            )) : null}
            <Text variant="meta" tone="muted">{[`${st.sessions} ${st.sessions === 1 ? 'session' : 'sessions'}`, clock(st.seconds), `${st.pages} pages`, st.pagesPerHour ? `${Math.round(st.pagesPerHour)} pages/hr` : null, st.calendarDays ? `${st.calendarDays} days` : null].filter(Boolean).join(' · ')}</Text>
          </View>
        );
      })}
      {unlinked.length ? (
        <View style={{ gap: 4 }}>
          <Text variant="eyebrow" tone="muted">Sessions not linked to a read</Text>
          {unlinked.map((s) => <Pressable key={s.id} onPress={() => onEditSession(s)}><Text variant="meta">{md(s.date)}, {s.date.slice(0, 4)} · {s.pages} pages · <Text variant="meta" tone="link">Edit</Text></Text></Pressable>)}
        </View>
      ) : null}
    </View>
  );
}

type Draft = JournalDraft & { revision: number };
/** BookJournal: a personal margin of quotes and thoughts, searchable and filterable, linked to a read or sitting. */
function BookJournal({ book, sessions, today, userId }: { book: Book; sessions: ReadingSession[]; today: string; userId: string }) {
  const { theme } = useTheme();
  const ink = useInk();
  const [entries, setEntries] = useState<BookJournalEntry[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | 'quote' | 'thought'>('all');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const reads = book.status === 'planned' && !book.cycleId ? [] : bookReads(book);
  const ownSessions = sessions.filter((s) => s.bookId === book.id);
  useEffect(() => { let live = true; readBookJournal(supabase(), userId, book.id).then((r) => { if (live) { setEntries(r); setLoaded(true); } }).catch((e) => { if (live) { setLoaded(true); setError(e instanceof Error ? e.message : 'Reading journal could not load.'); } }); return () => { live = false; }; }, [userId, book.id]);
  const refresh = async () => setEntries(await readBookJournal(supabase(), userId, book.id));
  const empty = (k: 'thought' | 'quote'): Draft => ({ id: crypto.randomUUID(), book_id: book.id, book_title_snapshot: book.title, kind: k, body: '', personal_note: '', page_label: '', chapter: '', saved_on: today, cycle_id: null, session_id: null, revision: 0 });
  async function save() { if (!draft || busy) return; setBusy(true); setError(''); try { await saveBookJournalEntry(supabase(), userId, draft, draft.revision); setDraft(null); await refresh(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this entry. Your draft remains.'); } finally { setBusy(false); } }
  function remove(entry: BookJournalEntry) { Alert.alert('Delete this entry?', undefined, [{ text: 'Keep', style: 'cancel' }, { text: 'Delete entry', style: 'destructive', onPress: () => { setBusy(true); void deleteBookJournalEntry(supabase(), userId, entry).then(refresh).catch((e) => setError(e instanceof Error ? e.message : 'Could not remove this entry.')).finally(() => setBusy(false)); } }]); }
  const q = query.trim().toLocaleLowerCase();
  const shown = entries.filter((e) => (kind === 'all' || e.kind === kind) && (!q || `${e.body} ${e.personal_note} ${e.chapter} ${e.page_label}`.toLocaleLowerCase().includes(q)));
  const readSessions = draft?.cycle_id ? ownSessions.filter((s) => (s as { cycleId?: string }).cycleId === draft.cycle_id) : ownSessions;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ gap: 2 }}><Text variant="eyebrow" tone="muted">A personal margin</Text><Text variant="section">Reading journal</Text><Text variant="meta" tone="muted">Keep a line you loved or a thought worth returning to.</Text></View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Button compact label="+ Thought" disabled={!!draft} onPress={() => setDraft(empty('thought'))} />
        <Button compact kind="secondary" label="+ Quote" disabled={!!draft} onPress={() => setDraft(empty('quote'))} />
      </View>
      {error ? <Text variant="meta" color={theme.c.moodRed}>{error}</Text> : null}
      {draft ? (
        <View style={{ gap: 8, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: ink.line }}>
          <Segmented value={draft.kind as 'thought' | 'quote'} options={[{ value: 'thought', label: 'Thought' }, { value: 'quote', label: 'Quote' }]} onChange={(k) => setDraft({ ...draft, kind: k, ...(k === 'thought' ? { personal_note: '' } : {}) })} />
          <Field multiline label={draft.kind === 'quote' ? 'Passage' : 'Your thought'} maxLength={10000} value={draft.body} onChangeText={(v) => setDraft({ ...draft, body: v })} placeholder={draft.kind === 'quote' ? 'The words you want to keep…' : 'What is staying with you?'} />
          {draft.kind === 'quote' ? <Field multiline label="Your note (optional)" maxLength={5000} value={draft.personal_note} onChangeText={(v) => setDraft({ ...draft, personal_note: v })} /> : null}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <View style={{ flex: 1 }}><DateField label="Date" value={draft.saved_on} onChange={(v) => setDraft({ ...draft, saved_on: v ?? today })} /></View>
            <View style={{ flex: 1 }}><Field label="Page or location" maxLength={100} value={draft.page_label} onChangeText={(v) => setDraft({ ...draft, page_label: v })} /></View>
          </View>
          <Field label="Chapter" maxLength={200} value={draft.chapter} onChangeText={(v) => setDraft({ ...draft, chapter: v })} />
          {reads.length ? <View style={{ gap: 4 }}><Text variant="meta" tone="muted">Read (optional)</Text><ChoiceMenu label="Read" value={draft.cycle_id ?? ''} options={[{ id: '', label: 'No read linked' }, ...reads.map((r) => ({ id: r.id, label: `Read ${r.number}${r.finishedOn ? ` · ${r.finishedOn}` : ''}` }))]} onSelect={(v) => setDraft({ ...draft, cycle_id: v || null, session_id: null })} /></View> : null}
          {readSessions.length ? <View style={{ gap: 4 }}><Text variant="meta" tone="muted">Session (optional)</Text><ChoiceMenu label="Session" value={draft.session_id ?? ''} options={[{ id: '', label: 'No session linked' }, ...readSessions.slice(0, 60).map((s) => ({ id: s.id, label: `${s.date} · ${s.pages} pages` }))]} onSelect={(v) => setDraft({ ...draft, session_id: v || null })} /></View> : null}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Button compact label={busy ? 'Saving…' : 'Save entry'} disabled={busy || !draft.body.trim()} onPress={() => void save()} />
            <Button compact kind="secondary" label="Cancel" onPress={() => setDraft(null)} />
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Field placeholder="Search quotes and thoughts" value={query} onChangeText={setQuery} clearButtonMode="while-editing" /></View>
        <View style={{ width: 172 }}><Segmented value={kind} options={[{ value: 'all', label: 'All' }, { value: 'quote', label: 'Quotes' }, { value: 'thought', label: 'Thoughts' }]} onChange={setKind} /></View>
      </View>
      {!loaded ? <Text variant="meta" tone="muted">Opening your reading journal…</Text> : !shown.length ? <Text variant="meta" tone="muted">{entries.length ? 'No entries match your search.' : 'No quotes or thoughts yet. Capture one whenever it finds you.'}</Text> : shown.map((e) => (
        <View key={e.id} style={{ gap: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: ink.line }}>
          <Text variant="eyebrow" tone="muted">{e.kind === 'quote' ? 'QUOTE' : 'THOUGHT'} · {e.saved_on}{e.page_label ? ` · ${e.page_label}` : ''}{e.chapter ? ` · ${e.chapter}` : ''}</Text>
          <Text variant={e.kind === 'quote' ? 'quote' : 'reading'} style={{ fontSize: 15, lineHeight: 22 }}>{e.body}</Text>
          {e.personal_note ? <Text variant="meta" tone="muted">{e.personal_note}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Text variant="label" tone="link" onPress={() => setDraft({ ...e, revision: e.revision })}>Edit</Text>
            <Text variant="label" tone="link" onPress={() => remove(e)}>Delete</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * FinishBook (dates-only form): finish the read in progress ('current', from the status menu) or add an earlier read
 * ('past'), with start/finish dates, half-star rating, up to three emojis, favourite and final thoughts. Saves through
 * the web's saveReadingPlan. Adding sittings inside the finish sheet stays on the Log reading sheet.
 */
function FinishSheet({ book, sessions, today, timeZone, target, onClose, onSaved }: { book: Book; sessions: ReadingSession[]; today: string; timeZone: string; target: 'current' | 'past'; onClose: () => void; onSaved: (text: string) => void }) {
  const { theme } = useTheme();
  const firstRead = target === 'current' && !bookCompletions(book).length;
  const [startedOn, setStartedOn] = useState(target === 'current' ? book.startedOn ?? '' : '');
  const [finishedOn, setFinishedOn] = useState(target === 'current' ? today : '');
  const [rating, setRating] = useState<number>(firstRead ? book.rating ?? 0 : 0);
  const [emojis, setEmojis] = useState(firstRead ? (book.reviewEmojis ?? []).join('') : '');
  const [favorite, setFavorite] = useState(false);
  const [review, setReview] = useState(firstRead ? book.finalThoughts ?? '' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const commandKey = useMemo(() => crypto.randomUUID(), []);
  async function save() {
    if (busy) return;
    if (!finishedOn) { setError('Choose the day you finished it.'); return; }
    if (startedOn && startedOn > finishedOn) { setError('The start date must be on or before the finish date.'); return; }
    setBusy(true); setError('');
    try {
      const list = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(emojis.replace(/\s/g, ''))].map((x) => x.segment).slice(0, 3);
      await saveReadingPlan(supabase(), { book, plan: { target, startedOn: startedOn || undefined, finishedOn, opinion: { ...(rating ? { rating } : {}), ...(review.trim() ? { review: review.trim() } : {}), reviewEmojis: list, ...(favorite ? { favorite: true } : {}) }, rows: [] }, sessions, timeZone, today });
      void commandKey;
      onSaved(target === 'current' ? `Finished “${book.title}”.` : `Added a past read of “${book.title}”.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'That read didn’t save.'); } finally { setBusy(false); }
  }
  return (
    <Sheet visible title={target === 'current' ? 'Finish book' : 'Add a past read'} onClose={onClose} doneLabel={busy ? 'Saving…' : 'Save as Finished'} doneDisabled={busy} onDone={() => void save()}>
      <Text variant="section" numberOfLines={2}>{book.title}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><DateField label="Started" optional emptyLabel="Not recorded" value={startedOn || undefined} onChange={(v) => setStartedOn(v ?? '')} /></View>
        <View style={{ flex: 1 }}><DateField label="Finished" value={finishedOn || today} onChange={(v) => setFinishedOn(v ?? '')} /></View>
      </View>
      <View style={{ gap: 4 }}>
        <Text variant="meta" tone="muted">Rating</Text>
        <View style={{ flexDirection: 'row', gap: 2, alignItems: 'center' }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <View key={n} style={{ flexDirection: 'row' }}>
              <Pressable accessibilityLabel={`${n - 0.5} stars`} onPress={() => { tap(); setRating(rating === n - 0.5 ? 0 : n - 0.5); }} style={{ width: 18, height: 40, justifyContent: 'center', overflow: 'hidden' }}><Text style={{ fontSize: 34, lineHeight: 40, color: rating >= n - 0.5 ? theme.c.pop : withAlpha(theme.c.muted, 0.35) }}>★</Text></Pressable>
              <Pressable accessibilityLabel={`${n} stars`} onPress={() => { tap(); setRating(rating === n ? 0 : n); }} style={{ width: 18, height: 40, justifyContent: 'center', overflow: 'hidden', alignItems: 'flex-end' }}><Text style={{ fontSize: 34, lineHeight: 40, color: rating >= n ? theme.c.pop : withAlpha(theme.c.muted, 0.35) }}>★</Text></Pressable>
            </View>
          ))}
          <Text variant="meta" tone="muted" style={{ marginLeft: 8 }}>{rating ? `${rating.toFixed(1)} / 5` : 'Not rated'}</Text>
        </View>
      </View>
      <Field label="Emojis (up to 3)" value={emojis} onChangeText={setEmojis} placeholder="✨📚💜" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text variant="body" style={{ flex: 1 }}>Add to my reading-log favourites</Text><Switch value={favorite} onValueChange={setFavorite} trackColor={{ true: theme.c.selectedBorder }} /></View>
      <Field multiline label="Final thoughts" value={review} onChangeText={setReview} placeholder="What will you remember about it?" />
      {error ? <Text variant="meta" color={theme.c.moodRed}>{error}</Text> : null}
    </Sheet>
  );
}
