import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { currentPaycheck, formatMoney, moneyError, moneyText, parseMoney, paycheckSummary, type Allocation, type CreditCard, type MoneyAction, type MoneyBill, type MoneyCategory, type Paycheck } from '@/lib/money';
import { recurrenceLabel, nextRecurringDate, type RecurringPayment } from '@/lib/recurring';
import { shiftDate } from '@/lib/dates';
import { Section, Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Row, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { monthDay } from '@native/data/hooks';
import type { stores } from '@native/data/stores';

type MStore = ReturnType<typeof stores.money>;
type MView = ReturnType<MStore['getSnapshot']>;
type Editing =
  | { kind: 'paycheck'; r: Paycheck } | { kind: 'row'; r: Allocation } | { kind: 'bill'; r: MoneyBill }
  | { kind: 'card'; r: CreditCard } | { kind: 'category'; r: MoneyCategory } | { kind: 'recurring'; r: RecurringPayment };

/**
 * Money's records, editable on iPhone: paychecks and their plans, bills, cards, categories and recurring payments.
 * Every save is the web's MoneyAction validated by moneyError first; the shared reducer keeps cards and plans
 * reconciled exactly as on Muse Web.
 */
export function MoneyManage({ view, store, today, only }: { view: MView; store: MStore; today: string; only: 'paychecks' | 'recurring' | 'cards' | 'categories' }) {
  const s = view.state;
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState('');
  const paycheck = currentPaycheck(s, today) ?? [...s.paychecks].sort((a, b) => b.receivedDate.localeCompare(a.receivedDate))[0];
  const [paycheckId, setPaycheckId] = useState(paycheck?.id ?? '');
  const shown = s.paychecks.find((p) => p.id === paycheckId) ?? paycheck;
  const summary = shown ? paycheckSummary(s, shown) : null;
  const dispatch = (action: MoneyAction) => { const problem = moneyError(s, action); if (problem) { setError(problem); return false; } setError(''); store.dispatch(action); return true; };
  const id = () => crypto.randomUUID();
  const recent = [...s.paychecks].sort((a, b) => b.receivedDate.localeCompare(a.receivedDate)).slice(0, 6);
  return (
    <>
      {only === 'paychecks' ? <Section title="Paychecks" action={<IconButton icon="plus" filled label="New paycheck" onPress={() => setEditing({ kind: 'paycheck', r: { id: id(), name: 'Paycheck', receivedDate: today, periodStart: today, periodEnd: shiftDate(today, 13) } })} />}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{recent.map((p) => <Chip key={p.id} label={`${p.name} · ${monthDay(p.receivedDate)}`} selected={shown?.id === p.id} onPress={() => setPaycheckId(p.id)} />)}</View>
        {shown && summary ? (
          <Card pad={10}>
            <Row title={shown.name} detail={`${monthDay(shown.periodStart)} – ${monthDay(shown.periodEnd)} · ${formatMoney(summary.basis)} ${summary.basisKind} · ${formatMoney(summary.remaining)} unplanned`} onPress={() => setEditing({ kind: 'paycheck', r: shown })} />
            {summary.rows.map((r) => <View key={r.id}><Divider /><Row title={r.name} detail={r.auto ? 'From Recurring' : undefined} trailing={<Text variant="label">{formatMoney(r.plannedCents)}</Text>} onPress={r.auto ? undefined : () => setEditing({ kind: 'row', r })} /></View>)}
            <Button compact kind="ghost" icon="plus" label="Add to the plan" onPress={() => setEditing({ kind: 'row', r: { id: id(), paycheckId: shown.id, name: '', plannedCents: 0 } })} />
          </Card>
        ) : null}
      </Section> : null}
      {only === 'recurring' ? <><Section title="Bills" action={<IconButton icon="plus" filled label="New bill" onPress={() => setEditing({ kind: 'bill', r: { id: id(), name: '', amountCents: 0, dueDate: today, recurrence: 'once', paid: false } })} />}>
        <Card pad={10}>
          {[...s.bills].filter((b) => !b.paid || b.dueDate >= shiftDate(today, -31)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 20).map((b, i) => (
            <View key={b.id}>{i ? <Divider /> : null}<Row title={b.name} detail={`${monthDay(b.dueDate)} · ${b.paid ? 'Paid' : b.dueDate < today ? 'Overdue' : 'Unpaid'}`} strike={b.paid} trailing={<Text variant="label">{formatMoney(b.amountCents)}</Text>} onPress={() => setEditing({ kind: 'bill', r: b })} /></View>
          ))}
          {!s.bills.length ? <Text variant="meta" tone="muted">No bills.</Text> : null}
        </Card>
      </Section>
      <Section title="Recurring">
        <Card pad={10}>
          {s.recurring.filter((r) => r.status !== 'cancelled').map((r, i) => (
            <View key={r.id}>{i ? <Divider /> : null}<Row title={r.name} detail={`${recurrenceLabel(r.recurrence)} · ${r.status === 'paused' ? 'Paused' : `next ${nextRecurringDate(r, today) ? monthDay(nextRecurringDate(r, today)!) : '—'}`}`} trailing={<Text variant="label">{r.amountCents !== undefined ? formatMoney(r.amountCents) : '—'}</Text>} onPress={() => setEditing({ kind: 'recurring', r })} /></View>
          ))}
          {!s.recurring.length ? <Text variant="meta" tone="muted">Add subscriptions and repeating payments on Muse Web.</Text> : null}
        </Card>
      </Section></> : null}
      {only === 'cards' ? <Section title="Manage cards" action={<IconButton icon="plus" filled label="New card" onPress={() => setEditing({ kind: 'card', r: { id: id(), name: '', balanceCents: 0 } })} />}>
        <Card pad={10}>{s.cards.map((c, i) => <View key={c.id}>{i ? <Divider /> : null}<Row title={c.name} detail={c.dueDate ? `Due ${monthDay(c.dueDate)}` : undefined} trailing={<Text variant="label">{formatMoney(c.balanceCents)}</Text>} onPress={() => setEditing({ kind: 'card', r: c })} /></View>)}{!s.cards.length ? <Text variant="meta" tone="muted">No cards.</Text> : null}</Card>
      </Section> : null}
      {only === 'categories' ? <Section title="Categories" action={<IconButton icon="plus" filled label="New category" onPress={() => setEditing({ kind: 'category', r: { id: id(), name: '', accent: 'primary', archived: false, subcategories: [] } })} />}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{s.categories.filter((c) => !c.archived).map((c) => <Chip key={c.id} label={c.name} onPress={() => setEditing({ kind: 'category', r: c })} />)}</View>
      </Section> : null}
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Editor editing={editing} view={view} onClose={() => { setEditing(null); setError(''); }} error={error}
        save={(a) => { if (dispatch(a)) setEditing(null); }} />
    </>
  );
}

const cents = (v: string) => (v.trim() ? parseMoney(v) : undefined);
function MoneyField({ label, value, onChange }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void }) {
  const [text, setText] = useState(moneyText(value));
  return <Field label={label} keyboardType="decimal-pad" value={text} placeholder="0.00" onChangeText={(t) => { setText(t); const c = cents(t); if (c !== undefined || !t.trim()) onChange(c); }} />;
}

function Editor({ editing, view, onClose, save, error }: { editing: Editing | null; view: MView; onClose: () => void; save: (a: MoneyAction) => void; error: string }) {
  const [draft, setDraft] = useState<Editing | null>(editing);
  React.useEffect(() => setDraft(editing), [editing]);
  if (!draft) return null;
  const s = view.state;
  const isNew = (coll: keyof typeof s) => !(s[coll] as { id: string }[]).some((x) => x.id === draft.r.id);
  const set = (p: object) => setDraft({ ...draft, r: { ...draft.r, ...p } } as Editing);
  const cats = s.categories.filter((c) => !c.archived);
  const CategoryChips = ({ value }: { value?: string }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><Chip label="None" selected={!value} onPress={() => set({ categoryId: undefined })} />{cats.map((c) => <Chip key={c.id} label={c.name} selected={value === c.id} onPress={() => set({ categoryId: c.id })} />)}</View>;
  let body: React.ReactNode = null, title = '', action: MoneyAction | null = null, remove: (() => void) | null = null;
  switch (draft.kind) {
    case 'paycheck': { const r = draft.r; title = 'Paycheck'; action = { type: 'save', collection: 'paychecks', record: r };
      body = <><Field label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} />
        <DateField label="Received" value={r.receivedDate} onChange={(d) => d && set({ receivedDate: d })} />
        <DateField label="Covers from" value={r.periodStart} onChange={(d) => d && set({ periodStart: d })} />
        <DateField label="Until" value={r.periodEnd} onChange={(d) => d && set({ periodEnd: d })} />
        <MoneyField label="Expected" value={r.expectedCents} onChange={(v) => set({ expectedCents: v })} />
        <MoneyField label="Received amount" value={r.actualCents} onChange={(v) => set({ actualCents: v })} /></>; break; }
    case 'row': { const r = draft.r; title = 'Plan row'; action = { type: 'save', collection: 'allocations', record: r };
      body = <><Field label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} placeholder="Groceries" /><MoneyField label="Planned" value={r.plannedCents} onChange={(v) => set({ plannedCents: v ?? 0 })} /><CategoryChips value={r.categoryId} /><DateField label="Due" value={r.dueDate} optional onChange={(d) => set({ dueDate: d })} /></>;
      if (!isNew('allocations')) remove = () => save({ type: 'remove', collection: 'allocations', id: r.id }); break; }
    case 'bill': { const r = draft.r; title = 'Bill'; action = { type: 'save', collection: 'bills', record: r };
      body = <><Field label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} /><MoneyField label="Amount" value={r.amountCents} onChange={(v) => set({ amountCents: v ?? 0 })} />
        <DateField label="Due" value={r.dueDate} onChange={(d) => d && set({ dueDate: d })} />
        <Segmented value={r.recurrence} onChange={(recurrence) => set({ recurrence })} options={[{ value: 'once', label: 'Once' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }]} />
        <CategoryChips value={r.categoryId} /><Chip label={r.paid ? '✓ Paid' : 'Mark paid'} selected={r.paid} onPress={() => set({ paid: !r.paid })} /></>; break; }
    case 'card': { const r = draft.r; title = 'Card'; action = { type: 'save', collection: 'cards', record: r };
      body = <><Field label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={80} /><MoneyField label="Balance" value={r.balanceCents} onChange={(v) => set({ balanceCents: v ?? 0 })} />
        <MoneyField label="Limit" value={r.limitCents} onChange={(v) => set({ limitCents: v })} /><MoneyField label="Planned payment" value={r.plannedPaymentCents} onChange={(v) => set({ plannedPaymentCents: v })} />
        <DateField label="Payment due" value={r.dueDate} optional onChange={(d) => set({ dueDate: d })} /></>; break; }
    case 'category': { const r = draft.r; title = 'Category'; action = { type: 'save', collection: 'categories', record: r };
      body = <><Field label="Name" value={r.name} onChangeText={(name) => set({ name })} maxLength={60} />
        {!isNew('categories') ? <Button kind="secondary" label={r.archived ? 'Restore' : 'Archive'} onPress={() => save({ type: 'archive', collection: 'categories', id: r.id, archived: !r.archived })} /> : null}</>; break; }
    case 'recurring': { const r = draft.r; title = r.name; action = { type: 'save', collection: 'recurring', record: r };
      body = <><MoneyField label={r.amountBehavior === 'estimated' ? 'About' : 'Amount'} value={r.amountCents} onChange={(v) => set({ amountCents: v })} />
        <DateField label="Next charge" value={r.nextChargeDate} onChange={(d) => d && set({ nextChargeDate: d })} />
        <Segmented value={r.status} onChange={(status) => set({ status, ...(status === 'cancelled' ? { cancelledDate: r.cancelledDate ?? new Date().toISOString().slice(0, 10) } : {}) })} options={[{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }, { value: 'cancelled', label: 'Cancelled' }]} /></>; break; }
  }
  return (
    <Sheet visible title={title} onClose={onClose} onDone={() => action && save(action)}>
      <View key={`${draft.kind}:${draft.r.id}`} style={{ gap: 12 }}>{body}</View>
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      {remove ? <Button kind="danger" label="Remove" onPress={() => Alert.alert('Remove this?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: remove! }])} /> : null}
    </Sheet>
  );
}
