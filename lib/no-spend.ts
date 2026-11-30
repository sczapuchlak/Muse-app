/**
 * The No-Spend Challenge (Money → Spending). Pure rules: what a confirmed day is, what Muse notices in the ledger, and
 * how the month and the streak are counted. The person's answer is the record; transactions only ever suggest.
 *
 * Streaks: consecutive *confirmed* no-spend dates, across month boundaries. Today only counts once it is confirmed, and
 * while it is unmarked it never breaks a streak (the day isn't over). Any other unmarked past day does end the run until
 * it is filled in; filling it in later recalculates everything. Nothing here is stored.
 *
 * Success rate: confirmed no-spend days ÷ eligible elapsed days in the month. A day is eligible from the date the
 * challenge began (or the earliest day marked, if earlier). Today joins once it is marked. Unmarked days stay in the
 * denominator and are always shown as "unmarked", never as spending.
 */
import { shiftCalendarMonth } from "./calendar";
import { shiftDate } from "./dates";
import { monthPeriod, spendingTransactions, splitRemainder, type MoneyPeriod, type MoneyState, type MoneyTransaction } from "./money";

export type NoSpendOutcome = "no_spend" | "spent";
export type NoSpendDay = { date: string; outcome: NoSpendOutcome | null; note: string | null };
export type NoSpendDays = Record<string, NoSpendDay>;
export type NoSpendSettings = { enabled: boolean; startedOn: string | null; suggestions: boolean; excludeBills: boolean; excludedCategoryIds: string[]; excludedSubcategoryIds: string[]; intention: string | null };
export const defaultNoSpendSettings = (): NoSpendSettings => ({ enabled: false, startedOn: null, suggestions: true, excludeBills: true, excludedCategoryIds: [], excludedSubcategoryIds: [], intention: null });
export const NOTE_LIMIT = 500, INTENTION_LIMIT = 280;

// ── What the ledger says about a day ────────────────────────────────────────────────────────────────────────────
export type DayPurchase = { id: string; merchant: string; amountCents: number; category: string };
export type DaySpending = { counted: DayPurchase[]; essential: DayPurchase[]; countedCents: number };
const none: DaySpending = { counted: [], essential: [], countedCents: 0 };
type Exclusions = Pick<NoSpendSettings, "excludeBills" | "excludedCategoryIds" | "excludedSubcategoryIds">;

/**
 * Purchases grouped by date. Reads Money's one definition of spending, so transfers and card payments never
 * appear. A split counts part by part; whatever has no category counts, because unknown isn't the same as essential.
 */
export function spendingByDay(state: MoneyState, rules: Exclusions, start: string, end: string): Map<string, DaySpending> {
  const cats = new Set(rules.excludedCategoryIds), subs = new Set(rules.excludedSubcategoryIds), names = new Map(state.categories.map((c) => [c.id, c.name]));
  const out = new Map<string, DaySpending>();
  for (const item of spendingTransactions(state, { start, end, label: "" })) {
    if (item.amountCents <= 0) continue;
    const day = out.get(item.date) ?? { counted: [], essential: [], countedCents: 0 };
    const parts = transactionParts(item), essentialPart = (p: { categoryId?: string; subcategoryId?: string }) => (rules.excludeBills && !!item.billId) || (!!p.categoryId && cats.has(p.categoryId)) || (!!p.subcategoryId && subs.has(p.subcategoryId));
    for (const [list, rows] of [["counted", parts.filter((p) => !essentialPart(p))], ["essential", parts.filter(essentialPart)]] as const) {
      const amountCents = rows.reduce((n, p) => n + p.amountCents, 0);
      if (!amountCents) continue;
      day[list].push({ id: item.id, merchant: item.merchant, amountCents, category: [...new Set(rows.map((p) => (p.categoryId && names.get(p.categoryId)) || "No category"))].join(", ") });
      if (list === "counted") day.countedCents += amountCents;
    }
    out.set(item.date, day);
  }
  return out;
}
function transactionParts(item: MoneyTransaction): { categoryId?: string; subcategoryId?: string; amountCents: number }[] {
  if (!item.splits.length) return [{ categoryId: item.categoryId, subcategoryId: item.subcategoryId, amountCents: item.amountCents }];
  const rest = splitRemainder(item);
  return rest > 0 ? [...item.splits, { amountCents: rest }] : item.splits;
}
export const daySpending = (map: Map<string, DaySpending>, date: string) => map.get(date) ?? none;

export type Suggestion = "spent" | "no_spend" | null;
/** What Muse would suggest for an unmarked past day or today. Today is only ever suggested as spending: it isn't over. */
export function suggestionFor(day: NoSpendDay | undefined, spending: DaySpending, date: string, today: string): Suggestion {
  if (day?.outcome || !today || date > today) return null;
  if (spending.counted.length) return "spent";
  return date === today ? null : "no_spend";
}
/** The confirmed answer and the ledger disagree. Shown, never changed. */
export function conflictFor(day: NoSpendDay | undefined, spending: DaySpending): "purchases-on-no-spend" | null {
  return day?.outcome === "no_spend" && spending.counted.length ? "purchases-on-no-spend" : null;
}

// ── Counting ────────────────────────────────────────────────────────────────────────────────────────────────────
export function currentStreak(days: NoSpendDays, today: string): number {
  if (!today) return 0;
  let date = days[today]?.outcome ? today : shiftDate(today, -1), n = 0;
  while (days[date]?.outcome === "no_spend") { n++; date = shiftDate(date, -1); }
  return n;
}
/** The run that would continue if yesterday were confirmed: an unmarked yesterday after a run, and nothing since. */
export function streakWaiting(days: NoSpendDays, today: string): { date: string; length: number } | null {
  if (!today || days[today]?.outcome === "spent") return null;
  const date = shiftDate(today, -1);
  if (days[date]?.outcome) return null;
  let n = 0;
  for (let d = shiftDate(date, -1); days[d]?.outcome === "no_spend"; d = shiftDate(d, -1)) n++;
  return n ? { date, length: n } : null;
}
export function longestStreak(days: NoSpendDays, today: string): number {
  let best = 0, run = 0, last = "";
  for (const date of Object.keys(days).sort()) {
    if (days[date].outcome !== "no_spend" || (today && date > today)) continue;
    run = last && shiftDate(last, 1) === date ? run + 1 : 1;
    last = date; best = Math.max(best, run);
  }
  return best;
}
export type MonthStats = { noSpend: number; spent: number; unmarked: number; elapsed: number; rate: number | null; complete: boolean };
/** Where the challenge begins: its start date, or the earliest day marked if that is earlier. */
export function eligibleFrom(days: NoSpendDays, settings: Pick<NoSpendSettings, "startedOn">): string | null {
  const first = Object.keys(days).filter((d) => days[d].outcome).sort()[0];
  return [first, settings.startedOn].filter((d): d is string => !!d).sort()[0] ?? null;
}
export function monthStats(days: NoSpendDays, settings: Pick<NoSpendSettings, "startedOn">, month: string, today: string): MonthStats {
  const dates = monthDates(month), from = eligibleFrom(days, settings);
  const counted = dates.filter((d) => !!from && d >= from && !!today && (d < today || (d === today && !!days[d]?.outcome)));
  const noSpend = counted.filter((d) => days[d]?.outcome === "no_spend").length, spent = counted.filter((d) => days[d]?.outcome === "spent").length;
  return { noSpend, spent, unmarked: counted.length - noSpend - spent, elapsed: counted.length, rate: counted.length ? noSpend / counted.length : null, complete: noSpend === dates.length };
}

// ── The calendar ────────────────────────────────────────────────────────────────────────────────────────────────
export const validMonth = (value: string | null | undefined): value is string => !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export function monthDates(month: string): string[] {
  const { start, end } = monthPeriod(`${month}-01`);
  return Array.from({ length: Number(end.slice(8)) }, (_, i) => shiftDate(start, i));
}
/** Monday-first weeks, with null where the month hasn't begun or has ended. */
export function monthWeeks(month: string): (string | null)[][] {
  const dates = monthDates(month), lead = (new Date(`${dates[0]}T12:00:00Z`).getUTCDay() + 6) % 7, cells: (string | null)[] = [...Array<null>(lead).fill(null), ...dates];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
export const shiftMonth = (month: string, by: number) => shiftCalendarMonth(`${month}-01`, by).slice(0, 7);
export const monthLabel = (month: string) => monthPeriod(`${month}-01`).label;
/** The month a reporting period opens on: today's month when the period holds today, otherwise the month it covers most. */
export function challengeMonth(period: MoneyPeriod, today: string): string {
  if (today && today >= period.start && today <= period.end) return today.slice(0, 7);
  let best = period.start.slice(0, 7), most = 0;
  for (let m = best; m <= period.end.slice(0, 7); m = shiftMonth(m, 1)) {
    const all = monthPeriod(`${m}-01`), from = all.start > period.start ? all.start : period.start, to = all.end < period.end ? all.end : period.end;
    const n = Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000) + 1;
    if (n > most) { most = n; best = m; }
  }
  return best;
}
export type TileState = "no_spend" | "spent" | "open" | "future";
export const tileState = (day: NoSpendDay | undefined, date: string, today: string): TileState => today && date > today ? "future" : day?.outcome ?? "open";

/** Names that usually mean an essential. Only pre-ticks the setup list; nothing is excluded until the person starts. */
export const looksEssential = (name: string) => /\b(rent|mortgage|housing|utilit(y|ies)|bills?|grocer(y|ies)|loans?|debt|insurance|medical|health ?care|medicine|childcare|taxes)\b/i.test(name);
