"use client";
import { useState, type CSSProperties } from "react";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { MuseMark } from "../design/MuseHeading";
import { useWellness } from "../WellnessStore";
import { wellnessSeries } from "@/lib/wellness-aggregates";
import { movementCategories, movementCategoryLabels, type MovementCategory } from "@/lib/progress/movement";
import { consistency, minutesByCategory, weekStreak } from "@/lib/wellness-week";

const num = (v: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(v);
const month = (m: string, style: "short" | "long" | "narrow" = "short") => new Intl.DateTimeFormat("en-US", { month: style, timeZone: "UTC" }).format(new Date(`${m.slice(0, 7)}-01T12:00:00Z`));
const day = (d: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const times = (minutes: number) => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;

/** Progress & trends: the same monthly totals, streak and balance as before, drawn instead of listed. */
export function WellnessTrends({ today }: { today: string }) {
  const { state } = useWellness(), [chosenYear, setYear] = useState<string | null>(null), [pick, setPick] = useState<string | null>(null), [table, setTable] = useState(false), year = chosenYear ?? today.slice(0, 4);
  const all = wellnessSeries(state, `${year}-01-01`, `${year}-12-31`, "month", today), first = all.findIndex((m) => m.workouts || m.hydration.recordedDays), months = first < 0 ? [] : all.slice(first);
  const max = Math.max(1, ...months.map((m) => m.workouts)), total = months.reduce((n, m) => n + m.workouts, 0), chosen = months.find((m) => m.start === pick) ?? [...months].reverse().find((m) => m.workouts) ?? months.at(-1);
  const streak = weekStreak(state.activities, today), grid = consistency(state.activities, today, 14), worked = grid.flat().filter((d) => d.count).length;
  const bal = minutesByCategory(state, `${year}-01-01`, `${year}-12-31` < today ? `${year}-12-31` : today), sessions = movementCategories.reduce((n, c) => n + bal[c].sessions, 0);
  const R = 42, C = 2 * Math.PI * R, arcs = movementCategories.reduce<{ c: MovementCategory; start: number; len: number }[]>((list, c) => { const len = sessions ? bal[c].sessions / sessions : 0; return [...list, { c, start: list.reduce((n, a) => n + a.len, 0), len }]; }, []).filter((a) => a.len > 0);
  return <section className="muse-ww-trends" aria-label="Progress and trends">
    <article className="muse-ww-card muse-ww-months">
      <header className="muse-ww-cardhead"><h3><MuseMark icon="bars" tone={5} size="sm" />By month</h3><nav className="muse-ww-year" aria-label="Year"><button type="button" className="muse-ww-round" aria-label="Previous year" onClick={() => { setYear(String(Number(year) - 1)); setPick(null); }}><MuseIcon name="chevron" size={14} /></button><span className="type-numeric">{year}</span><button type="button" className="muse-ww-round" data-next aria-label="Next year" disabled={year >= today.slice(0, 4)} onClick={() => { setYear(String(Number(year) + 1)); setPick(null); }}><MuseIcon name="chevron" size={14} /></button></nav></header>
      <div className="muse-ww-bars">{Array.from({ length: 12 }, (_, i) => { const key = `${year}-${String(i + 1).padStart(2, "0")}-01`, m = months.find((x) => x.start === key); return <button key={key} type="button" disabled={!m} aria-pressed={chosen?.start === key} aria-label={m ? `${month(key, "long")}: ${m.workouts} workouts` : `${month(key, "long")}: not tracked`} onClick={() => setPick(key)}><b className="type-numeric">{m?.workouts || ""}</b><span data-none={!m || undefined}>{m && movementCategories.map((c) => m.byCategory[c] ? <i key={c} data-cat={c} style={{ height: `${100 * m.byCategory[c] / max}%` }} /> : null)}</span><small>{month(key, "narrow")}</small></button>; })}</div>
      {chosen ? <p className="muse-ww-caption"><strong>{month(chosen.start, "long")}</strong> {chosen.workouts} {chosen.workouts === 1 ? "workout" : "workouts"} on {chosen.workoutDays} {chosen.workoutDays === 1 ? "day" : "days"}{chosen.minutes ? ` · ${times(chosen.minutes)}${chosen.sessionsWithoutDuration ? ` (${chosen.sessionsWithoutDuration} untimed)` : ""}` : ""}{chosen.hydration.recordedDays ? ` · water goal ${chosen.hydration.metDays} of ${chosen.hydration.recordedDays} days` : ""}</p> : <p className="muse-ww-caption">{state.activities.length || state.water.length ? `No movement or water records in ${year}.` : "Check off a workout or log water, and your months fill in here."}</p>}
      <footer><span className="muse-ww-legend">{movementCategories.map((c) => <span key={c}><i data-cat={c} />{movementCategoryLabels[c]}</span>)}</span>{months.length > 0 && <button type="button" className="text-button" onClick={() => setTable(true)}>All the numbers</button>}</footer>
    </article>
    <article className="muse-ww-card muse-ww-streak">
      <header className="muse-ww-cardhead"><h3><MuseMark icon="streak" tone={3} size="sm" />Workout streak</h3></header>
      <p className="muse-ww-streaknum"><strong className="type-numeric">{streak.current}</strong><span>{streak.current === 1 ? "week" : "weeks"} in a row{streak.best > 0 && <small>Best {streak.best}</small>}</span></p>
      <div className="muse-ww-dots" role="img" aria-label={`${worked} workout days in the last 14 weeks`}>{grid.map((w) => <span key={w[0].date}>{w.map((d) => <i key={d.date} data-n={d.count === null ? "future" : Math.min(3, d.count)} data-today={d.date === today || undefined} title={d.count === null ? undefined : `${day(d.date)}: ${d.count || "no"} ${d.count === 1 ? "workout" : "workouts"}`} />)}</span>)}</div>
      <p className="muse-ww-caption">{!worked ? "Your workout days light up here." : <>{worked} workout {worked === 1 ? "day" : "days"} in 14 weeks. A week counts once you complete one workout.</>}</p>
    </article>
    <article className="muse-ww-card muse-ww-balance">
      <header className="muse-ww-cardhead"><h3><MuseMark icon="pie" tone={6} size="sm" />Balance</h3><small className="type-numeric">{year}</small></header>
      <div className="muse-ww-donutrow"><span className="muse-ww-donut" role="img" aria-label={sessions ? movementCategories.filter((c) => bal[c].sessions).map((c) => `${movementCategoryLabels[c]} ${bal[c].sessions}`).join(", ") : "No workouts yet"}><svg viewBox="0 0 108 108" aria-hidden="true"><circle cx="54" cy="54" r={R} className="muse-ww-donut-track" />{arcs.map((a) => <circle key={a.c} cx="54" cy="54" r={R} data-cat={a.c} style={{ strokeDasharray: `${Math.max(0, a.len * C - (arcs.length > 1 ? 4 : 0))} ${C}`, strokeDashoffset: -a.start * C } as CSSProperties} />)}</svg><strong className="type-numeric">{total || sessions}</strong><small>{sessions === 1 ? "workout" : "workouts"}</small></span>
        <ul>{movementCategories.map((c) => <li key={c} data-zero={!bal[c].sessions || undefined}><i data-cat={c} /><span>{movementCategoryLabels[c]}</span><b className="type-numeric">{bal[c].sessions}</b><small className="type-numeric">{bal[c].minutes ? times(bal[c].minutes) : bal[c].sessions ? "untimed" : "—"}</small></li>)}</ul></div>
      <p className="muse-ww-caption">{bal.cardio.minutes ? `${times(bal.cardio.minutes)} of cardio recorded${bal.cardio.untimed ? `, ${bal.cardio.untimed} untimed` : ""}.` : "Add minutes to a finished workout to see cardio time."}</p>
    </article>
    {table && <MuseModal id="wellness-months" label={`Wellness by month, ${year}`} title={`${year} by month`} returnFocus={null} onClose={() => setTable(false)}><div className="muse-goals-table-wrap" tabIndex={0} role="region" aria-label="Monthly Wellness totals"><table className="muse-goals-table"><thead><tr><th scope="col">Month</th><th scope="col">Workouts</th><th scope="col">Strength</th><th scope="col">Cardio</th><th scope="col">Minutes</th><th scope="col">Water goal days</th></tr></thead><tbody>{months.map((m) => <tr key={m.start} data-quiet={(!m.workouts && !m.hydration.recordedDays) || undefined}><th scope="row">{month(m.start)}</th><td><span className="muse-goals-bar" style={{ inlineSize: `${m.workouts / max * 100}%` }} aria-hidden="true" /><span className="muse-goals-num">{m.workouts}</span></td><td>{m.byCategory.strength}</td><td>{m.byCategory.cardio}</td><td>{num(m.minutes)}{m.sessionsWithoutDuration > 0 && <small> +{m.sessionsWithoutDuration} untimed</small>}</td><td>{m.hydration.recordedDays ? `${m.hydration.metDays} of ${m.hydration.recordedDays}` : <span className="small-label">—</span>}</td></tr>)}</tbody></table></div><p className="small-label">Weeks start on Monday. Set a workout’s category by opening it in your week.</p></MuseModal>}
  </section>;
}
