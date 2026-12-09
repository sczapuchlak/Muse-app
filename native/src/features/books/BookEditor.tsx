import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import type { Book } from '@/lib/whimsy/models';
import { saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { deleteBookWithSessions } from '@/lib/whimsy/reading-timer';
import { editorReadFields } from '@/lib/whimsy/reading-cycles';
import { bookCompletions } from '@/lib/whimsy/reading-stats';
import { bookMetadataFields } from '@/lib/whimsy/books';
import { fullBookRecord } from '@/lib/books/finish';
import { acceptableRating } from '@/lib/books/completion';
import { BOOK_STATUS_ORDER, BOOK_STATUS_SHORT } from '@/lib/books/status';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { useToday } from '@native/data/hooks';
import { supabase } from '@native/lib/supabase';

type Form = { title: string; author: string; totalPages: string; currentPage: string; format: NonNullable<Book['format']>; status: Book['status']; startedOn: string; finishedOn: string; rating: string; review: string };
const num = (v: string) => (v.trim() ? Number(v) : undefined);

/**
 * Add or edit a book with the web editor's rules (components/whimsy/Bookshelf.tsx saveBook): the same record shape,
 * reads through editorReadFields (finishing closes the read in progress, reading again after finished opens a new
 * read), catalog details kept via bookMetadataFields, revision-checked and idempotent per attempt.
 */
export function BookEditor({ book, visible, onClose, onSaved }: { book: Book | null; visible: boolean; onClose: () => void; onSaved: () => void }) {
  const today = useToday();
  const [f, setF] = useState<Form | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [commandId, setCommandId] = useState('');
  useEffect(() => {
    if (!visible) return;
    setError(''); setCommandId(crypto.randomUUID());
    setF({ title: book?.title ?? '', author: book?.author ?? '', totalPages: book?.totalPages ? String(book.totalPages) : '', currentPage: String(book?.currentPage ?? 0), format: book?.format ?? 'physical', status: book?.status ?? 'planned',
      startedOn: book?.startedOn ?? (book ? '' : today), finishedOn: book?.finishedOn ?? '', rating: book?.rating ? String(book.rating) : '', review: book?.finalThoughts ?? '' });
  }, [visible, book?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!f) return null;
  const set = (p: Partial<Form>) => setF({ ...f, ...p });
  async function save() {
    if (!f || busy) return;
    try {
      const title = f.title.trim(), totalPages = num(f.totalPages), currentPage = num(f.currentPage) ?? 0, rating = num(f.rating);
      if (!title) throw Error('A book title is required.');
      if (totalPages !== undefined && (!Number.isInteger(totalPages) || totalPages < 1)) throw Error('Total pages must be a whole number.');
      if (!Number.isInteger(currentPage) || currentPage < 0 || (totalPages !== undefined && currentPage > totalPages)) throw Error('Page position exceeds the book length.');
      if (f.status === 'finished' && !f.finishedOn) throw Error('Choose a finish date.');
      if (rating !== undefined && !acceptableRating(rating, book?.rating)) throw Error('Choose a rating from half a star to five stars.');
      setBusy(true); setError('');
      const id = book?.id ?? crypto.randomUUID(), revision = book?.revision ?? 0, nowIso = new Date().toISOString();
      const readFields = editorReadFields(book ?? undefined, { status: f.status, startedOn: f.startedOn, finishedOn: f.finishedOn, reads: book ? bookCompletions(book) : [], rating, review: f.review, unassigned: {} }, { id, revision }, today);
      const record = {
        id, title, author: f.author.trim(), genre: book?.genre ?? '', coverUrl: book?.coverUrl ?? '', format: f.format, ...(totalPages ? { totalPages } : {}), startingPage: book?.startingPage ?? 0, currentPage,
        positionUpdatedAt: book?.currentPage === currentPage ? book?.positionUpdatedAt ?? nowIso : nowIso, positionDate: book?.currentPage === currentPage ? book?.positionDate ?? today : today,
        ...readFields, ...(book?.archivedAt ? { archivedAt: book.archivedAt } : {}), ...(book?.favorite ? { favorite: true } : {}), reviewEmojis: book?.reviewEmojis ?? [],
        ...(book ? bookMetadataFields(book) : {}), ...(f.review.trim() && !readFields.completions?.length ? { finalThoughts: f.review.trim() } : {}),
      };
      await saveWhimsyRecord(supabase(), 'books', { record: record as never, expectedRevision: revision, commandId });
      onSaved(); onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'That book could not be saved. Nothing was changed.'); }
    finally { setBusy(false); }
  }
  async function archive() {
    if (!book) return;
    try { await saveWhimsyRecord(supabase(), 'books', { record: fullBookRecord(book, { archivedAt: book.archivedAt ? undefined : new Date().toISOString() }) as never, expectedRevision: book.revision, commandId: crypto.randomUUID() }); onSaved(); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Not saved.'); }
  }
  return (
    <MuseDrawer visible={visible} title={book ? 'Edit book' : 'Add a book'} onClose={onClose} onDone={save} doneDisabled={busy || !f.title.trim()}>
      <Field label="Title" value={f.title} onChangeText={(title) => set({ title })} maxLength={300} autoFocus={!book} />
      <Field label="Author" value={f.author} onChangeText={(author) => set({ author })} maxLength={300} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Pages" keyboardType="number-pad" value={f.totalPages} onChangeText={(t) => set({ totalPages: t.replace(/\D/g, '') })} /></View>
        <View style={{ flex: 1 }}><Field label="On page" keyboardType="number-pad" value={f.currentPage} onChangeText={(t) => set({ currentPage: t.replace(/\D/g, '') })} /></View>
      </View>
      <Segmented value={f.format} onChange={(format) => set({ format })} options={[{ value: 'physical', label: 'Print' }, { value: 'ebook', label: 'Ebook' }, { value: 'audiobook', label: 'Audio' }]} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{BOOK_STATUS_ORDER.map((s) => <Chip key={s} label={BOOK_STATUS_SHORT[s]} selected={f.status === s} onPress={() => set({ status: s, ...(s === 'reading' && !f.startedOn ? { startedOn: today } : {}), ...(s === 'finished' && !f.finishedOn ? { finishedOn: today } : {}) })} />)}</View>
      {f.status !== 'planned' ? <DateField label="Started" value={f.startedOn || undefined} optional onChange={(d) => set({ startedOn: d ?? '' })} /> : null}
      {f.status === 'finished' ? <>
        <DateField label="Finished" value={f.finishedOn || undefined} onChange={(d) => set({ finishedOn: d ?? '' })} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{[1, 2, 3, 3.5, 4, 4.5, 5].map((r) => <Chip key={r} label={`${r}★`} selected={Number(f.rating) === r} onPress={() => set({ rating: Number(f.rating) === r ? '' : String(r) })} />)}</View>
        <Field label="Final thoughts" multiline value={f.review} onChangeText={(review) => set({ review })} maxLength={5000} />
      </> : null}
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Button label={book ? 'Save' : 'Add to library'} onPress={save} busy={busy} />
      {book ? <Button kind="secondary" label={book.archivedAt ? 'Restore to library' : 'Archive'} onPress={archive} /> : null}
      {book ? <Button kind="danger" icon="trash" label="Delete book and its sessions" onPress={() => Alert.alert('Delete this book?', 'Its reading sessions are deleted too. Archive keeps everything.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteBookWithSessions(supabase(), book.id, book.revision, crypto.randomUUID()).then(() => { onSaved(); onClose(); router.back(); }).catch((e) => setError(e instanceof Error ? e.message : 'Not deleted.')); } }])} /> : null}
      <Text variant="meta" tone="muted">Catalog search, covers, series and rereads: Muse Web.</Text>
    </MuseDrawer>
  );
}
