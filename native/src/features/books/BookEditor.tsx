import React, { useEffect, useRef, useState } from 'react';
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
import { metadataSource, type BookCandidate } from '@/lib/books/metadata';
import { bookComic, formatContributors, formatRuns, parseContributors, parseIssueList, type ComicDetails, type ComicPublicationType } from '@/lib/books/comics';
import { MuseModal } from '@native/components/MuseModal';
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
  return (
    <MuseModal size="tall" visible={visible} title={book ? 'Edit book' : 'Add a book'} onClose={onClose}>
      {visible ? <BookForm book={book} onClose={onClose} onSaved={onSaved} /> : null}
    </MuseModal>
  );
}

/** The editor's fields. From Books search, `candidate` fills them (and follows a newly chosen edition wherever the reader has not typed). */
export function BookForm({ book, candidate, initialStatus, onClose, onSaved }: { book: Book | null; candidate?: BookCandidate | null; initialStatus?: Book['status']; onClose: () => void; onSaved: () => void }) {
  const today = useToday();
  const [f, setF] = useState<Form | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [commandId, setCommandId] = useState('');
  const [comic, setComic] = useState<ComicDetails | undefined>(undefined);
  const imported = useRef<Partial<Form>>({});
  const fromCandidate = (k: BookCandidate): Partial<Form> => ({ title: k.title, author: k.authors.join(', '), totalPages: k.pageCount ? String(k.pageCount) : '', ...(k.format ? { format: k.format } : {}) });
  useEffect(() => {
    setError(''); setCommandId(crypto.randomUUID());
    const status = book?.status ?? initialStatus ?? 'planned';
    const base: Form = { title: book?.title ?? '', author: book?.author ?? '', totalPages: book?.totalPages ? String(book.totalPages) : '', currentPage: String(book?.currentPage ?? 0), format: book?.format ?? 'physical', status,
      startedOn: book?.startedOn ?? (book || status !== 'planned' ? '' : today), finishedOn: book?.finishedOn ?? (!book && status === 'finished' ? today : ''), rating: book?.rating ? String(book.rating) : '', review: book?.finalThoughts ?? '' };
    const next = !book && candidate ? fromCandidate(candidate) : {};
    imported.current = next;
    setComic(book ? bookComic(book) : candidate?.comic);
    setF({ ...base, ...next });
  }, [book?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // A different edition: replace only what the last import put there and the reader has not changed since.
  useEffect(() => {
    if (book || !candidate || !f) return;
    const next = fromCandidate(candidate), prev = imported.current, patch: Partial<Form> = {};
    for (const k of Object.keys(next) as (keyof Form)[]) if (f[k] === (prev[k] ?? (k === 'format' ? 'physical' : '')) && next[k] !== undefined) (patch as Record<string, unknown>)[k] = next[k];
    imported.current = next;
    if (Object.keys(patch).length) setF({ ...f, ...patch });
    // A different edition brings its own comic details, unless the reader corrected them by hand.
    if (comic?.source !== 'manual' && !comic?.unlinked) setComic(candidate.comic);
  }, [candidate?.key]); // eslint-disable-line react-hooks/exhaustive-deps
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
        id, title, author: f.author.trim(), genre: book?.genre ?? candidate?.genres.join(', ') ?? '', coverUrl: book?.coverUrl ?? candidate?.coverUrl ?? '', format: f.format, ...(totalPages ? { totalPages } : {}), startingPage: book?.startingPage ?? 0, currentPage,
        positionUpdatedAt: book?.currentPage === currentPage ? book?.positionUpdatedAt ?? nowIso : nowIso, positionDate: book?.currentPage === currentPage ? book?.positionDate ?? today : today,
        ...readFields, ...(book?.archivedAt ? { archivedAt: book.archivedAt } : {}), ...(book?.favorite ? { favorite: true } : {}), reviewEmojis: book?.reviewEmojis ?? [],
        ...(book ? bookMetadataFields(book) : candidate ? { ...((candidate.isbn13 ?? candidate.isbn10) ? { isbn: candidate.isbn13 ?? candidate.isbn10 } : {}), ...(candidate.publisher ? { publisher: candidate.publisher } : {}), ...(candidate.publishedDate ? { publishedDate: candidate.publishedDate } : {}), ...(candidate.description ? { description: candidate.description } : {}), metadataSource: metadataSource(candidate) } : {}), ...(f.review.trim() && !readFields.completions?.length ? { finalThoughts: f.review.trim() } : {}),
      };
      // Comic details: the editor's value wins (it starts from the stored or verified details).
      if (comic) (record as Record<string, unknown>).comic = comic; else delete (record as Record<string, unknown>).comic;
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
    <>
      <Field label="Title" value={f.title} onChangeText={(title) => set({ title })} maxLength={300} autoFocus={!book && !candidate} />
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
      <ComicFields value={comic} onChange={setComic} />
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Button label={book ? 'Save' : 'Add to library'} onPress={save} busy={busy} />
      {book ? <Button kind="secondary" label={book.archivedAt ? 'Restore to library' : 'Archive'} onPress={archive} /> : null}
      {book ? <Button kind="danger" icon="trash" label="Delete book and its sessions" onPress={() => Alert.alert('Delete this book?', 'Its reading sessions are deleted too. Archive keeps everything.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteBookWithSessions(supabase(), book.id, book.revision, crypto.randomUUID()).then(() => { onSaved(); onClose(); router.back(); }).catch((e) => setError(e instanceof Error ? e.message : 'Not deleted.')); } }])} /> : null}
    </>
  );
}

/**
 * Comic details, as on the website's book editor (components/books/ComicDetailsFields.tsx): publication type,
 * contents and creators. What the reader types is their own (`source: 'manual'`) and lookups never overwrite it;
 * clearing detected contents unlinks them so detection can't add them back.
 */
function ComicFields({ value, onChange }: { value?: ComicDetails; onChange: (next: ComicDetails | undefined) => void }) {
  const [issues, setIssues] = useState(formatRuns(value?.unlinked ? [] : value?.issues));
  const [people, setPeople] = useState(formatContributors(value?.contributors));
  useEffect(() => { setIssues(formatRuns(value?.unlinked ? [] : value?.issues)); setPeople(formatContributors(value?.contributors)); }, [value?.type]); // eslint-disable-line react-hooks/exhaustive-deps
  const setType = (type: '' | ComicPublicationType) => onChange(type ? { ...(value ?? {}), type } : undefined);
  function commitIssues(text: string) {
    if (!value) return; const runs = parseIssueList(text);
    onChange(runs.length ? { ...value, issues: runs, source: 'manual', unlinked: undefined } : { ...value, issues: undefined, source: value.issues?.length ? 'manual' : value.source, unlinked: value.issues?.length ? true : value.unlinked });
  }
  function commitPeople(text: string) { if (!value) return; const list = parseContributors(text); onChange({ ...value, contributors: list.length ? list : undefined }); }
  const badIssues = !!issues.trim() && !parseIssueList(issues).length, badPeople = !!people.trim() && !parseContributors(people).length;
  const types: ['' | ComicPublicationType, string][] = [['', 'Not a comic'], ['issue', 'Single issue'], ['collected', 'Collected'], ['omnibus', 'Omnibus']];
  return (
    <View style={{ gap: 8 }}>
      <Text variant="eyebrow" tone="muted">Comic details</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{types.map(([t, label]) => <Chip key={label} label={label} selected={(value?.type ?? '') === t} onPress={() => setType(t)} />)}</View>
      {value ? <>
        <Field label={value.type === 'issue' ? 'Issue' : 'Collects'} placeholder={value.type === 'issue' ? 'Books of Doom #1' : 'Books of Doom #1–6'} value={issues} onChangeText={(t) => { setIssues(t); if (value && parseIssueList(t).length) commitIssues(t); }} onEndEditing={(e) => commitIssues(e.nativeEvent.text)} autoCapitalize="words" error={badIssues ? 'Write issues as “Series #1–6”, separated by commas.' : undefined} />
        {!badIssues ? <Text variant="meta" tone="muted">{value.unlinked ? 'Contents unlinked. Type issues here to link them again.' : value.source === 'description' ? 'From the publisher’s description. Correct or clear it if it’s wrong.' : value.issues?.length ? 'Entered by you.' : 'Add the issues this edition contains to track them across editions.'}</Text> : null}
        <Field label="Creators" placeholder="Ed Brubaker (Writer), Pablo Raimondi (Artist), Alex Ross (Cover)" value={people} onChangeText={(t) => { setPeople(t); if (value && parseContributors(t).length) commitPeople(t); }} onEndEditing={(e) => commitPeople(e.nativeEvent.text)} autoCapitalize="words" error={badPeople ? 'Give each creator a role in brackets, like “Alex Ross (Cover)”.' : undefined} />
      </> : null}
    </View>
  );
}
