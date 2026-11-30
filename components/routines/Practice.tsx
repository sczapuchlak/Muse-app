"use client";
import { useState, type CSSProperties } from "react";
import { elapsedOf, doneCount, holds, practised, rangeOf, rested, shares, total, weekSummary, weeklyTotals, type Session } from "@/lib/routines/stats";
import { span } from "@/lib/routines/model";
import { Donut, paletteAt } from "../whimsy/atlas/Graphics";
import { PagedList } from "../whimsy/atlas/PagedList";
import { MuseHeading } from "../design/MuseHeading";
import { MuseSegmented } from "../design/MuseSegmented";
import { MuseChoiceMenu } from "../MuseChoiceMenu";
import { MuseIcon } from "../MuseIcon";
import { ago, dayName, inks, RoutineTile } from "./parts";

type Range = "week" | "last" | "month" | "all";
const word: Record<Range, string> = { week: "This week", last: "Last week", month: "30 days", all: "All time" };
const modeWord: Record<Session["mode"], string> = { sequence: "Routine", countdown: "Countdown", stopwatch: "Stopwatch", pomodoro: "Pomodoro" };

/** Where time went and how weeks compare. Practice only: rest, pauses and breaks are never counted as practice. */
export function Practice({ sessions, today, onSession }: { sessions: Session[]; today: string; onSession: (s: Session, el: HTMLElement) => void }) {
  return <><div className="muse-rt-row" data-row="time"><TimeSpent sessions={sessions} today={today} /><Weeks sessions={sessions} today={today} /></div>
    <div className="muse-rt-row" data-row="log"><Recent sessions={sessions} today={today} onSession={onSession} /><Movements sessions={sessions} today={today} /></div></>;
}
function TimeSpent({ sessions, today }: { sessions: Session[]; today: string }) {
  const [range, setRange] = useState<Range>("week"), hit = rangeOf(sessions, today, range), rows = shares(hit), timed = rows.filter((r) => r.seconds > 0), sum = total(hit), max = Math.max(1, ...timed.map((r) => r.seconds));
  return <section className="muse-rt-panel muse-planner-surface" aria-labelledby="rt-time"><MuseHeading icon="pie" tone={4} size="sm" id="rt-time" title="Where time went" aside={<MuseSegmented label="Period" value={range} onChange={setRange} options={(Object.keys(word) as Range[]).map((id) => ({ id, label: word[id] }))} />} />
    {timed.length ? <div className="muse-rt-time"><Donut size={136} slices={timed.slice(0, 8).map((r) => ({ key: r.key, label: r.name, value: r.seconds }))} main={sum < 3600 ? Math.round(sum / 60) || "<1" : (sum / 3600).toFixed(1)} sub={sum < 3600 ? "minutes" : "hours"} label={`Practice time: ${timed.map((r) => `${r.name} ${span(r.seconds)}`).join(", ")}`} />
      <PagedList items={timed.map((r, i) => ({ ...r, i }))} size={5} label="Activities" tag="ul" className="muse-rt-bars" render={(r) => <li key={r.key} style={{ "--c": paletteAt(r.i), "--f": r.seconds / max } as CSSProperties}><span>{r.emoji ? `${r.emoji} ` : ""}{r.name}</span><i aria-hidden="true" /><strong className="type-numeric">{span(r.seconds)}<small>{r.sessions} session{r.sessions === 1 ? "" : "s"}</small></strong></li>} /></div>
      : <p className="muse-rt-none">{rows.length ? `${rows.reduce((n, r) => n + r.sessions, 0)} session${hit.length === 1 ? "" : "s"} without a timer in this window.` : `Nothing recorded ${range === "week" ? "yet this week" : range === "last" ? "last week" : "in this window"}.`}</p>}
  </section>;
}
function Weeks({ sessions, today }: { sessions: Session[]; today: string }) {
  const w = weekSummary(sessions, today), max = Math.max(60, ...w.days.flatMap((d) => [d.seconds, d.before])), trend = weeklyTotals(sessions, today, 8), top = Math.max(60, ...trend.map((t) => t.seconds)), [at, setAt] = useState<number | null>(null);
  const diff = w.seconds - w.beforeByNow, pts = trend.map((t, i) => [i / 7 * 100, 32 - t.seconds / top * 28] as const), shown = at === null ? null : trend[at];
  return <section className="muse-rt-panel muse-planner-surface" aria-labelledby="rt-weeks"><MuseHeading icon="bars" tone={2} size="sm" id="rt-weeks" title="Week by week" aside={<span className="muse-rt-key"><i />This week<i data-before />Last week</span>} />
    <div className="muse-rt-weeks"><div className="muse-rt-weeks-fact"><strong className="muse-rt-figure type-numeric">{span(w.seconds)}</strong><span>{!w.before && !w.seconds ? "Your first minutes will show up here." : !w.before ? "A fresh start beside last week." : diff === 0 ? "Right where you were this time last week." : <><b className="type-numeric">{span(Math.abs(diff))}</b> {diff > 0 ? "more" : "less"} than by {dayName(today, { weekday: "long" })} last week</>}{w.before > 0 && <small>Last week held {span(w.before)} in all</small>}</span></div>
      <ol className="muse-rt-days" aria-label="This week beside last week">{w.days.map((d) => <li key={d.date} data-today={d.date === today || undefined} title={`${dayName(d.date)}: ${span(d.seconds)} (last week ${span(d.before)})`}><span className="sr-only">{dayName(d.date, { weekday: "long" })}: {span(d.seconds)}, last week {span(d.before)}</span><span className="muse-rt-days-bars" aria-hidden="true"><i data-before style={{ "--h": d.before / max } as CSSProperties} /><i style={{ "--h": d.seconds / max } as CSSProperties} /></span><small aria-hidden="true">{dayName(d.date, { weekday: "narrow" })}</small></li>)}</ol></div>
    <div className="muse-rt-trend"><span className="small-label">{shown ? `${dayName(shown.start, { month: "short", day: "numeric" })} – ${dayName(shown.end, { month: "short", day: "numeric" })} · ${span(shown.seconds)} · ${shown.sessions} session${shown.sessions === 1 ? "" : "s"}` : "Last eight weeks"}</span>
      <div onPointerLeave={() => setAt(null)}><svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rt-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--chart-2)", stopOpacity: .5 }} /><stop offset="1" style={{ stopColor: "var(--chart-2)", stopOpacity: 0 }} /></linearGradient></defs><polygon points={`0,34 ${pts.map((p) => p.join(",")).join(" ")} 100,34`} fill="url(#rt-area)" /><polyline points={pts.map((p) => p.join(",")).join(" ")} /></svg>
        <ol aria-label="Last eight weeks">{trend.map((t, i) => <li key={t.start}><button type="button" aria-label={`Week of ${dayName(t.start, { month: "long", day: "numeric" })}: ${span(t.seconds)}, ${t.sessions} sessions`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)} style={{ "--y": t.seconds / top } as CSSProperties} data-on={at === i || undefined}><i /></button></li>)}</ol></div></div>
  </section>;
}
export function SessionRow({ s, today, onOpen, dated }: { s: Session; today: string; onOpen: (s: Session, el: HTMLElement) => void; /** On a routine’s own page the day leads; its name is already above. */ dated?: boolean }) {
  const d = doneCount(s), p = practised(s);
  return <li className="muse-rt-session" style={inks(s.paint, s.routineId ?? s.name)}><button type="button" onClick={(e) => onOpen(s, e.currentTarget)} aria-label={`${s.name}, ${dayName(s.date)}${p ? `, ${span(p)}` : ""}. Open session`}><RoutineTile emoji={s.emoji} kind={s.mode === "sequence" ? "sequence" : "activity"} size={36} /><span className="muse-rt-session-copy"><strong>{dated ? dayName(s.date, { weekday: "long", month: "short", day: "numeric" }) : s.name}</strong><small>{ago(s.date, today)}{dated ? "" : ` · ${modeWord[s.mode]}`}{s.mode === "sequence" ? ` · ${d.done}/${d.total} steps` : s.mode === "pomodoro" ? ` · ${d.done} round${d.done === 1 ? "" : "s"}` : ""}{s.notes ? " · note" : ""}</small></span><span className="muse-rt-session-time type-numeric">{p ? span(p) : "—"}<small data-status={s.status}>{s.status === "complete" ? <><MuseIcon name="check" size={11} />Complete</> : "Partial"}</small></span></button></li>;
}
function Recent({ sessions, today, onSession }: { sessions: Session[]; today: string; onSession: (s: Session, el: HTMLElement) => void }) {
  return <section className="muse-rt-panel muse-planner-surface" aria-labelledby="rt-recent"><MuseHeading icon="scroll" tone={5} size="sm" id="rt-recent" title="Recent practice" aside={<small className="small-label">{sessions.length} session{sessions.length === 1 ? "" : "s"} in all</small>} />
    <PagedList items={sessions} size={5} label="Sessions" tag="ul" className="muse-rt-sessions" render={(s) => <SessionRow key={s.id} s={s} today={today} onOpen={onSession} />} /></section>;
}
/** One movement's holds over time, sides apart, each beside the target it had that day. */
export function Movements({ sessions, today }: { sessions: Session[]; today: string }) {
  const all = holds(sessions), [pick, setPick] = useState(""), h = all.find((x) => x.key === pick) ?? all[0];
  if (!h) return <section className="muse-rt-panel muse-planner-surface" aria-labelledby="rt-holds"><MuseHeading icon="pulse" tone={3} size="sm" id="rt-holds" title="Hold history" /><p className="muse-rt-none">Holds you time inside a routine collect here, one movement at a time.</p></section>;
  const pts = h.points.slice(-12), max = Math.max(10, ...pts.flatMap((p) => [p.left ?? 0, p.right ?? 0, p.both ?? 0, p.target ?? 0])), last = pts.at(-1)!;
  const sides = pts.some((p) => p.left !== null || p.right !== null);
  return <section className="muse-rt-panel muse-planner-surface" aria-labelledby="rt-holds"><MuseHeading icon="pulse" tone={3} size="sm" id="rt-holds" title="Hold history" aside={all.length > 1 ? <MuseChoiceMenu label="Movement" valueLabel={h.name} searchable={all.length > 8} options={all.map((x) => ({ id: x.key, label: x.name }))} selectedIds={[h.key]} onSelect={setPick} /> : <small className="small-label">{h.name}</small>} />
    <div className="muse-rt-holds"><dl><div><dd className="muse-rt-figure type-numeric">{span(h.best)}</dd><dt>longest hold</dt></div><div><dd className="type-numeric">{sides ? <>{last.left !== null ? span(last.left) : "—"}<small> L</small> {last.right !== null ? span(last.right) : "—"}<small> R</small></> : span(last.both ?? 0)}</dd><dt>{ago(last.date, today)}</dt></div><div><dd className="type-numeric">{h.points.length}</dd><dt>session{h.points.length === 1 ? "" : "s"}</dt></div></dl>
      <ol className="muse-rt-holdplot" data-many={pts.length > 6 || undefined} aria-label={`${h.name}: longest hold each session`}>{pts.map((p, i) => <li key={p.at + i} title={`${dayName(p.date)}${p.left !== null ? ` · left ${span(p.left)}` : ""}${p.right !== null ? ` · right ${span(p.right)}` : ""}${p.both !== null ? ` · ${span(p.both)}` : ""}${p.target ? ` · target ${span(p.target)}` : ""}`}><span className="sr-only">{dayName(p.date)}: {p.left !== null ? `left ${span(p.left)}, ` : ""}{p.right !== null ? `right ${span(p.right)}` : ""}{p.both !== null ? span(p.both) : ""}{p.target ? `, target ${span(p.target)}` : ""}</span><span aria-hidden="true">{p.target ? <em style={{ "--h": p.target / max } as CSSProperties} /> : null}{p.left !== null && <i data-side="left" style={{ "--h": p.left / max } as CSSProperties} />}{p.right !== null && <i data-side="right" style={{ "--h": p.right / max } as CSSProperties} />}{p.both !== null && <i style={{ "--h": p.both / max } as CSSProperties} />}</span><small aria-hidden="true">{dayName(p.date, { month: "numeric", day: "numeric" })}</small></li>)}</ol>
      {sides && <p className="muse-rt-key"><i />Left<i data-right />Right<em />Target that day</p>}</div></section>;
}
export const timeFacts = (s: Session) => [{ label: s.mode === "pomodoro" ? "Focus" : "Practice", value: practised(s) }, { label: s.mode === "pomodoro" ? "Breaks" : "Rest", value: rested(s) }, { label: "Paused", value: s.pausedSeconds }, { label: "Start to finish", value: elapsedOf(s) }];
