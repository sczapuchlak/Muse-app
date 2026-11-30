"use client";
import type { CSSProperties, ReactNode } from "react";
import { MuseIcon } from "../MuseIcon";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "../design/MuseHeading";
import { useWellness } from "../WellnessStore";
import { weekDates } from "@/lib/dates";
import { currentVersion, evaluatePeriod, goalMetricInfo, goalResultsBetween, goalSpec, versionAt, type GoalMetric, type WellnessGoal } from "@/lib/wellness-goals";
import { measureDays, type ProgressSources } from "@/lib/progress/engine";
import { weekSummary } from "@/lib/wellness-week";
import { weekRange } from "./WellnessWeek";
import type { WeekSteps } from "./useWeekData";

const n1 = (v: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(v);
const art: Record<GoalMetric, [MuseMarkIcon, MuseTone]> = { workouts: ["dumbbell", 1], "strength-workouts": ["summit", 5], "cardio-workouts": ["pulse", 3], "workout-minutes": ["clock", 4], water: ["water", 6], "nutrition-protein": ["layers", 2], "nutrition-calories": ["apple", 4], "nutrition-carbs": ["layers", 3], "nutrition-fat": ["layers", 5] };

/** One measure: a ring with its icon, the number, and one honest line. */
function Cell({ icon, tone, label, value, of, note, pct, met, onClick }: { icon: MuseMarkIcon; tone: MuseTone; label: string; value: ReactNode; of?: ReactNode; note?: ReactNode; pct: number | null; met?: boolean; onClick?: () => void }) {
  const body = <><span className="muse-ww-ring" data-met={met || undefined} style={{ "--ring": `var(--chart-${tone})`, "--ring-b": `var(--chart-${tone % 8 + 1})` } as CSSProperties} aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" />{pct !== null && pct > 0 && <circle cx="32" cy="32" r="27" pathLength={100} style={{ strokeDasharray: `${Math.min(100, pct)} 100` }} />}</svg><MuseMark icon={icon} tone={tone} size="sm" /></span>
    <span className="muse-ww-cellcopy"><small>{label}</small><strong className="type-numeric">{value}{of !== undefined && <em>{of}</em>}</strong>{note && <span>{note}</span>}</span></>;
  return onClick ? <button type="button" className="muse-ww-measure" onClick={onClick}>{body}</button> : <div className="muse-ww-measure">{body}</div>;
}

/** Goals and progress for the week on screen. Only what is set or logged; each goal opens its details. */
export function GoalsBand({ date, today, timeZone, steps, onGoals, onAdd }: { date: string; today: string; timeZone: string; steps: WeekSteps; onGoals: (goalId?: string) => void; onAdd: (metric?: GoalMetric, anchor?: HTMLElement) => void }) {
  const { state } = useWellness(), dates = weekDates(date), sum = weekSummary(state, dates), sources: ProgressSources = { timeZone, wellness: state };
  const goals = (state.goals ?? []).filter((g) => currentVersion(g)?.status !== "inactive"), weekly = goals.find((g) => g.metric === "workouts" && g.period === "week"), past = dates[6] < today, ahead = dates[0] > today;
  const goalCell = (goal: WellnessGoal) => {
    const info = goalMetricInfo[goal.metric], [icon, tone] = art[goal.metric], v = versionAt(goal, dates[0]) ?? currentVersion(goal), open = () => onGoals(goal.id);
    if (v?.status === "paused") return <Cell key={goal.id} icon={icon} tone={tone} label={info.label} value="Paused" pct={null} note={`${n1(v.target)} ${v.unit} a ${goal.period}`} onClick={open} />;
    if (goal.period === "week") {
      const r = evaluatePeriod(goal, measureDays(goalSpec(goal, v?.unit), sources).days, dates[0], today), target = r.target ?? v?.target ?? 0;
      return <Cell key={goal.id} icon={icon} tone={tone} label={info.label} value={n1(r.value)} of={` / ${n1(target)}`} pct={target ? 100 * r.value / target : null} met={r.status === "achieved"} note={r.status === "achieved" ? "Goal met" : goal.metric === "workouts" && sum.planned ? `${sum.plannedDone} of ${sum.planned} planned` : r.incompleteDays ? `${r.incompleteDays} missing details` : ahead ? "Coming up" : past ? `${n1(Math.max(0, target - r.value))} short` : `${n1(Math.max(0, target - r.value))} ${r.unit === "sessions" ? "to go" : `${r.unit} to go`}`} onClick={open} />;
    }
    const results = goalResultsBetween(goal, sources, dates[0], dates[6], today), met = results.filter((r) => r.status === "achieved").length, known = results.filter((r) => r.recordedDays).length;
    return <Cell key={goal.id} icon={icon} tone={tone} label={info.label} value={met} of=" / 7 days" pct={100 * met / 7} met={met === 7} note={known ? `${v?.direction === "atMost" ? "Up to" : "At least"} ${n1(v?.target ?? 0)} ${v?.unit}` : "No records yet"} onClick={open} />;
  };
  const water = dates.map((d) => state.water.find((w) => w.date === d)).filter((w): w is NonNullable<typeof w> => !!w), waterMet = water.filter((w) => w.goal !== undefined && w.total >= w.goal).length, showWater = water.length > 0 || !!state.waterSettings;
  const stepDays = dates.map((d) => steps.days[d]).filter(Boolean), stepMet = stepDays.filter((d) => d.steps >= d.goal).length, stepTotal = stepDays.reduce((a, d) => a + d.steps, 0);
  const noGoals = !goals.length;
  return <section className="muse-ww-card muse-ww-band" aria-label={`Goals, ${weekRange(dates)}`}>
    <header className="muse-ww-bandtitle"><MuseMark icon="target" tone={1} size="lg" /><div><h3>Your goals</h3><small className="type-numeric">{weekRange(dates)}</small><div className="muse-ww-bandlinks">{state.goals && <button type="button" className="text-button" onClick={(e) => onAdd(undefined, e.currentTarget)}><MuseIcon name="plus" size={12} />Add goal</button>}{(goals.length > 0 || (state.goals?.length ?? 0) > 0 || showWater) && <button type="button" className="text-button" onClick={() => onGoals()}>Details</button>}</div></div></header>
    <div className="muse-ww-measures" tabIndex={0} role="group" aria-label="This week’s progress">
      {!weekly && <Cell icon="dumbbell" tone={1} label="Workouts" value={sum.completed} of={sum.planned ? ` / ${sum.planned}` : undefined} pct={sum.planned ? 100 * sum.plannedDone / sum.planned : null} met={sum.planned > 0 && sum.plannedDone >= sum.planned} note={sum.planned ? `${sum.plannedDone} of ${sum.planned} planned done` : sum.completed ? "None of them planned" : "Plan one below"} />}
      {weekly && goalCell(weekly)}{goals.filter((g) => g !== weekly).map(goalCell)}
      {showWater && <Cell icon="water" tone={6} label="Water" value={waterMet} of=" / 7 days" pct={100 * waterMet / 7} met={waterMet === 7} note={water.length ? `at goal, ${water.length} logged` : "Not logged yet"} onClick={() => onGoals("water")} />}
      {stepDays.length > 0 && <Cell icon="shoe" tone={3} label="Steps" value={stepTotal.toLocaleString("en-US")} pct={100 * stepMet / 7} met={stepMet === 7} note={`${stepMet} of ${stepDays.length} days at goal`} />}
      {noGoals && state.goals && <div className="muse-ww-nogoals"><p><strong>No goals yet.</strong> Start with a goal.</p><div>{(["workouts", "strength-workouts", "workout-minutes"] as GoalMetric[]).map((m) => <button key={m} type="button" className="muse-ww-pill muse-goals-seed" onClick={(e) => onAdd(m, e.currentTarget)}><MuseIcon name="plus" size={12} />{goalMetricInfo[m].label}</button>)}</div></div>}
    </div>
  </section>;
}
