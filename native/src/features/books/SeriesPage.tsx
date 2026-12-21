import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import type { Book } from '@/lib/whimsy/models';
import type { Series, SeriesMember } from '@/lib/collections/models';
import type { SeriesCatalog } from '@/lib/books/series-discovery';
import { deleteSeries, saveSeriesMember } from '@/lib/collections/persistence';
import { addDiscoveredBook, discoveredBookDraft, type QuickStatus } from '@/lib/books/add-book';
import { saveReadingPlan } from '@/lib/books/finish';
import { catalogNeedsRefresh, saveDiscoveredSeries } from '@/lib/books/series-save';
import { catalogSeriesView, primaryBasisNote, seriesCompletion, seriesShelf, shelfStateLabel, type ShelfEntry } from '@/lib/books/series-view';
import { parseSeriesKey } from '@/lib/books/return-nav';
import { Screen } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Segmented, tap } from '@native/components/Controls';
import { ChoiceMenu, MuseButton, TOUCH, mixColor, rem } from '@native/components/MusePrimitives';
import { OverflowMenu } from '@native/components/OverflowMenu';
import { MuseModal } from '@native/components/MuseModal';
import { Empty, Loading } from '@native/components/Feedback';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { supabase, webAuthHeaders, webOrigin } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/previewMode';
import { useProfile } from '@native/data/session';
import { useToday } from '@native/data/hooks';
import { loadBooks, useBooks } from './shared';
import { loadCollections, useCollections } from './Library';
import { publisherCollection } from '@/lib/books/comics';
import { FinishBook } from './FinishBook';

const longDate = (iso: string) => { const d = new Date(`${iso}T12:00:00Z`); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }); };
const ART = { walnut: require('@/public/art/shelf-walnut.webp'), fern: require('@/public/art/fern-crystal.webp'), lights: require('@/public/art/fairy-lights-stars.webp') };
const message = (e: unknown, fallback: string) => { const m = (e as { message?: unknown } | null)?.message; return typeof m === 'string' && m ? m : fallback; };

/** lib/books/add-book fetchSeriesCatalog over the web's /api/books/series signed by webAuthHeaders. Sample mode never calls it. */
export async function fetchSeriesCatalog(source: string, id: string, title = '', refresh = false, signal?: AbortSignal): Promise<SeriesCatalog | null> {
  if (PREVIEW) return null;
  const response = await fetch(`${webOrigin}/api/books/series`, { method: 'POST', credentials: 'omit', headers: (await webAuthHeaders(true)) ?? { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ source, sourceId: id, title, refresh }), signal });
  const data = await response.json().catch(() => ({})) as { catalog?: SeriesCatalog | null; error?: string };
  if (!response.ok) throw Error(typeof data.error === 'string' ? data.error : 'The series catalog is unavailable right now.');
  return data.catalog ?? null;
}
/** The series route for a saved series id or a `<source>-<id>` catalog key. */
export const openSeries = (key: string) => router.push(`/books/series/${encodeURIComponent(key)}`);

/** .muse-series-cover: artwork, or a designed cover with the title on the catalog colour; ghosts recede with a dashed edge. */
function SeriesCover({ title, coverUrl, color, ghost, width }: { title: string; coverUrl: string | null; color?: string | null; ghost?: boolean; width: number }) {
  const { theme: { c } } = useTheme();
  const [failed, setFailed] = useState(false);
  const tint = color ?? c.primary;
  const face = (
    <View style={{ width, height: width * 1.5, borderTopLeftRadius: 5, borderBottomLeftRadius: 5, borderTopRightRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', backgroundColor: mixColor(color ?? c.secondary, 0.7, '#14101f') }}>
      {coverUrl && !failed ? <Image source={{ uri: coverUrl }} onError={() => setFailed(true)} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
        : <LinearGradient colors={[mixColor(tint, 0.88, '#ffffff'), mixColor(color ?? c.secondary, 0.7, '#0d0b16')]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ flex: 1, justifyContent: 'flex-end', padding: width * 0.1 }}>
          <Text numberOfLines={5} style={{ fontFamily: fonts.editorialSemibold, fontSize: Math.max(7, width / 7), lineHeight: Math.max(8, width / 6.2), color: '#fffaf4' }}>{title}</Text>
        </LinearGradient>}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, backgroundColor: 'rgba(0,0,0,.18)' }} />
    </View>
  );
  if (!ghost) return face;
  return <View style={{ opacity: 0.62, borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.35), borderRadius: 9, padding: 2 }}>{face}</View>;
}

/** The phone shelf (.muse-series-shelf at ≤620px): cover-art spines right-aligned on the walnut ledge, the fern at the left, the light strand above. */
function Shelf({ entries, nextKey, onSelect, label }: { entries: ShelfEntry[]; nextKey?: string | null; onSelect: (e: ShelfEntry) => void; label: string }) {
  const { theme: { c } } = useTheme();
  const SHELF_H = 112, W = 32;
  return (
    <View accessibilityLabel={label} style={{ marginRight: -16, paddingTop: 72, paddingLeft: 80, paddingRight: 18, paddingBottom: 16, overflow: 'hidden' }}>
      <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(12,12,18,.30)', 'rgba(12,12,18,.34)', 'transparent']} locations={[0, 0.4, 0.85, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 10, right: 8, top: 4, bottom: 12, borderRadius: 30 }} />
      <Image source={ART.lights} resizeMode="contain" style={{ position: 'absolute', right: -6, top: 10, width: 263, height: 74, transform: [{ rotate: '4deg' }] }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 22, right: 0, bottom: -2, height: 18, overflow: 'hidden' }}>
        <Image source={ART.walnut} resizeMode="cover" style={{ width: 675, height: 18 }} />
      </View>
      <Image source={ART.fern} resizeMode="contain" style={{ position: 'absolute', left: 44, bottom: 13, width: 68, height: 66, zIndex: 2 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'flex-end', gap: 4, height: SHELF_H, paddingTop: 14 }}>
        {entries.map((e, i) => {
          const owned = !!e.book, next = e.key === nextKey;
          const h = (SHELF_H - 14) * ((82 + ((i * 37) % 18)) / 100);
          const lift = next ? -10 : e.state === 'reading' ? -6 : 0;
          return (
            <Pressable key={e.key} accessibilityRole="button" onPress={() => { tap(); onSelect(e); }} accessibilityLabel={`${e.positionLabel ? `${e.positionLabel} ` : ''}${e.title}, ${owned ? 'on your shelf' : 'not on your shelf'}`}
              style={{ width: W, height: h, transform: [{ translateY: lift }], opacity: owned ? 1 : next ? 0.62 : 0.55, borderRadius: 4, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, borderWidth: next ? 2 : owned ? 0 : 1, borderStyle: !owned && !next ? 'dashed' : 'solid', borderColor: next ? c.primary : mixColor(c.text, 0.4), shadowColor: next ? c.primary : '#000', shadowOpacity: next ? 0.3 : 0.3, shadowRadius: next ? 11 : 6, shadowOffset: { width: 2, height: next ? 14 : 6 } }}>
              <View style={{ flex: 1, borderRadius: 3, overflow: 'hidden' }}>
                <LinearGradient colors={[mixColor(e.coverColor ?? c.primary, 0.85, '#ffffff'), mixColor(e.coverColor ?? c.secondary, 0.8, '#100c1c')]} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={{ position: 'absolute', inset: 0 } as never} />
                {e.coverUrl ? <Image source={{ uri: e.coverUrl }} resizeMode="cover" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} /> : null}
                <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,.18)', 'rgba(0,0,0,.42)']} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />
                <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,.34)', 'rgba(0,0,0,.08)', 'rgba(255,255,255,.16)', 'rgba(0,0,0,.08)', 'rgba(0,0,0,.28)']} locations={[0, 0.18, 0.32, 0.48, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />
                {e.positionLabel ? <Text style={{ marginTop: 'auto', marginBottom: 4, alignSelf: 'center', fontFamily: fonts.uiBold, fontSize: rem(0.6), color: '#fff8f0', opacity: 0.92 }}>{e.positionLabel.slice(1)}</Text> : null}
              </View>
              {e.state === 'read' ? <View style={{ position: 'absolute', top: -8, left: W / 2 - 8 - (next ? 2 : 0), width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.success, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } }}><Icon name="check" size={10} color={c.background} strokeWidth={2.6} /></View> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** .muse-series-signals: ownership and reading are separate facts. */
function Signals({ entry }: { entry: ShelfEntry }) {
  const { theme: { c } } = useTheme();
  const owned = !!entry.book;
  const s = entry.state;
  const reading = s === 'upcoming' ? { tone: 'upcoming', label: entry.releaseDate ? `Coming ${longDate(entry.releaseDate)}` : 'Upcoming' } : s === 'read' ? { tone: 'read', label: 'Finished' } : s === 'reading' ? { tone: 'reading', label: 'Reading now' } : s === 'paused' ? { tone: 'paused', label: 'Paused' } : s === 'dnf' ? { tone: 'quiet', label: 'Did Not Finish' } : s === 'planned' ? { tone: 'wish', label: 'To Be Read' } : entry.starred ? { tone: 'wish', label: 'Want to read' } : owned ? { tone: 'quiet', label: 'Not started' } : null;
  const bg: Record<string, string> = { read: mixColor(c.success, 0.2), reading: mixColor(c.primary, 0.2), wish: mixColor(c.secondary, 0.18), upcoming: mixColor(c.pop, 0.2), paused: mixColor(c.text, 0.07), quiet: mixColor(c.text, 0.07) };
  const pill = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999 };
  const t = { fontFamily: fonts.uiSemibold, fontSize: rem(0.68), lineHeight: rem(0.68) * 1.5 };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 3 }}>
      <View style={[pill, owned ? { borderWidth: 1, borderColor: mixColor(c.success, 0.45), backgroundColor: mixColor(c.success, 0.12) } : { borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.32) }]}>
        {owned ? <Icon name="check" size={11} color={c.success} /> : null}<Text style={[t, { color: owned ? c.text : c.muted }]}>{owned ? 'On your shelf' : 'Not on your shelf'}</Text>
      </View>
      {reading ? <View style={[pill, { backgroundColor: bg[reading.tone] }]}>
        {reading.tone === 'read' ? <Icon name="check" size={11} color={c.text} /> : null}
        {reading.tone === 'wish' && !owned ? <Icon name="favorite" size={11} color={c.pop} fill={c.pop} /> : null}
        <Text style={[t, { color: reading.tone === 'quiet' ? c.muted : c.text }]}>{reading.label}</Text>
      </View> : null}
    </View>
  );
}

/** One small chip (.muse-book-chip) with the series tones. */
function Chip({ label, tone, icon }: { label: string; tone?: 'accent' | 'done' | 'upcoming' | 'quiet'; icon?: string }) {
  const { theme: { c } } = useTheme();
  const col = tone === 'accent' ? c.primary : tone === 'done' ? c.success : tone === 'upcoming' ? c.pop : null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: col ? mixColor(col, 0.45) : c.border, backgroundColor: col ? mixColor(col, 0.14) : c.surfaceControl }}>
      {icon ? <Icon name={icon} size={13} color={col ?? c.muted} /> : null}
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.74), color: tone === 'quiet' ? c.muted : c.text }}>{label}</Text>
    </View>
  );
}

/** QuickAddButton for an installment: To Be Read · Reading now · Read. */
function QuickAdd({ label, busy, disabled, onAdd, small }: { label: string; busy: boolean; disabled: boolean; onAdd: (s: QuickStatus) => void; small?: boolean }) {
  const { theme: { c } } = useTheme();
  const items: [QuickStatus, string, string, string][] = [['planned', 'bookmark', 'TBR', 'To Be Read'], ['reading', 'book', 'Reading', 'Currently Reading'], ['finished', 'check', 'Read', 'already read']];
  return (
    <View style={{ flexDirection: 'row', alignSelf: small ? 'stretch' : 'auto', borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, overflow: 'hidden' }}>
      {items.map(([s, icon, text, full], i) => (
        <Pressable key={s} accessibilityRole="button" accessibilityLabel={`Add ${label} ${s === 'finished' ? 'as' : 'to'} ${full}`} disabled={disabled || busy} onPress={() => { tap(); onAdd(s); }}
          style={({ pressed }) => ({ flex: small ? 1 : undefined, minHeight: small ? 34 : 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: small ? 0 : 11, borderLeftWidth: i ? 1 : 0, borderColor: c.border, backgroundColor: pressed ? mixColor(c.primary, 0.12) : 'transparent', opacity: disabled ? 0.55 : 1 })}>
          {busy && s === 'planned' && !small ? <ActivityIndicator size="small" color={c.primary} /> : <Icon name={icon} size={15} color={c.primary} />}
          {small ? null : <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.8), color: c.text }}>{text}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

function Meter({ percent, tone }: { percent: number; tone?: 'done' | 'optional' }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <View style={{ height: 8, borderRadius: 99, backgroundColor: mixColor(c.text, 0.08), overflow: 'hidden' }}>
      {tone ? <View style={{ width: `${percent}%`, height: 8, borderRadius: 99, backgroundColor: tone === 'done' ? c.success : mixColor(c.secondary, 0.7) }} />
        : theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${percent}%`, height: 8, borderRadius: 99 }} />
          : <View style={{ width: `${percent}%`, height: 8, borderRadius: 99, backgroundColor: c.primary }} />}
    </View>
  );
}

type Finishing = { book: Book; isNew: boolean; draft: ReturnType<typeof discoveredBookDraft> | null; args: Parameters<typeof addDiscoveredBook>[1] };

/**
 * components/collections/SeriesRoute.tsx on a phone: a catalog series is shown as found, without saving anything, and
 * is saved the first time the reader adds or stars one of its books. Saved series keep every correction. Hero (title,
 * author, chips, description), the shelf of spines, Primary series (List · Grid, Manage), progress with Next in order,
 * Additional works, Collections & box sets, and the source footnote.
 */
export function SeriesPage() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const seriesKey = decodeURIComponent(String(key ?? ''));
  const { theme } = useTheme();
  const c = theme.c;
  const profile = useProfile();
  const today = useToday();
  const { records: whimsy } = useBooks();
  const collections = useCollections();
  const records = collections.records;
  const books = useMemo(() => (whimsy?.books ?? []).filter((b) => !b.archivedAt), [whimsy]);
  const parsed = useMemo(() => parseSeriesKey(seriesKey), [seriesKey]);
  const [catalog, setCatalog] = useState<SeriesCatalog | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [busy, setBusy] = useState(false), [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; book?: Book } | null>(null), [problem, setProblem] = useState('');
  const [layout, setLayout] = useState<'list' | 'grid'>('list');
  const [descOpen, setDescOpen] = useState(false), [bundlesOpen, setBundlesOpen] = useState(false), [addPage, setAddPage] = useState(0);
  const [correcting, setCorrecting] = useState(false), [nonce, setNonce] = useState(0), [mountedAt] = useState(() => Date.now());
  const [finishing, setFinishing] = useState<Finishing | null>(null), [finishBusy, setFinishBusy] = useState(false), [finishError, setFinishError] = useState('');

  const saved: Series | null = 'savedId' in parsed ? records.series.find((s) => s.id === parsed.savedId) ?? null : records.series.find((s) => s.catalog_source === parsed.source && s.catalog_id === parsed.id) ?? null;
  const source = 'savedId' in parsed ? saved?.catalog_source ?? null : parsed.source;
  const catalogId = 'savedId' in parsed ? saved?.catalog_id ?? null : parsed.id;
  const stale = !!saved && catalogNeedsRefresh(saved, records.seriesMembers.filter((m) => m.series_id === saved.id), mountedAt);
  const ctx = () => ({ client: supabase(), userId: profile.id, today, books, records });
  const reload = () => Promise.all([loadBooks(true), loadCollections(true)]);

  useEffect(() => {
    if (!collections.loaded) return;
    if ('savedId' in parsed && !saved) { setState('missing'); return; }
    if (saved && (!stale || PREVIEW)) { setState('ready'); return; }
    if (!source || !catalogId) { setState(saved ? 'ready' : 'missing'); return; }
    const ctl = new AbortController();
    (async () => {
      if (!saved) setState('loading');
      try {
        const found = await fetchSeriesCatalog(source, catalogId, saved?.title ?? '', false, ctl.signal);
        if (ctl.signal.aborted) return;
        if (!found) { setState(saved ? 'ready' : 'missing'); return; }
        setCatalog(found);
        // A saved series from before catalog artwork quietly gains covers, years and lengths; corrections stay.
        if (saved && stale) await saveDiscoveredSeries(supabase(), profile.id, found, records, books, saved).then(() => loadCollections(true)).catch(() => undefined);
        setState('ready');
      } catch { if (!ctl.signal.aborted) setState(saved ? 'ready' : 'error'); }
    })();
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collections.loaded, seriesKey, saved?.id, stale, nonce]);

  const view = useMemo(() => saved ? { series: saved, members: records.seriesMembers.filter((m) => m.series_id === saved.id) } : catalog ? catalogSeriesView(catalog, books, profile.id) : null, [saved, records.seriesMembers, catalog, books, profile.id]);
  const shelf = view ? seriesShelf(view.series, view.members, books, today) : null;
  const openBook = (id: string) => router.push(`/books/${encodeURIComponent(id)}`);

  /** Saves the catalog series (the first add or star) and returns the saved row for one installment. */
  async function savedMember(entry: ShelfEntry): Promise<SeriesMember | null> {
    if (saved) return records.seriesMembers.find((m) => m.id === entry.member.id) ?? null;
    if (!catalog) return null;
    const series = await saveDiscoveredSeries(supabase(), profile.id, catalog, records, books);
    const { data, error } = await supabase().from('collection_series_members').select('*').eq('user_id', profile.id).eq('series_id', series.id).eq('catalog_source', entry.member.catalog_source ?? '').eq('catalog_id', entry.member.catalog_id ?? '').maybeSingle();
    await loadCollections(true);
    if (error) throw error;
    return data;
  }
  /** useQuickAdd.start for an installment: the catalog's title, author, cover and length travel with it; Read opens Finish Book. */
  async function add(entry: ShelfEntry, status: QuickStatus) {
    if (pending) return;
    setProblem(''); setNotice(null); setPending(entry.key);
    try {
      const member = await savedMember(entry);
      const args: Parameters<typeof addDiscoveredBook>[1] = { candidate: null, catalogOnly: { title: entry.title, author: entry.author, coverUrl: entry.coverUrl, pages: entry.pages }, status, lookup: null, member };
      if (status === 'finished') {
        const draft = discoveredBookDraft({ today, books }, args);
        setFinishError('');
        setFinishing('existing' in draft ? { book: draft.existing, isNew: false, draft: null, args } : { book: draft.draft, isNew: true, draft, args });
        return;
      }
      const result = await addDiscoveredBook(ctx(), args);
      await reload();
      setNotice({ text: result.existing ? `“${result.book.title}” is already on your shelf.` : `Added “${result.book.title}” to ${status === 'reading' ? 'Currently Reading' : 'To Be Read'}.`, book: result.book });
    } catch (e) { setProblem(message(e, 'This book could not be added. Nothing was changed.')); }
    finally { setPending(null); }
  }
  async function saveFinished(state: Finishing, plan: Parameters<typeof saveReadingPlan>[1]['plan']) {
    if (finishBusy) return; setFinishBusy(true); setFinishError('');
    try {
      let book = state.book;
      if (state.isNew && state.draft) book = (await addDiscoveredBook(ctx(), { ...state.args, finish: { plan, sessions: whimsy?.sessions ?? [], timeZone: profile.timeZone, draft: state.draft } })).book;
      else await saveReadingPlan(supabase(), { book, plan, sessions: whimsy?.sessions ?? [], timeZone: profile.timeZone, today });
      await reload();
      setFinishing(null); setNotice({ text: `“${book.title}” is on your shelf as read.`, book });
    } catch (e) { setFinishError(message(e, 'That book could not be saved. Nothing was changed.')); }
    finally { setFinishBusy(false); }
  }
  async function star(entry: ShelfEntry) {
    if (busy) return; setBusy(true); setProblem(''); setNotice(null);
    try {
      const member = await savedMember(entry); if (!member) throw Error('This installment could not be saved.');
      await saveSeriesMember(supabase(), { ...member, starred: !member.starred }, member.revision);
      await loadCollections(true);
      setNotice({ text: member.starred ? 'Star removed.' : 'Starred for later.' });
    } catch (e) { setProblem(message(e, 'Could not save this star.')); }
    finally { setBusy(false); }
  }
  async function refresh() {
    if (!saved || busy || !saved.catalog_source || !saved.catalog_id) return;
    if (PREVIEW) { setNotice({ text: 'Sample mode doesn’t reach the series catalog. Your saved series is unchanged.' }); return; }
    setBusy(true); setProblem('');
    try {
      const found = await fetchSeriesCatalog(saved.catalog_source, saved.catalog_id, saved.title, true);
      if (!found) throw Error('No updated catalog was found. Your saved series is unchanged.');
      setCatalog(found); await saveDiscoveredSeries(supabase(), profile.id, found, records, books, saved); await loadCollections(true);
      setNotice({ text: 'Series refreshed. Your corrections were kept.' });
    } catch (e) { setProblem(message(e, 'Series refresh failed.')); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!saved) return; setBusy(true);
    try { await deleteSeries(supabase(), profile.id, saved.id, saved.revision); await loadCollections(true); router.back(); }
    catch (e) { setProblem(message(e, 'Series could not be removed.')); }
    finally { setBusy(false); }
  }

  if (!collections.loaded || !whimsy || state === 'loading') return <Screen title="Series" back><Loading label="Opening series…" /></Screen>;
  if (state === 'missing' || state === 'error' || !view || !shelf) return (
    <Screen title="Series" back>
      <Empty icon="series" title={state === 'error' ? 'This series is resting for a moment.' : 'We couldn’t find this series.'} detail={state === 'error' ? 'The series catalog didn’t answer. Your Library and saved series are unchanged.' : 'It may have been removed, or the catalog no longer lists it.'} />
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        {state === 'error' ? <MuseButton primary label="Try again" onPress={() => setNonce((n) => n + 1)} /> : null}
        <MuseButton label="Back to Books" onPress={() => router.back()} />
      </View>
    </Screen>
  );
  if (finishing) return <Screen title="Series" back><FinishBook key={finishing.book.id} book={finishing.book} today={today} timeZone={profile.timeZone} busy={finishBusy} error={finishError}
    context={finishing.isNew ? 'add' : finishing.book.status === 'finished' ? 'past-read' : 'add'} sessions={whimsy.sessions}
    onSave={({ plan }) => void saveFinished(finishing, plan)} onClose={() => { setFinishing(null); setFinishError(''); }} /></Screen>;

  const { series } = view, description = series.description?.trim() ?? '';
  const statusChip = series.catalog_completed === true || series.conclusion_state === 'concluded' ? { label: 'All books published', tone: 'done' as const } : shelf.upcomingCount ? { label: shelf.nextRelease?.releaseDate ? `Next: ${longDate(shelf.nextRelease.releaseDate)}` : 'More to come', tone: 'upcoming' as const } : series.conclusion_state === 'ongoing' || series.catalog_completed === false ? { label: 'Ongoing', tone: 'upcoming' as const } : null;
  const core = seriesCompletion(shelf), basisNote = primaryBasisNote(shelf);
  // A publisher's numbered line (Marvel's Mightiest Heroes Graphic Novel Collection, Epic Collection…) has shelf
  // numbers, not a reading order: no Next in order, no series progress, no "primary books".
  const pub = publisherCollection(series.title), listed = shelf.primary.length + shelf.additional.length + shelf.collections.length;
  const libraryCount = [...shelf.primary, ...shelf.additional, ...shelf.collections].filter((e) => e.book).length, readHere = [...shelf.primary, ...shelf.additional, ...shelf.collections].filter((e) => e.state === 'read').length;
  const meta = (e: ShelfEntry) => [e.year, e.pages ? `${e.pages} pages` : null, e.author && e.author !== shelf.authors ? e.author : null].filter(Boolean).join(' · ');
  const starButton = (e: ShelfEntry, size = 17) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: e.starred }} accessibilityLabel={e.starred ? `Remove ${e.title} from Want to read` : `Want to read ${e.title}`} disabled={busy} onPress={() => { tap(); void star(e); }}
      style={{ width: TOUCH - 6, height: TOUCH - 6, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
      <Icon name="favorite" size={size} color={e.starred ? c.pop : c.muted} fill={e.starred ? c.pop : 'none'} />
    </Pressable>
  );
  /** .muse-series-page-row on a phone: position · cover + copy, actions under the copy for books not on the shelf. */
  const row = (e: ShelfEntry, first: boolean) => {
    const owned = !!e.book, m = meta(e);
    return (
      <View key={e.key} style={{ paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderColor: c.divider, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ width: 30, textAlign: 'center', fontFamily: fonts.editorial, fontSize: rem(1), color: e.state === 'read' || e.state === 'reading' ? c.text : c.muted }}>{e.positionLabel || '·'}</Text>
          <Pressable disabled={!owned} accessibilityRole={owned ? 'button' : undefined} accessibilityLabel={owned ? `Open ${e.title}` : undefined} onPress={() => e.book && openBook(e.book.id)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <SeriesCover title={e.title} coverUrl={e.coverUrl} color={e.coverColor} ghost={!owned} width={owned ? 46 : 42} />
            <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: rem(1.05), lineHeight: rem(1.05) * 1.22, color: c.text }}>{e.title}</Text>
              {m ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>{m}</Text> : null}
              <Signals entry={e} />
            </View>
          </Pressable>
          {owned ? <Pressable accessibilityRole="button" accessibilityLabel={`Open ${e.title}`} onPress={() => openBook(e.book!.id)} style={{ width: 38, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}><Icon name="arrow" size={16} color={c.text} /></Pressable> : null}
        </View>
        {!owned ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, paddingLeft: 38 }}>
          {starButton(e)}
          {e.state !== 'upcoming' ? <QuickAdd label={e.title} busy={pending === e.key} disabled={!!pending && pending !== e.key} onAdd={(s) => void add(e, s)} /> : null}
        </View> : null}
      </View>
    );
  };
  /** .muse-series-card: the grid view as one horizontal carousel of fixed-size cards. */
  const card = (e: ShelfEntry) => {
    const owned = !!e.book, f = [e.year, e.pages ? `${e.pages} pp` : null].filter(Boolean).join(' · ');
    return (
      <View key={e.key} style={{ width: 104, gap: 5 }}>
        <Pressable disabled={!owned} onPress={() => e.book && openBook(e.book.id)} accessibilityLabel={owned ? `Open ${e.title}` : e.title}>
          <SeriesCover title={e.title} coverUrl={e.coverUrl} color={e.coverColor} ghost={!owned} width={owned ? 104 : 96} />
          {e.positionLabel ? <Text style={{ position: 'absolute', top: 5, left: 5, fontFamily: fonts.uiBold, fontSize: 10, color: '#fff', backgroundColor: 'rgba(0,0,0,.55)', paddingHorizontal: 5, borderRadius: 6, overflow: 'hidden' }}>{e.positionLabel}</Text> : null}
          {e.state === 'read' ? <View style={{ position: 'absolute', bottom: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: c.success, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={12} color={c.background} strokeWidth={2.6} /></View> : null}
          {!owned ? <View style={{ position: 'absolute', top: 4, right: 4, transform: [{ scale: 0.7 }] }}>{starButton(e, 14)}</View> : null}
        </Pressable>
        <Text numberOfLines={2} style={{ fontFamily: fonts.display, fontSize: rem(0.82), lineHeight: rem(0.82) * 1.2, color: c.text }}>{e.title}</Text>
        {f ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.68), color: c.muted }}>{f}</Text> : null}
        {!owned && e.state !== 'upcoming' ? <QuickAdd small label={e.title} busy={pending === e.key} disabled={!!pending && pending !== e.key} onAdd={(s) => void add(e, s)} /> : null}
      </View>
    );
  };
  const list = (entries: ShelfEntry[]) => layout === 'grid'
    ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 4 }}>{entries.map(card)}</ScrollView>
    : <View>{entries.map((e, i) => row(e, i === 0))}</View>;
  const count = (n: number) => <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.8), color: c.muted }}> {n}</Text>;
  const ADD_SIZE = 4, addPages = Math.max(1, Math.ceil(shelf.additional.length / ADD_SIZE)), at = Math.min(addPage, addPages - 1), from = at * ADD_SIZE;
  const owned = shelf.primary.filter((e) => e.book).length;

  return (
    <Screen title="Series" back refreshing={busy} onRefresh={() => { void reload(); }}>
      {/* Hero */}
      <View style={{ gap: 6 }}>
        <Text variant="display" style={{ fontSize: 26, lineHeight: 30 }}>{series.title}</Text>
        {shelf.authors || shelf.firstYear ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.92), color: c.muted }}>{shelf.authors ? <>by <Text style={{ fontFamily: fonts.uiSemibold, color: c.text }}>{shelf.authors}</Text></> : null}{shelf.firstYear ? `${shelf.authors ? ' · ' : ''}since ${shelf.firstYear}` : ''}</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
          {pub ? <Chip tone="accent" icon="series" label="Publisher collection" /> : <Chip tone="accent" icon="series" label={`${shelf.primaryCount} primary ${shelf.primaryCount === 1 ? 'book' : 'books'}`} />}
          {pub ? <Chip label={`${listed} volumes listed`} /> : null}
          {!pub && shelf.additional.length ? <Chip label={`+${shelf.additional.length} additional ${shelf.additional.length === 1 ? 'work' : 'works'}`} /> : null}
          {statusChip ? <Chip tone={statusChip.tone} label={statusChip.label} /> : null}
          {!saved ? <Chip tone="quiet" label="From the catalog" /> : null}
        </View>
        {description ? <View style={{ marginTop: 4, gap: 2 }}>
          <Text variant="reading" numberOfLines={descOpen ? undefined : 2}>{description}</Text>
          {description.length > 110 ? <Text variant="label" tone="link" onPress={() => setDescOpen(!descOpen)}>{descOpen ? 'Show less' : 'Read more →'}</Text> : null}
        </View> : null}
      </View>
      <Shelf entries={shelf.primary} nextKey={pub ? undefined : shelf.next?.key} label={`${series.title}: ${owned} of ${shelf.primary.length} primary books on your shelf`}
        onSelect={(e) => { if (e.book) openBook(e.book.id); else setNotice({ text: `${e.positionLabel ? `${e.positionLabel} · ` : ''}${e.title} isn’t on your shelf yet. Add it below.` }); }} />

      {notice || problem ? <View accessibilityRole={problem ? 'alert' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: problem ? mixColor(c.urgency, 0.5) : c.border, backgroundColor: problem ? mixColor(c.urgency, 0.1) : c.surfaceRaised }}>
        <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.86), color: c.text }}>{problem || notice?.text}</Text>
        {!problem && notice?.book ? <Text variant="label" tone="link" onPress={() => { const b = notice.book!; setNotice(null); openBook(b.id); }}>Open</Text> : null}
      </View> : null}

      {/* Progress (a publisher collection has none: its volumes stand alone) */}
      {pub ? (
        <Card>
          <View style={{ gap: 8 }}>
            <Text variant="eyebrow" tone="muted">Publisher collection · No required reading order</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.88), lineHeight: rem(0.88) * 1.5, color: c.text }}>A publisher’s numbered line of standalone volumes. Its numbers are shelf numbers, so read them in any order; Muse doesn’t track a next book or progress here.</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}><Text style={{ fontFamily: fonts.uiBold, color: c.text }}>{libraryCount}</Text> in your library · <Text style={{ fontFamily: fonts.uiBold, color: c.text }}>{readHere}</Text> read</Text>
          </View>
        </Card>
      ) : <Card>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="eyebrow" tone="muted">Primary series</Text>
            {core.badge ? <Chip tone="done" icon="check" label={core.badge} /> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: rem(2.3), lineHeight: rem(2.5), color: c.text }}>{shelf.readCount}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), color: c.muted }}>of {shelf.primaryCount} read</Text>
            <Text style={{ marginLeft: 'auto', fontFamily: fonts.uiBold, fontSize: rem(1.05), color: core.complete ? c.success : c.text }}>{shelf.percent}%</Text>
          </View>
          <Meter percent={shelf.percent} tone={core.complete ? 'done' : undefined} />
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>{core.complete ? `You’ve finished all ${shelf.primaryCount} primary ${shelf.primaryCount === 1 ? 'book' : 'books'}.` : core.caughtUp ? `Every released primary book is read · ${shelf.primaryUpcoming} still to come.` : `${owned} on your shelf${shelf.readingCount ? ` · ${shelf.readingCount} reading now` : ''}${shelf.primaryUpcoming ? ` · ${shelf.primaryUpcoming} still to come` : ''}`}</Text>
          {basisNote ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>{basisNote}</Text> : null}
          {shelf.additional.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: 1, borderColor: c.divider }}>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.86), color: c.text }}>Additional works</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{shelf.additionalReadCount} of {shelf.additional.length} read · prequels, novellas and companions</Text></View>
            <View style={{ width: 84, gap: 3 }}><Meter tone="optional" percent={Math.round((shelf.additionalReadCount / shelf.additional.length) * 100)} /><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.68), color: c.muted, textAlign: 'right' }}>Optional</Text></View>
          </View> : null}
          {shelf.collections.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: 1, borderColor: c.divider }}>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.86), color: c.text }}>Collections & box sets</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>Bundles and collected editions</Text></View>
            <Chip label="Not counted" />
          </View> : null}
          {!core.complete && !core.caughtUp && shelf.next ? <View style={{ gap: 10, paddingTop: 14, borderTopWidth: 1, borderColor: c.divider }}>
            <Text variant="eyebrow" tone="muted">Next in order</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <SeriesCover title={shelf.next.title} coverUrl={shelf.next.coverUrl} color={shelf.next.coverColor} ghost={!shelf.next.book} width={48} />
              <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.display, fontSize: rem(1), color: c.text }}>{shelf.next.title}</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>{shelf.next.book ? shelfStateLabel[shelf.next.state] : 'Not on your shelf yet'}</Text></View>
            </View>
            {shelf.next.book ? <MuseButton primary label="Open book" onPress={() => openBook(shelf.next!.book!.id)} />
              : <MuseButton primary label={pending === shelf.next.key ? 'Adding…' : 'Add to Want to Read'} disabled={!!pending} onPress={() => void add(shelf.next!, 'planned')} />}
          </View> : null}
        </View>
      </Card>

      }

      {/* Primary series */}
      <Card>
        <View style={{ gap: 8 }}>
          <View style={{ gap: 3 }}>
            <Text variant="section">{pub ? 'Volumes' : 'Primary series'}{count(shelf.primaryCount)}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.muted }}>{pub ? 'Numbered by the publisher. Each volume stands alone.' : 'The main books in reading order. Series progress follows these.'}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ width: 150 }}><Segmented value={layout} options={[{ value: 'list', label: 'List' }, { value: 'grid', label: 'Grid' }]} onChange={setLayout} /></View>
            {saved ? <OverflowMenu label="Manage series" width={250} trigger={(open, isOpen) => <MuseButton selected={isOpen} height={38} onPress={open} accessibilityLabel="Manage series"><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 6 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: isOpen ? c.selectedText : c.text }}>Manage</Text><Icon name="chevron" size={13} color={c.muted} /></View></MuseButton>}
              actions={[
                ...(saved.catalog_source ? [{ id: 'refresh', label: 'Refresh from catalog', icon: 'undo', disabled: busy, onSelect: () => void refresh() }] : []),
                { id: 'correct', label: 'Correct installments', icon: 'edit', onSelect: () => setCorrecting(true) },
                { id: 'remove', label: 'Remove series', icon: 'trash', destructive: true, disabled: busy, onSelect: () => void remove() },
              ]} /> : null}
          </View>
          {shelf.primary.length ? list(shelf.primary) : <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.86), color: c.muted }}>No primary books are listed for this series yet.</Text>}
        </View>
      </Card>

      {/* Additional works */}
      {shelf.additional.length ? <Card>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text variant="section">Additional works{count(shelf.additional.length)}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.muted }}>Prequels, novellas and companion stories, at their place in the order. Tracked on their own; they don’t change series progress.</Text>
            </View>
            <Chip label={`${shelf.additionalReadCount} of ${shelf.additional.length} read`} />
          </View>
          {layout === 'grid' ? list(shelf.additional) : <>
            {list(shelf.additional.slice(from, from + ADD_SIZE))}
            {addPages > 1 ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7 }}>
              <Text variant="eyebrow" tone="muted" style={{ marginRight: 4 }}>{from + 1}–{Math.min(shelf.additional.length, from + ADD_SIZE)} of {shelf.additional.length}</Text>
              {[-1, 1].map((d) => <Pressable key={d} accessibilityRole="button" accessibilityLabel={d < 0 ? 'Previous additional works' : 'Next additional works'} disabled={d < 0 ? at === 0 : at >= addPages - 1} onPress={() => setAddPage(at + d)}
                style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, opacity: (d < 0 ? at === 0 : at >= addPages - 1) ? 0.4 : 1 }}>
                <View style={{ transform: [{ rotate: d < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={15} color={c.text} /></View>
              </Pressable>)}
            </View> : null}
          </>}
        </View>
      </Card> : null}

      {/* Collections & box sets (a <details> on the web) */}
      {shelf.collections.length ? <Card>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: bundlesOpen }} onPress={() => setBundlesOpen(!bundlesOpen)} style={{ gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text variant="section" style={{ flex: 1 }}>Collections & box sets{count(shelf.collections.length)}</Text>
            <View style={{ transform: [{ rotate: bundlesOpen ? '180deg' : '0deg' }] }}><Icon name="chevron" size={15} color={c.muted} /></View>
          </View>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>Bundles and collected editions. Never counted toward progress.</Text>
        </Pressable>
        {bundlesOpen ? <View style={{ marginTop: 8 }}>{list(shelf.collections)}</View> : null}
      </Card> : null}

      <Text variant="eyebrow" tone="muted" style={{ textTransform: 'none', letterSpacing: 0, lineHeight: 16 }}>{series.catalog_source ? `Series details from ${series.catalog_source === 'hardcover' ? 'Hardcover' : series.catalog_source === 'wikidata' ? 'Wikidata' : series.catalog_source === 'open-library' ? 'Open Library' : 'the catalog'}${series.catalog_refreshed_at ? ` · refreshed ${longDate(series.catalog_refreshed_at.slice(0, 10))}` : ''}. Counts follow the catalog and may change as books are announced.` : 'A series you put together. Everything here follows your own order.'}</Text>

      {saved ? <CorrectInstallments visible={correcting} series={saved} members={records.seriesMembers.filter((m) => m.series_id === saved.id)} books={books} onClose={() => setCorrecting(false)} /> : null}
    </Screen>
  );
}

type MemberForm = { id: string; revision: number; itemId: string; sequence: string; role: string; releaseState: string; catalogTitle: string; catalogAuthor: string };
const roleOptions = [{ id: 'mainline', label: 'Mainline' }, { id: 'optional', label: 'Optional' }, { id: 'spin-off', label: 'Spin-off' }, { id: 'collection', label: 'Collection' }] as const;
const releaseOptions = [{ id: 'released', label: 'Released' }, { id: 'announced', label: 'Announced' }, { id: 'unknown', label: 'Unknown' }] as const;
const memberForm = (row: SeriesMember): MemberForm => ({ id: row.id, revision: row.revision, itemId: row.book_id ?? '', sequence: row.position_known ? String(row.sequence) : '', role: row.role, releaseState: row.release_state, catalogTitle: row.catalog_title ?? '', catalogAuthor: row.catalog_author });

/**
 * Correct installments (SeriesLibrary embedded in the Series page): correct an installment's title, author, order,
 * saved book, role and release; remove it from the series (the book stays in the Library) or restore it; add an
 * installment by hand. Every correction is a manual override the catalog refresh keeps.
 */
function CorrectInstallments({ visible, series, members, books, onClose }: { visible: boolean; series: Series; members: SeriesMember[]; books: Book[]; onClose: () => void }) {
  const { theme: { c } } = useTheme();
  const profile = useProfile();
  const [form, setForm] = useState<MemberForm | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [note, setNote] = useState(''), [confirm, setConfirm] = useState<string | null>(null);
  const shown = members.filter((m) => !m.hidden).sort((a, b) => (a.position_known ? 0 : 1) - (b.position_known ? 0 : 1) || a.sequence - b.sequence), hidden = members.filter((m) => m.hidden);
  const byId = new Map(books.map((b) => [b.id, b]));
  const linked = new Set(shown.map((m) => m.book_id).filter(Boolean));
  const eligible = books.filter((b) => !linked.has(b.id) || b.id === form?.itemId);
  const nextSequence = shown.length ? Math.floor(Math.max(...shown.map((m) => m.sequence))) + 1 : 1;
  async function run(task: () => Promise<unknown>, done: string) {
    if (busy) return; setBusy(true); setError(''); setNote('');
    try { await task(); await loadCollections(true); setNote(done); } catch (e) { setError(message(e, 'That change didn’t save.')); } finally { setBusy(false); }
  }
  function persist() {
    if (!form) return;
    const item = byId.get(form.itemId), old = members.find((m) => m.id === form.id);
    if (!item && !form.catalogTitle.trim()) { setError('Add an installment title or choose a saved book.'); return; }
    if (form.sequence && (!Number.isFinite(Number(form.sequence)) || Number(form.sequence) < 0)) { setError('Use a reading order of 0 or more.'); return; }
    void run(() => saveSeriesMember(supabase(), { id: form.id, user_id: profile.id, series_id: series.id, book_id: item?.id ?? null, media_id: null, sequence: form.sequence ? Number(form.sequence) : 9000, position_known: !!form.sequence, role: form.role, release_state: form.releaseState, catalog_source: old?.catalog_source ?? 'manual', catalog_id: old?.catalog_id ?? form.id, catalog_title: form.catalogTitle.trim() || item?.title || '', catalog_author: form.catalogAuthor.trim() || item?.author || '', catalog_release_date: old?.catalog_release_date ?? null, starred: old?.starred ?? false, hidden: false, manual_override: true }, form.revision).then(() => setForm(null)), 'Your series correction is saved.');
  }
  const input = { minHeight: TOUCH, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, paddingHorizontal: 12, fontFamily: fonts.ui, fontSize: 16, color: c.text };
  const lbl = (t: string) => <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.68), letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
  const editor = form ? (
    <View style={{ gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.selectedBorder, backgroundColor: c.surfaceRaised }}>
      <View style={{ gap: 4 }}>{lbl('Installment title')}<TextInput value={form.catalogTitle} onChangeText={(v) => setForm({ ...form, catalogTitle: v })} placeholder="Title" placeholderTextColor={c.muted} style={input} /></View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 2, gap: 4 }}>{lbl('Author')}<TextInput value={form.catalogAuthor} onChangeText={(v) => setForm({ ...form, catalogAuthor: v })} placeholder="Optional" placeholderTextColor={c.muted} style={input} /></View>
        <View style={{ flex: 1, gap: 4 }}>{lbl('Order')}<TextInput value={form.sequence} onChangeText={(v) => setForm({ ...form, sequence: v })} placeholder="Unknown" placeholderTextColor={c.muted} keyboardType="decimal-pad" style={input} /></View>
      </View>
      <View style={{ gap: 4 }}>{lbl('Saved book (optional)')}<ChoiceMenu label="Saved book" value={form.itemId} options={[{ id: '', label: 'Not on your shelf' }, ...eligible.map((b) => ({ id: b.id, label: `${b.title}${b.author ? ` · ${b.author}` : ''}` }))]} onSelect={(id) => setForm({ ...form, itemId: id })} /></View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}>{lbl('Role')}<ChoiceMenu label="Role" value={form.role} options={roleOptions} onSelect={(id) => setForm({ ...form, role: id })} /></View>
        <View style={{ flex: 1, gap: 4 }}>{lbl('Release')}<ChoiceMenu label="Release state" value={form.releaseState} options={releaseOptions} onSelect={(id) => setForm({ ...form, releaseState: id })} /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <MuseButton label="Cancel" style={{ flex: 1 }} onPress={() => setForm(null)} />
        <MuseButton primary label={form.revision ? 'Save correction' : 'Add installment'} style={{ flex: 1 }} disabled={busy || (!form.itemId && !form.catalogTitle.trim())} onPress={persist} />
      </View>
    </View>
  ) : null;
  return (
    <MuseModal visible={visible} title="Correct installments" onClose={() => { setForm(null); onClose(); }} cancelLabel="Done">
      <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>Corrections are yours: refreshing from the catalog keeps them.</Text>
        {note ? <Text accessibilityRole="text" style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.84), color: c.success }}>{note}</Text> : null}
        {error ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.84), color: c.urgency }}>{error}</Text> : null}
        {form && !form.revision ? editor : <MuseButton label="+ Add or correct installment" onPress={() => { setError(''); setForm({ id: crypto.randomUUID(), revision: 0, itemId: '', sequence: String(nextSequence), role: 'mainline', releaseState: 'released', catalogTitle: '', catalogAuthor: '' }); }} />}
        {shown.map((row, i) => {
          const book = row.book_id ? byId.get(row.book_id) : undefined, title = book?.title ?? row.catalog_title ?? 'Untitled installment';
          return (
            <View key={row.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: i ? 1 : 0, borderColor: c.divider }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ width: 34, fontFamily: fonts.editorial, fontSize: rem(0.95), color: c.muted, textAlign: 'center' }}>{row.position_known ? `#${row.sequence}` : '·'}</Text>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text numberOfLines={2} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.9), color: c.text }}>{title}</Text>
                  <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{[book ? 'On your shelf' : 'Not on your shelf', row.role !== 'mainline' ? row.role : null, row.release_state !== 'released' ? row.release_state : null, row.manual_override ? 'corrected' : null].filter(Boolean).join(' · ')}</Text>
                </View>
                {confirm === row.id ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text variant="label" tone="link" onPress={() => setConfirm(null)}>Keep</Text>
                  <Text variant="label" tone="urgency" onPress={() => { setConfirm(null); void run(() => saveSeriesMember(supabase(), { ...row, hidden: true, manual_override: true }, row.revision), 'Installment removed from this series. The book remains in your Library.'); }}>Remove</Text>
                </View> : <>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Correct ${title}`} onPress={() => { setError(''); setForm(memberForm(row)); }} style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}><Icon name="edit" size={17} color={c.text} /></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${title} from the series`} onPress={() => setConfirm(row.id)} style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={17} color={c.muted} /></Pressable>
                </>}
              </View>
              {form?.id === row.id ? editor : null}
            </View>
          );
        })}
        {hidden.length ? <View style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: c.divider }}>
          <Text variant="eyebrow" tone="muted">{hidden.length} removed from this series</Text>
          {hidden.map((row) => <View key={row.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.84), color: c.text }}>{row.catalog_title || (row.book_id ? byId.get(row.book_id)?.title : '') || 'Installment'}</Text>
            <Text variant="label" tone="link" onPress={() => void run(() => saveSeriesMember(supabase(), { ...row, hidden: false, manual_override: true }, row.revision), 'Installment restored.')}>Restore</Text>
          </View>)}
        </View> : null}
      </View>
    </MuseModal>
  );
}
