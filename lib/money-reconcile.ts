/**
 * Money reconciliation: one transaction ledger, read from the plan's side and the bills' side. Nothing here stores or
 * creates records; it only works out, from what is already recorded, how much of each paycheck plan has happened and how
 * much of each bill has been paid.
 *
 * Paycheck plan Actual comes from exactly one source, never added together:
 * 1. Manual: the amount typed on the planned amount. Anything that would otherwise count is listed as not counted.
 * 2. Recorded: transactions (card payments, for a card plan) attributed to it, which are:
 *    - linked: the transaction names this planned amount;
 *    - bill: the transaction pays a bill this planned amount funds;
 *    - category: automatic. A transaction (or each split part) in this paycheck's period with the same subcategory, or the
 *      same category when the plan has no subcategory. The most specific plan wins; two equally specific plans in one
 *      paycheck are a tie, and the transaction waits in review instead of being guessed. Transfers, and transactions
 *      marked "not from a paycheck", are never matched automatically. Card plans count recorded card payments, and
 *      transactions in their category that weren't charged to a card (a payment to the card made from a bank account);
 *      purchases on a card never count toward a card plan.
 * A transaction counts toward at most one planned amount. Dates choose a paycheck only as a convenience; a link always
 * wins, and the person can move a transaction to another plan or to none.
 */
import { recurrenceDate, type RecurringPayment } from "./recurring";
import { validDate } from "./dates";
import type { Allocation, MoneyAction, MoneyBill, MoneyState, MoneyTransaction, Paycheck } from "./money";

export type ActualSource = "manual" | "recorded" | "none";
export type Contribution = { id: string; kind: "transaction" | "payment"; name: string; date: string; amountCents: number; how: "linked" | "bill" | "category" };
export type PlanActual = { actual: number | null; source: ActualSource; counted: Contribution[]; notCounted: Contribution[] };
export type Review = { transactionId: string; name: string; date: string; amountCents: number; reason: string };

const sum = (items: { amountCents: number }[]) => items.reduce((n, i) => n + i.amountCents, 0);
/** The paycheck a date belongs to: the one whose period holds it; among overlapping periods, the latest received. */
export function paycheckFor(state: MoneyState, date: string): Paycheck | undefined {
  return state.paychecks.filter((p) => date >= p.periodStart && date <= p.periodEnd).sort((a, b) => b.receivedDate.localeCompare(a.receivedDate) || b.periodStart.localeCompare(a.periodStart))[0];
}
/** The parts of a transaction that carry a category: its splits, or the whole amount. */
function parts(tx: MoneyTransaction) {
  if (!tx.splits.length) return [{ categoryId: tx.categoryId, subcategoryId: tx.subcategoryId, amountCents: tx.amountCents }];
  const rest = tx.amountCents - sum(tx.splits);
  return [...tx.splits.map((s) => ({ ...s, key: s.id })), ...(rest > 0 ? [{ key: "rest", categoryId: tx.categoryId, subcategoryId: tx.subcategoryId, amountCents: rest }] : [])];
}

/** Every planned amount's Actual and its source, plus the transactions that matched more than one plan equally. */
export type Reconciled = { plans: Map<string, PlanActual>; review: Review[];
  /** Transactions (or the parts of one: a split id, "rest" or "whole") that only pay a card from a bank account. They settle
   *  purchases that already counted, so they are never spending. Only what Muse matches to card plans alone is listed. */
  cardPayments: Map<string, Set<string>> };
const memo = new WeakMap<MoneyState, Reconciled>();
export function reconcile(state: MoneyState): Reconciled {
  const cached = memo.get(state); if (cached) return cached;
  const found = new Map<string, Contribution[]>(), review: Review[] = [], cardPayments: Reconciled["cardPayments"] = new Map();
  const paysCard = (id: string, part: string) => cardPayments.set(id, new Set([...(cardPayments.get(id) ?? []), part]));
  const add = (allocationId: string, c: Contribution) => found.set(allocationId, [...(found.get(allocationId) ?? []), c]);
  const byId = new Map(state.allocations.map((a) => [a.id, a])), filled = new Map<string, number>(), autos = new Map<string, PlanRow[]>(), virtual: PlanRow[] = [];
  for (const paycheck of state.paychecks) for (const row of planRows(state, paycheck).rows) if (row.auto) { virtual.push(row); const id = row.occurrence?.billId; if (id) autos.set(id, [...(autos.get(id) ?? []), row]); }
  for (const tx of state.transactions) {
    const base = { id: tx.id, kind: "transaction" as const, name: tx.merchant, date: tx.date };
    if (tx.allocationId && byId.has(tx.allocationId)) { add(tx.allocationId, { ...base, amountCents: tx.amountCents, how: "linked" }); if (byId.get(tx.allocationId)!.cardId && !tx.cardId) paysCard(tx.id, "whole"); continue; }
    // Paying a bill several rows fund fills this paycheck's row first, then what the others set aside; never more than it was.
    if (tx.billId) {
      const p = paycheckFor(state, tx.date), rows: PlanRow[] = [...state.allocations.filter((a) => a.billId === tx.billId && !a.cardId), ...(autos.get(tx.billId) ?? [])], pick = rows.find((a) => a.paycheckId === p?.id) ?? (rows.length === 1 ? rows[0] : undefined);
      if (pick) {
        let left = tx.amountCents;
        for (const row of [pick, ...rows.filter((a) => a !== pick)]) {
          const room = rows.length === 1 ? left : Math.max(0, row.plannedCents - (filled.get(row.id) ?? 0)), take = Math.min(left, room);
          if (take > 0) { add(row.id, { ...base, amountCents: take, how: "bill" }); filled.set(row.id, (filled.get(row.id) ?? 0) + take); left -= take; }
        }
        if (left > 0 && rows.length > 1) { const had = found.get(pick.id)?.find((c) => c.id === tx.id); if (had) had.amountCents += left; else add(pick.id, { ...base, amountCents: left, how: "bill" }); }
        continue;
      }
      // No plan funds that bill: it still counts by category below, like any purchase.
    }
    if (tx.unplanned || tx.transfer) continue;
    const paycheck = paycheckFor(state, tx.date); if (!paycheck) continue;
    // A card plan takes category matches only from transactions not charged to a card: paying the card from checking counts,
    // purchases on the card never do (they're spending, not the card payment).
    const plans = state.allocations.filter((a) => a.paycheckId === paycheck.id && a.categoryId && (!a.cardId || !tx.cardId));
    for (const part of parts(tx)) {
      if (!part.categoryId) continue;
      const exact = part.subcategoryId ? plans.filter((a) => a.categoryId === part.categoryId && a.subcategoryId === part.subcategoryId) : [];
      const broad = plans.filter((a) => a.categoryId === part.categoryId && !a.subcategoryId);
      const tier = exact.length ? exact : broad;
      // Two card plans can tie, and which card it paid waits in review; either way it is a card payment.
      if (tier.length && tier.every((a) => a.cardId)) paysCard(tx.id, "key" in part ? part.key : "whole");
      if (tier.length === 1) add(tier[0].id, { ...base, amountCents: part.amountCents, how: "category" });
      else if (tier.length > 1) review.push({ transactionId: tx.id, name: tx.merchant, date: tx.date, amountCents: part.amountCents, reason: `matches ${tier.length} plans in ${paycheck.name} equally (${tier.map((a) => a.name).join(", ")})` });
    }
  }
  for (const pay of state.payments) if (pay.allocationId && byId.get(pay.allocationId)?.cardId) add(pay.allocationId, { id: pay.id, kind: "payment", name: state.cards.find((c) => c.id === pay.cardId)?.name ?? "Card payment", date: pay.date, amountCents: pay.amountCents, how: "linked" });
  const plans = new Map<string, PlanActual>();
  for (const a of [...state.allocations, ...virtual]) {
    const got = (found.get(a.id) ?? []).sort((x, y) => x.date.localeCompare(y.date));
    plans.set(a.id, a.actualCents !== undefined ? { actual: a.actualCents, source: "manual", counted: [], notCounted: got }
      : got.length ? { actual: sum(got), source: "recorded", counted: got, notCounted: [] } : { actual: null, source: "none", counted: [], notCounted: [] });
  }
  const result = { plans, review, cardPayments };
  memo.set(state, result);
  return result;
}
export const planActual = (state: MoneyState, allocation: Allocation) => reconcile(state).plans.get(allocation.id) ?? { actual: null, source: "none" as const, counted: [], notCounted: [] };

// ---------- Bills: occurrences of one definition, each with its own payments ----------

export type BillStatus = "paid" | "partial" | "overdue" | "due" | "upcoming";
export type BillOccurrence = {
  /** Stable key: the stored bill's id, or recurring id + due date for an occurrence nothing has been saved about yet. */
  key: string; billId?: string; recurringId?: string; name: string; amountCents: number; dueDate: string; categoryId?: string; cardId?: string;
  /** "Mark paid" on this occurrence (an explicit confirmation, whatever was recorded). */
  confirmed: boolean; paidCents: number; payments: Contribution[]; fundedBy: Allocation[]; repeats: boolean;
};
export const occurrenceKey = (recurringId: string, dueDate: string) => `${recurringId}@${dueDate}`;

/** Due dates of a recurring definition inside [from, to], counted from its anchor (Jan 31 → Feb 28 → Mar 31). */
export function occurrenceDates(def: RecurringPayment, from: string, to: string): string[] {
  if (!validDate(def.nextChargeDate) || def.status !== "active") return [];
  const out: string[] = [], last = [to, def.endDate, def.cancelledDate].filter((d): d is string => !!d && validDate(d)).sort()[0];
  for (let step = 0; step < 1000; step++) {
    const d = recurrenceDate(def.nextChargeDate, def.recurrence, step); if (!d || d > last) break;
    if (d >= from) out.push(d);
  }
  return out;
}

/** Bills due in [from, to] (and any listed in `include`): one-time bills, stored occurrences, and occurrences of every
 *  recurring definition shown in Bills. Showing an occurrence never creates a record. */
function billPayments(state: MoneyState, billId: string | undefined, funders: Allocation[]): Contribution[] {
  const fund = new Set(funders.map((a) => a.id));
  const txs = state.transactions.filter((t) => (billId && t.billId === billId) || (t.allocationId && fund.has(t.allocationId)));
  const pays = state.payments.filter((p) => p.allocationId && fund.has(p.allocationId));
  return [...txs.map((t) => ({ id: t.id, kind: "transaction" as const, name: t.merchant, date: t.date, amountCents: t.amountCents, how: (t.billId === billId ? "bill" : "linked") as Contribution["how"] })),
    ...pays.map((p) => ({ id: p.id, kind: "payment" as const, name: state.cards.find((c) => c.id === p.cardId)?.name ?? "Card payment", date: p.date, amountCents: p.amountCents, how: "linked" as const }))];
}
function storedOccurrence(state: MoneyState, b: MoneyBill): BillOccurrence {
  const fundedBy = state.allocations.filter((a) => a.billId === b.id), got = billPayments(state, b.id, fundedBy), def = b.recurringId ? state.recurring.find((r) => r.id === b.recurringId) : undefined;
  return { key: b.id, billId: b.id, recurringId: b.recurringId, name: b.name, amountCents: b.amountCents, dueDate: b.dueDate, categoryId: b.categoryId, cardId: b.cardId, confirmed: b.paid, paidCents: sum(got), payments: got, fundedBy, repeats: !!def || b.recurrence !== "once" };
}
const blankOccurrence = (def: RecurringPayment, dueDate: string): BillOccurrence => ({ key: occurrenceKey(def.id, dueDate), recurringId: def.id, name: def.name, amountCents: def.amountCents ?? 0, dueDate, categoryId: def.categoryId, cardId: def.cardId, confirmed: false, paidCents: 0, payments: [], fundedBy: [], repeats: true });
/** One due date of any recurring payment (a bill or not), with what is recorded about it. Reading it stores nothing. */
export function occurrenceFor(state: MoneyState, def: RecurringPayment, dueDate: string): BillOccurrence {
  const row = state.bills.find((b) => b.recurringId === def.id && b.dueDate === dueDate);
  return row ? storedOccurrence(state, row) : blankOccurrence(def, dueDate);
}
export function billOccurrences(state: MoneyState, from: string, to: string, include: string[] = []): BillOccurrence[] {
  const out = new Map<string, BillOccurrence>();
  for (const b of state.bills) if ((b.dueDate >= from && b.dueDate <= to) || include.includes(b.id)) out.set(b.recurringId ? occurrenceKey(b.recurringId, b.dueDate) : b.id, storedOccurrence(state, b));
  for (const def of state.recurring.filter((r) => r.showInBills)) for (const d of occurrenceDates(def, from, to)) {
    const key = occurrenceKey(def.id, d); if (!out.has(key)) out.set(key, blankOccurrence(def, d));
  }
  return [...out.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
}
/** Everything expected in [from, to]: one-time bills and every recurring payment, bill or subscription, each date once. A
 *  canceled payment's dates before it was canceled still happened; a paused one expects nothing. A stored date that no longer
 *  fits the schedule stays only if something was recorded or set aside for it. */
export function expectedOccurrences(state: MoneyState, from: string, to: string, include: string[] = []): BillOccurrence[] {
  const out = new Map<string, BillOccurrence>(), when = new Set<string>();
  const dates = (def: RecurringPayment) => def.status === "active" ? occurrenceDates(def, from, to) : def.status === "cancelled" && def.cancelledDate ? occurrenceDates({ ...def, status: "active" }, from, to).filter((d) => d < def.cancelledDate!) : [];
  for (const def of state.recurring) for (const d of dates(def)) { const key = occurrenceKey(def.id, d); when.add(key); out.set(key, blankOccurrence(def, d)); }
  for (const b of state.bills) if ((b.dueDate >= from && b.dueDate <= to) || include.includes(b.id)) {
    const o = storedOccurrence(state, b), key = b.recurringId ? occurrenceKey(b.recurringId, b.dueDate) : b.id;
    if (!b.recurringId || when.has(key) || include.includes(b.id) || o.confirmed || o.paidCents > 0 || o.fundedBy.length) out.set(key, o);
  }
  return [...out.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
}

// ---------- What a paycheck plans ----------

/** A row of a paycheck's plan: one the person made, or (auto) what Recurring expects in its dates. An auto row is derived
 *  and stores nothing; changing it stores an ordinary planned amount linked to that one due date. */
export type PlanRow = Allocation & { auto?: true; occurrence?: BillOccurrence; recurring?: RecurringPayment;
  /** The whole obligation, when known, and what every paycheck together has set aside for it. */
  expectedCents?: number; fundedCents?: number; estimated?: boolean };
export type StandIn = { occurrence: BillOccurrence; recurring?: RecurringPayment; row: Allocation; expectedCents?: number };
export type Plan = { rows: PlanRow[]; leftOut: PlanRow[]; standIns: StandIn[] };
const planMemo = new WeakMap<MoneyState, Map<string, Plan>>();
/** The recurring payment's category is the category of every row linked to it, unless that row has its own. */
export function planCategory(state: MoneyState, row: Pick<Allocation, "categoryId" | "billId">): string | undefined {
  if (row.categoryId || !row.billId) return row.categoryId;
  const bill = state.bills.find((b) => b.id === row.billId), def = bill?.recurringId ? state.recurring.find((r) => r.id === bill.recurringId) : undefined;
  return def ? def.categoryId : bill?.categoryId;
}
const words = (s: string) => ` ${s.toLocaleLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim()} `;
/** The same name, or one name inside the other ("SoFi" and "SoFi loan"). A hint for the person, never a link by itself. */
export const namesMatch = (a: string, b: string) => { const x = words(a), y = words(b); return x.trim().length > 2 && y.trim().length > 2 && (x.includes(y) || y.includes(x)); };
const isRecurringLink = (state: MoneyState, row: Allocation) => !!row.billId && !!state.bills.find((b) => b.id === row.billId)?.recurringId;
function obligation(state: MoneyState, o: BillOccurrence) {
  const recurring = o.recurringId ? state.recurring.find((r) => r.id === o.recurringId) : undefined;
  return { occurrence: o, recurring, expectedCents: o.billId && o.amountCents ? o.amountCents : recurring ? recurring.amountCents : o.amountCents, fundedCents: o.fundedBy.reduce((n, a) => n + a.plannedCents, 0), estimated: recurring?.amountBehavior === "estimated" && (!o.billId || o.amountCents === recurring.amountCents) };
}
export function planRows(state: MoneyState, paycheck: Paycheck): Plan {
  const cache = planMemo.get(state) ?? planMemo.set(state, new Map()).get(state)!, hit = cache.get(paycheck.id); if (hit) return hit;
  const own = state.allocations.filter((a) => a.paycheckId === paycheck.id), bills = new Map(state.bills.map((b) => [b.id, b])), rows: PlanRow[] = [], leftOut: PlanRow[] = [], standIns: StandIn[] = [];
  for (const a of own) {
    const b = a.billId ? bills.get(a.billId) : undefined, row: PlanRow = b ? { ...a, ...obligation(state, storedOccurrence(state, b)) } : a;
    // Set to nothing on purpose: out of the plan, and one tap from back in.
    (a.plannedCents === 0 && a.actualCents === undefined && !a.categoryId && !a.cardId && isRecurringLink(state, a) ? leftOut : rows).push(row);
  }
  if (paycheck.autoBills) {
    const loose = own.filter((a) => !a.billId && !a.cardId), used = new Set<string>();
    for (const o of expectedOccurrences(state, paycheck.periodStart, paycheck.periodEnd)) {
      // Overlapping paychecks: a date belongs to one of them, the latest received.
      if (paycheckFor(state, o.dueDate)?.id !== paycheck.id || o.fundedBy.some((a) => a.paycheckId === paycheck.id)) continue;
      const it = obligation(state, o);
      if (it.expectedCents !== undefined && it.expectedCents > 0 && it.fundedCents >= it.expectedCents) continue;
      const same = loose.find((a) => !used.has(a.id) && namesMatch(a.name, o.name));
      if (same) { used.add(same.id); standIns.push({ occurrence: o, recurring: it.recurring, row: same, expectedCents: it.expectedCents }); continue; }
      rows.push({ id: `auto:${paycheck.id}:${o.key}`, paycheckId: paycheck.id, name: o.name, plannedCents: Math.max(0, (it.expectedCents ?? 0) - it.fundedCents), categoryId: it.recurring ? it.recurring.categoryId : o.categoryId, dueDate: o.dueDate, auto: true, ...it });
    }
  }
  const plan = { rows, leftOut, standIns }; cache.set(paycheck.id, plan);
  return plan;
}
/** The saved form of one row for a due date: the date itself (once) and a planned amount linked to it. No category of its
 *  own, so it always wears its recurring payment's and never competes for other purchases. */
export function fundingActions(state: MoneyState, o: BillOccurrence, paycheckId: string, plannedCents: number, ids: { bill: string; allocation: string }): MoneyAction[] {
  const record = occurrenceRecord(o, state, ids.bill), here = state.allocations.find((a) => a.billId === record.id && a.paycheckId === paycheckId);
  return [...(state.bills.some((b) => b.id === record.id) ? [] : [{ type: "save" as const, collection: "bills" as const, record }]),
    { type: "save", collection: "allocations", record: here ? { ...here, plannedCents } : { id: ids.allocation, paycheckId, name: o.name, plannedCents, billId: record.id, dueDate: o.dueDate, ...(o.recurringId ? {} : { categoryId: o.categoryId }) } }];
}
/** When a paycheck's dates are over, what it planned is kept as it stood, so later changes in Recurring never rewrite it.
 *  Runs once per paycheck: it ends by turning the paycheck's automatic rows off. */
export function settleActions(state: MoneyState, today: string, id: () => string = () => crypto.randomUUID()): MoneyAction[] {
  const out: MoneyAction[] = [];
  if (!validDate(today)) return out;
  for (const paycheck of state.paychecks) if (paycheck.autoBills && paycheck.periodEnd < today) {
    for (const row of planRows(state, paycheck).rows) if (row.auto && row.plannedCents > 0 && row.occurrence) out.push(...fundingActions(state, row.occurrence, paycheck.id, row.plannedCents, { bill: id(), allocation: id() }));
    const kept = { ...paycheck }; delete kept.autoBills;
    out.push({ type: "save", collection: "paychecks", record: kept });
  }
  return out;
}
/** A change to a recurring payment, plus the dates still ahead that should follow it: an amount that was only ever the old
 *  one, and a due date that moved. Dates that passed, were paid or were given their own amount stay as they are, and so
 *  does every amount the person planned. */
export function recurringEdits(state: MoneyState, next: RecurringPayment, today: string): MoneyAction[] {
  const before = state.recurring.find((r) => r.id === next.id), out: MoneyAction[] = [{ type: "save", collection: "recurring", record: next }];
  if (!before || !validDate(today)) return out;
  const moved = before.nextChargeDate !== next.nextChargeDate || before.recurrence.unit !== next.recurrence.unit || before.recurrence.interval !== next.recurrence.interval, taken = new Set(state.bills.filter((b) => b.recurringId === next.id).map((b) => b.dueDate));
  for (const b of state.bills.filter((x) => x.recurringId === next.id && x.dueDate >= today && !x.paid)) {
    if (storedOccurrence(state, b).paidCents) continue;
    const change: MoneyBill = { ...b, name: b.name === before.name ? next.name : b.name, amountCents: b.amountCents === (before.amountCents ?? 0) ? next.amountCents ?? 0 : b.amountCents };
    if (moved && next.status === "active") {
      const gap = (d: string) => Math.abs(Date.parse(`${d}T12:00:00Z`) - Date.parse(`${b.dueDate}T12:00:00Z`)), reach = (n: number) => new Date(Date.parse(`${b.dueDate}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10), options = occurrenceDates(next, reach(-15) < today ? today : reach(-15), reach(15)).sort((x, y) => gap(x) - gap(y));
      if (options.length && !options.includes(b.dueDate)) { const to = options.find((d) => !taken.has(d)); if (to) { taken.add(to); change.dueDate = to; } }
    }
    if (change.name !== b.name || change.amountCents !== b.amountCents || change.dueDate !== b.dueDate) out.push({ type: "save", collection: "bills", record: change });
    if (change.dueDate !== b.dueDate || change.name !== b.name) for (const a of state.allocations.filter((x) => x.billId === b.id)) if (a.dueDate === b.dueDate || a.name === b.name) out.push({ type: "save", collection: "allocations", record: { ...a, dueDate: a.dueDate === b.dueDate ? change.dueDate : a.dueDate, name: a.name === b.name ? change.name : a.name } });
  }
  return out;
}
export function occurrenceStatus(o: BillOccurrence, today: string): BillStatus {
  if (o.confirmed || (o.amountCents > 0 && o.paidCents >= o.amountCents)) return "paid";
  if (o.paidCents > 0) return "partial";
  return o.dueDate < today ? "overdue" : o.dueDate === today ? "due" : "upcoming";
}
/** The stored bill for an occurrence, created from its definition only when something about it must be saved. */
export function occurrenceRecord(o: BillOccurrence, state: MoneyState, id: string = crypto.randomUUID()): MoneyBill {
  const existing = o.billId ? state.bills.find((b) => b.id === o.billId) : undefined;
  return existing ?? { id, name: o.name, amountCents: o.amountCents, dueDate: o.dueDate, recurrence: "once", categoryId: o.categoryId, cardId: o.cardId, paid: false, recurringId: o.recurringId };
}
