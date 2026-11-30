"use client";
import { useEffect, useId, useRef, useState } from "react";

export type ChartSeries = { id: string; label: string; style: "area" | "dash" | "dots"; points: { x: number; v: number }[] };
export type ChartStop = { x: number; title: string; text: string };
const short = (cents: number) => cents >= 100000_00 ? `$${Math.round(cents / 100000_00 * 10) / 10}M` : cents >= 100000 ? `$${(cents / 100000).toFixed(cents % 100000 === 0 || cents >= 1000000 ? 0 : 1)}k` : `$${Math.round(cents / 100)}`;
/** A round step that gives about four gridlines. */
function nice(max: number) { const raw = Math.max(1, max) / 4, pow = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((n) => n * pow).find((n) => n >= raw)!; return { step, top: Math.ceil(max / step) * step }; }

/**
 * Debt over time. One axis, dollars; the first series is the filled one. Hover, tap or ←/→ reads one month into the line
 * above the plot, so nothing floats over the marks. A table of the same months is available to assistive tech.
 */
export function BalanceChart({ series, stops, xLabel, milestones = [], label, height: least = 208, fill = false }: { series: ChartSeries[]; stops: ChartStop[]; xLabel: (x: number) => string; milestones?: { x: number; v: number; label: string }[]; label: string; height?: number; fill?: boolean }) {
  const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(640), [tall, setTall] = useState(0), [at, setAt] = useState<number | null>(null), id = useId().replace(/:/g, "");
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => { setWidth(Math.max(220, Math.round(e.contentRect.width))); setTall(Math.round(e.contentRect.height)); }); ro.observe(el); return () => ro.disconnect(); }, []);
  const height = fill ? Math.max(least, tall) : least;
  const pad = { l: 46, r: 14, t: 10, b: 24 }, all = series.flatMap((s) => s.points), maxX = Math.max(1, ...all.map((p) => p.x)), { step, top } = nice(Math.max(1, ...all.map((p) => p.v)));
  const X = (x: number) => pad.l + (x / maxX) * (width - pad.l - pad.r), Y = (v: number) => pad.t + (1 - v / top) * (height - pad.t - pad.b), line = (points: { x: number; v: number }[]) => points.map((p, i) => `${i ? "L" : "M"}${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join("");
  // Whole months at an even step; the last month is labelled only when it has room.
  const gap = Math.max(1, Math.ceil(maxX / Math.max(2, Math.min(6, Math.floor(width / 105))))), whole = Array.from({ length: Math.floor(maxX / gap) + 1 }, (_, i) => i * gap), end = Math.floor(maxX), xs = end - whole.at(-1)! >= gap * 0.75 ? [...whole, end] : whole;
  const pick = (clientX: number) => { const r = box.current?.getBoundingClientRect(); if (!r || !stops.length) return; const x = ((clientX - r.left - pad.l) / (width - pad.l - pad.r)) * maxX; let best = 0; stops.forEach((s, i) => { if (Math.abs(s.x - x) < Math.abs(stops[best].x - x)) best = i; }); setAt(best); };
  const stop = at === null ? null : stops[Math.min(at, stops.length - 1)], main = series[0], near = (s: ChartSeries) => stop ? s.points.find((p) => p.x === stop.x) : undefined;
  return <div className="muse-debt-chart" data-fill={fill || undefined}>
    <p className="muse-debt-chart-read" aria-live="polite">{stop ? <><strong>{stop.title}</strong> {stop.text}</> : <span className="muse-debt-chart-legend">{series.map((s) => <span key={s.id} data-series={s.style}><i />{s.label}</span>)}</span>}</p>
    <div ref={box} className="muse-debt-plot" tabIndex={0} role="img" aria-label={`${label}. Use the left and right arrow keys to read each month.`} style={fill ? { minHeight: least } : { height }}
      onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }} onBlur={() => setAt(null)}
      onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); setAt((old) => Math.max(0, Math.min(stops.length - 1, old === null ? 0 : old + d))); }}>
      <svg width={width} height={height} aria-hidden="true">
        <defs><linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="muse-debt-fill-a" /><stop offset="1" className="muse-debt-fill-b" /></linearGradient><linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" className="muse-debt-line-a" /><stop offset="1" className="muse-debt-line-b" /></linearGradient></defs>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => <g key={v}><line className="muse-debt-grid" x1={pad.l} x2={width - pad.r} y1={Y(v)} y2={Y(v)} /><text className="muse-debt-tick" x={pad.l - 8} y={Y(v) + 4} textAnchor="end">{short(v)}</text></g>)}
        {xs.map((x, i) => <text key={x} className="muse-debt-tick" x={X(x)} y={height - 6} textAnchor={i === 0 ? "start" : X(x) > width - 40 ? "end" : "middle"}>{xLabel(x)}</text>)}
        {main && main.points.length > 1 && main.style === "area" && <path d={`${line(main.points)}L${X(main.points.at(-1)!.x)} ${Y(0)}L${X(main.points[0].x)} ${Y(0)}Z`} fill={`url(#${id}f)`} />}
        {[...series].reverse().map((s) => s.points.length > 1 ? <path key={s.id} className="muse-debt-line" data-series={s.style} d={line(s.points)} stroke={s.style === "area" ? `url(#${id}s)` : undefined} /> : null)}
        {series.filter((s) => s.style === "dots").flatMap((s) => s.points.map((p) => <circle key={`${s.id}${p.x}`} className="muse-debt-dot" data-series="dots" cx={X(p.x)} cy={Y(p.v)} r="4.5" />))}
        {milestones.map((m) => <circle key={m.label} className="muse-debt-dot" cx={X(m.x)} cy={Y(m.v)} r="4.5"><title>{m.label}</title></circle>)}
        {stop && <line className="muse-debt-cross" x1={X(stop.x)} x2={X(stop.x)} y1={pad.t} y2={height - pad.b} />}
        {stop && series.map((s) => { const p = near(s); return p ? <circle key={s.id} className="muse-debt-dot" data-series={s.style} data-on cx={X(p.x)} cy={Y(p.v)} r="5.5" /> : null; })}
      </svg>
    </div>
    <div className="sr-only"><table><caption>{label}</caption><tbody>{stops.slice(0, 120).map((s) => <tr key={s.x}><th scope="row">{s.title}</th><td>{s.text}</td></tr>)}</tbody></table></div>
  </div>;
}
