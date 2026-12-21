import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { sameEdition, withEdition, type BookCandidate } from '@/lib/books/metadata';
import { addDiscoveredBook, discoveredBookDraft, distinctEditions, existingLibraryBook, type QuickStatus } from '@/lib/books/add-book';
import { saveReadingPlan } from '@/lib/books/finish';
import type { BookLookup, BookSeriesHit, SeriesHit } from '@/lib/books/series-discovery';
import { bookSeriesPrimary } from '@/lib/collections/models';
import { comicSummary, sequentialSeries } from '@/lib/books/comics';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { MuseButton, TOUCH, mixColor, rem } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { supabase, webAuthHeaders, webOrigin } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/previewMode';
import { useProfile } from '@native/data/session';
import { useToday } from '@native/data/hooks';
import { loadCollections, useCollections } from './Library';
import { loadBooks } from './shared';
import { BookForm } from './BookEditor';
import { FinishBook } from './FinishBook';
import { sampleBookLookup } from './sampleCatalog';
import { openSeries } from './SeriesPage';
import { savedSeriesFor } from '@/lib/books/series-save';
import { catalogSeriesKey } from '@/lib/books/return-nav';

const MIN_QUERY = 3, DEBOUNCE_MS = 350;
const quickStatusLabel: Record<QuickStatus, string> = { planned: 'To Be Read', reading: 'Currently Reading', finished: 'Already read' };
const facts = (c: BookCandidate) => [c.year, c.pageCount ? `${c.pageCount} pages` : null, c.formatLabel, c.publisher].filter(Boolean).join(' · ');
const editionLine = (e: BookCandidate) => [e.formatLabel ?? 'Format not listed', e.year, e.pageCount ? `${e.pageCount} pages` : undefined, e.language].filter(Boolean).join(' · ');

/** The web's /api/books routes signed by webAuthHeaders (lib/supabase.ts). Sample mode answers from a local catalog and never calls a hosted service. */
async function post<T>(path: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  if (PREVIEW) return sampleBookLookup(path, body) as T;
  const response = await fetch(`${webOrigin}${path}`, { method: 'POST', credentials: 'omit', headers: (await webAuthHeaders(true)) ?? { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(typeof (data as { error?: unknown }).error === 'string' ? (data as { error: string }).error : 'Book search is unavailable right now.');
  return data as T;
}
/** Series chips per result, remembered for the session so refining a query never drops them. */
const chipMemo = new Map<string, BookSeriesHit[]>();

/** .muse-book-search-thumb: a remote cover, or the title's first letter on the secondary wash. */
/**
 * A result cover. Search providers' small previews often don't exist (Google's smallThumbnail, Open Library's
 * medium size), while the full cover saved on adding does — so each listed source is tried in turn.
 */
function Thumb({ src, fallback, title, w }: { src?: string; fallback?: string; title: string; w: number }) {
  const { theme: { c } } = useTheme();
  const sources = [src, fallback].filter((u, i, a): u is string => !!u && a.indexOf(u) === i);
  const [tried, setTried] = useState(0);
  const failed = tried >= sources.length;
  const setFailed = () => setTried((n) => n + 1);
  src = sources[tried];
  return (
    <View style={{ width: w, height: w * 1.5, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 6, borderBottomRightRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.secondary, 0.18, c.surfaceControl) }}>
      {src && !failed ? <Image source={{ uri: src }} key={src} onError={setFailed} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
        : <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.1), color: c.primary }}>{title.slice(0, 1) || '✦'}</Text>}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(0,0,0,.12)' }} />
    </View>
  );
}

/** The words the reader typed, lit inside a title (mark: accent ink, underlined). */
function Highlight({ text, query, style }: { text: string; query: string; style: object }) {
  const { theme: { c } } = useTheme();
  const quiet = new Set(['the', 'and', 'for', 'with', 'from', 'into']);
  const words = [...new Set(query.toLowerCase().split(/\s+/).filter((w) => w.length >= 3 && !quiet.has(w)).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))];
  if (!words.length) return <Text style={style} numberOfLines={3}>{text}</Text>;
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'));
  return <Text style={style} numberOfLines={3}>{parts.map((p, i) => i % 2 ? <Text key={i} style={{ color: c.primary, textDecorationLine: 'underline', textDecorationColor: mixColor(c.primary, 0.4) }}>{p}</Text> : p)}</Text>;
}

/** QuickAddButton: To Be Read · Reading now · Read, one joined control. */
function QuickAdd({ label, busy, disabled, onAdd }: { label: string; busy: boolean; disabled: boolean; onAdd: (s: QuickStatus) => void }) {
  const { theme: { c } } = useTheme();
  const [last, setLast] = useState<QuickStatus>('planned');
  const items: [QuickStatus, string, string, string][] = [['planned', 'bookmark', 'To Be Read', `Add ${label} to To Be Read`], ['reading', 'book', 'Reading now', `Add ${label} to Currently Reading`], ['finished', 'check', 'Read', `Add ${label} as already read`]];
  return (
    <View accessibilityRole="none" accessibilityLabel={`Add ${label}`} style={{ flexDirection: 'row', borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, overflow: 'hidden' }}>
      {items.map(([s, icon, text, a11y], i) => (
        <Pressable key={s} accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled || busy} onPress={() => { tap(); setLast(s); onAdd(s); }}
          style={({ pressed }) => ({ flex: 1, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 8, borderLeftWidth: i ? 1 : 0, borderColor: c.border, backgroundColor: pressed ? mixColor(c.primary, 0.12) : 'transparent', opacity: disabled || busy ? 0.55 : 1 })}>
          {busy && last === s ? <ActivityIndicator size="small" color={c.primary} /> : <Icon name={icon} size={16} color={c.primary} />}
          <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.76), color: c.text }}>{text}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type Search = { status: 'idle' | 'loading' | 'done' | 'error'; results: BookCandidate[]; message?: string; attribution: string[]; page?: number; hasMore?: boolean; more?: 'loading' | 'error' };
type EditionPick = { candidate: BookCandidate; editions: BookCandidate[]; status: QuickStatus; lookup: BookLookup | null };
type Stage = { kind: 'search' } | { kind: 'edition'; pick: EditionPick } | { kind: 'review'; book: BookCandidate | null; status: QuickStatus; editions: BookCandidate[]; loading: boolean; failed: boolean; edition: string | null };

/**
 * components/whimsy/BookSearch.tsx + QuickAdd.tsx on a phone, in one drawer: search the catalog (the web's own
 * /api/books/search), see where a result sits in its series, Quick Add as To Be Read or Reading now (Which edition?
 * asks when the choice matters), or "Add with details…" to pick an edition and finish the form. Read (already read)
 * opens the details form set to Finished. Nothing saves until one of those is chosen.
 */
type Finishing = { book: Book; isNew: boolean; draft: ReturnType<typeof discoveredBookDraft> | null; args: Parameters<typeof addDiscoveredBook>[1] };

export function AddBookSheet({ visible, books, sessions = [], onClose }: { visible: boolean; books: Book[]; sessions?: readonly ReadingSession[]; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const profile = useProfile();
  const today = useToday();
  const collections = useCollections();
  const [query, setQuery] = useState(''), [search, setSearch] = useState<Search>({ status: 'idle', results: [], attribution: [] });
  const [expanded, setExpanded] = useState<string | null>(null), [pending, setPending] = useState<string | null>(null), [error, setError] = useState('');
  const [stage, setStage] = useState<Stage>({ kind: 'search' });
  const [toast, setToast] = useState<{ book: Book; existing: boolean } | null>(null);
  const [chipVersion, setChipVersion] = useState(0);
  const [tab, setTab] = useState<'books' | 'series'>('books');
  const [seriesSearch, setSeriesSearch] = useState<{ term: string; results: SeriesHit[]; loading: boolean }>({ term: '', results: [], loading: false });
  const [finishing, setFinishing] = useState<Finishing | null>(null), [finishBusy, setFinishBusy] = useState(false), [finishError, setFinishError] = useState('');
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null), abort = useRef<AbortController | null>(null), edAbort = useRef<AbortController | null>(null);
  const live = books.filter((b) => !b.archivedAt);
  useEffect(() => () => { if (debounce.current) clearTimeout(debounce.current); abort.current?.abort(); edAbort.current?.abort(); }, []);
  useEffect(() => { if (!visible) { setStage({ kind: 'search' }); setToast(null); setError(''); } }, [visible]);
  useEffect(() => {
    const waiting = search.results.filter((b) => !chipMemo.has(b.key)).slice(0, 12); if (search.status !== 'done' || !waiting.length) return;
    const ctl = new AbortController();
    post<{ chips: Record<string, BookSeriesHit[]> }>('/api/books/series', { action: 'chips', books: waiting.map((b) => ({ key: b.key, title: b.title, authors: b.authors, isbn13: b.isbn13 })) }, ctl.signal)
      .then((d) => { for (const b of waiting) chipMemo.set(b.key, d.chips?.[b.key] ?? []); setChipVersion((v) => v + 1); }).catch(() => undefined);
    return () => ctl.abort();
  }, [search]);

  // useSeriesSearch: one debounced series-name search per term (the Series tab).
  useEffect(() => {
    const t = query.trim(); if (t.length < MIN_QUERY) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      setSeriesSearch({ term: t, results: [], loading: true });
      post<{ results?: SeriesHit[] }>('/api/books/series', { action: 'search', query: t }, ctl.signal)
        .then((d) => { if (!ctl.signal.aborted) setSeriesSearch({ term: t, results: Array.isArray(d?.results) ? d.results : [], loading: false }); })
        .catch(() => { if (!ctl.signal.aborted) setSeriesSearch({ term: t, results: [], loading: false }); });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [query]);
  /** The next page of results, appended; books already listed (same ISBN, key, or title and author) are skipped. */
  function loadMore() {
    const term = query.trim(), page = (search.page ?? 0) + 1;
    if (!search.hasMore || search.more === 'loading' || term.length < MIN_QUERY) return;
    const ctl = new AbortController(); abort.current = ctl; setSearch((s) => ({ ...s, more: 'loading' }));
    post<{ results: BookCandidate[]; hasMore?: boolean }>('/api/books/search', { query: term, page }, ctl.signal)
      .then((d) => { if (ctl.signal.aborted) return; setSearch((s) => {
        const seen = new Set(s.results.flatMap((b) => [b.key, b.isbn13 ?? '', `${b.title.toLowerCase()}|${(b.authors[0] ?? '').toLowerCase()}`]).filter(Boolean));
        const next = (Array.isArray(d.results) ? d.results : []).filter((b) => !seen.has(b.key) && !(b.isbn13 && seen.has(b.isbn13)) && !seen.has(`${b.title.toLowerCase()}|${(b.authors[0] ?? '').toLowerCase()}`));
        return { ...s, results: [...s.results, ...next], page, hasMore: d.hasMore === true, more: undefined };
      }); })
      .catch(() => { if (!ctl.signal.aborted) setSearch((s) => ({ ...s, more: 'error' })); });
  }
  function changeQuery(value: string) {
    setQuery(value); setExpanded(null); if (debounce.current) clearTimeout(debounce.current); abort.current?.abort();
    const term = value.trim(); if (term.length < MIN_QUERY) { setSearch({ status: 'idle', results: [], attribution: [] }); return; }
    debounce.current = setTimeout(() => {
      const ctl = new AbortController(); abort.current = ctl; setSearch((s) => ({ ...s, status: 'loading' }));
      post<{ results: BookCandidate[]; attribution: string[]; hasMore?: boolean }>('/api/books/search', { query: term }, ctl.signal)
        .then((d) => { if (!ctl.signal.aborted) setSearch({ status: 'done', results: Array.isArray(d.results) ? d.results : [], attribution: Array.isArray(d.attribution) ? d.attribution : [], page: 0, hasMore: d.hasMore === true }); })
        .catch((e) => { if (!ctl.signal.aborted) setSearch({ status: 'error', results: [], attribution: [], message: e instanceof Error ? e.message : 'Book search is unavailable right now.' }); });
    }, DEBOUNCE_MS);
  }
  const editionsFor = (b: BookCandidate, signal?: AbortSignal) => b.workKey || b.isbn13 ? post<{ editions: BookCandidate[]; description?: string }>('/api/books/editions', { workKey: b.workKey, isbn: b.isbn13, title: b.title, authors: b.authors }, signal) : Promise.resolve({ editions: [] as BookCandidate[], description: undefined });
  /** "Add with details…" (or Read): the form receives this book while its editions load, so cover and pages can follow the edition. */
  function review(book: BookCandidate | null, status: QuickStatus = 'planned') {
    edAbort.current?.abort();
    setStage({ kind: 'review', book, status, editions: [], loading: !!book && !!(book.workKey || book.isbn13), failed: false, edition: book ? book.editionKey ?? book.key : null });
    if (!book || !(book.workKey || book.isbn13)) return;
    const ctl = new AbortController(); edAbort.current = ctl;
    editionsFor(book, ctl.signal).then((d) => {
      if (ctl.signal.aborted) return;
      const raw = Array.isArray(d.editions) ? d.editions : [], match = raw.find((e) => sameEdition(book, e)), list = match ? [match, ...raw.filter((e) => e !== match)] : raw;
      const described = !book.description && d.description ? { ...book, description: d.description } : book;
      setStage((s) => s.kind === 'review' ? { ...s, editions: list, loading: false, book: match ? withEdition(described, match) : described, edition: match ? match.key : s.edition } : s);
    }).catch(() => { if (!ctl.signal.aborted) setStage((s) => s.kind === 'review' ? { ...s, loading: false, failed: true } : s); });
  }
  async function finalize(chosen: BookCandidate, status: QuickStatus, lookup: BookLookup | null) {
    const result = await addDiscoveredBook({ client: supabase(), userId: profile.id, today, books, records: collections.records }, { candidate: chosen, status, lookup });
    await Promise.all([loadBooks(true), loadCollections(true)]);
    setToast({ book: result.book, existing: result.existing });
  }
  /** Already read: the edition chosen, the book drafted (or found on the shelf), waiting for Finish Book. Nothing is saved yet. */
  function startFinishing(chosen: BookCandidate, lookup: BookLookup | null) {
    const args = { candidate: chosen, status: 'finished' as const, lookup };
    const draft = discoveredBookDraft({ today, books }, args);
    setFinishError('');
    setFinishing('existing' in draft ? { book: draft.existing, isNew: false, draft: null, args } : { book: draft.draft, isNew: true, draft, args });
  }
  /** Finish Book's single save: the new book with its finished read (or the shelf book's read) in one write. */
  async function saveFinished(state: Finishing, plan: Parameters<typeof saveReadingPlan>[1]['plan']) {
    if (finishBusy) return; setFinishBusy(true); setFinishError('');
    try {
      let book = state.book, existing = !state.isNew;
      if (state.isNew && state.draft) { const r = await addDiscoveredBook({ client: supabase(), userId: profile.id, today, books, records: collections.records }, { ...state.args, finish: { plan, sessions, timeZone: profile.timeZone, draft: state.draft } }); book = r.book; existing = r.existing; }
      else await saveReadingPlan(supabase(), { book, plan, sessions, timeZone: profile.timeZone, today });
      await Promise.all([loadBooks(true), loadCollections(true)]);
      setFinishing(null); setStage({ kind: 'search' }); setToast({ book, existing });
    } catch (e) { const m = (e as { message?: unknown } | null)?.message; setFinishError(typeof m === 'string' && m ? m : 'That book could not be saved. Nothing was changed.'); }
    finally { setFinishBusy(false); }
  }
  /** Quick Add (useQuickAdd.start): owned books are never duplicated; editions are asked about only when they differ. */
  async function quick(book: BookCandidate, status: QuickStatus) {
    if (pending) return;
    const owned = existingLibraryBook(live, book);
    // Already read for a book on the shelf finishes (or adds a past read to) that same book: never a duplicate.
    if (owned && status === 'finished') { setFinishError(''); setFinishing({ book: owned, isNew: false, draft: null, args: { candidate: null, status: 'finished', lookup: null } }); return; }
    if (owned) { setToast({ book: owned, existing: true }); return; }
    setPending(book.key); setError('');
    try {
      const [eds, lookup] = await Promise.all([
        editionsFor(book).catch(() => ({ editions: [] as BookCandidate[], description: undefined })),
        PREVIEW ? Promise.resolve(null) : post<BookLookup>('/api/books/series', { action: 'book', title: book.title, author: book.authors[0] ?? '', isbn: book.isbn13, workKey: book.workKey }).catch(() => null),
      ]);
      const described = !book.description && eds.description ? { ...book, description: eds.description } : book;
      const choices = distinctEditions(described, eds.editions ?? []);
      if (choices.length > 1) { setStage({ kind: 'edition', pick: { candidate: described, editions: choices, status, lookup } }); return; }
      const match = (eds.editions ?? []).find((e) => sameEdition(described, e)), chosen = match ? withEdition(described, match) : described;
      if (status === 'finished') { startFinishing(chosen, lookup); return; }
      await finalize(chosen, status, lookup);
    } catch (e) { setError(e instanceof Error ? e.message : 'That book could not be added. Nothing was changed.'); }
    finally { setPending(null); }
  }
  async function chooseEdition(pick: EditionPick, edition: BookCandidate, status: QuickStatus) {
    const chosen = sameEdition(pick.candidate, edition) ? pick.candidate : withEdition(pick.candidate, edition);
    if (status === 'finished') { setStage({ kind: 'search' }); startFinishing(chosen, pick.lookup); return; }
    setStage({ kind: 'search' }); setPending(pick.candidate.key); setError('');
    try { await finalize(chosen, status, pick.lookup); } catch (e) { setError(e instanceof Error ? e.message : 'That book could not be added. Nothing was changed.'); } finally { setPending(null); }
  }

  const term = query.trim(), ready = term.length >= MIN_QUERY;
  const status = search.status === 'loading' ? 'Searching…' : search.status === 'error' ? search.message ?? 'Book search is unavailable right now.' : search.status === 'done' ? (search.results.length ? '' : 'No books match yet. Try the author, a shorter title, or an ISBN.') : term && !ready ? 'Keep typing…' : '';
  const ownedSeries = (book: Book) => collections.records.seriesMembers.filter((m) => m.book_id === book.id && !m.hidden).map((m) => ({ m, s: collections.records.series.find((x) => x.id === m.series_id) })).filter((x) => x.s && x.s.kind === 'book');
  const badge = (key: string, label: string, seriesKey: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={`Open the series: ${label}`} onPress={() => { tap(); close(); openSeries(seriesKey); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 30, paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.primary, 0.42, c.border), backgroundColor: mixColor(c.primary, 0.12, c.surfaceControl) }}>
      <Icon name="series" size={13} color={c.primary} /><Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: rem(0.75), color: c.text }}>{label}</Text>
    </Pressable>
  );
  const savedSeriesRows = ready ? collections.records.series.filter((x) => x.kind === 'book' && x.title.toLowerCase().includes(term.toLowerCase())) : [];
  const catalogRows = (seriesSearch.term === term ? seriesSearch.results : []).filter((h) => !savedSeriesRows.some((x) => x.catalog_source === h.source && x.catalog_id === h.id));
  const seriesCount = savedSeriesRows.length + catalogRows.length;
  /** .muse-series-results row: a fan of up to three covers, the name, author and counts. */
  const seriesRow = (key: string, title: string, by: string, detail: string, covers: string[], onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={`Open the series ${title}`} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? mixColor(c.primary, 0.08, c.surfaceRaised) : c.surfaceRaised })}>
      <View style={{ width: 64, height: 60 }}>
        {(covers.length ? covers.slice(0, 3) : ['']).map((u, i) => <View key={i} style={{ position: 'absolute', left: i * 12, top: i * 2, transform: [{ rotate: `${(i - 1) * 5}deg` }], zIndex: 3 - i }}><Thumb src={u || undefined} title={title} w={38} /></View>)}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Highlight text={title} query={term} style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1), color: c.text }} />
        <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted }}>{by}</Text>
        {detail ? <Text numberOfLines={2} style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{detail}</Text> : null}
      </View>
      <Icon name="arrow" size={16} color={c.muted} />
    </Pressable>
  );
  const close = () => { setQuery(''); setSearch({ status: 'idle', results: [], attribution: [] }); onClose(); };

  if (visible && finishing) return <FinishBook key={finishing.book.id} book={finishing.book} today={today} timeZone={profile.timeZone} busy={finishBusy} error={finishError}
    context={finishing.isNew ? 'add' : finishing.book.status === 'finished' ? 'past-read' : 'add'} sessions={sessions}
    onSave={({ plan }) => void saveFinished(finishing, plan)} onClose={() => { setFinishing(null); setFinishError(''); }} />;
  const title = stage.kind === 'edition' ? 'Which edition?' : 'Add a book';
  return (
    <MuseDrawer visible={visible} title={title} onClose={stage.kind === 'search' ? close : () => setStage({ kind: 'search' })}>
      {stage.kind === 'edition' ? <EditionChoice pick={stage.pick} onChoose={(e, s) => void chooseEdition(stage.pick, e, s)} onCancel={() => setStage({ kind: 'search' })} />
        : stage.kind === 'review' ? (
          <>
            {stage.book ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
                <Thumb src={stage.book.coverUrl ?? stage.book.thumbnailUrl} fallback={stage.book.thumbnailUrl} title={stage.book.title} w={48} />
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text numberOfLines={2} style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1), color: c.text }}>{stage.book.title}</Text><Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>{stage.book.authors.join(', ') || 'Author not listed'}</Text></View>
                <Pressable accessibilityRole="button" onPress={() => setStage({ kind: 'search' })} hitSlop={8}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.8), color: c.primary }}>Back to results</Text></Pressable>
              </View>
            ) : null}
            {stage.loading ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>Looking for other editions…</Text> : null}
            {stage.book && stage.editions.length > 1 ? (
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.76), color: c.text }}>Choose an edition <Text style={{ fontFamily: fonts.ui, color: c.muted }}>· covers, pages and ISBN follow your choice</Text></Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 3 }}>
                  {stage.editions.map((e) => { const on = stage.edition === e.key; return (
                    <Pressable key={e.key} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${e.title}, ${editionLine(e)}`} onPress={() => { tap(); setStage((s) => s.kind === 'review' && s.book ? { ...s, edition: e.key, book: withEdition(s.book, e) } : s); }}
                      style={{ width: 84, alignItems: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 10, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? mixColor(c.primary, 0.12, c.surfaceControl) : c.surfaceControl, borderBottomWidth: on ? 3 : 1, borderBottomColor: on ? c.secondary : c.border }}>
                      <Thumb src={e.coverUrl ?? e.thumbnailUrl} fallback={e.thumbnailUrl} title={e.title} w={48} />
                      <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.text }}>{e.formatLabel ?? 'Edition'}</Text>
                      <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.66), color: c.muted }}>{[e.year, e.pageCount ? `${e.pageCount} pp` : undefined].filter(Boolean).join(' · ') || 'Details not listed'}</Text>
                    </Pressable>); })}
                </ScrollView>
              </View>
            ) : null}
            {stage.failed ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>Other editions couldn’t load. The details below are still yours to edit.</Text> : null}
            <BookForm book={null} candidate={stage.book} initialStatus={stage.status} onClose={close} onSaved={() => { void loadBooks(true); void loadCollections(true); }} />
          </>
        ) : (
          <>
            {toast ? (
              <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingLeft: 12, borderRadius: 18, borderWidth: 1, borderColor: mixColor(c.success, 0.45, c.border), backgroundColor: c.surfaceRaised }}>
                <Thumb src={toast.book.coverUrl || undefined} title={toast.book.title} w={38} />
                <View style={{ flex: 1, minWidth: 0, gap: 1 }}><Text numberOfLines={1} style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(0.98), color: c.text }}>{toast.book.title}</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>{toast.existing ? 'is already on your shelf' : 'is on your shelf'}</Text></View>
                <MuseButton label="Open" height={40} style={{ paddingHorizontal: 18 }} onPress={() => { const id = toast.book.id; close(); router.push({ pathname: '/books/[id]', params: { id } }); }} />
                <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={6} onPress={() => setToast(null)} style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={16} color={c.muted} /></Pressable>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 15, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
              <Icon name="search" size={17} color={c.muted} />
              <TextInput accessibilityLabel="Search books" value={query} onChangeText={changeQuery} placeholder="Title, author, or ISBN" placeholderTextColor={c.muted} autoFocus autoCorrect={false} returnKeyType="search" style={{ flex: 1, minHeight: 48, color: c.text, fontFamily: fonts.ui, fontSize: 16 }} />
              {query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => changeQuery('')} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={16} color={c.muted} /></Pressable> : null}
            </View>
            {ready ? <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
              {(['books', 'series'] as const).map((id) => {
                const on = tab === id, n = id === 'books' ? (search.status === 'done' ? String(search.results.length) : search.status === 'loading' ? '…' : '') : (seriesSearch.loading && !seriesCount ? '…' : seriesCount ? String(seriesCount) : '');
                return (
                  <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tap(); setTab(id); }} style={{ flex: 1, minHeight: 38, borderRadius: 999, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: on ? 1 : 0, borderColor: c.selectedBorder }}>
                    {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} /> : null}
                    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: on ? c.selectedText : c.text }}>{id === 'books' ? 'Books' : 'Series'}</Text>
                    {n ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.72), color: on ? c.selectedText : c.muted }}>{n}</Text> : null}
                  </Pressable>
                );
              })}
            </View> : null}
            {ready && tab === 'series' ? (
              <View accessibilityLabel="Matching series" style={{ gap: 8 }}>
                {!seriesCount && !seriesSearch.loading ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>No series by that name yet. Try the series’ own name, like “Throne of Glass”.</Text> : null}
                {seriesSearch.loading && !seriesCount ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>Searching series…</Text> : null}
                {savedSeriesRows.map((s) => {
                  const members = collections.records.seriesMembers.filter((m) => m.series_id === s.id && !m.hidden && m.role !== 'collection').sort((a, b) => a.sequence - b.sequence);
                  const covers = members.map((m) => live.find((b) => b.id === m.book_id)?.coverUrl || m.catalog_cover_url).filter((u): u is string => !!u);
                  return seriesRow(s.id, s.title, s.catalog_author ? `by ${s.catalog_author}` : 'Your series', `${bookSeriesPrimary(collections.records.seriesMembers.filter((m) => m.series_id === s.id)).primary.length} primary books · ${members.filter((m) => m.book_id).length} on your shelf`, covers, () => { close(); openSeries(s.id); });
                })}
                {catalogRows.map((h) => seriesRow(`${h.source}:${h.id}`, h.title, h.author ? `by ${h.author}` : 'Author not listed', [h.primaryCount !== null ? `${h.primaryCount} primary books` : h.totalCount !== null ? `${h.totalCount} entries` : null, h.sampleTitles?.length ? h.sampleTitles.join(', ') : null].filter(Boolean).join(' · '), h.covers ?? (h.coverUrl ? [h.coverUrl] : []), () => { close(); openSeries(savedSeriesFor({ source: h.source, id: h.id, title: h.title }, collections.records.series)?.id ?? catalogSeriesKey(h.source, h.id)); }))}
              </View>
            ) : null}
            {!term ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 22, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border }}>
                <Icon name="book" size={22} color={c.primary} />
                <View style={{ flex: 1, gap: 3 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.92), color: c.text }}>Search for a book to add it.</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted }}>Books show where they sit in their series.</Text></View>
              </View>
            ) : null}
            {tab === 'books' && status ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: search.status === 'error' ? c.urgency : c.muted }}>{status}</Text> : null}
            {error ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.urgency }}>{error}</Text> : null}
            {tab === 'books' && search.status === 'loading' && !search.results.length ? [0, 1, 2].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12 }}>
                <View style={{ width: 48, height: 72, borderRadius: 5, backgroundColor: mixColor(c.text, 0.08) }} />
                <View style={{ flex: 1, justifyContent: 'center', gap: 8 }}><View style={{ height: 15, width: '55%', borderRadius: 6, backgroundColor: mixColor(c.text, 0.08) }} /><View style={{ height: 11, width: '70%', borderRadius: 6, backgroundColor: mixColor(c.text, 0.08) }} /><View style={{ height: 11, width: '40%', borderRadius: 6, backgroundColor: mixColor(c.text, 0.08) }} /></View>
              </View>)) : null}
            {tab === 'books' && ready && search.results.length ? (
              <View accessibilityLabel="Matching books" style={{ opacity: search.status === 'loading' ? 0.6 : 1 }}>
                {search.results.map((book) => {
                  const owned = existingLibraryBook(live, book), saved = owned ? ownedSeries(owned) : [];
                  const hits = saved.length || chipVersion < 0 ? [] : chipMemo.get(book.key) ?? [];
                  const open = expanded === book.key;
                  return (
                    <View key={book.key} style={{ gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderColor: c.border }}>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? null : book.key)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 4, margin: -4, borderRadius: 12, backgroundColor: pressed ? mixColor(c.text, 0.05) : 'transparent' })}>
                        <Thumb src={book.coverUrl ?? book.thumbnailUrl} fallback={book.thumbnailUrl} title={book.title} w={48} />
                        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                          <Highlight text={book.title} query={term} style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1), lineHeight: rem(1) * 1.22, color: c.text }} />
                          <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>{book.authors.length ? `by ${book.authors.join(', ')}` : 'Author not listed'}</Text>
                          {facts(book) ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>{facts(book)}</Text> : null}
                        </View>
                      </Pressable>
                      {owned ? (
                        <Pressable accessibilityRole="button" onPress={() => { close(); router.push({ pathname: '/books/[id]', params: { id: owned.id } }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.success, 0.45, c.border), backgroundColor: mixColor(c.success, 0.12) }}>
                          <Icon name="check" size={14} color={c.success} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.78), color: c.text }}>On your shelf</Text>
                        </Pressable>
                      ) : <QuickAdd label={book.title} busy={pending === book.key} disabled={!!pending && pending !== book.key} onAdd={(s) => void quick(book, s)} />}
                      {book.comic ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.76), color: c.secondary }}>{comicSummary(book.comic)}</Text> : null}
                      {saved.length || hits.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {saved.map(({ m, s }) => badge(m.id, `${m.position_known && sequentialSeries(s!.title, book.comic) ? `#${Number(m.sequence)}${s!.catalog_primary_count && Number.isInteger(Number(m.sequence)) ? ` of ${s!.catalog_primary_count}` : ''} in ` : ''}${s!.title}`, s!.id))}
                        {hits.slice(0, 1).map((h) => badge(`${h.bookId}:${h.series.id}`, `${h.position !== null && sequentialSeries(h.series.title, book.comic) ? `#${h.position}${h.series.primaryCount !== null && Number.isInteger(h.position) ? ` of ${h.series.primaryCount}` : ''} in ` : sequentialSeries(h.series.title, book.comic) ? 'Part of ' : 'Listed in '}${h.series.title}`, savedSeriesFor({ source: h.series.source, id: h.series.id, title: h.series.title }, collections.records.series)?.id ?? catalogSeriesKey(h.series.source, h.series.id)))}
                      </View> : null}
                      {open ? (
                        <View style={{ gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderLeftWidth: 2, borderColor: mixColor(c.secondary, 0.55), borderTopRightRadius: 12, borderBottomRightRadius: 12, backgroundColor: mixColor(c.secondary, 0.06, c.surfaceSubtle) }}>
                          {book.description ? <Text style={{ fontFamily: fonts.editorial, fontSize: rem(0.9), lineHeight: rem(0.9) * 1.5, color: c.text }}>{book.description.length > 420 ? `${book.description.slice(0, 420).replace(/\s+\S*$/, '')}…` : book.description}</Text>
                            : <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>No synopsis from this source. You can add one after saving.</Text>}
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            {book.editionCount && book.editionCount > 1 ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{book.editionCount} editions</Text> : null}
                            {!owned ? <MuseButton label="Add with details…" height={38} style={{ marginLeft: 'auto', paddingHorizontal: 16 }} onPress={() => review(book)} /> : null}
                          </View>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
                {search.hasMore || search.more === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel="Show more results" disabled={search.more === 'loading'} onPress={() => { tap(); loadMore(); }}
                  style={({ pressed }) => ({ marginTop: 10, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: pressed ? c.washSecondary : c.surfaceControl })}>
                  {search.more === 'loading' ? <ActivityIndicator size="small" color={c.primary} /> : null}
                  <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: c.text }}>{search.more === 'loading' ? 'Finding more…' : search.more === 'error' ? 'Couldn’t load more. Try again' : 'Show more results'}</Text>
                </Pressable> : null}
              </View>
            ) : null}
            {tab === 'books' && search.attribution.length && search.results.length ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Book data from {search.attribution.join(' and ')}</Text> : null}
            <Pressable accessibilityRole="button" onPress={() => review(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: TOUCH }}>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.86), color: c.primary }}>Can’t find it? Add it by hand</Text><Icon name="arrow" size={14} color={c.primary} />
            </Pressable>
          </>
        )}
    </MuseDrawer>
  );
}

/** QuickAdd's EditionSheet: add as (status), then each distinct edition with its own Add. */
function EditionChoice({ pick, onChoose, onCancel }: { pick: EditionPick; onChoose: (e: BookCandidate, s: QuickStatus) => void; onCancel: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [status, setStatus] = useState<QuickStatus>(pick.status);
  const fmt = (e: BookCandidate) => e.formatLabel ?? (e.format === 'ebook' ? 'Ebook' : e.format === 'audiobook' ? 'Audiobook' : e.format === 'physical' ? 'Print' : e.publisher ?? 'Edition');
  return (
    <>
      <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.15), color: c.text }}>{pick.candidate.title}<Text style={{ fontFamily: fonts.ui, fontSize: rem(0.85), color: c.muted }}>{pick.candidate.authors[0] ? ` · ${pick.candidate.authors[0]}` : ''}</Text></Text>
      <View accessibilityLabel="Add as" style={{ flexDirection: 'row', gap: 3, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        {(Object.keys(quickStatusLabel) as QuickStatus[]).map((s) => { const on = status === s; return (
          <Pressable key={s} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); setStatus(s); }} style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent' }}>
            {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
            <Text numberOfLines={1} style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: rem(0.76), color: on ? c.selectedText : c.text }}>{quickStatusLabel[s]}</Text>
          </Pressable>); })}
      </View>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>Covers, page counts and ISBNs follow the edition you choose.</Text>
      <View>
        {pick.editions.map((e, i) => (
          <View key={e.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderColor: c.border }}>
            <Thumb src={e.thumbnailUrl ?? e.coverUrl} title={e.title} w={44} />
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.92), color: c.text }}>{fmt(e)}{i === 0 && pick.candidate.key === e.key ? <Text style={{ fontFamily: fonts.uiMedium, color: c.primary }}> · the one you found</Text> : null}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted }}>{[e.publisher, e.year, e.language, e.pageCount ? `${e.pageCount} pages` : null].filter(Boolean).join(' · ') || 'Details not listed'}</Text>
              {e.isbn13 ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.7), color: c.muted }}>ISBN {e.isbn13}</Text> : null}
            </View>
            <MuseButton label="Add" primary height={40} style={{ paddingHorizontal: 18 }} onPress={() => onChoose(e, status)} />
          </View>
        ))}
      </View>
      <MuseButton label="Cancel" onPress={onCancel} />
    </>
  );
}
