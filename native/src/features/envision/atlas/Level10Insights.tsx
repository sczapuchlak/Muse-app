import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { areaTone, areaVoice } from '@/lib/aspirations/atlas';
import { growthHref } from '@/lib/envision';
import { readFirstRatingYear } from '@/lib/reflections/persistence';
import { level10History, level10Year, overallPoints, spansOf, type Level10Year, type Point, type RatingRow } from '@/lib/reflections/level10';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { MuseModal } from '@native/components/MuseModal';
import { tap } from '@native/components/Controls';
import { MuseButton, mixColor, rem } from '@native/components/MusePrimitives';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { useTone } from './parts';
import { openEnvision } from '../openEnvision';
import { ratingsFor } from '../overview/useAtlasYear';

type Area = { id: string; label: string; position: number; archived_at?: string | null; archived?: boolean };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const when = (period: RatingRow['period'], start: string) => (period === 'week' ? `Week of ${day(start)}` : period === 'month' ? MONTHS[Number(start.slice(5, 7)) - 1]! : start.slice(0, 4));
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
const gone = (a: Area) => !!(a.archived || a.archived_at);
const num = { fontVariant: ['tabular-nums' as const] };

/**
 * Level 10 Insights (components/envision/aspirations/Level10Insights.tsx), opened from Life Atlas's toolbar: any rated
 * year's weeks, months, quarters, year to date, each Life Area's own line, and every saved rating (her Dec 30 ask).
 * It reads the ratings made in Reflections and never writes one; no ratings means an invitation, not an empty chart.
 */
export function Level10Insights({ initialYear, today, areas, onClose }: { initialYear: number; today: string; areas: Area[]; onClose: () => void }) {
  const profile = useProfile(), { theme } = useTheme(), c = theme.c, current = Number(today.slice(0, 4));
  const [year, setYear] = useState(Math.min(initialYear, current)), [first, setFirst] = useState<number | null>(null), [loaded, setLoaded] = useState<Record<string, RatingRow[]>>({}), [failed, setFailed] = useState(''), [attempt, setAttempt] = useState(0);
  const key = `${profile.id}/${year}`, rows = loaded[key];
  useEffect(() => { let live = true; readFirstRatingYear(supabase()).then((y) => { if (live) setFirst(y); }, () => undefined); return () => { live = false; }; }, [profile.id]);
  useEffect(() => {
    let live = true;
    ratingsFor(year).then((r) => { if (live) { setLoaded((l) => ({ ...l, [key]: r })); setFailed(''); } }, () => { if (live) setFailed(key); });
    return () => { live = false; };
  }, [key, year, attempt]);
  const data = useMemo(() => (rows ? level10Year(rows, areas.filter((a) => !gone(a)).map((a) => a.id), year) : null), [rows, year, areas]);
  const leave = (href: string) => { onClose(); openEnvision(href, { insights: year }); };
  const step = (by: -1 | 1, enabled: boolean) => <Pressable accessibilityRole="button" accessibilityLabel={by < 0 ? 'Earlier year' : 'Later year'} accessibilityState={{ disabled: !enabled }} disabled={!enabled} hitSlop={4} onPress={() => { tap(); setYear(year + by); }}
    style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.3 }}><Chevron to={by < 0 ? 'left' : 'right'} size={18} color={c.text} /></Pressable>;
  return <MuseModal visible size="tall" title="Level 10 Insights" onClose={onClose}
    footer={year === current && data?.latest ? <MuseButton primary label="Rate this week" onPress={() => leave(growthHref('reflections', 'week', today, 'new'))} /> : undefined}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      {step(-1, year > (first ?? year))}
      <Text accessibilityLiveRegion="polite" style={{ minWidth: 70, textAlign: 'center', fontFamily: fonts.editorial, fontSize: 24, lineHeight: 30, color: c.text, ...num }}>{year}</Text>
      {step(1, year < current)}
    </View>
    {!data ? failed === key ? <View style={{ alignItems: 'center', gap: 10, paddingVertical: 40 }}><Text accessibilityRole="alert" style={{ textAlign: 'center', fontFamily: fonts.ui, fontSize: 14.4, color: c.text }}>Your ratings couldn’t load. Check your connection.</Text><MuseButton label="Try again" onPress={() => { setFailed(''); setAttempt((n) => n + 1); }} /></View>
      : <ActivityIndicator accessibilityLabel="Loading your ratings" color={c.primary} style={{ paddingVertical: 60 }} />
      : data.latest ? <YearView key={year} data={data} rows={rows!} year={year} current={current} areas={areas} onOpen={leave} />
      : <View style={{ alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 12 }}><IconTile name="chart" tone={4} size={44} />
        <Text style={{ textAlign: 'center', fontFamily: fonts.editorialItalic, fontSize: 21, lineHeight: 27, color: c.text }}>{year === current ? 'Your first rating starts the story.' : `Nothing was rated in ${year}.`}</Text>
        {year === current ? <><Text style={{ textAlign: 'center', fontFamily: fonts.ui, fontSize: 13.8, lineHeight: 20, color: c.muted }}>Rate your Life Areas from 1 to 10 in Reflections. Weekly, monthly and quarterly changes gather here.</Text>
          <MuseButton primary label="Rate your areas" onPress={() => leave(growthHref('reflections', 'week', today, 'new'))} style={{ paddingHorizontal: 18 }} /></> : null}</View>}
  </MuseModal>;
}

function YearView({ data, rows: ratings, year, current, areas, onOpen }: { data: Level10Year; rows: RatingRow[]; year: number; current: number; areas: Area[]; onOpen: (href: string) => void }) {
  const { theme } = useTheme(), c = theme.c, tone = useTone();
  const [picked, setPicked] = useState<string | null>(null), [allNotes, setAllNotes] = useState(false), [table, setTable] = useState(false), [allHistory, setAllHistory] = useState(false), [entry, setEntry] = useState<string | null>(null);
  const known = new Map(areas.map((a) => [a.id, a])), rows = data.areas.filter((a) => known.has(a.id) && (a.points.length || !gone(known.get(a.id)!)));
  const area = picked ? known.get(picked) : undefined, notes = data.notes.filter((n) => known.has(n.areaId) && (!picked || n.areaId === picked)), shown = allNotes ? notes : notes.slice(0, 3);
  const latest = data.latest!, unit = latest.period, weekly = data.weeks.length > 0, charted = unit !== 'year';
  const overall = overallPoints(data, ratings, year), points = area ? data.areas.find((a) => a.id === area.id)?.points ?? [] : overall, spans = spansOf(points, unit), color = area ? tone(areaTone(area.position)) : tone(1), whose = area ? ` · ${area.label}` : '';
  const history = level10History(ratings, year), shownHistory = allHistory ? history : history.slice(0, 5), so = year === current ? 'Year to date' : `All of ${year}`, sofar = spans.running.at(-1), growth = points.length > 1 ? Math.round((points.at(-1)!.value - points[0]!.value) * 10) / 10 : null;
  const heading = (t: string, detail?: string) => <View style={{ gap: 2 }}><Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: rem(1), color: c.text }}>{t}</Text>{detail ? <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{detail}</Text> : null}</View>;
  const stat = (value: number | null, title: string, detail: string | null) => <View style={{ flex: 1, gap: 5, paddingVertical: 11, paddingHorizontal: 13, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 30, lineHeight: 33, color: c.text, ...num }}>{value}</Text>
    <Text style={{ fontFamily: fonts.ui, fontSize: 13.5, color: c.text }}>{title}</Text>{detail ? <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>{detail}</Text> : null}</View>;
  const rated = rows.filter((r) => r.points.length), starts = [...new Set(rated.flatMap((r) => r.points.map((p) => p.start)))].sort().reverse();
  const cell = { fontFamily: fonts.ui, fontSize: 12.5, color: c.text, width: 92, paddingVertical: 5, paddingRight: 8 } as const;
  return <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {stat(latest.average, when(unit, latest.start), latest.change === null ? null : latest.change === 0 ? `Same as the ${unit} before` : `${signed(latest.change)} from the ${unit} before`)}
        {stat(data.average, so, data.change === null ? null : data.change === 0 ? 'Steady since your first rating' : `${signed(data.change)} since your first rating`)}
      </View>
      {charted ? <YearChart data={data} overall={overall} period={unit} area={area} known={known} /> : null}
      <View style={{ gap: 6 }}>{heading('By Life Area', charted ? 'Choose an area to follow it through the weeks, months and quarters.' : 'Your latest rating for each area.')}
        {rows.map((r) => { const a = known.get(r.id)!, on = picked === r.id, k = tone(areaTone(a.position)); return (
          <Pressable key={r.id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !r.points.length }} disabled={!r.points.length} onPress={() => { setPicked(on ? null : r.id); setAllNotes(false); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 6, borderRadius: 13, borderWidth: 1, borderColor: on ? k : 'transparent', backgroundColor: on ? mixColor(k, 0.1, c.surfaceControl) : 'transparent' }}>
            <IconTile name={areaVoice(a.label).glyph} tone={areaTone(a.position) as MuseTone} size={26} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 14.4, color: c.text }}>{a.label}</Text>
            {charted && r.points.length > 1 ? <Spark points={r.points} color={k} /> : null}
            {r.latest === null ? <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>Not rated yet</Text> : <>
              <Text style={{ width: 24, textAlign: 'right', fontFamily: fonts.uiBold, fontSize: 14.4, color: c.text, ...num }}>{r.latest}</Text>
              <Text style={{ width: 78, textAlign: 'right', fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{r.change === null ? 'first rating' : r.change === 0 ? 'steady' : `${signed(r.change)} this year`}</Text></>}
          </Pressable>); })}
      </View>
      {charted ? <View style={{ gap: 8 }}>{heading(`Monthly averages${whose}`, weekly ? `Each month’s weeks, averaged${!area && data.months.some((m) => m.own !== null) ? '. A star marks how you rated the month itself.' : '.'}` : 'How you rated each month.')}
        <View style={{ flexDirection: 'row', gap: 3 }}>{data.months.map((m) => { const average = spans.months[m.month - 1] ?? null, own = weekly && !area ? m.own : null; return <View key={m.month} accessible accessibilityLabel={average === null && own === null ? `${MONTHS[m.month - 1]}: not rated` : `${MONTHS[m.month - 1]}: ${average ?? 'no weeks'}${own !== null ? `, rated ${own} as a month` : ''}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <Text style={{ height: 14, fontFamily: fonts.uiSemibold, fontSize: 10.5, color: c.text, ...num }}>{average ?? ''}</Text>
          <View style={{ width: '100%', maxWidth: 22, height: 72, justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: c.divider }}>
            {average !== null ? <View style={{ height: `${average * 10}%`, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color }} /> : null}
            {own !== null ? <Text style={{ position: 'absolute', left: 0, right: 0, bottom: own * 7.2 - 8, textAlign: 'center', fontSize: 12, lineHeight: 16, color: c.text }}>★</Text> : null}
          </View>
          <Text style={{ fontFamily: fonts.ui, fontSize: 9.9, color: c.muted, opacity: average === null && own === null ? 0.65 : 1 }}>{MONTHS[m.month - 1]}</Text></View>; })}</View></View> : null}
      {charted ? <View style={{ gap: 8 }}>{heading(`Quarters and ${year === current ? 'year to date' : 'the year'}${whose}`, 'Each quarter’s average, and how it moved from the one before.')}
        <View style={{ flexDirection: 'row', gap: 6 }}>{spans.quarters.map((q, i) => <View key={i} accessible accessibilityLabel={q.average === null ? `Quarter ${i + 1}: not rated` : `Quarter ${i + 1}: ${q.average}${q.change === null ? '' : q.change === 0 ? ', steady' : `, ${q.change > 0 ? 'up' : 'down'} ${Math.abs(q.change)}`}`}
          style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 9, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, opacity: q.average === null ? 0.6 : 1 }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: c.muted }}>{`Q${i + 1}`}</Text><Text style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 26, color: c.text, ...num }}>{q.average ?? '–'}</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: 11.5, color: c.muted, ...num }}>{q.average === null ? 'not rated' : q.change === null ? 'first' : q.change === 0 ? 'steady' : signed(q.change)}</Text></View>)}</View>
        {sofar ? <View accessible accessibilityLabel={`${so}: average ${sofar.value}${growth === null ? '' : growth === 0 ? ', steady since the first rating' : `, ${growth > 0 ? 'up' : 'down'} ${Math.abs(growth)} since the first rating`}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 26, color: c.text, ...num }}>{sofar.value}</Text>
          <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{so}</Text><Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>{growth === null ? 'One rating so far' : growth === 0 ? 'Steady since the first rating' : `${signed(growth)} since the first rating`}</Text></View>
          {spans.running.length > 1 ? <Spark points={spans.running} color={color} width={84} height={26} /> : null}</View> : null}
      </View> : null}
      <View style={{ gap: 6 }}>{heading('History', 'Every rating you saved, newest first.')}
        {shownHistory.map((h) => { const id = `${h.period}/${h.start}`, on = entry === id, list = h.ratings.filter((r) => known.has(r.areaId)).sort((a, b) => known.get(a.areaId)!.position - known.get(b.areaId)!.position); return <View key={id} style={{ borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: c.surfaceControl }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${when(h.period, h.start)}, average ${h.average}, ${list.length} areas`} onPress={() => { tap(); setEntry(on ? null : id); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 13 }}>
            <Text style={{ width: 34, fontFamily: fonts.editorial, fontSize: 19, color: c.text, ...num }}>{h.average}</Text>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.6, color: c.text }}>{h.period === 'year' ? `The year ${h.start.slice(0, 4)}` : h.period === 'month' ? `${when(h.period, h.start)}, as a month` : when(h.period, h.start)}</Text></View>
            <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>{list.length} {list.length === 1 ? 'area' : 'areas'}</Text><Chevron to={on ? 'down' : 'right'} size={14} color={c.muted} /></Pressable>
          {on ? <View style={{ gap: 5, paddingHorizontal: 13, paddingBottom: 12 }}>{list.map((r) => <View key={r.areaId}><View style={{ flexDirection: 'row', gap: 8 }}><Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: 13.4, color: c.text }}>{known.get(r.areaId)!.label}</Text><Text style={{ fontFamily: fonts.uiBold, fontSize: 13.4, color: c.text, ...num }}>{r.rating}</Text></View>{r.note ? <Text style={{ fontFamily: fonts.ui, fontSize: 12.4, lineHeight: 18, color: c.muted }}>{r.note}</Text> : null}</View>)}
            <Text accessibilityRole="link" onPress={() => onOpen(growthHref('reflections', h.period, h.start, 'open'))} style={{ paddingTop: 6, fontFamily: fonts.uiSemibold, fontSize: 13, color: c.link }}>Open in Reflections</Text></View> : null}
        </View>; })}
        {history.length > 5 ? <Text accessibilityRole="button" onPress={() => setAllHistory(!allHistory)} style={{ paddingVertical: 6, fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.link }}>{allHistory ? 'Show fewer' : `Show all ${history.length} ratings`}</Text> : null}
      </View>
      {notes.length ? <View style={{ gap: 8 }}>{heading(area ? `Your notes on ${area.label}` : 'Your notes')}
        {shown.map((n, i) => { const a = known.get(n.areaId)!; return <View key={i} style={{ gap: 3, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderLeftWidth: 3, borderColor: c.border, borderLeftColor: tone(areaTone(a.position)), backgroundColor: c.surfaceControl }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: 14.4, lineHeight: 21, color: c.text }}>{n.note}</Text><Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{a.label} · {n.rating} of 10 · {when(n.period, n.start)}</Text></View>; })}
        {notes.length > 3 ? <Text accessibilityRole="button" onPress={() => setAllNotes(!allNotes)} style={{ paddingVertical: 6, fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.link }}>{allNotes ? 'Show fewer' : `Show all ${notes.length} notes`}</Text> : null}</View> : null}
      <View style={{ gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: table }} onPress={() => setTable(!table)} style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Chevron to={table ? 'down' : 'right'} size={14} color={c.muted} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.text }}>Read the values</Text></Pressable>
        {table ? <ScrollView horizontal showsHorizontalScrollIndicator><View>
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.divider }}>{[unit === 'week' ? 'Week of' : unit === 'month' ? 'Month' : 'Year', ...rated.map((r) => known.get(r.id)!.label)].map((t, i) => <Text key={i} style={{ ...cell, fontFamily: fonts.uiSemibold }}>{t}</Text>)}</View>
          {starts.map((s) => <View key={s} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.divider }}><Text style={{ ...cell, fontFamily: fonts.uiSemibold }}>{unit === 'week' ? day(s) : when(unit, s)}</Text>{rated.map((r) => <Text key={r.id} style={{ ...cell, ...num }}>{r.points.find((p) => p.start === s)?.value ?? '–'}</Text>)}</View>)}
        </View></ScrollView> : null}
      </View>
      <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>Ratings are made in Reflections and shown here as you gave them.</Text>
  </View>;
}
const Chevron = ({ to, size, color }: { to: 'left' | 'right' | 'down'; size: number; color: string }) => <View style={{ transform: [{ rotate: to === 'left' ? '90deg' : to === 'right' ? '-90deg' : '0deg' }] }}><Icon name="chevron" size={size} color={color} /></View>;
/** A line small enough to sit in a row: the shape of the year on the same 1–10 scale. */
function Spark({ points, color, width = 40, height = 20 }: { points: Point[]; color: string; width?: number; height?: number }) {
  const from = points[0]!.at, span = points.at(-1)!.at - from || 1;
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Svg width={width} height={height}><Path d={points.map((p, i) => `${i ? 'L' : 'M'}${(2 + ((p.at - from) / span) * (width - 4)).toFixed(1)} ${(height - 2 - ((p.value - 1) / 9) * (height - 4)).toFixed(1)}`).join('')} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" /></Svg></View>;
}

const HEIGHT = 180;
const y = (v: number) => HEIGHT - ((v - 1) / 9) * HEIGHT;

/** The year's ratings: every area as a quiet line, with the average (or the area you chose) in front. Drag to read a week. */
function YearChart({ data, overall, period, area, known }: { data: Level10Year; overall: Point[]; period: RatingRow['period']; area?: Area; known: Map<string, Area> }) {
  const { theme } = useTheme(), c = theme.c, tone = useTone();
  const [width, setWidth] = useState(0), [at, setAt] = useState<number | null>(null);
  const lead: Point[] = area ? data.areas.find((a) => a.id === area.id)?.points ?? [] : overall, name = area?.label ?? 'Average of your areas', color = area ? tone(areaTone(area.position)) : tone(1);
  const point = at === null || !lead.length ? null : lead[Math.min(at, lead.length - 1)]!;
  const px = (v: number) => 1 + v * Math.max(0, width - 9); // room for the last dot
  const path = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${px(p.at).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');
  const move = (e: GestureResponderEvent) => { const x = e.nativeEvent.locationX / (width || 1); if (lead.length) setAt(lead.reduce((best, p, k) => (Math.abs(p.at - x) < Math.abs(lead[best]!.at - x) ? k : best), 0)); };
  const step = (by: number) => setAt((v) => Math.max(0, Math.min(lead.length - 1, (v ?? lead.length) + by)));
  const shown = point ?? lead[lead.length - 1], key = (k: string, t: string, h: number) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 16, height: h, borderRadius: 2, backgroundColor: k }} /><Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{t}</Text></View>;
  return <View style={{ gap: 8 }}>
    <Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: rem(1), color: c.text }}>{period === 'week' ? 'Week by week' : 'Month by month'}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginBottom: 8 }}>{key(color, name, 3)}{key(mixColor(c.text, 0.28), area ? 'Your other areas' : 'Each Life Area', 2)}</View>
    <View style={{ flexDirection: 'row', gap: 8, height: HEIGHT }}>
      <View style={{ width: 16 }}>{[10, 7, 4, 1].map((v) => <Text key={v} style={{ position: 'absolute', right: 0, top: y(v) - 8, fontFamily: fonts.ui, fontSize: 11, lineHeight: 16, color: c.muted, ...num }}>{v}</Text>)}</View>
      <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={`${name}, ${period} by ${period}`} accessibilityValue={{ text: shown ? `${when(period, shown.start)}: ${shown.value} of 10` : '' }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={move} onResponderMove={move} onResponderRelease={() => setAt(null)} onResponderTerminate={() => setAt(null)}>
        {width ? <Svg pointerEvents="none" width={width} height={HEIGHT} style={{ overflow: 'visible' }}>
          {[10, 7, 4, 1].map((v) => <Line key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} stroke={c.divider} strokeWidth={1} />)}
          {data.areas.filter((a) => a.id !== area?.id && known.has(a.id)).map((a) => <Path key={a.id} d={path(a.points)} fill="none" stroke={mixColor(c.text, 0.16)} strokeWidth={1.25} strokeLinejoin="round" />)}
          <Path d={path(lead)} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {point ? <Line x1={px(point.at)} x2={px(point.at)} y1={0} y2={HEIGHT} stroke={c.divider} strokeWidth={1} /> : null}
          {shown ? <Circle cx={px(shown.at)} cy={y(shown.value)} r={6} fill={color} stroke={c.surfaceRaised} strokeWidth={2} /> : null}
        </Svg> : null}
        {point ? <View pointerEvents="none" style={{ position: 'absolute', top: -12, ...(point.at > 0.6 ? { right: (1 - point.at) * width + 10 } : { left: point.at * width + 10 }), paddingVertical: 5, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised }}><Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.text }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: c.text }}>{point.value}</Text> {when(period, point.start)}</Text></View> : null}
      </View>
    </View>
    <View style={{ flexDirection: 'row', marginLeft: 24 }}>{MONTHS.map((m, k) => <Text key={m} numberOfLines={1} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 11, color: k % 2 ? 'transparent' : c.muted }}>{m}</Text>)}</View>
  </View>;
}
