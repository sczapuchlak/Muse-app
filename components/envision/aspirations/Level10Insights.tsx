"use client";
import { useEffect, useMemo, useState, type CSSProperties, type PointerEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { areaTone, areaVoice } from "@/lib/aspirations/atlas";
import { growthHref } from "@/lib/envision";
import { readRatingsForYear } from "@/lib/reflections/persistence";
import { arrowFor, level10Year, type Level10Year, type Point, type RatingRow } from "@/lib/reflections/level10";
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
 * Level 10 Insights (Spaces 2.0 plan C6): a small pill by Life Atlas's year filters, and the year behind it. It reads
 * the ratings made in Reflections and never writes one; no ratings means an invitation, not an empty chart.
 */
export function Level10Pill({ year, today, areas }: { year: number; today: string; areas: Area[] }) {
  const client = useMemo(() => createMuseBrowserClient(), []);
  const [loaded, setLoaded] = useState<{ year: number; rows: RatingRow[] } | null>(null), [failed, setFailed] = useState(false), [open, setOpen] = useState<HTMLElement | null>(null);
  useEffect(() => { let live = true; readRatingsForYear(client, year).then((rows) => { if (live) { setLoaded({ year, rows }); setFailed(false); } }, () => { if (live) setFailed(true); }); return () => { live = false; }; }, [client, year]);
  const data = useMemo(() => loaded?.year === year ? level10Year(loaded.rows, areas.filter((a) => !a.archived).map((a) => a.id), year) : null, [loaded, year, areas]);
  if (failed || !data) return null;
  if (!data.latest) return Number(today.slice(0, 4)) === year ? <Link className="muse-l10-pill" href={growthHref("reflections", "week", today)}><MuseIcon name="chart" size={14} /><span>Level 10</span><b>Rate your areas</b></Link> : null;
  const { average, change } = data.latest;
  return <>
    <button type="button" className="muse-l10-pill" aria-haspopup="dialog" onClick={(e) => setOpen(e.currentTarget)}><MuseIcon name="chart" size={14} /><span>Level 10 Insights</span><b className="type-numeric">{average} <span aria-hidden="true">{arrowFor(change)}</span><span className="sr-only">{change === null ? "" : change > 0 ? "and rising" : change < 0 ? "and dipping" : "and steady"}</span></b></button>
    {open && <Level10Modal data={data} year={year} today={today} areas={areas} returnFocus={open} onClose={() => setOpen(null)} />}
  </>;
}

const y = (v: number) => 100 - (v - 1) / 9 * 100;
const line = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${(p.at * 100).toFixed(2)} ${y(p.value).toFixed(2)}`).join("");

function Level10Modal({ data, year, today, areas, returnFocus, onClose }: { data: Level10Year; year: number; today: string; areas: Area[]; returnFocus: HTMLElement | null; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null), [allNotes, setAllNotes] = useState(false);
  const known = new Map(areas.map((a) => [a.id, a])), rows = data.areas.filter((a) => known.has(a.id) && (a.points.length || !known.get(a.id)!.archived));
  const area = picked ? known.get(picked) : undefined, notes = data.notes.filter((n) => known.has(n.areaId) && (!picked || n.areaId === picked)), shown = allNotes ? notes : notes.slice(0, 3);
  const latest = data.latest!, unit = latest.period, weekly = data.weeks.length > 0;
  return <MuseModal id="muse-level10" label="Level 10 Insights" title={`Level 10 Insights · ${year}`} returnFocus={returnFocus} onClose={onClose}>
    <div className="muse-l10-insights">
      <div className="muse-l10-stats">
        <p><b className="type-numeric">{latest.average}</b><span>{when(unit, latest.start)}{latest.change !== null && <small>{latest.change === 0 ? `Same as the ${unit} before` : `${signed(latest.change)} from the ${unit} before`}</small>}</span></p>
        <p><b className="type-numeric">{data.average}</b><span>{year} so far{data.change !== null && <small>{data.change === 0 ? "Steady since your first rating" : `${signed(data.change)} since your first rating`}</small>}</span></p>
      </div>
      {weekly && <YearChart data={data} area={area} areas={areas} />}
      <section aria-labelledby="muse-l10-areas"><h3 id="muse-l10-areas">By Life Area</h3><p className="small-label">{weekly ? "Choose an area to follow its line through the year." : "Your latest rating for each area."}</p>
        <ul className="muse-l10-areas">{rows.map((r) => { const a = known.get(r.id)!; return <li key={r.id}><button type="button" aria-pressed={picked === r.id} disabled={!r.points.length} style={{ "--area": ink(a) } as CSSProperties} onClick={() => { setPicked(picked === r.id ? null : r.id); setAllNotes(false); }}>
          <MuseMark icon={areaVoice(a.label).glyph} tone={areaTone(a.position)} size="sm" /><span className="muse-l10-area-name">{a.label}</span>
          {r.latest === null ? <small>Not rated yet</small> : <><span className="muse-l10-meter" aria-hidden="true"><i style={{ inlineSize: `${r.latest * 10}%` }} /></span><b className="type-numeric">{r.latest}</b><small>{r.change === null ? "first rating" : r.change === 0 ? "steady" : `${signed(r.change)} this year`}</small></>}</button></li>; })}</ul></section>
      {weekly && <section aria-labelledby="muse-l10-months"><h3 id="muse-l10-months">Monthly averages</h3><p className="small-label">Each month’s weeks, averaged{data.months.some((m) => m.own !== null) ? ". A star marks how you rated the month itself." : "."}</p>
        <ol className="muse-l10-months">{data.months.map((m) => <li key={m.month} data-empty={m.average === null && m.own === null || undefined} title={m.average === null ? undefined : `${MONTHS[m.month - 1]}: ${m.average} from ${m.weeks} ${m.weeks === 1 ? "week" : "weeks"}`}>
          <b className="type-numeric">{m.average ?? ""}</b><span className="muse-l10-col" aria-hidden="true">{m.average !== null && <i style={{ blockSize: `${m.average * 10}%` }} />}{m.own !== null && <em style={{ insetBlockEnd: `${m.own * 10}%` }}>★</em>}</span><small>{MONTHS[m.month - 1]}</small>{m.own !== null && <span className="sr-only">Rated {m.own} as a month</span>}</li>)}</ol></section>}
      {notes.length > 0 && <section aria-labelledby="muse-l10-notes"><h3 id="muse-l10-notes">{area ? `Your notes on ${area.label}` : "Your notes"}</h3>
        <ul className="muse-l10-notes">{shown.map((n, i) => { const a = known.get(n.areaId)!; return <li key={i} style={{ "--area": ink(a) } as CSSProperties}><p>{n.note}</p><small>{a.label} · {n.rating} of 10 · {when(n.period, n.start)}</small></li>; })}</ul>
        {notes.length > 3 && <button type="button" className="text-button" onClick={() => setAllNotes(!allNotes)}>{allNotes ? "Show fewer" : `Show all ${notes.length} notes`}</button>}</section>}
      <details className="muse-insight-data"><summary>Read the values</summary><div><table><caption className="sr-only">Level 10 ratings by {unit}, {year}</caption><thead><tr><th scope="col">{unit === "week" ? "Week of" : unit === "month" ? "Month" : "Year"}</th>{rows.filter((r) => r.points.length).map((r) => <th key={r.id} scope="col">{known.get(r.id)!.label}</th>)}</tr></thead>
        <tbody>{[...new Set(rows.flatMap((r) => r.points.map((p) => p.start)))].sort().reverse().map((s) => <tr key={s}><th scope="row">{unit === "week" ? day(s) : when(unit, s)}</th>{rows.filter((r) => r.points.length).map((r) => <td key={r.id}>{r.points.find((p) => p.start === s)?.value ?? "–"}</td>)}</tr>)}</tbody></table></div></details>
      <p className="muse-l10-foot"><span className="small-label">Ratings are made in Reflections and shown here as you gave them.</span>{Number(today.slice(0, 4)) === year && <Link className="muse-button button-primary" href={growthHref("reflections", "week", today)}>Rate this week</Link>}</p>
    </div>
  </MuseModal>;
}

/** The year's weeks: every area as a quiet line, with the average (or the area you chose) in front. */
function YearChart({ data, area, areas }: { data: Level10Year; area?: Area; areas: Area[] }) {
  const [at, setAt] = useState<number | null>(null), known = new Map(areas.map((a) => [a.id, a]));
  const lead: Point[] = area ? data.areas.find((a) => a.id === area.id)?.points ?? [] : data.weeks, name = area?.label ?? "Average of your areas";
  const i = at === null ? null : Math.min(at, lead.length - 1), point = i === null ? null : lead[i];
  const move = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width; if (lead.length) setAt(lead.reduce((best, p, k) => Math.abs(p.at - x) < Math.abs(lead[best].at - x) ? k : best, 0)); };
  const key = (e: KeyboardEvent) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); setAt((v) => Math.max(0, Math.min(lead.length - 1, (v ?? lead.length) + (e.key === "ArrowLeft" ? -1 : 1)))); };
  const text = point ? `${when("week", point.start)}: ${name} ${point.value} of 10` : "";
  return <figure className="muse-l10-chart" style={{ "--area": area ? ink(area) : "var(--chart-1)" } as CSSProperties}>
    <figcaption><h3>Week by week</h3><p className="muse-l10-key"><i aria-hidden="true" />{name}<span><i data-quiet aria-hidden="true" />{area ? "Your other areas" : "Each Life Area"}</span></p></figcaption>
    <div className="muse-l10-plot"><div className="muse-l10-scale" aria-hidden="true">{[10, 7, 4, 1].map((v) => <span key={v} style={{ insetBlockStart: `${y(v)}%` }}>{v}</span>)}</div>
      <div className="muse-l10-canvas" tabIndex={0} role="group" aria-label={`${name}, week by week. Use the left and right arrow keys to read each week.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{[10, 7, 4, 1].map((v) => <line key={v} x1="0" x2="100" y1={y(v)} y2={y(v)} className="muse-l10-grid" />)}
          {data.areas.filter((a) => a.id !== area?.id && known.has(a.id)).map((a) => <path key={a.id} d={line(a.points)} className="muse-l10-quiet" />)}<path d={line(lead)} className="muse-l10-lead" /></svg>
        {point && <i className="muse-l10-cross" style={{ insetInlineStart: `${point.at * 100}%` }} />}
        {(point ? [point] : lead.slice(-1)).map((p) => <i key={p.start} className="muse-l10-dot" style={{ insetInlineStart: `${p.at * 100}%`, insetBlockStart: `${y(p.value)}%` }} />)}
        {point && <span className="muse-l10-tip" data-flip={point.at > .6 || undefined} style={{ insetInlineStart: `${point.at * 100}%` }}><b className="type-numeric">{point.value}</b> {when("week", point.start)}</span>}
      </div></div>
    <div className="muse-l10-ticks" aria-hidden="true">{MONTHS.map((m, k) => <span key={m} data-odd={k % 2 || undefined}>{m}</span>)}</div>
    <p className="sr-only" role="status">{text}</p>
  </figure>;
}
