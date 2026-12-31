"use client";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode, type PointerEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { areaTone, areaVoice } from "@/lib/aspirations/atlas";
import { growthHref } from "@/lib/envision";
import { readFirstRatingYear, readRatingsForYear } from "@/lib/reflections/persistence";
import { level10History, level10Year, overallPoints, spansOf, type Level10Year, type Point, type RatingRow } from "@/lib/reflections/level10";
import { MuseMark } from "@/components/design/MuseHeading";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseModal } from "@/components/MuseModal";
import "./Level10Insights.css";

type Area = { id: string; label: string; position: number; archived: boolean };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const when = (period: RatingRow["period"], start: string) => period === "week" ? `Week of ${day(start)}` : period === "month" ? MONTHS[Number(start.slice(5, 7)) - 1] : start.slice(0, 4);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;
const ink = (a: Area) => `var(--chart-${areaTone(a.position)})`;

/**
 * Level 10 Insights (Spaces 2.0 plan C6), opened from Life Atlas's toolbar: any rated year's weeks, months, quarters, year
 * to date, each Life Area's own line, and every saved rating. It reads the ratings made in Reflections and never writes
 * one; no ratings means an invitation, not an empty chart.
 */
export function Level10Insights({ initialYear, today, areas, returnFocus, onClose }: { initialYear: number; today: string; areas: Area[]; returnFocus: HTMLElement | null; onClose: () => void }) {
  const client = useMemo(() => createMuseBrowserClient(), []), current = Number(today.slice(0, 4));
  const [year, setYear] = useState(Math.min(initialYear, current)), [first, setFirst] = useState<number | null>(null), [loaded, setLoaded] = useState<Record<number, RatingRow[]>>({}), [failed, setFailed] = useState<number | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => { let live = true; readFirstRatingYear(client).then((v) => { if (live) setFirst(v); }, () => undefined); return () => { live = false; }; }, [client]);
  useEffect(() => { let live = true; readRatingsForYear(client, year).then((r) => { if (live) { setLoaded((l) => ({ ...l, [year]: r })); setFailed(null); } }, () => { if (live) setFailed(year); }); return () => { live = false; }; }, [client, year, attempt]);
  const rows = loaded[year], data = useMemo(() => rows ? level10Year(rows, areas.filter((a) => !a.archived).map((a) => a.id), year) : null, [rows, year, areas]);
  const rate = <Link className="muse-button button-primary" href={growthHref("reflections", "week", today, "new")} onClick={onClose}>{data?.latest ? "Rate this week" : "Rate your areas"}</Link>;
  return <MuseModal id="muse-level10" label="Level 10 Insights" title="Level 10 Insights" returnFocus={returnFocus} onClose={onClose}>
    <div className="muse-l10-insights">
      <div className="muse-l10-year" role="group" aria-label="Year">
        <button type="button" data-to="left" aria-label="Earlier year" disabled={year <= (first ?? year)} onClick={() => setYear(year - 1)}><MuseIcon name="chevron" size={18} /></button>
        <b className="type-numeric" aria-live="polite">{year}</b>
        <button type="button" data-to="right" aria-label="Later year" disabled={year >= current} onClick={() => setYear(year + 1)}><MuseIcon name="chevron" size={18} /></button>
      </div>
      {!data ? failed === year ? <div className="muse-l10-empty"><p role="alert">Your ratings couldn’t load. Check your connection.</p><button type="button" className="muse-button" onClick={() => { setFailed(null); setAttempt((n) => n + 1); }}>Try again</button></div>
        : <p className="muse-l10-empty small-label" role="status">Loading your ratings…</p>
        : data.latest ? <YearView key={year} data={data} ratings={rows} year={year} current={current} areas={areas} onLeave={onClose} rate={year === current ? rate : null} />
        : <div className="muse-l10-empty"><MuseMark icon="chart" tone={4} /><p className="muse-l10-empty-title">{year === current ? "Your first rating starts the story." : `Nothing was rated in ${year}.`}</p>
          {year === current && <><p>Rate your Life Areas from 1 to 10 in Reflections. Weekly, monthly and quarterly changes gather here.</p>{rate}</>}</div>}
    </div>
  </MuseModal>;
}

const y = (v: number) => 100 - (v - 1) / 9 * 100;
const line = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${(p.at * 100).toFixed(2)} ${y(p.value).toFixed(2)}`).join("");

/** A line small enough to sit in a row: the shape of the year on the same 1–10 scale. */
function Spark({ points }: { points: Point[] }) {
  const from = points[0].at, span = points[points.length - 1].at - from || 1;
  return <svg className="muse-l10-spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={line(points.map((p) => ({ ...p, at: (p.at - from) / span })))} /></svg>;
}

function YearView({ data, ratings, year, current, areas, onLeave, rate }: { data: Level10Year; ratings: RatingRow[]; year: number; current: number; areas: Area[]; onLeave: () => void; rate: ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null), [allNotes, setAllNotes] = useState(false), [allHistory, setAllHistory] = useState(false);
  const known = new Map(areas.map((a) => [a.id, a])), rows = data.areas.filter((a) => known.has(a.id) && (a.points.length || !known.get(a.id)!.archived));
  const area = picked ? known.get(picked) : undefined, notes = data.notes.filter((n) => known.has(n.areaId) && (!picked || n.areaId === picked)), shown = allNotes ? notes : notes.slice(0, 3);
  const latest = data.latest!, unit = latest.period, weekly = data.weeks.length > 0, charted = unit !== "year";
  const overall = overallPoints(data, ratings, year), points = area ? data.areas.find((a) => a.id === area.id)?.points ?? [] : overall, spans = spansOf(points, unit), whose = area ? ` · ${area.label}` : "";
  const history = level10History(ratings, year), shownHistory = allHistory ? history : history.slice(0, 5), so = year === current ? "Year to date" : `All of ${year}`, sofar = spans.running.at(-1), growth = points.length > 1 ? Math.round((points[points.length - 1].value - points[0].value) * 10) / 10 : null;
  const rated = rows.filter((r) => r.points.length), color = { "--area": area ? ink(area) : "var(--chart-1)" } as CSSProperties;
  return <>
      <div className="muse-l10-stats">
        <p><b className="type-numeric">{latest.average}</b><span>{when(unit, latest.start)}{latest.change !== null && <small>{latest.change === 0 ? `Same as the ${unit} before` : `${signed(latest.change)} from the ${unit} before`}</small>}</span></p>
        <p><b className="type-numeric">{data.average}</b><span>{so}{data.change !== null && <small>{data.change === 0 ? "Steady since your first rating" : `${signed(data.change)} since your first rating`}</small>}</span></p>
      </div>
      {charted && <YearChart data={data} overall={overall} period={unit} area={area} areas={areas} />}
      <section aria-labelledby="muse-l10-areas"><h3 id="muse-l10-areas">By Life Area</h3><p className="small-label">{charted ? "Choose an area to follow it through the weeks, months and quarters." : "Your latest rating for each area."}</p>
        <ul className="muse-l10-areas">{rows.map((r) => { const a = known.get(r.id)!; return <li key={r.id}><button type="button" aria-pressed={picked === r.id} disabled={!r.points.length} style={{ "--area": ink(a) } as CSSProperties} onClick={() => { setPicked(picked === r.id ? null : r.id); setAllNotes(false); }}>
          <MuseMark icon={areaVoice(a.label).glyph} tone={areaTone(a.position)} size="sm" /><span className="muse-l10-area-name">{a.label}</span>
          {r.latest === null ? <small>Not rated yet</small> : <>{charted && r.points.length > 1 ? <Spark points={r.points} /> : <i aria-hidden="true" />}<b className="type-numeric">{r.latest}</b><small>{r.change === null ? "first rating" : r.change === 0 ? "steady" : `${signed(r.change)} this year`}</small></>}</button></li>; })}</ul></section>
      {charted && <section aria-labelledby="muse-l10-months" style={color}><h3 id="muse-l10-months">Monthly averages{whose}</h3><p className="small-label">{weekly ? `Each month’s weeks, averaged${!area && data.months.some((m) => m.own !== null) ? ". A star marks how you rated the month itself." : "."}` : "How you rated each month."}</p>
        <ol className="muse-l10-months">{data.months.map((m) => { const average = spans.months[m.month - 1], own = weekly && !area ? m.own : null; return <li key={m.month} data-empty={average === null && own === null || undefined}>
          <b className="type-numeric">{average ?? ""}</b><span className="muse-l10-col" aria-hidden="true">{average !== null && <i style={{ blockSize: `${average * 10}%` }} />}{own !== null && <em style={{ insetBlockEnd: `${own * 10}%` }}>★</em>}</span><small>{MONTHS[m.month - 1]}</small>{own !== null && <span className="sr-only">Rated {own} as a month</span>}{average === null && own === null && <span className="sr-only">Not rated</span>}</li>; })}</ol></section>}
      {charted && <section aria-labelledby="muse-l10-quarters" style={color}><h3 id="muse-l10-quarters">Quarters and {year === current ? "year to date" : "the year"}{whose}</h3><p className="small-label">Each quarter’s average, and how it moved from the one before.</p>
        <ol className="muse-l10-quarters">{spans.quarters.map((q, i) => <li key={i} data-empty={q.average === null || undefined}><small>Q{i + 1}</small><b className="type-numeric">{q.average ?? "–"}</b><small>{q.average === null ? "not rated" : q.change === null ? "first" : q.change === 0 ? "steady" : signed(q.change)}</small></li>)}</ol>
        {sofar && <p className="muse-l10-sofar"><b className="type-numeric">{sofar.value}</b><span><strong>{so}</strong><small>{growth === null ? "One rating so far" : growth === 0 ? "Steady since the first rating" : `${signed(growth)} since the first rating`}</small></span>{spans.running.length > 1 && <Spark points={spans.running} />}</p>}</section>}
      <section aria-labelledby="muse-l10-history"><h3 id="muse-l10-history">History</h3><p className="small-label">Every rating you saved, newest first.</p>
        <ul className="muse-l10-history">{shownHistory.map((h) => { const list = h.ratings.filter((r) => known.has(r.areaId)).sort((a, b) => known.get(a.areaId)!.position - known.get(b.areaId)!.position); return <li key={`${h.period}/${h.start}`}><details name="muse-l10-history">
          <summary><b className="type-numeric">{h.average}</b><span>{h.period === "year" ? `The year ${h.start.slice(0, 4)}` : h.period === "month" ? `${when(h.period, h.start)}, as a month` : when(h.period, h.start)}</span><small>{list.length} {list.length === 1 ? "area" : "areas"}</small><MuseIcon name="chevron" size={14} /></summary>
          <dl>{list.map((r) => <div key={r.areaId}><dt>{known.get(r.areaId)!.label}</dt><dd className="type-numeric">{r.rating}</dd>{r.note && <dd data-note>{r.note}</dd>}</div>)}</dl>
          <Link href={growthHref("reflections", h.period, h.start, "open")} onClick={onLeave}>Open in Reflections</Link></details></li>; })}</ul>
        {history.length > 5 && <button type="button" className="text-button" onClick={() => setAllHistory(!allHistory)}>{allHistory ? "Show fewer" : `Show all ${history.length} ratings`}</button>}</section>
      {notes.length > 0 && <section aria-labelledby="muse-l10-notes"><h3 id="muse-l10-notes">{area ? `Your notes on ${area.label}` : "Your notes"}</h3>
        <ul className="muse-l10-notes">{shown.map((n, i) => { const a = known.get(n.areaId)!; return <li key={i} style={{ "--area": ink(a) } as CSSProperties}><p>{n.note}</p><small>{a.label} · {n.rating} of 10 · {when(n.period, n.start)}</small></li>; })}</ul>
        {notes.length > 3 && <button type="button" className="text-button" onClick={() => setAllNotes(!allNotes)}>{allNotes ? "Show fewer" : `Show all ${notes.length} notes`}</button>}</section>}
      <details className="muse-insight-data"><summary>Read the values</summary><div><table><caption className="sr-only">Level 10 ratings by {unit}, {year}</caption><thead><tr><th scope="col">{unit === "week" ? "Week of" : unit === "month" ? "Month" : "Year"}</th>{rated.map((r) => <th key={r.id} scope="col">{known.get(r.id)!.label}</th>)}</tr></thead>
        <tbody>{[...new Set(rated.flatMap((r) => r.points.map((p) => p.start)))].sort().reverse().map((s) => <tr key={s}><th scope="row">{unit === "week" ? day(s) : when(unit, s)}</th>{rated.map((r) => <td key={r.id}>{r.points.find((p) => p.start === s)?.value ?? "–"}</td>)}</tr>)}</tbody></table></div></details>
      <p className="muse-l10-foot"><span className="small-label">Ratings are made in Reflections and shown here as you gave them.</span>{rate}</p>
  </>;
}

/** The year's ratings: every area as a quiet line, with the average (or the area you chose) in front. */
function YearChart({ data, overall, period, area, areas }: { data: Level10Year; overall: Point[]; period: RatingRow["period"]; area?: Area; areas: Area[] }) {
  const [at, setAt] = useState<number | null>(null), known = new Map(areas.map((a) => [a.id, a]));
  const lead: Point[] = area ? data.areas.find((a) => a.id === area.id)?.points ?? [] : overall, name = area?.label ?? "Average of your areas";
  const i = at === null ? null : Math.min(at, lead.length - 1), point = i === null ? null : lead[i];
  const move = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width; if (lead.length) setAt(lead.reduce((best, p, k) => Math.abs(p.at - x) < Math.abs(lead[best].at - x) ? k : best, 0)); };
  const key = (e: KeyboardEvent) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); setAt((v) => Math.max(0, Math.min(lead.length - 1, (v ?? lead.length) + (e.key === "ArrowLeft" ? -1 : 1)))); };
  const text = point ? `${when(period, point.start)}: ${name} ${point.value} of 10` : "";
  return <figure className="muse-l10-chart" style={{ "--area": area ? ink(area) : "var(--chart-1)" } as CSSProperties}>
    <figcaption><h3>{period === "week" ? "Week by week" : "Month by month"}</h3><p className="muse-l10-key"><i aria-hidden="true" />{name}<span><i data-quiet aria-hidden="true" />{area ? "Your other areas" : "Each Life Area"}</span></p></figcaption>
    <div className="muse-l10-plot"><div className="muse-l10-scale" aria-hidden="true">{[10, 7, 4, 1].map((v) => <span key={v} style={{ insetBlockStart: `${y(v)}%` }}>{v}</span>)}</div>
      <div className="muse-l10-canvas" tabIndex={0} role="group" aria-label={`${name}, ${period} by ${period}. Use the left and right arrow keys to read each ${period}.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{[10, 7, 4, 1].map((v) => <line key={v} x1="0" x2="100" y1={y(v)} y2={y(v)} className="muse-l10-grid" />)}
          {data.areas.filter((a) => a.id !== area?.id && known.has(a.id)).map((a) => <path key={a.id} d={line(a.points)} className="muse-l10-quiet" />)}<path d={line(lead)} className="muse-l10-lead" /></svg>
        {point && <i className="muse-l10-cross" style={{ insetInlineStart: `${point.at * 100}%` }} />}
        {(point ? [point] : lead.slice(-1)).map((p) => <i key={p.start} className="muse-l10-dot" style={{ insetInlineStart: `${p.at * 100}%`, insetBlockStart: `${y(p.value)}%` }} />)}
        {point && <span className="muse-l10-tip" data-flip={point.at > .6 || undefined} style={{ insetInlineStart: `${point.at * 100}%` }}><b className="type-numeric">{point.value}</b> {when(period, point.start)}</span>}
      </div></div>
    <div className="muse-l10-ticks" aria-hidden="true">{MONTHS.map((m, k) => <span key={m} data-odd={k % 2 || undefined}>{m}</span>)}</div>
    <p className="sr-only" role="status">{text}</p>
  </figure>;
}
