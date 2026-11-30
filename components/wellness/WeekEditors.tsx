"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { MuseIcon } from "../MuseIcon";
import { useWellness } from "../WellnessStore";
import { movementStatuses, type MovementStatus } from "@/lib/movement-status";
import { movementCategories, movementCategoryLabels, type MovementCategory } from "@/lib/progress/movement";
import { defaultWaterSettings, formatWaterAmount, parseWaterAmount } from "@/lib/water";
import { formatSteps, parseGoal, parseSteps } from "@/lib/steps";
import { nutrients, parseNutrient, type Nutrient, type NutritionValues } from "@/lib/nutrition-days";
import { isRestName, workoutsOn, type WeekWorkout } from "@/lib/wellness-week";
import type { MovementWeek } from "./useMovementWeek";
import type { WeekNutrition, WeekSteps } from "./useWeekData";

export const nutrientLabel: Record<Nutrient, string> = { calories: "Calories", protein: "Protein", carbs: "Carbs", fat: "Fat" };
export const nutrientUnit: Record<Nutrient, string> = { calories: "kcal", protein: "g", carbs: "g", fat: "g" };
const longDay = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const shortDay = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "narrow", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const Head = ({ title, date }: { title: string; date: string }) => <header className="muse-ww-ed-head"><strong>{title}</strong><small>{longDay(date)}</small></header>;
const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="muse-ww-field"><span>{label}</span>{children}</label>;

/** Add a workout: tap one you already use, or type a new one. */
export function AddWorkout({ date, week, today, onDone }: { date: string; week: MovementWeek; today: string; onDone: () => void }) {
  const { state } = useWellness(), [name, setName] = useState(""), [category, setCategory] = useState<MovementCategory>("strength"), [error, setError] = useState(""), [did, setDid] = useState(false);
  const here = new Set(workoutsOn(state, date, week.types).map((w) => w.typeId)), recent = state.recentIds;
  const list = week.types.filter((t) => !t.archived && !here.has(t.id) && !isRestName(t.name)).sort((a, b) => (recent.indexOf(a.id) + 1 || 99) - (recent.indexOf(b.id) + 1 || 99) || a.name.localeCompare(b.name));
  const query = name.trim().toLocaleLowerCase("en-US"), shown = query ? list.filter((t) => t.name.toLocaleLowerCase("en-US").includes(query)) : list.slice(0, 14), exact = week.types.some((t) => t.name.toLocaleLowerCase("en-US") === query);
  const canDid = !!today && date <= today;
  const add = (typeId: string) => { week.plan(date, typeId); if (did && canDid) week.setStatus(date, typeId, "completed"); onDone(); };
  function submit(e: FormEvent) {
    e.preventDefault(); const problem = week.planNamed(date, name, category); if (problem) { setError(problem); return; }
    onDone();
  }
  return <form className="muse-ww-ed" onSubmit={submit}>
    <Head title="Add a workout" date={date} />
    <input data-popover-autofocus type="text" maxLength={40} value={name} placeholder="Legs, rowing, a long walk…" aria-label="Workout name" aria-invalid={!!error} onChange={(e) => { setName(e.target.value); setError(""); }} />
    {error && <p className="muse-ww-error" role="alert">{error}</p>}
    {shown.length > 0 && <div className="muse-ww-choices" role="group" aria-label="Your workouts">{shown.map((t) => <button key={t.id} type="button" className="muse-ww-choice" onClick={() => add(t.id)}>{t.name}</button>)}</div>}
    {query && !exact && <div className="muse-ww-new"><span className="muse-ww-new-label">New workout type</span><div className="muse-ww-seg" role="group" aria-label="Type">{movementCategories.map((c) => <button key={c} type="button" data-cat={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{movementCategoryLabels[c]}</button>)}</div><button type="submit" className="muse-button button-primary"><MuseIcon name="plus" size={14} />Add “{name.trim()}”</button></div>}
    <div className="muse-ww-ed-foot"><button type="button" className="muse-ww-restbtn" onClick={() => { week.planNamed(date, "Rest day", "other"); onDone(); }}><MuseIcon name="moon" size={14} />Rest day</button>
      {canDid && <label className="muse-ww-did"><input type="checkbox" checked={did} onChange={(e) => setDid(e.target.checked)} />Already done</label>}</div>
  </form>;
}

/** One workout on one day: what happened, how long, what kind, and which day. */
export function WorkoutEditor({ date, dates, workout, week, today, onDone }: { date: string; dates: readonly string[]; workout: WeekWorkout; week: MovementWeek; today: string; onDone: () => void }) {
  const { state } = useWellness(), details = state.goals !== undefined;
  const [minutes, setMinutes] = useState(workout.record?.durationMinutes ? String(workout.record.durationMinutes) : "");
  const parsed = minutes.trim() === "" ? null : Number(minutes), valid = parsed === null || (Number.isInteger(parsed) && parsed >= 1 && parsed <= 1440), done = workout.status === "completed";
  const options = movementStatuses.filter((o) => (state.movementOutcomes || o.id === "planned" || o.id === "completed") && (o.id !== "completed" || date <= today));
  const commit = () => { if (workout.record && valid && parsed !== (workout.record.durationMinutes ?? null)) week.setDuration(workout.record.id, parsed); };
  return <div className="muse-ww-ed">
    <Head title={workout.name} date={date} />
    <div className="muse-ww-seg" data-wrap role="group" aria-label="What happened">{options.map((o) => <button key={o.id} type="button" aria-pressed={workout.status === o.id} onClick={() => week.setStatus(date, workout.typeId, o.id as MovementStatus)}>{o.label}</button>)}</div>
    {done && details && <Field label="Minutes"><input type="number" inputMode="numeric" min={1} max={1440} value={minutes} placeholder="Optional" aria-invalid={!valid} onChange={(e) => setMinutes(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); onDone(); } }} /></Field>}
    {details && !workout.rest && <div className="muse-ww-field"><span>Type</span><div className="muse-ww-seg" role="group" aria-label="Type">{movementCategories.map((c) => <button key={c} type="button" data-cat={c} aria-pressed={workout.category === c} onClick={() => week.setCategory(workout.typeId, c)}>{movementCategoryLabels[c]}</button>)}</div></div>}
    {!done && <div className="muse-ww-field"><span>Move to</span><div className="muse-ww-seg" role="group" aria-label="Move to another day">{dates.map((d) => <button key={d} type="button" aria-label={longDay(d)} aria-pressed={d === date} disabled={d === date} onClick={() => { week.move(date, d, workout.typeId); onDone(); }}>{shortDay(d)}</button>)}</div></div>}
    <div className="muse-ww-ed-foot"><button type="button" className="text-button muse-ww-remove" onClick={() => { week.remove(date, workout.typeId); onDone(); }}>Remove from this day</button><button type="button" className="muse-button" onClick={() => { commit(); onDone(); }}>Done</button></div>
  </div>;
}

export function StepsEditor({ date, steps, onDone }: { date: string; steps: WeekSteps; onDone: () => void }) {
  const day = steps.days[date], [draft, setDraft] = useState(day ? String(day.steps) : ""), [goal, setGoal] = useState(String(steps.goal)), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); let problem = "";
    const g = parseGoal(goal); if (!g.ok) problem = g.reason; else if (g.value !== steps.goal) problem = await steps.changeGoal(g.value);
    if (!problem && draft.trim() !== "") { const p = parseSteps(draft); problem = p.ok ? await steps.save(date, p.value) : p.reason; }
    setBusy(false); if (problem) setError(problem); else onDone();
  }
  return <form className="muse-ww-ed" onSubmit={(e) => void submit(e)}>
    <Head title="Steps" date={date} />
    <Field label="Steps that day"><input data-popover-autofocus inputMode="numeric" value={draft} placeholder="8,000" aria-invalid={!!error} onChange={(e) => { setDraft(e.target.value); setError(""); }} /></Field>
    <Field label="Daily goal"><input inputMode="numeric" value={goal} onChange={(e) => { setGoal(e.target.value); setError(""); }} /></Field>
    {day && day.goal !== steps.goal && <p className="muse-ww-note">This day keeps the goal it had: {formatSteps(day.goal)}.</p>}
    {error && <p className="muse-ww-error" role="alert">{error}</p>}
    <div className="muse-ww-ed-foot">{day ? <button type="button" className="text-button" disabled={busy} onClick={async () => { const p = await steps.clear(date); if (p) setError(p); else onDone(); }}>Clear day</button> : <span />}<button type="submit" className="muse-button button-primary" disabled={busy}>Save</button></div>
  </form>;
}

/** Water: the same daily total as Daily Edit. Tap to add; type to correct. */
export function WaterEditor({ date, onDone }: { date: string; onDone: () => void }) {
  const { state, dispatch } = useWellness(), settings = state.waterSettings ?? defaultWaterSettings, day = state.water.find((d) => d.date === date), unit = day?.unit ?? settings.unit, goal = day?.goal ?? settings.goal;
  const [draft, setDraft] = useState(""), [target, setTarget] = useState(String(settings.goal)), [error, setError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const g = parseWaterAmount(target); if (g === null) { setError("Choose a daily goal above zero."); return; }
    if (g !== settings.goal) dispatch({ kind: "water/settings", settings: { ...settings, goal: g }, date });
    if (draft.trim() !== "") { const v = parseWaterAmount(draft, true); if (v === null) { setError("Use a number for the day’s total."); return; } dispatch({ kind: "water", date, mode: "set", amount: v, settings: { ...settings, goal: g } }); }
    onDone();
  }
  return <form className="muse-ww-ed" onSubmit={submit}>
    <Head title="Water" date={date} />
    <p className="muse-ww-big" data-empty={!day || undefined}><strong>{day ? formatWaterAmount(day.total) : "—"}</strong><span>of {formatWaterAmount(goal)} {unit}</span></p>
    <div className="muse-ww-choices" role="group" aria-label="Add water">{settings.quickAdds.map((n) => <button key={n} type="button" className="muse-ww-choice" data-water onClick={() => dispatch({ kind: "water", date, mode: "add", amount: n, settings })}>+{n} {unit}</button>)}</div>
    <div className="muse-ww-two"><Field label="Set the total"><input inputMode="decimal" value={draft} placeholder={day ? formatWaterAmount(day.total) : "0"} onChange={(e) => { setDraft(e.target.value); setError(""); }} /></Field><Field label="Daily goal"><input inputMode="decimal" value={target} onChange={(e) => { setTarget(e.target.value); setError(""); }} /></Field></div>
    {error && <p className="muse-ww-error" role="alert">{error}</p>}
    <div className="muse-ww-ed-foot">{day ? <button type="button" className="text-button" onClick={() => { dispatch({ kind: "water/remove", date }); onDone(); }}>Clear day</button> : <span />}<button type="submit" className="muse-button button-primary">Done</button></div>
  </form>;
}

export function NutritionEditor({ date, nutrition, planned, onDone }: { date: string; nutrition: WeekNutrition; planned: NutritionValues; onDone: () => void }) {
  const day = nutrition.days[date], text = (v: number | null | undefined) => v === null || v === undefined ? "" : String(v);
  const [draft, setDraft] = useState<Record<Nutrient, string>>({ calories: text(day?.calories), protein: text(day?.protein), carbs: text(day?.carbs), fat: text(day?.fat) }), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const hasPlan = nutrients.some((n) => planned[n] !== null);
  async function save(values: Record<Nutrient, string>) {
    const out = {} as NutritionValues;
    for (const n of nutrients) { const p = parseNutrient(values[n], n); if (!p.ok) { setError(`${nutrientLabel[n]}: ${p.reason}`); return; } out[n] = p.value; }
    setBusy(true); const problem = await nutrition.save(date, out); setBusy(false); if (problem) setError(problem); else onDone();
  }
  return <form className="muse-ww-ed" onSubmit={(e) => { e.preventDefault(); void save(draft); }}>
    <Head title="Nutrition" date={date} />
    <div className="muse-ww-two">{nutrients.map((n, i) => <Field key={n} label={`${nutrientLabel[n]} · ${nutrientUnit[n]}`}><input {...(i === 0 ? { "data-popover-autofocus": true } : {})} inputMode="decimal" value={draft[n]} placeholder={nutrition.settings[n] ? `Goal ${nutrition.settings[n]}` : "Optional"} onChange={(e) => { setDraft({ ...draft, [n]: e.target.value }); setError(""); }} /></Field>)}</div>
    {hasPlan && <p className="muse-ww-note">Your planned meals come to {nutrients.filter((n) => planned[n] !== null).map((n) => `${Math.round(planned[n]!)} ${n === "calories" ? "kcal" : `g ${nutrientLabel[n].toLowerCase()}`}`).join(", ")}. <button type="button" className="text-button" onClick={() => setDraft(Object.fromEntries(nutrients.map((n) => [n, draft[n] || text(planned[n])])) as Record<Nutrient, string>)}>Use these</button></p>}
    {error && <p className="muse-ww-error" role="alert">{error}</p>}
    <div className="muse-ww-ed-foot">{day ? <button type="button" className="text-button" disabled={busy} onClick={() => void save({ calories: "", protein: "", carbs: "", fat: "" })}>Clear day</button> : <span />}<button type="submit" className="muse-button button-primary" disabled={busy}>Save</button></div>
  </form>;
}

/** Which optional rows to show, and their daily targets. */
export function RowsEditor({ nutrition, onDone }: { nutrition: WeekNutrition; onDone: () => void }) {
  const s = nutrition.settings, [draft, setDraft] = useState<Record<Nutrient, string>>(Object.fromEntries(nutrients.map((n) => [n, s[n] === null ? "" : String(s[n])])) as Record<Nutrient, string>), [shown, setShown] = useState(s.shown), [error, setError] = useState("");
  async function save() {
    const out = {} as NutritionValues;
    for (const n of nutrients) { const p = parseNutrient(draft[n], n, 1); if (!p.ok) { setError(`${nutrientLabel[n]}: ${p.reason}`); return; } out[n] = p.value; }
    const problem = await nutrition.saveSettings({ shown, ...out }); if (problem) setError(problem); else onDone();
  }
  return <form className="muse-ww-ed" onSubmit={(e) => { e.preventDefault(); void save(); }}>
    <header className="muse-ww-ed-head"><strong>Nutrition</strong><small>Optional. Daily totals only, no food logging.</small></header>
    <label className="muse-ww-switch"><input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} /><span>Show calories and macros in my week</span></label>
    {shown && <><span className="muse-ww-new-label">Daily targets, if you want them</span><div className="muse-ww-two">{nutrients.map((n) => <Field key={n} label={`${nutrientLabel[n]} · ${nutrientUnit[n]}`}><input inputMode="decimal" value={draft[n]} placeholder="None" onChange={(e) => { setDraft({ ...draft, [n]: e.target.value }); setError(""); }} /></Field>)}</div></>}
    {error && <p className="muse-ww-error" role="alert">{error}</p>}
    <div className="muse-ww-ed-foot"><span /><button type="submit" className="muse-button button-primary">Save</button></div>
  </form>;
}
