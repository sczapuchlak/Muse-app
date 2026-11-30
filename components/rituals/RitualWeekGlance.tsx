"use client";
import type { CSSProperties } from "react";
import { dateLabel } from "@/lib/dates";
import { weekDailyGoals } from "@/lib/rituals";
import { MuseIcon } from "../MuseIcon";
import { MuseStar } from "../MuseStar";
import { useRitualView } from "./ConnectedRituals";

const fmt = (date: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/** Kind words only: a quiet week is quiet, never failed (past blanks stay unknown). */
function headline(done: number, total: number, current: boolean) {
  if (!total) return current ? "A fresh week, ready for you" : "A quiet week";
  const f = done / total;
  return f >= .85 ? "A radiant week" : f >= .6 ? "A strong, balanced week" : f >= .35 ? "A steady, growing week" : f > 0 ? "A gentle start" : current ? "A fresh week, ready for you" : "A quiet week";
}

/** A little constellation of seven Muse stars that light up, one by one, as the week's daily goals are done. */
const SKY = [[8, 70, 18], [24, 42, 24], [42, 62, 16], [56, 22, 32], [72, 48, 18], [88, 16, 23], [92, 76, 16]] as const;
function WeekStars({ fraction }: { fraction: number }) {
  const lit = Math.round(Math.max(0, Math.min(1, fraction)) * SKY.length), on = SKY.slice(0, lit);
  return <span className="muse-rglance-sky" aria-hidden="true">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      <polyline points={SKY.map(([x, y]) => `${x},${y}`).join(" ")} />
      {on.length > 1 && <polyline data-lit points={on.map(([x, y]) => `${x},${y}`).join(" ")} />}
    </svg>
    {SKY.map(([x, y, size], i) => <span key={i} data-lit={i < lit || undefined} style={{ left: `${x}%`, top: `${y}%`, "--i": i } as CSSProperties}><MuseStar size={size} /></span>)}
  </span>;
}

/**
 * Rituals V2 (Nov 30): the week at a glance, above the groups. Its seven days are the day picker (it replaces the
 * week strip); each shows that day's completed daily goals. Counts are the group meters' definition, summed.
 */
export function RitualWeekGlance({ week, date, today, archived, onDate }: { week: string[]; date: string; today: string; archived: boolean; onDate: (date: string) => void }) {
  const { state } = useRitualView();
  const rituals = state.rituals.filter((r) => archived ? r.status === "archived" : r.status !== "archived");
  const goals = weekDailyGoals(state, rituals, week, today), current = !!today && week.includes(today);
  const pct = goals.total ? Math.round(goals.done / goals.total * 100) : 0;
  return <section className="muse-rglance muse-planner-surface" aria-label="The week at a glance">
    <div className="muse-rglance-intro">
      <WeekStars fraction={goals.total ? goals.done / goals.total : 0} />
      <div className="muse-rglance-copy"><p className="muse-rglance-kicker">The week at a glance</p><h2>{headline(goals.done, goals.total, current)}</h2><p className="muse-rglance-sub type-numeric">{goals.done} of {goals.total} daily rituals completed</p></div>
    </div>
    <ol className="muse-rglance-days" aria-label="Days of this week">
      {goals.days.map((day, i) => {
        const kind = day.future ? "future" : !day.total ? "rest" : day.done === day.total ? "perfect" : day.done ? "some" : "none";
        const prev = goals.days[i - 1], lineDone = !!prev && prev.done > 0 && day.done > 0;
        const label = `${dateLabel(day.date)}: ${day.future ? "upcoming" : !day.total ? "no scheduled daily rituals" : `${day.done} of ${day.total} daily rituals complete${kind === "perfect" ? ", every one" : ""}`}`;
        return <li key={day.date} data-line={i === 0 ? undefined : lineDone ? "done" : "open"}>
          <button type="button" aria-pressed={day.date === date} aria-label={label} title={label} data-today={day.date === today || undefined} data-state={kind} onClick={() => onDate(day.date)}>
            <span className="muse-rglance-dow">{fmt(day.date, { weekday: "short" })}</span><strong className="type-numeric">{Number(day.date.slice(8))}</strong>
            <span className="muse-rglance-node" style={{ "--f": day.total ? day.done / day.total : 0 } as CSSProperties}>{kind === "perfect" ? <MuseIcon name="check" size={13} /> : day.date === today ? <MuseStar size={13} /> : null}</span>
          </button>
        </li>;
      })}
    </ol>
    <div className="muse-rglance-score">
      <span className="muse-rglance-stars" aria-hidden="true"><MuseStar size={22} /><MuseStar size={13} /></span>
      <div><strong className="type-numeric">{pct}%</strong><small className="type-numeric">{goals.done} / {goals.total} rituals</small><i role="progressbar" aria-label="This week's daily rituals" aria-valuemin={0} aria-valuemax={goals.total || 1} aria-valuenow={goals.done} style={{ "--f": goals.total ? goals.done / goals.total : 0 } as CSSProperties} /></div>
    </div>
  </section>;
}
