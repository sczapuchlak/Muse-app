"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { currentStreak, daySpending, monthLabel, monthStats, monthWeeks, shiftMonth, streakWaiting, tileState, type DaySpending } from "@/lib/no-spend";
import { MuseHeading } from "@/components/design/MuseHeading";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseStar } from "@/components/MuseStar";
import { useMuseSpark } from "@/components/MuseSpark";
import { NoSpendSettingsDrawer } from "./NoSpendSettings";
import type { NoSpend } from "./useNoSpend";
import "./NoSpend.css";

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const shortDay = (d: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
/** "52% of 29 days · 4 unmarked": unmarked days are named, never folded into spending. */
export const rateText = (s: ReturnType<typeof monthStats>) => s.rate === null ? "Mark a day to begin" : `${Math.round(s.rate * 100)}% of ${s.elapsed} ${s.elapsed === 1 ? "day" : "days"} so far`;

export function MonthNav({ month, onMonth }: { month: string; onMonth: (m: string) => void }) {
  return <div className="muse-ns-nav" role="group" aria-label="Challenge month">
    <button type="button" aria-label={`Previous month, ${monthLabel(shiftMonth(month, -1))}`} onClick={() => onMonth(shiftMonth(month, -1))}><MuseIcon name="chevron" size={14} /></button>
    <span aria-live="polite">{monthLabel(month)}</span>
    <button type="button" aria-label={`Next month, ${monthLabel(shiftMonth(month, 1))}`} onClick={() => onMonth(shiftMonth(month, 1))}><MuseIcon name="chevron" size={14} /></button>
  </div>;
}

function MiniCalendar({ noSpend, month, today }: { noSpend: NoSpend; month: string; today: string }) {
  return <span className="muse-ns-mini-grid" aria-hidden="true">
    {WEEKDAYS.map((d) => <small key={d}>{d[0]}</small>)}
    {monthWeeks(month).flat().map((date, i) => date ? <span key={date} className={`muse-ns-cell${date === today ? " muse-today-ring" : ""}`} data-state={tileState(noSpend.days[date], date, today)} style={{ "--col": i % 7 } as React.CSSProperties}>{noSpend.days[date]?.outcome === "no_spend" ? <MuseStar size={15} /> : Number(date.slice(8))}</span> : <span key={`x${i}`} />)}
  </span>;
}

/** Spending's third column: the month in small lit days, today's answer, and the way into the whole challenge. */
export function NoSpendCard({ noSpend, month, today, spending, onMonth, onOpen }: { noSpend: NoSpend; month: string; today: string; spending: Map<string, DaySpending>; onMonth: (m: string) => void; onOpen: () => void }) {
  const [setup, setSetup] = useState<HTMLElement | null>(null), { trigger, spark } = useMuseSpark();
  const { days, settings, phase } = noSpend, stats = monthStats(days, settings, month, today), streak = currentStreak(days, today), waiting = streakWaiting(days, today);
  const seen = daySpending(spending, today), answer = days[today]?.outcome ?? null, kept = Object.values(days).filter((d) => d.outcome === "no_spend").length;
  const heading = <MuseHeading icon="purse" tone={2} title="No-Spend Challenge" aside={monthLabel(month)} />;
  if (phase !== "ready") return <section className="muse-money-panel muse-ns-card" aria-label="No-Spend Challenge" aria-busy={phase === "loading"}>{heading}<div className="muse-ns-mini" data-static><MiniCalendar noSpend={noSpend} month={month} today={today} /></div>
    {phase === "unavailable" && <p className="card-description">The challenge isn’t set up here yet. Everything else in Spending works as usual.</p>}
    {phase === "error" && <div className="muse-ns-hint" role="alert"><span>Your challenge didn’t load.</span><button type="button" className="text-button" onClick={noSpend.retry}>Try again</button></div>}
  </section>;
  if (!settings.enabled) return <section className="muse-money-panel muse-ns-card" aria-label="No-Spend Challenge" data-invite>{heading}
    <div className="muse-ns-mini" data-static><MiniCalendar noSpend={noSpend} month={month} today={today} /></div>
    {settings.startedOn ? <p className="muse-ns-invite">The challenge is off. {kept ? `Your ${kept} no-spend ${kept === 1 ? "day is" : "days are"} kept.` : "Nothing you marked is lost."}</p> : <p className="muse-ns-invite">Light a star for each day you skip the extras. Bills and essentials don’t count against you.</p>}
    <button type="button" className="muse-button button-primary muse-ns-open" onClick={(e) => settings.startedOn ? void noSpend.saveSettings({ ...settings, enabled: true }) : setSetup(e.currentTarget)}>{settings.startedOn ? "Turn it back on" : "Start the challenge"}</button>
    {noSpend.error && <p className="field-error" role="alert">{noSpend.error}</p>}
    {setup && <NoSpendSettingsDrawer noSpend={noSpend} today={today} starting returnFocus={setup} onClose={() => setSetup(null)} />}
  </section>;
  const thisMonth = today.slice(0, 7) === month;
  const choose = (outcome: "no_spend" | "spent") => { if (answer === outcome) return; void noSpend.mark(today, outcome); if (outcome === "no_spend") trigger(); };
  return <section className="muse-money-panel muse-ns-card" aria-label="No-Spend Challenge">
    <MuseHeading icon="purse" tone={2} title="No-Spend Challenge" />
    <div className="muse-ns-bar"><MonthNav month={month} onMonth={onMonth} /><button type="button" className="text-button muse-ns-openlink" aria-label="Open the No-Spend Challenge" onClick={onOpen}>Open →</button></div>
    <div className="muse-ns-figures"><p className="muse-ns-count"><strong className="muse-money-income">{stats.noSpend}</strong><span>no-spend {stats.noSpend === 1 ? "day" : "days"}</span></p>
      <div className="muse-ns-side"><span className="muse-ns-streak" data-lit={streak > 0 || undefined}><MuseStar size={13} />{streak ? `${streak}-day streak` : "No streak yet"}</span>
        {noSpend.error ? <small role="alert">{noSpend.error}</small>
          : thisMonth && waiting ? <small><button type="button" className="text-button" aria-label={`Mark ${shortDay(waiting.date)} no-spend and continue your ${waiting.length}-day streak`} onClick={() => void noSpend.mark(waiting.date, "no_spend")}>Was {shortDay(waiting.date)} no-spend?</button></small>
          : thisMonth && settings.suggestions && answer !== "spent" && seen.countedCents > 0 ? <small>{formatMoney(seen.countedCents)} of extras recorded today</small>
          : <small>{stats.unmarked > 0 ? `${rateText(stats).replace(" so far", "")} · ${stats.unmarked} unmarked` : rateText(stats)}</small>}</div></div>
    <button type="button" className="muse-ns-mini" onClick={onOpen} aria-label={`Open the No-Spend calendar for ${monthLabel(month)}: ${stats.noSpend} no-spend, ${stats.spent} spending, ${stats.unmarked} unmarked`}><MiniCalendar noSpend={noSpend} month={month} today={today} /></button>
    {thisMonth && <div className="muse-ns-today"><span className="muse-feedback-anchor">Today{spark}</span><span className="muse-ns-choice" role="group" aria-label="Today’s answer"><button type="button" data-outcome="no_spend" aria-pressed={answer === "no_spend"} onClick={() => choose("no_spend")}><MuseStar size={13} />No-spend</button><button type="button" data-outcome="spent" aria-pressed={answer === "spent"} onClick={() => choose("spent")}>Spent</button></span>{answer && <button type="button" className="text-button" onClick={() => void noSpend.mark(today, null)}>Clear</button>}</div>}
  </section>;
}
