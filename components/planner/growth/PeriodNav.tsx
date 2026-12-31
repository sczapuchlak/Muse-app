"use client";
import { useId, useRef, useState } from "react";
import { GlassPopover } from "../../GlassPopover";
import { MuseChoiceMenu } from "../../MuseChoiceMenu";
import { MuseIcon } from "../../MuseIcon";
import { shiftDate } from "@/lib/dates";
import { intentionPeriods, intentionRange, intentionTitle, subPeriods, type IntentionPeriod } from "@/lib/intentions/periods";
import type { PeriodState } from "./usePeriod";
import "./Growth.css";

const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const pad = (n: number) => String(n).padStart(2, "0");

/** One row: which period, then back, where you are (tap to jump), forward. Inside a quarter or year, its parts sit under it. */
export function PeriodNav({ state: s, today, label, parts = true }: { state: PeriodState; today: string; label: string; parts?: boolean }) {
  const [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null), id = useId();
  if (!s.whole) return null;
  const subs = parts ? subPeriods(s.whole) : [], title = intentionTitle(s.whole);
  return <div className="muse-period-bar">
    <div className="muse-period-nav" role="group" aria-label={`${label} period`}>
      <MuseChoiceMenu label="Period" valueLabel={intentionPeriods.find((p) => p.id === s.period)!.label} options={intentionPeriods.map((p) => ({ id: p.id, label: p.label, leading: <MuseIcon name="calendar" size={18} /> }))} selectedIds={[s.period]} onSelect={(p) => s.setPeriod(p as IntentionPeriod)} />
      <i aria-hidden="true" />
      <div className="muse-period-move">
        <button type="button" data-to="left" aria-label={`Previous ${s.period}`} onClick={() => s.step(-1)}><MuseIcon name="chevron" size={17} /></button>
        <button ref={anchor} type="button" className="muse-period-label" aria-haspopup="dialog" aria-expanded={open} aria-controls={id} aria-label={`${title}. Choose another ${s.period}`} onClick={() => setOpen((v) => !v)}><span aria-live="polite">{title}</span></button>
        <button type="button" data-to="right" aria-label={`Next ${s.period}`} onClick={() => s.step(1)}><MuseIcon name="chevron" size={17} /></button>
      </div>
      <GlassPopover id={id} label={`Choose a ${s.period}`} open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={300} align="end">
        <Jump key={`${s.period}/${s.whole.start}`} period={s.period} start={s.whole.start} today={today} onPick={(d) => { s.jump(d); setOpen(false); anchor.current?.focus(); }} />
      </GlassPopover>
    </div>
    {subs.length > 0 && <div className="muse-period-parts" role="group" aria-label={s.whole.period === "quarter" ? "This season and its months" : "This year and its quarters"}>
      <button type="button" aria-pressed={!s.part} onClick={() => s.setPart(null)}>{s.whole.period === "quarter" ? "Season" : "Year"}</button>
      {subs.map((p) => <button key={p.start} type="button" aria-pressed={s.part?.start === p.start} aria-label={intentionTitle(intentionRange(p.period, p.start))} onClick={() => s.setPart(p)}>{p.label}</button>)}
    </div>}
  </div>;
}

/** A small grid of the same kind of period: weeks of a month, months or quarters of a year, or years. */
function Jump({ period, start, today, onPick }: { period: IntentionPeriod; start: string; today: string; onPick: (d: string) => void }) {
  // A week is looked for by the month that holds its Thursday.
  const [page, setPage] = useState(() => period === "week" ? shiftDate(start, 3).slice(0, 7) : period === "year" ? String(Math.floor(Number(start.slice(0, 4)) / 9) * 9) : start.slice(0, 4));
  const y = Number(page.slice(0, 4)), m = Number(page.slice(5, 7));
  const move = (by: number) => setPage(period === "week" ? (() => { const n = y * 12 + m - 1 + by; return `${Math.floor(n / 12)}-${pad(n % 12 + 1)}`; })() : String(y + by * (period === "year" ? 9 : 1)));
  const options = period === "week" ? (() => { const first = intentionRange("week", `${page}-04`).start; return [0, 1, 2, 3, 4].map((i) => shiftDate(first, 7 * i)).filter((d) => shiftDate(d, 3).startsWith(page)); })()
    : period === "month" ? Array.from({ length: 12 }, (_, i) => `${page}-${pad(i + 1)}-01`) : period === "quarter" ? [1, 4, 7, 10].map((q) => `${page}-${pad(q)}-01`) : Array.from({ length: 9 }, (_, i) => `${y + i}-01-01`);
  const name = (d: string) => period === "week" ? intentionTitle(intentionRange("week", d)).replace(/, \d{4}$/, "") : period === "month" ? fmt(d, { month: "short" }) : period === "quarter" ? `Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}` : d.slice(0, 4);
  const now = today ? intentionRange(period, today).start : "";
  return <div className="muse-period-jump">
    <div className="muse-period-jump-head"><button type="button" data-to="left" aria-label="Earlier" onClick={() => move(-1)}><MuseIcon name="chevron" size={16} /></button><b aria-live="polite">{period === "week" ? fmt(`${page}-15`, { month: "long", year: "numeric" }) : period === "year" ? `${y} – ${y + 8}` : page}</b><button type="button" data-to="right" aria-label="Later" onClick={() => move(1)}><MuseIcon name="chevron" size={16} /></button></div>
    <ul data-period={period}>{options.map((d) => <li key={d}><button type="button" aria-current={d === start ? "date" : undefined} data-now={d === now || undefined} onClick={() => onPick(d)}>{name(d)}</button></li>)}</ul>
    {now && now !== start && <button type="button" className="text-button" onClick={() => onPick(today)}>Go to this {period}</button>}
  </div>;
}
