import React, { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import type { DreamEntry } from '@/lib/whimsy/models';
import type { DreamSeries } from '@/lib/whimsy/dream-persistence';
import { dreamCounts, dreamDisplayTitle, dreamMonths, dreamTypeMeta, dreamWeekdays, emotionPairs, paginate, symbolConstellation } from '@/lib/whimsy/dreams';
import { dateLabel } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { IconTile } from '@native/components/Icon';
import { mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { StatTile } from '../JournalKit';
import { DreamPager, DreamTypeBadge, PillToggle, Quiet, emotionName, monthTitle, shortDate, useDreamInk } from './parts';

type Selection = { kind: 'symbol' | 'emotion' | 'pair' | 'type' | 'month' | 'weekday' | 'series'; id: string; label: string };
const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const yearDate = (d: string) => `${dateLabel(d)}, ${d.slice(0, 4)}`;

/** Dream Atlas, the Map of Your Dreaming Mind: every pattern comes from saved dreams, and every pattern opens its dreams. */
export function DreamAtlas({ dreams, series, seriesOf, symbolName, onSymbol, today, onOpen, onRemoveSeries, newSeries }: { dreams: DreamEntry[]; series: DreamSeries[]; seriesOf: (id: string) => string; symbolName: (id: string) => string; onSymbol: (id: string) => void; today: string; onOpen: (d: DreamEntry) => void; onRemoveSeries: (s: DreamSeries) => void; newSeries: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, ink = useDreamInk(), { width } = useWindowDimensions();
  const [sel, setSel] = useState<Selection | null>(null), [pageNo, setPageNo] = useState(0);
  const counts = dreamCounts(dreams), constellation = symbolConstellation(dreams), pairs = emotionPairs(dreams).slice(0, 5), months = dreamMonths(dreams, today), weekdays = dreamWeekdays(dreams);
  const pick = (s: Selection) => { setSel((cur) => cur && cur.kind === s.kind && cur.id === s.id ? null : s); setPageNo(0); };
  const isSel = (kind: Selection['kind'], id: string) => sel?.kind === kind && sel.id === id;
  const matching = !sel ? [] : dreams.filter((d) => sel.kind === 'symbol' ? d.symbolIds.includes(sel.id) : sel.kind === 'emotion' ? d.emotions.includes(sel.id) : sel.kind === 'pair' ? sel.id.split('|').every((e) => d.emotions.includes(e)) : sel.kind === 'type' ? (d.classifications ?? (d.lucid ? ['Lucid'] : [])).includes(sel.id) : sel.kind === 'month' ? d.date.startsWith(sel.id) : sel.kind === 'weekday' ? (new Date(`${d.date}T12:00:00Z`).getUTCDay() + 6) % 7 === Number(sel.id) : seriesOf(d.id) === sel.id).sort((a, b) => b.date.localeCompare(a.date));
  const page = paginate(matching, pageNo, 6);
  if (!dreams.length) return <View style={{ alignItems: 'center', gap: 10, padding: 28, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
    <Text style={{ fontSize: 30, color: c.secondary }}>✦</Text><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 22, textAlign: 'center', color: c.text }}>A few nights of dreaming will help the patterns emerge.</Text>
    <Text style={{ fontSize: 14, textAlign: 'center', color: c.muted }}>The Atlas maps only the dreams you choose to record. Blank nights stay blank.</Text></View>;
  const maxMonth = Math.max(1, ...months.map((m) => m.count)), maxDay = Math.max(1, ...weekdays), maxEmotion = counts.emotions[0]?.[1] ?? 1, typeTotal = counts.classifications.reduce((n, [, x]) => n + x, 0);
  const W = 420, H = 280, nodes = constellation.nodes.map((n, i, all) => { const a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(1, all.length); return { ...n, x: W / 2 + Math.cos(a) * (W / 2 - 70), y: H / 2 + Math.sin(a) * (H / 2 - 40), r: 4 + Math.min(10, n.count * 1.4) }; });
  const at = (id: string) => nodes.find((n) => n.id === id)!, focus = sel?.kind === 'symbol' ? sel.id : '', connected = new Set(constellation.links.filter((l) => l.a === focus || l.b === focus).flatMap((l) => [l.a, l.b]));
  const sky = Array.from({ length: 60 }, (_, i) => { const r = (n: number) => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v); }; return { x: Math.round(r(12.9898) * W), y: Math.round(r(78.233) * H), r: 0.4 + r(37.719) * 0.9, o: 0.25 + r(94.673) * 0.55 }; });
  const svgW = width - 32 - 30, svgH = svgW * H / W;
  const card = (icon: string, tone: number, title: string, note: string | null, children: React.ReactNode, bg?: string) => <View style={{ gap: 12, padding: 15, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.surface, 0.72), overflow: 'hidden' }}>
    {bg ? <CssGradient css={bg} style={{ position: 'absolute', inset: 0 }} /> : null}
    <View style={{ gap: 6 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><IconTile name={icon} size={30} glyph={15} tone={tone as 1} /><Text style={{ fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>{title}</Text></View>
      {note ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, lineHeight: 15, letterSpacing: 0.5, textTransform: 'uppercase', color: c.muted }}>{note}</Text> : null}</View>
    {children}</View>;
  const h5 = (t: string) => <Text style={{ marginTop: 4, fontFamily: fonts.uiBold, fontSize: 13, color: c.text }}>{t}</Text>;
  return <View style={{ gap: 14 }}>
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><IconTile name="map" size={40} glyph={20} tone={5} /><Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 26, lineHeight: 30, color: c.text }}>The map of your dreaming mind</Text></View>
      <Text style={{ fontSize: 14, lineHeight: 20, color: c.muted }}>Only dreams you chose to record appear here. Select any pattern to read the dreams behind it.</Text>
    </View>
    <View accessibilityLabel="Your dreaming at a glance" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <StatTile icon="crescent" tone={5} value={counts.total} label={counts.total === 1 ? 'Dream' : 'Dreams'} note={`across ${counts.months.length} ${counts.months.length === 1 ? 'month' : 'months'}`} />
      <StatTile icon="eye" tone={1} value={counts.lucid} label="Lucid" note={counts.total ? `${Math.round(100 * counts.lucid / counts.total)}% of dreams` : undefined} />
      <StatTile icon="constellation" tone={3} value={counts.symbols.filter(([, n]) => n > 1).length} label="Returning symbols" note={counts.symbols[0] ? `most often ${symbolName(counts.symbols[0][0])}` : undefined} />
      <StatTile icon="repeat" tone={7} value={series.length} label="Series" note="stories you linked" />
    </View>
    {dreams.length < 5 && <Quiet>A few more nights of dreaming will help the patterns emerge.</Quiet>}

    {card('constellation', 3, 'Symbol constellation', 'Stars are symbols in 2+ dreams; lines join symbols that shared at least two dreams.',
      nodes.length ? <Svg width={svgW} height={svgH} viewBox={`0 0 ${W} ${H}`} accessibilityLabel="Recurring symbols and the symbols they appear with">
        <G>{sky.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={c.text} opacity={s.o} />)}</G>
        {constellation.links.map((l) => { const a = at(l.a), b = at(l.b), lit = !focus || l.a === focus || l.b === focus; return <Line key={`${l.a}|${l.b}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.text} opacity={lit ? 0.55 : 0.22} strokeDasharray="1 5" strokeLinecap="round" strokeWidth={Math.min(4, 0.6 + l.count * 0.5)} />; })}
        {nodes.map((n, i) => { const tone = ink.chart(i % 8 + 1), on = isSel('symbol', n.id), dim = !!focus && n.id !== focus && !connected.has(n.id);
          return <G key={n.id} opacity={dim ? 0.35 : 1} onPress={() => pick({ kind: 'symbol', id: n.id, label: symbolName(n.id) })}>
            <Circle cx={n.x} cy={n.y} r={n.r + 9} fill="transparent" stroke={on ? c.text : 'transparent'} strokeDasharray="2 4" />
            <Circle cx={n.x} cy={n.y} r={n.r * 1.9} fill={tone} opacity={on ? 0.34 : 0.16} />
            <Polygon fill={tone} points={Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 4 * k - Math.PI / 2, rr = k % 2 ? n.r * .42 : n.r * 1.5; return `${(n.x + rr * Math.cos(a)).toFixed(1)},${(n.y + rr * Math.sin(a)).toFixed(1)}`; }).join(' ')} />
            <SvgText x={n.x} y={n.y + n.r + 13} textAnchor="middle" fontSize={12} fontFamily={fonts.ui} fill={c.text}>{symbolName(n.id)}</SvgText>
            <SvgText x={n.x} y={n.y + n.r + 24} textAnchor="middle" fontSize={10} fontFamily={fonts.ui} fill={c.muted}>{n.count}</SvgText>
          </G>; })}
      </Svg> : <Quiet>No familiar visitors just yet. Some symbols take their time returning.</Quiet>,
      `radial-gradient(circle at 50% 45%, ${mixColor(ink.chart(5), 0.16)}, transparent 72%), radial-gradient(circle at 85% 10%, ${mixColor(ink.chart(6), 0.12)}, transparent 60%)`)}

    {card('heart', 6, 'Emotional traces', null, <>
      {counts.emotions.length ? <View style={{ gap: 6 }}>{counts.emotions.slice(0, 8).map(([id, n], i) => { const tone = ink.chart(i % 8 + 1), on = isSel('emotion', id);
        return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick({ kind: 'emotion', id, label: emotionName(id) })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : 'transparent', backgroundColor: on ? mixColor(c.primary, 0.08) : 'transparent' }}>
          <Text numberOfLines={1} style={{ width: 96, fontSize: 13.5, color: c.text }}>{emotionName(id)}</Text>
          <View style={{ flex: 1, height: 8, borderRadius: 999, backgroundColor: mixColor(c.text, 0.1), overflow: 'hidden' }}><CssGradient css={`linear-gradient(90deg, ${mixColor(tone, 0.55)}, ${tone})`} style={{ width: `${Math.round(n / maxEmotion * 100)}%`, height: '100%', borderRadius: 999 }} /></View>
          <Text style={{ width: 22, textAlign: 'right', fontFamily: fonts.uiBold, fontSize: 13, color: c.text }}>{n}</Text>
        </Pressable>; })}</View> : <Quiet>No feelings recorded yet.</Quiet>}
      {pairs.length > 0 && <>{h5('Often felt together')}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{pairs.map((pr) => <PillToggle key={`${pr.a}|${pr.b}`} on={isSel('pair', `${pr.a}|${pr.b}`)} onPress={() => pick({ kind: 'pair', id: `${pr.a}|${pr.b}`, label: `${emotionName(pr.a)} + ${emotionName(pr.b)}` })}>
        <Text style={{ fontSize: 13, color: c.text }}>{emotionName(pr.a)} + {emotionName(pr.b)} <Text style={{ fontSize: 11, color: c.muted }}>{pr.count}</Text></Text></PillToggle>)}</View></>}
    </>)}

    {card('calendar', 2, 'When dreams are remembered', 'Last 12 months', <>
      <View accessibilityLabel="Dreams per month" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 110 }}>
        {months.map((m) => { const on = isSel('month', m.month);
          return <Pressable key={m.month} accessibilityRole="button" accessibilityLabel={`${monthTitle(m.month)}: ${m.count} dreams`} disabled={!m.count} onPress={() => pick({ kind: 'month', id: m.month, label: monthTitle(m.month) })} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
            <View style={{ width: '100%', height: `${Math.max(4, Math.round(m.count / maxMonth * 82))}%`, borderRadius: 6, overflow: 'hidden', borderWidth: on ? 1 : 0, borderColor: c.selectedBorder ?? c.primary, backgroundColor: m.count ? undefined : mixColor(c.text, 0.08) }}>{m.count ? <CssGradient css={`linear-gradient(180deg, ${ink.chart(2)}, ${mixColor(ink.chart(2), 0.45)})`} style={{ flex: 1 }} /> : null}</View>
            <Text style={{ fontSize: 10.5, color: c.muted }}>{monthTitle(m.month).slice(0, 1)}</Text></Pressable>; })}
      </View>
      {h5('By night of the week')}
      <View accessibilityLabel="Dreams by weekday" style={{ flexDirection: 'row', gap: 6 }}>
        {weekdays.map((n, i) => { const on = isSel('weekday', String(i));
          return <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${weekdayNames[i]}: ${n} dreams`} disabled={!n} onPress={() => pick({ kind: 'weekday', id: String(i), label: `${weekdayNames[i]} nights` })} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={{ width: '100%', aspectRatio: 1, borderRadius: 10, borderWidth: on ? 1 : 0, borderColor: c.selectedBorder ?? c.primary, backgroundColor: c.secondary, opacity: n ? 0.25 + 0.75 * n / maxDay : 0.08 }} />
            <Text style={{ fontSize: 10.5, color: c.muted }}>{weekdayNames[i]!.slice(0, 2)}</Text></Pressable>; })}
      </View>
    </>)}

    {card('pie', 1, 'Kinds of dreams', null, counts.classifications.length ? <>
      <View style={{ flexDirection: 'row', height: 12, borderRadius: 999, overflow: 'hidden', gap: 2 }}>{counts.classifications.map(([t, n]) => <View key={t} style={{ flexGrow: n, backgroundColor: ink.tone(dreamTypeMeta[t]?.tone ?? 'neutral') }} />)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{counts.classifications.map(([t, n]) => <PillToggle key={t} on={isSel('type', t)} onPress={() => pick({ kind: 'type', id: t, label: `${t} dreams` })}><DreamTypeBadge type={t} bare /><Text style={{ fontSize: 11, color: c.muted }}>{n} · {Math.round(n / typeTotal * 100)}%</Text></PillToggle>)}</View>
    </> : <Quiet>Mark a dream lucid, vivid or recurring to see its kind here.</Quiet>)}

    {card('repeat', 7, 'Recurring series', 'Dreams you linked into a story', <>
      {series.length ? <View style={{ gap: 10 }}>{series.map((s) => { const linked = dreams.filter((d) => seriesOf(d.id) === s.id).sort((a, b) => a.date.localeCompare(b.date)), first = linked[0]?.date, last = linked.at(-1)?.date, span = first && last ? Math.max(1, (Date.parse(last) - Date.parse(first)) / 864e5) : 1, on = isSel('series', s.id);
        return <View key={s.id} style={{ gap: 4 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick({ kind: 'series', id: s.id, label: s.name })} style={{ gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceSubtle }}>
            <Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: c.text }}>↻ {s.name}</Text>
            <Text style={{ fontSize: 11.5, letterSpacing: 0.4, color: c.muted }}>{linked.length} {linked.length === 1 ? 'dream' : 'dreams'}{first ? ` · ${yearDate(first)}${last && last !== first ? ` – ${yearDate(last)}` : ''}` : ''}</Text>
            <View style={{ height: 12, justifyContent: 'center' }}><View style={{ height: 2, borderRadius: 1, backgroundColor: mixColor(ink.chart(7), 0.3) }} />
              {linked.map((d) => <View key={d.id} style={{ position: 'absolute', left: `${first ? ((Date.parse(d.date) - Date.parse(first)) / 864e5) / span * 96 : 0}%`, width: 10, height: 10, borderRadius: 5, backgroundColor: ink.chart(7), shadowColor: ink.chart(7), shadowOpacity: 0.7, shadowRadius: 4 }} />)}</View>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => onRemoveSeries(s)} style={{ alignSelf: 'flex-start' }}><Text style={{ fontSize: 13, color: c.primary }}>Remove series</Text></Pressable>
        </View>; })}</View> : <Quiet>No series yet. Link related dreams while editing them, and their story appears here.</Quiet>}
      {newSeries}
    </>)}

    {sel && <View accessibilityLabel={`Dreams: ${sel.label}`} style={{ gap: 10, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: mixColor(c.secondary, 0.4, c.border), backgroundColor: mixColor(c.secondary, 0.05, c.surfaceSubtle) }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 10 }}>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 21, color: c.text }}>{sel.label}</Text>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{matching.length} {matching.length === 1 ? 'dream' : 'dreams'}</Text>
        {sel.kind === 'symbol' && <Pressable accessibilityRole="link" onPress={() => onSymbol(sel.id)}><Text style={{ fontSize: 13, color: c.primary }}>Open in the Encyclopedia →</Text></Pressable>}
        <Pressable accessibilityRole="button" onPress={() => setSel(null)} style={{ marginLeft: 'auto' }}><Text style={{ fontSize: 13, color: c.primary }}>Close</Text></Pressable>
      </View>
      {page.items.map((d) => <Pressable key={d.id} accessibilityRole="button" onPress={() => onOpen(d)} style={({ pressed }) => ({ gap: 3, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: pressed ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surface })}>
        <Text style={{ fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{shortDate(d.date)}, {d.date.slice(0, 4)}</Text>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: c.text }}>{dreamDisplayTitle(d)}</Text>
        <Text numberOfLines={2} style={{ fontSize: 13.5, lineHeight: 19, color: c.muted }}>{d.text}</Text>
      </Pressable>)}
      <DreamPager page={page} onPage={setPageNo} label="Revealed dream pages" />
    </View>}
  </View>;
}
