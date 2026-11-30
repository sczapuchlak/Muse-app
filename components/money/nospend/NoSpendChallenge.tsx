"use client";
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { calendarKey } from "@/lib/calendar";
import { dateLabel, shiftDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { conflictFor, currentStreak, daySpending, eligibleFrom, longestStreak, monthDates, monthLabel, monthStats, monthWeeks, shiftMonth, suggestionFor, tileState, type DaySpending, type NoSpendDay } from "@/lib/no-spend";
import { AchievementBadge } from "@/components/AchievementStar";
import { MuseHeading, MuseStatRow, MuseStatTile } from "@/components/design/MuseHeading";
import { MuseGlyph } from "@/components/design/MuseGlyph";
import { MuseStar } from "@/components/MuseStar";
import { useMuseSpark } from "@/components/MuseSpark";
import { DailyArt } from "@/components/daily/DailyArt";
import { Paged } from "../MoneyHero";
import { DayPopover } from "./DayPopover";
import { MonthNav, shortDay, WEEKDAYS } from "./NoSpendCard";
import { NoSpendSettingsDrawer } from "./NoSpendSettings";
import type { NoSpend } from "./useNoSpend";
import "./NoSpend.css";

/** The whole challenge, inside Spending: a big calendar to tap, the month's numbers, and days waiting for an answer. */
export function NoSpendChallenge({ noSpend, month, today, spending, onMonth, onBack }: { noSpend: NoSpend; month: string; today: string; spending: Map<string, DaySpending>; onMonth: (m: string) => void; onBack: () => void }) {
  const { days, settings } = noSpend, { trigger, spark } = useMuseSpark();
  const [open, setOpen] = useState(""), [lit, setLit] = useState(""), [focusDate, setFocusDate] = useState(""), [settingsFrom, setSettingsFrom] = useState<HTMLElement | null>(null);
  const anchor = useRef<HTMLElement | null>(null), grid = useRef<HTMLDivElement>(null), move = useRef("");
  useLayoutEffect(() => { if (!move.current) return; grid.current?.querySelector<HTMLButtonElement>(`[data-date="${move.current}"]`)?.focus(); move.current = ""; }, [focusDate, month]);
  const stats = monthStats(days, settings, month, today), before = monthStats(days, settings, shiftMonth(month, -1), today), streak = currentStreak(days, today), longest = longestStreak(days, today), from = eligibleFrom(days, settings);
  const save = (day: NoSpendDay) => { const won = day.outcome === "no_spend" && days[day.date]?.outcome !== "no_spend"; void noSpend.saveDay(day); if (won) { setLit(day.date); trigger(); } };
  const answer = (date: string, outcome: "no_spend" | "spent") => save({ date, outcome, note: days[date]?.note ?? null });
  const dates = monthDates(month), inMonth = dates.filter((d) => d <= today), tabStop = inMonth.includes(focusDate) ? focusDate : inMonth.at(-1) ?? "";
  const waiting = settings.suggestions ? [...inMonth].reverse().flatMap((date) => { const s = !!from && date >= from ? suggestionFor(days[date], daySpending(spending, date), date, today) : null; return s ? [{ date, suggestion: s }] : []; }) : [];
  const notes = [...dates].reverse().flatMap((date) => days[date]?.note ? [days[date]] : []);
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const date = (e.target as HTMLElement).dataset.date, next = date ? calendarKey(date, e.key, e.shiftKey) : null;
    if (!next) return;
    e.preventDefault();
    const to = next > today ? today : next;
    move.current = to; setFocusDate(to);
    if (to.slice(0, 7) !== month) onMonth(to.slice(0, 7));
  }
  const diff = stats.noSpend - before.noSpend;
  return <div className="muse-ns-full">
    <section className="muse-money-panel muse-ns-panel" aria-label="No-Spend Challenge">
      <div className="muse-ns-head"><MuseHeading level={2} size="lg" icon="purse" tone={2} title="No-Spend Challenge" description={settings.intention ? `“${settings.intention}”` : "Every day you skip the extras is a win."} aside={<><button type="button" className="muse-button button-ghost" onClick={onBack}>← Spending</button><button type="button" className="muse-button" onClick={(e) => setSettingsFrom(e.currentTarget)}>Challenge settings</button></>} /></div>
      <MuseStatRow label={`${monthLabel(month)} in numbers`} className="muse-ns-stats">
        <MuseStatTile icon="purse" tone={2} label="No-spend days" value={stats.noSpend} note={`in ${monthLabel(month)}`} />
        <MuseStatTile icon="streak" tone={1} label="Current streak" value={streak} unit={streak === 1 ? "day" : "days"} note={streak > 0 && streak === longest ? "Your longest yet" : `Longest: ${longest} ${longest === 1 ? "day" : "days"}`} />
        <MuseStatTile icon="target" tone={3} label="Success rate" value={stats.rate === null ? "—" : `${Math.round(stats.rate * 100)}%`} note={stats.rate === null ? "Counting hasn’t begun" : `of ${stats.elapsed} elapsed · ${stats.unmarked} unmarked`} />
      </MuseStatRow>
      <div className="muse-ns-body">
        <div className="muse-ns-calendar">
          <div className="muse-ns-calbar"><MonthNav month={month} onMonth={onMonth} />{today.slice(0, 7) !== month && <button type="button" className="text-button" onClick={() => onMonth(today.slice(0, 7))}>This month</button>}<AchievementBadge achieved={stats.complete} label={`Every day of ${monthLabel(month)} was no-spend`} size={26} /></div>
          <div className="muse-ns-weekdays" aria-hidden="true">{WEEKDAYS.map((d) => <span key={d}>{d.slice(0, 3)}</span>)}</div>
          <div className="muse-ns-grid" ref={grid} role="group" aria-label={monthLabel(month)} onKeyDown={onKey}>{monthWeeks(month).flat().map((date, i) => {
            if (!date) return <span key={`x${i}`} aria-hidden="true" />;
            const day = days[date], seen = daySpending(spending, date), state = tileState(day, date, today), conflict = conflictFor(day, seen), hint = settings.suggestions && state === "open" && seen.countedCents > 0, joins = state === "no_spend" && i % 7 < 6 && days[shiftDate(date, 1)]?.outcome === "no_spend" && shiftDate(date, 1) <= today;
            const words = state === "no_spend" ? "no-spend day" : state === "spent" ? `spending day${seen.countedCents ? `, ${formatMoney(seen.countedCents)} recorded` : ""}` : state === "future" ? "upcoming" : `not marked${hint ? `, ${formatMoney(seen.countedCents)} recorded` : ""}`;
            return <button key={date} type="button" data-date={date} data-state={state} data-joins={joins || undefined} data-lit={lit === date || undefined} className={`muse-ns-tile${date === today ? " muse-today-ring" : ""}`} style={{ "--col": i % 7 } as CSSProperties} disabled={state === "future"} tabIndex={date === tabStop ? 0 : -1} aria-haspopup="dialog" aria-expanded={open === date} aria-current={date === today ? "date" : undefined} aria-label={`${dateLabel(date)}, ${words}${conflict ? `, ${formatMoney(seen.countedCents)} of purchases recorded` : ""}${day?.note ? ", has a note" : ""}`} onFocus={() => setFocusDate(date)} onClick={(e) => { anchor.current = e.currentTarget; setOpen(open === date ? "" : date); }}>
              <span className="muse-ns-num">{Number(date.slice(8))}</span>
              {day?.note && <i className="muse-ns-notedot" />}
              {state === "no_spend" && <span className="muse-ns-star muse-feedback-anchor"><MuseStar size={34} />{lit === date && spark}</span>}
              {state === "spent" && <span className="muse-ns-coin"><MuseGlyph name="coins" size={20} /></span>}
              <span className="muse-ns-word">{state === "no_spend" ? (conflict ? `${formatMoney(seen.countedCents)} seen` : "No-spend") : state === "spent" ? (seen.countedCents ? formatMoney(seen.countedCents) : "Spent") : hint ? formatMoney(seen.countedCents) : ""}</span>
            </button>;
          })}</div>
          <ul className="muse-ns-key" aria-label="Key"><li><i data-state="no_spend"><MuseStar size={11} /></i>No-spend</li><li><i data-state="spent" />Spending</li><li><i data-state="open" />Not marked</li><li><i data-note />Has a note</li></ul>
          <p className="muse-ns-foot">Numbers count from the day you began. An unmarked past day pauses a streak until you fill it in; today never does.</p>
        </div>
        <aside className="muse-ns-rail" aria-label="This month">
          {settings.suggestions && <section><h3>Ready to confirm</h3>{waiting.length ? <Paged items={waiting} size={3} label="days to confirm" render={({ date, suggestion }) => <li key={date} className="muse-ns-wait"><span><strong>{shortDay(date)}</strong><small>{suggestion === "spent" ? `${formatMoney(daySpending(spending, date).countedCents)} recorded` : "No extras recorded"}</small></span><span className="muse-ns-choice" role="group" aria-label={`Answer for ${shortDay(date)}`}><button type="button" data-outcome="no_spend" aria-pressed={false} aria-label={`${shortDay(date)}: no-spend day`} onClick={() => answer(date, "no_spend")}><MuseStar size={12} /></button><button type="button" data-outcome="spent" aria-pressed={false} aria-label={`${shortDay(date)}: spending day`} onClick={() => answer(date, "spent")}>Spent</button></span></li>} /> : <p className="muse-ns-caught"><DailyArt kind="coins" />{stats.elapsed ? "All caught up." : "Nothing to confirm yet."}</p>}</section>}
          <section><h3>{monthLabel(month)}</h3><dl className="muse-ns-facts"><div><dt>Spending days</dt><dd>{stats.spent}</dd></div><div><dt>Not marked</dt><dd>{stats.unmarked}</dd></div><div><dt>Longest streak</dt><dd>{longest} {longest === 1 ? "day" : "days"}</dd></div>{before.elapsed > 0 && <div><dt>Than {monthLabel(shiftMonth(month, -1)).split(" ")[0]}</dt><dd>{diff === 0 ? "The same" : `${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"}`}</dd></div>}</dl></section>
          <section className="muse-ns-notes"><h3>Notes</h3>{notes.length ? <Paged items={notes} size={1} label="notes" render={(d) => <li key={d.date}><button type="button" onClick={(e) => { anchor.current = e.currentTarget; setOpen(d.date); }}><span>{d.note}</span><small>{shortDay(d.date)}</small></button></li>} /> : <p>Tap a day to leave yourself a note about it.</p>}</section>
        </aside>
      </div>
      {noSpend.error && <p className="field-error" role="alert">{noSpend.error}</p>}
    </section>
    {open && <DayPopover key={open} date={open} day={days[open]} spending={daySpending(spending, open)} today={today} suggestions={settings.suggestions} anchorRef={anchor} onClose={() => setOpen("")} onSave={save} />}
    {settingsFrom && <NoSpendSettingsDrawer noSpend={noSpend} today={today} returnFocus={settingsFrom} onClose={() => setSettingsFrom(null)} onOff={onBack} />}
  </div>;
}

