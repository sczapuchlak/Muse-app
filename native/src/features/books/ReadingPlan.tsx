import { CardSky } from '@native/components/CardSky';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Book } from '@/lib/whimsy/models';
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import { addToPlan, moveItem, movePlanBook, periodLabel, periodOf, planCount, planEntries, planRows, readPlanEntries, removeFromPlan, savePlanOrder, shiftPeriod, shortPeriodLabel, statusDistribution, yearRollup, yearsWithPlans, PLAN_STATUS_LABEL, type PlanEntry, type PlanKind } from '@/lib/books/reading-plans';
import { eligible, retireUpNext, upNextQueue } from '@/lib/books/up-next';
import { bookPosition } from '@/lib/whimsy/books';
import { challengeFor, challengeProgress } from '@/lib/whimsy/reading-challenge';
import { monthGoalFor, monthProgress } from '@/lib/whimsy/reading-goals';
import { completionsIn } from '@/lib/whimsy/reading-stats';
import { activeDailyGoal, goalStreak, secondsByDay } from '@/lib/whimsy/daily-goal';
import { streakDetail } from '@/lib/whimsy/reading-streak';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { MuseModal } from '@native/components/MuseModal';
import { OverflowMenu, type OverflowAction } from '@native/components/OverflowMenu';
import { DraggableList } from '@native/components/DraggableList';
import { ChoiceMenu, GradientText, MuseButton, TOUCH, mixColor, rem } from '@native/components/MusePrimitives';
import { FlatColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { SeasonMotif, monthInk } from './PlanArt';
import { Roulette } from './Roulette';
import { PlacePicker } from './PlacePicker';
import { DailyGoalSheet, GoalSheet } from './BooksEditors';
import { LibCover, STATUS_COLOR, STATUS_ICON } from './Library';
import { loadBooks } from './shared';
import { startTimer, useReadingTimer } from './ReadingTimer';

type Place = { kind: PlanKind; period: string };
type Row = Place & { book: Book };
const groupOf = (r: Place) => `${r.kind}:${r.period}`;
const monthName = (p: string) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5, 7)) - 1, 1, 12)));
const done = (b: Book) => b.status === 'finished';
const STATUS_SHORT: Record<Book['status'], string> = { planned: 'TBR', reading: 'Reading', finished: 'Finished', paused: 'Paused', dnf: 'DNF' };
const open = (id: string) => router.push({ pathname: '/books/[id]', params: { id } });
const VIEW_KEY = 'muse.plan.view';

/** lib/books/use-reading-plans.ts on native: optimistic changes saved through the same RPCs, restored on failure. */
function usePlans() {
  const [entries, setEntries] = useState<PlanEntry[]>([]), [loaded, setLoaded] = useState(false), [error, setError] = useState('');
  const live = useRef(entries); live.current = entries;
  const reload = useCallback(async () => { try { setEntries(await readPlanEntries(supabase())); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'Your plans could not be loaded.'); } finally { setLoaded(true); } }, []);
  useEffect(() => { void reload(); }, [reload]);
  const run = useCallback(async (optimistic: (prev: PlanEntry[]) => PlanEntry[], save: () => Promise<void>) => {
    const before = live.current; setEntries(optimistic(before)); setError('');
    try { await save(); await reload(); return true; } catch (e) { setEntries(before); setError(e instanceof Error ? e.message : 'That change could not be saved.'); return false; }
  }, [reload]);
  const temp = (kind: PlanKind, period: string, bookId: string, position: number): PlanEntry => ({ id: `pending-${kind}-${period}-${bookId}`, kind, period, bookId, position });
  const add = (kind: PlanKind, period: string, ids: string[]) => run((prev) => { const have = new Set(planEntries(prev, kind, period).map((e) => e.bookId)), top = prev.filter((e) => e.kind === kind && e.period === period).reduce((n, e) => Math.max(n, e.position + 1), 0); return [...prev, ...ids.filter((id) => !have.has(id)).map((id, i) => temp(kind, period, id, top + i))]; }, () => addToPlan(supabase(), kind, period, ids));
  const reorder = (kind: PlanKind, period: string, ids: string[]) => run((prev) => prev.map((e) => e.kind === kind && e.period === period && ids.includes(e.bookId) ? { ...e, position: ids.indexOf(e.bookId) } : e), () => savePlanOrder(supabase(), kind, period, ids));
  const move = (kind: PlanKind, from: string, to: string, bookId: string) => run((prev) => { const top = prev.filter((e) => e.kind === kind && e.period === to).reduce((n, e) => Math.max(n, e.position + 1), 0); return [...prev.filter((e) => !(e.kind === kind && e.period === from && e.bookId === bookId)), ...(prev.some((e) => e.kind === kind && e.period === to && e.bookId === bookId) ? [] : [temp(kind, to, bookId, top)])]; }, () => movePlanBook(supabase(), kind, from, to, bookId));
  const remove = (kind: PlanKind, period: string, bookId: string) => run((prev) => prev.filter((e) => !(e.kind === kind && e.period === period && e.bookId === bookId)), () => removeFromPlan(supabase(), kind, period, bookId));
  const adoptUpNext = useCallback(async (books: readonly Book[], month: string) => { try { const moved = await retireUpNext(supabase(), books, month); if (moved.length) await reload(); return moved; } catch { return []; } }, [reload]);
  return { entries, loaded, error, clearError: () => setError(''), add, reorder, move, remove, adoptUpNext };
}

/** BooksHome GoalBar: a pill with the count written inside; the fill is the theme's progress gradient. */
function GoalMeter({ done: d, target, label, size = 'sm' }: { done: number; target: number; label: string; size?: 'sm' | 'md' }) {
  const { theme: { c } } = useTheme();
  const pct = target ? Math.min(100, Math.round((d / target) * 100)) : 0, h = size === 'sm' ? 20 : 30;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`${d} of ${target}`} style={{ height: h, borderRadius: 999, overflow: 'hidden', justifyContent: 'center', backgroundColor: mixColor(c.text, 0.09, c.surfaceControl), borderWidth: 1, borderColor: c.border }}>
      {pct ? <LinearGradient colors={target > 0 && d >= target ? [c.pop, c.secondary, c.pop] : [c.pop, c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(pct, 4)}%`, borderRadius: 999 }} /> : null}
      <Text style={{ alignSelf: 'center', paddingHorizontal: 12, fontFamily: fonts.uiSemibold, fontSize: rem(size === 'sm' ? 0.72 : 0.84), color: c.text, fontVariant: ['tabular-nums'] }}>{label}</Text>
    </View>
  );
}

/** PlanStatus StatusChip: the status colour, a dark outline, a white-washed icon disc and the short name. */
function StatusChip({ status, size = 0.62 }: { status: Book['status']; size?: number }) {
  const s = STATUS_COLOR[status];
  return (
    <View accessibilityLabel={PLAN_STATUS_LABEL[status]} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 1, paddingLeft: 2, paddingRight: 8, borderRadius: 999, backgroundColor: s.tone, borderWidth: 2, borderColor: '#120c1f' }}>
      <View style={{ width: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.7)' }}><Icon name={STATUS_ICON[status]} size={10} color={s.ink} strokeWidth={2.75} /></View>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(size), color: s.ink }}>{STATUS_SHORT[status]}</Text>
    </View>
  );
}

/** The segmented status bar: a plan's books by their real status. */
function StatusBar({ books }: { books: Book[] }) {
  const dist = statusDistribution(books).filter((d) => d.count);
  if (!books.length) return null;
  return (
    <View accessibilityLabel={`Plan progress: ${dist.map((d) => `${d.count} ${PLAN_STATUS_LABEL[d.status]}`).join(', ')}`} style={{ flexDirection: 'row', gap: 3, height: 22, borderRadius: 999, overflow: 'hidden' }}>
      {dist.map((d, i) => (
        <View key={d.status} style={{ flexGrow: d.count, flexBasis: 0, minWidth: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: STATUS_COLOR[d.status].tone, borderWidth: 1.5, borderColor: 'rgba(18,12,31,.55)', borderTopLeftRadius: i === 0 ? 999 : 6, borderBottomLeftRadius: i === 0 ? 999 : 6, borderTopRightRadius: i === dist.length - 1 ? 999 : 6, borderBottomRightRadius: i === dist.length - 1 ? 999 : 6 }}>
          <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: rem(0.78), color: STATUS_COLOR[d.status].ink, fontVariant: ['tabular-nums'] }}>{d.count}</Text>
        </View>
      ))}
    </View>
  );
}

type Wash = { color: string; at: [number, number]; size: [number, number]; alpha: number; stop: number };
let washId = 0;
/** CSS radial-gradient(W% H% at X% Y%, color alpha, transparent stop) layers, drawn with SVG (r for browsers, rx/ry on iOS). */
function Washes({ layers }: { layers: Wash[] }) {
  const [id] = useState(() => `w${washId++}`);
  return (
    <Svg pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
      <Defs>{layers.map((l, i) => <RadialGradient key={i} id={`${id}-${i}`} cx={`${l.at[0]}%`} cy={`${l.at[1]}%`} r={`${Math.max(l.size[0], l.size[1])}%`} rx={`${l.size[0]}%`} ry={`${l.size[1]}%`} fx={`${l.at[0]}%`} fy={`${l.at[1]}%`}><Stop offset="0" stopColor={l.color} stopOpacity={l.alpha} /><Stop offset={String(l.stop)} stopColor={l.color} stopOpacity={0} /></RadialGradient>)}</Defs>
      {layers.map((_, i) => <Rect key={i} x="0" y="0" width="100%" height="100%" fill={`url(#${id}-${i})`} />)}
    </Svg>
  );
}
/** .muse-rp-lineup / .muse-month-card washes: the month ink from the top left, its second ink from the bottom right. */
const cardWash = (m: string, m2: string): Wash[] => [{ color: m, at: [0, 0], size: [80, 140], alpha: 0.22, stop: 0.6 }, { color: m2, at: [100, 100], size: [60, 120], alpha: 0.12, stop: 0.6 }];
/**
 * A Muse card: the theme's gradient edge around the glass surface, with Production's radial washes (never a flat tint).
 * `glow` adds the lineup's soft coloured shadow underneath.
 */
function Glass({ children, radius = 22, pad = 16, padH, washes, glow, style }: { children: React.ReactNode; radius?: number; pad?: number; padH?: number; washes?: Wash[]; glow?: string; style?: object }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end}
      style={{ ...theme.lift, borderRadius: radius, padding: 1, ...(glow ? { shadowColor: glow, shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 14 } } : null) }}>
      <View style={[{ gap: 12, paddingVertical: pad, paddingHorizontal: padH ?? pad, borderRadius: radius - 1, backgroundColor: c.surface, overflow: 'hidden' }, style]}><CardSky />
        {washes ? <Washes layers={washes} /> : null}
        <FlatColors>{children}</FlatColors>
      </View>
    </LinearGradient>
  );
}

/** The big gradient numeral used in the intentions and side cards (.muse-rp-intent-copy strong b). */
function Big({ n }: { n: number }) {
  const { theme: { c } } = useTheme();
  return <GradientText colors={[c.pop, c.primary, c.secondary]} fontFamily={fonts.editorialStat} fontSize={rem(1.6)} height={rem(1.6) * 1.15}>{String(n)}</GradientText>;
}

function GridGlyph({ size = 15, color }: { size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}><Rect x={3.5} y={3.5} width={7} height={7} rx={2} /><Rect x={13.5} y={3.5} width={7} height={7} rx={2} /><Rect x={3.5} y={13.5} width={7} height={7} rx={2} /><Rect x={13.5} y={13.5} width={7} height={7} rx={2} /></Svg>;
}
function ListGlyph({ size = 15, color }: { size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round"><Path d="M9 6h11M9 12h11M9 18h11" /><Circle cx={4.5} cy={6} r={1.2} fill={color} stroke="none" /><Circle cx={4.5} cy={12} r={1.2} fill={color} stroke="none" /><Circle cx={4.5} cy={18} r={1.2} fill={color} stroke="none" /></Svg>;
}

type CardProps = { row: Row; rank: number; next: boolean; percent: number | null; where?: string; startable: boolean; canStart: boolean; actions: OverflowAction[]; onStart: () => void };

/** A dark round button on the cover (.muse-plan-more / .muse-plan-start). */
function CoverButton({ icon, label, onPress, gradient, disabled, size = 24 }: { icon: string; label: string; onPress: () => void; gradient?: boolean; disabled?: boolean; size?: number }) {
  const { theme: { c } } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={8} onPress={() => { tap(); onPress(); }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: 'rgba(20,12,36,.66)', borderWidth: 1, borderColor: 'rgba(255,255,255,.3)', opacity: disabled ? 0.5 : 1 }}>
      {gradient ? <LinearGradient colors={[c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /> : null}
      <View><Icon name={icon} size={size * 0.55} color="#fff" /></View>
    </Pressable>
  );
}

function WhereChip({ where }: { where: string }) {
  const { theme: { c } } = useTheme();
  return <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, backgroundColor: mixColor(c.secondary, 0.16, c.surfaceControl), borderWidth: 1, borderColor: mixColor(c.secondary, 0.3) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.64), color: c.text }}>{where}</Text></View>;
}

/** Gallery tile: the cover is the card — rank, Up next / how far / finished on the cover, start and ⋯ at its corner. */
function PlanTile({ row: { book }, rank, next, percent, where, startable, canStart, actions, onStart, width }: CardProps & { width: number }) {
  const { theme: { c } } = useTheme();
  return (
    <View style={{ width, gap: 6 }}>
      <View style={{ width, height: width * 1.5 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${book.title}`} onPress={() => open(book.id)} style={({ pressed }) => ({ borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 10, borderBottomRightRadius: 10, overflow: 'hidden', transform: [{ translateY: pressed ? -3 : 0 }], opacity: done(book) ? 0.85 : 1 })}>
          <LibCover book={book} width={width} tone={STATUS_COLOR[(book.status in STATUS_COLOR ? book.status : 'planned') as keyof typeof STATUS_COLOR].tone} />
        </Pressable>
        <View pointerEvents="none" style={{ position: 'absolute', left: 5, top: 5, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: 'rgba(20,12,36,.72)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,.55)' }}>
          {rank === 1 ? <LinearGradient colors={[c.pop, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /> : null}
          <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(0.7), color: '#fff', fontVariant: ['tabular-nums'] }}>{rank}</Text>
        </View>
        <View style={{ position: 'absolute', top: 5, right: 5, gap: 5 }}>
          {startable ? <CoverButton icon="play" label={`Start reading ${book.title}`} gradient disabled={!canStart} onPress={onStart} /> : null}
          <OverflowMenu label={`Plan actions for ${book.title}`} actions={actions} trigger={(o) => <CoverButton icon="more" label={`Plan actions for ${book.title}`} onPress={o} />} />
        </View>
        {next ? (
          <LinearGradient pointerEvents="none" colors={[c.pop, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 2, borderBottomLeftRadius: 4, borderBottomRightRadius: 10 }}>
            <Icon name="sparkle" size={8} color="#fff" /><Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.56), letterSpacing: rem(0.56) * 0.04, textTransform: 'uppercase', color: '#fff' }}>Up next</Text>
          </LinearGradient>
        ) : null}
        {book.status === 'reading' && percent !== null ? (
          <View pointerEvents="none" accessibilityLabel={`${percent}% read`} style={{ position: 'absolute', left: 5, right: 5, bottom: 5, height: 16, borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,12,36,.7)' }}>
            <LinearGradient colors={[STATUS_COLOR.reading.tone, c.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(percent, 4)}%`, opacity: 0.85 }} />
            <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: rem(0.6), color: '#fff', fontVariant: ['tabular-nums'] }}>{percent}%</Text>
          </View>
        ) : null}
        {done(book) ? <View pointerEvents="none" style={{ position: 'absolute', right: 5, bottom: 5, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: STATUS_COLOR.finished.tone, borderWidth: 2, borderColor: '#120c1f' }}><Icon name="check" size={12} color={STATUS_COLOR.finished.ink} strokeWidth={2.6} /></View> : null}
      </View>
      <View style={{ gap: 2, paddingHorizontal: 2 }}>
        <Text numberOfLines={2} style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(0.84), lineHeight: rem(0.84) * 1.18, color: c.text }}>{book.title}</Text>
        <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.7), color: c.muted }}>{book.author || 'Author not recorded'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 4 }}>
          {where ? <WhereChip where={where} /> : null}
          <StatusChip status={book.status} />
        </View>
      </View>
    </View>
  );
}

/** List view: a slim row (the list draws the drag handle) — cover, title/author/status, start and ⋯. */
function PlanListRow({ row: { book }, next, where, startable, canStart, actions, onStart, handle }: CardProps & { handle?: React.ReactNode }) {
  const { theme: { c } } = useTheme();
  const btn = (icon: string, label: string, onPress: () => void, disabled?: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tap(); onPress(); }}
      hitSlop={10} style={({ pressed }) => ({ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.washSecondary : c.surfaceControl, opacity: disabled ? 0.5 : 1 })}>
      <Icon name={icon} size={13} color={c.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      {handle}
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${book.title}`} onPress={() => open(book.id)} style={{ borderRadius: 4, overflow: 'hidden' }}><LibCover book={book} width={34} tone={STATUS_COLOR[(book.status in STATUS_COLOR ? book.status : 'planned') as keyof typeof STATUS_COLOR].tone} /></Pressable>
      <Pressable onPress={() => open(book.id)} style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 14.4, color: c.text }}>{book.title}</Text>
        <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: 11.2, color: c.muted }}>{book.author || 'Author not recorded'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 2 }}>{where ? <WhereChip where={where} /> : null}<StatusChip status={book.status} />{next ? <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.6), color: c.pop }}>✦ Up next</Text> : null}</View>
      </Pressable>
      <View style={{ gap: 6, alignItems: 'center' }}>
        {startable ? btn('play', `Start reading ${book.title}`, onStart, !canStart) : null}
        <OverflowMenu label={`Plan actions for ${book.title}`} actions={actions} trigger={(o) => btn('more', `Plan actions for ${book.title}`, o)} />
      </View>
    </View>
  );
}

/**
 * components/whimsy/plans/ReadingPlans.tsx (variant "full") on a phone: the compact planning header, Your reading
 * intentions, Your year (a swipeable row of cards), the month's lineup as a gallery or a list, Other months, and the
 * year view by month. Add books, Spin to add, Start reading, Move/Copy to another plan and the order are all here; the
 * same RPCs as the web save every change.
 */
export function ReadingPlan({ records, today, onAtlas }: { records: WhimsyRecords; today: string; onAtlas?: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const { timeZone } = useProfile();
  const win = useWindowDimensions();
  const { books, sessions, goals } = records;
  const plans = usePlans();
  const timer = useReadingTimer();
  const canStart = !timer.timer && timer.loaded;
  const reload = () => void loadBooks(true);
  const [kind, setKind] = useState<PlanKind>('month'), [period, setPeriod] = useState(periodOf('month', today));
  const [addOpen, setAddOpen] = useState(false), [spinOpen, setSpinOpen] = useState(false), [jump, setJump] = useState(false);
  const [place, setPlace] = useState<(Place & { bookId: string; mode: 'move' | 'copy' }) | null>(null), [note, setNote] = useState('');
  const [goalSheet, setGoalSheet] = useState<null | 'year' | 'month' | 'daily'>(null);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [dailyOpen, setDailyOpen] = useState(false);
  const [yearTarget, setYearTarget] = useState<string | null>(null);
  const [gridW, setGridW] = useState(0);
  const [readsPage, setReadsPage] = useState(0);
  useEffect(() => { void AsyncStorage.getItem(VIEW_KEY).then((v) => { if (v === 'list') setView('list'); }).catch(() => undefined); }, []);
  const pickView = (v: 'grid' | 'list') => { tap(); setView(v); void AsyncStorage.setItem(VIEW_KEY, v).catch(() => undefined); };
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const live = (id: string) => { const b = byId.get(id); return b && !b.archivedAt ? b : null; };
  const rows: Row[] = planRows(plans.entries, kind, period).flatMap((r) => { const book = live(r.bookId); return book ? [{ book, kind: r.kind, period: r.period }] : []; });
  const all = rows.map((r) => r.book), ids = all.map((b) => b.id);
  const current = periodOf(kind, today), thisMonth = periodOf('month', today), year = period.slice(0, 4);
  const prev = shiftPeriod(kind, period, -1), prevUnfinished = planRows(plans.entries, kind, prev).map((r) => byId.get(r.bookId)).filter((b): b is Book => !!b && !b.archivedAt && !['finished', 'dnf'].includes(b.status) && !ids.includes(b.id));
  const target: Place = kind === 'month' ? { kind, period } : yearTarget === 'year' ? { kind: 'year', period } : yearTarget ? { kind: 'month', period: yearTarget } : year === thisMonth.slice(0, 4) ? { kind: 'month', period: thisMonth } : { kind: 'year', period };
  const targetLabel = target.kind === 'year' ? `${period} (any month)` : periodLabel('month', target.period);
  const switchKind = (next: PlanKind) => { tap(); setKind(next); setPeriod(periodOf(next, today)); setYearTarget(null); };
  const go = (p: string) => { setPeriod(p); setYearTarget(null); };
  // Up Next retired into the plan: any books still waiting there join this month's plan, once.
  const adopted = useRef(false), adopt = plans.adoptUpNext;
  useEffect(() => { if (adopted.current || !plans.loaded || !books.length) return; adopted.current = true; void adopt(books, thisMonth).then((moved) => { if (moved.length) setNote(`Up Next now lives in your Reading Plan: ${moved.length === 1 ? 'its book is' : `its ${moved.length} books are`} in ${periodLabel('month', thisMonth)}.`); }); }, [plans.loaded, books, thisMonth, adopt]);
  const groupIds = (r: Place) => rows.filter((x) => groupOf(x) === groupOf(r)).map((x) => x.book.id);
  const commit = (r: Place, next: string[]) => { if (next.join() !== groupIds(r).join()) void plans.reorder(r.kind, r.period, next); };
  const nudge = (r: Row, delta: number) => { const g = groupIds(r), i = g.indexOf(r.book.id); if (i < 0 || i + delta < 0 || i + delta >= g.length) return; commit(r, moveItem(g, i, i + delta)); };
  const queue = useMemo(() => upNextQueue(plans.entries, books, today, 8), [plans.entries, books, today]);
  const upNext = new Set(queue.slice(0, 4).map((i) => i.book.id));
  const percentOf = (b: Book) => b.totalPages ? Math.min(100, Math.round((100 * bookPosition(b, [...sessions])) / b.totalPages)) : null;
  const label = periodLabel(kind, period);
  const placeName = (r: Place) => r.kind === 'year' ? `the ${r.period} plan` : periodLabel('month', r.period);
  const add = (to: Place, added: string[]) => { void plans.add(to.kind, to.period, added).then((ok) => { if (ok) setNote(`Added ${added.length === 1 ? `“${byId.get(added[0]!)?.title ?? 'a book'}”` : `${added.length} books`} to ${placeName(to)}.`); }); };
  const start = (b: Book) => { if (canStart) void startTimer(b, sessions, today, timeZone, reload); };
  const actionsFor = (r: Row): OverflowAction[] => {
    const g = groupIds(r), i = g.indexOf(r.book.id), startable = eligible(r.book);
    return [
      ...(startable ? [{ id: 'start', icon: 'play', label: 'Start reading', disabled: !canStart, onSelect: () => start(r.book) }] : []),
      { id: 'open', icon: 'book', label: 'Open book', onSelect: () => open(r.book.id) },
      { id: 'move', icon: 'arrow', label: 'Move to another plan…', onSelect: () => setPlace({ bookId: r.book.id, mode: 'move', kind: r.kind, period: r.period }) },
      { id: 'copy', icon: 'plus', label: 'Copy to another plan…', onSelect: () => setPlace({ bookId: r.book.id, mode: 'copy', kind: r.kind, period: r.period }) },
      ...(i > 0 ? [{ id: 'up', label: 'Move up', onSelect: () => nudge(r, -1) }] : []),
      ...(i < g.length - 1 ? [{ id: 'down', label: 'Move down', onSelect: () => nudge(r, 1) }] : []),
      ...(i > 0 ? [{ id: 'top', label: 'Move to top', onSelect: () => commit(r, [r.book.id, ...g.filter((x) => x !== r.book.id)]) }] : []),
      { id: 'remove', icon: 'close', label: `Remove from ${placeName(r)}`, onSelect: () => { void plans.remove(r.kind, r.period, r.book.id).then((ok) => { if (ok) setNote(`Removed “${r.book.title}” from ${placeName(r)}. It is still in your Library.`); }); } },
    ];
  };
  const whereOf = (r: Row) => kind === 'year' ? (r.kind === 'month' ? shortPeriodLabel('month', r.period) : 'Anytime') : undefined;
  const props = (r: Row): CardProps => ({ row: r, rank: groupIds(r).indexOf(r.book.id) + 1, next: upNext.has(r.book.id), percent: percentOf(r.book), where: whereOf(r), startable: eligible(r.book), canStart, actions: actionsFor(r), onStart: () => start(r.book) });

  // Reading intentions: the month's (or year's) goal, the daily rhythm, and how much of the plan is read.
  const yearKey = kind === 'year' ? period : period.slice(0, 4), yearGoal = challengeFor(goals, yearKey), yp = yearGoal ? challengeProgress(yearGoal, books, yearKey, today) : null;
  const monthGoal = kind === 'month' ? monthGoalFor(goals, period) : null, mp = kind === 'month' ? monthProgress(goals, books, all, period) : null;
  const planDone = all.filter(done).length, planPct = all.length ? Math.round((100 * planDone) / all.length) : 0;
  const yearReads = completionsIn(books, { start: `${yearKey}-01-01`, end: `${yearKey}-12-31` }).events.sort((x, y) => y.completion.finishedOn.localeCompare(x.completion.finishedOn));
  const streak = useMemo(() => streakDetail(sessions, today), [sessions, today]);
  const dailyGoal = activeDailyGoal(goals);
  const daily = useMemo(() => goalStreak(dailyGoal, secondsByDay(sessions), streak.days, today), [dailyGoal, sessions, streak.days, today]);
  const dailyTarget = dailyGoal ? daily.targetToday ?? dailyGoal.target : null;
  const name = kind === 'month' ? monthName(period) : period;

  const addBtn = (
    <Pressable accessibilityRole="button" onPress={() => { tap(); setAddOpen(true); }} style={({ pressed }) => ({ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.action, opacity: pressed ? 0.85 : 1 })}>
      <Icon name="plus" size={14} color={c.onAccent} /><Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: rem(0.86), color: c.onAccent }}>Add books</Text>
    </Pressable>
  );
  const spinBtn = (
    <Pressable accessibilityRole="button" onPress={() => { tap(); setSpinOpen(true); }} style={({ pressed }) => ({ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 44, borderRadius: 999, overflow: 'hidden', opacity: pressed ? 0.9 : 1 })}>
      <LinearGradient colors={[mixColor(c.primary, 0.8, '#1b0f2e'), mixColor(c.secondary, 0.75, '#1b0f2e')]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 }}>
        <View style={{ width: 26, height: 26 }}>{[-20, 0, 20].map((r) => <View key={r} style={{ position: 'absolute', left: 7, top: 2, width: 12, height: 20, borderRadius: 3, borderWidth: 1.5, borderColor: 'rgba(255,255,255,.9)', backgroundColor: 'rgba(255,255,255,.18)', transform: [{ rotate: `${r}deg` }] }} />)}</View>
        <Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: rem(0.86), color: '#fff' }}>Spin to add</Text>
      </LinearGradient>
    </Pressable>
  );
  const ring = (theme.page ?? theme).border;
  const step = (dir: -1 | 1) => (
    <LinearGradient colors={ring.colors} locations={ring.locations} start={ring.start} end={ring.end} style={{ borderRadius: 11.5, padding: 1.5 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${dir < 0 ? 'Previous' : 'Next'} ${kind}`} hitSlop={4} onPress={() => { tap(); go(shiftPeriod(kind, period, dir)); }}
        style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? mixColor(c.primary, 0.2, c.surfaceControl) : c.surfaceControl })}>
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(1.1), color: c.text }}>{dir < 0 ? '‹' : '›'}</Text>
      </Pressable>
    </LinearGradient>
  );
  const intentItem = (icon: string, small: string, body: React.ReactNode, onPress?: () => void, first?: boolean) => (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: first ? 0 : 8, borderTopWidth: first ? 0 : 1, borderColor: mixColor(c.text, 0.1) }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.primary, 0.14) }}><Icon name={icon} size={18} color={c.primary} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{small}</Text>{body}</View>
    </Pressable>
  );
  const setGoal = (t: string) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="plus" size={12} color={c.primary} /><Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.84), color: c.primary }}>{t}</Text></View>;
  const fraction = (n: number, rest: string, extra?: string) => <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}><Big n={n} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.92), color: c.text, marginBottom: 2 }}>{rest}</Text>{extra ? <Text style={{ marginLeft: 6, marginBottom: 3, fontFamily: fonts.uiMedium, fontSize: rem(0.76), color: c.muted }}>{extra}</Text> : null}</View>;

  const sideW = Math.round((win.width - 24) * 0.72);
  const sideHead = (emoji: string, t: string, chevron = true) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Text>{emoji}</Text><Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: rem(1.02), color: c.text }}>{t}</Text>{chevron ? <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={14} color={c.muted} /></View> : null}</View>;
  const sideCard = (key: string, children: React.ReactNode, onPress?: () => void) => <Pressable key={key} accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={{ width: sideW, gap: 7, paddingVertical: 12, paddingHorizontal: 14, ...theme.lift, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}><CardSky radius={18} />{children}</Pressable>;
  const PER = 12, pages = Math.max(1, Math.ceil(yearReads.length / PER)), at = Math.min(readsPage, pages - 1);
  const coverW = Math.floor((sideW - 28 - 18) / 4);

  const viewToggle = (
    <View accessibilityRole="tablist" accessibilityLabel="Lineup view" style={{ marginLeft: 'auto', flexDirection: 'row', gap: 2, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
      {(['grid', 'list'] as const).map((v) => (
        <Pressable key={v} accessibilityRole="tab" accessibilityLabel={v === 'grid' ? 'Gallery' : 'List'} accessibilityState={{ selected: view === v }} onPress={() => pickView(v)} style={{ width: 32, height: 28, borderRadius: 999, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {view === v ? <LinearGradient colors={[c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /> : null}
          <View>{v === 'grid' ? <GridGlyph color={view === v ? c.onAccent : c.muted} /> : <ListGlyph color={view === v ? c.onAccent : c.muted} />}</View>
        </Pressable>
      ))}
    </View>
  );
  const countPill = (t: string, tint: string) => <View style={{ paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, backgroundColor: mixColor(tint, 0.18) }}><Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.74), color: c.text, fontVariant: ['tabular-nums'] }}>{t}</Text></View>;
  const empty = (title: string, body: string, bring?: React.ReactNode) => (
    <View style={{ gap: 12, padding: 14, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.22) }}>
      <View style={{ flexDirection: 'row', gap: 6, paddingTop: 6 }}>{[0, 1, 2].map((i) => <View key={i} style={{ width: 34, height: 51, borderRadius: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.28), transform: [{ translateY: i === 1 ? -6 : 0 }, { rotate: i === 1 ? '3deg' : i === 2 ? '-4deg' : '0deg' }] }} />)}</View>
      <View style={{ gap: 4 }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.2), color: c.text }}>{title}</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.88), lineHeight: rem(0.88) * 1.45, color: c.muted }}>{body}</Text></View>
      <View style={{ gap: 8 }}><View style={{ flexDirection: 'row' }}>{addBtn}</View>{bring}</View>
    </View>
  );
  const chipList = kind === 'year' ? yearsWithPlans(plans.entries) : [...new Set(plans.entries.filter((e) => e.kind === 'month').map((e) => e.period))].sort().reverse();
  const periodChips = chipList.length ? (
    <View accessibilityLabel={kind === 'month' ? 'Months with plans' : 'Years with plans'} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>All plans</Text>
      {chipList.map((p) => { const on = p === period; return (
        <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => go(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? c.washSecondary : c.surfaceControl, overflow: 'hidden' }}>
          {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
          <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.ui, fontSize: rem(0.78), color: on ? c.selectedText : c.text }}>{kind === 'month' ? `${shortPeriodLabel('month', p)} ${p.slice(0, 4)}` : periodLabel(kind, p)}</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted, fontVariant: ['tabular-nums'] }}>{kind === 'year' ? yearRollup(plans.entries, p).length : planCount(plans.entries, kind, p)}</Text>
        </Pressable>); })}
    </View>
  ) : null;

  // The lineup: 4 across (gallery) or slim rows (list); the list drags to reorder within its own plan.
  const tileW = gridW ? Math.floor((gridW - 3 * 8) / 4) : 0;
  const tileInk = (p: Place) => (p.kind === 'month' ? monthInk(c, p.period).m : c.primary);
  const addTile = (addTo: Place, w?: number) => (
    <Pressable key="add" accessibilityRole="button" accessibilityLabel={`Add a book to ${placeName(addTo)}`} onPress={() => { if (kind === 'year') setYearTarget(addTo.kind === 'year' ? 'year' : addTo.period); setAddOpen(true); }}
      style={{ width: w, minHeight: w ? 150 : 48, height: w ? w * 1.5 : undefined, flexDirection: w ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: w ? 18 : 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(tileInk(addTo), 0.45), backgroundColor: mixColor(tileInk(addTo), 0.06) }}>
      <View style={{ width: w ? 44 : 30, height: w ? 44 : 30, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(tileInk(addTo), 0.2) }}><Icon name="plus" size={w ? 20 : 15} color={mixColor(tileInk(addTo), 0.7, c.text)} /></View>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.74), color: mixColor(tileInk(addTo), 0.7, c.text) }}>Add a book</Text>
    </Pressable>
  );
  const tiles = (list: Row[], addTo: Place) => view === 'grid' ? (
    <View onLayout={(e) => setGridW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 12 }}>
      {tileW ? <>{list.map((r) => <PlanTile key={r.book.id} {...props(r)} width={tileW} />)}{addTile(addTo, tileW)}</> : null}
    </View>
  ) : (
    <View>
      <DraggableList items={list} keyOf={(r) => r.book.id} onMove={(a, b) => { if (a !== b) commit(addTo, moveItem(list.map((r) => r.book.id), a, b)); }} handleInRow render={(r, _i, handle) => <View style={{ paddingBottom: 8 }}><PlanListRow {...props(r)} handle={handle} /></View>} />
      {addTile(addTo)}
    </View>
  );

  // Months on show: this month and the next two, every later month with books, and whichever month is open.
  const season = (() => { const s = new Set([thisMonth, shiftPeriod('month', thisMonth, 1), shiftPeriod('month', thisMonth, 2)]); for (const e of plans.entries) if (e.kind === 'month' && e.period >= thisMonth) s.add(e.period); if (kind === 'month') s.add(period); return [...s].sort(); })();
  const monthBooks = (m: string) => planEntries(plans.entries, 'month', m).map((e) => live(e.bookId)).filter((b): b is Book => !!b);
  const nameWithYear = (m: string) => `${monthName(m)}${m.slice(0, 4) !== thisMonth.slice(0, 4) ? ` ${m.slice(0, 4)}` : ''}`;
  const yearGroups = kind === 'year' ? rows.reduce<{ key: string; place: Place; rows: Row[] }[]>((list, r) => { const key = groupOf(r), last = list.find((g) => g.key === key); if (last) last.rows.push(r); else list.push({ key, place: { kind: r.kind, period: r.period }, rows: [r] }); return list; }, []) : [];
  const others = season.filter((m) => m !== period);
  const placeBook = place ? byId.get(place.bookId) : undefined;

  return (
    <View style={{ gap: 14 }}>
      {/* .muse-rp-head: ‹ the period › (tap for any month or year), Month/Year, then Spin to add and Add books */}
      <View style={{ gap: 10, paddingHorizontal: 5, paddingTop: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {step(-1)}
          <Pressable accessibilityRole="button" accessibilityLabel={`${label}. Jump to another period`} onPress={() => setJump(true)} style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontFamily: fonts.display, fontSize: rem(1.45), lineHeight: rem(1.45) * 1.15, color: c.text }}>{label}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted, fontVariant: ['tabular-nums'] }}>{all.length} {all.length === 1 ? 'book' : 'books'} planned</Text>
          </Pressable>
          {step(1)}
        </View>
        {period !== current ? <View style={{ alignSelf: 'center' }}><MuseButton label={kind === 'month' ? 'This month' : 'This year'} height={32} onPress={() => go(current)} /></View> : null}
        <View accessibilityRole="tablist" accessibilityLabel="Plan type" style={{ flexDirection: 'row', gap: 3, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
          {(['month', 'year'] as const).map((k) => { const on = kind === k; return (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => switchKind(k)} style={{ flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent' }}>
              {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
              <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: rem(0.84), color: on ? c.selectedText : c.text }}>{k === 'month' ? 'Month' : 'Year'}</Text>
            </Pressable>); })}
        </View>
        {/* Stephanie (Dec 8): Spin to add and Add books share the row equally */}
        <View style={{ flexDirection: 'row', gap: 8 }}>{spinBtn}{addBtn}</View>
      </View>

      {/* .muse-rp-intent: Your reading intentions */}
      <View style={{ gap: 12, paddingHorizontal: 5, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text style={{ fontSize: rem(1.5), color: c.pop }}>✦</Text>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.3), lineHeight: rem(1.3) * 1.15, color: c.text }}>Your reading intentions</Text>
            <Text style={{ fontFamily: fonts.editorialItalic, fontSize: rem(0.84), color: c.muted }}>What I’m reading, and what I hope to finish.</Text>
          </View>
        </View>
        <View style={{ gap: 10 }}>
          {intentItem('book', kind === 'month' ? `Books to finish in ${name}` : `Books to finish in ${period}`,
            kind === 'month' ? (monthGoal && mp ? <>{fraction(mp.done, `/ ${mp.target}`)}<GoalMeter done={mp.done} target={mp.target} label={`${mp.percent}%`} /></> : setGoal('Set a goal'))
              : (yp ? <>{fraction(yp.done, `/ ${yp.target}`)}<GoalMeter done={yp.done} target={yp.target} label={`${yp.percent}%`} /></> : setGoal('Set a goal')),
            () => setGoalSheet(kind === 'month' ? 'month' : 'year'), true)}
          {intentItem('timer', 'Daily reading', dailyTarget !== null ? <>{fraction(dailyTarget, 'min')}<Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{Math.floor(daily.minutesToday)} min today{daily.metToday ? ' ✦' : ''}</Text></> : setGoal('Set a daily goal'), () => setDailyOpen(true))}
          {intentItem('check', kind === 'month' ? 'Plan progress' : 'Year plan progress', <>{fraction(planDone, `/ ${all.length} read`)}<GoalMeter done={planDone} target={Math.max(1, all.length)} label={`${planPct}%`} /></>)}
        </View>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), lineHeight: rem(0.72) * 1.45, color: c.muted }}>{kind === 'month' ? `Every book you finish in ${name} counts toward its goal, planned or not; plan progress counts only the books planned here.` : `Every book you finish in ${period} counts toward the year's goal; plan progress counts only planned books.`}</Text>
      </View>

      {plans.error ? <Pressable onPress={plans.clearError}><Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.urgency }}>{plans.error} · Dismiss</Text></Pressable> : null}
      {note ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.muted }}>{note}</Text> : null}

      {/* Stephanie (Dec 8): the This year / Reading streak / year's reads row is left out on the phone; the Reading Atlas carries those numbers. */}

      {!plans.loaded ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>Opening your plans…</Text>
        : kind === 'month' ? (
          <>
            {/* .muse-rp-lineup: Your <month> lineup */}
            <Glass pad={14} padH={16} washes={cardWash(monthInk(c, period).m, monthInk(c, period).m2)} glow={monthInk(c, period).m}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(monthInk(c, period).m, 0.16) }}><SeasonMotif month={period} size={30} /></View>
                <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.2), lineHeight: rem(1.2) * 1.15, color: c.text }}>Your {name} lineup</Text>
                {countPill(`${all.length} ${all.length === 1 ? 'book' : 'books'} planned`, monthInk(c, period).m)}
                {viewToggle}
              </View>
              {all.length ? <View style={{ gap: 12 }}><StatusBar books={all} />{tiles(rows, { kind: 'month', period })}</View>
                : empty(`Nothing planned for ${label} yet`, 'Pick the books you hope to read, or let the deck choose one. Start any of them whenever you like; the order is yours.',
                  prevUnfinished.length ? <MuseButton label={`Bring over ${prevUnfinished.length} unfinished from ${periodLabel(kind, prev)}`} onPress={() => { void plans.add(kind, period, prevUnfinished.map((b) => b.id)); setNote(`Brought over ${prevUnfinished.length} unfinished ${prevUnfinished.length === 1 ? 'book' : 'books'} from ${periodLabel(kind, prev)}.`); }} /> : undefined)}
            </Glass>
            {/* .muse-rp-others: Other months, one slim row each */}
            <Glass pad={12} padH={16} radius={20} style={{ gap: 8 }}>
              <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.08), color: c.text }}>Other months</Text>
              {others.map((m) => { const list = monthBooks(m), mi = monthInk(c, m); return (
                <Glass key={m} radius={14} pad={6} padH={10} washes={theme.page ? undefined : cardWash(mi.m, mi.m2)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58 }}>
                  <Pressable accessibilityRole="button" onPress={() => go(m)} style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontFamily: fonts.display, fontSize: rem(1.08), color: mixColor(mi.m, 0.45, c.text) }}>{nameWithYear(m)}</Text>
                    <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.muted, fontVariant: ['tabular-nums'] }}>{list.length} planned{list.length ? ` · ${list.filter(done).length} read` : ''}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Add books to ${nameWithYear(m)}`} onPress={() => { go(m); setAddOpen(true); }} style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(mi.m, 0.5) }}><Icon name="plus" size={14} color={c.text} /></Pressable>
                </Glass>); })}
              <Pressable accessibilityRole="button" onPress={() => setJump(true)} style={({ pressed }) => ({ minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: pressed ? c.selectedBorder : mixColor(c.text, 0.22) })}>
                <Icon name="plus" size={14} color={c.text} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: c.text }}>Plan another month</Text>
              </Pressable>
              {periodChips ? <View style={{ paddingTop: 6, borderTopWidth: 1, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.14) }}>{periodChips}</View> : null}
            </Glass>
          </>
        ) : (
          /* .muse-rp-yearview: Your <year> plan, by month */
          <Glass>
            {periodChips}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.2), color: c.text }}>Your {period} plan</Text>
              {countPill(`${all.length} ${all.length === 1 ? 'book' : 'books'} across ${yearGroups.length} ${yearGroups.length === 1 ? 'plan' : 'plans'}`, c.primary)}
              {viewToggle}
            </View>
            {all.length ? <>
              <StatusBar books={all} />
              {yearGroups.map((g) => { const month = g.place.kind === 'month', mi = month ? monthInk(c, g.place.period) : { m: c.secondary, m2: c.primary }, list = g.rows.map((r) => r.book), fin = list.filter(done).length, pct = list.length ? Math.round((fin / list.length) * 100) : 0; return (
                <Glass key={g.key} radius={24} pad={14} washes={cardWash(mi.m, mi.m2)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(mi.m, 0.16) }}>{month ? <SeasonMotif month={g.place.period} size={38} /> : <Text style={{ fontSize: rem(1.4), color: mi.m }}>✦</Text>}</View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontFamily: fonts.display, fontSize: rem(1.4), lineHeight: rem(1.4) * 1.1, color: mixColor(mi.m, 0.45, c.text) }}>{month ? monthName(g.place.period) : `Anytime in ${period}`}</Text>
                      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>{list.length} {list.length === 1 ? 'book' : 'books'} planned</Text>
                    </View>
                  </View>
                  <View style={{ gap: 5 }}>
                    <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted, fontVariant: ['tabular-nums'] }}>{fin} of {list.length} read · {pct}%</Text>
                    <View style={{ height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.1) }}>{pct ? <LinearGradient colors={[mi.m2, mi.m]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(pct, 4)}%`, height: '100%', borderRadius: 999 }} /> : null}</View>
                  </View>
                  {tiles(g.rows, g.place)}
                </Glass>); })}
            </> : empty(`Nothing planned for ${period} yet`, `Books you plan for any month of ${period} show here, by month. You can also plan books for the year without a month.`)}
          </Glass>
        )}

      {addOpen ? <AddBooksSheet label={targetLabel} books={books} planned={new Set(planRows(plans.entries, target.kind, target.period).map((r) => r.bookId))} onAdd={(added) => add(target, added)} onClose={() => setAddOpen(false)}
        destination={kind === 'year' ? <ChoiceMenu label="Plan them for" icon="calendar" value={target.kind === 'year' ? 'year' : target.period} options={[...Array.from({ length: 12 }, (_, i) => { const m = `${period}-${String(i + 1).padStart(2, '0')}`; return { id: m, label: `${monthName(m)}${m === thisMonth ? ' (this month)' : ''}` }; }), { id: 'year', label: `Anytime in ${period}` }]} onSelect={setYearTarget} /> : undefined} /> : null}
      <Roulette visible={spinOpen} books={books} plans={plans.entries} today={today} taken={new Set(ids)} at={{ month: kind === 'month' ? period : year === thisMonth.slice(0, 4) ? thisMonth : `${year}-01`, year }}
        hint={`The deck holds books waiting to be read. Nothing is added to ${targetLabel} until you say so, and nothing starts reading.`} keepLabel={`Add to ${targetLabel}`}
        onKeep={(id) => { add(target, [id]); setSpinOpen(false); }} onClose={() => setSpinOpen(false)} />
      {jump ? <PlacePicker visible title={kind === 'month' ? 'Plan a month' : 'Jump to'} kind={kind} lockKind start={period} today={today}
        counts={new Map([...plans.entries.filter((e) => e.kind === 'month').reduce((m, e) => m.set(`month:${e.period}`, (m.get(`month:${e.period}`) ?? 0) + 1), new Map<string, number>()), ...yearsWithPlans(plans.entries).map((y) => [`year:${y}`, yearRollup(plans.entries, y).length] as [string, number])])}
        onPick={(k, p) => { if (k !== kind) setKind(k); setPeriod(p); setYearTarget(null); setJump(false); }} onClose={() => setJump(false)} /> : null}
      {place && placeBook ? <PlacePicker visible title={`${place.mode === 'move' ? 'Move' : 'Copy'} “${placeBook.title.length > 30 ? placeBook.title.slice(0, 29) + '…' : placeBook.title}”`} kind={place.kind === 'year' ? 'month' : place.kind} lockKind={place.kind === 'month'} start={place.kind === 'year' ? (year === thisMonth.slice(0, 4) ? thisMonth : `${year}-01`) : place.period} today={today}
        taken={place.mode === 'move' ? new Set([groupOf(place)]) : new Set(plans.entries.filter((e) => e.bookId === place.bookId).map(groupOf))} takenLabel={place.mode === 'move' ? 'It is here now' : 'Already in this plan'}
        onPick={(k, p) => { const from: Place = { kind: place.kind, period: place.period }, to: Place = { kind: k, period: p }, mode = place.mode, title = placeBook.title, id = placeBook.id; setPlace(null);
          const finish = (ok: boolean) => { if (ok) setNote(`${mode === 'move' ? 'Moved' : 'Copied'} “${title}” to ${placeName(to)}.`); };
          if (mode === 'copy') void plans.add(k, p, [id]).then(finish);
          else if (k === from.kind) void plans.move(k, from.period, p, id).then(finish);
          else void plans.add(k, p, [id]).then((ok) => ok ? plans.remove(from.kind, from.period, id) : false).then(finish); }} onClose={() => setPlace(null)} /> : null}
      {dailyOpen ? <DailyGoalSheet goals={goals} today={today} onClose={() => setDailyOpen(false)} onSaved={reload} /> : null}
      <GoalSheet visible={!!goalSheet} goals={goals} today={today} initial={goalSheet ?? 'year'} onClose={() => setGoalSheet(null)} onSaved={reload} />
    </View>
  );
}

/**
 * components/whimsy/plans/AddBooksModal.tsx: "From your shelf" suggestions to tap, a search of your library, the
 * chosen books as chips, and one Add button. (Catalog search lands with the native BookSearch port.)
 */
function AddBooksSheet({ label, books, planned, onAdd, onClose, destination }: { label: string; books: Book[]; planned: ReadonlySet<string>; onAdd: (ids: string[]) => void; onClose: () => void; destination?: React.ReactNode }) {
  const { theme: { c } } = useTheme();
  const win = useWindowDimensions();
  const [picked, setPicked] = useState<string[]>([]), [query, setQuery] = useState('');
  const byId = new Map(books.map((b) => [b.id, b]));
  const toggle = (id: string) => { tap(); setPicked((l) => l.includes(id) ? l.filter((x) => x !== id) : [...l, id]); };
  const suggestions = books.filter((b) => !b.archivedAt && !planned.has(b.id) && (b.status === 'planned' || b.status === 'reading')).sort((a, b) => (a.status === b.status ? 0 : a.status === 'reading' ? -1 : 1) || b.createdAt.localeCompare(a.createdAt)).slice(0, 12);
  const q = query.trim().toLowerCase();
  const results = q ? books.filter((b) => !b.archivedAt && `${b.title} ${b.author ?? ''}`.toLowerCase().includes(q)).slice(0, 30) : [];
  const fresh = picked.filter((id) => !planned.has(id));
  const w = Math.floor((win.width - 32 - 20) / 3);
  return (
    <MuseModal visible title={destination ? 'Add books' : `Add to ${label}`} onClose={onClose}>
      {destination ? <View style={{ gap: 6 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Plan them for</Text>{destination}</View> : null}
      {suggestions.length ? <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>From your shelf</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {suggestions.map((b) => { const on = picked.includes(b.id); return (
            <Pressable key={b.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={b.title} onPress={() => toggle(b.id)} style={{ width: w, gap: 4, padding: 6, borderRadius: 12, borderWidth: 1.5, borderColor: on ? c.primary : 'transparent', backgroundColor: on ? mixColor(c.primary, 0.14, c.surfaceSubtle) : c.surfaceSubtle }}>
              <View style={{ borderRadius: 4, overflow: 'hidden' }}><LibCover book={b} width={w - 15} /></View>
              <Text numberOfLines={2} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.74), lineHeight: rem(0.74) * 1.2, color: c.text }}>{b.title}</Text>
              <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: STATUS_COLOR[b.status].tone, borderWidth: 2, borderColor: '#120c1f' }}><Icon name={STATUS_ICON[b.status]} size={11} color={STATUS_COLOR[b.status].ink} strokeWidth={2.6} /></View>
            </Pressable>); })}
        </View>
      </View> : null}
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Or search</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
          <Icon name="search" size={16} color={c.muted} />
          <TextInput accessibilityLabel="Search your library" value={query} onChangeText={setQuery} placeholder="Search your library" placeholderTextColor={c.muted} autoCorrect={false} clearButtonMode="while-editing" style={{ flex: 1, minHeight: TOUCH, color: c.text, fontFamily: fonts.ui, fontSize: 16 }} />
        </View>
        {results.map((b) => { const isPlanned = planned.has(b.id), on = picked.includes(b.id); return (
          <Pressable key={b.id} accessibilityRole="button" disabled={isPlanned} accessibilityState={{ selected: on, disabled: isPlanned }} onPress={() => toggle(b.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? mixColor(c.primary, 0.12, c.surfaceSubtle) : c.surfaceSubtle, opacity: isPlanned ? 0.55 : 1 }}>
            <View style={{ borderRadius: 4, overflow: 'hidden' }}><LibCover book={b} width={30} /></View>
            <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.86), color: c.text }}>{b.title}</Text><Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{isPlanned ? 'Already in this plan' : b.author || 'Author not recorded'}</Text></View>
            {on ? <Icon name="check" size={16} color={c.primary} /> : null}
          </Pressable>); })}
        {q && !results.length ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted }}>No books in your library match “{query.trim()}”.</Text> : null}
      </View>
      {picked.length ? <View accessibilityLabel="Chosen books" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {picked.map((id) => <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, paddingRight: 4, paddingVertical: 3, borderRadius: 999, backgroundColor: mixColor(c.primary, 0.16) }}><Text numberOfLines={1} style={{ maxWidth: 220, fontFamily: fonts.ui, fontSize: rem(0.8), color: c.text }}>{byId.get(id)?.title ?? 'A book'}</Text><Pressable accessibilityLabel={`Remove ${byId.get(id)?.title ?? 'book'}`} hitSlop={8} onPress={() => toggle(id)} style={{ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={12} color={c.text} /></Pressable></View>)}
      </View> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
        <MuseButton label={fresh.length ? `Add ${fresh.length} ${fresh.length === 1 ? 'book' : 'books'} to ${label}` : 'Choose books to add'} primary disabled={!fresh.length} onPress={() => { onAdd(fresh); onClose(); }} />
        <MuseButton label="Cancel" onPress={onClose} />
      </View>
    </MuseModal>
  );
}
