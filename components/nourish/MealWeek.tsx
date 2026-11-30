"use client";
import type { ReactNode } from "react";
import { dateLabel, weekDates } from "@/lib/dates";
import { mealLabels, mealSlots } from "@/lib/models";
import { mealsFor } from "@/lib/nourish";
import { useNourish } from "../NourishStore";
import { MuseStar } from "../MuseStar";
import { WellnessWeekNav } from "../wellness/WellnessWeek";
import { DailyNutrition } from "./DailyNutrition";
import { MealSlot, type MealOpen, type MealPlace } from "./MealSlot";
import "../wellness/WellnessWeek.css";
import "./MealWeek.css";

const day = (date: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/**
 * Meals V2 (Nov 30): the week as seven day planners side by side, Monday to Sunday. Each day stacks Breakfast, Lunch,
 * Dinner and Snacks, and each meal holds as many entries as were planned, at their natural height. The same
 * assignments as before (no new records); the selected day is Wellness's date. Phones show one day at a time, picked
 * from the week strip.
 */
export function MealWeek({ date, today, onDate, onOpen, onPlace, spark }: { date: string; today: string; onDate: (date: string) => void; onOpen: MealOpen; onPlace: MealPlace; spark?: ReactNode }) {
  const { state } = useNourish();
  const week = weekDates(date), planned = week.reduce((n, d) => n + mealsFor(state, d).length, 0);
  return <section className="muse-mw" aria-label="Weekly meal plan">
    <header className="muse-mw-head">
      <WellnessWeekNav date={date} today={today} onDate={onDate} />
      <p className="muse-mw-count" aria-live="polite">{planned ? `${planned} ${planned === 1 ? "meal" : "meals"} planned` : "Nothing planned yet"}<span className="muse-feedback-anchor" aria-hidden="true">{spark}</span></p>
    </header>
    {/* Phones: one day at a time, picked here. The same strip as Wellness → Goals; a dot per meal, filled when planned. */}
    <div className="muse-ww-strip muse-mw-strip" role="group" aria-label="Days">{week.map((d) => { const filled = mealSlots.filter((slot) => mealsFor(state, d, slot).length); return <button key={d} type="button" aria-pressed={d === date} data-today={d === today || undefined} aria-label={`${dateLabel(d)}: ${filled.length ? filled.map((slot) => mealLabels[slot].toLowerCase()).join(", ") + " planned" : "nothing planned"}`} onClick={() => onDate(d)}><span>{day(d, { weekday: "narrow" })}</span><strong className="type-numeric">{Number(d.slice(8))}</strong><em aria-hidden="true">{mealSlots.map((slot) => <i key={slot} data-slot={slot} data-done={filled.includes(slot) || undefined} />)}</em></button>; })}</div>
    <div className="muse-mw-days">
      {week.map((d) => <section key={d} className="muse-mw-day muse-planner-surface" aria-label={dateLabel(d)} data-today={d === today || undefined} data-selected={d === date || undefined} data-past={(!!today && d < today) || undefined}>
        <header className="muse-mw-dayhead">
          <button type="button" aria-pressed={d === date} aria-label={`Select ${dateLabel(d)}`} onClick={() => onDate(d)}><strong>{day(d, { weekday: "short" })}</strong><span className="type-numeric">{day(d, { day: "numeric", month: "short" })}</span></button>
          {d === today && <span className="muse-mw-today" title="Today"><MuseStar size={14} color="aqua" /><span className="sr-only">Today</span></span>}
        </header>
        {mealSlots.map((slot) => <MealSlot key={slot} date={d} slot={slot} onOpen={onOpen} onPlace={onPlace} />)}
        <DailyNutrition meals={mealsFor(state, d)} />
      </section>)}
    </div>
  </section>;
}
