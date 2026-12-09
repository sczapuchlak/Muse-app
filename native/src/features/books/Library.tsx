import React, { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Dimensions, Image, Modal, Pressable, Switch, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { bookshelfWidgetExtras, saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { BOOK_STATUS_LABEL, BOOK_STATUS_ORDER, type BookStatus } from '@/lib/books/status';
import { bookPosition } from '@/lib/whimsy/books';
import { canonicalItems, emptyCollections, seriesProgress, type CanonicalItem, type CollectionsSnapshot } from '@/lib/collections/models';
import { readCollections } from '@/lib/collections/persistence';
import { browseLibrary } from '@/lib/collections/library-browse';
import { PAGE_SIZES, pageButtons, pageItems, pageWindow, type PageSize } from '@/lib/collections/pagination';
import { defaultCollectionsPreferences, readCollectionsPreferences, saveCollectionsPreferences, collectionSorts, type CollectionSort, type CollectionsPreferences, type LibraryDensity } from '@/lib/collections/preferences';
import { Text } from '@native/components/Text';
import { Icon, type IconName } from '@native/components/Icon';
import { Button, Field, tap } from '@native/components/Controls';
import { ChoiceMenu, MuseButton, mixColor } from '@native/components/MusePrimitives';
import { LinearGradient } from 'expo-linear-gradient';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { DateField } from '@native/components/DateField';
import { Empty } from '@native/components/Feedback';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts, layout } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { currentProfile } from '@native/data/stores';
import { AddToPlanSheet, Arrow } from './PlacePicker';

/** ReadingPlans.css :root — the status palette shared by plans, filters and Library badges. */
export const STATUS_COLOR: Record<BookStatus, { tone: string; ink: string }> = {
  planned: { tone: '#35c1ee', ink: '#04303f' }, reading: { tone: '#c58cff', ink: '#27114d' }, finished: { tone: '#ffa23d', ink: '#3f1d00' }, paused: { tone: '#eef0f4', ink: '#16161d' }, dnf: { tone: '#ff4fa6', ink: '#44001f' },
};
export const STATUS_ICON: Record<BookStatus, IconName> = { planned: 'bookmark', reading: 'eye', finished: 'check', paused: 'pause', dnf: 'minus' };
const toneOf = (s: string): BookStatus => (s === 'reading' ? 'reading' : s === 'finished' ? 'finished' : s === 'paused' ? 'paused' : s === 'dnf' ? 'dnf' : 'planned');

/** components/books/StatusDot.tsx: solid colour, dark outline, contrasting icon. */
export function StatusDot({ status, size = 14 }: { status: BookStatus; size?: number }) {
  const c = STATUS_COLOR[status];
  return <View accessibilityRole="image" accessibilityLabel={BOOK_STATUS_LABEL[status]} style={{ width: size + 8, height: size + 8, borderRadius: 99, backgroundColor: c.tone, borderWidth: 1.5, borderColor: 'rgba(18,12,31,.85)', alignItems: 'center', justifyContent: 'center' }}><Icon name={STATUS_ICON[status]} size={size - 2} color={c.ink} strokeWidth={2.6} /></View>;
}

// Collections (series, series members, curated) — the web's CollectionsData owner, one per account.
type CView = { records: CollectionsSnapshot; loaded: boolean; error: string };
let cview: CView = { records: emptyCollections(), loaded: false, error: '' };
let cowner = '';
let cloading: Promise<void> | null = null;
const clisteners = new Set<() => void>();
export function loadCollections(force = false) {
  const { id } = currentProfile();
  if (cowner !== id) { cowner = id; cview = { records: emptyCollections(), loaded: false, error: '' }; }
  if (cloading) return cloading;
  if (cview.loaded && !force) return Promise.resolve();
  cloading = readCollections(supabase(), id).then((records) => { cview = { records, loaded: true, error: '' }; }).catch((e) => { cview = { ...cview, loaded: true, error: e instanceof Error ? e.message : 'Collections could not load.' }; })
    .finally(() => { cloading = null; for (const l of clisteners) l(); });
  return cloading;
}
export function useCollections() {
  const v = useSyncExternalStore((l) => { clisteners.add(l); return () => clisteners.delete(l); }, () => cview);
  useEffect(() => { void loadCollections(); }, []);
  return v;
}


// Collections preferences (cover size, sort): saved on the account's user metadata, shared by Library and Settings.
let prefsView: { prefs: CollectionsPreferences; loaded: boolean; error: string } = { prefs: defaultCollectionsPreferences, loaded: false, error: '' };
let prefsOwner = '';
const prefsListeners = new Set<() => void>();
const publishPrefs = (n: Partial<typeof prefsView>) => { prefsView = { ...prefsView, ...n }; for (const l of prefsListeners) l(); };
function useLibraryPrefs() {
  const v = useSyncExternalStore((l) => { prefsListeners.add(l); return () => prefsListeners.delete(l); }, () => prefsView);
  const id = currentProfile().id;
  useEffect(() => {
    if (prefsOwner === id) return; prefsOwner = id; publishPrefs({ prefs: defaultCollectionsPreferences, loaded: false, error: '' });
    readCollectionsPreferences(supabase(), id).then((prefs) => publishPrefs({ prefs, loaded: true })).catch(() => publishPrefs({ loaded: true, error: 'Collections preferences could not load. Your library is still available.' }));
  }, [id]);
  return v;
}
function savePrefsNow(next: CollectionsPreferences) { publishPrefs({ prefs: next }); return saveCollectionsPreferences(supabase(), currentProfile().id, next).then((confirmed) => { publishPrefs({ prefs: confirmed }); return confirmed; }); }

const shortTitle = (t: string) => t.replace(/\s*\([^()]*#\s*[\d.]+[^()]*\)\s*$/, '') || t;
const shortDate = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d.slice(0, 10)}T12:00:00Z`));
const sortLabel: Record<string, string> = { recent: 'Recently updated', oldest: 'Date added', completed: 'Recently completed', rating: 'Highest rated', title: 'Title', author: 'Author' };
const densityChoices: [LibraryDensity, string][] = [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['showcase', 'Showcase'], ['list', 'List']];
const NO_SESSIONS: ReadingSession[] = [];

/** BookCover: the cover image, or the ✦ + title placeholder. 2:3, 4/9/9/4 corners (a book's spine side). */
export function LibCover({ book, width, tone }: { book: { title: string; coverUrl?: string | null }; width: number; /** Reading Plan: the blank cover takes the status colour (--seg 35% into the control surface, 160deg) */ tone?: string }) {
  const { theme } = useTheme();
  const [failed, setFailed] = useState(false);
  const h = width * 1.5;
  const r = { borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 9, borderBottomRightRadius: 9 };
  return book.coverUrl && !failed ? <Image source={{ uri: book.coverUrl }} onError={() => setFailed(true)} style={{ width, height: h, ...r }} accessibilityIgnoresInvertColors />
    : tone ? <LinearGradient colors={[mixColor(tone, 0.35, theme.c.surfaceControl), theme.c.surfaceControl]} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={{ width, height: h, ...r, alignItems: 'center', justifyContent: 'center', padding: 8 }}>
      <Text numberOfLines={5} center style={{ fontFamily: fonts.editorial, fontSize: Math.min(12.8, Math.max(9, width / 6)), lineHeight: Math.min(15.5, Math.max(11, width / 5)), color: theme.c.text }}>{book.title}</Text>
    </LinearGradient>
    : <View style={{ width, height: h, ...r, backgroundColor: withAlpha(theme.c.primary, 0.18), borderWidth: 1, borderColor: theme.c.border, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4 }}>
      <Text color={theme.c.muted} style={{ fontSize: 14 }}>✦</Text>
      <Text numberOfLines={4} center style={{ fontFamily: fonts.editorial, fontSize: Math.max(9, width / 10), lineHeight: Math.max(11, width / 8), color: theme.c.text }}>{book.title}</Text>
    </View>;
}

/** Library V2 tile: the cover is the card; status badge top-right, favourite top-left, title + author beneath. */
const LibraryTile = memo(function LibraryTile({ item, width, onOpen, selected }: { item: CanonicalItem; width: number; onOpen: (i: CanonicalItem) => void; selected?: boolean }) {
  const { theme } = useTheme();
  const t = toneOf(item.status);
  const small = width < 120;
  const b = small ? 20 : 24;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}${item.creator ? `, ${item.creator}` : ''}, ${BOOK_STATUS_LABEL[t]}${item.favorite ? ', favorite' : ''}`} accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={() => { tap(); onOpen(item); }} style={({ pressed }) => ({ width, gap: 3, transform: [{ translateY: pressed ? -3 : 0 }] })}>
      <View style={{ marginBottom: 4, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 9, borderBottomRightRadius: 9, shadowColor: selected ? theme.c.selectedBorder : '#000', shadowOpacity: selected ? 0.8 : 0.45, shadowRadius: selected ? 10 : 9, shadowOffset: { width: 3, height: 8 },
        borderWidth: selected ? 3 : 0, borderColor: theme.c.selectedBorder }}>
        {item.book ? <LibCover book={item.book} width={width - (selected ? 6 : 0)} /> : null}
        <View accessibilityElementsHidden style={{ position: 'absolute', top: small ? 4 : 6, right: small ? 4 : 6, width: b, height: b, borderRadius: b / 2, backgroundColor: STATUS_COLOR[t].tone, borderWidth: 2, borderColor: 'rgba(18,12,31,.85)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={STATUS_ICON[t]} size={small ? 10 : 12} color={STATUS_COLOR[t].ink} strokeWidth={2.6} />
        </View>
        {item.favorite ? <View accessibilityElementsHidden style={{ position: 'absolute', top: small ? 4 : 6, left: small ? 4 : 6, width: small ? 18 : 22, height: small ? 18 : 22, borderRadius: 11, backgroundColor: theme.c.pop, alignItems: 'center', justifyContent: 'center' }}><Icon name="favorite" size={small ? 10 : 11} color="#fff" fill="#fff" /></View> : null}
        {selected !== undefined ? <View style={{ position: 'absolute', bottom: 6, right: 6, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#fff', backgroundColor: selected ? theme.c.selectedBorder : 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center' }}>{selected ? <Icon name="check" size={13} color="#fff" strokeWidth={2.6} /> : null}</View> : null}
      </View>
      <Text numberOfLines={2} style={{ fontFamily: fonts.editorial, fontSize: small ? 13.5 : 15.5, lineHeight: small ? 16 : 18, color: theme.c.text }}>{shortTitle(item.title)}</Text>
      {item.creator ? <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: small ? 11 : 12.5, color: theme.c.muted }}>{item.creator}</Text> : null}
    </Pressable>
  );
});

/** RatingStars: five stars, half steps, filled in the accent. */
export function RatingStars({ value, size = 11 }: { value: number; size?: number }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={`${value} of 5 stars`}>{[1, 2, 3, 4, 5].map((n) => <Text key={n} style={{ fontSize: size, lineHeight: size + 2, color: value >= n - 0.25 ? theme.c.pop : value >= n - 0.75 ? withAlpha(theme.c.pop, 0.55) : withAlpha(theme.c.muted, 0.35) }}>★</Text>)}</View>;
}

/** Library V2 list row: cover + title/author, status pill, rating, progress, date. Two lines on a phone. */
const LibraryRow = memo(function LibraryRow({ item, sessions, onOpen, selected }: { item: CanonicalItem; sessions: readonly ReadingSession[]; onOpen: (i: CanonicalItem) => void; selected?: boolean }) {
  const { theme } = useTheme();
  const ink = useInk();
  const book = item.book;
  const t = toneOf(item.status);
  const position = book && book.status === 'reading' ? bookPosition(book, [...sessions]) : null;
  const percent = book?.totalPages && position !== null ? Math.min(100, Math.round((100 * position) / book.totalPages)) : null;
  const finishedOn = book?.completions?.at(-1)?.finishedOn ?? book?.finishedOn;
  const date: [string, string] = t === 'finished' && finishedOn ? ['Finished', finishedOn] : t === 'reading' && book?.startedOn ? ['Started', book.startedOn] : ['Added', item.createdAt];
  return (
    <Pressable accessibilityRole="button" accessibilityState={selected === undefined ? undefined : { selected }} onPress={() => { tap(); onOpen(item); }}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 12, backgroundColor: pressed || selected ? withAlpha(theme.c.selectedBorder, 0.1) : 'transparent' })}>
      <View>{book ? <LibCover book={book} width={34} /> : null}{selected !== undefined ? <View style={{ position: 'absolute', top: -4, left: -4, width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#fff', backgroundColor: selected ? theme.c.selectedBorder : 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center' }}>{selected ? <Icon name="check" size={11} color="#fff" strokeWidth={2.6} /> : null}</View> : null}</View>
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 15, color: theme.c.text }}>{item.title}</Text>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{shortDate(date[1])}</Text>
        </View>
        {item.creator ? <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: 12, color: theme.c.muted }}>{item.creator}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2, paddingLeft: 6, paddingRight: 9, borderRadius: 99, backgroundColor: withAlpha(STATUS_COLOR[t].tone, 0.22), borderWidth: 1, borderColor: withAlpha(STATUS_COLOR[t].tone, 0.6) }}>
            <Icon name={STATUS_ICON[t]} size={11} color={STATUS_COLOR[t].tone} strokeWidth={2.4} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, color: ink.text }}>{BOOK_STATUS_LABEL[t]}</Text>
          </View>
          {item.favorite ? <Icon name="favorite" size={12} color={theme.c.pop} /> : null}
          {item.rating ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><RatingStars value={item.rating} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: theme.c.muted }}>{item.rating.toFixed(1)}</Text></View> : null}
          {percent !== null ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: ink.fill, overflow: 'hidden' }}><View style={{ width: `${Math.max(percent, 3)}%`, height: 5, backgroundColor: STATUS_COLOR.reading.tone }} /></View><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{percent}%</Text></View> : null}
        </View>
      </View>
      <Icon name="chevron" size={14} color={theme.c.muted} />
    </Pressable>
  );
});


/**
 * MuseChoiceMenu with the web's own `valueLabel` trigger (e.g. "Sort", "24"): the same glass option list as the
 * native ChoiceMenu, the selected option checked, anchored under its trigger.
 */
export function MenuButton<T extends string>({ label, trigger, value, options, onSelect, icon, height = 38, style, small }: { label: string; trigger: string; value: T; options: readonly { id: T; label: string }[]; onSelect: (id: T) => void; icon?: IconName; height?: number; style?: object; /** three to a row on iPhone: tighter padding and type */ small?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  return (
    <View ref={ref} style={style}>
      <MuseButton accessibilityLabel={`${label}: ${options.find((o) => o.id === value)?.label ?? trigger}`} selected={open} height={height} style={{ paddingHorizontal: small ? 2 : 10 }} onPress={() => ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: small ? 3 : 5, flexShrink: 1, minWidth: 0 }}>
          {icon ? <Icon name={icon} size={15} color={open ? c.selectedText : c.text} /> : null}
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: small ? 12 : 13, color: open ? c.selectedText : c.text }}>{trigger}</Text>
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={13} color={c.muted} /></View>
        </View>
      </MuseButton>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Close menu">
          {anchor ? (
            <View accessibilityRole="menu" style={{ position: 'absolute', right: Math.max(8, screenW() - anchor.x - anchor.w), top: anchor.y + anchor.h + 6, minWidth: 200, padding: 6, gap: 2, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.45 : 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
              {options.map((o) => {
                const on = o.id === value;
                return (
                  <Pressable key={o.id} accessibilityRole="menuitem" accessibilityState={{ selected: on }} onPress={() => { tap(); setOpen(false); if (!on) onSelect(o.id); }}
                    style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent', backgroundColor: pressed ? c.washSecondary : on ? withAlpha(c.selectedBorder, 0.1) : 'transparent' })}>
                    <Text style={{ flex: 1, fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.5, color: on ? c.selectedText : c.text }}>{o.label}</Text>
                    {on ? <Icon name="check" size={14} color={c.selectedText} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}
const screenW = () => Dimensions.get('window').width;

/** PaginationControls: "1–24 of 120 books · Page 1 of 5", per-page menu, ‹ 1 2 … 5 ›. */
function Pager({ total, page, size, noun, onPage, onSize, top }: { total: number; page: number; size: PageSize; noun: string; onPage: (n: number) => void; onSize: (s: PageSize) => void; top?: boolean }) {
  const { theme } = useTheme();
  const ink = useInk();
  const w = pageWindow(total, page, size);
  if (!w.total) return null;
  const single = w.total === 1 ? noun.replace(/s$/, '') : noun;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text accessibilityLiveRegion={top ? 'polite' : undefined} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 12.5, color: theme.c.muted }}>
          <Text style={{ fontFamily: fonts.uiBold, color: theme.c.text }}>{w.from.toLocaleString()}–{w.to.toLocaleString()}</Text> of {w.total.toLocaleString()} {single} · Page {w.page} of {w.pages}
        </Text>
        <Text variant="eyebrow" tone="muted">Per page</Text>
        <MenuButton label="Library per page" trigger={String(w.size)} value={String(w.size)} options={PAGE_SIZES.map((s) => ({ id: String(s), label: `${s} per page` }))} onSelect={(id) => onSize(Number(id) as PageSize)} height={34} />
      </View>
      {w.pages > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <Arrow glyph="‹" label="Previous page" disabled={w.page <= 1} onPress={() => onPage(w.page - 1)} />
          {pageButtons(w.page, w.pages).map((n, i) => n === null ? <Text key={`g${i}`} tone="muted">…</Text> : (
            <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Page ${n}`} accessibilityState={{ selected: n === w.page }} onPress={() => { if (n !== w.page) { tap(); onPage(n); } }}
              style={{ minWidth: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: n === w.page ? 1.5 : 0, borderColor: theme.c.selectedBorder, backgroundColor: n === w.page ? withAlpha(theme.c.selectedBorder, 0.14) : 'transparent' }}>
              <Text style={{ fontFamily: n === w.page ? fonts.uiBold : fonts.uiMedium, fontSize: 14, color: n === w.page ? theme.c.selectedText : ink.text }}>{n}</Text>
            </Pressable>
          ))}
          <Arrow glyph="›" label="Next page" disabled={w.page >= w.pages} onPress={() => onPage(w.page + 1)} />
        </View>
      ) : null}
    </View>
  );
}

/** A Library tool button (.muse-lib-tool, ghost) with an optional count badge. */
function Tool({ icon, label, onPress, count, on }: { icon: IconName; label: string; onPress: () => void; count?: number; on?: boolean }) {
  const { theme } = useTheme();
  return (
    <MuseButton selected={on} onPress={onPress} height={38} accessibilityLabel={label} style={{ paddingHorizontal: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Icon name={icon} size={15} color={on ? theme.c.selectedText : theme.c.text} />
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: on ? theme.c.selectedText : theme.c.text }}>{label}</Text>
        {count ? <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: theme.c.selectedBorder, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, color: '#fff' }}>{count}</Text></View> : null}
      </View>
    </MuseButton>
  );
}

/** The web's .muse-lib-pills: big filter pills with an icon and a count. */
function Pill({ label, count, on, onPress, lead }: { label: string; count: number; on: boolean; onPress: () => void; lead: React.ReactNode }) {
  const { theme } = useTheme();
  const ink = useInk();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38, paddingLeft: 9, paddingRight: 13, borderRadius: 99, borderWidth: 1.5, borderColor: on ? theme.c.selectedBorder : ink.line, backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.14) : ink.fill }}>
      {lead}<Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: on ? theme.c.selectedText : ink.text }}>{label} <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: theme.c.muted }}>{count}</Text></Text>
    </Pressable>
  );
}

/**
 * The Books Library tab: components/collections/Collections.tsx (tab=library). Search + Add, then Filters, Sort,
 * Gallery/List and Select in one row; removable active-filter chips; matching saved series; the paged cover gallery
 * (Compact 3-up, Comfortable/Showcase 2-up) or the list; select books → Add to a reading plan; Books settings.
 */
export function Library({ records, today, onAdd }: { records: WhimsyRecords; today: string; onAdd: () => void }) {
  const { theme } = useTheme();
  const ink = useInk();
  const { width: screen } = useWindowDimensions();
  const collection = useCollections();
  const books = records.books;
  const items = useMemo(() => canonicalItems(books.filter((b) => !b.archivedAt), []), [books]);
  const archivedItems = useMemo(() => canonicalItems(books.filter((b) => b.archivedAt), []), [books]);
  const { prefs, error: prefError } = useLibraryPrefs();
  const [lastGallery, setLastGallery] = useState<LibraryDensity>('compact');
  const [search, setSearch] = useState('');
  const [sort, setSortState] = useState<string>('recent');
  const [statusFilter, setStatusFilter] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [seriesFilter, setSeriesFilter] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [addedAfter, setAddedAfter] = useState('');
  const [completedAfter, setCompletedAfter] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [planOpen, setPlanOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<PageSize>(24);
  useEffect(() => { setSortState(prefs.sort); }, [prefs.sort]);
  const persist = (next: CollectionsPreferences) => { void savePrefsNow(next).catch(() => undefined); };
  const setDensity = (density: LibraryDensity) => { if (prefs.density !== 'list') setLastGallery(prefs.density); if (density !== prefs.density) persist({ ...prefs, density }); };
  const setSort = (next: string) => { setSortState(next); if (collectionSorts.includes(next as CollectionSort) && next !== prefs.sort) persist({ ...prefs, sort: next as CollectionSort }); };
  const genres = useMemo(() => [...new Set(items.flatMap((i) => i.genre.split(',').map((v) => v.trim()).filter(Boolean)))].sort(), [items]);
  const seriesIds = useMemo(() => (seriesFilter ? new Set(collection.records.seriesMembers.filter((m) => m.series_id === seriesFilter).map((m) => m.book_id ?? m.media_id)) : null), [seriesFilter, collection.records.seriesMembers]);
  const seriesNames = useMemo(() => {
    const titles = new Map(collection.records.series.map((r) => [r.id, r.title]));
    const names = new Map<string, string[]>();
    for (const m of collection.records.seriesMembers) { const id = m.book_id ?? m.media_id; const n = titles.get(m.series_id); if (id && n) names.set(id, [...(names.get(id) ?? []), n]); }
    return names;
  }, [collection.records.series, collection.records.seriesMembers]);
  const advanced = Number(!!genreFilter) + Number(!!ratingFilter) + Number(!!tagFilter) + Number(!!seriesFilter) + Number(favoriteOnly) + Number(!!addedAfter) + Number(!!completedAfter);
  const filtered = useMemo(() => browseLibrary(statusFilter === 'archived' ? archivedItems : items, { kind: 'book', status: statusFilter === 'archived' ? '' : statusFilter, genre: genreFilter, rating: ratingFilter, tag: tagFilter, seriesIds, favoriteOnly, addedAfter, completedAfter, search }, sort, seriesNames),
    [statusFilter, archivedItems, items, genreFilter, ratingFilter, tagFilter, seriesIds, favoriteOnly, addedAfter, completedAfter, search, sort, seriesNames]);
  const visibleKey = JSON.stringify([search.trim(), sort, statusFilter, genreFilter, ratingFilter, tagFilter, seriesFilter, favoriteOnly, addedAfter, completedAfter]);
  useEffect(() => setPage(1), [visibleKey]);
  const w = pageWindow(filtered.length, page, size);
  const pageSlice = pageItems(filtered, w);
  const activeCount = Number(!!statusFilter) + advanced;
  const hasContentFilters = !!(search.trim() || statusFilter || advanced);
  const clearFilters = () => { setSearch(''); setStatusFilter(''); setGenreFilter(''); setRatingFilter(''); setTagFilter(''); setSeriesFilter(''); setFavoriteOnly(false); setAddedAfter(''); setCompletedAfter(''); };
  const statusName = (id: string) => (id === 'archived' ? 'Archived' : BOOK_STATUS_LABEL[id as BookStatus] ?? id);
  const chips: [string, () => void][] = [
    ...(statusFilter ? [[statusName(statusFilter), () => setStatusFilter('')] as [string, () => void]] : []),
    ...(favoriteOnly ? [['Favorites', () => setFavoriteOnly(false)] as [string, () => void]] : []),
    ...(genreFilter ? [[genreFilter, () => setGenreFilter('')] as [string, () => void]] : []),
    ...(ratingFilter ? [[`${ratingFilter}★ and up`, () => setRatingFilter('')] as [string, () => void]] : []),
    ...(seriesFilter ? [[collection.records.series.find((r) => r.id === seriesFilter)?.title ?? 'Series', () => setSeriesFilter('')] as [string, () => void]] : []),
    ...(tagFilter ? [[`#${tagFilter}`, () => setTagFilter('')] as [string, () => void]] : []),
    ...(addedAfter ? [[`Added since ${addedAfter}`, () => setAddedAfter('')] as [string, () => void]] : []),
    ...(completedAfter ? [[`Finished since ${completedAfter}`, () => setCompletedAfter('')] as [string, () => void]] : []),
  ];
  const open = useCallback((item: CanonicalItem) => {
    if (selecting) { setSelectedIds((l) => (l.includes(item.id) ? l.filter((id) => id !== item.id) : [...l, item.id])); return; }
    router.push({ pathname: '/books/[id]', params: { id: item.id } });
  }, [selecting]);
  const searchTerm = search.trim().toLowerCase();
  const seriesMatches = searchTerm.length >= 3 ? collection.records.series.filter((r) => r.kind === 'book' && r.title.toLowerCase().includes(searchTerm)).slice(0, 6) : [];
  const listView = prefs.density === 'list';
  const cols = prefs.density === 'compact' ? 3 : 2;
  const gap = cols === 3 ? 12 : 16;
  const tileW = Math.floor((screen - layout.gutter * 2 - gap * (cols - 1)) / cols);
  const pager = (top: boolean) => <Pager top={top} total={filtered.length} page={page} size={size} noun="books" onPage={setPage} onSize={(s) => { setPage(Math.floor(((page - 1) * size) / s) + 1); setSize(s); }} />;
  const bookCount = items.length;
  const favoriteCount = items.filter((i) => i.favorite).length;
  return (
    <View style={{ gap: 10 }}>
      {/* .muse-lib-toolbar */}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Field placeholder="Search your library…" accessibilityLabel="Search your library" value={search} onChangeText={setSearch} clearButtonMode="while-editing" returnKeyType="search" /></View>
        <Button compact icon="plus" label="Add" accessibilityLabel="Add a book" onPress={onAdd} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Tool icon="filter" label="Filters" count={activeCount} on={filtersOpen} onPress={() => setFiltersOpen(true)} />
        <MenuButton label="Collection sort" icon="sort" trigger="Sort" value={sort} options={Object.entries(sortLabel).map(([id, label]) => ({ id, label }))} onSelect={setSort} />
        <View style={{ flex: 1 }} />
        <View accessibilityRole="radiogroup" accessibilityLabel="Library view" style={{ flexDirection: 'row', borderRadius: 10, borderWidth: 1, borderColor: ink.line, overflow: 'hidden' }}>
          {([['grid', !listView, () => setDensity(lastGallery), 'Gallery'], ['list', listView, () => setDensity('list'), 'List']] as const).map(([icon, on, press, label]) => (
            <Pressable key={icon} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => { tap(); press(); }} style={{ width: 38, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.16) : 'transparent' }}>
              {icon === 'grid' ? <GridGlyph color={on ? theme.c.selectedText : theme.c.muted} /> : <Icon name="list" size={17} color={on ? theme.c.selectedText : theme.c.muted} />}
            </Pressable>
          ))}
        </View>
        <Tool icon="check" label={selecting ? 'Done' : 'Select'} on={selecting} onPress={() => { if (selecting) { setSelecting(false); setSelectedIds([]); } else setSelecting(true); }} />
      </View>
      {chips.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }} accessibilityLabel="Active filters">
          {chips.map(([text, remove]) => (
            <Pressable key={text} accessibilityRole="button" accessibilityLabel={`Remove filter: ${text}`} onPress={() => { tap(); remove(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 99, backgroundColor: withAlpha(theme.c.selectedBorder, 0.14), borderWidth: 1, borderColor: withAlpha(theme.c.selectedBorder, 0.5) }}>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: theme.c.selectedText }}>{text}</Text><Icon name="close" size={11} color={theme.c.selectedText} />
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={clearFilters} hitSlop={8}><Text variant="label" tone="link">Clear all</Text></Pressable>
        </View>
      ) : null}
      {prefError ? <Text variant="meta" color={theme.c.moodRed}>{prefError}</Text> : null}
      {seriesMatches.length ? (
        <View style={{ gap: 6 }}>
          <Text variant="eyebrow" tone="muted">Series</Text>
          {seriesMatches.map((row) => {
            const p = seriesProgress(row, collection.records.seriesMembers, books, collection.records.media);
            const covers = collection.records.seriesMembers.filter((m) => m.series_id === row.id && !m.hidden && m.role !== 'collection').sort((a, b) => a.sequence - b.sequence).slice(0, 3)
              .map((m) => ({ title: books.find((b) => b.id === m.book_id)?.title ?? m.catalog_title ?? '', coverUrl: books.find((b) => b.id === m.book_id)?.coverUrl || m.catalog_cover_url || null }));
            return (
              <Pressable key={row.id} accessibilityRole="button" onPress={() => { tap(); setSeriesFilter(row.id); setSearch(''); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 14, borderWidth: 1, borderColor: ink.line, backgroundColor: ink.fill }}>
                <View style={{ flexDirection: 'row', width: 60, height: 42 }}>{(covers.length ? covers : [{ title: row.title, coverUrl: null }]).map((c, i) => <View key={i} style={{ position: 'absolute', left: i * 13, transform: [{ rotate: `${(i - 1) * 4}deg` }] }}><LibCover book={c} width={28} /></View>)}</View>
                <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 15, color: theme.c.text }} numberOfLines={1}>{row.title}</Text><Text variant="meta" tone="muted">{p.completed} of {p.availableTotal} read</Text></View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {!items.length && !archivedItems.length ? <Empty icon="bookshelf" title="Your shelves are ready for a first story." detail="Add a book to begin your library." action={{ label: 'Add Book', onPress: onAdd }} />
        : !filtered.length && hasContentFilters ? <Empty icon="search" title="Nothing matches these filters." detail="Try another search or filter to see your collection." action={{ label: 'Clear filters', onPress: clearFilters }} />
          : (
            <View style={{ gap: 12 }}>
              {pager(true)}
              {listView ? <View>{pageSlice.map((item) => <LibraryRow key={item.id} item={item} sessions={records.sessions ?? NO_SESSIONS} onOpen={open} selected={selecting ? selectedIds.includes(item.id) : undefined} />)}</View>
                : <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: cols === 3 ? 18 : 22 }}>{pageSlice.map((item) => <LibraryTile key={item.id} item={item} width={tileW} onOpen={open} selected={selecting ? selectedIds.includes(item.id) : undefined} />)}</View>}
              {pager(false)}
            </View>
          )}
      {selecting ? (
        <View accessibilityLabel="Selected books" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 18, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceRaised }}>
          <Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{selectedIds.length} selected</Text>
          <Button compact label="Add to a reading plan…" disabled={!selectedIds.length} onPress={() => setPlanOpen(true)} />
          <Button compact kind="secondary" label="Cancel" onPress={() => { setSelecting(false); setSelectedIds([]); }} />
        </View>
      ) : null}

      <MuseDrawer visible={filtersOpen} title="Filters" onClose={() => setFiltersOpen(false)} doneLabel={`Show ${filtered.length.toLocaleString()}`} onDone={() => setFiltersOpen(false)}>
        <Text variant="eyebrow" tone="muted">Show</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pill label="All books" count={bookCount} on={!statusFilter && !favoriteOnly} onPress={() => { setStatusFilter(''); setFavoriteOnly(false); }} lead={<Icon name="openbook" size={14} />} />
          {BOOK_STATUS_ORDER.map((id) => <Pill key={id} label={BOOK_STATUS_LABEL[id]} count={items.filter((i) => i.status === id).length} on={statusFilter === id} onPress={() => setStatusFilter(statusFilter === id ? '' : id)} lead={<StatusDot status={id} size={10} />} />)}
          <Pill label="Favorites" count={favoriteCount} on={favoriteOnly} onPress={() => setFavoriteOnly(!favoriteOnly)} lead={<Icon name="favorite" size={14} />} />
          {archivedItems.length ? <Pill label="Archived" count={archivedItems.length} on={statusFilter === 'archived'} onPress={() => setStatusFilter(statusFilter === 'archived' ? '' : 'archived')} lead={<Icon name="archive" size={14} />} /> : null}
        </View>
        <Text variant="eyebrow" tone="muted">Narrow it down</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, gap: 4 }}><Text variant="meta" tone="muted">Genre</Text><ChoiceMenu label="Collection genre" value={genreFilter} options={[{ id: '', label: 'All genres' }, ...genres.map((g) => ({ id: g, label: g }))]} onSelect={setGenreFilter} /></View>
          <View style={{ flex: 1, gap: 4 }}><Text variant="meta" tone="muted">Your rating</Text><ChoiceMenu label="Collection rating" value={ratingFilter} options={[{ id: '', label: 'Any rating' }, ...[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((r) => ({ id: String(r), label: `${r}/5` }))]} onSelect={setRatingFilter} /></View>
        </View>
        <View style={{ gap: 4 }}><Text variant="meta" tone="muted">Series</Text><ChoiceMenu label="Collection series" value={seriesFilter} options={[{ id: '', label: 'All series' }, ...collection.records.series.map((r) => ({ id: r.id, label: r.title }))]} onSelect={setSeriesFilter} /></View>
        <Field label="Personal tag" value={tagFilter} onChangeText={setTagFilter} placeholder="Search your tags" autoCapitalize="none" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><DateField label="Added on or after" optional emptyLabel="Any date" value={addedAfter || undefined} onChange={(v) => setAddedAfter(v ?? '')} /></View>
          <View style={{ flex: 1 }}><DateField label="Finished on or after" optional emptyLabel="Any date" value={completedAfter || undefined} onChange={(v) => setCompletedAfter(v ?? '')} /></View>
        </View>
        <Button kind="secondary" label="Clear all" disabled={!activeCount && !search} onPress={clearFilters} />
      </MuseDrawer>

      <AddToPlanSheet visible={planOpen} books={items.filter((i) => selectedIds.includes(i.id)).map((i) => ({ id: i.id, title: i.title }))} today={today} onClose={() => { setPlanOpen(false); setSelecting(false); setSelectedIds([]); }} />
    </View>
  );
}


/** The Books header's Settings (Collections preferences dialog): Library cover size, the Daily Edit Bookshelf widget, import/export. */
export function BooksSettingsSheet({ visible, onClose, records, reload }: { visible: boolean; onClose: () => void; records: WhimsyRecords | null; reload: () => void }) {
  const { theme } = useTheme();
  const { prefs } = useLibraryPrefs();
  const [draft, setDraft] = useState(prefs);
  const [prefBusy, setPrefBusy] = useState(false);
  const [prefError, setPrefError] = useState('');
  const [widgetBusy, setWidgetBusy] = useState(false);
  useEffect(() => { if (visible) { setDraft(prefs); setPrefError(''); } }, [visible, prefs]);
  const booksWidget = records?.widgets.find((x) => x.experience === 'bookshelf');
  async function toggleWidget(enabled: boolean) {
    if (widgetBusy) return; setWidgetBusy(true);
    try { await saveWhimsyRecord(supabase(), 'widgets', { record: { id: booksWidget?.id ?? crypto.randomUUID(), experience: 'bookshelf', enabled, ...bookshelfWidgetExtras(booksWidget) }, expectedRevision: booksWidget?.revision ?? 0, commandId: crypto.randomUUID() } as never); reload(); }
    catch (e) { setPrefError(e instanceof Error ? e.message : 'Books settings could not be saved.'); } finally { setWidgetBusy(false); }
  }
  async function savePrefs() {
    setPrefBusy(true); setPrefError('');
    try { await savePrefsNow(draft); onClose(); } catch (e) { setPrefError(e instanceof Error ? e.message : 'Preferences could not be saved.'); } finally { setPrefBusy(false); }
  }
  return (
      <MuseDrawer visible={visible} title="Settings" onClose={onClose} doneLabel={prefBusy ? 'Saving…' : 'Save'} doneDisabled={prefBusy} onDone={() => void savePrefs()}>
        <Text variant="section">Library</Text>
        <View style={{ gap: 4 }}><Text variant="meta" tone="muted">Cover size</Text><ChoiceMenu label="Default cover size" value={draft.density} options={densityChoices.map(([id, label]) => ({ id, label }))} onSelect={(id) => setDraft({ ...draft, density: id })} /></View>
        <Text variant="section">Books</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><Text variant="body">Show my current read on the Daily Edit</Text><Text variant="meta" tone="muted">Saves right away</Text></View>
          <Switch value={!!booksWidget?.enabled} disabled={widgetBusy} onValueChange={(v) => void toggleWidget(v)} trackColor={{ true: theme.c.selectedBorder }} />
        </View>
        <View style={{ gap: 2 }}><Text variant="heading">Import, export & reading data</Text><Text variant="meta" tone="muted">Goodreads and CSV import, a full library export, and import history. File import and export open in Muse on the web (they need the file picker and server import).</Text></View>
        {prefError ? <Text variant="meta" color={theme.c.moodRed}>{prefError}</Text> : null}
      </MuseDrawer>
  );
}

/** design/ViewIcons GridGlyph: four rounded squares. */
function GridGlyph({ color }: { color: string }) {
  return <View style={{ width: 15, height: 15, flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>{[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 6.5, height: 6.5, borderRadius: 1.5, borderWidth: 1.5, borderColor: color }} />)}</View>;
}

