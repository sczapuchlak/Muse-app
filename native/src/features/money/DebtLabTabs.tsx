import React from 'react';
import { Alert, View } from 'react-native';
import { shortDate } from '@/lib/display-date';
import { shiftDate } from '@/lib/dates';
import { cardAccent, formatMoney, type MoneyState } from '@/lib/money';
import { reconcile } from '@/lib/money-reconcile';
import { advise, monthKey, monthsBetween, monthText, nextCardDue, planProgress, planProjection, strategies, strategyInfo, type Debt, type DebtPlan, type Projection, type Scenario, type Strategy } from '@/lib/debt-lab';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { OverflowMenu } from '@native/components/OverflowMenu';
import { TextButton } from '@native/components/WebControls';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { MoneyPages } from './MoneyOverview';
import { BalanceChart, monthsText } from './DebtLabParts';
import type { useDebtLab } from './useDebtLab';
import type { MoneyEditing } from './MoneyManage';

/* Ports of components/money/cards/LabTabs.tsx (LabProgress, LabPayments, LabInsights), styled from DebtLab.css at phone width (≤640). */

type Lab = ReturnType<typeof useDebtLab>;
type View_ = { debts: Debt[]; projection: Projection; all: Record<Strategy, Projection>; scenario: Scenario };
const useC = () => { const { theme } = useTheme(); return { theme, c: theme.c as typeof theme.c & Record<string, string> }; };
const newPayment = (today: string, cardId = '', amountCents = 0, date = today): MoneyEditing => ({ kind: 'payment', r: { id: crypto.randomUUID(), date, cardId, amountCents } });

/** .muse-debt-dot-ink: the card's own colour. */
function Dot({ state, id }: { state: MoneyState; id?: string }) { const { theme } = useC(), a = cardAccent(state, id ?? ''); return <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: a ? accentColor(theme, a) : theme.c.primary }} />; }
/** .muse-debt-tab header: h3 + a compact button. */
function Head({ title, children }: { title: string; children?: React.ReactNode }) { return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 17.6, lineHeight: 23, flexShrink: 1 }}>{title}</Text>{children}</View>; }
const Small = ({ title, onPress, primary }: { title: string; onPress: () => void; primary?: boolean }) => <MuseButton label={title} primary={primary} onPress={onPress} height={36} style={{ paddingHorizontal: 13 }} textStyle={{ fontSize: 13.1 }} />;

/** The saved plan against what has really happened since. */
export function LabProgress({ lab, state, today, ready, onSave }: { lab: Lab; state: MoneyState; today: string; ready: boolean; onSave: () => void }) {
  const { c } = useC(), plan = lab.active, past = lab.plans.filter((p) => p.endedOn);
  const earlier = past.length > 0 && <MoneyPages items={past} size={2} label="Earlier plans" render={(p: DebtPlan) => <View key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><View style={{ flexShrink: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.1 }}>{strategyInfo[p.strategy].name}, +{formatMoney(p.extraCents)} a month</Text><Text tone="muted" style={{ fontSize: 11.5 }}>{shortDate(p.startedOn)} – {shortDate(p.endedOn!)}</Text></View><View style={{ alignItems: 'flex-end' }}><Text style={{ fontSize: 13.1 }}>{formatMoney(p.cards.reduce((n, x) => n + x.balanceCents, 0))}</Text><Text tone="muted" style={{ fontSize: 11.5 }}>at the start</Text></View></View>} />;
  if (!plan) return <View style={{ gap: 12, alignItems: 'center', paddingVertical: 8 }}><Text tone="muted" style={{ textAlign: 'center', fontSize: 14.4, lineHeight: 21 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4 }}>Nothing to compare yet.</Text> Save a plan and Muse keeps today’s balances, rates and forecast, then shows how your real balances move against it.</Text><MuseButton label="Save this plan" primary disabled={!ready} onPress={onSave} />{earlier}</View>;
  const p = planProgress(plan, state, today), projected = planProjection(plan), start = plan.startedOn;
  const months = Math.max(1, monthsBetween(start, today)), horizon = Math.min(projected.rows.length - 1, Math.max(months + 5, 6)), x = (date: string) => monthsBetween(start, date) + (Number(date.slice(8)) - Number(start.slice(8))) / 31;
  const actual = p.points.map((pt) => ({ x: Math.max(0, x(pt.date)), v: pt.balanceCents })), expected = projected.rows.slice(0, horizon + 1).map((r, i) => ({ x: i, v: r.balanceCents }));
  const facts: [string, string, string?][] = [['When it began', formatMoney(p.baselineCents), shortDate(start)], ['Now', formatMoney(p.currentCents), p.missingCards.length ? `without ${p.missingCards.join(', ')}` : ''], [p.downCents < 0 ? 'Debt is up' : 'Debt is down', formatMoney(Math.abs(p.downCents)), p.percent === null ? 'new charges outran payments' : `${p.percent.toFixed(p.percent < 10 ? 1 : 0)}% of the start`], ['Payments recorded', formatMoney(p.paymentsCents), 'includes interest'], ['New charges', formatMoney(p.chargesCents), ''], ...(p.correctionsCents ? [['Other changes', `${p.correctionsCents > 0 ? '+' : '−'}${formatMoney(Math.abs(p.correctionsCents))}`, 'edited opening balances'] as [string, string, string]] : [])];
  const strong = (t: string) => <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 18.4, lineHeight: 25 }}>{t}</Text>;
  return <View style={{ gap: 22 }}>
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 18.4, lineHeight: 25 }}>{p.aheadCents === null || today === start ? 'Saved today. Your first comparison comes next month.' : p.aheadCents > 0 ? <>{strong(`${formatMoney(p.aheadCents)} ahead`)} of the plan this month.</> : p.aheadCents < 0 ? <>{strong(`${formatMoney(-p.aheadCents)} behind`)} the plan this month.</> : <>{strong('Right on')} the plan this month.</>}</Text>
      {/* dl: three columns, each fact under a divider */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 }}>{facts.map(([k, v, note]) => <View key={k} style={{ width: '30%', flexGrow: 1, paddingVertical: 7, borderTopWidth: 1, borderColor: c.divider }}><Text tone="muted" style={{ fontSize: 12 }}>{k}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.editorialSemibold, fontSize: 17.9, lineHeight: 24 }}>{v}</Text>{note ? <Text tone="muted" style={{ fontSize: 11.5, lineHeight: 15 }}>{note}</Text> : null}</View>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 4 }}><Text tone="muted" style={{ fontSize: 12.5, flexShrink: 1 }}>{strategyInfo[plan.strategy].name}, +{formatMoney(plan.extraCents)} a month{plan.debtFreeMonth ? `, ${monthText(plan.debtFreeMonth)} when saved` : ''}</Text><TextButton label="End this plan" disabled={!ready} onPress={() => Alert.alert('End this plan?', 'Its original balances, rates and forecast will stay in history.', [{ text: 'Keep', style: 'cancel' }, { text: 'End plan', onPress: () => void lab.endPlan(plan, today) }])} /></View>
    </View>
    <View style={{ gap: 10 }}><BalanceChart height={170} label="Recorded balances against the saved plan" series={[{ id: 'actual', label: 'Recorded', style: actual.length > 1 ? 'area' : 'dots', points: actual }, { id: 'plan', label: 'Plan when saved', style: 'dash', points: expected }]} stops={p.points.map((pt, i) => ({ x: actual[i].x, title: shortDate(pt.date), text: `${formatMoney(pt.balanceCents)} recorded` }))} xLabel={(n) => n === 0 ? monthText(start.slice(0, 7)) : monthText(monthKey(start, n))} />{earlier}</View>
  </View>;
}

export function LabPayments({ view, state, today, onOpen, onPaychecks, onRemove }: { view: View_; state: MoneyState; today: string; onOpen: (r: MoneyEditing) => void; onPaychecks: () => void; onRemove?: (id: string) => void }) {
  const { c } = useC(), month = today.slice(0, 7), payments = [...state.payments].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const name = (id?: string) => state.cards.find((x) => x.id === id)?.name ?? 'Card';
  // Paychecks received this month, and the card payments planned from them. Read only: plans are made in Paychecks.
  const checks = state.paychecks.filter((p) => p.receivedDate.slice(0, 7) === month), planned = state.allocations.filter((a) => a.cardId && checks.some((x) => x.id === a.paycheckId));
  const rows = view.projection.order.map((id) => { const plans = planned.filter((a) => a.cardId === id), paid = state.payments.filter((p) => p.cardId === id && p.date.slice(0, 7) === month), card = state.cards.find((x) => x.id === id); return { id, planned: plans.length ? plans.reduce((n, a) => n + a.plannedCents, 0) : null, paid: paid.reduce((n, p) => n + p.amountCents, 0), due: card ? nextCardDue(card, today) : null }; });
  const plannedTotal = planned.reduce((n, a) => n + a.plannedCents, 0), paidTotal = rows.reduce((n, r) => n + r.paid, 0);
  // A bank transaction that only paid a card, with no card payment recorded for it: the card's balance doesn't know.
  const unrecorded = [...reconcile(state).cardPayments.keys()].flatMap((id) => { const tx = state.transactions.find((t) => t.id === id); if (!tx || tx.date < shiftDate(today, -60) || state.payments.some((p) => p.amountCents === tx.amountCents && Math.abs(Date.parse(p.date) - Date.parse(tx.date)) <= 5 * 864e5)) return []; const card = state.allocations.find((a) => a.id === tx.allocationId)?.cardId ?? state.allocations.filter((a) => a.cardId && a.categoryId === tx.categoryId).map((a) => a.cardId).find((x, _, all) => all.every((y) => y === x)); return [{ tx, card }]; });
  const row = (children: React.ReactNode, key: string) => <View key={key} style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 7, borderTopWidth: 1, borderColor: c.divider }}>{children}</View>;
  const when = (t: string) => <Text tone="muted" style={{ width: 48, fontSize: 12.5 }}>{t}</Text>;
  const who = (id: string | undefined, extra?: string) => <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 }}><Dot state={state} id={id} /><Text numberOfLines={1} style={{ fontSize: 13.8, flexShrink: 1 }}>{name(id)}{extra ? <Text tone="muted" style={{ fontSize: 12.5 }}> · {extra}</Text> : null}</Text></View>;
  const amount = (t: string) => <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 13.8, lineHeight: 19 }}>{t}</Text>;
  return <View style={{ gap: 22 }}>
    <View style={{ gap: 10 }}><Head title="Recorded payments"><Small primary title="Record payment" onPress={() => onOpen(newPayment(today, view.debts[0]?.id ?? state.cards[0]?.id ?? ''))} /></Head>
      {payments.length ? <MoneyPages items={payments} size={5} label="Recorded payments" render={(p) => row(<>{when(shortDate(p.date))}{who(p.cardId, p.allocationId ? state.allocations.find((a) => a.id === p.allocationId)?.name ?? 'planned' : undefined)}{amount(formatMoney(p.amountCents))}<OverflowMenu label={`${name(p.cardId)} payment`} actions={[{ id: 'edit', label: 'Edit payment', onSelect: () => onOpen({ kind: 'payment', r: p }) }, ...(onRemove ? [{ id: 'remove', label: 'Remove payment', destructive: true, onSelect: () => onRemove(p.id) }] : [])]} /></>, p.id)} /> : <Text tone="muted" style={{ fontSize: 13.8 }}>No card payments recorded yet. Each one lowers that card’s balance once and is never spending.</Text>}</View>
    <View style={{ gap: 10 }}><Head title={monthText(month, 'long')}><TextButton label="Plan in Paychecks →" size={13} onPress={onPaychecks} /></Head>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 }}>{[['Plan needs', view.projection.monthlyCents], ['Planned from paychecks', plannedTotal], ['Recorded', paidTotal]].map(([k, v]) => <Text key={k as string} tone="muted" style={{ fontSize: 12.8 }}>{k} <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 15.4 }}>{formatMoney(v as number)}</Text></Text>)}</View>
      <MoneyPages items={rows} size={4} label="Cards this month" render={(r) => row(<>{when(r.due ? shortDate(r.due) : '—')}{who(r.id)}<Text tone="muted" style={{ fontSize: 12.5 }}>{r.planned === null ? 'not planned' : `${formatMoney(r.planned)} planned`}</Text>{amount(r.paid ? formatMoney(r.paid) : '—')}</>, r.id)} />
      {unrecorded.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, paddingHorizontal: 11, borderWidth: 1, borderRadius: 12, borderColor: mixColor(c.chart4, .45), backgroundColor: mixColor(c.chart4, .11) }}><Icon name="info" size={14} color={c.text} /><Text style={{ flex: 1, fontSize: 12.8, lineHeight: 17 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.8 }}>{unrecorded[0].tx.merchant}, {formatMoney(unrecorded[0].tx.amountCents)}</Text> on {shortDate(unrecorded[0].tx.date)} looks like a card payment, but no card’s balance includes it{unrecorded.length > 1 ? ` (and ${unrecorded.length - 1} more)` : ''}.</Text><TextButton label="Record it" onPress={() => onOpen(newPayment(today, unrecorded[0].card ?? '', unrecorded[0].tx.amountCents, unrecorded[0].tx.date))} /></View> : null}
    </View>
  </View>;
}

export function LabInsights({ view, onChoose }: { view: View_; onChoose: (s: Strategy) => void }) {
  const { c } = useC(), { debts, all, scenario } = view, insights = advise(debts, all, scenario.strategy), own = all[scenario.strategy], name = (id?: string) => debts.find((d) => d.id === id)?.name ?? '—';
  const cell = (main: string, small?: string) => <View style={{ flex: 1, minWidth: 0 }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 13.8, lineHeight: 19 }}>{main}</Text>{small ? <Text tone="muted" style={{ fontSize: 11.5, lineHeight: 15 }}>{small}</Text> : null}</View>;
  return <View style={{ gap: 22 }}>
    <View style={{ gap: 10 }}><Head title="What the numbers say" />{insights.length ? insights.slice(0, 4).map((i) => <View key={i.id} style={{ flexDirection: 'row', gap: 10 }}><View style={{ width: 3, borderRadius: 2, overflow: 'hidden' }}><View style={{ flex: 1, backgroundColor: c.chart2 }} /><View style={{ flex: 1, backgroundColor: c.chart5 }} /></View><View style={{ flex: 1, gap: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.1, lineHeight: 20 }}>{i.title}</Text><Text tone="muted" style={{ fontSize: 14.1, lineHeight: 20 }}>{i.text}</Text></View></View>) : <Text tone="muted" style={{ fontSize: 13.8 }}>With these cards, every order comes out the same.</Text>}</View>
    <View accessibilityLabel="Strategies compared">{strategies.map((s) => { const p = all[s], ok = p.problem === 'none', diff = ok && own.problem === 'none' ? p.interestCents - own.interestCents : 0, on = s === scenario.strategy; return <View key={s} style={{ padding: 8, gap: 2, borderTopWidth: 1, borderColor: c.divider, borderRadius: 10, backgroundColor: on ? mixColor(c.chart2, .15) : undefined }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36 }}><Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 13.8 }}>{strategyInfo[s].name}</Text>{on ? <Icon name="check" size={15} color={c.text} /> : <TextButton label="Try" onPress={() => onChoose(s)} />}</View>
      <View style={{ flexDirection: 'row', gap: 8 }}>{ok ? cell(monthText(p.debtFreeMonth!), monthsText(p.months!)) : cell('No date')}{ok ? cell(formatMoney(p.interestCents), on ? 'chosen' : diff === 0 ? 'same' : diff > 0 ? `${formatMoney(diff)} more` : `${formatMoney(-diff)} less`) : cell('—')}</View>
      {p.firstPayoff ? cell(name(p.firstPayoff.id), monthText(p.firstPayoff.month)) : cell('—')}
    </View>; })}<Text tone="muted" style={{ marginTop: 8, fontSize: 11.2, letterSpacing: .45 }}>{strategyInfo[scenario.strategy].rule}</Text></View>
  </View>;
}
