import { CardSky } from '@native/components/CardSky';
import { useInSheet } from '@native/components/MuseSheet';
import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { shiftDate } from '@/lib/dates';
import { intentionPeriods, intentionRange, intentionTitle, isIntentionPeriod, landingDay, shiftIntention, subPeriods, type IntentionPeriod, type SubPeriod } from '@/lib/intentions/periods';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { ChoiceMenu, MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { Segmented, tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { GlassPopover } from '@native/components/GlassPopover';
import { MuseModal } from '@native/components/MuseModal';
import { SkyColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';

/**
 * components/planner/growth (web): what Intentions, Reflections and Your Story share. One period row, the picture card,
 * layout tiles, history and the page's own bar. Values are Growth.css's phone values.
 */
export type PeriodPageProps = { date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null; /** "open": show the saved page. "new": start one if there is none. */ entry?: string | null; onEntry: (to: { period: IntentionPeriod; date: string } | null) => void };
export type LayoutTile = { id: string; name: string; tagline: string; glyph: string; tone: number };
export type HistoryRow = { id: string; period: IntentionPeriod; start: string; line: string };
const pad2 = (n: number) => String(n).padStart(2, '0');
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

/** --g-ground, --g-line and --g-edge. */
export function useGrowthInks() { const { theme } = useTheme(), inside = useInSheet(), c = theme.c, pop = c.pop ?? c.primary;
  // On the page's container a card is plain (web --canvas-card): the container alone has colour and stars.
  return { c, pop, ground: theme.page ? c.surface : inside ? mixColor(c.surfaceControl ?? c.surfaceSubtle, 0.46, c.background) : mixColor(c.primary, 0.1, c.background), line: mixColor(pop, 0.38, c.border), row: mixColor(pop, 0.07, c.background), edge: theme.page ? `linear-gradient(${c.border}, ${c.border})` : `linear-gradient(115deg, ${pop}, ${c.primary} 48%, ${c.secondary})` }; }
/** A card with the theme's gradient edge over a solid ground. */
export function EdgeCard({ children, ground, edge, radius = 24, pad = 15, gap = 12, style }: { children: React.ReactNode; ground?: string; edge?: string; radius?: number; pad?: number; gap?: number; style?: StyleProp<ViewStyle> }) {
  const g = useGrowthInks(), { theme } = useTheme();
  return <View style={[{ ...theme.lift, borderRadius: radius, padding: 1.5, overflow: 'hidden' }, style]}><CssGradient css={edge ?? g.edge} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flexGrow: 1, gap, padding: pad, borderRadius: radius - 1.5, overflow: 'hidden', backgroundColor: ground ?? g.ground }}>{ground ? null : <CardSky />}{children}</View></View>;
}
export function GrowthHeading({ children, star = true, size = 20 }: { children: string; star?: boolean; size?: number }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}><Text accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.editorialItalic, fontSize: size, lineHeight: size * 1.25, color: theme.c.text }}>{children}</Text>{star ? <MuseStar size={13} /> : null}</View>;
}

// ---------- One period choice ----------
export function usePeriod({ storageKey, fallback, date, today, onDate, requestedPeriod }: { storageKey: string; fallback: IntentionPeriod; date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null }) {
  const [period, setPeriodState] = useState<IntentionPeriod>(isIntentionPeriod(requestedPeriod) ? requestedPeriod : fallback), [part, setPart] = useState<SubPeriod | null>(null);
  useEffect(() => { if (isIntentionPeriod(requestedPeriod)) { setPeriodState(requestedPeriod); void AsyncStorage.setItem(storageKey, requestedPeriod).catch(() => undefined); return; } let live = true; void AsyncStorage.getItem(storageKey).then((v) => { if (live && isIntentionPeriod(v)) setPeriodState(v); }).catch(() => undefined); return () => { live = false; }; }, [requestedPeriod, storageKey]);
  const anchor = date || today, whole = useMemo(() => intentionRange(period, anchor), [period, anchor]);
  // A part only counts while it's inside the period on show, so moving to another quarter always opens on the whole season.
  const within = part && part.start >= whole.start && part.start <= whole.end && (whole.period === 'quarter' || whole.period === 'year') ? part : null;
  const range = useMemo(() => (within ? intentionRange(within.period, within.start) : whole), [within, whole]);
  const setPeriod = (p: IntentionPeriod) => { if (within) onDate(landingDay(intentionRange(within.period, within.start), today)); setPart(null); setPeriodState(p); void AsyncStorage.setItem(storageKey, p).catch(() => undefined); };
  const jump = (d: string) => { setPart(null); onDate(landingDay(intentionRange(period, d), today)); };
  return { period, setPeriod, whole, range, part: within, setPart, jump, step: (by: number) => jump(shiftIntention(period, anchor, by)), anchor };
}
export type PeriodState = ReturnType<typeof usePeriod>;

function Arrow({ to, label, onPress, size = 17 }: { to: 'left' | 'right'; label: string; onPress: () => void; size?: number }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={{ top: 4, bottom: 4, left: 4, right: 2 }} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ width: 34, height: 40, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1, transform: [{ rotate: to === 'left' ? '90deg' : '-90deg' }] })}><Icon name="chevron" size={size} color={theme.c.text} /></Pressable>;
}
/** One row: which period, then back, where you are (tap to jump), forward. A quarter's months or a year's quarters sit under it. */
export function PeriodNav({ state: s, today, label }: { state: PeriodState; today: string; label: string }) {
  return <SkyColors><Nav state={s} today={today} label={label} /></SkyColors>;
}
function Nav({ state: s, today, label }: { state: PeriodState; today: string; label: string }) {
  const { c, ground, line } = useGrowthInks(), [open, setOpen] = useState(false), subs = subPeriods(s.whole), title = intentionTitle(s.whole), { width } = useWindowDimensions(), narrow = width < 375;
  return <View accessibilityLabel={`${label} period`} style={{ gap: 9 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <ChoiceMenu label="Period" icon={narrow ? undefined : 'calendar'} value={s.period} options={intentionPeriods} onSelect={(p) => s.setPeriod(p)} style={{ width: narrow ? 96 : s.period === 'quarter' ? 126 : 114 }} triggerStyle={{ height: 44, borderRadius: 999, borderColor: line, backgroundColor: ground }} />
      <View style={{ flex: 1, minWidth: 0, height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 3, borderRadius: 999, borderWidth: 1, borderColor: line, backgroundColor: ground }}>
        <Arrow to="left" label={`Previous ${s.period}`} onPress={() => s.step(-1)} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${title}. Choose another ${s.period}`} onPress={() => { tap(); setOpen(true); }} style={{ flex: 1, minWidth: 0, height: 40, justifyContent: 'center' }}><Text accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: narrow ? 12.6 : 14, color: c.text }}>{title}</Text></Pressable>
        <Arrow to="right" label={`Next ${s.period}`} onPress={() => s.step(1)} />
      </View>
    </View>
    {subs.length > 0 && <View accessibilityLabel={s.whole.period === 'quarter' ? 'This season and its months' : 'This year and its quarters'} style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: ground }}>
      <Part label={s.whole.period === 'quarter' ? 'Season' : 'Year'} on={!s.part} onPress={() => s.setPart(null)} />
      {subs.map((p) => <Part key={p.start} label={p.label} spoken={intentionTitle(intentionRange(p.period, p.start))} on={s.part?.start === p.start} onPress={() => s.setPart(p)} />)}
    </View>}
    <GlassPopover visible={open} title={`Choose a ${s.period}`} onClose={() => setOpen(false)}><Jump key={`${s.period}/${s.whole.start}`} period={s.period} start={s.whole.start} today={today} onPick={(d) => { s.jump(d); setOpen(false); }} /></GlassPopover>
  </View>;
}
function Part({ label, spoken, on, onPress }: { label: string; spoken?: string; on: boolean; onPress: () => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} accessibilityState={{ selected: on }} hitSlop={{ top: 3, bottom: 3 }} onPress={() => { tap(); onPress(); }} style={{ flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, overflow: 'hidden', borderColor: on ? c.selectedBorder ?? c.primary : 'transparent' }}>
    {on && theme.selected ? <CssGradient css={`linear-gradient(120deg, ${theme.selected.colors.join(', ')})`} style={{ position: 'absolute', inset: 0 }} /> : null}<Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: on ? c.selectedText ?? c.text : c.muted }}>{label}</Text></Pressable>;
}
/** A small grid of the same kind of period: weeks of a month, months or quarters of a year, or years. */
function Jump({ period, start, today, onPick }: { period: IntentionPeriod; start: string; today: string; onPick: (d: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [page, setPage] = useState(() => (period === 'week' ? shiftDate(start, 3).slice(0, 7) : period === 'year' ? String(Math.floor(Number(start.slice(0, 4)) / 9) * 9) : start.slice(0, 4)));
  const y = Number(page.slice(0, 4)), m = Number(page.slice(5, 7));
  const move = (by: number) => { if (period !== 'week') { setPage(String(y + by * (period === 'year' ? 9 : 1))); return; } const n = y * 12 + m - 1 + by; setPage(`${Math.floor(n / 12)}-${pad2((n % 12) + 1)}`); };
  const options = period === 'week' ? [0, 1, 2, 3, 4].map((i) => shiftDate(intentionRange('week', `${page}-04`).start, 7 * i)).filter((d) => shiftDate(d, 3).startsWith(page))
    : period === 'month' ? Array.from({ length: 12 }, (_, i) => `${page}-${pad2(i + 1)}-01`) : period === 'quarter' ? [1, 4, 7, 10].map((q) => `${page}-${pad2(q)}-01`) : Array.from({ length: 9 }, (_, i) => `${y + i}-01-01`);
  const name = (d: string) => (period === 'week' ? intentionTitle(intentionRange('week', d)).replace(/, \d{4}$/, '') : period === 'month' ? fmt(d, { month: 'short' }) : period === 'quarter' ? `Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}` : d.slice(0, 4));
  const now = intentionRange(period, today).start, cols = period === 'week' ? 1 : period === 'quarter' ? 4 : 3;
  const rows = Array.from({ length: Math.ceil(options.length / cols) }, (_, i) => options.slice(i * cols, i * cols + cols));
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Arrow to="left" label="Earlier" onPress={() => move(-1)} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{period === 'week' ? fmt(`${page}-15`, { month: 'long', year: 'numeric' }) : period === 'year' ? `${y} – ${y + 8}` : page}</Text><Arrow to="right" label="Later" onPress={() => move(1)} /></View>
    <View style={{ gap: 6 }}>{rows.map((r, i) => <View key={i} style={{ flexDirection: 'row', gap: 6 }}>{r.map((d) => { const on = d === start; return <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPick(d); }} style={({ pressed }) => ({ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: on ? 1.5 : 1, borderColor: on ? c.selectedBorder ?? c.primary : d === now ? c.primary : c.border, backgroundColor: on || pressed ? mixColor(c.primary, 0.18, c.surfaceSubtle) : c.surfaceSubtle })}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>{name(d)}</Text></Pressable>; })}</View>)}</View>
    {now !== start ? <Text accessibilityRole="button" onPress={() => { tap(); onPick(today); }} style={{ textAlign: 'center', paddingVertical: 8, fontFamily: fonts.uiSemibold, fontSize: 14, color: c.link ?? c.primary, textDecorationLine: 'underline' }}>Go to this {period}</Text> : null}
  </View>;
}

// ---------- The picture card ----------
const art = { reflections: { image: require('../../../../../public/life-atlas/reflections.webp'), ground: '#0f0715', ratio: 284 / 276, cta: 'linear-gradient(100deg,#3a0b35,#1a1030 55%,#0d2740)', edge: 'linear-gradient(100deg,#ff2f92,#b06bff 50%,#22d3ee)' }, intentions: { image: require('../../../../../public/life-atlas/intentions.webp'), ground: '#1c0c1c', ratio: 270 / 296, cta: 'linear-gradient(100deg,#d3156f,#b8126f 45%,#7a1a72)', edge: 'linear-gradient(100deg,#ff6fb5,#d65fc0)' } } as const;
const clear = (hex: string) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},0)`;
/** A picture that melts into its card on the left and below (the web's two masks). */
export function MeltedArt({ source, ground, ratio, width, right = 0, start = 0, rightFade = false }: { source: number; ground: string; ratio: number; width: number; right?: number; start?: number; rightFade?: boolean }) {
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, right, width, aspectRatio: ratio }}>
    <Image source={source} contentFit="cover" accessible={false} style={{ position: 'absolute', inset: 0 }} />
    <CssGradient css={`linear-gradient(90deg, ${ground} ${start}%, ${clear(ground)} 42%)`} style={{ position: 'absolute', top: 0, bottom: 0, left: -1, right: 0 }} />
    {rightFade ? <CssGradient css={`linear-gradient(90deg, ${clear(ground)} 84%, ${ground})`} style={{ position: 'absolute', inset: 0 }} /> : null}
    <CssGradient css={`linear-gradient(180deg, ${clear(ground)} 62%, ${ground})`} style={{ position: 'absolute', top: 0, bottom: -1, left: 0, right: 0 }} />
  </View>;
}
export function GrowthHero({ kind, eyebrow, title, text, action, icon, onAction, note }: { kind: 'reflections' | 'intentions'; eyebrow: string; title: string; text: string; action: string; icon: 'edit' | 'openbook' | 'seedling'; onAction: () => void; note?: string }) {
  const a = art[kind], [w, setW] = useState(0);
  return <SkyColors><View onLayout={(e) => setW(e.nativeEvent.layout.width)}><EdgeCard ground={a.ground} pad={0} gap={0}>
    {w > 0 ? <MeltedArt source={a.image} ground={a.ground} ratio={a.ratio} width={Math.min(300, w * 0.45)} /> : null}
    <View style={{ gap: 15, padding: 17 }}>
      <View style={{ gap: 7, width: '76%' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ flexShrink: 1, fontFamily: fonts.uiBold, fontSize: 11, lineHeight: 15, letterSpacing: 1.4, textTransform: 'uppercase', color: '#f4e9f7' }}>{eyebrow}</Text><MuseStar size={13} /></View>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontSize: 26, lineHeight: 31, letterSpacing: -0.26, color: '#fff' }}>{title}</Text>
        <Text style={{ width: '88%', fontSize: 14.5, lineHeight: 21, color: '#e9dcec' }}>{text}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={() => { tap(); onAction(); }} style={({ pressed }) => ({ height: 50, borderRadius: 999, padding: 1.5, overflow: 'hidden', opacity: pressed ? 0.85 : 1 })}>
        <CssGradient css={a.edge} style={{ position: 'absolute', inset: 0 }} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 999, overflow: 'hidden' }}><CssGradient css={a.cta} style={{ position: 'absolute', inset: 0 }} /><Icon name={icon} glyph={icon !== 'edit'} size={18} color="#fff" /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 16.5, color: '#fff' }}>{action}</Text></View>
      </Pressable>
      {note ? <Text style={{ marginTop: -5, textAlign: 'center', fontSize: 12.8, lineHeight: 17, color: '#d9c9de' }}>{note}</Text> : null}
    </View>
  </EdgeCard></View></SkyColors>;
}

// ---------- Layouts: remembered on this device, per kind of period ----------
type Saved = { remember: boolean; picks: Partial<Record<IntentionPeriod, string>> };
const blank: Saved = { remember: true, picks: {} }, kept: Record<string, Saved> = {}, asked = new Set<string>(), listeners = new Set<() => void>();
const load = (key: string) => { if (asked.has(key)) return; asked.add(key); void AsyncStorage.getItem(key).then((v) => { const j = JSON.parse(v ?? 'null') as Saved | null; if (j && typeof j === 'object' && !kept[key]) { kept[key] = { remember: j.remember !== false, picks: j.picks && typeof j.picks === 'object' ? j.picks : {} }; listeners.forEach((f) => f()); } }).catch(() => undefined); };
/** Choosing a layout only decides what opens next; it never makes a record. "Remember" off means the choice ends with this visit. */
export function useLayoutChoice(kind: 'reflections' | 'intentions', period: IntentionPeriod, tiles: LayoutTile[]) {
  const key = `muse.${kind}.layout`, saved = useSyncExternalStore((f) => { listeners.add(f); load(key); return () => { listeners.delete(f); }; }, () => kept[key] ?? blank, () => blank);
  const write = (next: Saved) => { kept[key] = next; void AsyncStorage.setItem(key, JSON.stringify(next.remember ? next : { remember: false, picks: {} })).catch(() => undefined); listeners.forEach((f) => f()); };
  return { id: (tiles.find((t) => t.id === saved.picks[period]) ?? tiles[0]!).id, remember: saved.remember, choose: (id: string) => write({ ...saved, picks: { ...saved.picks, [period]: id } }), setRemember: (remember: boolean) => write({ ...saved, remember }) };
}
export function LayoutTiles(p: { featured: LayoutTile[]; all: LayoutTile[]; choice: ReturnType<typeof useLayoutChoice> }) { return <SkyColors><Tiles {...p} /></SkyColors>; }
function Tiles({ featured, all, choice }: { featured: LayoutTile[]; all: LayoutTile[]; choice: ReturnType<typeof useLayoutChoice> }) {
  const { c, pop, ground } = useGrowthInks(), [open, setOpen] = useState(false), { width } = useWindowDimensions(), narrow = width < 375;
  // A layout from the full list takes the last tile while it's chosen, so what will open is always on show.
  const away = featured.every((l) => l.id !== choice.id) ? all.find((l) => l.id === choice.id) : null, shown = away ? [...featured.slice(0, 3), away] : featured;
  return <View style={{ gap: 9 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><GrowthHeading star={!narrow} size={narrow ? 18 : 20}>Choose a Layout</GrowthHeading>
      <Pressable accessibilityRole="switch" accessibilityLabel="Remember my choice" accessibilityState={{ checked: choice.remember }} onPress={() => { tap(); choice.setRemember(!choice.remember); }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: narrow ? 11.5 : 12.5, color: c.muted }}>Remember my choice</Text>
        <View style={{ width: 42, height: 25, borderRadius: 999, borderWidth: 1, borderColor: c.border, justifyContent: 'center', backgroundColor: choice.remember ? mixColor(c.primary, 0.82, '#7c3aed') : c.surfaceControl }}><View style={{ width: 19, height: 19, marginHorizontal: 2, borderRadius: 10, backgroundColor: '#fff', alignSelf: choice.remember ? 'flex-end' : 'flex-start', boxShadow: '0px 1px 3px rgba(0,0,0,0.4)' }} /></View></Pressable></View>
    <View style={{ flexDirection: 'row', gap: narrow ? 5 : 7 }}>{shown.map((l) => { const on = choice.id === l.id; return <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={`${l.name}. ${l.tagline}`} accessibilityState={{ selected: on }} onPress={() => { tap(); choice.choose(l.id); }}
      style={{ flex: 1, minHeight: 86, alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 9, paddingHorizontal: 2, borderRadius: 18, borderWidth: 1.5, borderColor: on ? pop : c.border, backgroundColor: on ? mixColor(pop, 0.17, c.background) : ground, boxShadow: on ? `0px 0px 14px ${mixColor(pop, 0.38)}` : undefined }}>
      <IconTile name={l.glyph as 'heart'} tone={l.tone as MuseTone} size={27} /><Text numberOfLines={2} style={{ textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: narrow ? 11 : 12, lineHeight: narrow ? 14 : 15.5, color: c.text }}>{l.name}</Text></Pressable>; })}</View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: c.muted }}>{all.find((l) => l.id === choice.id)?.tagline}</Text>
      {all.length > featured.length ? <Text accessibilityRole="button" onPress={() => { tap(); setOpen(true); }} style={{ paddingVertical: 8, fontFamily: fonts.uiSemibold, fontSize: 13, color: c.link ?? c.primary, textDecorationLine: 'underline' }}>All layouts</Text> : null}</View>
    <GlassPopover visible={open} title="All layouts" expected={420} onClose={() => setOpen(false)}><LayoutList layouts={all} current={choice.id} onPick={(l) => { choice.choose(l); setOpen(false); }} /></GlassPopover>
  </View>;
}
export function LayoutList({ layouts, current, onPick }: { layouts: LayoutTile[]; current?: string; onPick: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ gap: 4 }}>{layouts.map((l) => { const on = current === l.id; return <Pressable key={l.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPick(l.id); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : 'transparent', backgroundColor: on ? mixColor(c.primary, 0.14, c.surfaceSubtle) : pressed ? c.surfaceSubtle : 'transparent' })}>
    <IconTile name={l.glyph as 'heart'} tone={l.tone as MuseTone} size={27} /><View style={{ flex: 1, gap: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{l.name}</Text><Text style={{ fontSize: 12.6, lineHeight: 16.5, color: c.muted }}>{l.tagline}</Text></View>{on ? <Icon name="check" size={16} color={c.text} /> : null}</Pressable>; })}</View>;
}

// ---------- History ----------
const marks: Record<IntentionPeriod, [string, MuseTone]> = { week: ['calendar', 6], month: ['crescent', 7], quarter: ['layers', 3], year: ['sun', 4] };
function Rows({ rows, onOpen }: { rows: HistoryRow[]; onOpen: (r: HistoryRow) => void }) {
  const { c, line, row } = useGrowthInks();
  return <View style={{ gap: 7 }}>{rows.map((r) => <Pressable key={r.id} accessibilityRole="button" onPress={() => { tap(); onOpen(r); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 17, borderWidth: 1, borderColor: line, backgroundColor: row, opacity: pressed ? 0.75 : 1 })}>
    <IconTile name={marks[r.period][0] as 'heart'} tone={marks[r.period][1]} size={33} /><View style={{ flex: 1, gap: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{intentionTitle(intentionRange(r.period, r.start))}</Text><Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 17.5, color: c.muted }}>{r.line}</Text></View><View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={17} color={c.text} /></View></Pressable>)}</View>;
}
/** The latest few saved periods, and every one of them a tap away. Rows are read from the records themselves. */
export function GrowthHistory(p: { kind: 'reflections' | 'intentions'; load: () => Promise<HistoryRow[]>; exclude: string; onOpen: (r: HistoryRow) => void }) { return <SkyColors><History {...p} /></SkyColors>; }
function History({ kind, load: read, exclude, onOpen }: { kind: 'reflections' | 'intentions'; load: () => Promise<HistoryRow[]>; /** The period already on show. */ exclude: string; onOpen: (r: HistoryRow) => void }) {
  const { c, line } = useGrowthInks(), [rows, setRows] = useState<HistoryRow[] | null>(null), [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0), [all, setAll] = useState(false), [only, setOnly] = useState<IntentionPeriod | 'all'>('all');
  useEffect(() => { let live = true; read().then((r) => { if (live) { setRows(r); setFailed(false); } }, () => { if (live) setFailed(true); }); return () => { live = false; }; }, [read, attempt]);
  const others = useMemo(() => rows?.filter((r) => `${r.period}/${r.start}` !== exclude) ?? [], [rows, exclude]), one = kind === 'reflections' ? 'reflection' : 'intention', name = kind === 'reflections' ? 'Your Reflection History' : 'Your Intention History';
  const open = useCallback((r: HistoryRow) => { setAll(false); onOpen(r); }, [onOpen]), kinds = intentionPeriods.filter((p) => rows?.some((r) => r.period === p.id)), listed = (rows ?? []).filter((r) => only === 'all' || r.period === only);
  const years = [...new Set(listed.map((r) => intentionRange(r.period, r.start).end.slice(0, 4)))], quiet = { fontSize: 14, lineHeight: 20.5, color: c.muted };
  return <EdgeCard>
    <GrowthHeading>{name}</GrowthHeading>
    {failed ? <Text accessibilityRole="alert" style={quiet}>Your history couldn’t load. <Text onPress={() => setAttempt((n) => n + 1)} style={{ color: c.link ?? c.primary, textDecorationLine: 'underline' }}>Try again</Text></Text>
      : !rows ? <Text style={quiet}>Turning back the pages…</Text>
      : others.length ? <Rows rows={others.slice(0, 3)} onOpen={open} />
      : <Text style={quiet}>{rows.length ? `This is the only ${one} so far. The next ones gather here.` : kind === 'reflections' ? 'Nothing here yet. Each reflection you write is kept here, ready to reread.' : 'Nothing here yet. Each intention you set is kept here, so you can come back to what mattered.'}</Text>}
    {others.length > 0 ? <Pressable accessibilityRole="button" onPress={() => { tap(); setAll(true); }} style={({ pressed }) => ({ flexDirection: 'row', height: 44, alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: c.surfaceSubtle, opacity: pressed ? 0.7 : 1 })}><Icon name="calendar" size={17} color={c.text} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{kind === 'reflections' ? 'Browse All Reflections' : 'View All Intentions'}</Text></Pressable> : null}
    <MuseModal visible={all} title={name} onClose={() => setAll(false)}>
      {kinds.length > 1 ? <Segmented label="Show" value={only} options={[{ value: 'all' as const, label: 'All' }, ...kinds.map((p) => ({ value: p.id, label: `${p.label}s` }))]} onChange={setOnly} /> : null}
      {years.map((y) => <View key={y} style={{ gap: 7 }}><YearHead year={y} /><Rows rows={listed.filter((r) => intentionRange(r.period, r.start).end.startsWith(y))} onOpen={open} /></View>)}
    </MuseModal>
  </EdgeCard>;
}
function YearHead({ year }: { year: string }) { const { theme } = useTheme(); return <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontSize: 19, color: theme.c.text }}>{year}</Text>; }

/** The row above a page: what's happening, and what you can do. The screen's own Back closes the page (one way back, not two). */
export function EntryBar({ status, children }: { status: string; children: React.ReactNode }) {
  return <SkyColors><Bar status={status}>{children}</Bar></SkyColors>;
}
function Bar({ status, children }: { status: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <Text accessibilityLiveRegion="polite" numberOfLines={1} style={{ flex: 1, fontSize: 12.5, color: theme.c.muted }}>{status}</Text>{children}</View>;
}
export function BarButton({ label, onPress, primary, selected, disabled }: { label: string; onPress: () => void; primary?: boolean; selected?: boolean; disabled?: boolean }) { return <MuseButton height={40} label={label} primary={primary} selected={selected} disabled={disabled} onPress={onPress} style={{ paddingHorizontal: 1 }} textStyle={{ fontSize: 13.5 }} />; }
export function PairLink({ word, label, onPress }: { word: string; label: string; onPress: () => void }) { return <SkyColors><Pair word={word} label={label} onPress={onPress} /></SkyColors>; }
function Pair({ word, label, onPress }: { word: string; label: string; onPress: () => void }) {
  const { c, ground, line } = useGrowthInks();
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 16.5, color: c.muted }}>{word}</Text>
    <Pressable accessibilityRole="link" onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: line, backgroundColor: ground, opacity: pressed ? 0.7 : 1 })}><Text style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 13.8, lineHeight: 18, color: c.text }}>{label}</Text><Icon name="arrow" size={15} color={c.text} /></Pressable></View>;
}
