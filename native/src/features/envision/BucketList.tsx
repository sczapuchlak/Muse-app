import { CardSky } from '@native/components/CardSky';
import {sampleMode} from '@native/data/previewMode';
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ActionSheetIOS, Alert, Image, Platform, Pressable, Switch, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect, ClipPath, G, RadialGradient, Stop } from 'react-native-svg';
import { pickLine } from '@/lib/celebration-copy';
import type { Aspiration } from '@/lib/aspirations/models';
import { loadAspirations, saveAspiration } from '@/lib/aspirations/persistence';
import type { BoardImage } from '@/lib/constellation-board';
import { bucketCategories, completionStyles, photoFrame, statusLabels, type BucketEntry, type BucketList as List, type BucketStatus } from '@/lib/bucket-list/models';
import {
  activeFilterCount, allCategories, allTags, bucketSorts, bucketStats, byPosition, completeEntry, defaultList, defaultYearColor, emptyFilter, legendYears, matches, moveEntry,
  nextNumber, nextPosition, range, renumberShift, reopenEntry, shortYear, sortEntries, timeline, withYearColor, yearColor, yearOf, yearPalette, yearPattern,
  type BucketFilter, type BucketSort, type TimelineYear,
} from '@/lib/bucket-list/logic';
import { deleteBucketEntry, loadBucketList, saveBucketEntry, saveBucketList } from '@/lib/bucket-list/persistence';
import { dateLabel } from '@/lib/dates';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, tap, success } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { ErrorState, Loading } from '@native/components/Feedback';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { LinearGradient } from 'expo-linear-gradient';
import { solidTag } from '@native/features/mindspace/MindspaceArchive';
import { useCelebrate } from '@native/components/NativeCelebrations';
import { MenuButton } from '@native/features/books/Library';
import { useFutureReferences } from '@native/features/futurelog/refs';
import { Arrow } from '@native/features/books/PlacePicker';
import { currentProfile } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { previewBucket } from './preview-data';
import { useAddPhotos } from '@native/features/private-images/useAddPhotos';

/**
 * Envision → Bucket List, ported from components/envision/bucket/*: one long-running list of dreams, colored by the year
 * each came true. Same persistence (revision-checked rows), same renumbering, same three views and the same sheets.
 * Photos are added from the iPhone library and stored exactly as the web stores them (features/private-images).
 */

// ── Store: mirrors useBucketList ────────────────────────────────────────────────────────────────────────────────
type State = { stored: List | null; entries: BucketEntry[]; aspirations: Aspiration[]; loaded: boolean; error: string; saving: boolean };
let state: State = { stored: null, entries: [], aspirations: [], loaded: false, error: '', saving: false };
const subs = new Set<() => void>();
const set = (p: Partial<State> | ((s: State) => Partial<State>)) => { state = { ...state, ...(typeof p === 'function' ? p(state) : p) }; subs.forEach((f) => f()); };
const uid = () => currentProfile().id;
const images = (e: BucketEntry) => [...(e.cover ? [e.cover] : []), ...(e.completion.photos ?? [])];
const bucketImages = 'constellation-images';

export async function reloadBucket() {
  try {
    if (PREVIEW) { const p = sampleMode==='empty'?{stored:defaultList(new Date().toISOString().slice(0,10)),entries:[],aspirations:[]}:previewBucket(); set({ ...p, loaded: true, error: '' }); return; }
    const [next, asp] = await Promise.all([loadBucketList(supabase(), uid()), loadAspirations(supabase(), uid()).catch(() => null)]);
    set({ stored: next.list, entries: next.entries, aspirations: asp?.aspirations ?? state.aspirations, loaded: true, error: '' });
  } catch (e) {
    const code = (e as { code?: string })?.code;
    set({ loaded: true, error: code === 'PGRST205' || code === '42P01' ? 'The Bucket List isn’t available on this server yet. Your habits and aspirations are unaffected.' : e instanceof Error ? e.message : 'Your bucket list couldn’t load.' });
  }
}
async function run<T>(work: () => Promise<T>): Promise<T | null> {
  set({ saving: true, error: '' });
  try { const out = await work(); set({ saving: false }); return out; } catch (e) { set({ saving: false, error: e instanceof Error ? e.message : 'That didn’t save. Try again.' }); return null; }
}
const put = (x: BucketEntry) => set((s) => ({ entries: [...s.entries.filter((y) => y.id !== x.id), x] }));
const bump = <T extends { revision: number; updatedAt?: string }>(x: T): T => ({ ...x, revision: x.revision + 1, updatedAt: new Date().toISOString() });
async function putEntry(e: BucketEntry) { if (PREVIEW) return bump(e); return saveBucketEntry(supabase(), uid(), e); }
async function writeList(next: List) { const saved = PREVIEW ? bump(next) : await saveBucketList(supabase(), uid(), next); set({ stored: saved }); return saved; }
/** The list row must exist (and hold the completion year's color) before an entry relies on it. */
async function ensureList(today: string, year: number | null) {
  let current = state.stored;
  if (!current) current = await writeList(defaultList(today));
  if (year) { const withYear = withYearColor(current, year); if (withYear) current = await writeList(withYear); }
  return current;
}
async function removeImages(list: BoardImage[]) { if (!list.length || PREVIEW) return; try { await supabase().storage.from(bucketImages).remove(list.flatMap((i) => [i.path, i.thumbnailPath])); } catch { /* stays private */ } }
const B = {
  saveList: (today: string, next: List) => run(async () => writeList(state.stored ? { ...next, revision: state.stored.revision } : { ...next, revision: 0 })),
  save: (today: string, entry: BucketEntry) => run(async () => {
    let e = entry; await ensureList(today, yearOf(e.completedOn));
    // #12: taking a number moves the dream to that place; the dreams between shift by one, collision-free.
    const shift = renumberShift(state.entries, e);
    const existing = state.entries.find((x) => x.id === e.id);
    if (shift?.shifts.length && existing?.number != null) { put(await putEntry({ ...existing, number: null })); e = { ...e, revision: state.entries.find((x) => x.id === e.id)!.revision }; }
    for (const s of shift?.shifts ?? []) { const cur = state.entries.find((x) => x.id === s.id)!; put(await putEntry({ ...cur, number: s.number })); }
    const before = state.entries.find((x) => x.id === e.id);
    const saved = await putEntry(shift ? { ...e, position: shift.position } : e);
    put(saved);
    if (before) { const kept = new Set(images(saved).map((i) => i.path)); await removeImages(images(before).filter((i) => !kept.has(i.path))); }
    return saved;
  }),
  saveMany: (changed: BucketEntry[]) => run(async () => { for (const e of changed) put(await putEntry(e)); return true; }),
  remove: (e: BucketEntry) => run(async () => { if (!PREVIEW) await deleteBucketEntry(supabase(), uid(), e); set((s) => ({ entries: s.entries.filter((x) => x.id !== e.id) })); await removeImages(images(e)); return true; }),
  saveAspiration: (a: Aspiration) => run(async () => { const saved = PREVIEW ? bump(a) : await saveAspiration(supabase(), uid(), a, a.revision); set((s) => ({ aspirations: [...s.aspirations.filter((x) => x.id !== saved.id), saved] })); return saved; }),
};
function useBucket() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state); }
/** Read-only Bucket List for other modules that reference dreams (Planner → Intentions). */
export function useBucketEntries() { const s = useBucket(); useEffect(() => { if (!state.loaded) void reloadBucket(); }, []); return s; }

// ── Shared parts ───────────────────────────────────────────────────────────────────────────────────────────────
type ViewId = 'classic' | 'cards' | 'timeline';
const views: { id: ViewId; label: string }[] = [{ id: 'classic', label: 'Classic list' }, { id: 'cards', label: 'Collectible cards' }, { id: 'timeline', label: 'Timeline' }];
const prefsKey = 'muse.bucket.view';
type Prefs = { view: ViewId; sort: BucketSort };
export const BUCKET_TITLE_MAX = 26;
export function blankEntry(number: number, position: number): BucketEntry {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), number, position, title: '', notes: null, category: null, tags: [], icon: null, status: 'dreaming', targetYear: null, links: [], cover: null, aspirationId: null,
    completedOn: null, completion: {}, history: [], archivedAt: null, revision: 0, createdAt: now, updatedAt: now };
}
const cleanUrl = (v: string) => { try { const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null; } catch { return null; } };
const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

/** A year's key: color + pattern (from BucketList.css: stripes, dots, grid, waves, cross) + its ring. */
export function YearSwatch({ list, year, size = 18 }: { list: Pick<List, 'yearColors'>; year: number; size?: number }) {
  const { theme } = useTheme();
  const color = yearColor(list, year), pattern = yearPattern(year), ink = 'rgba(255,255,255,0.55)', id = `y${year}${size}`, cell = size > 14 ? 6 : 4, r = size / 2;
  return (
    <View accessible={false} style={{ width: size, height: size, borderRadius: r, borderWidth: 1.5, borderColor: mix(color, theme.c.text, 0.45) }}>
      <Svg width={size - 3} height={size - 3} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <ClipPath id={`c${id}`}><Circle cx={r} cy={r} r={r} /></ClipPath>
          <Pattern id={id} width={pattern === 'stripes' || pattern === 'cross' ? 4 : cell} height={pattern === 'stripes' || pattern === 'cross' ? 4 : cell} patternUnits="userSpaceOnUse">
            {pattern === 'stripes' ? <Line x1={0} y1={4} x2={4} y2={0} stroke={ink} strokeWidth={1.5} /> : null}
            {pattern === 'cross' ? <><Line x1={0} y1={4} x2={4} y2={0} stroke={ink} strokeWidth={1} /><Line x1={0} y1={0} x2={4} y2={4} stroke={ink} strokeWidth={1} /></> : null}
            {pattern === 'dots' ? <Circle cx={cell / 2} cy={cell / 2} r={1.1} fill={ink} /> : null}
            {pattern === 'grid' ? <><Line x1={0} y1={0.5} x2={cell} y2={0.5} stroke={ink} strokeWidth={1} /><Line x1={0.5} y1={0} x2={0.5} y2={cell} stroke={ink} strokeWidth={1} /></> : null}
            {pattern === 'waves' ? <Path d={`M${cell / 2 - 2} ${cell} a2 2 0 0 1 4 0`} stroke={ink} strokeWidth={0.8} fill="none" /> : null}
          </Pattern>
        </Defs>
        <G clipPath={`url(#c${id})`}>
          <Rect width={size} height={size} fill={color} />
          {pattern !== 'solid' ? <Rect width={size} height={size} fill={`url(#${id})`} /> : null}
        </G>
      </Svg>
    </View>
  );
}
/** color-mix(in srgb, a p, b) for hex colors. */
function mix(a: string, b: string, pb: number) {
  const p = (h: string) => { const m = h.match(/^#([0-9a-f]{6})$/i); if (!m) return null; const n = parseInt(m[1]!, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const x = p(a), y = p(b); if (!x || !y) return a;
  return `rgb(${x.map((v, i) => Math.round(v * (1 - pb) + y[i]! * pb)).join(',')})`;
}
export function YearChip({ list, year, stamp }: { list: Pick<List, 'yearColors'>; year: number; stamp?: boolean }) {
  const { theme } = useTheme();
  const color = yearColor(list, year);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: stamp ? 8 : 6, paddingVertical: stamp ? 2 : 1, borderRadius: 999, backgroundColor: stamp ? withAlpha(color, 0.18) : solidTag(theme, theme.c.primary).backgroundColor,
      ...(stamp ? { borderWidth: 1.5, borderColor: color, transform: [{ rotate: '-4deg' }] } : null) }}>
      <YearSwatch list={list} year={year} size={12} />
      <Text style={{ fontFamily: stamp ? fonts.uiBold : fonts.uiSemibold, fontSize: 11.52, lineHeight: 17.28, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{shortYear(year)}</Text>
    </View>
  );
}
const heartPath = 'M12 20.3 4.6 13a4.7 4.7 0 0 1 6.6-6.7l.8.8.8-.8a4.7 4.7 0 0 1 6.6 6.7Z';
/** The heart beside the number: empty while it's a dream; filled with the year's color once it came true. */
export function Heart({ filled, color, size = 20 }: { filled?: boolean; color?: string; size?: number }) {
  const { theme } = useTheme();
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={heartPath} fill={filled && color ? color : 'transparent'} stroke={filled && color ? mix(color, theme.c.text, 0.35) : theme.c.muted} strokeWidth={1.8} strokeLinejoin="round" /></Svg>;
}
function HeartButton({ e, list, onToggle }: { e: BucketEntry; list: List; onToggle: (e: BucketEntry) => void }) {
  const done = e.status === 'completed', y = yearOf(e.completedOn);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ checked: done }} accessibilityLabel={done ? `Came true: ${e.title}. Reopen` : `Cross off: ${e.title}`} hitSlop={8}
      onPress={() => { tap(); onToggle(e); }} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
      <Heart filled={done} color={y ? yearColor(list, y) : undefined} />
    </Pressable>
  );
}
function facts(e: BucketEntry) {
  const out: string[] = [];
  if (e.status === 'planned' || e.status === 'in_progress') out.push(statusLabels[e.status]);
  if (e.category) out.push(e.category);
  if (e.status !== 'completed' && e.targetYear) out.push(`hoping for ${e.targetYear}`);
  return out;
}
type Action = { label: string; destructive?: boolean; run: () => void };
function openMenu(title: string, actions: Action[]) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ title, options: [...actions.map((a) => a.label), 'Cancel'], cancelButtonIndex: actions.length, destructiveButtonIndex: actions.flatMap((a, i) => (a.destructive ? [i] : [])) },
      (i) => actions[i]?.run());
  } else Alert.alert(title, undefined, [...actions.map((a) => ({ text: a.label, style: a.destructive ? ('destructive' as const) : undefined, onPress: a.run })), { text: 'Cancel', style: 'cancel' as const }]);
}
function More({ label, actions }: { label: string; actions: () => Action[] }) {
  const ink = useInk();
  return <Pressable accessibilityRole="button" accessibilityLabel={`More for ${label}`} hitSlop={6} onPress={() => { tap(); openMenu(label, actions()); }} style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}><Icon name="more" size={17} color={ink.muted} /></Pressable>;
}

/** A private photo: short-lived signed URLs, fetched when shown; the saved frame (focal point and zoom) is respected. */
export function BucketPhoto({ image, full, style }: { image: BoardImage; full?: boolean; style: object }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    const path = full ? image.path : image.thumbnailPath;
    // A photo just picked on this device (preview, or before the signed URL is needed) is a local file.
    if (/^(file:|blob:|data:|content:|ph:)/.test(path)) { setSrc(path); return; }
    if (PREVIEW) return;
    void supabase().storage.from(bucketImages).createSignedUrl(full ? image.path : image.thumbnailPath, 300).then(({ data }) => { if (live && data) setSrc(data.signedUrl); });
    return () => { live = false; };
  }, [image, full]);
  const f = photoFrame(image);
  return <View style={[style, { overflow: 'hidden' }]}>{src ? <Image source={{ uri: src }} accessibilityLabel={image.alt || undefined} resizeMode="cover" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', transform: [{ scale: f.zoom }, { translateX: `${(50 - f.x) * (f.zoom - 1) / f.zoom}%` }, { translateY: `${(50 - f.y) * (f.zoom - 1) / f.zoom}%` }] }} /> : null}</View>;
}

// ── Views ─────────────────────────────────────────────────────────────────────────────────────────────────────
type RowActions = { onToggle: (e: BucketEntry) => void; onOpen: (e: BucketEntry) => void; menu: (e: BucketEntry) => Action[] };

function ClassicRow({ e, list, actions, handle }: { e: BucketEntry; list: List; actions: RowActions; handle?: boolean }) {
  const { theme } = useTheme();
  const ink = useInk();
  const y = yearOf(e.completedOn), color = y ? yearColor(list, y) : null, style = list.completionStyle;
  const f = facts(e), hl = !!color && style === 'highlight';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, minHeight: 34, paddingVertical: 3, borderRadius: 8,
      ...(hl ? { borderTopLeftRadius: 4.9, borderTopRightRadius: 9.8, borderBottomRightRadius: 7, borderBottomLeftRadius: 11.2, overflow: 'hidden' } : null),
      borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: hl ? 'transparent' : mixColor(theme.c.divider, 0.7) }}>
      {/* Highlight: the whole line marked in the year's color, like a highlighter across a notebook line. */}
      {hl ? <CssGradient css={`linear-gradient(100deg, ${withAlpha(color!, 0.14)}, ${withAlpha(color!, 0.44)} 5.5%, ${withAlpha(color!, 0.44)} 94.5%, ${withAlpha(color!, 0.22)})`} style={{ position: 'absolute', inset: 0 }} /> : null}
      {handle ? <View style={{ paddingTop: 7 }}><Icon name="grip" size={14} color={ink.muted} /></View> : null}
      {list.showNumbers ? <Text style={{ minWidth: 26, paddingTop: 5, textAlign: 'right', fontSize: 13.76, lineHeight: 20.64, fontVariant: ['tabular-nums'], color: hl ? theme.c.text : ink.muted }}>{e.number ? `${e.number}.` : ''}</Text> : null}
      <HeartButton e={e} list={list} onToggle={actions.onToggle} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${e.title}${y ? `. Completed ${dateLabel(e.completedOn!)}` : ''}`} onPress={() => actions.onOpen(e)} style={{ flex: 1, minWidth: 0, paddingTop: 4 }}>
        <Text style={{ fontSize: 15.2, lineHeight: 21.28, color: color && style === 'strike' ? ink.muted : ink.text, ...(color && style === 'strike' ? { textDecorationLine: 'line-through', textDecorationColor: color } : null) }}>
          {e.icon ? `${e.icon} ` : ''}{e.title}
        </Text>
        {f.length || e.tags.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 2, marginTop: 1 }}>
          {f.length ? <Text style={{ fontSize: 11.84, lineHeight: 17.76, color: hl ? theme.c.text : ink.muted }}>{f.join(' · ')}</Text> : null}
          {e.tags.map((t) => <Text key={t} style={{ fontSize: 11.84, lineHeight: 17.76, color: theme.c.selectedText }}>#{t}</Text>)}
        </View> : null}
      </Pressable>
      {y ? <View style={{ paddingTop: 4 }}><YearChip list={list} year={y} stamp={style === 'stamp'} /></View> : null}
      <More label={e.title} actions={() => actions.menu(e)} />
    </View>
  );
}

function QuickAdd({ list, entries, busy, onAdd }: { list: List; entries: BucketEntry[]; busy: boolean; onAdd: (title: string) => Promise<boolean> }) {
  const ink = useInk();
  const { theme } = useTheme();
  const [draft, setDraft] = useState('');
  const submit = () => { const t = draft.trim(); if (!t) return; void onAdd(t).then((ok) => { if (ok) setDraft(''); }); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3 }}>
      {list.showNumbers ? <Text style={{ minWidth: 26, textAlign: 'right', fontSize: 13.76, lineHeight: 20.64, fontVariant: ['tabular-nums'], color: ink.muted }}>{nextNumber(entries)}.</Text> : null}
      <View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center', opacity: 0.8 }}><Svg width={20} height={20} viewBox="0 0 24 24"><Path d={heartPath} fill="transparent" stroke={theme.c.border} strokeWidth={1.8} strokeLinejoin="round" /></Svg></View>
      <TextInput accessibilityLabel="Add a dream" maxLength={200} value={draft} placeholder="Add a dream…" placeholderTextColor={ink.muted} onChangeText={setDraft} onSubmitEditing={submit} returnKeyType="done"
        style={{ fontFamily: fonts.ui, flex: 1, minWidth: 0, height: 34, paddingHorizontal: 10, fontSize: 14.72, color: ink.text, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, borderRadius: 10 }} />
      <MuseButton accessibilityLabel="Add dream" disabled={!draft.trim() || busy} height={34} style={{ width: 34 }} onPress={submit}><View style={{ marginHorizontal: -12 }}><Icon name="plus" size={14} color={theme.c.text} /></View></MuseButton>
    </View>
  );
}

function CardsView({ list, entries, actions }: { list: List; entries: BucketEntry[]; actions: RowActions }) {
  const { theme } = useTheme();
  const ink = useInk();
  const [width,setWidth]=useState(0);
  const chart = [theme.c.chart1, theme.c.chart2, theme.c.chart3, theme.c.chart4, theme.c.chart5, theme.c.chart6, theme.c.chart7, theme.c.chart8];
  return (
    <View accessibilityLabel="Collectible cards" onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {entries.map((e) => {
        const y = yearOf(e.completedOn), color = y ? yearColor(list, y) : null, photo = e.cover ?? e.completion.photos?.[0];
        const cardInk = chart[[...(e.category ?? e.title)].reduce((n, c) => n + c.charCodeAt(0), 0) % 8]!;
        return (
          <View key={e.id} style={{ width: width ? (width-12)/2 : '48%', overflow: 'hidden', borderRadius: 20, borderWidth: 1, borderColor: mixColor(color||cardInk,.4,theme.c.border), backgroundColor: theme.c.surface, ...theme.lift }}><CardSky />
            <View pointerEvents="none" style={{position:'absolute',inset:5,borderRadius:14,borderWidth:1,borderColor:withAlpha(color||cardInk,color?.55:.3)}}/>
            <CssGradient css={`radial-gradient(60% 70% at 50% 55%, ${withAlpha(color||cardInk,.45)}, transparent 72%), linear-gradient(160deg, ${mixColor(color||cardInk,.22,theme.c.surfaceControl)}, ${theme.c.surfaceSubtle})`} style={{ margin:8,marginBottom:0,borderRadius:14,overflow:'hidden',...(width?{width:(width-12)/2-18,height:((width-12)/2-18)*11/16}:{alignSelf:'stretch',aspectRatio:16/11}),alignItems:'center',justifyContent:'center' }}>
              <Svg pointerEvents="none" width="100%" height="100%" style={{position:'absolute',inset:0}}>{Array.from({length:12},(_,i)=><Circle key={i} cx="50%" cy="120%" r={(i+1)*14} fill="none" stroke={withAlpha(color||cardInk,.1)} strokeWidth={2}/>)}</Svg>
              {!color?<View pointerEvents="none" style={{position:'absolute',inset:7,borderRadius:8,borderWidth:1.5,borderStyle:'dashed',borderColor:withAlpha(cardInk,.35)}}/>:null}
              {photo ? <BucketPhoto image={photo} style={{ position: 'absolute', inset: 0 }} /> : <Text style={{ fontSize: 54.4, lineHeight: 62, color: ink.text, textShadowColor: withAlpha(color || cardInk, 0.6), textShadowRadius: 14, textShadowOffset: { width: 0, height: 10 } }}>{e.icon || '✦'}</Text>}
              {list.showNumbers && e.number ? <View style={{ position: 'absolute', top: 8, left: 10, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: withAlpha(color || cardInk, 0.45), backgroundColor: mixColor(theme.c.surface, 0.85) }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 11.52, lineHeight: 17.28, letterSpacing: 0.46, fontVariant: ['tabular-nums'], color: theme.c.text }}>No. {e.number}</Text></View> : null}
              {y ? <View style={{ position: 'absolute', top: 8, right: 10, borderRadius: 999, borderWidth: 1.5, borderColor: color! }}><YearChip list={list} year={y} /></View> : null}
              {e.category ? <View style={{ position: 'absolute', bottom: 8, left: 10, paddingHorizontal: 9,paddingVertical:2, borderRadius: 999, backgroundColor: mix(color||cardInk,'#000000',.2) }}><Text style={{ fontSize: 9.92,fontFamily:fonts.uiExtraBold,letterSpacing:1.3888,textTransform:'uppercase', color: '#ffffff' }}>{e.category}</Text></View> : null}
            </CssGradient>
            <View style={{ flex:1,paddingHorizontal:14,paddingTop:12,paddingBottom:10,gap:4 }}>
              <Text style={{ fontSize: 11.52, lineHeight: 17.28, color: ink.muted }}>{statusLabels[e.status]}</Text>
              <Pressable accessibilityRole="button" onPress={() => actions.onOpen(e)}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 15.2, lineHeight: 21.28, color: ink.text, alignSelf: 'flex-start', backgroundColor: color ? withAlpha(color, 0.52) : undefined, borderTopLeftRadius: 4.5, borderTopRightRadius: 7.6, borderBottomRightRadius: 6, borderBottomLeftRadius: 9 }} numberOfLines={3}>{e.title}</Text></Pressable>
              {y ? <Text style={{ fontSize: 12.8, lineHeight: 19.2, color: ink.text }}>Done {dateLabel(e.completedOn!)}</Text> : <Text style={{ fontSize: 11.52, lineHeight: 17.28, color: ink.muted }}>{e.targetYear ? `Hoping for ${e.targetYear}` : 'Someday'}</Text>}
              {e.completion.location ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="map-pin" size={14} color={theme.c.action} /><Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 13.44, lineHeight: 20.16, color: ink.text }}>{e.completion.location}</Text></View> : null}
              {e.completion.memory || e.notes ? <Text numberOfLines={2} style={{ fontSize: 12.8, lineHeight: 19.2, color: ink.muted }}>{y && e.completion.memory ? `“${e.completion.memory}”` : e.notes}</Text> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <HeartButton e={e} list={list} onToggle={actions.onToggle} /><Text style={{ flex: 1, fontSize: 12.48, lineHeight: 18.72, color: ink.muted }}>{y ? 'Completed' : 'Mark done'}</Text>
                <More label={e.title} actions={() => actions.menu(e)} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function TimelineView({ list, years, someday, today, actions }: { list: List; years: TimelineYear[]; someday: BucketEntry[]; today: string; actions: RowActions }) {
  const { theme } = useTheme();
  const ink = useInk();
  const span = 10, thisYear = Number(today.slice(0, 4)), first = years[0]?.year ?? thisYear, last = years.at(-1)?.year ?? thisYear;
  const [start, setStart] = useState(() => Math.max(first, Math.min(list.horizonStart, last - span + 1)));
  const shown = years.filter((y) => y.year >= start && y.year < start + span);
  // .muse-bucket-pill: solid tags (app/solid-tags.css, primary tone); dashed while hoped for, solid once done.
  const tag = solidTag(theme, theme.c.primary);
  const pill = (e: BucketEntry, done: boolean) => (
    <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`${e.title}${done ? ', done' : ''}`} onPress={() => actions.onOpen(e)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderStyle: done ? 'solid' : 'dashed', ...tag }}>
      {done ? <Icon name="check" size={11} color={ink.text} /> : null}
      <Text style={{ fontSize: 13.12, lineHeight: 19.68, color: ink.text, flexShrink: 1 }} numberOfLines={1}>{e.icon ? `${e.icon} ` : ''}{e.title}</Text>
      {list.showNumbers && e.number ? <Text style={{ fontSize: 11.2, lineHeight: 16.8, color: ink.muted }}>#{e.number}</Text> : null}
    </Pressable>
  );
  const pills = (xs: BucketEntry[], done: boolean) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{xs.map((e) => pill(e, done))}</View>;
  const head = (label: React.ReactNode, count: string, swatch?: number, current?: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {swatch ? <YearSwatch list={list} year={swatch} /> : null}
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 16.8, lineHeight: 25.2, fontVariant: ['tabular-nums'], color: ink.text }}>{label}</Text>
      {current ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.52, lineHeight: 17.28, color: theme.c.selectedText }}>this year</Text> : null}
      <Text style={{ marginLeft: 'auto', fontFamily: fonts.uiMedium, fontSize: 11.84, lineHeight: 17.76, color: ink.muted }}>{count}</Text>
    </View>
  );
  const quiet = (t: string) => <Text style={{ fontSize: 13.44, lineHeight: 20.16, fontStyle: 'italic', color: ink.muted }}>{t}</Text>;
  const box = { gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 20, backgroundColor: theme.c.surfaceSubtle } as const;
  // design-language.css .muse-today-ring: a 3px ring of --hover-start → middle → end → middle → start (the selected gradient's opaque inks).
  const sel = (theme.selected?.colors ?? [theme.c.primary, theme.c.secondary]).map((x) => x.replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgb($1,$2,$3)'));
  const todayRing = [...sel, ...sel.slice(0, -1).reverse()] as [string, string, ...string[]];
  const navBtn = (glyph: string, label: string, disabled: boolean, onPress: () => void) => <MuseButton accessibilityLabel={label} disabled={disabled} height={38} style={{ width: 38 }} onPress={onPress}><Text style={{ marginHorizontal: -12, fontSize: 12.8, color: ink.text }}>{glyph}</Text></MuseButton>;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {navBtn('‹', 'Earlier years', start <= first, () => setStart((s) => Math.max(first, s - span)))}
        <Text style={{ fontSize: 14, lineHeight: 21, fontVariant: ['tabular-nums'], color: ink.text }}>{start} – {start + span - 1}</Text>
        {navBtn('›', 'Later years', start + span > last, () => setStart((s) => s + span))}
      </View>
      {shown.map((y) => {
        const color = yearColor(list, y.year), current = y.year === thisYear;
        const body = <>
          {head(String(y.year), `${y.completed.length} done`, y.year, current)}
          {y.completed.length ? pills(y.completed, true) : null}
          {y.hoped.length ? <><Text style={{ fontSize: 11.52, lineHeight: 17.28, color: ink.muted }}>Hoping for {y.year}</Text>{pills(y.hoped, false)}</> : null}
          {!y.completed.length && !y.hoped.length ? quiet(y.year < thisYear ? 'A quiet year for the list.' : 'Open — room for a dream.') : null}
        </>;
        // This year wears Muse's shared rainbow ring (as Today in the Planner), with no side accent.
        return current
          ? <LinearGradient key={y.year} colors={todayRing} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 3 }}><View style={{ ...box, borderRadius: 17, backgroundColor: theme.c.surface }}>{body}</View></LinearGradient>
          : <View key={y.year} style={{ ...box, borderWidth: 1, borderColor: theme.c.border, borderLeftWidth: 4, borderLeftColor: color }}>{body}</View>;
      })}
      <View style={{ ...box, borderWidth: 1, borderColor: theme.c.border, borderLeftWidth: 4 }}>
        {head('Someday', String(someday.length))}
        {someday.length ? pills(someday, false) : quiet('Every open dream has a year in mind.')}
      </View>
    </View>
  );
}

// ── The page ──────────────────────────────────────────────────────────────────────────────────────────────────
type Modal = { kind: 'edit'; entry: BucketEntry } | { kind: 'complete'; entry: BucketEntry } | { kind: 'settings' } | null;

/** Envision → Bucket List (#84): one long-running list of dreams, colored by the year each came true. */
export function BucketList({ today }: { today: string }) {
  const s = useBucket();
  const { theme } = useTheme();
  const ink = useInk();
  const celebrate = useCelebrate();
  const links = useFutureReferences();
  const [prefs, setPrefs] = useState<Prefs>({ view: 'classic', sort: 'custom' });
  const [filter, setFilter] = useState<BucketFilter>(emptyFilter);
  const [modal, setModal] = useState<Modal>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { void reloadBucket(); void AsyncStorage.getItem(prefsKey).then((raw) => { try { const v = JSON.parse(raw ?? '{}'); setPrefs({ view: views.some((x) => x.id === v.view) ? v.view : 'classic', sort: bucketSorts.some((x) => x.id === v.sort) ? v.sort : 'custom' }); } catch { /* defaults */ } }); }, []);
  const changePrefs = (p: Partial<Prefs>) => setPrefs((v) => { const next = { ...v, ...p }; void AsyncStorage.setItem(prefsKey, JSON.stringify(next)).catch(() => undefined); return next; });

  const list = useMemo(() => s.stored ?? defaultList(today), [s.stored, today]);
  const entries = s.entries;
  const ordered = useMemo(() => [...entries].sort(byPosition), [entries]);
  const visible = useMemo(() => sortEntries(entries.filter((e) => matches(e, filter)), prefs.sort), [entries, filter, prefs.sort]);
  const years = useMemo(() => legendYears(list, entries), [list, entries]);
  const stats = useMemo(() => bucketStats(entries), [entries]);
  const line = useMemo(() => timeline(entries.filter((e) => matches(e, { ...filter, archived: false })), years), [entries, filter, years]);
  const categories = allCategories(entries), tags = allTags(entries);
  if (!s.loaded) return <Loading label="Loading your bucket list…" />;
  if (s.error && !entries.length && !s.stored) return <ErrorState message={s.error} onRetry={() => void reloadBucket()} />;

  const arranging = prefs.view === 'classic' && prefs.sort === 'custom' && !filter.archived && !filter.query.trim() && !activeFilterCount(filter);
  const live = ordered.filter((e) => !e.archivedAt);
  const save = (e: BucketEntry) => B.save(today, e);
  const cheer = (e: BucketEntry) => { success(); celebrate({ kind: 'constellation', stars: 10, message: pickLine('bucket'), detail: e.title, key: `bucket:${e.id}:${e.completedOn}` }); };
  async function move(id: string, toIndex: number) { const changed = moveEntry(live, id, toIndex); if (changed.length) await B.saveMany(changed); }
  async function finish(e: BucketEntry) { const saved = await save(e); if (!saved) return; setModal(null); cheer(e); }
  async function reopen(e: BucketEntry) { const saved = await save(reopenEntry(e, today)); if (saved) setNotice(`“${e.title}” is back on the list. Its story is kept.`); }
  async function promote(e: BucketEntry) {
    const cat = ['Creative', 'Learning', 'Career', 'Health & Fitness', 'Financial', 'Personal', 'Adventure', 'Home', 'Other'].includes(e.category ?? '') ? e.category! : e.category === 'Travel' ? 'Adventure' : 'Personal';
    const now = new Date().toISOString();
    const a: Aspiration = { id: crypto.randomUUID(), title: e.title.slice(0, 120), description: e.notes?.slice(0, 2000) ?? null, motivation: null, category: cat, icon: e.icon, accent: null, startDate: today,
      targetDate: e.targetYear ? `${e.targetYear}-12-31` : null, timeframe: e.targetYear ? 'custom' : 'someday', status: e.status === 'in_progress' ? 'active' : 'planned', progressKind: 'milestones', target: null, unit: null,
      connection: null, milestones: [], ritualIds: [], taskIds: [], reflection: null, completedOn: null, celebrated: [], position: Date.now() % 1000000, renewedFrom: null, revision: 0, createdAt: now, updatedAt: now };
    if (a.targetDate && a.targetDate < a.startDate) a.startDate = `${a.targetDate.slice(0, 4)}-01-01`;
    const created = await B.saveAspiration(a); if (!created) return;
    const saved = await save({ ...e, aspirationId: created.id, status: e.status === 'dreaming' ? 'planned' : e.status });
    if (saved) { setModal({ kind: 'edit', entry: saved }); setNotice(`Created the aspiration “${created.title}”. Add milestones in Aspirations.`); }
  }
  const actions: RowActions = {
    onToggle: (e) => { if (e.status === 'completed') void reopen(e); else setModal({ kind: 'complete', entry: e }); },
    onOpen: (e) => setModal({ kind: 'edit', entry: e }),
    menu: (e) => [
      { label: 'Edit', run: () => setModal({ kind: 'edit', entry: e }) },
      e.status === 'completed' ? { label: 'Reopen', run: () => void reopen(e) } : { label: 'Mark done…', run: () => setModal({ kind: 'complete', entry: e }) },
      ...(arranging && !e.archivedAt ? [
        { label: 'Move up', run: () => { const i = live.findIndex((x) => x.id === e.id); if (i > 0) void move(e.id, i - 1); } },
        { label: 'Move down', run: () => { const i = live.findIndex((x) => x.id === e.id); if (i < live.length - 1) void move(e.id, i + 1); } },
      ] : []),
      e.archivedAt ? { label: 'Restore to the list', run: () => void save({ ...e, archivedAt: null }) } : { label: 'Archive', run: () => void save({ ...e, archivedAt: new Date().toISOString() }) },
      // #112 Explicit inclusion in the Future Log (a reference; the dream itself is unchanged).
      ...(links.ready && !e.archivedAt ? [links.has({ kind: 'bucket', id: e.id }) ? { label: 'Remove from Future Log', run: () => void links.remove({ kind: 'bucket', id: e.id }).catch(() => undefined) }
        : { label: 'Show in Future Log', run: () => void links.add({ kind: 'bucket', id: e.id }, e.title, null, null, e.targetYear ? `${e.targetYear}-01` : undefined).catch(() => undefined) }] : []),
      { label: 'Delete permanently', destructive: true, run: () => Alert.alert(`Delete “${e.title}”?`, 'Its story and photos go too. Archive keeps it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void B.remove(e) }]) },
    ],
  };
  const filters = activeFilterCount(filter), archivedCount = entries.filter((e) => e.archivedAt).length;
  const linkedAspiration = (e: BucketEntry) => s.aspirations.find((a) => a.id === e.aspirationId);
  const ready = entries.filter((e) => e.status !== 'completed' && !e.archivedAt && linkedAspiration(e)?.status === 'completed');
  const quickAdd = filter.archived ? null : <QuickAdd list={list} entries={entries} busy={s.saving} onAdd={async (title) => !!(await save({ ...blankEntry(nextNumber(entries), nextPosition(entries)), title: title.slice(0, 200) }))} />;

  return (
    // The list sits on the page's container itself: no box in a box (Stephanie, Dec 31).
    <View style={{ gap: 12, paddingHorizontal: 5, paddingTop: 4, paddingBottom: 8 }}>
      {/* .muse-bucket-titlebar: title, then the gentle summary (wraps below it on a phone). */}
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text style={{ flexShrink: 1, fontFamily: fonts.editorialItalic, fontSize: 27.2, lineHeight: 40.8, color: ink.text }}>{list.title}</Text>
  <MuseButton accessibilityLabel="List settings and year colors" height={38} style={{ width: 38 }} onPress={() => setModal({ kind: 'settings' })}><View style={{ marginHorizontal: -12 }}><Icon name="settings" size={16} color={theme.c.text} /></View></MuseButton>
        </View>
        <Text accessibilityLiveRegion="polite" style={{ marginTop: 2, fontSize: 13.44, lineHeight: 20.16, color: ink.muted }}>{stats.total} {stats.total === 1 ? 'dream' : 'dreams'} · {stats.completed} done{stats.inProgress ? ` · ${stats.inProgress} in progress` : ''} · {list.horizonStart}–{list.horizonEnd}</Text>
      </View>
      {/* .muse-bucket-key: tap a year to show what was done that year. */}
      <View accessibilityLabel="Year color key. Choose a year to show what was done that year" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 6, columnGap: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: theme.c.divider }}>
        <Text style={{ marginRight: 6, fontFamily: fonts.uiBold, fontSize: 11.52, lineHeight: 17.28, letterSpacing: 1.84, textTransform: 'uppercase', color: ink.muted }}>Key</Text>
        {years.map((y) => {
          const on = filter.years.includes(y), n = stats.byYear.get(y) ?? 0;
          return (
            <Pressable key={y} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${y}, ${n} done`} onPress={() => { tap(); setFilter((f) => ({ ...f, years: toggle(f.years, y) })); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingVertical: 2, paddingLeft: 4, paddingRight: 10, borderRadius: 999, borderWidth: 1, borderColor: on ? theme.c.selectedBorder : 'transparent', backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.1) : 'transparent' }}>
              <YearSwatch list={list} year={y} size={22} />
              <Text style={{ fontSize: 14.72, lineHeight: 22.08, fontVariant: ['tabular-nums'], color: on ? theme.c.selectedText : ink.text }}>{y}</Text>
              {n > 0 ? <Text style={{ minWidth: 16, paddingHorizontal: 6, borderRadius: 999, overflow: 'hidden', textAlign: 'center', fontSize: 11.2, lineHeight: 16.8, color: ink.muted, backgroundColor: theme.c.surfaceControl }}>{n}</Text> : null}
            </Pressable>
          );
        })}
      </View>
      {/* .muse-bucket-tools: search + a square Add, then Sort / View / Filters on one row; 44px controls on a phone. */}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingLeft: 8, borderRadius: 10, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl }}>
          <Icon name="search" size={16} color={ink.muted} />
          <TextInput accessibilityLabel="Search your bucket list" placeholder="Search dreams, #tags, places…" placeholderTextColor={ink.muted} value={filter.query} onChangeText={(query) => setFilter((f) => ({ ...f, query }))}
            style={{ fontFamily: fonts.ui, flex: 1, minWidth: 0, height: 44, paddingHorizontal: 12, fontSize: 13.76, color: ink.text }} returnKeyType="search" clearButtonMode="while-editing" />
        </View>
        <MuseButton primary accessibilityLabel="Add dream" style={{ width: 44 }} onPress={() => setModal({ kind: 'edit', entry: blankEntry(nextNumber(entries), nextPosition(entries)) })}><View style={{ marginHorizontal: -12 }}><Icon name="plus" size={14} color={theme.c.onAccent} /></View></MuseButton>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <MenuButton tight label="Sort" height={44} trigger={bucketSorts.find((x) => x.id === prefs.sort)!.label} value={prefs.sort} options={bucketSorts} onSelect={(sort) => changePrefs({ sort })} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 }} />
        <MenuButton tight label="View" height={44} trigger={views.find((v) => v.id === prefs.view)!.label} value={prefs.view} options={views} onSelect={(view) => changePrefs({ view })} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 }} />
        <View>
          <MuseButton accessibilityLabel={filters ? `Filters, ${filters} on` : 'Filters'} style={{ width: 44, ...(filters > 0 || filter.archived ? { borderColor: theme.c.selectedBorder } : null) }} onPress={() => setFiltersOpen(true)}>
            <View style={{ marginHorizontal: -12 }}><Icon name="filter" size={16} color={filters > 0 || filter.archived ? theme.c.primary : theme.c.text} /></View>
          </MuseButton>
          {filters ? <Text style={{ position: 'absolute', top: -6, right: -6, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, overflow: 'hidden', textAlign: 'center', fontFamily: fonts.uiBold, fontSize: 10.56, lineHeight: 18, color: theme.c.onAccent, backgroundColor: theme.c.action }}>{filters}</Text> : null}
        </View>
      </View>

      {s.error && !modal ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency, fontSize: 13 }}>{s.error}</Text> : null}
      {notice ? <Notice text={notice} action="Dismiss" onPress={() => setNotice('')} /> : null}
      {ready.map((e) => <Notice key={e.id} text={`Your aspiration “${linkedAspiration(e)!.title}” is complete.`} action={`Cross off “${e.title}”?`} onPress={() => setModal({ kind: 'complete', entry: e })} />)}
      {filter.archived ? <Text variant="meta" tone="muted">Archived dreams keep their numbers and history. Restore one from its menu.</Text> : null}

      {prefs.view === 'timeline' && !filter.archived ? <TimelineView list={list} years={line.years} someday={line.someday} today={today} actions={actions} /> : <>
        {!visible.length ? (
          <View style={{ alignItems: 'center', gap: 4, paddingVertical: 14 }}>
            {entries.length ? <Text variant="meta" tone="muted">Nothing matches your search and filters.</Text> : <>
              <Text style={{ fontSize: 22, color: theme.c.pop }}>✦</Text>
              <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 20, color: ink.text, textAlign: 'center' }}>Big, small, and delightfully ridiculous.</Text>
              <Text variant="meta" tone="muted" center>Write the first dream below. It doesn’t need a year, a plan or a reason.</Text>
            </>}
          </View>
        ) : null}
        {prefs.view === 'cards' ? <>{visible.length ? <CardsView list={list} entries={visible} actions={actions} /> : null}{quickAdd}</> : (
          <View>
            {/* Touch screens reorder with Move up / Move down in each row's menu; Production hides the drag handle there. */}
            {visible.map((e) => <ClassicRow key={e.id} e={e} list={list} actions={actions} />)}
            {quickAdd}
          </View>
        )}
      </>}

      <Sheet popover visible={filtersOpen} title="Bucket List filters" onClose={() => setFiltersOpen(false)} doneLabel="Done" onDone={() => setFiltersOpen(false)}>
        <Text variant="label">Status</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(Object.keys(statusLabels) as BucketStatus[]).map((x) => <Chip key={x} label={statusLabels[x]} selected={filter.statuses.includes(x)} onPress={() => setFilter((f) => ({ ...f, statuses: toggle(f.statuses, x) }))} />)}</View>
        {categories.length ? <><Text variant="label">Category</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{categories.map((c) => <Chip key={c} label={c} selected={filter.categories.includes(c)} onPress={() => setFilter((f) => ({ ...f, categories: toggle(f.categories, c) }))} />)}</View></> : null}
        {tags.length ? <><Text variant="label">Tags</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tags.map((t) => <Chip key={t} label={`#${t}`} selected={filter.tags.includes(t)} onPress={() => setFilter((f) => ({ ...f, tags: toggle(f.tags, t) }))} />)}</View></> : null}
        {filter.years.length ? <><Text variant="label">Completed in</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{filter.years.map((y) => <Chip key={y} label={shortYear(y)} selected onPress={() => setFilter((f) => ({ ...f, years: toggle(f.years, y) }))} />)}</View></> : null}
        <SwitchRow label={`Show archived instead (${archivedCount})`} value={filter.archived} onChange={(archived) => setFilter((f) => ({ ...f, archived }))} />
        {filters > 0 || filter.archived ? <Button kind="ghost" compact label="Clear filters" onPress={() => setFilter((f) => ({ ...emptyFilter(), query: f.query }))} /> : null}
      </Sheet>
      {modal?.kind === 'edit' ? <BucketEditor key={modal.entry.id} initial={modal.entry} list={list} today={today} categories={categories} aspirations={s.aspirations} busy={s.saving} error={s.error}
        onPromote={(e) => void promote(e)} onClose={() => setModal(null)}
        onSave={(e) => void (async () => { const before = entries.find((x) => x.id === e.id); const saved = await save(e); if (!saved) return; setModal(null); if (e.status === 'completed' && before && before.status !== 'completed') cheer(e); })()} /> : null}
      {modal?.kind === 'complete' ? <CompleteSheet entry={modal.entry} list={list} today={today} busy={s.saving} error={s.error} onClose={() => setModal(null)} onDone={(e) => void finish(e)} /> : null}
      {modal?.kind === 'settings' ? <BucketSettings list={list} entries={entries} busy={s.saving} error={s.error} onClose={() => setModal(null)} onSave={(l) => void B.saveList(today, l).then((x) => { if (x) setModal(null); })} /> : null}
    </View>
  );
}

function Notice({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const { theme } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: withAlpha(theme.c.selectedBorder, 0.5), backgroundColor: withAlpha(theme.c.selectedBorder, 0.08) }}>
      <Text variant="meta" style={{ flexShrink: 1 }}>{text}</Text>
      <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.link }}>{action}</Text></Pressable>
    </View>
  );
}
function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 44 }}><Text variant="body" style={{ flex: 1 }}>{label}</Text><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: theme.c.primary }} /></View>;
}

// ── Sheets ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** Web BucketEditor Photos: up to 12, one at a time ("+ Photo"), stored with the entry's own id like the web. */
function Photos({ ownerId, photos, onChange, max = 12 }: { ownerId: string; photos: BoardImage[]; onChange: (p: BoardImage[]) => void; max?: number }) {
  const { busy, pick } = useAddPhotos(ownerId);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {photos.map((p) => (
        <View key={p.id} style={{ alignItems: 'center', gap: 2 }}>
          <BucketPhoto image={p} style={{ width: 72, height: 72, borderRadius: 10 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${p.name}`} hitSlop={6} onPress={() => onChange(photos.filter((x) => x.id !== p.id))}><Text variant="meta" tone="muted">Remove</Text></Pressable>
        </View>
      ))}
      {photos.length < max ? <Button compact kind="secondary" label={busy ? 'Adding…' : '+ Photo'} disabled={busy} onPress={() => void pick(1).then((added) => { if (added.length) onChange([...photos, ...added]); })} /> : null}
    </View>
  );
}
function StoryFields({ c, set: patch }: { c: BucketEntry['completion']; set: (p: Partial<BucketEntry['completion']>) => void }) {
  return <>
    <Field label="The story · optional" multiline maxLength={2000} value={c.story ?? ''} onChangeText={(story) => patch({ story })} />
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ flex: 1 }}><Field label="Where" maxLength={120} value={c.location ?? ''} placeholder="Lisbon" onChangeText={(location) => patch({ location })} /></View>
      <View style={{ flex: 1 }}><Field label="Favorite memory" maxLength={300} value={c.memory ?? ''} onChangeText={(memory) => patch({ memory })} /></View>
    </View>
  </>;
}
function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: theme.c.link }}>{label}</Text></Pressable>;
}

/** Marking a dream done: the date picks the year's color; everything else is optional. */
function CompleteSheet({ entry, list, today, busy, error, onDone, onClose }: { entry: BucketEntry; list: List; today: string; busy: boolean; error: string; onDone: (e: BucketEntry) => void; onClose: () => void }) {
  const { theme } = useTheme();
  const [date, setDate] = useState(today), [c, setC] = useState(entry.completion), [more, setMore] = useState(false);
  const y = yearOf(date), valid = !!date && date <= today;
  const done = () => { if (valid) onDone(completeEntry(entry, date, { story: c.story?.trim() || undefined, location: c.location?.trim() || undefined, memory: c.memory?.trim() || undefined, photos: c.photos })); };
  return (
    <Sheet visible title="You did it" onClose={onClose} doneLabel="Cross it off" onDone={done} doneDisabled={busy || !valid}>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 21, color: theme.c.text }}>{entry.number && list.showNumbers ? `${entry.number}. ` : ''}{entry.title}</Text>
      <DateField label="Completed on" value={date} onChange={(d) => setDate(d ?? today)} />
      {y ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><YearSwatch list={list} year={y} size={12} /><Text variant="meta" tone="muted">Highlighted in {y}’s color</Text></View> : null}
      {!valid ? <Text variant="meta" style={{ color: theme.c.urgency }}>Choose a date on or before today.</Text> : null}
      <TextLink label={more ? 'Fewer details' : 'Add the story, a place, photos'} onPress={() => setMore(!more)} />
      {more ? <><StoryFields c={c} set={(p) => setC((x) => ({ ...x, ...p }))} /><Photos ownerId={entry.id} photos={c.photos ?? []} onChange={(photos) => setC((x) => ({ ...x, photos }))} /></> : null}
      {error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{error}</Text> : null}
    </Sheet>
  );
}

/** Add or edit a dream. Only a title is required; numbers, years and everything else are optional. */
function BucketEditor({ initial, list, today, categories, aspirations, busy, error, onSave, onPromote, onClose }: {
  initial: BucketEntry; list: List; today: string; categories: string[]; aspirations: Aspiration[]; busy: boolean; error: string; onSave: (e: BucketEntry) => void; onPromote: (e: BucketEntry) => void; onClose: () => void;
}) {
  const { theme } = useTheme();
  const ink = useInk();
  const [e, setE] = useState(initial), [tagText, setTagText] = useState(initial.tags.map((t) => `#${t}`).join(' ')), [more, setMore] = useState(initial.revision > 0), [link, setLink] = useState('');
  const patch = (p: Partial<BucketEntry>) => setE((x) => ({ ...x, ...p }));
  const isNew = initial.revision === 0, done = e.status === 'completed', thisYear = Number(today.slice(0, 4));
  const linked = aspirations.find((a) => a.id === e.aspirationId) ?? null;
  const cats = [...new Set([...bucketCategories, ...categories])];
  const problem = !e.title.trim() ? 'Give it a name.' : e.title.length > BUCKET_TITLE_MAX && e.title !== initial.title && e.title.length > initial.title.length ? `Keep it to ${BUCKET_TITLE_MAX} characters.` : done && (!e.completedOn || e.completedOn > today) ? 'Choose a completion date on or before today.' : '';
  const tagsOf = () => tagText.split(/[\s,]+/).map((t) => t.replace(/^#/, '').trim()).filter(Boolean);
  const submit = () => { if (!problem) onSave({ ...e, tags: tagsOf() }); };
  const yearOptions = [{ id: '', label: 'Someday' }, ...range(Math.min(thisYear, list.horizonStart), Math.max(list.horizonEnd, e.targetYear ?? 0, thisYear + 10)).map((y) => ({ id: String(y), label: String(y) }))];
  const yc = yearOf(e.completedOn);
  return (
    <Sheet visible title={isNew ? 'A new dream' : 'Edit dream'} onClose={onClose} doneLabel={isNew ? 'Add to the list' : 'Save'} onDone={submit} doneDisabled={busy || !!problem}>
      <View style={{ gap: 2 }}>
        <Field label="The dream" maxLength={Math.max(BUCKET_TITLE_MAX, initial.title.length)} value={e.title} placeholder="See the northern lights" autoFocus={isNew} onChangeText={(title) => patch({ title })} />
        <Text variant="meta" style={{ alignSelf: 'flex-end', color: e.title.length > BUCKET_TITLE_MAX ? theme.c.urgency : ink.muted }} accessibilityLiveRegion="polite">{e.title.length} / {BUCKET_TITLE_MAX}{e.title.length > BUCKET_TITLE_MAX ? ' · saved before the limit; shorten it if you like' : ''}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, gap: 4 }}><Text variant="label">Hoping for</Text><MenuButton label="Hoping for" trigger={e.targetYear ? String(e.targetYear) : 'Someday'} value={e.targetYear ? String(e.targetYear) : ''} options={yearOptions} onSelect={(id) => patch({ targetYear: id ? Number(id) : null })} /></View>
        <View style={{ flex: 1, gap: 4 }}><Text variant="label">Status</Text>{done ? <Text variant="body" style={{ paddingVertical: 9 }}>Completed</Text>
          : <MenuButton label="Status" trigger={statusLabels[e.status]} value={e.status} options={(['dreaming', 'planned', 'in_progress'] as BucketStatus[]).map((id) => ({ id, label: statusLabels[id] }))} onSelect={(status) => patch({ status })} />}</View>
      </View>
      <TextLink label={more ? 'Fewer options' : 'More options'} onPress={() => setMore(!more)} />
      {more ? <>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 2 }}><Field label="Category" maxLength={40} value={e.category ?? ''} placeholder="Travel" onChangeText={(v) => patch({ category: v || null })} /></View>
          <View style={{ flex: 1 }}><Field label="Emoji" maxLength={8} value={e.icon ?? ''} placeholder="🌌" onChangeText={(v) => patch({ icon: v || null })} /></View>
          <View style={{ flex: 1 }}><Field label="Number" keyboardType="number-pad" value={e.number ? String(e.number) : ''} onChangeText={(v) => patch({ number: v ? Math.min(100000, Math.max(1, Math.round(Number(v) || 1))) : null })} /></View>
        </View>
        <ScrollChips items={cats} selected={e.category} onPick={(c) => patch({ category: c === e.category ? null : c })} />
        <Field label="Tags · #words, optional" value={tagText} placeholder="#iceland #winter" autoCapitalize="none" onChangeText={setTagText} />
        <Field label="Notes and inspiration · optional" multiline maxLength={4000} value={e.notes ?? ''} onChangeText={(notes) => patch({ notes })} />
        <Text variant="label">Links</Text>
        {e.links.map((l, i) => l.kind === 'url' ? (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="body" numberOfLines={1} style={{ flex: 1, color: theme.c.link }}>{l.label || (() => { try { return new URL(l.url).hostname; } catch { return l.url; } })()}</Text>
            <TextLink label="Remove" onPress={() => patch({ links: e.links.filter((x) => x !== l) })} />
          </View>
        ) : null)}
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}><Field accessibilityLabel="Add a link" value={link} placeholder="https://…" autoCapitalize="none" keyboardType="url" onChangeText={setLink} /></View>
          <Button compact kind="secondary" label="Add link" disabled={!cleanUrl(link) || e.links.length >= 30} onPress={() => { const url = cleanUrl(link); if (url) { patch({ links: [...e.links, { kind: 'url', url }] }); setLink(''); } }} />
        </View>
        <Text variant="label">Cover photo</Text>
        {e.cover ? <View style={{ gap: 4 }}><BucketPhoto image={e.cover} full style={{ width: '100%', aspectRatio: 16 / 10, borderRadius: 14 }} /><TextLink label="Remove photo" onPress={() => patch({ cover: null })} /></View> : <Photos ownerId={e.id} photos={[]} max={1} onChange={(p) => patch({ cover: p[0] ?? null })} />}
        <Text variant="label">Aspiration</Text>
        <Text variant="meta" tone="muted">Link one when you want milestones. The dream and the aspiration keep their own progress; neither completes the other.</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <MenuButton label="Linked aspiration" trigger={linked?.title ?? 'None'} value={e.aspirationId ?? ''} options={[{ id: '', label: 'None' }, ...aspirations.filter((a) => a.status !== 'archived' || a.id === e.aspirationId).map((a) => ({ id: a.id, label: a.title }))]} onSelect={(id) => patch({ aspirationId: id || null })} style={{ flexShrink: 1 }} />
          {!e.aspirationId && !isNew ? <Button compact kind="secondary" label="Turn into an aspiration" disabled={busy} onPress={() => onPromote({ ...e, tags: tagsOf() })} /> : null}
        </View>
        {linked ? <Text variant="meta" tone="muted">Linked to “{linked.title}” in Level 10 Life{linked.status === 'completed' ? ' · completed' : ''}</Text> : null}
      </> : null}
      {done ? <View style={{ gap: 8, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border }}>
        <Text variant="label">Completed</Text>
        <DateField label="Completed on" value={e.completedOn ?? today} onChange={(d) => patch({ completedOn: d ?? today })} />
        {yc ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><YearSwatch list={list} year={yc} size={12} /><Text variant="meta" tone="muted" style={{ flex: 1 }}>Shown in {yc}’s color. Changing the date’s year moves it to that year’s color.</Text></View> : null}
        <StoryFields c={e.completion} set={(p) => patch({ completion: { ...e.completion, ...p } })} />
        <Photos ownerId={e.id} photos={e.completion.photos ?? []} onChange={(photos) => patch({ completion: { ...e.completion, photos } })} />
        <TextLink label="Reopen this dream" onPress={() => setE(reopenEntry(e, today))} />
        <Text variant="meta" tone="muted">Reopening keeps this story and remembers that it was completed.</Text>
      </View> : null}
      {e.history.length ? <Text variant="meta" tone="muted">Earlier: {e.history.map((h) => `done ${dateLabel(h.completedOn)}, reopened ${dateLabel(h.reopenedOn)}`).join('; ')}</Text> : null}
      {(problem && e.title) || error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{error || problem}</Text> : null}
    </Sheet>
  );
}
function ScrollChips({ items, selected, onPick }: { items: string[]; selected: string | null; onPick: (v: string) => void }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>{items.map((c) => <Chip key={c} label={c} selected={selected === c} onPress={() => onPick(c)} />)}</View>;
}

/** List settings: title, horizon, the year color key and how completions look. */
function BucketSettings({ list, entries, busy, error, onSave, onClose }: { list: List; entries: BucketEntry[]; busy: boolean; error: string; onSave: (l: List) => void; onClose: () => void }) {
  const { theme } = useTheme();
  const [l, setL] = useState(list);
  const [picking, setPicking] = useState<number | null>(null);
  const years = [...new Set([...range(l.horizonStart, Math.min(l.horizonEnd, l.horizonStart + 100)), ...entries.map((e) => yearOf(e.completedOn)).filter((y): y is number => !!y)])].sort((a, b) => a - b);
  const valid = l.horizonEnd >= l.horizonStart && l.horizonEnd - l.horizonStart <= 100 && l.horizonStart >= 1900 && l.horizonEnd <= 2200;
  return (
    <Sheet visible title="Your list" onClose={onClose} onDone={() => valid && onSave(l)} doneDisabled={busy || !valid}>
      <Field label="Title" maxLength={80} value={l.title} onChangeText={(title) => setL({ ...l, title })} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="From" keyboardType="number-pad" value={String(l.horizonStart)} onChangeText={(v) => setL({ ...l, horizonStart: Number(v) || 0 })} /></View>
        <View style={{ flex: 1 }}><Field label="To" keyboardType="number-pad" value={String(l.horizonEnd)} onChangeText={(v) => setL({ ...l, horizonEnd: Number(v) || 0 })} /></View>
      </View>
      <Text variant="meta" tone="muted">Your time horizon sets the years in the key. Years you complete something in always stay.</Text>
      <Text variant="label">When a dream is done</Text>
      {completionStyles.map((x) => {
        const on = l.completionStyle === x.id;
        return (
          <Pressable key={x.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => { tap(); setL({ ...l, completionStyle: x.id }); }}
            style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 10, borderRadius: 14, borderWidth: on ? 1.5 : 1, borderColor: on ? theme.c.selectedBorder : theme.c.border, backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.08) : 'transparent' }}>
            <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: on ? theme.c.selectedBorder : theme.c.muted, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: theme.c.selectedBorder }} /> : null}</View>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: theme.c.text }}>{x.label}</Text><Text variant="meta" tone="muted">{x.detail}</Text></View>
          </Pressable>
        );
      })}
      <SwitchRow label="Show numbers" value={l.showNumbers} onChange={(showNumbers) => setL({ ...l, showNumbers })} />
      <Text variant="label">Year colors</Text>
      {years.map((y) => (
        <View key={y} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}>
            <YearSwatch list={l} year={y} />
            <Text variant="body" style={{ flex: 1 }}>{y} <Text variant="meta" tone="muted">· {yearPattern(y)}</Text></Text>
            {yearColor(l, y) !== defaultYearColor(y) ? <TextLink label="Reset" onPress={() => setL({ ...l, yearColors: { ...l.yearColors, [String(y)]: defaultYearColor(y) } })} /> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={`Color for ${y}`} onPress={() => setPicking(picking === y ? null : y)} style={{ width: 44, height: 30, borderRadius: 8, borderWidth: 1, borderColor: theme.c.border, backgroundColor: yearColor(l, y) }} />
          </View>
          {picking === y ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 26 }}>
            {yearPalette.map((c) => <Pressable key={c} accessibilityRole="button" accessibilityLabel={c} accessibilityState={{ selected: yearColor(l, y) === c }} onPress={() => { tap(); setL({ ...l, yearColors: { ...l.yearColors, [String(y)]: c } }); setPicking(null); }}
              style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, borderWidth: yearColor(l, y) === c ? 2.5 : 0, borderColor: theme.c.text }} />)}
          </View> : null}
        </View>
      ))}
      <Text variant="meta" tone="muted">Changing a year’s color recolors everything completed that year, like redrawing the key.</Text>
      {!valid ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>Choose a span of up to 100 years, ending after it starts.</Text> : null}
      {error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{error}</Text> : null}
    </Sheet>
  );
}
