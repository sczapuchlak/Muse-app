"use client";
import { useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { GlassPopover } from "../GlassPopover";
import { MuseIcon } from "../MuseIcon";
import { MuseGlyph } from "../design/MuseGlyph";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "../design/MuseHeading";
import { useWellness } from "../WellnessStore";
import { shiftDate, weekDates } from "@/lib/dates";
import { dailyNutrition, mealsFor } from "@/lib/nourish";
import { defaultWaterSettings, formatWaterAmount } from "@/lib/water";
import { DEFAULT_STEP_GOAL, formatSteps, summarizeSteps } from "@/lib/steps";
import { plansToCopy, weekSummary, workoutsOn, type WeekWorkout } from "@/lib/wellness-week";
import { nutrients, type NutritionValues } from "@/lib/nutrition-days";
import { useMovementWeek, type MovementWeek } from "./useMovementWeek";
import type { WeekNutrition, WeekSteps } from "./useWeekData";
import { AddWorkout, NutritionEditor, RowsEditor, StepsEditor, WaterEditor, WorkoutEditor } from "./WeekEditors";

type Pop = { kind: "add" | "steps" | "water" | "nutrition"; date: string } | { kind: "workout"; date: string; typeId: string } | { kind: "rows"; date: string };
const fmt = (date: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
export const weekRange = (dates: readonly string[]) => `${fmt(dates[0], { month: "short", day: "numeric" })} – ${fmt(dates[6], dates[0].slice(0, 7) === dates[6].slice(0, 7) ? { day: "numeric" } : { month: "short", day: "numeric" })}`;
const PREVIEW = 3;

/** The week's title and arrows, shared by Wellness → Goals and Wellness → Meals: one control for moving through weeks. */
export function WellnessWeekNav({ date, today, onDate }: { date: string; today: string; onDate: (date: string) => void }) {
  // Before today is known (server render), the title waits as "This week" rather than comparing with an empty date.
  const dates = weekDates(date), isNow = dates.includes(today);
  return <div className="muse-ww-nav"><button type="button" className="muse-ww-round" aria-label="Previous week" onClick={() => onDate(shiftDate(date, -7))}><MuseIcon name="chevron" size={16} /></button>
    <div className="muse-ww-title"><h3>{isNow || !today ? "This week" : dates[0] > today ? (dates[0] === shiftDate(weekDates(today)[0], 7) ? "Next week" : "Planning ahead") : dates[6] === shiftDate(weekDates(today)[0], -1) ? "Last week" : "Looking back"}</h3><small className="type-numeric">{weekRange(dates)}</small></div>
    <button type="button" className="muse-ww-round" data-next aria-label="Next week" onClick={() => onDate(shiftDate(date, 7))}><MuseIcon name="chevron" size={16} /></button>
    {!isNow && !!today && <button type="button" className="muse-ww-link" onClick={() => onDate(today)}>Back to this week</button>}</div>;
}

/** The check. Only the day itself or the past can be checked off: a plan for Friday isn't done on Wednesday. */
function Check({ workout, date, today, week }: { workout: WeekWorkout; date: string; today: string; week: MovementWeek }) {
  const done = workout.status === "completed", future = date > today;
  if (workout.rest) return <span className="muse-ww-check" data-rest aria-hidden="true"><MuseIcon name="moon" size={13} /></span>;
  return <button type="button" className="muse-ww-check" role="checkbox" aria-checked={done} disabled={future} aria-label={`${workout.name}, ${fmt(date, { weekday: "long" })}`} title={future ? "Check this off on the day" : done ? "Mark as not done" : "Mark done"} onClick={(e) => { e.stopPropagation(); week.setStatus(date, workout.typeId, done ? "planned" : "completed"); }}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="m7.6 12.4 3 3 5.8-6.4" /></svg></button>;
}

/** A liquid pill: the day's water against that day's own goal. */
const Water = ({ total, goal }: { total: number | null; goal: number }) => <span className="muse-ww-liquid" style={{ "--fill": `${total === null ? 0 : Math.min(100, Math.round(100 * total / Math.max(1, goal)))}%` } as CSSProperties} aria-hidden="true"><i /></span>;

const statusWord: Record<string, string> = { skipped: "Skipped", sick: "Sick", rest: "Rest" };

export function WellnessWeek({ date, today, onDate, steps, nutrition }: { date: string; today: string; onDate: (d: string) => void; steps: WeekSteps; nutrition: WeekNutrition }) {
  const { state } = useWellness(), week = useMovementWeek(), dates = weekDates(date), settings = state.waterSettings ?? defaultWaterSettings;
  const [pop, setPop] = useState<Pop | null>(null), anchor = useRef<HTMLElement | null>(null), [open, setOpen] = useState(false), [copied, setCopied] = useState<{ week: string; list: { date: string; typeIds: string[]; rest: string[] }[] } | null>(null), [drop, setDrop] = useState<string | null>(null);
  const show = (next: Pop, el: HTMLElement) => { const same = pop && JSON.stringify(pop) === JSON.stringify(next); anchor.current = el; setPop(same ? null : next); };
  const close = () => { setPop(null); anchor.current?.focus?.(); };
  const sum = weekSummary(state, dates, week.types), copy = plansToCopy(state, dates, week.types).filter((d) => d.date >= today), copyCount = copy.reduce((n, d) => n + d.typeIds.length, 0);
  const todayCol = dates.indexOf(today), selCol = dates.indexOf(date), showFood = nutrition.phase === "ready" && nutrition.settings.shown, rows = 4 + (showFood ? 2 : 0);
  const stepDays = dates.map((d) => steps.days[d]).filter(Boolean), stepSum = summarizeSteps(stepDays), stepMax = Math.max(steps.goal || DEFAULT_STEP_GOAL, ...stepDays.map((d) => d.steps), 1);
  const waterDays = dates.map((d) => state.water.find((w) => w.date === d)).filter((w): w is NonNullable<typeof w> => !!w);
  const plannedFood = (d: string): NutritionValues => { const f = dailyNutrition(mealsFor(state, d)).fields; return { calories: f.calories.value, protein: f.protein.value, carbs: f.carbs.value, fat: f.fat.value }; };
  /** What to show for a day, and where it came from. */
  const food = (d: string) => { const entered = nutrition.days[d]; if (entered) return { source: "entered" as const, v: entered as NutritionValues }; const p = plannedFood(d); return nutrients.some((n) => p[n] !== null) ? { source: "planned" as const, v: p } : null; };
  const calDays = dates.flatMap((d) => nutrition.days[d]?.calories ?? []);
  const pickDay = (d: string) => { if (open && d === date) setOpen(false); else { onDate(d); setOpen(true); } };
  const dropOn = (d: string) => (e: DragEvent) => { e.preventDefault(); setDrop(null); try { const x = JSON.parse(e.dataTransfer.getData("text/plain")) as { from: string; typeId: string }; if (x?.from && x.typeId) week.move(x.from, d, x.typeId); } catch { /* not a workout */ } };
  const at = (row: number, col: number): CSSProperties => ({ gridRow: row, gridColumn: col });

  const label = (row: number, icon: MuseMarkIcon, tone: MuseTone, title: string, sub: ReactNode) => <div className="muse-ww-label" role="rowheader" style={at(row, 1)}><MuseMark icon={icon} tone={tone} size="sm" /><span><strong>{title}</strong><small>{sub}</small></span></div>;
  const chip = (w: WeekWorkout, d: string, big = false) => <li key={w.typeId} className="muse-ww-chip" data-cat={w.category} data-status={w.status} data-rest={w.rest || undefined} data-big={big || undefined} data-extra={!w.planned || undefined}
    draggable={!big && w.planned && w.status !== "completed"} onDragStart={(e) => { e.dataTransfer.setData("text/plain", JSON.stringify({ from: d, typeId: w.typeId })); e.dataTransfer.effectAllowed = "move"; }}>
    <button type="button" className="muse-ww-chip-name" aria-label={`${w.name}, ${fmt(d, { weekday: "long" })}: ${w.rest ? "rest" : w.status}. Edit`} title={w.planned ? w.name : `${w.name} (not planned)`} onClick={(e) => show({ kind: "workout", date: d, typeId: w.typeId }, e.currentTarget)}><span>{w.name}</span>{(big || w.status === "skipped" || w.status === "sick") && <small>{[w.record?.durationMinutes ? `${w.record.durationMinutes} min` : "", !w.rest && statusWord[w.status] ? statusWord[w.status] : "", big && !w.planned ? "Unplanned" : "", big && w.rest ? "Rest" : ""].filter(Boolean).join(" · ")}</small>}</button><Check workout={w} date={d} today={today} week={week} /></li>;
  const addBtn = (d: string, text?: string) => <button type="button" className="muse-ww-add" data-text={text ? true : undefined} aria-label={`Add a workout, ${fmt(d, { weekday: "long", month: "short", day: "numeric" })}`} onClick={(e) => show({ kind: "add", date: d }, e.currentTarget)}><MuseIcon name="plus" size={14} />{text}</button>;

  const stepCell = (d: string, wide = false) => { const day = steps.days[d], pct = day ? Math.max(6, Math.round(100 * day.steps / (wide ? Math.max(day.goal, day.steps, 1) : stepMax))) : 0, met = !!day && day.steps >= day.goal;
    return <button type="button" className="muse-ww-cell muse-ww-steps" data-empty={!day || undefined} data-met={met || undefined} data-wide={wide || undefined} disabled={steps.phase !== "ready"} aria-label={`Steps, ${fmt(d, { weekday: "long" })}: ${day ? `${formatSteps(day.steps)} of ${formatSteps(day.goal)}` : "not logged"}`} onClick={(e) => show({ kind: "steps", date: d }, e.currentTarget)}><span className="muse-ww-val type-numeric">{day ? formatSteps(day.steps) : "—"}</span><span className="muse-ww-col" style={{ "--h": `${pct}%` } as CSSProperties} aria-hidden="true"><i /></span></button>; };
  const waterCell = (d: string) => { const day = state.water.find((w) => w.date === d), goal = day?.goal ?? settings.goal, unit = day?.unit ?? settings.unit, met = !!day && day.goal !== undefined && day.total >= day.goal;
    return <button type="button" className="muse-ww-cell muse-ww-water" data-empty={!day || undefined} data-met={met || undefined} aria-label={`Water, ${fmt(d, { weekday: "long" })}: ${day ? `${formatWaterAmount(day.total)} of ${formatWaterAmount(goal)} ${unit}` : "not logged"}`} onClick={(e) => show({ kind: "water", date: d }, e.currentTarget)}><Water total={day ? day.total : null} goal={goal} /><span className="muse-ww-val type-numeric">{day ? <>{formatWaterAmount(day.total)}<small>{unit}</small></> : "—"}</span>{met && <span className="muse-ww-met" aria-hidden="true"><MuseIcon name="check" size={11} /></span>}</button>; };
  const calCell = (d: string) => { const f = food(d), v = f?.v.calories ?? null, goal = nutrition.settings.calories;
    return <button type="button" className="muse-ww-cell muse-ww-cal" data-empty={v === null || undefined} data-source={f?.source} aria-label={`Calories, ${fmt(d, { weekday: "long" })}: ${v === null ? "not logged" : `${Math.round(v)}${f?.source === "planned" ? ", from planned meals" : ""}`}`} onClick={(e) => show({ kind: "nutrition", date: d }, e.currentTarget)}>{v !== null && goal !== null && <svg className="muse-ww-arc" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="14" /><circle cx="18" cy="18" r="14" pathLength={100} style={{ strokeDasharray: `${Math.min(100, Math.round(100 * v / goal))} 100` }} /></svg>}<span className="muse-ww-val type-numeric">{v === null ? "—" : Math.round(v).toLocaleString("en-US")}{f?.source === "planned" && v !== null && <small>planned</small>}</span></button>; };
  const macroCell = (d: string) => { const f = food(d), m = f ? [["p", f.v.protein, 4], ["c", f.v.carbs, 4], ["f", f.v.fat, 9]] as [string, number | null, number][] : [], total = m.reduce((n, [, g, k]) => n + (g ?? 0) * k, 0), known = m.some(([, g]) => g !== null);
    return <button type="button" className="muse-ww-cell muse-ww-macro" data-empty={!known || undefined} data-source={f?.source} aria-label={`Macros, ${fmt(d, { weekday: "long" })}: ${known ? m.map(([k, g]) => `${k === "p" ? "protein" : k === "c" ? "carbs" : "fat"} ${g === null ? "not known" : `${Math.round(g)} g`}`).join(", ") : "not logged"}`} onClick={(e) => show({ kind: "nutrition", date: d }, e.currentTarget)}>{known ? <><span className="muse-ww-stack" aria-hidden="true">{total > 0 && m.map(([k, g, kc]) => g ? <i key={k} data-k={k} style={{ flexGrow: g * kc }} /> : null)}</span><span className="muse-ww-macros type-numeric">{m.map(([k, g]) => <span key={k} data-k={k}><b>{k.toUpperCase()}</b>{g === null ? "–" : Math.round(g)}</span>)}</span></> : <span className="muse-ww-val">—</span>}</button>; };

  const dayRows = workoutsOn(state, date, week.types);
  const popWorkout = pop?.kind === "workout" ? workoutsOn(state, pop.date, week.types).find((w) => w.typeId === pop.typeId) : undefined;
  return <section className="muse-ww-card muse-ww-planner" aria-label={`Your week, ${weekRange(dates)}`}>
    <header className="muse-ww-head">
      <WellnessWeekNav date={date} today={today} onDate={onDate} />
      <div className="muse-ww-tools">
        {copied?.week === dates[0] ? <span className="muse-ww-copied" role="status">Added {copied.list.reduce((n, d) => n + d.typeIds.length, 0)} from last week <button type="button" className="text-button" onClick={() => { week.removeMany(copied.list); setCopied(null); }}>Undo</button></span>
          : copyCount > 0 && <button type="button" className="muse-ww-pill" onClick={() => { week.addMany(copy); setCopied({ week: dates[0], list: copy }); }}><MuseGlyph name="repeat" size={15} />Repeat last week</button>}
        {nutrition.phase === "ready" && <button type="button" className="muse-ww-pill" aria-haspopup="dialog" onClick={(e) => show({ kind: "rows", date }, e.currentTarget)}><MuseIcon name="meals" size={14} />Nutrition{showFood ? "" : " off"}</button>}
      </div>
    </header>

    {/* Desktop and tablet: the whole week. */}
    <div className="muse-ww-grid" role="table" aria-label="Week by category" data-rows={rows} style={{ "--rows": rows } as CSSProperties}>
      {todayCol >= 0 && <span className="muse-ww-today" aria-hidden="true" style={{ gridColumn: todayCol + 2, gridRow: `1 / span ${rows}` }} />}
      {open && selCol >= 0 && selCol !== todayCol && <span className="muse-ww-selected" aria-hidden="true" style={{ gridColumn: selCol + 2, gridRow: `1 / span ${rows}` }} />}
      {Array.from({ length: rows - 2 }, (_, i) => <span key={i} className="muse-ww-rule" aria-hidden="true" style={{ gridColumn: "1 / -1", gridRow: i + 3 }} />)}
      <div role="row" className="muse-ww-row"><span className="muse-ww-corner" role="columnheader" style={at(1, 1)}><span className="sr-only">Category</span></span>{dates.map((d, i) => <div key={d} role="columnheader" style={at(1, i + 2)} className="muse-ww-dayhead" data-today={d === today || undefined}><button type="button" aria-expanded={open && d === date} aria-label={`${fmt(d, { weekday: "long", month: "long", day: "numeric" })}${d === today ? ", today" : ""}: open day`} onClick={() => pickDay(d)}><span>{fmt(d, { weekday: "short" })}</span><strong className="type-numeric">{Number(d.slice(8))}</strong></button></div>)}</div>
      <div role="row" className="muse-ww-row">{label(2, "dumbbell", 1, "Workouts", sum.planned ? `${sum.plannedDone} of ${sum.planned} done${sum.extra ? ` · ${sum.extra} extra` : ""}` : sum.extra ? `${sum.extra} done` : "Nothing planned")}
        {dates.map((d, i) => { const list = workoutsOn(state, d, week.types), more = list.length - PREVIEW; return <div key={d} role="cell" style={at(2, i + 2)} className="muse-ww-day" data-drop={drop === d || undefined} onDragOver={(e) => { e.preventDefault(); if (drop !== d) setDrop(d); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(null); }} onDrop={dropOn(d)}>
          {list.length > 0 && <ul className="muse-ww-chips">{list.slice(0, more === 1 ? PREVIEW + 1 : PREVIEW).map((w) => chip(w, d))}</ul>}
          <div className="muse-ww-dayfoot">{more > 1 && <button type="button" className="muse-ww-more" onClick={() => { onDate(d); setOpen(true); }}>+{more} more</button>}{addBtn(d)}</div></div>; })}</div>
      <div role="row" className="muse-ww-row">{label(3, "shoe", 3, "Steps", steps.phase === "unavailable" ? "Not available here" : steps.phase === "error" ? "Couldn’t load" : stepSum.days ? `${formatSteps(stepSum.average!)} a day · ${stepSum.days} logged` : "Tap a day to log")}{dates.map((d, i) => <div key={d} role="cell" style={at(3, i + 2)}>{stepCell(d)}</div>)}</div>
      <div role="row" className="muse-ww-row">{label(4, "water", 6, "Water", waterDays.length ? `${waterDays.filter((w) => w.goal !== undefined && w.total >= w.goal).length} of ${waterDays.length} at goal` : "Tap a day to log")}{dates.map((d, i) => <div key={d} role="cell" style={at(4, i + 2)}>{waterCell(d)}</div>)}</div>
      {showFood && <><div role="row" className="muse-ww-row">{label(5, "apple", 4, "Calories", calDays.length ? `${Math.round(calDays.reduce((a, b) => a + b, 0) / calDays.length).toLocaleString("en-US")} a day · ${calDays.length} logged` : "Optional")}{dates.map((d, i) => <div key={d} role="cell" style={at(5, i + 2)}>{calCell(d)}</div>)}</div>
        <div role="row" className="muse-ww-row">{label(6, "layers", 2, "Macros", <span className="muse-ww-legend"><span><i data-k="p" />Protein</span><span><i data-k="c" />Carbs</span><span><i data-k="f" />Fat</span></span>)}{dates.map((d, i) => <div key={d} role="cell" style={at(6, i + 2)}>{macroCell(d)}</div>)}</div></>}
    </div>

    {/* Phone: the week as a strip, one day at a time. */}
    <div className="muse-ww-strip" role="group" aria-label="Days">{dates.map((d) => { const list = workoutsOn(state, d, week.types).filter((w) => !w.rest), done = list.filter((w) => w.status === "completed").length; return <button key={d} type="button" aria-pressed={d === date} data-today={d === today || undefined} aria-label={`${fmt(d, { weekday: "long", month: "long", day: "numeric" })}: ${done} of ${list.length} workouts done`} onClick={() => onDate(d)}><span>{fmt(d, { weekday: "narrow" })}</span><strong className="type-numeric">{Number(d.slice(8))}</strong><em aria-hidden="true">{list.slice(0, 4).map((w) => <i key={w.typeId} data-cat={w.category} data-done={w.status === "completed" || undefined} />)}</em></button>; })}</div>

    {/* The day: all of it, on phones always, on larger screens when a day is opened. */}
    <div className="muse-ww-daypanel" data-open={open || undefined}>
      <header><h4>{date === today ? "Today" : fmt(date, { weekday: "long" })}<small>{fmt(date, { month: "long", day: "numeric" })}</small></h4><button type="button" className="muse-ww-round muse-ww-dayclose" aria-label="Close day" onClick={() => setOpen(false)}><MuseIcon name="close" size={14} /></button></header>
      <div className="muse-ww-daygrid" style={{ "--stats": showFood ? 4 : 2 } as CSSProperties}>
        <section className="muse-ww-dayworkouts" aria-label="Workouts"><h5>Workouts</h5>{!dayRows.length && <p className="muse-ww-note">{date < today ? "Nothing recorded." : "A clear day. Add something, or rest."}</p>}<ul className="muse-ww-chips">{dayRows.map((w) => chip(w, date, true))}<li className="muse-ww-addcell">{addBtn(date, "Add a workout")}</li></ul></section>
        <section className="muse-ww-daystat" aria-label="Steps"><h5>Steps</h5>{stepCell(date, true)}</section>
        <section className="muse-ww-daystat" aria-label="Water"><h5>Water</h5>{waterCell(date)}</section>
        {showFood && <><section className="muse-ww-daystat" aria-label="Calories"><h5>Calories</h5>{calCell(date)}</section><section className="muse-ww-daystat" aria-label="Macros"><h5>Macros</h5>{macroCell(date)}</section></>}
      </div>
    </div>

    <GlassPopover id="wellness-week-edit" label={pop?.kind === "add" ? "Add a workout" : pop?.kind === "workout" ? "Workout" : pop?.kind === "steps" ? "Steps" : pop?.kind === "water" ? "Water" : "Nutrition"} open={!!pop && (pop.kind !== "workout" || !!popWorkout)} anchorRef={anchor} onClose={() => setPop(null)} width={pop?.kind === "rows" || pop?.kind === "workout" ? 360 : 320} bare>
      {pop && <div key={JSON.stringify(pop)}>{pop.kind === "add" ? <AddWorkout date={pop.date} week={week} today={today} onDone={close} /> : pop.kind === "workout" && popWorkout ? <WorkoutEditor key={popWorkout.record?.id ?? popWorkout.status} date={pop.date} dates={dates} workout={popWorkout} week={week} today={today} onDone={close} /> : pop.kind === "steps" ? <StepsEditor date={pop.date} steps={steps} onDone={close} /> : pop.kind === "water" ? <WaterEditor date={pop.date} onDone={close} /> : pop.kind === "nutrition" ? <NutritionEditor date={pop.date} nutrition={nutrition} planned={plannedFood(pop.date)} onDone={close} /> : pop.kind === "rows" ? <RowsEditor nutrition={nutrition} onDone={close} /> : null}</div>}
    </GlassPopover>
  </section>;
}
