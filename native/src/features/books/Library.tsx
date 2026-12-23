import React, { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { CoverImage } from '@native/components/CoverImage';
import { Dimensions, Image, Modal, Pressable, Switch, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { bookshelfWidgetExtras, saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { BOOK_STATUS_LABEL, BOOK_STATUS_ORDER, type BookStatus } from '@/lib/books/status';
import { bookPosition, validCoverUrl } from '@/lib/whimsy/books';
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
import { MuseModal } from '@native/components/MuseModal';
import { DateField } from '@native/components/DateField';
import { Empty } from '@native/components/Feedback';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts, layout } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { currentProfile } from '@native/data/stores';
import { AddToPlanSheet, Arrow } from './PlacePicker';
import { exportBookLibrary } from '@/lib/books/import-export';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { randomUUID } from 'expo-crypto';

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

/** BookCover (Bookshelf.css .muse-book-cover): the cover image, or the placeholder — 150deg control surface into 32% accent,
 * a secondary glow top-left, the ✦ in the accent at the top and the title at the bottom. 2:3, 4/9/9/4 corners (a book's spine side). */
export function LibCover({ book, width, tone, radius }: { book: { title: string; coverUrl?: string | null }; width: number; /** Reading Plan: the blank cover takes the status colour (--seg 35% into the control surface, 160deg) */ tone?: string; /** Library gallery: 12 all round */ radius?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [failed, setFailed] = useState(false);
  const h = width * 1.5;
  const r = radius !== undefined ? { borderRadius: radius } : { borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 9, borderBottomRightRadius: 9 };
  if (book.coverUrl && !failed && validCoverUrl(book.coverUrl)) return <CoverImage uri={book.coverUrl} onError={() => setFailed(true)} style={{ width, height: h, ...r }} />;
  if (tone) return (
    <LinearGradient colors={[mixColor(tone, 0.35, c.surfaceControl), c.surfaceControl]} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={{ width, height: h, ...r, alignItems: 'center', justifyContent: 'center', padding: 8 }}>
      <Text numberOfLines={5} center style={{ fontFamily: fonts.editorial, fontSize: Math.min(12.8, Math.max(9, width / 6)), lineHeight: Math.min(15.5, Math.max(11, width / 5)), color: theme.c.text }}>{book.title}</Text>
    </LinearGradient>
  );
  const tiny = width < 48;
  const pad = tiny ? 4 : Math.min(10, width / 7);
  const fs = Math.min(15.7, Math.max(9, width / 5.8));
  return (
    <LinearGradient colors={[c.surfaceControl, mixColor(c.primary, 0.32, c.surface)]} start={{ x: 0.25, y: 0 }} end={{ x: 0.75, y: 1 }}
      style={{ width, height: h, ...r, overflow: 'hidden', borderWidth: 1, borderColor: withAlpha(c.primary, 0.35), padding: pad, justifyContent: tiny ? 'center' : 'space-between', alignItems: tiny ? 'center' : 'flex-start' }}>
      <Text style={{ fontSize: tiny ? Math.max(12, width / 2.2) : Math.min(25.6, width / 2.7), lineHeight: tiny ? Math.max(14, width / 1.9) : Math.min(32, width / 2.2), color: c.primary }}>✦</Text>
      {tiny ? null : <Text numberOfLines={5} style={{ fontFamily: fonts.editorialSemibold, fontSize: fs, lineHeight: fs * 1.15, color: c.cardInk ?? c.text }}>{book.title}</Text>}
    </LinearGradient>
  );
}

/** Library.css gallery tile: a card (170deg accent wash, hairline, 18 corners) holding the rounded cover with its glass status
 * badge, then the title (Fraunces 1rem, two lines) and the author. */
const LibraryTile = memo(function LibraryTile({ item, width, onOpen, selected }: { item: CanonicalItem; width: number; onOpen: (i: CanonicalItem) => void; selected?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const ink = c.cardInk ?? c.text;
  const t = toneOf(item.status);
  const done = t === 'finished';
  const coverW = width - 22;
  const hasCover = !!item.book?.coverUrl;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}${item.creator ? `, ${item.creator}` : ''}, ${BOOK_STATUS_LABEL[t]}${item.favorite ? ', favorite' : ''}`} accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={() => { tap(); onOpen(item); }} style={({ pressed }) => ({ width, borderRadius: 18, borderWidth: 1, borderColor: withAlpha(ink, 0.09), overflow: 'hidden', transform: [{ translateY: pressed ? -3 : 0 }] })}>
      {hasCover ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: withAlpha(ink, 0.04) }}>
          <CoverImage uri={item.book!.coverUrl} blurRadius={28} style={{ position: 'absolute', top: -20, left: -20, right: -20, bottom: -20, opacity: 0.72 }} />
        </View>
      ) : <LinearGradient colors={[withAlpha(c.primary, 0.16), withAlpha(c.secondary, 0.08)]} start={{ x: 0.41, y: 0 }} end={{ x: 0.59, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />}
      <View style={{ paddingTop: 10, paddingHorizontal: 10, paddingBottom: 12, gap: 4 }}>
        <View style={{ marginBottom: 6, borderRadius: 12, shadowColor: selected ? c.primary : '#000', shadowOpacity: selected ? 0.8 : 0.5, shadowRadius: selected ? 10 : 9, shadowOffset: { width: 0, height: 9 },
          borderWidth: selected ? 3 : 0, borderColor: c.primary }}>
          {item.book ? <LibCover book={item.book} width={coverW - (selected ? 6 : 0)} radius={12} /> : null}
          <View accessibilityElementsHidden style={{ position: 'absolute', top: 7, right: 7, width: 26, height: 26, borderRadius: 13, backgroundColor: done ? STATUS_COLOR[t].tone : 'rgba(10,6,20,.9)', /* her call (Dec 10): Production's .62 glass reads black only over its blur; native has no blur, so near-solid */ borderWidth: done ? 0 : 1.5, borderColor: withAlpha(STATUS_COLOR[t].tone, 0.75), alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } }}>
            <Icon name={STATUS_ICON[t]} size={10} color={done ? STATUS_COLOR[t].ink : STATUS_COLOR[t].tone} strokeWidth={2.6} />
          </View>
          {item.favorite ? <View accessibilityElementsHidden style={{ position: 'absolute', top: 7, right: 38, width: 26, height: 26, borderRadius: 13, backgroundColor: c.pop, alignItems: 'center', justifyContent: 'center' }}><Icon name="favorite" size={12} color="#fff" fill="#fff" /></View> : null}
          {selected !== undefined ? <View style={{ position: 'absolute', bottom: 6, right: 6, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#fff', backgroundColor: selected ? c.primary : 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center' }}>{selected ? <Icon name="check" size={13} color="#fff" strokeWidth={2.6} /> : null}</View> : null}
        </View>
        <Text numberOfLines={2} style={{ marginTop: 2, fontFamily: fonts.editorialSemibold, fontSize: 16, lineHeight: 18.9, color: ink }}>{shortTitle(item.title)}</Text>
        {item.creator ? <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: 12.8, lineHeight: 19, color: c.cardMuted ?? c.muted }}>{item.creator}</Text> : null}
      </View>
    </Pressable>
  );
});

/** RatingStars: five stars, half steps, filled in the accent. */
export function RatingStars({ value, size = 11 }: { value: number; size?: number }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={`${value} of 5 stars`}>{[1, 2, 3, 4, 5].map((n) => <Text key={n} style={{ fontSize: size, lineHeight: size + 2, color: value >= n - 0.25 ? theme.c.pop : value >= n - 0.75 ? withAlpha(theme.c.pop, 0.55) : withAlpha(theme.c.muted, 0.35) }}>★</Text>)}</View>;
}

let touchedRow: string | null = null;
const touchedListeners = new Set<() => void>();
const subscribeTouched = (l: () => void) => { touchedListeners.add(l); return () => { touchedListeners.delete(l); }; };
const touchRow = (id: string) => { if (touchedRow === id) return; touchedRow = id; touchedListeners.forEach((l) => l()); };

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
  const c = theme.c;
  const cink = c.cardInk;
  const water = [c.water1, c.water2, c.waterHighlight, c.water3] as const;
  // The outline belongs to the last row you touched, like the web's focus ring: it appears the moment a finger lands,
  // stays while you hold and scroll, and stays after you let go, until you touch another book (her Dec 18 ask).
  const held = useSyncExternalStore(subscribeTouched, () => touchedRow === item.id, () => false);
  return (
    <Pressable accessibilityRole="button" accessibilityState={selected === undefined ? undefined : { selected }} onPress={() => { tap(); onOpen(item); }}
      onPressIn={() => touchRow(item.id)} onLongPress={() => undefined} delayLongPress={60000} pressRetentionOffset={{ top: 40, bottom: 40, left: 40, right: 40 }}
      style={() => ({ paddingTop: 8, paddingBottom: 8, paddingLeft: 10, paddingRight: 16, gap: 8, borderRadius: 16, borderWidth: 1,
        // .muse-lib-row:hover (a touch on iPhone): the edge takes the book's status colour and the row eases 2px right.
        borderColor: selected ? c.primary : held ? STATUS_COLOR[t].tone : withAlpha(cink, 0.1), backgroundColor: withAlpha(cink, selected ? 0.07 : 0.04), transform: [{ translateX: held ? 2 : 0 }] })}>
      {/* .muse-lib-row-book: 38px cover + title/author */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ borderRadius: 4, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 5, shadowOffset: { width: 2, height: 4 } }}>
          {book ? <LibCover book={book} width={38} radius={4} /> : null}
          {selected !== undefined ? <View style={{ position: 'absolute', top: -4, left: -4, width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#fff', backgroundColor: selected ? c.primary : 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center' }}>{selected ? <Icon name="check" size={11} color="#fff" strokeWidth={2.6} /> : null}</View> : null}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.editorialSemibold, fontSize: 16, lineHeight: 24, color: cink }}>{item.title}</Text>
          {item.creator ? <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: 12.8, lineHeight: 19, color: c.cardMuted }}>{item.creator}</Text> : null}
        </View>
      </View>
      {/* status pill · rating */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, paddingLeft: 7, paddingRight: 11, borderRadius: 99, backgroundColor: withAlpha(STATUS_COLOR[t].tone, 0.22), borderWidth: 1, borderColor: withAlpha(STATUS_COLOR[t].tone, 0.6) }}>
            <Icon name={STATUS_ICON[t]} size={12} color={STATUS_COLOR[t].tone} strokeWidth={2.4} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.8, lineHeight: 17.8, color: cink }}>{BOOK_STATUS_LABEL[t]}</Text>
          </View>
          {item.favorite ? <Icon name="favorite" size={13} color={c.pop} fill={c.pop} /> : null}
        </View>
        {item.rating ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><RatingStars value={item.rating} size={12} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: c.cardMuted }}>{item.rating.toFixed(1)}</Text></View>
          : <Text style={{ fontFamily: fonts.ui, fontSize: 12.8, color: c.cardMuted }}>Not rated</Text>}
      </View>
      {/* progress · date */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        {percent !== null && book?.totalPages ? (
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ height: 7, borderRadius: 99, backgroundColor: withAlpha(cink, 0.1), overflow: 'hidden' }}>
              <LinearGradient colors={water} locations={[0, 0.45, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(percent, 3)}%`, height: 7, borderRadius: 99 }} />
            </View>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.2, lineHeight: 18, color: c.cardMuted, fontVariant: ['tabular-nums'] }}>{percent}% ({position}/{book.totalPages})</Text>
          </View>
        ) : <View style={{ flex: 1 }} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityLabel={`${date[0]} ${shortDate(date[1])}`}>
          <Icon name="calendar" size={13} color={cink} />
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.8, lineHeight: 19, color: cink, fontVariant: ['tabular-nums'] }}>{shortDate(date[1])}</Text>
        </View>
      </View>
    </Pressable>
  );
});


/**
 * MuseChoiceMenu with the web's own `valueLabel` trigger (e.g. "Sort", "24"): the same glass option list as the
 * native ChoiceMenu, the selected option checked, anchored under its trigger.
 */
export function MenuButton<T extends string>({ label, trigger, value, options, onSelect, icon, height = 38, style, small, pill, tight, chip }: { /** .muse-choice-trigger padding only (0 12px) */ tight?: boolean; /** .muse-choice-trigger in a compass toolbar: 36pt pill, white 55%, 11.68 medium */ chip?: boolean; label: string; trigger: string; value: T; options: readonly { id: T; label: string }[]; onSelect: (id: T) => void; icon?: IconName; height?: number; style?: object; /** three to a row on iPhone: tighter padding and type */ small?: boolean; /** Library toolbar: the .muse-lib-sort pill */ pill?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  return (
    <View ref={ref} style={style}>
      {chip ? <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${options.find((o) => o.id === value)?.label ?? trigger}`} accessibilityState={{ expanded: open }} onPress={() => ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: open ? c.selectedBorder : c.border, backgroundColor: mixColor('#ffffff', pressed ? 0.75 : 0.55) })}>
        {icon ? <Icon name={icon} size={13} color={c.text} /> : null}
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: 11.68, color: c.text }}>{trigger}</Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={12} color={c.text} /></View>
      </Pressable> : pill ? <LibPill label={trigger} chevron on={open} accessibilityLabel={`${label}: ${options.find((o) => o.id === value)?.label ?? trigger}`} onPress={() => ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); })} /> : <MuseButton accessibilityLabel={`${label}: ${options.find((o) => o.id === value)?.label ?? trigger}`} selected={open} height={height} style={{ paddingHorizontal: small || tight ? (tight ? 0 : 2) : 10 }} onPress={() => ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); })}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: small ? 3 : 5, flexShrink: 1, minWidth: 0 }}>
          {icon ? <Icon name={icon} size={15} color={open ? c.selectedText : c.text} /> : null}
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: small ? 12 : 13, color: open ? c.selectedText : c.text }}>{trigger}</Text>
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={13} color={c.muted} /></View>
        </View>
      </MuseButton>}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Close menu">
          {anchor ? (
            <View accessibilityRole="menu" style={{ position: 'absolute', /* a trigger in the left half opens rightward, so the 200pt menu never leaves the screen */ ...(anchor.x + anchor.w / 2 < screenW() / 2 ? { left: Math.max(8, Math.min(anchor.x, screenW() - 208)) } : { right: Math.max(8, screenW() - anchor.x - anchor.w) }), top: anchor.y + anchor.h + 6, minWidth: 200, padding: 6, gap: 2, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.45 : 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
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
  return <LibPill icon={icon} label={label} on={on} onPress={onPress} count={count} />;
}

/** Library.css .muse-lib-tool / .muse-lib-sort chip: a 40px pill, 5% ink fill, 12% ink hairline, 13px semibold. */
function LibPill({ icon, label, onPress, count, on, chevron, accessibilityLabel }: { icon?: IconName; label: string; onPress: () => void; count?: number; on?: boolean; chevron?: boolean; accessibilityLabel?: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const ink = c.cardInk;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ selected: !!on }} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ height: 40, paddingHorizontal: 10, borderRadius: 99, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: on ? c.primary : withAlpha(ink, 0.12), backgroundColor: withAlpha(on ? c.primary : ink, pressed || on ? 0.1 : 0.05) })}>
      {icon ? <Icon name={icon} size={15} color={on ? c.primary : ink} /> : null}
      <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 13.1, color: on ? c.primary : ink }}>{label}</Text>
      {count ? <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, color: '#fff' }}>{count}</Text></View> : null}
      {chevron ? <Icon name="chevron" size={12} color={c.cardMuted} /> : null}
    </Pressable>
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
  const tileW = Math.floor((screen - layout.gutter * 2 - 26 - gap * (cols - 1)) / cols);
  const pager = (top: boolean) => <Pager top={top} total={filtered.length} page={page} size={size} noun="books" onPage={setPage} onSize={(s) => { setPage(Math.floor(((page - 1) * size) / s) + 1); setSize(s); }} />;
  const bookCount = items.length;
  const favoriteCount = items.filter((i) => i.favorite).length;
  return (
    <View style={{ borderRadius: 22, overflow: 'hidden', shadowColor: 'rgb(10,4,30)', shadowOpacity: 0.35, shadowRadius: 22, shadowOffset: { width: 0, height: 16 } }}>
    {/* Production's .9 glass sits over a backdrop blur, so it reads light and even; without the blur, native needs the solid surface. */}
    <LinearGradient colors={[theme.c.surface, theme.c.surface]} style={{ borderRadius: 22, borderWidth: 1, borderColor: withAlpha(theme.c.cardInk, 0.08), padding: 12, gap: 16 }}>
      {/* .muse-lib-toolbar: search + round add, then Filters · Sort · view · Select; a hairline beneath */}
      <View style={{ gap: 10, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: withAlpha(theme.c.cardInk, 0.12) }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <View style={{ flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 99, borderWidth: 1, borderColor: withAlpha(theme.c.cardInk, 0.12), backgroundColor: withAlpha(theme.c.surface, 0.9) }}>
            <Icon name="search" size={16} color={theme.c.cardMuted} />
            <TextInput placeholder="Search your library…" accessibilityLabel="Search your library" value={search} onChangeText={setSearch} clearButtonMode="while-editing" returnKeyType="search" placeholderTextColor={theme.c.cardMuted}
              style={{ flex: 1, height: 42, fontFamily: fonts.ui, fontSize: 14, color: theme.c.cardInk, outlineStyle: 'none' } as object} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Add a book" onPress={() => { tap(); onAdd(); }} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: theme.c.action, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
            <Icon name="plus" size={17} color={theme.c.onAccent} strokeWidth={2.4} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Tool icon="filter" label="Filters" count={activeCount} on={filtersOpen} onPress={() => setFiltersOpen(true)} />
          <MenuButton pill label="Collection sort" trigger="Sort" value={sort} options={Object.entries(sortLabel).map(([id, label]) => ({ id, label }))} onSelect={setSort} />
          <View accessibilityRole="radiogroup" accessibilityLabel="Library view" style={{ flexDirection: 'row', gap: 2, padding: 3, height: 40, borderRadius: 99, borderWidth: 1, borderColor: withAlpha(theme.c.cardInk, 0.12), backgroundColor: withAlpha(theme.c.cardInk, 0.05) }}>
            {([['grid', !listView, () => setDensity(lastGallery), 'Gallery'], ['list', listView, () => setDensity('list'), 'List']] as const).map(([icon, on, press, label]) => (
              <Pressable key={icon} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => { tap(); press(); }} style={{ width: 34, height: 32, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <LinearGradient colors={[theme.c.primary, theme.c.secondary]} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
                {icon === 'grid' ? <GridGlyph color={on ? '#fff' : theme.c.cardInk} /> : <View><Icon name="list" size={17} color={on ? '#fff' : theme.c.cardInk} /></View>}
              </Pressable>
            ))}
          </View>
          <View style={{ flex: 1 }} />
          <Tool icon="check" label={selecting ? 'Done' : 'Select'} on={selecting} onPress={() => { if (selecting) { setSelecting(false); setSelectedIds([]); } else setSelecting(true); }} />
        </View>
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
              {listView ? <View style={{ gap: 8 }}>{pageSlice.map((item) => <LibraryRow key={item.id} item={item} sessions={records.sessions ?? NO_SESSIONS} onOpen={open} selected={selecting ? selectedIds.includes(item.id) : undefined} />)}</View>
                : <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: 16 }}>{pageSlice.map((item) => <LibraryTile key={item.id} item={item} width={tileW} onOpen={open} selected={selecting ? selectedIds.includes(item.id) : undefined} />)}</View>}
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

      <MuseModal visible={filtersOpen} title="Filters" onClose={() => setFiltersOpen(false)} doneLabel={`Show ${filtered.length.toLocaleString()}`} onDone={() => setFiltersOpen(false)}>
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
      </MuseModal>

      <AddToPlanSheet visible={planOpen} books={items.filter((i) => selectedIds.includes(i.id)).map((i) => ({ id: i.id, title: i.title }))} today={today} onClose={() => { setPlanOpen(false); setSelecting(false); setSelectedIds([]); }} />
    </LinearGradient>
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
      <MuseModal visible={visible} title="Settings" onClose={onClose} doneLabel={prefBusy ? 'Saving…' : 'Save'} doneDisabled={prefBusy} onDone={() => void savePrefs()}>
        <Text variant="section">Library</Text>
        <View style={{ gap: 4 }}><Text variant="meta" tone="muted">Cover size</Text><ChoiceMenu label="Default cover size" value={draft.density} options={densityChoices.map(([id, label]) => ({ id, label }))} onSelect={(id) => setDraft({ ...draft, density: id })} /></View>
        <Text variant="section">Books</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><Text variant="body">Show my current read on the Daily Edit</Text><Text variant="meta" tone="muted">Saves right away</Text></View>
          <Switch value={!!booksWidget?.enabled} disabled={widgetBusy} onValueChange={(v) => void toggleWidget(v)} trackColor={{ true: theme.c.selectedBorder }} />
        </View>
        <LibraryExport />
        {prefError ? <Text variant="meta" color={theme.c.moodRed}>{prefError}</Text> : null}
      </MuseModal>
  );
}

/** design/ViewIcons GridGlyph: four rounded squares. */
function GridGlyph({ color }: { color: string }) {
  return <View style={{ width: 15, height: 15, flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>{[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 6.5, height: 6.5, borderRadius: 1.5, borderWidth: 1.5, borderColor: color }} />)}</View>;
}


/**
 * Books settings → Export (components/books/BooksSettings.tsx screen 'export'): the same Library CSV and reading-archive
 * ZIP, built by lib/books/import-export on this phone and handed to the share sheet (Save to Files, AirDrop, Mail).
 */
function LibraryExport() {
  const { theme } = useTheme();
  const [busy, setBusy] = React.useState<'csv' | 'zip' | null>(null), [error, setError] = React.useState(''), [done, setDone] = React.useState('');
  const run = async (full: boolean) => {
    if (busy) return; setBusy(full ? 'zip' : 'csv'); setError(''); setDone('');
    const folder = new Directory(Paths.cache, `muse-export-${randomUUID()}`);
    try {
      const data = await exportBookLibrary(supabase() as never, currentProfile().id, full);
      folder.create();
      const name = `muse-library-${new Date().toISOString().slice(0, 10)}.${full ? 'zip' : 'csv'}`, file = new File(folder, name);
      file.write(data as string | Uint8Array);
      await Sharing.shareAsync(file.uri, { mimeType: full ? 'application/zip' : 'text/csv', UTI: full ? 'public.zip-archive' : 'public.comma-separated-values-text', dialogTitle: name });
      setDone('Ready ✦ Save it to Files or send it anywhere.');
    } catch (e) { const m = (e as { message?: unknown } | null)?.message; setError(typeof m === 'string' && m ? m : 'The export couldn’t be prepared. Try again.'); }
    finally { try { folder.delete(); } catch { /* temporary */ } setBusy(null); }
  };
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}><Text variant="heading">Import, export & reading data</Text><Text variant="meta" tone="muted">Take your Library with you. CSV contains current book details. The reading archive adds separate CSVs for reads, sessions, journal, series, collections and attributed import history. It excludes unsaved timers, goals and artwork files. Only the Library CSV supports reimport; the archive is not a full account restore.</Text></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button label={busy === 'csv' ? 'Preparing download…' : 'Download Library CSV'} disabled={!!busy} onPress={() => void run(false)} />
        <Button label={busy === 'zip' ? 'Preparing download…' : 'Download reading archive (ZIP)'} kind="secondary" disabled={!!busy} onPress={() => void run(true)} />
      </View>
      {error ? <Text variant="meta" color={theme.c.moodRed}>{error}</Text> : done ? <Text variant="meta" tone="muted">{done}</Text> : null}
      <Text variant="meta" tone="muted">Goodreads and CSV import arrive with the next Muse app update (it needs the iPhone file picker). Until then, import from Books → Settings on hellomuse.life, even on your phone.</Text>
    </View>
  );
}
