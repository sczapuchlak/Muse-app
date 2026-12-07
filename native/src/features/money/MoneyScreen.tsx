import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  currentPaycheck, paycheckSummary, comingUp, formatMoney, monthPeriod, periodTransactions, spendingTotal, categorySpending,
  parseMoney, moneyText, moneyError, utilization, allocationActual, movementKind, type MoneyTransaction, type MoneyAction,
} from '@/lib/money';
import { shiftDate } from '@/lib/dates';
import { Screen, Section, Sheet } from '@native/components/Screen';
import { MoneyManage } from './MoneyManage';
import { SubTabs } from '@native/components/SubTabs';
import { moduleTabs } from '@native/navigation/moduleTabs';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Progress, Row, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule, refresh } from '@native/data/stores';
import { useToday, monthDay, relativeDay } from '@native/data/hooks';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk } from '@native/theme/ink';
import { accentColor } from '@native/theme/accent';

type MStore = ReturnType<typeof stores.money>;
type MView = ReturnType<MStore['getSnapshot']>;
type Tab = 'overview' | 'paychecks' | 'spending' | 'recurring' | 'cards' | 'categories';

/**
 * Money on iPhone. Every number comes from lib/money.ts (paycheck plans, spending, coming up, card
 * utilization) — the same functions the web uses, so the two can never disagree.
 */
export function MoneyScreen() {
  const today = useToday();
  const [tab, setTab] = useState<Tab>('overview');
  const [view, store] = useModule(stores.money);
  const [editing, setEditing] = useState<MoneyTransaction | 'new' | null>(null);
  return (
    <Screen title="Money" back actions={<><SaveStatus view={view} /><IconButton icon="plus" filled label="Add transaction" onPress={() => setEditing('new')} /></>}
      toolbar={<SubTabs value={tab} tabs={moduleTabs.money} onChange={(t) => setTab(t as Tab)} />}
      onRefresh={() => refresh(store)}>
      {!view.loaded && !view.error ? <Loading label="Opening Money…" /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {view.loaded && tab === 'overview' ? <Overview view={view} store={store} today={today} /> : null}
      {view.loaded && tab === 'spending' ? <Spending view={view} today={today} onEdit={setEditing} /> : null}
      {view.loaded && tab === 'cards' ? <><Cards view={view} /><MoneyManage only="cards" view={view} store={store} today={today} /></> : null}
      {view.loaded && (tab === 'paychecks' || tab === 'recurring' || tab === 'categories') ? <MoneyManage only={tab} view={view} store={store} today={today} /> : null}
      <TransactionSheet value={editing} view={view} store={store} today={today} onClose={() => setEditing(null)} />
    </Screen>
  );
}

function Overview({ view, store, today }: { view: MView; store: MStore; today: string }) {
  const s = view.state;
  const paycheck = currentPaycheck(s, today);
  const summary = paycheck ? paycheckSummary(s, paycheck) : null;
  const month = monthPeriod(today);
  const spent = spendingTotal(s, month);
  const cats = categorySpending(s, month).sort((a, b) => b.amount - a.amount).slice(0, 5);
  const upcoming = comingUp(s, today).filter((i) => i.date <= shiftDate(today, 30)).slice(0, 8);
  const { theme } = useTheme();
  const ink = useInk();
  return (
    <>
      <Card>
        {paycheck && summary ? (
          <Section title={paycheck.name} detail={`${monthDay(paycheck.periodStart)} – ${monthDay(paycheck.periodEnd)} · ${summary.basisKind}`}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Stat label={summary.basisKind === 'received' ? 'Received' : 'Expected'} value={formatMoney(summary.basis)} />
              <Stat label="Planned" value={formatMoney(summary.planned)} />
              <Stat label="Unplanned" value={formatMoney(summary.remaining)} />
            </View>
            {summary.basis ? <Progress value={summary.planned / summary.basis} /> : null}
            {summary.rows.slice(0, 12).map((row, i) => {
              const actual = allocationActual(s, row);
              return (
                <View key={row.id}>{i ? <Divider /> : null}
                  <Row title={row.name} detail={actual !== null ? `${formatMoney(actual)} spent` : row.auto ? 'From Recurring' : undefined} trailing={<Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(row.plannedCents)}</Text>} />
                </View>
              );
            })}
          </Section>
        ) : <Empty icon="money" title="No current paycheck" detail="Add paychecks and plans on Muse Web; they show here." />}
      </Card>
      <Card>
        <Section title="This month" detail={`${formatMoney(spent)} spent`}>
          {cats.map((c) => (
            <View key={c.id || 'none'} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row' }}><Text variant="label" style={{ flex: 1 }}>{c.name}</Text><Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(c.amount)}</Text></View>
              <Progress value={spent ? c.amount / spent : 0} height={4} colors={[accentColor(theme, c.accent, ink.inCard), accentColor(theme, c.accent, ink.inCard)]} />
            </View>
          ))}
          {!cats.length ? <Text variant="meta" tone="muted">No spending yet this month.</Text> : null}
        </Section>
      </Card>
      <Card>
        <Section title="Coming up" detail="Next 30 days">
          {upcoming.map((item, i) => {
            const bill = item.kind === 'bill' ? s.bills.find((b) => b.id === item.recordId) : undefined;
            return (
              <View key={item.id}>{i ? <Divider /> : null}
                <Row title={item.name} detail={`${relativeDay(item.date, today)}${item.cadence ? ` · ${item.cadence}` : ''}${item.estimated ? ' · estimated' : ''}`}
                  trailing={<View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{item.amount !== undefined ? formatMoney(item.amount) : '—'}</Text>
                    {bill ? <Chip label="Paid" onPress={() => store.dispatch({ type: 'save', collection: 'bills', record: { ...bill, paid: true } })} /> : null}
                  </View>} />
              </View>
            );
          })}
          {!upcoming.length ? <Text variant="meta" tone="muted">Nothing due in the next 30 days.</Text> : null}
        </Section>
      </Card>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <View style={{ flex: 1, gap: 2 }}><Text variant="meta" tone="muted">{label}</Text><Text variant="heading" style={{ fontSize: 17, fontVariant: ['tabular-nums'] }} adjustsFontSizeToFit numberOfLines={1}>{value}</Text></View>;
}

function Spending({ view, today, onEdit }: { view: MView; today: string; onEdit: (t: MoneyTransaction) => void }) {
  const [anchor, setAnchor] = useState(today);
  const [search, setSearch] = useState('');
  const period = monthPeriod(anchor);
  const s = view.state;
  const list = useMemo(() => periodTransactions(s, period).filter((t) => !search.trim() || t.merchant.toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => b.date.localeCompare(a.date) || b.amountCents - a.amountCents), [s, period.start, search]); // eslint-disable-line react-hooks/exhaustive-deps
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${period.start}T12:00:00Z`));
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ transform: [{ rotate: '90deg' }] }}><IconButton icon="chevron" label="Previous month" onPress={() => setAnchor(shiftDate(period.start, -1))} /></View>
        <View style={{ flex: 1, alignItems: 'center' }}><Text variant="heading">{monthLabel}</Text><Text variant="meta" tone="muted">{formatMoney(spendingTotal(s, period))} spending</Text></View>
        <View style={{ transform: [{ rotate: '-90deg' }] }}><IconButton icon="chevron" label="Next month" onPress={() => setAnchor(shiftDate(period.end, 1))} /></View>
      </View>
      <Field placeholder="Search merchants" value={search} onChangeText={setSearch} clearButtonMode="while-editing" />
      <Card pad={10}>
        {list.map((t, i) => {
          const kind = movementKind(s, t);
          const cat = s.categories.find((c) => c.id === t.categoryId);
          return (
            <View key={t.id}>{i ? <Divider /> : null}
              <Row title={t.merchant || 'Transaction'} detail={[monthDay(t.date), kind === 'transfer' ? 'Transfer' : kind ? 'Card payment' : cat?.name ?? (t.splits.length ? 'Split' : 'Unassigned')].join(' · ')}
                trailing={<Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(t.amountCents)}</Text>} onPress={() => onEdit(t)} />
            </View>
          );
        })}
        {!list.length ? <Empty icon="money" title="No transactions" /> : null}
      </Card>
    </>
  );
}

function Cards({ view }: { view: MView }) {
  const cards = view.state.cards;
  return (
    <>
      {cards.map((c) => {
        const u = utilization(c);
        return (
          <Card key={c.id}>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row' }}><Text variant="section" style={{ flex: 1 }}>{c.name}</Text><Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(c.balanceCents)}</Text></View>
              {u !== null ? <><Progress value={u} /><Text variant="meta" tone="muted">{Math.round(u * 100)}% of {formatMoney(c.limitCents ?? 0)} limit</Text></> : null}
              {c.dueDate ? <Text variant="meta" tone="muted">Due {monthDay(c.dueDate)}</Text> : null}
            </View>
          </Card>
        );
      })}
      {!cards.length ? <Card><Empty icon="money" title="No cards" /></Card> : null}
    </>
  );
}

/** Add or edit a transaction. Same record shape and validation (moneyError) as components/money/TransactionEditor. */
function TransactionSheet({ value, view, store, today, onClose }: { value: MoneyTransaction | 'new' | null; view: MView; store: MStore; today: string; onClose: () => void }) {
  const initial = value && value !== 'new' ? value : null;
  const s = view.state;
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState('');
  const [payment, setPayment] = useState('debit');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [captureId, setCaptureId] = useState('');
  React.useEffect(() => {
    if (!value) return;
    setMerchant(initial?.merchant ?? ''); setAmount(moneyText(initial?.amountCents)); setDate(initial?.date ?? today); setCategory(initial?.categoryId ?? '');
    setPayment(initial?.cardId ?? (initial?.paymentMethodId ? `method:${initial.paymentMethodId}` : initial?.paymentMethod) ?? 'debit'); setNote(initial?.note ?? ''); setError(''); setCaptureId(crypto.randomUUID());
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  function save() {
    const cents = parseMoney(amount);
    if (cents === undefined) { setError('Enter a valid amount with at most two decimal places.'); return; }
    const isCard = s.cards.some((c) => c.id === payment);
    const record: MoneyTransaction = {
      ...(initial ?? { tagIds: [], splits: [] }), id: initial?.id ?? captureId, merchant: merchant.trim(), amountCents: cents, date,
      categoryId: category || undefined, subcategoryId: category && initial?.categoryId === category ? initial.subcategoryId : undefined,
      paymentMethodId: payment.startsWith('method:') ? payment.slice(7) : undefined, paymentMethod: isCard ? 'card' : payment, cardId: isCard ? payment : undefined, note: note || undefined,
    };
    // Splits must still add up: editing the total of a split transaction stays on the web.
    if (initial?.splits.length && cents !== initial.amountCents) { setError('This transaction is split; change its total on Muse Web.'); return; }
    const action: MoneyAction = { type: 'save', collection: 'transactions', record };
    const problem = moneyError(s, action);
    if (problem) { setError(problem); return; }
    store.dispatch(action);
    onClose();
  }
  const categories = s.categories.filter((c) => !c.archived);
  return (
    <Sheet visible={!!value} title={initial ? 'Edit transaction' : 'Add transaction'} onClose={onClose} onDone={save} doneDisabled={!amount.trim()}>
      <Field label="Merchant" value={merchant} onChangeText={setMerchant} maxLength={120} autoFocus={!initial} />
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" error={error || undefined} />
      <DateField label="Date" value={date} onChange={(d) => d && setDate(d)} />
      <View style={{ gap: 6 }}>
        <Text variant="meta" tone="muted">Category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip label="None" selected={!category} onPress={() => setCategory('')} />
          {categories.map((c) => <Chip key={c.id} label={c.name} selected={category === c.id} onPress={() => setCategory(c.id)} />)}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Text variant="meta" tone="muted">Paid with</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {['debit', 'cash'].map((p) => <Chip key={p} label={p[0]!.toUpperCase() + p.slice(1)} selected={payment === p} onPress={() => setPayment(p)} />)}
          {s.cards.map((c) => <Chip key={c.id} label={c.name} selected={payment === c.id} onPress={() => setPayment(c.id)} />)}
          {s.paymentMethods.map((m) => <Chip key={m.id} label={m.name} selected={payment === `method:${m.id}`} onPress={() => setPayment(`method:${m.id}`)} />)}
        </View>
      </View>
      <Field label="Note" value={note} onChangeText={setNote} maxLength={500} />
      {initial ? <Button kind="danger" icon="trash" label="Delete transaction" onPress={() => Alert.alert('Delete this transaction?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { store.dispatch({ type: 'remove', collection: 'transactions', id: initial.id }); onClose(); } }])} /> : null}
      <Text variant="meta" tone="muted">Splits, tags, plan matching and bill links: Muse Web.</Text>
    </Sheet>
  );
}
