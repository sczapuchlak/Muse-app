import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Line as SvgLine, Path } from 'react-native-svg';
import { areaTone } from '@/lib/aspirations/atlas';
import { growthHref } from '@/lib/envision';
import { belongsIn, intentionRange, intentionTitle, type IntentionRange } from '@/lib/intentions/periods';
import { unratedMonths, type Insights } from '@/lib/life-atlas/insights';
import { level10Year, spansOf, type RatingRow } from '@/lib/reflections/level10';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { mixColor } from '@native/components/MusePrimitives';
import { fonts } from '@native/theme/tokens';
import { useGrowthInks } from '@native/features/planner/pages/growth';
import { go } from '@native/features/envision/compass/stories/parts';
import { Level10Insights } from '../atlas/Level10Insights';
import type { useAtlas } from '../atlas/store';

type Area = ReturnType<typeof useAtlas>['areas'][number];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MOST = 3, H = 180, GUTTER = 26, num = { fontVariant: ['tabular-nums' as const] };
const DASH: (string | undefined)[] = [undefined, '7 6', '1 6'];
const y = (v: number) => H - ((v - 1) / 9) * H, signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

/**
 * How life felt (web: YearRatings.tsx): Level 10 ratings across the period on their own 1–10 scale, up to three areas
 * beside each other. Months nobody rated stay empty, never zero. Level 10 Insights, with the same averages, opens here.
 */
export function YearRatings({ insights, range, ratings, areas, today }: { insights: Insights; range: IntentionRange; ratings: RatingRow[]; areas: Area[]; today: string }) {
  const { c, line } = useGrowthInks(), chart = [c.chart1, c.chart2, c.chart3, c.chart4, c.chart5, c.chart6, c.chart7, c.chart8], ink = (a: Area) => chart[(areaTone(a.position) - 1) % 8]!;
  const known = areas.filter((a) => insights.areas.some((t) => t.id === a.id)), year = Number(insights.ratings[0]?.start.slice(0, 4) ?? range.start.slice(0, 4));
  const [full, setFull] = useState(false), [at, setAt] = useState<number | null>(null), [w, setW] = useState(0), [sources, setSources] = useState(false), [chosen, setChosen] = useState<string[] | null>(null);
  // Starts on the areas Muse has something to say about, so the sentence above and the line below agree.
  const first = useMemo(() => [...new Set([...insights.patterns.map((p) => p.areaId), ...[...insights.areas].sort((a, b) => b.count - a.count || b.average - a.average).map((a) => a.id)])].slice(0, 2), [insights]);
  const picked = (chosen ?? first).filter((id) => known.some((a) => a.id === id)), shown = picked.length ? picked : first;
  const byMonth = range.period === 'year' || range.period === 'quarter', data = useMemo(() => level10Year(ratings, areas.map((a) => a.id), year), [ratings, areas, year]), lead = data.latest?.period ?? 'week';
  const from = byMonth ? Number(range.start.slice(5, 7)) - 1 : 0, starts = byMonth ? [] : [...new Set(data.areas.flatMap((a) => a.points.map((p) => p.start)))].filter((s) => belongsIn(lead, s, range)).sort();
  const marks = byMonth ? MONTHS.slice(from, from + (range.period === 'year' ? 12 : 3)) : starts.map((s) => intentionTitle(intentionRange(lead, s)).replace(/, \d{4}$/, ''));
  const lines = shown.flatMap((id, slot) => { const area = known.find((a) => a.id === id), trend = insights.areas.find((t) => t.id === id); if (!area || !trend) return []; const points = data.areas.find((a) => a.id === id)?.points ?? [], spans = spansOf(points, lead); return [{ area, slot, trend, spans, values: byMonth ? spans.months.slice(from, from + marks.length) : starts.map((s) => points.find((p) => p.start === s)?.value ?? null) }]; });
  const x = (i: number) => (marks.length < 2 ? w / 2 : w * (0.03 + (i / (marks.length - 1)) * 0.94)), i = at === null ? null : Math.min(at, marks.length - 1), missing = unratedMonths(insights.ratings, range, today);
  const path = (v: (number | null)[]) => v.map((n, k) => (n === null ? '' : `${k && v[k - 1] !== null ? 'L' : 'M'}${x(k).toFixed(1)} ${y(n).toFixed(1)}`)).join('');
  const near = (px: number) => setAt(marks.reduce((best, _, k) => (Math.abs(x(k) - px) < Math.abs(x(best) - px) ? k : best), 0));
  const pick = (id: string) => { tap(); setChosen(shown.includes(id) ? (shown.length > 1 ? shown.filter((s) => s !== id) : shown) : [...shown, id].slice(-MOST)); };
  const note = { fontSize: 13.4, lineHeight: 19.5, color: c.muted } as const, isYear = range.period === 'year', cell = { width: isYear ? 38 : 72, textAlign: 'right', fontSize: 13.1, color: c.text, ...num } as const;
  return <>
    {insights.patterns.length ? <View style={{ gap: 4 }}>{insights.patterns.map((p) => <Text key={p.areaId} style={{ fontSize: 15.5, lineHeight: 22.5, color: c.text }}>{p.text}</Text>)}</View> : null}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={`Life Areas on the chart, up to ${MOST}`} contentContainerStyle={{ gap: 7 }}>{known.map((a) => { const on = shown.includes(a.id); return <Pressable key={a.id} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={{ top: 2, bottom: 2 }} onPress={() => pick(a.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 40, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: on ? mixColor(c.text, 0.38, c.background) : line, backgroundColor: on ? c.surfaceSubtle : 'transparent' }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: ink(a), backgroundColor: on ? ink(a) : 'transparent' }} /><Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.7, color: on ? c.text : c.muted }}>{a.label}</Text></Pressable>; })}</ScrollView>
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 18, marginBottom: 16 }}>{lines.map((l) => <View key={l.area.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Svg width={26} height={6}><Path d="M1 3H25" stroke={ink(l.area)} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={DASH[l.slot]} /></Svg><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.7, color: c.text }}>{l.area.label}</Text></View>)}</View>
      <View style={{ height: H, marginLeft: GUTTER }} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={`Ratings by ${byMonth ? 'month' : lead}, from 1 to 10`} accessibilityValue={{ text: i === null ? 'Swipe up or down to read each one' : `${marks[i]}: ${lines.map((l) => `${l.area.label} ${l.values[i] ?? 'not rated'}`).join(', ')}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => setAt((v) => Math.max(0, Math.min(marks.length - 1, v === null ? 0 : v + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
        {[10, 7, 4, 1].map((v) => <Text key={v} style={{ position: 'absolute', left: -GUTTER, top: y(v) - 8, width: 18, textAlign: 'right', fontSize: 11.5, lineHeight: 16, color: c.muted, ...num }}>{v}</Text>)}
        {w ? <Svg width={w} height={H} style={{ position: 'absolute', overflow: 'visible' }}>{[10, 7, 4, 1].map((v) => <SvgLine key={v} x1={0} x2={w} y1={y(v)} y2={y(v)} stroke={c.divider} strokeWidth={1} />)}{i !== null ? <SvgLine x1={x(i)} x2={x(i)} y1={0} y2={H} stroke={c.muted} strokeWidth={1} /> : null}{lines.map((l) => <Path key={l.area.id} d={path(l.values)} fill="none" stroke={ink(l.area)} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={DASH[l.slot]} />)}</Svg> : null}
        {w ? lines.flatMap((l) => l.values.map((v, k) => { if (v === null) return null; const r = i === k ? 6 : 4; return <View key={`${l.area.id}${k}`} style={{ position: 'absolute', left: x(k) - r, top: y(v) - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: ink(l.area) }} />; })) : null}
        <Pressable accessible={false} onPress={(e) => { tap(); near(e.nativeEvent.locationX); }} style={{ position: 'absolute', left: 0, right: 0, top: -8, bottom: -26 }} />
        {i !== null && w ? <View pointerEvents="none" style={{ position: 'absolute', top: 2, ...(x(i) > w * 0.55 ? { right: w - x(i) + 9 } : { left: x(i) + 9 }), gap: 2, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, borderWidth: 1, borderColor: line, backgroundColor: c.surfaceRaised }}><Text style={{ fontSize: 12, color: c.muted }}>{marks[i]}</Text>{lines.map((l) => <Text key={l.area.id} style={{ fontSize: 13, color: c.text }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 13, color: c.text, ...num }}>{l.values[i] ?? '–'}</Text> {l.area.label}</Text>)}</View> : null}
      </View>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 18, marginTop: 8, marginLeft: GUTTER }}>{w ? marks.map((m, k) => (marks.length > 4 && k % 2 ? null : <Text key={`${m}${k}`} style={{ position: 'absolute', left: x(k) - 40, width: 80, textAlign: 'center', fontSize: 11.5, color: c.muted }}>{m}</Text>)) : null}</View>
    </View>
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingVertical: 7 }}><Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 12.2, color: c.muted }}>Average</Text>{(isYear ? ['Q1', 'Q2', 'Q3', 'Q4'] : []).map((q) => <Text key={q} style={{ ...cell, fontFamily: fonts.uiSemibold, fontSize: 12.2, color: c.muted }}>{q}</Text>)}<Text style={{ ...cell, width: isYear ? 52 : 72, fontFamily: fonts.uiSemibold, fontSize: 12.2, color: c.muted }}>{isYear ? (year === Number(today.slice(0, 4)) ? 'To date' : 'Year') : 'Overall'}</Text><Text style={{ ...cell, width: isYear ? 54 : 84, fontFamily: fonts.uiSemibold, fontSize: 12.2, color: c.muted }}>Change</Text></View>
      {lines.map((l) => { const change = l.trend.change === null ? 'first' : l.trend.change === 0 ? 'steady' : signed(l.trend.change); return <View key={l.area.id} accessible accessibilityLabel={`${l.area.label}: average ${l.trend.average}, change ${change}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderColor: c.divider }}><Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 13.4, lineHeight: 18, color: c.text }}>{l.area.label}</Text>{isYear ? l.spans.quarters.map((q, k) => <Text key={k} style={{ ...cell, color: q.average === null ? c.muted : c.text }}>{q.average ?? '–'}</Text>) : null}<Text style={{ ...cell, width: isYear ? 52 : 72, fontFamily: fonts.uiBold }}>{l.trend.average}</Text><Text style={{ ...cell, width: isYear ? 54 : 84 }}>{change}</Text></View>; })}
    </View>
    <Text style={note}>A rating is how an area felt to you, not whether a goal was met.{missing.length ? ` Not rated: ${missing.join(', ')}.` : ''}</Text>
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: sources }} onPress={() => { tap(); setSources(!sources); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 }}><View style={{ transform: [{ rotate: sources ? '0deg' : '-90deg' }] }}><Icon name="chevron" size={14} color={c.muted} /></View><Text style={{ fontSize: 13.7, color: c.muted }}>{insights.ratings.length} saved {insights.ratings.length === 1 ? 'rating' : 'ratings'} behind this</Text></Pressable>
      {sources ? <View style={{ paddingLeft: 14, borderLeftWidth: 2, borderColor: line }}>{insights.ratings.map((h) => <Pressable key={`${h.period}${h.start}`} accessibilityRole="link" onPress={() => { tap(); go(growthHref('reflections', h.period, h.start, 'open')); }} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', gap: 1, opacity: pressed ? 0.7 : 1 })}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.text }}>{intentionTitle(intentionRange(h.period, h.start))}</Text><Text style={{ fontSize: 13.1, color: c.muted }}>averaged {h.average} across {h.ratings.length} {h.ratings.length === 1 ? 'area' : 'areas'}</Text></Pressable>)}</View> : null}
    </View>
    <Text accessibilityRole="button" onPress={() => { tap(); setFull(true); }} style={{ alignSelf: 'flex-start', paddingVertical: 8, fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.link ?? c.primary }}>Open Level 10 Insights</Text>
    {full ? <Level10Insights initialYear={year} today={today} areas={areas} onClose={() => setFull(false)} /> : null}
  </>;
}
