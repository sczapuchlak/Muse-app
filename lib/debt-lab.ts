/**
 * Debt Lab's payoff engine: deterministic, integer cents, no AI and no network. It reads the Cards a person already
 * keeps and never changes one; a projection is an estimate, never a record.
 *
 * The model (shown to the person in "How this is estimated"):
 * - One payment a month per card, the first one next calendar month. Interest for a month is added before its payment:
 *   balance × APR ÷ 12, rounded to the nearest cent (half up). APRs are held fixed; fees, new purchases and promotional
 *   rates are not modeled.
 * - Every month each card gets its minimum (or its whole balance, if smaller). The monthly total stays the same for the
 *   whole plan (all minimums + the extra), so when a card reaches zero its payment rolls into the next priority card.
 * - A minimum is the amount entered on the card, held fixed. With none entered it is ESTIMATED as the larger of $25 and
 *   1% of today's balance plus a month of interest, and every figure that used it says so.
 * - A card whose APR is unknown is left out (unknown is never 0%). A known 0% is simply interest-free.
 * - A one-time payment lands in its month, after that month's interest; one dated this month lands before any interest.
 */
import type { CreditCard } from "./money";
import { recurrenceDate } from "./recurring";
import { validDate } from "./dates";

export const strategies = ["avalanche", "snowball", "hybrid", "custom"] as const;
export type Strategy = (typeof strategies)[number];
export const strategyInfo: Record<Strategy, { name: string; tag: string; blurb: string; rule: string }> = {
  avalanche: { name: "Avalanche", tag: "Highest rate first", blurb: "Highest rate first. Usually costs the least.", rule: "Extra money goes to the highest APR first, then the next highest." },
  snowball: { name: "Snowball", tag: "Smallest balance first", blurb: "Smallest balance first. Early wins.", rule: "Extra money goes to the smallest balance first, then the next smallest." },
  hybrid: { name: "Hybrid", tag: "One win, then rates", blurb: "One small win, then highest rate.", rule: "Extra money clears one card you choose first (the smallest balance unless you pick another), then follows the highest APR." },
  custom: { name: "Custom", tag: "Your order", blurb: "Exactly the order you choose.", rule: "Extra money follows the order you set in Payoff order." },
};

export type Debt = { id: string; name: string; balanceCents: number; apr: number; minimumCents: number; minimumEstimated: boolean; accent?: string };
export type OneTime = { id: string; amountCents: number; date: string; cardId?: string };
export type Scenario = { strategy: Strategy; extraCents: number; oneTimes: OneTime[]; hybridFirstId?: string; customOrder: string[] };
export type MonthRow = { month: string; balanceCents: number; paidCents: number; interestCents: number; principalCents: number; balances: Record<string, number> };
export type CardOutcome = { id: string; payoffMonth: string | null; months: number | null; interestCents: number; payoffRank: number | null };
export type Problem = "none" | "no-debt" | "budget-below-minimums" | "never-pays-off";
export type Projection = {
  problem: Problem; startMonth: string; startCents: number; months: number | null; debtFreeMonth: string | null; interestCents: number; monthlyCents: number;
  rows: MonthRow[]; order: string[]; cards: Record<string, CardOutcome>; firstPayoff: { id: string; month: string; months: number } | null;
};
/** Fifty years: past this a plan is reported as not paying off, never as a date. */
export const HORIZON = 600;

const cents = (n: number) => Number.isSafeInteger(n) && n >= 0;
/** APR as thousandths of a percent, so 22.99% is 22990 exactly and no interest is computed on a float. */
const aprUnits = (apr: number) => Math.round(apr * 1000);
/** One month of interest on a balance, nearest cent (half up). */
export function monthlyInterest(balanceCents: number, apr: number): number {
  const units = aprUnits(apr);
  if (balanceCents <= 0 || units <= 0) return 0;
  return Number((BigInt(balanceCents) * BigInt(units) * BigInt(2) + BigInt(1_200_000)) / BigInt(2_400_000));
}
export const estimatedMinimum = (balanceCents: number, apr: number) => Math.max(2500, Math.round(balanceCents / 100) + monthlyInterest(balanceCents, apr));
export function monthKey(date: string, add = 0): string {
  const t = Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1 + add;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
export const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
export const monthText = (month: string, style: "short" | "long" = "short") => new Intl.DateTimeFormat("en-US", { month: style, year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));

/** The next monthly due date. Card payments come due on the same day each month, so a past date rolls forward. */
export function nextCardDue(card: Pick<CreditCard, "dueDate">, today: string): string | null {
  if (!card.dueDate || !validDate(card.dueDate) || !validDate(today)) return null;
  if (card.dueDate >= today) return card.dueDate;
  for (let step = Math.max(0, monthsBetween(card.dueDate, today) - 1); ; step++) {
    const date = recurrenceDate(card.dueDate, { interval: 1, unit: "month" }, step);
    if (!date) return null;
    if (date >= today) return date;
  }
}

// ---------- What can be projected, and what is missing ----------

export type Missing = { cardId: string; name: string; apr: boolean; minimum: boolean };
/** Cards that owe something, split into those that can be projected and what each one still needs. */
export function debtsFrom(cards: CreditCard[], excluded: string[] = []): { debts: Debt[]; missing: Missing[]; unknownApr: CreditCard[]; left: CreditCard[]; owedCents: number } {
  const owing = cards.filter((c) => c.balanceCents > 0), included = owing.filter((c) => !excluded.includes(c.id));
  const usable = (c: CreditCard) => c.apr !== undefined && Number.isFinite(c.apr) && c.apr >= 0;
  return {
    debts: included.filter(usable).map((c) => {
      const estimated = !c.minimumCents;
      return { id: c.id, name: c.name, balanceCents: c.balanceCents, apr: c.apr!, minimumCents: estimated ? estimatedMinimum(c.balanceCents, c.apr!) : c.minimumCents!, minimumEstimated: estimated, accent: c.accent };
    }),
    missing: included.filter((c) => !usable(c) || !c.minimumCents).map((c) => ({ cardId: c.id, name: c.name, apr: !usable(c), minimum: !c.minimumCents })),
    unknownApr: included.filter((c) => !usable(c)), left: owing.filter((c) => excluded.includes(c.id)),
    owedCents: owing.reduce((n, c) => n + c.balanceCents, 0),
  };
}

// ---------- Priority ----------

const byRate = (a: Debt, b: Debt) => b.apr - a.apr || a.balanceCents - b.balanceCents || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
const bySize = (a: Debt, b: Debt) => a.balanceCents - b.balanceCents || b.apr - a.apr || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
export function priority(debts: Debt[], s: Pick<Scenario, "strategy" | "hybridFirstId" | "customOrder">): string[] {
  const rate = [...debts].sort(byRate), size = [...debts].sort(bySize);
  if (s.strategy === "avalanche") return rate.map((d) => d.id);
  if (s.strategy === "snowball") return size.map((d) => d.id);
  if (s.strategy === "hybrid") {
    const first = debts.find((d) => d.id === s.hybridFirstId) ?? size[0];
    return first ? [first.id, ...rate.filter((d) => d.id !== first.id).map((d) => d.id)] : [];
  }
  // Custom: the saved order; a card added since goes last, by rate.
  const known = s.customOrder.filter((id, i) => s.customOrder.indexOf(id) === i && debts.some((d) => d.id === id));
  return [...known, ...rate.filter((d) => !known.includes(d.id)).map((d) => d.id)];
}

// ---------- The month-by-month simulation ----------

const empty = (startMonth: string, problem: Problem, extra: Partial<Projection> = {}): Projection => ({ problem, startMonth, startCents: 0, months: null, debtFreeMonth: null, interestCents: 0, monthlyCents: 0, rows: [], order: [], cards: {}, firstPayoff: null, ...extra });

export function simulate(debts: Debt[], s: Scenario, today: string, options: { budgetCents?: number; rollOver?: boolean; stop?: number } = {}): Projection {
  const startMonth = monthKey(today), order = priority(debts, s), startCents = debts.reduce((n, d) => n + d.balanceCents, 0);
  if (!debts.length || startCents <= 0) return empty(startMonth, "no-debt");
  if (!cents(s.extraCents) || debts.some((d) => !cents(d.balanceCents) || !cents(d.minimumCents) || !Number.isFinite(d.apr) || d.apr < 0)) throw new RangeError("Debt Lab needs nonnegative whole cents and APRs.");
  const minimums = debts.reduce((n, d) => n + d.minimumCents, 0), budget = options.budgetCents ?? minimums + s.extraCents;
  if (budget < minimums) return empty(startMonth, "budget-below-minimums", { startCents, monthlyCents: budget, order });
  const balance = new Map(debts.map((d) => [d.id, d.balanceCents])), interest = new Map(debts.map((d) => [d.id, 0])), done = new Map<string, number>(), rank: string[] = [];
  const total = () => [...balance.values()].reduce((n, b) => n + b, 0);
  const rows: MonthRow[] = [{ month: startMonth, balanceCents: startCents, paidCents: 0, interestCents: 0, principalCents: 0, balances: Object.fromEntries(balance) }];
  const pay = (id: string, amount: number, step: number) => {
    const owed = balance.get(id)!, paid = Math.min(owed, Math.max(0, amount));
    if (paid) balance.set(id, owed - paid);
    if (owed > 0 && owed === paid) { done.set(id, step); rank.push(id); }
    return paid;
  };
  /** Pays the target first, then whatever is left follows the priority order. */
  const spread = (amount: number, step: number, target?: string) => {
    let left = amount;
    for (const id of target && balance.has(target) ? [target, ...order] : order) { if (!left) break; left -= pay(id, left, step); }
    return amount - left;
  };
  const oneTimes = s.oneTimes.filter((o) => cents(o.amountCents) && o.amountCents && validDate(o.date) && monthsBetween(startMonth, o.date) >= 0);
  const extras = (step: number) => oneTimes.filter((o) => monthsBetween(startMonth, o.date) === step).reduce((n, o) => n + spread(o.amountCents, step, o.cardId), 0);
  // A one-time payment dated this month lands before any interest is added.
  const now = extras(0);
  if (now) Object.assign(rows[0], { balanceCents: total(), paidCents: now, principalCents: now, balances: Object.fromEntries(balance) });
  let totalInterest = 0, step = 0;
  while (total() > 0 && step < (options.stop ?? HORIZON)) {
    step += 1;
    let monthInterest = 0, paid = 0;
    for (const d of debts) {
      const add = monthlyInterest(balance.get(d.id)!, d.apr);
      balance.set(d.id, balance.get(d.id)! + add); interest.set(d.id, interest.get(d.id)! + add); monthInterest += add;
    }
    for (const d of debts) paid += pay(d.id, d.minimumCents, step);
    // Minimums-only (no roll-over) stops here: a finished card's minimum simply stops being paid.
    if (options.rollOver !== false) paid += spread(budget - paid, step);
    paid += extras(step);
    totalInterest += monthInterest;
    const left = total();
    rows.push({ month: monthKey(today, step), balanceCents: left, paidCents: paid, interestCents: monthInterest, principalCents: paid - monthInterest, balances: Object.fromEntries(balance) });
    // Numbers past safe precision mean the balance is running away; it will not be paid off.
    if (!Number.isSafeInteger(left)) break;
  }
  const finished = total() === 0, outcome = (d: Debt): CardOutcome => ({ id: d.id, payoffMonth: done.has(d.id) ? monthKey(today, done.get(d.id)!) : null, months: done.get(d.id) ?? null, interestCents: interest.get(d.id)!, payoffRank: rank.includes(d.id) ? rank.indexOf(d.id) + 1 : null });
  return {
    problem: finished ? "none" : "never-pays-off", startMonth, startCents, months: finished ? step : null, debtFreeMonth: finished ? monthKey(today, step) : null,
    interestCents: totalInterest, monthlyCents: budget, rows, order, cards: Object.fromEntries(debts.map((d) => [d.id, outcome(d)])),
    firstPayoff: rank[0] ? { id: rank[0], month: monthKey(today, done.get(rank[0])!), months: done.get(rank[0])! } : null,
  };
}

/** Only the minimums, nothing extra, nothing rolled over: the baseline savings are measured against. */
export const minimumsOnly = (debts: Debt[], today: string) => simulate(debts, { strategy: "avalanche", extraCents: 0, oneTimes: [], customOrder: [] }, today, { rollOver: false });

export type Comparison = Record<Strategy, Projection>;
export const compare = (debts: Debt[], s: Scenario, today: string): Comparison => Object.fromEntries(strategies.map((strategy) => [strategy, simulate(debts, { ...s, strategy }, today)])) as Comparison;

// ---------- Plain-language reads, every number from the projections above ----------

const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n / 100);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export type Insight = { id: string; title: string; text: string };
export function advise(debts: Debt[], all: Comparison, chosen: Strategy): Insight[] {
  const out: Insight[] = [], { avalanche: a, snowball: b } = all, name = (id: string) => debts.find((d) => d.id === id)?.name ?? "a card";
  if (debts.length > 1 && a.problem === "none" && b.problem === "none" && a.firstPayoff && b.firstPayoff) {
    const saves = b.interestCents - a.interestCents, sooner = a.firstPayoff.months - b.firstPayoff.months;
    const cost = saves > 0 ? `Avalanche is projected to cost ${money(saves)} less interest` : saves < 0 ? `Snowball is projected to cost ${money(-saves)} less interest here` : "Avalanche and Snowball are projected to cost the same interest";
    const win = sooner > 0 ? `Snowball pays off its first card (${name(b.firstPayoff.id)}) ${plural(sooner, "month")} sooner` : sooner < 0 ? `Avalanche pays off its first card (${name(a.firstPayoff.id)}) ${plural(-sooner, "month")} sooner` : "both pay off their first card in the same month";
    out.push({ id: "tradeoff", title: "Avalanche or Snowball", text: saves > 0 && sooner > 0 ? `${cost}, while ${win}. Less interest or an earlier win: it depends what keeps you going.` : `${cost}, and ${win}.` });
  }
  const costs = debts.map((d) => ({ d, month: monthlyInterest(d.balanceCents, d.apr) })).sort((x, y) => y.month - x.month), allInterest = costs.reduce((n, c) => n + c.month, 0);
  if (costs.length > 1 && allInterest > 0 && costs[0].month / allInterest >= 0.4) out.push({ id: "costly", title: "Where the interest is", text: `${costs[0].d.name} is about ${money(costs[0].month)} of your ${money(allInterest)} monthly interest (${Math.round((costs[0].month / allInterest) * 100)}%), at ${costs[0].d.apr}% APR.` });
  const h = all.hybrid;
  if (debts.length > 2 && h.problem === "none" && a.problem === "none" && h.firstPayoff && a.firstPayoff && h.firstPayoff.months < a.firstPayoff.months) out.push({ id: "hybrid", title: "What an early win costs", text: `Hybrid clears ${name(h.firstPayoff.id)} in ${plural(h.firstPayoff.months, "month")}, ${plural(a.firstPayoff.months - h.firstPayoff.months, "month")} before Avalanche’s first, for ${h.interestCents > a.interestCents ? `${money(h.interestCents - a.interestCents)} more interest` : "no extra interest"}.` });
  if (chosen === "custom" && all.custom.problem === "none" && a.problem === "none") { const more = all.custom.interestCents - a.interestCents; out.push({ id: "custom", title: "Your own order", text: more > 0 ? `Your order is projected to cost ${money(more)} more than Avalanche. It’s your call, and Muse will follow it.` : more < 0 ? `Your order is projected to cost ${money(-more)} less than Avalanche.` : "Your order is projected to cost the same as Avalanche." }); }
  return out;
}

// ---------- A saved plan, and how reality compares ----------

export type PlanCard = { cardId: string; name: string; balanceCents: number; apr: number; minimumCents: number; minimumEstimated: boolean;
  /** Every payment and charge recorded on the card when the plan was saved: what is recorded since is the difference. */
  paidCents: number; chargedCents: number };
export type DebtPlan = { id: string; startedOn: string; strategy: Strategy; extraCents: number; oneTimes: OneTime[]; hybridFirstId?: string; customOrder: string[]; cards: PlanCard[]; debtFreeMonth: string | null; interestCents: number | null; monthlyCents: number; endedOn?: string };
export const planScenario = (p: DebtPlan): Scenario => ({ strategy: p.strategy, extraCents: p.extraCents, oneTimes: p.oneTimes, hybridFirstId: p.hybridFirstId, customOrder: p.customOrder });
export const planDebts = (p: DebtPlan): Debt[] => p.cards.map((c) => ({ id: c.cardId, name: c.name, balanceCents: c.balanceCents, apr: c.apr, minimumCents: c.minimumCents, minimumEstimated: c.minimumEstimated }));
/** The plan exactly as it was projected the day it was saved, from its own snapshot (later edits never rewrite it). */
export const planProjection = (p: DebtPlan): Projection => simulate(planDebts(p), planScenario(p), p.startedOn);

type Ledger = { cards: CreditCard[]; transactions: { cardId?: string; date: string; amountCents: number }[]; payments: { cardId: string; date: string; amountCents: number }[] };
/** A card's balance at the end of a date, from its dated opening balance; null before that. */
export function balanceOn(l: Ledger, card: CreditCard, date: string): number | null {
  if (card.openingBalanceCents === undefined || !card.openingAsOf || date < card.openingAsOf) return null;
  const within = (d: string) => d >= card.openingAsOf! && d <= date;
  return card.openingBalanceCents + l.transactions.filter((t) => t.cardId === card.id && within(t.date)).reduce((n, t) => n + t.amountCents, 0) - l.payments.filter((p) => p.cardId === card.id && within(p.date)).reduce((n, p) => n + p.amountCents, 0);
}
export const recordedPayments = (l: Pick<Ledger, "payments">, ids: Set<string>) => l.payments.filter((x) => ids.has(x.cardId)).reduce((n, x) => n + x.amountCents, 0);
export const recordedCharges = (l: Pick<Ledger, "transactions">, ids: Set<string>) => l.transactions.filter((x) => x.cardId && ids.has(x.cardId)).reduce((n, x) => n + x.amountCents, 0);
export type Progress = {
  baselineCents: number; currentCents: number; downCents: number; percent: number | null; paymentsCents: number; chargesCents: number; correctionsCents: number;
  expectedCents: number | null; aheadCents: number | null; paidOff: string[]; missingCards: string[]; points: { date: string; balanceCents: number }[];
};
/**
 * How the plan's cards have really moved since it was saved. Payments are what was recorded after saving (whatever date
 * they carry); the debt coming down is the balances themselves, so interest and new purchases are never mistaken for
 * progress. Whatever the ledger doesn't explain (a changed opening balance) is its own line.
 */
export function planProgress(p: DebtPlan, l: Ledger, today: string): Progress {
  const cards = p.cards.map((c) => ({ was: c, card: l.cards.find((x) => x.id === c.cardId) })), here = cards.filter((c) => c.card);
  const baselineCents = here.reduce((n, c) => n + c.was.balanceCents, 0), currentCents = here.reduce((n, c) => n + Math.max(0, c.card!.balanceCents), 0), ids = new Set(here.map((c) => c.card!.id));
  const paymentsCents = recordedPayments(l, ids) - here.reduce((n, c) => n + c.was.paidCents, 0), chargesCents = recordedCharges(l, ids) - here.reduce((n, c) => n + c.was.chargedCents, 0);
  const downCents = baselineCents - currentCents, projected = planProjection(p), step = monthsBetween(p.startedOn, today);
  const expected = projected.rows[Math.min(step, projected.rows.length - 1)]?.balanceCents ?? null;
  // The last day of each month since the plan began, and today: recorded balances only.
  const points = [{ date: p.startedOn, balanceCents: baselineCents }];
  for (let i = 0; i < step; i++) {
    const [y, m] = monthKey(p.startedOn, i).split("-").map(Number), end = new Date(Date.UTC(y, m, 0, 12)).toISOString().slice(0, 10), known = here.map((c) => balanceOn(l, c.card!, end));
    if (end > p.startedOn && known.every((b) => b !== null)) points.push({ date: end, balanceCents: known.reduce<number>((n, b) => n + Math.max(0, b!), 0) });
  }
  if (today > p.startedOn) points.push({ date: today, balanceCents: currentCents });
  return {
    baselineCents, currentCents, downCents, percent: baselineCents > 0 && downCents >= 0 ? Math.min(100, (downCents / baselineCents) * 100) : null, paymentsCents, chargesCents, correctionsCents: paymentsCents - chargesCents - downCents,
    expectedCents: expected, aheadCents: expected === null ? null : expected - currentCents, paidOff: here.filter((c) => c.was.balanceCents > 0 && c.card!.balanceCents <= 0).map((c) => c.card!.id), missingCards: cards.filter((c) => !c.card).map((c) => c.was.name), points,
  };
}
