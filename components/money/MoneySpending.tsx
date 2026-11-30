"use client";
import { useState } from "react";
import { challengeMonth, monthDates, spendingByDay, validMonth } from "@/lib/no-spend";
import type { MoneyPeriod, Paycheck } from "@/lib/money";
import { spendingTransactions } from "@/lib/money";
import { MuseHeading } from "@/components/design/MuseHeading";
import { MoneyNumeral, PeriodTrack, SpendingFacts, SpendingMix } from "./MoneyHero";
import { SpendingSummary } from "./MoneyViews";
import { useMoney } from "./MoneyStore";
import { NoSpendCard } from "./nospend/NoSpendCard";
import { NoSpendChallenge } from "./nospend/NoSpendChallenge";
import { useNoSpend } from "./nospend/useNoSpend";
import "./MoneySpending.css";

/**
 * Spending V2: where it went, when it happened, and what wasn't spent. The first two read the reporting period; the
 * challenge reads calendar months and keeps its own month, opening on the period's (a new period resets that choice).
 */
export function SpendingOverview({ paycheck, period, today, spent, timeZone, challenge, onChallenge, controls, ledger }: { controls: React.ReactNode; paycheck?: Paycheck; period: MoneyPeriod; today: string; spent: number; timeZone: string; challenge: boolean; onChallenge: (open: boolean) => void; ledger: React.ReactNode }) {
  const { state } = useMoney(), noSpend = useNoSpend(timeZone), key = `${period.start}/${period.end}`;
  const [picked, setPicked] = useState<{ key: string; month: string } | null>(null);
  const month = picked?.key === key && validMonth(picked.month) ? picked.month : challengeMonth(period, today), dates = monthDates(month), onMonth = (next: string) => setPicked({ key, month: next });
  // Today's purchases matter on the card whatever month is shown, so the read spans both.
  const spending = spendingByDay(state, noSpend.settings, today < dates[0] ? today : dates[0], today > dates.at(-1)! ? today : dates.at(-1)!);
  if (challenge && noSpend.phase === "ready" && noSpend.settings.enabled) return <NoSpendChallenge noSpend={noSpend} month={month} today={today} spending={spending} onMonth={onMonth} onBack={() => onChallenge(false)} />;
  // Opening straight onto the challenge: wait for it rather than flashing the dashboard.
  if (challenge && noSpend.phase === "loading") return <section className="muse-money-panel" aria-busy="true" aria-label="No-Spend Challenge"><MuseHeading level={2} size="lg" icon="purse" tone={2} title="No-Spend Challenge" /></section>;
  const days = Math.round((Date.parse(`${period.end}T12:00:00Z`) - Date.parse(`${period.start}T12:00:00Z`)) / 86400000) + 1;
  return <>
    {controls}
    <SpendingSummary paycheck={paycheck} period={period} />
    <div className="muse-money-spending-insights">
      <section className="muse-money-panel muse-spend-mix"><MuseHeading icon="pie" tone={3} title="Where it went" /><div className="muse-spend-total"><p className="muse-money-income muse-money-insight-total"><MoneyNumeral cents={spent} /></p><small>{period.label}</small></div><SpendingMix period={period} rows={5} /></section>
      <section className="muse-money-panel muse-spend-days" data-dense={days > 18 || undefined}><MuseHeading icon="calendar" tone={1} title="Day by day" />{days < 2 || days > 42 ? <p className="card-description">Choose a period of 2 to 42 days to see each day.</p> : <PeriodTrack period={period} today={today} />}{spendingTransactions(state, period).length ? <SpendingFacts period={period} today={today} /> : <p className="card-description">Days fill in as you record purchases.</p>}</section>
      <NoSpendCard noSpend={noSpend} month={month} today={today} spending={spending} onMonth={onMonth} onOpen={() => onChallenge(true)} />
    </div>
    {ledger}
  </>;
}
