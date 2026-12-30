import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import Svg, { Circle, Defs, Path, Polygon, RadialGradient, LinearGradient as SvgLG, Stop, Text as SvgText } from 'react-native-svg';
import { glanceRange, glanceTitle, shiftGlance } from '@/lib/insights/glance';
import { canAddItem, guidedPrompts, hasContent, layoutById, layoutsFor, moduleType, periods, seedModules, switchLayout,
  type GuidedPrompt, type LayoutId, type LifeArea, type LifeRating, type ModuleContent, type ModuleType, type ReflectionImage, type ReflectionModule, type ReflectionPeriod } from '@/lib/reflections/model';
import { clearRating, readLifeAreas, readRatings, readReview, saveLifeArea, saveRating, saveReview, type Review } from '@/lib/reflections/persistence';
import { hasIntentions } from '@/lib/intentions/persistence';
import { intentionName, intentionRange } from '@/lib/intentions/periods';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { ChoiceMenu, GradientText, MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { Segmented, tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useBoardImage } from '@native/features/envision/vision/BoardPreview';
import { go } from '@native/features/envision/compass/stories/parts';
import { AddItem, Confirm, IconBtn, Kicker, PageToolbar, Pill, Quiet } from './kit';
import { useFocusEffect } from 'expo-router';
import { previewReviews } from '../weeklyReviews';
import { previewAreas, previewRatings, previewReview } from './preview-data';
import { useAddPhotos } from '@native/features/private-images/useAddPhotos';
import { removePrivateImages } from '@native/features/private-images/pickPrivateImages';

/**
 * Native port of components/planner/reflections/Reflections.tsx (#99, #104, #12 and the Nov 2026 glow-up): a memory
 * book for a week, month or year. One of two layouts per period; every section is the person's own words and
 * pictures; changes save shortly after typing. Level 10 Life ratings are saved on their own, per area and period.
 * Photos upload from the iPhone library (or come from an https link, as on the web), and saved pictures show.
 */
const uid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
const periodKey = 'muse.reflections.period';
const isPeriod = (v: unknown): v is ReflectionPeriod => periods.some((p) => p.id === v);
const fmtShort = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

// Preview keeps every write in memory.
const reviews = previewReviews;
let areasMem: LifeArea[] | null = null;
const ratingsMem = new Map<string, LifeRating[]>();
const api = {
  read: (period: ReflectionPeriod, start: string) => PREVIEW ? Promise.resolve(reviews.has(`${period}/${start}`) ? reviews.get(`${period}/${start}`)! : previewReview(period, start)) : readReview(supabase(), period, start),
  save: async (r: Review) => { if (!PREVIEW) return saveReview(supabase(), r); const out = { ...r, revision: r.revision + 1 }; reviews.set(`${r.period}/${r.start}`, out); return out; },
  areas: async () => PREVIEW ? (areasMem ??= previewAreas()) : readLifeAreas(supabase()),
  ratings: async (period: ReflectionPeriod, start: string) => PREVIEW ? (ratingsMem.get(`${period}/${start}`) ?? previewRatings(period, start, areasMem ??= previewAreas())) : readRatings(supabase(), period, start),
  saveRating: async (period: ReflectionPeriod, start: string, end: string, r: LifeRating) => {
    if (!PREVIEW) return saveRating(supabase(), period, start, end, r);
    const out = { ...r, id: r.id ?? uid(), revision: r.revision + 1 }, key = `${period}/${start}`, list = ratingsMem.get(key) ?? previewRatings(period, start, areasMem ??= previewAreas());
    ratingsMem.set(key, [...list.filter((x) => x.areaId !== r.areaId), out]); return out;
  },
  clearRating: async (period: ReflectionPeriod, start: string, id: string) => { if (!PREVIEW) return clearRating(supabase(), id); const key = `${period}/${start}`; ratingsMem.set(key, (ratingsMem.get(key) ?? []).filter((x) => x.id !== id)); },
  saveArea: async (a: LifeArea) => { if (!PREVIEW) return saveLifeArea(supabase(), a); const out = { ...a, revision: a.revision + 1 }; areasMem = (areasMem ?? []).map((x) => x.id === a.id ? out : x); return out; },
};

export function Reflections({ date, today, onDate, requestedPeriod }: { date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null }) {
  const [period, setPeriodState] = useState<ReflectionPeriod>(isPeriod(requestedPeriod) ? requestedPeriod : 'week');
  // #117: a link's period (from Intentions) wins; otherwise the last period used on this device.
  useEffect(() => { if (isPeriod(requestedPeriod)) { setPeriodState(requestedPeriod); void AsyncStorage.setItem(periodKey, requestedPeriod); return; } void AsyncStorage.getItem(periodKey).then((v) => { if (isPeriod(v)) setPeriodState(v); }); }, [requestedPeriod]);
  const setPeriod = (p: ReflectionPeriod) => { setPeriodState(p); void AsyncStorage.setItem(periodKey, p).catch(() => undefined); };
  const anchor = date || today, range = useMemo(() => glanceRange(period, anchor), [period, anchor]);
  return <View style={{ gap: 12 }}>
    <PageToolbar title={glanceTitle(range)} date={anchor} onDate={onDate} periods={periods} period={period} onPeriod={setPeriod} noun={period} todayLabel="Today"
      onStep={(by) => onDate(shiftGlance(period, anchor, by))} onToday={() => onDate(today)} />
    <PeriodBook key={`${period}/${range.start}`} period={period} start={range.start} end={range.end} today={today} />
    <IntentionsLink period={period} start={range.start} />
  </View>;
}

/** #117: the same period's Intentions (the "before" to this "after"). Neither page needs the other to exist. */
function IntentionsLink({ period, start }: { period: ReflectionPeriod; start: string }) {
  const { theme } = useTheme();
  const [exists, setExists] = useState<boolean | null>(null);
  useEffect(() => { if (PREVIEW) { setExists(period === 'month'); return; } let live = true; hasIntentions(supabase(), period, start).then((v) => { if (live) setExists(v); }).catch(() => { if (live) setExists(null); }); return () => { live = false; }; }, [period, start]);
  const name = intentionName(intentionRange(period, start));
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
    <Quiet>Before</Quiet>
    <Pill onPress={() => go(`/envision?view=intentions&period=${period}&date=${start}`)}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.text }}>{exists ? `See your intentions for ${name}` : `Set intentions for ${name}`}</Text><Icon name="arrow" size={14} color={theme.c.text} />
    </Pill>
  </View>;
}

/** One period's page. Keyed by period and start, so moving to another period starts fresh. */
function PeriodBook({ period, start: periodStart, end, today }: { period: ReflectionPeriod; start: string; end: string; today: string }) {
  const [review, setReview] = useState<Review | null | undefined>(undefined), [error, setError] = useState(''), [status, setStatus] = useState('');
  const [editing, setEditing] = useState(false);
  const saved = useRef<Review | null>(null), pending = useRef<Review | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => { let live = true;
    api.read(period, periodStart).then((r) => { if (live) { saved.current = r; setReview(r); } }).catch((e) => { if (live) { setReview(null); setError(e instanceof Error ? e.message : 'Reflections couldn’t load.'); } });
    return () => { live = false; }; }, [period, periodStart]);
  // Coming back to an open page: pick up what a Space's Weekly highlights wrote meanwhile, unless something here is still unsaved.
  const looked = useRef(false);
  useFocusEffect(useCallback(() => { if (!looked.current) { looked.current = true; return; } let live = true; void queue.current.then(() => api.read(period, periodStart)).then((r) => { if (live && r && !timer.current && !pending.current && r.revision > (saved.current?.revision ?? -1)) { saved.current = r; setReview(r); } }).catch(() => undefined); return () => { live = false; }; }, [period, periodStart]));

  const persist = useCallback((next: Review) => { queue.current = queue.current.then(async () => { setStatus('Saving…');
    try { const out = await api.save({ ...next, revision: saved.current?.revision ?? 0 }); saved.current = out; setReview((c) => c && c.id === out.id ? { ...c, revision: out.revision } : c); setStatus('Saved'); }
    catch (e) { setStatus(''); setError(e instanceof Error ? e.message : 'That didn’t save. Your words are still here.'); } }); }, []);
  /** Every change shows at once and saves shortly after, in order, against the last saved revision. */
  const change = useCallback((fn: (r: Review) => Review, delay = 700) => {
    setReview((cur) => { if (!cur) return cur; const next = fn(cur); pending.current = next; if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { timer.current = null; pending.current = null; persist(next); }, delay);
      return next; });
  }, [persist]);
  /** Save: what was just typed goes now (not after the pause), and the page returns to reading. */
  const saveNow = useCallback(() => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } if (pending.current) { const next = pending.current; pending.current = null; persist(next); } }, [persist]);
  useEffect(() => () => saveNow(), [saveNow]);

  async function start(layout: LayoutId) {
    const r: Review = { id: uid(), period, start: periodStart, end, layout, modules: seedModules(layout, uid), status: 'draft', title: '', revision: 0 };
    setReview(r); setEditing(true); setStatus('Saving…');
    try { const out = await api.save(r); saved.current = out; setReview(out); setStatus('Saved'); } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t save.'); }
  }
  return <>
    {error ? <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Text style={{ flexShrink: 1, fontSize: 13.5 }}>{error}</Text><Pill label="Dismiss" onPress={() => setError('')} /></View> : null}
    {review === undefined ? <Quiet>Opening your memory book…</Quiet>
      : review === null ? <LayoutPicker period={period} future={periodStart > today} onPick={(id) => void start(id)} />
      : <ReviewBook review={review} editing={editing} setEditing={setEditing} saveNow={saveNow} status={status} change={change} />}
  </>;
}

// ---------- Choosing a layout ----------
/** .muse-reflections-mini: a six-column sketch of the layout's sections, tinted in the theme's three accents. */
function LayoutPreview({ id }: { id: LayoutId }) {
  const { theme } = useTheme();
  const c = theme.c, l = layoutById(id)!, span = { full: 6, wide: 4, half: 3, third: 2 } as const;
  const tint = (i: number) => mixColor(i % 3 === 1 ? c.secondary : i % 3 === 2 ? c.pop ?? c.primary : c.primary, 0.22);
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, padding: 10, borderRadius: 14, minHeight: 120, alignContent: 'flex-start', backgroundColor: c.surfaceSubtle }}>
    {l.seeds.map((s, i) => { const n = span[s.size ?? moduleType(s.type).size]; return <View key={i} style={{ width: `${(n / 6) * 100 - (n === 6 ? 0 : 2.2)}%`, minHeight: 30, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: tint(i + 1) }}><Text style={{ fontSize: 14 }}>{moduleType(s.type).emoji}</Text></View>; })}
  </View>;
}
function LayoutPicker({ period, future, onPick, current, onCancel }: { period: ReflectionPeriod; future?: boolean; onPick: (id: LayoutId) => void; current?: string; onCancel?: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 16, padding: 18, borderRadius: 26, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
    {!current && <View style={{ gap: 4 }}><Kicker>A fresh page</Kicker>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 24, lineHeight: 29, color: c.text }}>How would you like to remember this {period}?</Text>
      <Quiet>{future ? 'This hasn’t happened yet, but you can set up the page now.' : 'Pick a starting layout. Each layout is a short, set page: three favorites, three wins and a few reflections.'}</Quiet></View>}
    {layoutsFor(period).map((l) => { const on = current === l.id; return <Pressable key={l.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPick(l.id); }}
      style={({ pressed }) => ({ borderRadius: 22, padding: on || pressed ? 1.5 : 1, overflow: 'hidden', backgroundColor: c.border })}>
      {({ pressed }) => <>
        {(on || pressed) && <CssGradient css={`linear-gradient(135deg, ${c.primary}, ${c.pop ?? c.secondary})`} style={{ position: 'absolute', inset: 0 }} />}
        <View style={{ gap: 8, padding: 15, borderRadius: 21, backgroundColor: c.surfaceSubtle }}>
          <LayoutPreview id={l.id} />
          <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18.5, color: c.text }}>{l.name}</Text>
          <Text style={{ fontSize: 14, color: c.muted }}>{l.tagline}</Text>
          <Text style={{ fontSize: 12, lineHeight: 17, color: c.muted }}>{l.seeds.map((s) => s.title ?? moduleType(s.type).defaultTitle).join(' · ')}</Text>
        </View>
      </>}
    </Pressable>; })}
    {onCancel && <Pill label="Keep my current layout" onPress={onCancel} />}
  </View>;
}

// ---------- The review ----------
type Change = (fn: (r: Review) => Review, delay?: number) => void;
function ReviewBook({ review, editing, setEditing, saveNow, status, change }: { review: Review; editing: boolean; setEditing: (v: boolean) => void; saveNow: () => void; status: string; change: Change }) {
  const { theme } = useTheme();
  const c = theme.c, { width } = useWindowDimensions();
  const layout = layoutById(review.layout), [switching, setSwitching] = useState<null | 'pick' | LayoutId>(null);
  const setModules = (fn: (m: ReflectionModule[]) => ReflectionModule[], delay?: number) => change((r) => ({ ...r, modules: fn(r.modules) }), delay);
  const visible = review.modules.filter((m) => editing || (!m.hidden && (hasContent(m) || m.type === 'level10')));
  const plan = switching && switching !== 'pick' ? switchLayout(review.modules, switching, uid) : null;
  const two = width >= 820;
  return <View style={{ gap: 16, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><ReviewId.Provider value={review.id}>
    <View style={{ gap: 12, paddingBottom: 16, borderBottomWidth: 1, borderColor: c.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: mixColor(c.primary, 0.55, c.text) }}>{layout?.name ?? 'Reflection'}</Text><MuseStar size={14} />
        {review.status === 'complete' && <View style={{ marginLeft: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: mixColor(c.success ?? c.secondary, 0.2) }}><Text style={{ fontSize: 11.5, color: c.text }}>✓ Complete</Text></View>}
      </View>
      {editing ? <TextInput accessibilityLabel="Title for this reflection" maxLength={120} value={review.title} placeholder="Give this chapter a name…" placeholderTextColor={c.muted} onChangeText={(t) => change((r) => ({ ...r, title: t }))}
          style={{ fontFamily: fonts.editorialItalic, fontSize: 26, color: c.text, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: c.border, paddingVertical: 2 }} />
        : <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 28, lineHeight: 32, color: c.text }}>{review.title || (review.period === 'week' ? 'A week to remember' : review.period === 'month' ? 'This month, remembered' : 'My year')}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {status ? <Quiet>{status}</Quiet> : null}
        {editing && <Pill label="Change layout" onPress={() => setSwitching('pick')} />}
        <Pill label={review.status === 'complete' ? 'Reopen as draft' : '✓ Mark complete'} onPress={() => change((r) => ({ ...r, status: r.status === 'complete' ? 'draft' : 'complete' }), 0)} />
        <MuseButton primary height={36} label={editing ? 'Save' : '✎ Edit'} onPress={() => { if (editing) saveNow(); setEditing(!editing); }} style={{ paddingHorizontal: 14, marginLeft: 'auto' }} />
      </View>
    </View>

    {switching === 'pick' && <LayoutPicker period={review.period} current={review.layout} onPick={(id) => id === review.layout ? setSwitching(null) : setSwitching(id)} onCancel={() => setSwitching(null)} />}
    {plan && switching && switching !== 'pick' && <Confirm title={`Switch to ${layoutById(switching)!.name}?`} actions={[{ label: 'Switch layout', onPress: () => { change((r) => ({ ...r, layout: switching, modules: plan.modules }), 0); setSwitching(null); } }, { label: 'Cancel', onPress: () => setSwitching(null) }]}>
      {`Nothing you wrote is removed.${plan.merged > 0 ? `\n• ${plan.merged} ${plan.merged === 1 ? 'section moves' : 'sections move'} into matching sections of the new layout.` : ''}${plan.carried.length ? `\n• Kept after the new sections: ${plan.carried.join(', ')}.` : ''}\n• Empty sections from the old layout are replaced. Level 10 Life ratings are always kept.`}
    </Confirm>}

    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
      {visible.map((m) => { const full = !two || m.size === 'full' || m.type === 'level10' || m.type === 'writing';
        return <View key={m.id} style={{ width: full ? '100%' : '48.5%', flexGrow: full ? 0 : 1 }}>
          <ModuleFrame module={m} editing={editing} onChange={(next, delay) => setModules((list) => list.map((x) => x.id === m.id ? next : x), delay)}>
            <ModuleBody module={m} editing={editing} review={review} onChange={(content, delay) => setModules((list) => list.map((x) => x.id === m.id ? { ...x, content } as ReflectionModule : x), delay)} />
          </ModuleFrame>
        </View>; })}
      {!editing && visible.length === 0 && <View style={{ width: '100%', alignItems: 'center', gap: 10, paddingVertical: 36 }}><MuseStar size={20} />
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 19, color: c.text, textAlign: 'center' }}>This page is waiting for its first memory.</Text>
        <MuseButton primary height={38} label="Start writing" onPress={() => setEditing(true)} style={{ paddingHorizontal: 14 }} /></View>}
    </View>
  </ReviewId.Provider></View>;
}

/** #12: a gentle line for a section that's still empty while editing — an invitation, not a blank box. */
const invitations: Partial<Record<ModuleType, string>> = {
  memories: 'A dinner, a walk, a laugh — the little stories worth keeping.',
  highlights: 'Big or small, every win counts. Name a few.',
  favorites: 'The finds you’d tell a friend about.',
  photos: 'A few pictures that hold this chapter.',
  music: 'The songs that played on repeat.',
  books: 'What you read, and what stayed with you.',
  watching: 'The movies and shows you loved (or couldn’t stop talking about).',
};
const isEmptyContent = (m: ReflectionModule) => m.type !== 'level10' && m.type !== 'guided' && m.type !== 'writing' && !hasContent(m);
/** Guided reflections each get their own tile, so a page of them never reads as one repeated icon. */
const guidedMarks: Record<string, [string, number]> = { gratitude: ['heart', 2], growth: ['seedling', 1], lessons: ['lightbulb', 4], intentions: ['compass', 6], challenges: ['summit', 8], happy: ['smile', 3], custom: ['quill', 7] };
/** --module-ink per section kind (the glow-up's final mapping). */
const inkTone: Partial<Record<ModuleType, number>> = { photos: 2, music: 6, books: 4, watching: 7, memories: 3, favorites: 5, highlights: 8, guided: 2, writing: 3, level10: 1 };

function useChart() { const { theme } = useTheme(); const chart = theme.c as unknown as Record<string, string>; return (n: number) => chart[`chart${n}`] ?? theme.c.primary; }

/**
 * .muse-reflections-module after round 3: frosted card with an aura in the section's tone, a 3px ink bar along the
 * top, the shared heading (gradient tile, editorial title, a fine gradient rule) and a drawn object in the corner.
 */
function ModuleFrame({ module: m, editing, onChange, children }: { module: ReflectionModule; editing: boolean; onChange: (m: ReflectionModule, delay?: number) => void; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, chart = useChart();
  const meta = moduleType(m.type), prompt = m.type === 'guided' ? (m.content as ModuleContent['guided']).prompt : undefined, [glyph, tone] = (prompt && guidedMarks[prompt]) || [meta.glyph, meta.tone];
  const ink = chart(prompt === 'challenges' ? 6 : inkTone[m.type] ?? 1), aura = chart(tone);
  const invite = editing && isEmptyContent(m) ? invitations[m.type] : undefined;
  return <View accessibilityLabel={m.title} style={{ borderRadius: 20, borderWidth: 1, borderStyle: m.hidden ? 'dashed' : 'solid', borderColor: c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden', opacity: m.hidden ? 0.55 : 1,
    shadowColor: ink, shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 12 } }}>
    <CssGradient css={`radial-gradient(circle at 100% 0%, ${mixColor(aura, 0.13)}, transparent 62%), radial-gradient(circle at 0% 0%, ${mixColor(aura, 0.07)}, transparent 70%)${invite ? `, radial-gradient(circle at 100% 0%, ${mixColor(ink, 0.14)}, transparent 60%)` : ''}`} style={{ position: 'absolute', inset: 0 }} />
    <CssGradient css={`linear-gradient(90deg, ${ink}, ${mixColor(c.secondary, 0.7)}, transparent)`} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 3 }} />
    {/* The web draws a polaroid, vinyl, envelope… behind each module; on iPhone they sat on top of the content, so Stephanie asked for them out (Dec 7). */}
    <View style={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, marginBottom: 6 }}>
        <IconTile name={glyph as 'heart'} size={34} glyph={17} tone={tone as 1} />
        {editing ? <TextInput accessibilityLabel="Section title" maxLength={60} value={m.title} onChangeText={(t) => onChange({ ...m, title: t })}
            style={{ flex: 1, fontFamily: fonts.editorialNumeric ?? fonts.editorial, fontSize: 20, color: c.text, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: mixColor(ink, 0.45, c.border), paddingVertical: 2 }} />
          : <Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 20, lineHeight: 24, color: c.text }}>{m.title}</Text>}
        <CssGradient css={`linear-gradient(90deg, ${mixColor(aura, 0.7)}, ${mixColor(c.border, 0.8)} 40%, transparent)`} style={{ position: 'absolute', left: 0, right: 0, bottom: -8, height: 1 }} />
      </View>
      {invite ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 23, color: mixColor(ink, 0.3, c.muted) }}>{invite}</Text> : null}
      <InkContext.Provider value={ink}>{children}</InkContext.Provider>
    </View>
  </View>;
}
const InkContext = React.createContext('#8050cf');

/** The glow-up's drawn objects, bottom-right, decoration only: a polaroid, a vinyl, book spines, a film strip, a note card, a star. */
function Drawn({ type, ink }: { type: ModuleType; ink: string }) {
  const { theme } = useTheme();
  const c = theme.c, chart = useChart(), spin = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (type !== 'music') return; let live = true; void AccessibilityInfo.isReduceMotionEnabled().then((r) => { if (live && !r) Animated.timing(spin, { toValue: 2, duration: 28000, easing: Easing.linear, useNativeDriver: true }).start(); }); return () => { live = false; }; }, [type, spin]);
  const at = { position: 'absolute' as const, right: 22, bottom: 18, opacity: 0.9 };
  switch (type) {
    case 'photos': return <View pointerEvents="none" style={[at, { width: 78, height: 90, transform: [{ rotate: '8deg' }] }]}>
      <View style={{ position: 'absolute', left: -14, top: 6, width: 78, height: 90, borderRadius: 4, backgroundColor: '#f3efe6', borderWidth: 1, borderColor: 'rgba(0,0,0,.08)' }} />
      <View style={{ width: 78, height: 90, borderRadius: 4, backgroundColor: '#fbf8f2', padding: 8, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 10 } }}>
        <CssGradient css={`linear-gradient(160deg, ${mixColor(ink, 0.6, '#7ad0ff')}, ${mixColor(ink, 0.4, '#ffb36b')})`} style={{ width: 62, height: 58 }} />
      </View></View>;
    case 'music': return <Animated.View pointerEvents="none" style={[at, { width: 86, height: 86, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}>
      <Svg width={86} height={86}>{Array.from({ length: 14 }, (_, i) => <Circle key={i} cx={43} cy={43} r={43 - i * 1.6} fill={i % 2 ? '#1b1922' : '#14121a'} />)}
        <Circle cx={43} cy={43} r={22.4} fill={ink} /><Circle cx={43} cy={43} r={6} fill={c.surface} /></Svg></Animated.View>;
    case 'books': return <View pointerEvents="none" style={[at, { width: 84, height: 80, opacity: 0.85 }, Platform.OS === 'ios' ? { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 10 } } : { filter: 'drop-shadow(0 10px 14px rgba(0,0,0,.35))' } as never]}>
      {[[0, 10, 16, 70, ink], [19, 0, 18, 80, chart(1)], [40, 16, 14, 64, chart(6)], [57, 6, 17, 74, chart(2)]].map(([x, y, w, h, col], i) => <View key={i} style={{ position: 'absolute', left: x as number, top: y as number, width: w as number, height: h as number, borderRadius: 3, backgroundColor: col as string }} />)}</View>;
    case 'watching': return <View pointerEvents="none" style={[at, { width: 110, height: 60, borderRadius: 6, overflow: 'hidden', backgroundColor: '#1b1720', transform: [{ rotate: '-10deg' }] }]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 16, height: 28, flexDirection: 'row' }}>{[mixColor(ink, 0.7, '#1b1720'), mixColor(c.secondary, 0.6, '#1b1720'), mixColor(ink, 0.5, '#1b1720')].map((col, i) => <View key={i} style={{ flex: 1, backgroundColor: col, marginHorizontal: 1 }} />)}</View>
      {[4, 48].map((y) => <View key={y} style={{ position: 'absolute', top: y, left: 0, right: 0, height: 8, flexDirection: 'row', gap: 6, paddingLeft: 6 }}>{Array.from({ length: 9 }, (_, i) => <View key={i} style={{ width: 6, height: 8, backgroundColor: c.surface }} />)}</View>)}</View>;
    case 'memories': return <View pointerEvents="none" style={[at, { width: 96, height: 64, borderRadius: 6, backgroundColor: '#fbf6ee', transform: [{ rotate: '-6deg' }], shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 11, shadowOffset: { width: 0, height: 10 } }]}>
      <View style={{ position: 'absolute', left: 70, top: 8, width: 18, height: 22, backgroundColor: ink }} />
      {[0, 1, 2].map((i) => <View key={i} style={{ position: 'absolute', left: 8, top: 39 + i * 10, width: 50, height: 1, backgroundColor: mixColor(ink, 0.35) }} />)}</View>;
    case 'favorites': case 'highlights': return <View pointerEvents="none" style={[at, Platform.OS === 'ios' ? { shadowColor: ink, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } } : { filter: `drop-shadow(0 0 10px ${ink})` } as never]}>
      <Svg width={64} height={64}><Defs><SvgLG id={`dr${type}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={mixColor(ink, 0.6, '#ffffff')} /><Stop offset="1" stopColor={ink} /></SvgLG></Defs>
        <Polygon points="32,0 39,25 64,32 39,39 32,64 25,39 0,32 25,25" fill={`url(#dr${type})`} /></Svg></View>;
    default: return null;
  }
}

// ---------- Images ----------
function Picture({ image, style }: { image?: ReflectionImage; style: object }) {
  const { theme } = useTheme();
  const signed = useBoardImage(image && 'thumbnailPath' in image ? image.thumbnailPath : undefined), [failed, setFailed] = useState(false);
  if (!image) return null;
  const url = 'url' in image ? image.url : signed;
  if (failed || url === null) return <View style={[style, { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.c.surfaceSubtle }]}><Text style={{ fontSize: 11.5, color: theme.c.muted }}>Image unavailable</Text></View>;
  if (!url) return <View style={[style, { backgroundColor: theme.c.surfaceSubtle }]} />;
  return <Image source={{ uri: url }} accessibilityLabel={image.alt} contentFit="cover" onError={() => setFailed(true)} style={style} />;
}
/** Web ImageField: "＋ Photo" uploads from the library (stored under the review, as the web does), or paste an https link. */
const ReviewId = React.createContext('');
function ImageField({ label, image, onChange }: { label: string; image?: ReflectionImage; onChange: (img?: ReflectionImage) => void }) {
  const [url, setUrl] = useState(''), [error, setError] = useState(''), row = React.useContext(InRow), reviewId = React.useContext(ReviewId);
  const photos = useAddPhotos(reviewId);
  if (image) return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Picture image={image} style={{ width: 56, height: 56, borderRadius: 10 }} /><Pill label={`Remove ${label.toLowerCase()}`} onPress={() => { if (!('url' in image)) void removePrivateImages([image]); onChange(undefined); }} /></View>;
  const add = () => { if (/^https:\/\/\S+$/.test(url)) { onChange({ id: uid(), url, alt: '' }); setUrl(''); setError(''); } else setError('Use an https link.'); };
  const upload = () => void photos.pick(1).then(([img]) => { if (img) onChange({ id: img.id, path: img.path, thumbnailPath: img.thumbnailPath, alt: img.alt, width: img.width, height: img.height }); });
  return <View style={{ gap: 6, ...(row ? { flexGrow: 1, flexBasis: 200 } : null) }}><InRow.Provider value={false}>
    {reviewId ? <View style={{ alignSelf: 'flex-start' }}><Pill label={photos.busy ? 'Uploading…' : `＋ ${label}`} onPress={upload} /></View> : null}
    <Field label={`${label} link (https)`} placeholder="or paste an https image link" value={url} onChange={setUrl} onSubmit={add} small />
    {error || photos.error ? <Text accessibilityRole="alert" style={{ fontSize: 12.5 }}>{error || photos.error}</Text> : null}
  </InRow.Provider></View>;
}

// ---------- Module bodies ----------
type Body = { module: ReflectionModule; editing: boolean; review: Review; onChange: (c: ModuleContent[ModuleType], delay?: number) => void };
function Stars({ value, onChange, label }: { value?: number; onChange?: (v?: number) => void; label: string }) {
  const { theme } = useTheme();
  const gold = useChart()(4), off = mixColor(theme.c.muted, 0.42);
  if (!onChange) return value ? <Text accessibilityLabel={`${label}: ${value} of 5`} style={{ fontSize: 15, letterSpacing: 1, color: gold }}>{'★'.repeat(value)}<Text style={{ color: off }}>{'★'.repeat(5 - value)}</Text></Text> : null;
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 2 }}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} of 5`} accessibilityState={{ selected: !!value && n <= value }} hitSlop={3} onPress={() => { tap(); onChange(value === n ? undefined : n); }}>
    <Text style={{ fontSize: 21, color: value && n <= value ? gold : off }}>★</Text></Pressable>)}</View>;
}
function Field({ label, value, onChange, multiline, placeholder, max = 200, onSubmit, small, longform }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; placeholder?: string; max?: number; onSubmit?: () => void; small?: boolean; longform?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, row = React.useContext(InRow);
  return <TextInput accessibilityLabel={label} placeholder={placeholder ?? label} placeholderTextColor={c.muted} maxLength={max} value={value} onChangeText={onChange} multiline={multiline || longform} onSubmitEditing={onSubmit}
    style={{ ...(row ? { flexGrow: 1, flexShrink: 1, flexBasis: 110 } : null), minWidth: 0, minHeight: longform ? 180 : multiline ? 76 : small ? 34 : 40, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle,
      fontFamily: longform ? fonts.editorial : fonts.ui, fontSize: longform ? 16.5 : small ? 13 : 15, lineHeight: longform ? 26 : multiline ? 22 : undefined, color: c.text, textAlignVertical: multiline || longform ? 'top' : 'center' }} />;
}
function itemsOps<T extends { id: string }>(items: T[], set: (items: T[], delay?: number) => void) {
  return { update: (id: string, patch: Partial<T>) => set(items.map((i) => i.id === id ? { ...i, ...patch } : i)), remove: (id: string) => set(items.filter((i) => i.id !== id), 0), add: (item: T) => set([...items, item], 0) };
}
const Remove = ({ onPress, label }: { onPress: () => void; label: string }) => <IconBtn label={label} glyph="×" onPress={onPress} />;
/** .muse-reflections-additem inside a section: ringed in the section's ink. */
function Add({ onPress, children }: { onPress: () => void; children: string }) {
  const ink = React.useContext(InkContext);
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={{ alignSelf: 'flex-start', borderRadius: 999, padding: 1.5, overflow: 'hidden' }}>
    <CssGradient css={`linear-gradient(110deg, ${ink}, ${theme.c.secondary})`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 31, paddingHorizontal: 13, borderRadius: 999, backgroundColor: theme.c.surface }}>
      <Icon name="plus" size={14} color={mixColor(ink, 0.65, theme.c.text)} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: mixColor(ink, 0.65, theme.c.text) }}>{children}</Text>
    </View>
  </Pressable>;
}
const Nothing = ({ children }: { children: React.ReactNode }) => <Quiet>{children}</Quiet>;
function EditItem({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ gap: 8, padding: 12, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, backgroundColor: mixColor(theme.c.surfaceControl ?? theme.c.surfaceSubtle, 0.6) }}>{children}</View>;
}
/** .muse-reflections-row: fields share a wrapping row (flex: 1 1 180px); outside a row they simply fill the width. */
const InRow = React.createContext(false);
const Row = ({ children }: { children: React.ReactNode }) => <InRow.Provider value><View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{children}</View></InRow.Provider>;
const quietBg = (c: { background: string }) => mixColor(c.background, 0.4);

function ModuleBody(p: Body) {
  switch (p.module.type) {
    case 'memories': return <Memories {...p} />;
    case 'photos': return <Photos {...p} />;
    case 'music': return <Music {...p} />;
    case 'books': case 'watching': return <Shelf {...p} />;
    case 'favorites': return <Favorites {...p} />;
    case 'highlights': return <Highlights {...p} />;
    case 'guided': return <Guided {...p} />;
    case 'writing': return <Writing {...p} />;
    case 'level10': return <Level10 review={p.review} editing={p.editing} />;
  }
}

function Memories({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const c = theme.c, pop = c.pop ?? c.primary;
  const v = module.content as ModuleContent['memories'], ops = itemsOps(v.items, (items, d) => onChange({ items }, d));
  if (!editing) return v.items.length ? <View style={{ gap: 14, paddingRight: 0 }}>{v.items.map((m) => <View key={m.id} style={{ gap: 10, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: quietBg(c) }}>
    {m.photos.length > 0 && <View style={{ flexDirection: 'row', gap: 6 }}>{m.photos.slice(0, 3).map((ph) => <Picture key={ph.id} image={ph} style={{ flex: 1, aspectRatio: 1, borderRadius: 12, borderWidth: 5, borderColor: '#fff' }} />)}</View>}
    <View style={{ gap: 4 }}>
      {m.date ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1.2, textTransform: 'uppercase', color: pop }}>{fmtShort(m.date)}</Text> : null}
      {m.title ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 19, color: c.text }}>{m.title}</Text> : null}
      {m.text ? <Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{m.text}</Text> : null}
      {m.caption ? <Text style={{ fontSize: 13, color: c.muted }}>{m.caption}</Text> : null}
    </View></View>)}</View> : <Nothing>No memories yet.</Nothing>;
  return <View style={{ gap: 10 }}>{v.items.map((m) => <EditItem key={m.id}>
    <Row><Field label="Memory title" value={m.title} onChange={(title) => ops.update(m.id, { title })} /><Remove label={`Remove ${m.title || 'memory'}`} onPress={() => ops.remove(m.id)} /></Row>
    <DateField label="Date (optional)" optional value={m.date} onChange={(d) => ops.update(m.id, { date: d || undefined })} />
    <Field label="What happened" multiline max={4000} value={m.text} onChange={(text) => ops.update(m.id, { text })} placeholder="Tell the little story…" />
    <Row>{m.photos.map((ph) => <View key={ph.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Picture image={ph} style={{ width: 72, height: 72, borderRadius: 10 }} /><Remove label="Remove photo" onPress={() => ops.update(m.id, { photos: m.photos.filter((x) => x.id !== ph.id) })} /></View>)}
      {m.photos.length < 8 && <ImageField label="Photo" onChange={(img) => img && ops.update(m.id, { photos: [...m.photos, img] })} />}</Row>
    <Field label="Caption (optional)" value={m.caption} onChange={(caption) => ops.update(m.id, { caption })} />
  </EditItem>)}{canAddItem('memories', v.items.length) && <Add onPress={() => ops.add({ id: uid(), title: '', text: '', caption: '', photos: [] })}>Add a memory</Add>}</View>;
}

function Photos({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const v = module.content as ModuleContent['photos'], set = (items: typeof v.items, d?: number) => onChange({ ...v, items }, d), ops = itemsOps(v.items, set);
  const cols = v.variant === 'single' ? 1 : 2;
  if (!editing) return v.items.some((i) => i.photo) ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{v.items.filter((i) => i.photo).map((i) => <View key={i.id} style={{ width: cols === 1 ? '100%' : '48.4%', gap: 6 }}>
    <Picture image={i.photo} style={{ width: '100%', aspectRatio: cols === 1 ? 16 / 10 : 4 / 3, borderRadius: 14 }} />
    {i.caption ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 14.5, color: theme.c.muted }}>{i.caption}</Text> : null}</View>)}</View> : <Nothing>No photos yet.</Nothing>;
  return <View style={{ gap: 10 }}>
    <Segmented value={v.variant} onChange={(variant) => onChange({ ...v, variant }, 0)} options={[{ value: 'single', label: 'Single' }, { value: 'pair', label: 'Pair' }, { value: 'gallery', label: 'Gallery' }]} />
    {v.items.map((i) => <EditItem key={i.id}>{i.photo ? <Picture image={i.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12 }} /> : <ImageField label="Photo" onChange={(photo) => ops.update(i.id, { photo })} />}
      <Row><Field label="Caption" value={i.caption} onChange={(caption) => ops.update(i.id, { caption })} /><Remove label="Remove photo" onPress={() => ops.remove(i.id)} /></Row></EditItem>)}
    {canAddItem('photos', v.items.length) && <Add onPress={() => ops.add({ id: uid(), caption: '' })}>Add a photo</Add>}</View>;
}

function Music({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const c = theme.c;
  const v = module.content as ModuleContent['music'], ops = itemsOps(v.items, (items, d) => onChange({ items }, d));
  if (!editing) return v.items.length ? <View style={{ gap: 10 }}>{v.items.map((s, i) => { const hue = `hsla(${(i * 47) % 360}, 70%, 60%, 0.18)`, wave = `hsl(${(i * 47) % 360}, 70%, 65%)`;
    return <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: quietBg(c), overflow: 'hidden' }}>
      <View style={{ position: 'absolute', inset: 0, backgroundColor: hue, opacity: 0.9 }} />
      <View style={{ width: 64, height: 64, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {s.art ? <Picture image={s.art} style={{ width: 64, height: 64 }} /> : <><CssGradient css={`linear-gradient(135deg, ${c.primary}, ${c.pop ?? c.secondary})`} style={{ position: 'absolute', inset: 0 }} /><Text style={{ fontSize: 26, color: '#fff' }}>♪</Text></>}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 16, color: c.text }}>{s.title || 'Untitled song'}</Text>
        {s.artist ? <Text style={{ fontSize: 13.5, color: c.muted }}>{s.artist}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 3, height: 6, maxWidth: 160, opacity: 0.6, overflow: 'hidden' }}>{Array.from({ length: 27 }, (_, k) => <View key={k} style={{ width: 3, height: 6, borderRadius: 2, backgroundColor: wave }} />)}</View>
        {s.note ? <Text style={{ marginTop: 2, fontSize: 13.5, lineHeight: 19, color: c.text }}>{s.note}</Text> : null}
        {s.link ? <View style={{ marginTop: 4 }}><Pill label="Listen elsewhere ↗" onPress={() => void Linking.openURL(s.link!)} /></View> : null}
      </View>
    </View>; })}</View> : <Nothing>No songs yet.</Nothing>;
  return <View style={{ gap: 10 }}>{v.items.map((s) => <EditItem key={s.id}>
    <Row><Field label="Song" value={s.title} onChange={(title) => ops.update(s.id, { title })} /><Field label="Artist" value={s.artist} onChange={(artist) => ops.update(s.id, { artist })} /><Remove label={`Remove ${s.title || 'song'}`} onPress={() => ops.remove(s.id)} /></Row>
    <Field label="Why it was on repeat (optional)" value={s.note} onChange={(note) => ops.update(s.id, { note })} max={600} />
    <Row><Field label="Link (optional, https)" value={s.link ?? ''} onChange={(t) => ops.update(s.id, { link: /^https:\/\/\S+$/.test(t) ? t : t ? s.link : undefined })} />
      <ImageField label="Artwork" image={s.art} onChange={(art) => ops.update(s.id, { art })} /></Row>
  </EditItem>)}{canAddItem('music', v.items.length) && <Add onPress={() => ops.add({ id: uid(), title: '', artist: '', note: '' })}>Add a song</Add>}</View>;
}

function Shelf({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const c = theme.c, books = module.type === 'books';
  type Item = ModuleContent['books']['items'][number] & ModuleContent['watching']['items'][number];
  const items = (module.content as { items: Item[] }).items, ops = itemsOps(items, (next, d) => onChange({ items: next } as never, d));
  const imageOf = (i: Item) => books ? i.cover : i.poster;
  if (!editing) return items.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>{items.map((i) => <View key={i.id} style={{ width: '29.5%', gap: 4 }}>
    <View style={{ aspectRatio: 2 / 3, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }}>
      {imageOf(i) ? <Picture image={imageOf(i)} style={{ width: '100%', height: '100%' }} /> : <><CssGradient css={`linear-gradient(135deg, ${c.primary}, ${c.pop ?? c.secondary})`} style={{ position: 'absolute', inset: 0 }} /><Text style={{ fontSize: 30 }}>{books ? '📖' : i.kind === 'show' ? '📺' : '🎬'}</Text></>}
    </View>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, lineHeight: 17.5, color: c.text }}>{i.title || 'Untitled'}</Text>
    {books ? (i.author ? <Text style={{ fontSize: 12.5, color: c.muted }}>{i.author}</Text> : null) : <Text style={{ fontSize: 12.5, color: c.muted }}>{i.kind === 'show' ? 'Show' : 'Movie'}</Text>}
    <Stars value={i.rating} label="Rating" />{i.note ? <Text style={{ fontSize: 13, lineHeight: 18, color: c.text }}>{i.note}</Text> : null}</View>)}</View> : <Nothing>Nothing here yet.</Nothing>;
  return <View style={{ gap: 10 }}>{items.map((i) => <EditItem key={i.id}>
    <Row><Field label="Title" value={i.title} onChange={(title) => ops.update(i.id, { title })} />
      {books ? <Field label="Author" value={i.author ?? ''} onChange={(author) => ops.update(i.id, { author })} />
        : <Segmented value={i.kind} onChange={(kind) => ops.update(i.id, { kind })} options={[{ value: 'movie', label: 'Movie' }, { value: 'show', label: 'Show' }]} />}
      <Remove label={`Remove ${i.title || 'item'}`} onPress={() => ops.remove(i.id)} /></Row>
    <Row><Stars value={i.rating} label="Rating" onChange={(rating) => ops.update(i.id, { rating })} /><ImageField label={books ? 'Cover' : 'Poster'} image={imageOf(i)} onChange={(img) => ops.update(i.id, books ? { cover: img } : { poster: img })} /></Row>
    <Field label="A note (optional)" value={i.note} onChange={(note) => ops.update(i.id, { note })} max={600} />
  </EditItem>)}{canAddItem(module.type, items.length) && <Add onPress={() => ops.add(books ? { id: uid(), title: '', author: '', note: '' } as Item : { id: uid(), title: '', kind: 'movie', note: '' } as Item)}>{books ? 'Add a book' : 'Add a movie or show'}</Add>}
    <Quiet>These stay in this reflection; Collections and Bookshelf aren’t changed.</Quiet></View>;
}

function Favorites({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const c = theme.c, pop = c.pop ?? c.primary;
  const v = module.content as ModuleContent['favorites'], ops = itemsOps(v.items, (items, d) => onChange({ items }, d));
  if (!editing) return v.items.length ? <View style={{ gap: 12 }}>{v.items.map((f) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: quietBg(c) }}>
    {f.image ? <Picture image={f.image} style={{ width: 56, height: 56, borderRadius: 12 }} /> : <View style={{ width: 56, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(pop, 0.16) }}><Text style={{ fontSize: 25 }}>💖</Text></View>}
    <View style={{ flex: 1, minWidth: 0 }}>{f.category ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase', color: pop }}>{f.category}</Text> : null}
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{f.name || 'A favorite'}</Text>{f.description ? <Text style={{ marginTop: 2, fontSize: 13.5, lineHeight: 19, color: c.text }}>{f.description}</Text> : null}</View></View>)}</View> : <Nothing>No favorites yet.</Nothing>;
  return <View style={{ gap: 10 }}>{v.items.map((f) => <EditItem key={f.id}>
    <Row><Field label="Favorite" value={f.name} onChange={(name) => ops.update(f.id, { name })} /><Field label="Category (food, place, find…)" value={f.category} onChange={(category) => ops.update(f.id, { category })} max={60} /><Remove label={`Remove ${f.name || 'favorite'}`} onPress={() => ops.remove(f.id)} /></Row>
    <Field label="Why you loved it (optional)" value={f.description} onChange={(description) => ops.update(f.id, { description })} max={600} />
    <ImageField label="Image" image={f.image} onChange={(image) => ops.update(f.id, { image })} />
  </EditItem>)}{canAddItem('favorites', v.items.length) && <Add onPress={() => ops.add({ id: uid(), name: '', category: '', description: '' })}>Add a favorite</Add>}</View>;
}

const highlightKinds = [{ id: 'win', label: 'Win', emoji: '🏆' }, { id: 'achievement', label: 'Achievement', emoji: '🎖️' }, { id: 'experience', label: 'Experience', emoji: '✨' }, { id: 'moment', label: 'Moment', emoji: '💫' }, { id: 'milestone', label: 'Milestone', emoji: '🌟' }] as const;
function Highlights({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const c = theme.c, ink = React.useContext(InkContext);
  const v = module.content as ModuleContent['highlights'], ops = itemsOps(v.items, (items, d) => onChange({ items }, d));
  if (!editing) return v.items.some((h) => h.text.trim()) ? <View style={{ gap: 8 }}>{v.items.filter((h) => h.text.trim()).map((h) => { const k = highlightKinds.find((x) => x.id === h.kind)!;
    return <View key={h.id} accessibilityLabel={`${k.label}: ${h.text}`} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderLeftWidth: 3, borderLeftColor: ink, backgroundColor: quietBg(c) }}>
      <Text style={{ fontSize: 15 }}>{k.emoji}</Text><Text style={{ flex: 1, fontSize: 15, lineHeight: 22, color: c.text }}>{h.text}</Text></View>; })}</View> : <Nothing>No highlights yet.</Nothing>;
  return <View style={{ gap: 10 }}>{v.items.map((h) => <Row key={h.id}>
    <ChoiceMenu label="Kind of highlight" value={h.kind} options={highlightKinds.map((k) => ({ id: k.id, label: `${k.emoji} ${k.label}` }))} onSelect={(kind) => ops.update(h.id, { kind })} />
    <Field label="Highlight" value={h.text} onChange={(text) => ops.update(h.id, { text })} max={400} /><Remove label="Remove highlight" onPress={() => ops.remove(h.id)} /></Row>)}
    {canAddItem('highlights', v.items.length) && <Add onPress={() => ops.add({ id: uid(), text: '', kind: 'win' })}>Add a win</Add>}</View>;
}

function Guided({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const c = theme.c, ink = React.useContext(InkContext);
  const v = module.content as ModuleContent['guided'], prompt = guidedPrompts.find((g) => g.id === v.prompt)!, question = v.prompt === 'custom' ? v.question : prompt.question;
  const ops = itemsOps(v.entries, (entries, d) => onChange({ ...v, entries }, d));
  const q = (t: string) => <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, lineHeight: 23, color: mixColor(ink, 0.3, c.muted) }}>{t}</Text>;
  if (!editing) return v.entries.some((e) => e.text.trim()) ? <View style={{ gap: 8 }}>{question ? q(question) : null}<View style={{ gap: 6 }}>{v.entries.filter((e) => e.text.trim()).map((e) => <View key={e.id} style={{ flexDirection: 'row', gap: 8 }}>
    <Text style={{ fontSize: 14, lineHeight: 23, color: ink }}>✦</Text><Text style={{ flex: 1, fontSize: 15, lineHeight: 23, color: c.text }}>{e.text}</Text></View>)}</View></View> : <Nothing>{question || 'Nothing written yet.'}</Nothing>;
  return <View style={{ gap: 10 }}>
    <Row><ChoiceMenu label="Reflection prompt" value={v.prompt} options={guidedPrompts.map((g) => ({ id: g.id, label: g.label }))} onSelect={(id) => onChange({ ...v, prompt: id as GuidedPrompt }, 0)} />
      {v.prompt === 'custom' && <Field label="Your question" value={v.question} onChange={(t) => onChange({ ...v, question: t })} />}</Row>
    {question && v.prompt !== 'custom' ? q(question) : null}
    {v.entries.map((e) => <Row key={e.id}><Field label="Answer" value={e.text} onChange={(text) => ops.update(e.id, { text })} max={1000} multiline /><Remove label="Remove answer" onPress={() => ops.remove(e.id)} /></Row>)}
    {canAddItem('guided', v.entries.length) && <Add onPress={() => ops.add({ id: uid(), text: '' })}>Add an answer</Add>}</View>;
}

function Writing({ module, editing, onChange }: Body) {
  const { theme } = useTheme();
  const v = module.content as ModuleContent['writing'];
  if (!editing) return v.text.trim() ? <View style={{ gap: 14 }}>{v.text.split(/\n{2,}/).map((para, i) => <Text key={i} style={{ fontFamily: fonts.editorial, fontSize: 17, lineHeight: 29, color: theme.c.text }}>{para}</Text>)}</View> : <Nothing>Nothing written yet.</Nothing>;
  return <Field label={`${module.title}: your words`} longform max={20000} value={v.text} placeholder="Write anything. Leave a blank line between paragraphs." onChange={(text) => onChange({ text }, 900)} />;
}

// ---------- Level 10 Life ----------
/** #12: a little personality per life area, matched by name so renamed or custom areas still get a fitting icon. */
const areaIcons: [RegExp, string][] = [[/health|fitness|body|wellness/i, '💪'], [/financ|money|wealth/i, '💰'], [/friend|social/i, '🫶'], [/growth|learn|mind/i, '🌱'],
  [/home|environment|space/i, '🏡'], [/career|work|business/i, '💼'], [/family|kid/i, '👨‍👩‍👧'], [/romance|love|partner|relationship/i, '💞'], [/fun|recreation|play|hobb/i, '🎉'],
  [/spirit|faith|soul/i, '🔮'], [/creat|art/i, '🎨'], [/travel|advent/i, '✈️']];
const areaIcon = (label: string) => areaIcons.find(([re]) => re.test(label))?.[1] ?? '✦';
const r2 = (n: number) => Math.round(n * 100) / 100;
/** The wheel of life: one wedge per area, reaching out to its rating; rings mark 2, 4, 6, 8 and 10. The wedges bloom open. */
function LifeWheel({ areas, ratings, avg, size }: { areas: LifeArea[]; ratings: LifeRating[]; avg: number | null; size: number }) {
  const { theme } = useTheme();
  const c = theme.c, bloom = useRef(new Animated.Value(0)).current;
  useEffect(() => { let live = true; void AccessibilityInfo.isReduceMotionEnabled().then((r) => { if (!live) return; if (r) bloom.setValue(1); else Animated.timing(bloom, { toValue: 1, duration: 900, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start(); }); return () => { live = false; }; }, [bloom]);
  const n = Math.max(areas.length, 1), C = 150, R = 118, pt = (deg: number, r: number) => `${r2(C + r * Math.cos(deg * Math.PI / 180))} ${r2(C + r * Math.sin(deg * Math.PI / 180))}`;
  const wedge = (k: number, r: number) => { const a0 = -90 + k * 360 / n + 1.2, a1 = -90 + (k + 1) * 360 / n - 1.2; return `M${C} ${C}L${pt(a0, r)}A${r} ${r} 0 0 1 ${pt(a1, r)}Z`; };
  const s = size / 300;
  return <View accessibilityLabel={`Life wheel: ${areas.map((a) => `${a.label} ${ratings.find((r) => r.areaId === a.id)?.rating ?? 'not rated'}`).join(', ')}`} style={{ width: size, height: size, alignSelf: 'center' }}>
    <Svg width={size} height={size} viewBox="0 0 300 300" style={{ position: 'absolute' }}>
      {[2, 4, 6, 8, 10].map((v) => <Circle key={v} cx={C} cy={C} r={r2(R * v / 10)} fill="none" stroke={mixColor(c.text, v === 10 ? 0.16 : 0.1)} strokeDasharray={v === 10 ? undefined : '2 4'} />)}
      {areas.map((a, k) => <Path key={a.id} d={wedge(k, R)} fill={mixColor(c.text, 0.04)} />)}
    </Svg>
    <Animated.View style={{ position: 'absolute', width: size, height: size, opacity: bloom, transform: [{ scale: bloom.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }], ...(Platform.OS === 'ios' ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } } : { filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.18))' }) } as never}>
      <Svg width={size} height={size} viewBox="0 0 300 300">
        <Defs>{areas.map((a) => <RadialGradient key={a.id} id={`l10${a.id.replace(/[^a-z0-9]/gi, '')}`} cx={C} cy={C} r={R} gradientUnits="userSpaceOnUse"><Stop offset="0.15" stopColor={a.color} stopOpacity={0.35} /><Stop offset="1" stopColor={a.color} /></RadialGradient>)}</Defs>
        {areas.map((a, k) => { const rating = ratings.find((r) => r.areaId === a.id)?.rating; return rating ? <Path key={a.id} d={wedge(k, R * rating / 10)} fill={`url(#l10${a.id.replace(/[^a-z0-9]/gi, '')})`} stroke={c.surface} strokeWidth={1.5} /> : null; })}
      </Svg>
    </Animated.View>
    <Svg width={size} height={size} viewBox="0 0 300 300" style={{ position: 'absolute' }}>
      {areas.map((a, k) => { const mid = -90 + (k + 0.5) * 360 / n, [x, y] = pt(mid, R + 18).split(' '); return <SvgText key={a.id} x={x} y={Number(y) + 5} textAnchor="middle" fontSize={15}>{areaIcon(a.label)}</SvgText>; })}
      <Circle cx={C} cy={C} r={34} fill={c.surface} stroke={mixColor(c.primary, 0.4, c.border)} strokeWidth={1.5} />
    </Svg>
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
      <GradientText colors={[c.secondary, c.primary]} fontFamily={fonts.editorial} fontSize={27 * Math.max(s, 0.85)} height={30 * Math.max(s, 0.85)}>{avg === null ? '—' : String(avg)}</GradientText>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 9, letterSpacing: 1.1, textTransform: 'uppercase', color: c.muted }}>{avg === null ? 'not rated' : 'average'}</Text>
    </View>
  </View>;
}
function Level10({ review, editing }: { review: Review; editing: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, { width } = useWindowDimensions();
  const [areas, setAreas] = useState<LifeArea[] | null>(null), [ratings, setRatings] = useState<LifeRating[]>([]), [error, setError] = useState(''), [manage, setManage] = useState(false);
  useEffect(() => { let live = true; Promise.all([api.areas(), api.ratings(review.period, review.start)]).then(([a, r]) => { if (live) { setAreas(a); setRatings(r); } }).catch((e) => { if (live) setError(e instanceof Error ? e.message : 'Level 10 Life couldn’t load.'); }); return () => { live = false; }; }, [review.period, review.start]);
  async function rate(area: LifeArea, value: number | null, note?: string) {
    const cur = ratings.find((r) => r.areaId === area.id); setError('');
    try {
      if (value === null) { if (cur?.id) { await api.clearRating(review.period, review.start, cur.id); setRatings((l) => l.filter((r) => r.areaId !== area.id)); } return; }
      const optimistic = { ...(cur ?? { areaId: area.id, note: '', revision: 0 }), rating: value, note: note ?? cur?.note ?? '' };
      setRatings((l) => [...l.filter((r) => r.areaId !== area.id), optimistic]);
      const saved = await api.saveRating(review.period, review.start, review.end, optimistic); setRatings((l) => [...l.filter((r) => r.areaId !== area.id), saved]);
    } catch (e) { setError(e instanceof Error ? e.message : 'That rating didn’t save.'); }
  }
  async function editArea(a: LifeArea) { try { const s = await api.saveArea(a); setAreas((l) => l ? l.map((x) => x.id === s.id ? s : x) : l); } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t save.'); } }
  if (error && !areas) return <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text>;
  if (!areas) return <Nothing>Gathering your life areas…</Nothing>;
  const active = areas.filter((a) => !a.archived), rated = ratings.filter((r) => active.some((a) => a.id === r.areaId)), avg = rated.length ? Math.round(rated.reduce((n, r) => n + r.rating, 0) / rated.length * 10) / 10 : null;
  return <View style={{ gap: 12 }}>
    <Quiet>{rated.length ? `${rated.length} of ${active.length} areas rated · average ${avg}.` : editing ? 'Tap a bar to rate each area from 1 to 10.' : 'No ratings for this period yet.'} This {review.period}’s ratings stand on their own; they aren’t averaged from other periods.</Quiet>
    <LifeWheel areas={active} ratings={rated} avg={avg} size={Math.min(300, width - 96)} />
    <View style={{ gap: 4 }}>{active.map((a) => { const r = ratings.find((x) => x.areaId === a.id);
      return <View key={a.id} style={{ gap: 6, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(a.color, 0.18, c.surface), borderWidth: 1, borderColor: mixColor(a.color, 0.35) }}><Text style={{ fontSize: 15 }}>{areaIcon(a.label)}</Text></View>
          <Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{a.label}</Text>
          {r ? <GradientText colors={[mixColor(a.color, 0.6, c.secondary), a.color]} fontFamily={fonts.editorial} fontSize={20} height={24}>{String(r.rating)}</GradientText> : <Text style={{ fontFamily: fonts.editorial, fontSize: 20, color: c.muted }}>—</Text>}
        </View>
        <View accessibilityRole={editing ? 'radiogroup' : 'image'} accessibilityLabel={editing ? `Rate ${a.label}` : `${a.label}: ${r ? `${r.rating} of 10` : 'not rated'}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 28, paddingLeft: 40 }}>
          {Array.from({ length: 10 }, (_, i) => { const on = !!r && i < r.rating, seg = mixColor(a.color, 0.45 + i * 0.06, c.secondary), top = !!r && i === r.rating - 1;
            const bar = <View style={{ flex: 1, maxWidth: 24, height: 9 + i * 2, borderRadius: 4, overflow: 'hidden', backgroundColor: on ? seg : mixColor(c.text, 0.09), ...(top ? { borderWidth: 2, borderColor: c.surface, shadowColor: seg, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } } : null) }}>
              {on && <CssGradient css={`linear-gradient(180deg, ${mixColor(seg, 0.7, '#ffffff')}, ${seg})`} style={{ position: 'absolute', inset: 0 }} />}</View>;
            return editing ? <Pressable key={i} accessibilityRole="radio" accessibilityState={{ checked: r?.rating === i + 1 }} accessibilityLabel={`${a.label} ${i + 1} of 10`} hitSlop={{ top: 10, bottom: 6 }} onPress={() => { tap(); void rate(a, r?.rating === i + 1 ? null : i + 1); }} style={{ flex: 1, maxWidth: 24, justifyContent: 'flex-end', height: 28 }}>{React.cloneElement(bar, { style: [bar.props.style, { flex: undefined, maxWidth: undefined }] })}</Pressable> : <React.Fragment key={i}>{bar}</React.Fragment>; })}
        </View>
        {editing ? r && <View style={{ paddingLeft: 40 }}><NoteInput area={a} rating={r} onSave={(note) => void rate(a, r.rating, note)} /></View> : r?.note ? <Text style={{ paddingLeft: 40, fontSize: 12.5, color: c.muted }}>{r.note}</Text> : null}
      </View>; })}</View>
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text> : null}
    {editing && <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: manage }} onPress={() => setManage(!manage)}><Text style={{ fontSize: 13.5, color: c.muted }}>{manage ? '▾' : '▸'} Rename or recolor areas</Text></Pressable>
      {manage && <><Quiet>Renaming keeps each area’s history. Archiving hides an area from new ratings; past ratings stay.</Quiet>{areas.map((a) => <AreaEditor key={a.id} area={a} onSave={editArea} />)}</>}
    </View>}
  </View>;
}
function NoteInput({ area, rating, onSave }: { area: LifeArea; rating: LifeRating; onSave: (note: string) => void }) {
  const { theme } = useTheme();
  const [v, setV] = useState(rating.note);
  return <TextInput accessibilityLabel={`Note for ${area.label}`} maxLength={500} placeholder="A note (optional)" placeholderTextColor={theme.c.muted} value={v} onChangeText={setV} onBlur={() => { if (v !== rating.note) onSave(v); }}
    style={{ fontFamily: fonts.ui, minHeight: 32, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl ?? theme.c.surfaceSubtle, fontSize: 13, color: theme.c.text }} />;
}
const baseSwatches = ['#2ec4b6', '#4d96ff', '#7cb518', '#f4a259', '#ffd166', '#e85d75', '#8050cf', '#f45cad', '#8d6e63', '#c77dff'];
function AreaEditor({ area, onSave }: { area: LifeArea; onSave: (a: LifeArea) => void }) {
  const { theme } = useTheme();
  const [label, setLabel] = useState(area.label);
  const areaSwatches = baseSwatches.includes(area.color.toLowerCase()) ? baseSwatches : [area.color.toLowerCase(), ...baseSwatches];
  return <View style={{ gap: 6, opacity: area.archived ? 0.55 : 1 }}>
    <Row>
      <Field label={`Name for ${area.label}`} value={label} max={40} onChange={setLabel} onSubmit={() => { if (label.trim() && label !== area.label) onSave({ ...area, label }); }} />
      {label !== area.label && label.trim() ? <Pill label="Rename" onPress={() => onSave({ ...area, label })} /> : null}
      <Pill label={area.archived ? 'Restore' : 'Archive'} onPress={() => onSave({ ...area, archived: !area.archived })} />
    </Row>
    <View accessibilityLabel={`Color for ${area.label}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{areaSwatches.map((col) => <Pressable key={col} accessibilityRole="button" accessibilityLabel={col} accessibilityState={{ selected: area.color.toLowerCase() === col }} onPress={() => onSave({ ...area, color: col })}
      style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: col, borderWidth: area.color.toLowerCase() === col ? 3 : 1, borderColor: area.color.toLowerCase() === col ? theme.c.text : theme.c.border }} />)}</View>
  </View>;
}
