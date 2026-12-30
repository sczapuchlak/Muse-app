import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { router } from 'expo-router';
import { areaTone, areaVoice } from '@/lib/aspirations/atlas';
import { growthHref } from '@/lib/envision';
import { readRatingsForYear } from '@/lib/reflections/persistence';
import { arrowFor, level10Year, type Level10Year, type Point, type RatingRow } from '@/lib/reflections/level10';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { MuseModal } from '@native/components/MuseModal';
import { MuseButton, mixColor, rem } from '@native/components/MusePrimitives';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { useTone } from './parts';

type Area = { id: string; label: string; position: number; archived_at?: string | null; archived?: boolean };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const when = (period: RatingRow['period'], start: string) => (period === 'week' ? `Week of ${day(start)}` : period === 'month' ? MONTHS[Number(start.slice(5, 7)) - 1]! : start.slice(0, 4));
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
const gone = (a: Area) => !!(a.archived || a.archived_at);
const num = { fontVariant: ['tabular-nums' as const] };

/**
 * Level 10 Insights (components/envision/aspirations/Level10Insights.tsx): a small pill by Life Atlas's year filters,
 * and the year behind it. It reads the ratings made in Reflections and never writes one; no ratings means an
 * invitation, not an empty chart.
 */
export function Level10Pill({ year, today, areas }: { year: number; today: string; areas: Area[] }) {
  const profile = useProfile(), { theme } = useTheme(), ink = useInk(), tone = useTone();
  const [loaded, setLoaded] = useState<{ key: string; rows: RatingRow[] } | null>(null), [failed, setFailed] = useState(false), [open, setOpen] = useState(false);
  const key = `${profile.id}/${year}`;
  useEffect(() => {
    let live = true;
    readRatingsForYear(supabase(), year).then((rows) => { if (live) { setLoaded({ key, rows }); setFailed(false); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [key, year]);
  const data = useMemo(() => (loaded?.key === key ? level10Year(loaded.rows, areas.filter((a) => !gone(a)).map((a) => a.id), year) : null), [loaded, key, year, areas]);
  if (failed || !data) return null;
  const current = Number(today.slice(0, 4)) === year;
  if (!data.latest && !current) return null;
  const change = data.latest?.change ?? null;
  return <>
    <Pressable accessibilityRole="button" hitSlop={5} onPress={() => (data.latest ? setOpen(true) : router.push(growthHref('reflections', 'week', today) as never))}
      accessibilityLabel={data.latest ? `Level 10 Insights, ${data.latest.average}${change === null ? '' : change > 0 ? ' and rising' : change < 0 ? ' and dipping' : ' and steady'}` : 'Level 10: rate your areas'}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: pressed ? theme.c.selectedBorder : theme.c.border, backgroundColor: theme.c.surfaceSubtle })}>
      <Icon name="chart" size={14} color={tone(4)} />
      <Text style={{ fontFamily: fonts.ui, fontSize: 13.5, color: ink.text }}>{data.latest ? 'Level 10 Insights' : 'Level 10'}</Text>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 13.5, color: ink.text, ...num }}>{data.latest ? `${data.latest.average} ${arrowFor(change)}`.trim() : 'Rate your areas'}</Text>
    </Pressable>
    {open && data.latest ? <Level10Modal data={data} year={year} today={today} areas={areas} onClose={() => setOpen(false)} /> : null}
  </>;
}

function Level10Modal({ data, year, today, areas, onClose }: { data: Level10Year; year: number; today: string; areas: Area[]; onClose: () => void }) {
  const { theme } = useTheme(), c = theme.c, tone = useTone();
  const [picked, setPicked] = useState<string | null>(null), [allNotes, setAllNotes] = useState(false), [table, setTable] = useState(false);
  const known = new Map(areas.map((a) => [a.id, a])), rows = data.areas.filter((a) => known.has(a.id) && (a.points.length || !gone(known.get(a.id)!)));
  const area = picked ? known.get(picked) : undefined, notes = data.notes.filter((n) => known.has(n.areaId) && (!picked || n.areaId === picked)), shown = allNotes ? notes : notes.slice(0, 3);
  const latest = data.latest!, unit = latest.period, weekly = data.weeks.length > 0;
  const heading = (t: string, detail?: string) => <View style={{ gap: 2 }}><Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: rem(1), color: c.text }}>{t}</Text>{detail ? <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{detail}</Text> : null}</View>;
  const stat = (value: number | null, title: string, detail: string | null) => <View style={{ flex: 1, gap: 5, paddingVertical: 11, paddingHorizontal: 13, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 30, lineHeight: 33, color: c.text, ...num }}>{value}</Text>
    <Text style={{ fontFamily: fonts.ui, fontSize: 13.5, color: c.text }}>{title}</Text>{detail ? <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>{detail}</Text> : null}</View>;
  const rated = rows.filter((r) => r.points.length), starts = [...new Set(rated.flatMap((r) => r.points.map((p) => p.start)))].sort().reverse();
  const cell = { fontFamily: fonts.ui, fontSize: 12.5, color: c.text, width: 92, paddingVertical: 5, paddingRight: 8 } as const;
  return <MuseModal visible title={`Level 10 Insights · ${year}`} onClose={onClose}>
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {stat(latest.average, when(unit, latest.start), latest.change === null ? null : latest.change === 0 ? `Same as the ${unit} before` : `${signed(latest.change)} from the ${unit} before`)}
        {stat(data.average, `${year} so far`, data.change === null ? null : data.change === 0 ? 'Steady since your first rating' : `${signed(data.change)} since your first rating`)}
      </View>
      {weekly ? <YearChart data={data} area={area} known={known} /> : null}
      <View style={{ gap: 6 }}>{heading('By Life Area', weekly ? 'Choose an area to follow its line through the year.' : 'Your latest rating for each area.')}
        {rows.map((r) => { const a = known.get(r.id)!, on = picked === r.id, k = tone(areaTone(a.position)); return (
          <Pressable key={r.id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !r.points.length }} disabled={!r.points.length} onPress={() => { setPicked(on ? null : r.id); setAllNotes(false); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 6, borderRadius: 13, borderWidth: 1, borderColor: on ? k : 'transparent', backgroundColor: on ? mixColor(k, 0.1, c.surfaceControl) : 'transparent' }}>
            <IconTile name={areaVoice(a.label).glyph} tone={areaTone(a.position) as MuseTone} size={26} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 14.4, color: c.text }}>{a.label}</Text>
            {r.latest === null ? <Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>Not rated yet</Text> : <>
              <Text style={{ width: 24, textAlign: 'right', fontFamily: fonts.uiBold, fontSize: 14.4, color: c.text, ...num }}>{r.latest}</Text>
              <Text style={{ width: 82, textAlign: 'right', fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{r.change === null ? 'first rating' : r.change === 0 ? 'steady' : `${signed(r.change)} this year`}</Text></>}
          </Pressable>); })}
      </View>
      {weekly ? <View style={{ gap: 8 }}>{heading('Monthly averages', `Each month’s weeks, averaged${data.months.some((m) => m.own !== null) ? '. A star marks how you rated the month itself.' : '.'}`)}
        <View style={{ flexDirection: 'row', gap: 3 }}>{data.months.map((m) => <View key={m.month} accessible accessibilityLabel={m.average === null && m.own === null ? `${MONTHS[m.month - 1]}: not rated` : `${MONTHS[m.month - 1]}: ${m.average ?? 'no weeks'}${m.own !== null ? `, rated ${m.own} as a month` : ''}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <Text style={{ height: 14, fontFamily: fonts.uiSemibold, fontSize: 10.5, color: c.text, ...num }}>{m.average ?? ''}</Text>
          <View style={{ width: '100%', maxWidth: 22, height: 72, justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: c.divider }}>
            {m.average !== null ? <View style={{ height: `${m.average * 10}%`, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: tone(1) }} /> : null}
            {m.own !== null ? <Text style={{ position: 'absolute', left: 0, right: 0, bottom: m.own * 7.2 - 8, textAlign: 'center', fontSize: 12, lineHeight: 16, color: c.text }}>★</Text> : null}
          </View>
          <Text style={{ fontFamily: fonts.ui, fontSize: 9.9, color: c.muted, opacity: m.average === null && m.own === null ? 0.65 : 1 }}>{MONTHS[m.month - 1]}</Text></View>)}</View></View> : null}
      {notes.length ? <View style={{ gap: 8 }}>{heading(area ? `Your notes on ${area.label}` : 'Your notes')}
        {shown.map((n, i) => { const a = known.get(n.areaId)!; return <View key={i} style={{ gap: 3, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderLeftWidth: 3, borderColor: c.border, borderLeftColor: tone(areaTone(a.position)), backgroundColor: c.surfaceControl }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: 14.4, lineHeight: 21, color: c.text }}>{n.note}</Text><Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{a.label} · {n.rating} of 10 · {when(n.period, n.start)}</Text></View>; })}
        {notes.length > 3 ? <Text accessibilityRole="button" onPress={() => setAllNotes(!allNotes)} style={{ paddingVertical: 6, fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.link }}>{allNotes ? 'Show fewer' : `Show all ${notes.length} notes`}</Text> : null}</View> : null}
      <View style={{ gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: table }} onPress={() => setTable(!table)} style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={table ? 'chevron-down' : 'chevron-right'} size={14} color={c.muted} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.text }}>Read the values</Text></Pressable>
        {table ? <ScrollView horizontal showsHorizontalScrollIndicator><View>
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.divider }}>{[unit === 'week' ? 'Week of' : unit === 'month' ? 'Month' : 'Year', ...rated.map((r) => known.get(r.id)!.label)].map((t, i) => <Text key={i} style={{ ...cell, fontFamily: fonts.uiSemibold }}>{t}</Text>)}</View>
          {starts.map((s) => <View key={s} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.divider }}><Text style={{ ...cell, fontFamily: fonts.uiSemibold }}>{unit === 'week' ? day(s) : when(unit, s)}</Text>{rated.map((r) => <Text key={r.id} style={{ ...cell, ...num }}>{r.points.find((p) => p.start === s)?.value ?? '–'}</Text>)}</View>)}
        </View></ScrollView> : null}
      </View>
      <View style={{ gap: 10 }}><Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>Ratings are made in Reflections and shown here as you gave them.</Text>
        {Number(today.slice(0, 4)) === year ? <MuseButton primary label="Rate this week" onPress={() => { onClose(); router.push(growthHref('reflections', 'week', today) as never); }} /> : null}</View>
    </View>
  </MuseModal>;
}

const HEIGHT = 180;
const y = (v: number) => HEIGHT - ((v - 1) / 9) * HEIGHT;

/** The year's weeks: every area as a quiet line, with the average (or the area you chose) in front. Drag to read a week. */
function YearChart({ data, area, known }: { data: Level10Year; area?: Area; known: Map<string, Area> }) {
  const { theme } = useTheme(), c = theme.c, tone = useTone();
  const [width, setWidth] = useState(0), [at, setAt] = useState<number | null>(null);
  const lead: Point[] = area ? data.areas.find((a) => a.id === area.id)?.points ?? [] : data.weeks, name = area?.label ?? 'Average of your areas', color = area ? tone(areaTone(area.position)) : tone(1);
  const point = at === null || !lead.length ? null : lead[Math.min(at, lead.length - 1)]!;
  const px = (v: number) => 1 + v * Math.max(0, width - 9); // room for the last dot
  const path = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${px(p.at).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');
  const move = (e: GestureResponderEvent) => { const x = e.nativeEvent.locationX / (width || 1); if (lead.length) setAt(lead.reduce((best, p, k) => (Math.abs(p.at - x) < Math.abs(lead[best]!.at - x) ? k : best), 0)); };
  const step = (by: number) => setAt((v) => Math.max(0, Math.min(lead.length - 1, (v ?? lead.length) + by)));
  const shown = point ?? lead[lead.length - 1], key = (k: string, t: string, h: number) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 16, height: h, borderRadius: 2, backgroundColor: k }} /><Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.muted }}>{t}</Text></View>;
  return <View style={{ gap: 8 }}>
    <Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: rem(1), color: c.text }}>Week by week</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginBottom: 8 }}>{key(color, name, 3)}{key(mixColor(c.text, 0.28), area ? 'Your other areas' : 'Each Life Area', 2)}</View>
    <View style={{ flexDirection: 'row', gap: 8, height: HEIGHT }}>
      <View style={{ width: 16 }}>{[10, 7, 4, 1].map((v) => <Text key={v} style={{ position: 'absolute', right: 0, top: y(v) - 8, fontFamily: fonts.ui, fontSize: 11, lineHeight: 16, color: c.muted, ...num }}>{v}</Text>)}</View>
      <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={`${name}, week by week`} accessibilityValue={{ text: shown ? `${when('week', shown.start)}: ${shown.value} of 10` : '' }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={move} onResponderMove={move} onResponderRelease={() => setAt(null)} onResponderTerminate={() => setAt(null)}>
        {width ? <Svg pointerEvents="none" width={width} height={HEIGHT} style={{ overflow: 'visible' }}>
          {[10, 7, 4, 1].map((v) => <Line key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} stroke={c.divider} strokeWidth={1} />)}
          {data.areas.filter((a) => a.id !== area?.id && known.has(a.id)).map((a) => <Path key={a.id} d={path(a.points)} fill="none" stroke={mixColor(c.text, 0.16)} strokeWidth={1.25} strokeLinejoin="round" />)}
          <Path d={path(lead)} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {point ? <Line x1={px(point.at)} x2={px(point.at)} y1={0} y2={HEIGHT} stroke={c.divider} strokeWidth={1} /> : null}
          {shown ? <Circle cx={px(shown.at)} cy={y(shown.value)} r={6} fill={color} stroke={c.surfaceRaised} strokeWidth={2} /> : null}
        </Svg> : null}
        {point ? <View pointerEvents="none" style={{ position: 'absolute', top: -12, ...(point.at > 0.6 ? { right: (1 - point.at) * width + 10 } : { left: point.at * width + 10 }), paddingVertical: 5, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised }}><Text style={{ fontFamily: fonts.ui, fontSize: 12.5, color: c.text }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: c.text }}>{point.value}</Text> {when('week', point.start)}</Text></View> : null}
      </View>
    </View>
    <View style={{ flexDirection: 'row', marginLeft: 24 }}>{MONTHS.map((m, k) => <Text key={m} numberOfLines={1} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 11, color: k % 2 ? 'transparent' : c.muted }}>{m}</Text>)}</View>
  </View>;
}
