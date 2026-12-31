"use client";
import Link from "next/link";
import { useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { areaTone } from "@/lib/aspirations/atlas";
import { growthHref } from "@/lib/envision";
import { belongsIn, intentionTitle, intentionRange, type IntentionRange } from "@/lib/intentions/periods";
import { unratedMonths, type Insights } from "@/lib/life-atlas/insights";
import { level10Year, spansOf, type RatingRow } from "@/lib/reflections/level10";
import { Level10Insights } from "../aspirations/Level10Insights";
import "../aspirations/Level10Insights.css";

type Area = { id: string; label: string; position: number; archived: boolean };
type Mark = { key: string; short: string; long: string };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], MOST = 3;
const y = (v: number) => 100 - (v - 1) / 9 * 100, signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;

/**
 * How life felt: Level 10 ratings across the period on their own 1–10 scale, one area or up to three beside each other.
 * Months nobody rated stay empty, never zero. Same ratings and same averages as Level 10 Insights, which opens from here.
 */
export function YearRatings({ insights, range, ratings, areas, today }: { insights: Insights; range: IntentionRange; ratings: RatingRow[]; areas: Area[]; today: string }) {
  const known = areas.filter((a) => insights.areas.some((t) => t.id === a.id)), year = Number(insights.ratings[0]?.start.slice(0, 4) ?? range.start.slice(0, 4)), [full, setFull] = useState<HTMLElement | null>(null), [at, setAt] = useState<number | null>(null);
  // Starts on the areas Muse has something to say about, so the sentence above and the line below agree.
  const first = useMemo(() => [...new Set([...insights.patterns.map((p) => p.areaId), ...[...insights.areas].sort((a, b) => b.count - a.count || b.average - a.average).map((a) => a.id)])].slice(0, 2), [insights]), [chosen, setChosen] = useState<string[] | null>(null);
  const picked = (chosen ?? first).filter((id) => known.some((a) => a.id === id)), shown = picked.length ? picked : first;
  const byMonth = range.period === "year" || range.period === "quarter", data = useMemo(() => level10Year(ratings, areas.map((a) => a.id), year), [ratings, areas, year]), lead = data.latest?.period ?? "week";
  const from = byMonth ? Number(range.start.slice(5, 7)) - 1 : 0, starts = byMonth ? [] : [...new Set(data.areas.flatMap((a) => a.points.map((p) => p.start)))].filter((s) => belongsIn(lead, s, range)).sort();
  const marks: Mark[] = byMonth ? MONTHS.slice(from, from + (range.period === "year" ? 12 : 3)).map((m) => ({ key: m, short: m, long: m })) : starts.map((s) => { const t = intentionTitle(intentionRange(lead, s)).replace(/, \d{4}$/, ""); return { key: s, short: t, long: t }; });
  const lines = shown.map((id, slot) => { const area = known.find((a) => a.id === id)!, points = data.areas.find((a) => a.id === id)?.points ?? [], spans = spansOf(points, lead), values = byMonth ? spans.months.slice(from, from + marks.length) : starts.map((s) => points.find((p) => p.start === s)?.value ?? null); return { area, slot, values, spans, trend: insights.areas.find((t) => t.id === id)! }; });
  const x = (i: number) => marks.length < 2 ? 50 : 3 + i / (marks.length - 1) * 94, i = at === null ? null : Math.min(at, marks.length - 1), missing = unratedMonths(insights.ratings, range, today);
  const path = (v: (number | null)[]) => v.map((n, k) => n === null ? "" : `${k && v[k - 1] !== null ? "L" : "M"}${x(k).toFixed(2)} ${y(n).toFixed(2)}`).join("");
  const move = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), p = (e.clientX - b.left) / b.width * 100; setAt(marks.reduce((best, _, k) => Math.abs(x(k) - p) < Math.abs(x(best) - p) ? k : best, 0)); };
  const key = (e: KeyboardEvent) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); setAt((v) => Math.max(0, Math.min(marks.length - 1, (v ?? marks.length) + (e.key === "ArrowLeft" ? -1 : 1)))); };
  const pick = (id: string) => setChosen(shown.includes(id) ? shown.length > 1 ? shown.filter((s) => s !== id) : shown : [...shown, id].slice(-MOST));
  const ink = (a: Area) => ({ "--area": `var(--chart-${areaTone(a.position)})` } as CSSProperties), read = i === null ? "" : `${marks[i].long}: ${lines.map((l) => `${l.area.label} ${l.values[i] ?? "not rated"}`).join(", ")}`;
  return <>
    {insights.patterns.length > 0 && <ul className="muse-year-said">{insights.patterns.map((p) => <li key={p.areaId}>{p.text}</li>)}</ul>}
    <div className="muse-year-areas" role="group" aria-label={`Life Areas on the chart, up to ${MOST}`}>{known.map((a) => <button key={a.id} type="button" aria-pressed={shown.includes(a.id)} style={ink(a)} onClick={() => pick(a.id)}><i aria-hidden="true" />{a.label}</button>)}</div>
    <figure className="muse-year-chart">
      <figcaption>{lines.map((l) => <span key={l.area.id} data-slot={l.slot} style={ink(l.area)}><svg viewBox="0 0 26 6" aria-hidden="true"><path d="M1 3H25" /></svg>{l.area.label}</span>)}</figcaption>
      <div className="muse-l10-plot"><div className="muse-l10-scale" aria-hidden="true">{[10, 7, 4, 1].map((v) => <span key={v} style={{ insetBlockStart: `${y(v)}%` }}>{v}</span>)}</div>
        <div className="muse-l10-canvas" tabIndex={0} role="group" aria-label={`Ratings by ${byMonth ? "month" : lead}, from 1 to 10. Use the left and right arrow keys to read each one.`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{[10, 7, 4, 1].map((v) => <line key={v} x1="0" x2="100" y1={y(v)} y2={y(v)} className="muse-l10-grid" />)}{lines.map((l) => <path key={l.area.id} d={path(l.values)} className="muse-year-line" data-slot={l.slot} style={ink(l.area)} />)}</svg>
          {i !== null && <i className="muse-l10-cross" style={{ insetInlineStart: `${x(i)}%` }} />}
          {lines.flatMap((l) => l.values.map((v, k) => v === null ? null : <i key={`${l.area.id}${k}`} className="muse-l10-dot muse-year-dot" data-on={i === k || undefined} style={{ ...ink(l.area), insetInlineStart: `${x(k)}%`, insetBlockStart: `${y(v)}%` }} />))}
          {i !== null && <span className="muse-l10-tip" data-flip={x(i) > 60 || undefined} style={{ insetInlineStart: `${x(i)}%` }}><small>{marks[i].long}</small>{lines.map((l) => <span key={l.area.id}><b className="type-numeric">{l.values[i] ?? "–"}</b> {l.area.label}</span>)}</span>}
        </div></div>
      <div className="muse-year-ticks" aria-hidden="true">{marks.map((m, k) => <span key={m.key} data-odd={marks.length > 6 && k % 2 ? "" : undefined} style={{ insetInlineStart: `${x(k)}%` }}>{m.short}</span>)}</div>
      <p className="sr-only" role="status">{read}</p>
    </figure>
    <div className="muse-year-table"><table><caption className="sr-only">Averages for the areas on the chart</caption>
      <thead><tr><th scope="col">Average</th>{range.period === "year" && ["Q1", "Q2", "Q3", "Q4"].map((q) => <th key={q} scope="col">{q}</th>)}<th scope="col">{range.period === "year" ? year === Number(today.slice(0, 4)) ? "To date" : "Year" : "Overall"}</th><th scope="col">Change</th></tr></thead>
      <tbody>{lines.map((l) => <tr key={l.area.id}><th scope="row">{l.area.label}</th>{range.period === "year" && l.spans.quarters.map((q, k) => <td key={k} data-empty={q.average === null || undefined}>{q.average ?? "–"}</td>)}<td><b>{l.trend.average}</b></td><td>{l.trend.change === null ? "first rating" : l.trend.change === 0 ? "steady" : signed(l.trend.change)}</td></tr>)}</tbody></table></div>
    <p className="muse-year-note">A rating is how an area felt to you, not whether a goal was met.{missing.length > 0 && ` Not rated: ${missing.join(", ")}.`}</p>
    <details className="muse-year-sources"><summary>{insights.ratings.length} saved {insights.ratings.length === 1 ? "rating" : "ratings"} behind this</summary><ul>{insights.ratings.map((h) => <li key={`${h.period}${h.start}`}><Link href={growthHref("reflections", h.period, h.start, "open")}><b>{intentionTitle(intentionRange(h.period, h.start))}</b><small>averaged {h.average} across {h.ratings.length} {h.ratings.length === 1 ? "area" : "areas"}</small></Link></li>)}</ul></details>
    <button type="button" className="text-button" onClick={(e) => setFull(e.currentTarget)}>Open Level 10 Insights</button>
    {full && <Level10Insights initialYear={year} today={today} areas={areas} returnFocus={full} onClose={() => setFull(null)} />}
  </>;
}
