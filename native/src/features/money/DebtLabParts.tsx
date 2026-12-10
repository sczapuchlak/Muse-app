import React, { useId, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Line, Path, Stop, Text as SvgText } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { monthText, monthlyInterest, simulate, strategies, strategyInfo, type Debt, type Progress, type Projection, type Scenario, type Strategy } from '@/lib/debt-lab';
import { cardAccent, formatMoney, type MoneyState } from '@/lib/money';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { OverflowMenu } from '@native/components/OverflowMenu';
import { ChoiceMenu, MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';

/* Ports of components/money/cards/DebtLab.tsx + LabSide.tsx + BalanceChart.tsx, styled from DebtLab.css (phone widths). */

const GOOD = '#2fbf7f';
const icon: Record<Strategy, string> = { avalanche: 'summit', snowball: 'coins', hybrid: 'sparkle', custom: 'sort' };
const tone = { avalanche: 1, snowball: 2, hybrid: 5, custom: 4 } as const;
export const monthsText = (n: number) => n < 12 ? `${n} month${n === 1 ? '' : 's'}` : `${Math.floor(n / 12)} yr${n >= 24 ? 's' : ''}${n % 12 ? ` ${n % 12} mo` : ''}`;
function useC() { const { theme } = useTheme(); return { theme, c: theme.c as typeof theme.c & Record<string, string> }; }
const ink = (accent: string, text: string, p = .4) => mixColor(accent, p, text);

type All = Record<Strategy, Projection>;
/** .muse-debt-strategies: radio rows with icon, name + earned badge, blurb, and month + interest at the right. */
export function Strategies({ all, scenario, debts, order, customOrder, change }: { all: All; scenario: Scenario; debts: Debt[]; order: string[]; customOrder: string[]; change: (s: Partial<Scenario>) => void }) {
  const { c } = useC(), done = strategies.filter((s) => s !== 'custom' && all[s].problem === 'none'), cheapest = done.length ? Math.min(...done.map((s) => all[s].interestCents)) : null, soonest = done.length ? Math.min(...done.map((s) => all[s].firstPayoff?.months ?? Infinity)) : null;
  const badge = (s: Strategy) => { if (s === 'custom' || all[s].problem !== 'none') return null; const least = all[s].interestCents === cheapest && done.some((o) => all[o].interestCents !== cheapest), first = all[s].firstPayoff?.months === soonest && done.some((o) => all[o].firstPayoff?.months !== soonest); return least && first ? 'Least interest, first win' : least ? 'Least interest' : first ? 'Soonest win' : null; };
  return <View style={{ gap: 9 }}>
    <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 17.6 }}>Choose your strategy</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="Payoff strategy" style={{ gap: 8 }}>{strategies.map((s) => {
      const p = all[s], on = scenario.strategy === s, earned = badge(s);
      const body = <><Pressable accessibilityRole="radio" accessibilityLabel={strategyInfo[s].name} accessibilityState={{ checked: on }} onPress={() => change(s === 'custom' ? { strategy: s, customOrder: customOrder.length ? customOrder : order } : { strategy: s })} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, paddingHorizontal: 12, minHeight: 58 }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: on ? c.text : mixColor(c.text, .45, 'transparent'), backgroundColor: on ? c.text : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={12} color={c.background} /> : null}</View>
        <IconTile name={icon[s] as never} size={26} tone={tone[s]} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 7, rowGap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15 }}>{strategyInfo[s].name}</Text>{earned ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.24, lineHeight: 16.9, paddingHorizontal: 7, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(GOOD, .2, 'transparent') }} color={ink(GOOD, c.text)}>{earned}</Text> : null}</View>
          <Text tone="muted" style={{ fontSize: 12.16, lineHeight: 15.8 }}>{strategyInfo[s].blurb}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>{p.problem === 'none' ? <><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 15 }}>{monthText(p.debtFreeMonth!)}</Text><Text tone="muted" style={{ fontSize: 12.16 }}>{formatMoney(p.interestCents)}</Text></> : <Text tone="muted" style={{ fontSize: 12.16 }}>No date</Text>}</View>
      </Pressable>
        {on && s === 'hybrid' && debts.length > 1 ? <View style={{ marginLeft: 41, marginRight: 12, marginBottom: 8, marginTop: -4, alignSelf: 'flex-start' }}><ChoiceMenu chip icon="chevron" label="Clear first" value={order[0] ?? ''} options={debts.map((d) => ({ id: d.id, label: `First: ${d.name} · ${formatMoney(d.balanceCents)}` }))} onSelect={(id) => change({ hybridFirstId: id })} /></View> : null}</>;
      return on ? <LinearGradient key={s} colors={[mixColor(c.chart2, .26, 'transparent'), mixColor(c.chart5, .14, 'transparent')]} start={{ x: 0, y: .3 }} end={{ x: 1, y: .7 }} style={{ borderRadius: 14, borderWidth: 1, borderColor: mixColor(c.chart2, .8, c.text), shadowColor: c.chart2, shadowOpacity: .35, shadowRadius: 11 }}>{body}</LinearGradient> : <View key={s} style={{ borderRadius: 14, borderWidth: 1, borderColor: c.divider }}>{body}</View>;
    })}</View>
  </View>;
}

/** .muse-debt-payoff header: title, Saved/Not saved chip, Reset + Save on the right. */
export function PayoffHeader({ saved, changed, fails, onSave, onReset }: { saved: boolean; changed: boolean; fails: boolean; onSave: () => void; onReset: () => void }) {
  const { c } = useC(), on = saved && !changed;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, minHeight: 38 }}>
    <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 17.6 }}>{saved && changed ? 'Experiment' : 'Your payoff plan'}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderStyle: on ? 'solid' : 'dashed', borderColor: on ? mixColor(GOOD, .5, 'transparent') : c.border, backgroundColor: on ? mixColor(GOOD, .16, 'transparent') : 'transparent' }}>{on ? <MuseStar size={10} color="pink" /> : null}<Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.52 }} color={on ? ink(GOOD, c.text) : c.muted}>{saved ? changed ? 'Not saved' : 'Saved' : 'Not saved yet'}</Text></View>
    {changed || !saved ? <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {changed ? <Pressable accessibilityRole="button" onPress={onReset} style={{ minHeight: 34, justifyContent: 'center' }}><Text style={{ fontSize: 13.44, textDecorationLine: 'underline' }} color={c.link}>{saved ? 'Back to my plan' : 'Reset'}</Text></Pressable> : null}
      <MuseButton label={saved ? 'Save as my plan' : 'Save plan'} primary disabled={fails} onPress={onSave} />
    </View> : null}
  </View>;
}

/** .muse-debt-tiles on a phone: Debt-free by across the top, Total interest + Interest saved below. */
export function PayoffTiles({ p, minimums, estimated }: { p: Projection; minimums: Projection; estimated: boolean }) {
  const { c } = useC(), fails = p.problem !== 'none', savings = !fails && minimums.problem === 'none' ? minimums.interestCents - p.interestCents : null;
  const tile = (key: string, t: string, name: string, toneN: 2 | 3 | 4, dt: string, dd: string, small: string, big = false, colored = false) => <LinearGradient key={key} colors={[mixColor(t, .2, 'transparent'), mixColor(t, .04, 'transparent')]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexBasis: big ? '100%' : '46%', flexGrow: 1, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: mixColor(t, .4, 'transparent'), gap: 4 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><IconTile name={name as never} size={24} tone={toneN} /><Text numberOfLines={1} tone="muted" style={{ flex: 1, fontSize: 11.84 }}>{dt}</Text></View>
    <Text numberOfLines={1} style={{ fontFamily: fonts.editorialSemibold, fontSize: big ? 27.2 : 20, lineHeight: big ? 31 : 23, letterSpacing: -.4 }} color={colored ? ink(t, c.text, .48) : c.text}>{dd}</Text>
    <Text tone="muted" style={{ fontSize: 11.52, lineHeight: 15 }}>{small}</Text>
  </LinearGradient>;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
    {tile('date', c.chart2, 'calendar', 2, 'Debt-free by', fails ? 'No date yet' : monthText(p.debtFreeMonth!), fails ? 'These payments don’t outpace interest' : p.months ? `${monthsText(p.months)} · estimate` : 'this month', true, true)}
    {tile('interest', c.chart4, 'coins', 4, 'Total interest', fails ? '—' : formatMoney(p.interestCents), fails ? 'can’t be projected' : `${formatMoney(p.monthlyCents)} a month${estimated ? ', some estimated' : ''}`)}
    {tile('saved', c.chart3, 'leaf', 3, 'Interest saved', savings === null ? '—' : formatMoney(Math.max(0, savings)), fails ? '' : minimums.problem !== 'none' ? 'minimums alone never finish' : `vs. minimums only (${monthText(minimums.debtFreeMonth!)})`, false, true)}
  </View>;
}

const rankStyle = (a: string) => ({ colors: [mixColor(a, .7, '#ffffff'), a] as const });
function Rank({ a, children, size = 28 }: { a: string; children: React.ReactNode; size?: number }) {
  return <LinearGradient {...rankStyle(a)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>{typeof children === 'string' || typeof children === 'number' ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 13.44 }} color="#150f2b">{children}</Text> : children}</LinearGradient>;
}

/** LabSide PayoffOrder: rank dot, name + paid-off month, balance + APR, "…" (Pay this first / Leave out); Reorder = arrows. */
export function PayoffOrder({ state, p, debts, strategy, left, ready, onReorder, onExclude }: { state: MoneyState; p: Projection; debts: Debt[]; strategy: Strategy; left: { id: string; name: string }[]; ready: boolean; onReorder: (ids: string[]) => void; onExclude: (id: string, out: boolean) => void }) {
  const { theme, c } = useC(), order = p.order, [editing, setEditing] = useState(false);
  const move = (id: string, to: number) => { const i = order.indexOf(id); if (i < 0 || to < 0 || to >= order.length || i === to) return; const next = order.filter((x) => x !== id); next.splice(to, 0, id); onReorder(next); };
  const differs = order.some((id, i) => p.cards[id]?.payoffRank != null && p.cards[id].payoffRank !== i + 1);
  return <View style={{ gap: 0 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}><Text tone="muted" style={{ flex: 1, fontSize: 13.1 }}>{strategy === 'custom' ? 'Your order' : 'In priority order'}</Text>{order.length > 1 ? <Pressable accessibilityRole="button" accessibilityState={{ selected: editing, disabled: !ready }} disabled={!ready} onPress={() => setEditing(!editing)} style={{ minHeight: 36, justifyContent: 'center' }}><Text style={{ fontSize: 13.1, textDecorationLine: 'underline' }} color={c.link}>{editing ? 'Done' : 'Reorder'}</Text></Pressable> : null}</View>
    {order.map((id, i) => { const d = debts.find((x) => x.id === id); if (!d) return null; const a = accentColor(theme, cardAccent(state, id)), out = p.cards[id]; return <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, borderTopWidth: i ? 1 : 0, borderColor: c.divider }}>
      <Rank a={a}>{i + 1}</Rank>
      <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 14.72 }}>{d.name}</Text><Text numberOfLines={1} tone="muted" style={{ fontSize: 11.84 }}>{out?.payoffMonth ? `Paid off ${monthText(out.payoffMonth)}` : 'No payoff date'}</Text></View>
      <View style={{ alignItems: 'flex-end' }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 14.72 }}>{formatMoney(d.balanceCents)}</Text><Text tone="muted" style={{ fontSize: 11.84 }}>{d.apr}% APR</Text></View>
      {editing ? <View>{[['up', -1], ['down', 1]].map(([dir, n]) => { const off = n === -1 ? i === 0 : i === order.length - 1; return <Pressable key={dir as string} accessibilityRole="button" accessibilityLabel={`Move ${d.name} ${dir}`} disabled={off} onPress={() => move(id, i + (n as number))} style={{ width: 40, height: 26, alignItems: 'center', justifyContent: 'center', opacity: off ? .3 : 1 }}><View style={{ transform: [{ rotate: n === -1 ? '180deg' : '0deg' }] }}><Icon name="chevron" size={13} color={c.text} /></View></Pressable>; })}</View>
        : <OverflowMenu label={d.name} trigger={(open) => <Pressable accessibilityRole="button" accessibilityLabel={`More options for ${d.name}`} onPress={open} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="more" size={18} color={c.muted} /></Pressable>} actions={[...(i > 0 ? [{ id: 'first', label: 'Pay this first', onSelect: () => move(id, 0) }] : []), { id: 'out', label: 'Leave out of the plan', onSelect: () => onExclude(id, true) }]} />}
    </View>; })}
    {differs && !editing ? <Text tone="muted" style={{ fontSize: 12.48, marginTop: 6 }}>Finish dates can come in a different order: minimums clear small cards too.</Text> : null}
    {left.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 4, alignItems: 'center', marginTop: 6 }}><Text tone="muted" style={{ fontSize: 12.48 }}>Left out:</Text>{left.map((x) => <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Put ${x.name} back in the plan`} onPress={() => onExclude(x.id, false)} style={{ minHeight: 32, justifyContent: 'center' }}><Text style={{ fontSize: 12.48, textDecorationLine: 'underline' }} color={c.link}>+ {x.name}</Text></Pressable>)}</View> : editing ? <Text tone="muted" style={{ fontSize: 12.48, marginTop: 6 }}>Use the arrows. This becomes your Custom order.</Text> : null}
  </View>;
}

export type ChartSeries = { id: string; label: string; style: 'area' | 'dash' | 'dots'; points: { x: number; v: number }[] };
const short = (cents: number) => cents >= 100000_00 ? `$${Math.round(cents / 100000_00 * 10) / 10}M` : cents >= 100000 ? `$${(cents / 100000).toFixed(cents % 100000 === 0 || cents >= 1000000 ? 0 : 1)}k` : `$${Math.round(cents / 100)}`;
function nice(max: number) { const raw = Math.max(1, max) / 4, pow = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((n) => n * pow).find((n) => n >= raw)!; return { step, top: Math.ceil(max / step) * step }; }
/** BalanceChart: legend (or the tapped month) above, $ ticks left, month ticks below, gradient area + dashed comparison, milestone dots. */
export function BalanceChart({ series, stops, xLabel, milestones = [], label, height = 208 }: { series: ChartSeries[]; stops: { x: number; title: string; text: string }[]; xLabel: (x: number) => string; milestones?: { x: number; v: number; label: string }[]; label: string; height?: number }) {
  const { c } = useC(), id = useId().replace(/:/g, ''), [width, setWidth] = useState(320), [at, setAt] = useState<number | null>(null);
  const pad = { l: 46, r: 14, t: 10, b: 24 }, all = series.flatMap((s) => s.points), maxX = Math.max(1, ...all.map((p) => p.x)), { step, top } = nice(Math.max(1, ...all.map((p) => p.v)));
  const X = (x: number) => pad.l + (x / maxX) * (width - pad.l - pad.r), Y = (v: number) => pad.t + (1 - v / top) * (height - pad.t - pad.b), line = (pts: { x: number; v: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  const gap = Math.max(1, Math.ceil(maxX / Math.max(2, Math.min(6, Math.floor(width / 105))))), whole = Array.from({ length: Math.floor(maxX / gap) + 1 }, (_, i) => i * gap), end = Math.floor(maxX), xs = end - whole.at(-1)! >= gap * .75 ? [...whole, end] : whole;
  const pick = (px: number) => { if (!stops.length) return; const x = ((px - pad.l) / (width - pad.l - pad.r)) * maxX; let best = 0; stops.forEach((s, i) => { if (Math.abs(s.x - x) < Math.abs(stops[best].x - x)) best = i; }); setAt(best); };
  const stop = at === null ? null : stops[Math.min(at, stops.length - 1)], main = series[0];
  return <View style={{ gap: 4 }}>
    <View style={{ minHeight: 34, justifyContent: 'center' }}>{stop ? <Text tone="muted" style={{ fontSize: 12.8, lineHeight: 16.6 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.8 }}>{stop.title}</Text> {stop.text}</Text> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }}>{series.map((s) => <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{s.style === 'dash' ? <View style={{ width: 18, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: c.muted }} /> : s.style === 'dots' ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.chart2 }} /> : <LinearGradient colors={[c.chart2, c.chart5]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 18, height: 3, borderRadius: 3 }} />}<Text tone="muted" style={{ fontSize: 12.8 }}>{s.label}</Text></View>)}</View>}</View>
    <View accessible accessibilityRole="adjustable" accessibilityLabel={`${label}. Swipe up or down to read each month.`} accessibilityValue={{ text: stop ? `${stop.title} ${stop.text}` : undefined }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => setAt((o) => Math.max(0, Math.min(stops.length - 1, o === null ? 0 : o + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={(e) => setWidth(Math.max(220, Math.round(e.nativeEvent.layout.width)))} onStartShouldSetResponder={() => true} onResponderGrant={(e) => pick(e.nativeEvent.locationX)} onResponderMove={(e) => pick(e.nativeEvent.locationX)} style={{ height, borderRadius: 10, overflow: 'hidden' }}>
      <Svg width={width} height={height}>
        <Defs><SvgGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.chart2} stopOpacity={.5} /><Stop offset="1" stopColor={c.chart5} stopOpacity={.06} /></SvgGradient><SvgGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={c.chart2} /><Stop offset="1" stopColor={c.chart5} /></SvgGradient></Defs>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => <React.Fragment key={v}><Line x1={pad.l} x2={width - pad.r} y1={Y(v)} y2={Y(v)} stroke={c.divider} strokeWidth={1} /><SvgText x={pad.l - 8} y={Y(v) + 4} textAnchor="end" fill={c.muted} fontSize={11} fontFamily={fonts.uiMedium}>{short(v)}</SvgText></React.Fragment>)}
        {xs.map((x, i) => <SvgText key={x} x={X(x)} y={height - 6} textAnchor={i === 0 ? 'start' : X(x) > width - 40 ? 'end' : 'middle'} fill={c.muted} fontSize={11} fontFamily={fonts.uiMedium}>{xLabel(x)}</SvgText>)}
        {main && main.points.length > 1 && main.style === 'area' ? <Path d={`${line(main.points)}L${X(main.points.at(-1)!.x)} ${Y(0)}L${X(main.points[0].x)} ${Y(0)}Z`} fill={`url(#${id}f)`} /> : null}
        {[...series].reverse().map((s) => s.points.length > 1 ? <Path key={s.id} d={line(s.points)} fill="none" strokeLinejoin="round" strokeLinecap="round" stroke={s.style === 'area' ? `url(#${id}s)` : s.style === 'dash' ? c.muted : c.chart2} strokeWidth={s.style === 'dash' ? 2 : 2.5} strokeDasharray={s.style === 'dash' ? '5 5' : undefined} /> : null)}
        {series.filter((s) => s.style === 'dots').flatMap((s) => s.points.map((p) => <Circle key={`${s.id}${p.x}`} cx={X(p.x)} cy={Y(p.v)} r={4.5} fill="#fff" stroke={c.chart2} strokeWidth={2} />))}
        {milestones.map((m) => <Circle key={m.label} cx={X(m.x)} cy={Y(m.v)} r={4.5} fill="#fff" stroke={c.chart2} strokeWidth={2} />)}
        {stop ? <Line x1={X(stop.x)} x2={X(stop.x)} y1={pad.t} y2={height - pad.b} stroke={mixColor(c.text, .45, 'transparent')} strokeWidth={1} /> : null}
        {stop ? series.map((s) => { const p = s.points.find((q) => q.x === stop.x); return p ? <Circle key={s.id} cx={X(p.x)} cy={Y(p.v)} r={5.5} fill={s.style === 'dash' ? c.muted : '#fff'} stroke={s.style === 'dash' ? 'none' : c.chart2} strokeWidth={2} /> : null; }) : null}
      </Svg>
    </View>
  </View>;
}

function Donut({ parts, children }: { parts: { id: string; share: number; color: string }[]; children: React.ReactNode }) {
  const { c } = useC(), R = 52, C = 2 * Math.PI * R, shown = parts.filter((p) => p.share > 0), arcs = shown.map((p, i) => ({ ...p, len: Math.max(.5, p.share * C - (shown.length > 1 ? 4 : 0)), at: shown.slice(0, i).reduce((n, q) => n + q.share, 0) * C }));
  return <View style={{ width: 128, height: 128, alignItems: 'center', justifyContent: 'center' }}><Svg width={128} height={128} viewBox="0 0 128 128" style={{ position: 'absolute' }}><Circle cx={64} cy={64} r={R} fill="none" stroke={mixColor(c.chart5, .24, 'transparent')} strokeWidth={17} />{arcs.map((p) => <Circle key={p.id} cx={64} cy={64} r={R} fill="none" stroke={p.color} strokeWidth={17} strokeDasharray={`${p.len.toFixed(2)} ${C.toFixed(2)}`} strokeDashoffset={(-p.at).toFixed(2)} transform="rotate(-90 64 64)" />)}</Svg><View style={{ alignItems: 'center' }}>{children}</View></View>;
}
/** LabSide AtAGlance: with a plan, how far it has come; without one, what the balance is made of. */
export function AtAGlance({ state, debts, p, progress }: { state: MoneyState; debts: Debt[]; p: Projection; progress: Progress | null }) {
  const { theme, c } = useC(), interest = debts.reduce((n, d) => n + monthlyInterest(d.balanceCents, d.apr), 0);
  const big = (t: string) => <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 28, lineHeight: 31 }}>{t}</Text>, sm = (t: string) => <Text tone="muted" style={{ fontSize: 12.48 }}>{t}</Text>;
  const rows = (items: [string, string][]) => <View style={{ flex: 1, minWidth: 0 }}>{items.map(([dt, dd], i) => <View key={dt} style={{ paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: c.divider }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 17.9 }}>{dd}</Text><Text numberOfLines={1} tone="muted" style={{ fontSize: 12.16 }}>{dt}</Text></View>)}</View>;
  if (progress) { const pct = progress.percent; return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}><Donut parts={[{ id: 'paid', share: (pct ?? 0) / 100, color: c.chart2 }]}>{pct === null ? <>{big('Up')}{sm(formatMoney(-progress.downCents))}</> : <>{big(`${Math.round(pct)}%`)}{sm('paid off')}</>}</Donut>{rows([[progress.downCents < 0 ? 'more owed' : 'paid down', formatMoney(Math.abs(progress.downCents))], ['remaining', formatMoney(progress.currentCents)], ['when the plan began', formatMoney(progress.baselineCents)]])}</View>; }
  const total = p.startCents || 1, topD = [...debts].sort((a, b) => b.balanceCents - a.balanceCents);
  return <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}><Donut parts={topD.map((d) => ({ id: d.id, share: d.balanceCents / total, color: accentColor(theme, cardAccent(state, d.id)) }))}>{big(String(debts.length))}{sm(debts.length === 1 ? 'card' : 'cards')}</Donut>{rows([['total in the plan', formatMoney(p.startCents)], ['interest a month, about', formatMoney(interest)], [`largest: ${topD[0]?.name ?? ''}`, `${Math.round(((topD[0]?.balanceCents ?? 0) / total) * 100)}%`]])}</View><Text tone="muted" style={{ fontSize: 12.48 }}>Save a plan to track how much you’ve paid off.</Text></View>;
}

/** LabSide WhatIf: four tinted tiles; the chosen extra glows. */
export function WhatIf({ debts, scenario, today, change }: { debts: Debt[]; scenario: Scenario; today: string; change: (s: Partial<Scenario>) => void }) {
  const { c } = useC(), none = simulate(debts, { ...scenario, extraCents: 0 }, today);
  return <View style={{ gap: 10 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{[5000, 10000, 25000, 50000].map((extra) => { const p = simulate(debts, { ...scenario, extraCents: extra }, today), ok = p.problem === 'none', sooner = ok && none.problem === 'none' ? none.months! - p.months! : null, on = scenario.extraCents === extra;
    return <Pressable key={extra} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => change({ extraCents: extra })} style={{ flexBasis: '46%', flexGrow: 1 }}><LinearGradient colors={on ? [mixColor(c.chart2, .4, 'transparent'), mixColor(c.chart5, .18, 'transparent')] : [mixColor(c.chart4, .12, 'transparent'), 'transparent']} start={{ x: .4, y: 0 }} end={{ x: .6, y: 1 }} style={{ minHeight: 92, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 15, borderWidth: 1, borderColor: on ? mixColor(c.chart2, .8, c.text) : mixColor(c.chart4, .3, c.divider), alignItems: 'center', justifyContent: 'center', gap: 1, shadowColor: c.chart2, shadowOpacity: on ? .4 : 0, shadowRadius: 12 }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15.36 }}>+{formatMoney(extra).replace('.00', '')}/mo</Text><Text tone="muted" style={{ fontSize: 11.52 }}>Debt-free</Text><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 17.6 }}>{ok ? monthText(p.debtFreeMonth!) : 'No date'}</Text><Text tone="muted" style={{ fontSize: 11.52, lineHeight: 15, textAlign: 'center' }}>{!ok ? 'still not enough' : sooner === null ? `${formatMoney(p.interestCents)} interest` : `${monthsText(sooner)} sooner, ${formatMoney(none.interestCents - p.interestCents)} less`}</Text>
    </LinearGradient></Pressable>; })}</View><Text tone="muted" style={{ fontSize: 12.48 }}>Compared with no extra. Choosing one is an experiment until you save it.</Text></View>;
}

/** LabSide RoadToZero (phone): a vertical line of rank dots, each card's finish, and the trophy at the end. */
export function RoadToZero({ state, debts, p, cleared }: { state: MoneyState; debts: Debt[]; p: Projection; cleared: { id: string; name: string; balanceCents: number }[] }) {
  const { theme, c } = useC();
  const steps = [...cleared.map((x) => ({ id: x.id, name: x.name, when: 'Paid off', note: `${formatMoney(x.balanceCents)} when the plan began`, done: true, months: -1 })), ...debts.map((d) => ({ id: d.id, name: d.name, months: p.cards[d.id]?.months ?? Infinity, when: p.cards[d.id]?.payoffMonth ? monthText(p.cards[d.id].payoffMonth!) : 'No date yet', note: p.cards[d.id]?.payoffMonth ? `${formatMoney(p.cards[d.id].interestCents)} interest` : 'at these payments', done: false })).sort((a, b) => a.months - b.months)];
  const all = [...steps.map((s, i) => ({ ...s, dot: <Rank a={s.done ? mixColor(GOOD, .8, '#ffffff') : accentColor(theme, cardAccent(state, s.id))} size={32}>{s.done ? <Icon name="check" size={13} color="#150f2b" /> : i + 1}</Rank> })), ...(p.problem === 'none' ? [{ id: 'finish', name: 'Debt-free', when: monthText(p.debtFreeMonth!), note: `${formatMoney(p.interestCents)} interest in all`, done: false, months: 0, dot: <LinearGradient colors={['#ffe9a8', '#f2a33a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: '#f2c14e', shadowOpacity: .7, shadowRadius: 9 }}><Icon name="trophy" size={17} color="#150f2b" /></LinearGradient> }] : [])];
  return <View style={{ gap: 12 }}>{all.map((s, i) => <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <View style={{ width: 40, alignItems: 'flex-start', justifyContent: 'center' }}>{i ? <LinearGradient colors={[c.chart2, c.chart5]} style={{ position: 'absolute', left: 15, bottom: 32, width: 2, height: 30, opacity: .55 }} /> : null}{s.dot}</View>
    <View style={{ flex: 1, minWidth: 0 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 14.4 }}>{s.name}</Text><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 16 }}>{s.when}</Text></View><Text numberOfLines={1} tone="muted" style={{ fontSize: 11.84 }}>{s.note}</Text></View>
  </View>)}</View>;
}
