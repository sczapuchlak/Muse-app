/**
 * The Recurring page, worked out from the recurring definitions and what is recorded about each due date. Stores
 * nothing, and nothing here is a payment: "paid" means the person marked that one date paid, or recorded payments cover
 * it. Autopay and a date passing prove nothing.
 */
import { formatMoney, type MoneyState } from "./money";
import { occurrenceDates, occurrenceFor, occurrenceStatus, type BillOccurrence } from "./money-reconcile";
import { annualizedCents, expectedRecurringWindow, nextRecurringDate, recurrencePresets, recurringBucket, recurringKind, type Recurrence, type RecurringKind, type RecurringPayment } from "./recurring";
import { shiftDate, validDate } from "./dates";

/** Where a due date stands. "unconfirmed": the date passed and nothing says it was paid, but it isn't called overdue
 *  because it pays itself, or is a subscription or unsorted charge that usually does. */
export type OccurrenceState = "paid" | "partial" | "overdue" | "unconfirmed" | "due" | "upcoming" | "paused" | "ended";
export const groups = ["Due soon", "Later this month", "Next month", "Later", "Paused", "Ended"] as const;
export type Group = (typeof groups)[number];
export type BoardRow = {
  item: RecurringPayment; kind?: RecurringKind; group: Group; state: OccurrenceState;
  /** The date this row is about: one that passed and still needs an answer, else the next one. */
  date: string | null; occurrence: BillOccurrence | null;
  /** The date before it, when it was settled: "Nov 2 paid". */
  settled: string | null; monthlyCents: number | null; annualCents: number | null; estimated: boolean;
};
const DAYS = { day: 1, week: 7, month: 28, year: 365 } as const;
/** How far back an unanswered date still asks: a full month once this payment has ever been tracked (a bill, or marked
 *  before); a week otherwise, so starting to use this never fills the page with old dates nobody tracked. */
const lookback = (state: MoneyState, item: RecurringPayment) => Math.min(item.showInBills || state.bills.some((b) => b.recurringId === item.id) ? 31 : 7, DAYS[item.recurrence.unit] * item.recurrence.interval);

export function occurrenceState(item: RecurringPayment, o: BillOccurrence, today: string): OccurrenceState {
  const status = occurrenceStatus(o, today);
  return status === "overdue" && (item.autopay || recurringKind(item) !== "bill") ? "unconfirmed" : status;
}
export function boardRow(state: MoneyState, item: RecurringPayment, today: string): BoardRow {
  const annual = annualizedCents(item), base = { item, kind: recurringKind(item), annualCents: annual === null ? null : Math.round(annual), monthlyCents: annual === null ? null : Math.round(annual / 12), estimated: item.amountBehavior === "estimated" };
  const next = nextRecurringDate(item, today);
  if (item.status !== "active") return { ...base, group: item.status === "paused" ? "Paused" : "Ended", state: item.status === "paused" ? "paused" : "ended", date: null, occurrence: null, settled: null };
  const past = validDate(today) ? occurrenceDates(item, shiftDate(today, -lookback(state, item)), shiftDate(today, -1)) : [];
  const last = past.at(-1), lastOccurrence = last ? occurrenceFor(state, item, last) : null, lastState = lastOccurrence ? occurrenceState(item, lastOccurrence, today) : null;
  if (lastOccurrence && lastState !== "paid") return { ...base, group: "Due soon", state: lastState!, date: last!, occurrence: lastOccurrence, settled: null };
  if (!next) return { ...base, group: "Ended", state: "ended", date: null, occurrence: null, settled: last ?? null };
  const occurrence = occurrenceFor(state, item, next), bucket = recurringBucket(next, today);
  return { ...base, group: bucket === "Next 7 days" ? "Due soon" : (bucket as Group), state: occurrenceState(item, occurrence, today), date: next, occurrence, settled: last ?? null };
}
export const board = (state: MoneyState, today: string): BoardRow[] => state.recurring.map((item) => boardRow(state, item, today));

export type BoardSort = "due" | "name" | "amount" | "monthly";
export const boardSorts: { id: BoardSort | "grouped"; label: string }[] = [{ id: "grouped", label: "Grouped by date" }, { id: "due", label: "Next due" }, { id: "name", label: "Name" }, { id: "amount", label: "Amount" }, { id: "monthly", label: "Monthly equivalent" }];
/** Unknown amounts and undated rows always sort last. */
export function sortBoard(rows: BoardRow[], sort: BoardSort): BoardRow[] {
  const name = (a: BoardRow, b: BoardRow) => a.item.name.localeCompare(b.item.name) || a.item.id.localeCompare(b.item.id);
  return [...rows].sort((a, b) => sort === "name" ? name(a, b) : sort === "amount" ? (b.item.amountCents ?? -1) - (a.item.amountCents ?? -1) || name(a, b) : sort === "monthly" ? (b.monthlyCents ?? -1) - (a.monthlyCents ?? -1) || name(a, b) : (a.date ?? "z").localeCompare(b.date ?? "z") || name(a, b));
}
/** A group's monthly equivalent, with what it can't know. */
export const groupTotal = (rows: BoardRow[]) => ({ monthlyCents: rows.reduce((n, r) => n + (r.monthlyCents ?? 0), 0), unknown: rows.filter((r) => r.monthlyCents === null).length, estimated: rows.some((r) => r.estimated && r.monthlyCents !== null) });

// ---------- Coming up ----------

export type ComingRow = BoardRow & { date: string; occurrence: BillOccurrence };
/** Unanswered dates first, then what is due through the next seven days, soonest first; already-paid dates come last. */
export function comingSoon(state: MoneyState, today: string): ComingRow[] {
  const out: ComingRow[] = [];
  for (const row of board(state, today)) {
    if (row.date && row.occurrence && row.date < today) out.push(row as ComingRow);
    for (const date of validDate(today) ? occurrenceDates(row.item, today, shiftDate(today, 6)) : []) { const occurrence = occurrenceFor(state, row.item, date); out.push({ ...row, date, occurrence, state: occurrenceState(row.item, occurrence, today) }); }
  }
  const order = (r: ComingRow) => r.state === "paid" ? 2 : r.date < today ? 0 : 1;
  return out.sort((a, b) => order(a) - order(b) || a.date.localeCompare(b.date) || a.item.name.localeCompare(b.item.name));
}
const day = (date: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
export const daysFrom = (today: string, date: string) => Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
/** Relative words; the exact date is always shown beside them. */
export function dueWords(state: OccurrenceState, date: string, today: string): string {
  const n = daysFrom(today, date);
  if (state === "paid") return "Paid";
  if (n < 0) { const ago = `${-n} day${n === -1 ? "" : "s"}`; return state === "overdue" ? `Overdue by ${ago}` : state === "partial" ? `Partly paid, due ${ago} ago` : `Not confirmed, due ${ago} ago`; }
  return n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : n < 7 ? `Due ${day(date, { weekday: "long" })}` : `Due ${day(date, { month: "short", day: "numeric" })}`;
}

// ---------- The four figures ----------

export type Overview = { monthlyCents: number; active: number; unknown: number; estimated: boolean; week: { cents: number; count: number; paid: number; unknown: number; estimated: boolean }; thirty: { cents: number; estimated: boolean }; paid: { cents: number; count: number; due: number; unknown: number }; subscriptions: { active: number; paused: number; review: number; monthlyCents: number } };
export function overview(state: MoneyState, today: string): Overview {
  const rows = board(state, today), active = rows.filter((r) => r.date && nextRecurringDate(r.item, today)), total = groupTotal(active);
  const seven = expectedRecurringWindow(state.recurring, today, 7), thirty = expectedRecurringWindow(state.recurring, today, 30);
  // Only dates this month, and only what was confirmed: recorded payments when there are any, else the amount marked paid.
  const start = `${today.slice(0, 7)}-01`, end = validDate(today) ? new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0, 12)).toISOString().slice(0, 10) : today;
  const month = new Map<string, { item?: RecurringPayment; o: BillOccurrence }>();
  for (const item of state.recurring) for (const date of occurrenceDates(item, start, end)) { const o = occurrenceFor(state, item, date); month.set(`${item.id}@${date}`, { item, o }); }
  // A stored date of a paused, cancelled or re-dated payment still happened.
  for (const b of state.bills) if (b.recurringId && b.dueDate >= start && b.dueDate <= end && !month.has(`${b.recurringId}@${b.dueDate}`)) { const item = state.recurring.find((r) => r.id === b.recurringId); if (item) { const o = occurrenceFor(state, item, b.dueDate); if (occurrenceStatus(o, today) === "paid") month.set(`${b.recurringId}@${b.dueDate}`, { item, o }); } }
  const all = [...month.values()], paid = all.filter(({ o }) => occurrenceStatus(o, today) === "paid"), amount = (o: BillOccurrence) => o.paidCents || o.amountCents;
  const subs = rows.filter((r) => r.kind === "subscription"), live = subs.filter((r) => r.item.status === "active" && nextRecurringDate(r.item, today));
  return {
    monthlyCents: total.monthlyCents, active: active.length, unknown: total.unknown, estimated: total.estimated,
    week: { cents: seven.totalCents, count: seven.occurrences.length, paid: seven.occurrences.filter((x) => occurrenceStatus(occurrenceFor(state, state.recurring.find((r) => r.id === x.recordId)!, x.date), today) === "paid").length, unknown: seven.unknown, estimated: seven.estimated > 0 },
    thirty: { cents: thirty.totalCents, estimated: thirty.estimated > 0 },
    paid: { cents: paid.reduce((n, { o }) => n + amount(o), 0), count: paid.length, due: all.length, unknown: paid.filter(({ o }) => !amount(o)).length },
    subscriptions: { active: live.length, paused: subs.filter((r) => r.item.status === "paused").length, review: live.filter((r) => r.item.audit === "later").length, monthlyCents: live.reduce((n, r) => n + (r.monthlyCents ?? 0), 0) },
  };
}

// ---------- History and linking ----------

/** Recent due dates of one payment, newest first, with how each stands. Dates before it began are not invented. */
export function recentDates(state: MoneyState, item: RecurringPayment, today: string, limit = 6): { date: string; state: OccurrenceState; occurrence: BillOccurrence }[] {
  const back = validDate(today) ? occurrenceDates(item, shiftDate(today, -400), today) : [], stored = state.bills.filter((b) => b.recurringId === item.id).map((b) => b.dueDate);
  return [...new Set([...back, ...stored])].sort().reverse().slice(0, limit).map((date) => { const occurrence = occurrenceFor(state, item, date); return { date, occurrence, state: occurrenceState(item, occurrence, today) }; });
}
/** Recorded transactions that could be this date's payment: within 15 days, not already paying another bill. Closest first. */
export function linkable(state: MoneyState, o: BillOccurrence) {
  const gap = (date: string) => Math.abs(daysFrom(o.dueDate, date));
  return state.transactions.filter((t) => !t.billId && !t.transfer && gap(t.date) <= 15).sort((a, b) => Math.abs(a.amountCents - o.amountCents) - Math.abs(b.amountCents - o.amountCents) || gap(a.date) - gap(b.date)).slice(0, 12);
}

// ---------- Words and pictures ----------

/** "Every month", "Every 2 weeks". */
export function repeatsLabel(r: Recurrence): string {
  if (r.interval === 1) return `Every ${r.unit}`;
  if (r.interval === 3 && r.unit === "month") return "Every quarter";
  return recurrencePresets.find((p) => p.value.interval === r.interval && p.value.unit === r.unit)?.label ?? `Every ${r.interval} ${r.unit}s`;
}
export const amountText = (cents: number | undefined | null, estimated: boolean) => cents === undefined || cents === null ? "Not set" : `${estimated ? "≈ " : ""}${formatMoney(cents)}`;
const pictures: [RegExp, string][] = [[/\b(rent|mortgage|hoa|home|apartment)\b/i, "home"], [/electric|power|energy|\bgas\b/i, "bolt"], [/phone|internet|wi-?fi|mobile|cell|broadband/i, "wifi"], [/water|sewer/i, "water"], [/spotify|music|audible|podcast/i, "music"], [/cloud|storage|icloud|dropbox|drive/i, "cloud"], [/gym|fitness|pilates|yoga|peloton/i, "dumbbell"], [/netflix|hulu|disney|hbo|\bmax\b|youtube|paramount|peacock|\btv\b/i, "television"], [/\bcar\b|auto|vehicle|parking/i, "car"], [/insurance/i, "shield"], [/book|kindle|magazine|news|times|libro/i, "book"], [/game|xbox|playstation|nintendo/i, "gamepad"], [/clean|laundry|maid/i, "broom"], [/\b(cat|dog|pet|vet)\b/i, "paw"], [/doctor|therapy|medic|health|dental|pharm/i, "heart-pulse"], [/loan|credit card|card payment/i, "creditcard"], [/grocer|meal|food|coffee/i, "basket"], [/gift|donat|charity|patreon/i, "gift"], [/class|course|school|tuition|duolingo/i, "graduation"], [/claude|chatgpt|openai|adobe|notion|software|app\b|saas|microsoft|google|apple/i, "laptop"]];
/** A picture for a row from its own name; decoration only, so a miss is just the repeat mark. */
export const rowPicture = (name: string) => pictures.find(([pattern]) => pattern.test(name))?.[1] ?? null;
