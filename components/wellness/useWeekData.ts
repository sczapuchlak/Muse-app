"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { clearStepDay, readGoal, readStepRange, saveGoal, saveStepDay, stepsUnavailable } from "@/lib/steps-store";
import { DEFAULT_STEP_GOAL, type StepDay } from "@/lib/steps";
import { defaultNutritionSettings, nutritionUnavailable, readNutritionRange, readNutritionSettings, saveNutritionDay, saveNutritionSettings, type NutritionDay, type NutritionSettings, type NutritionValues } from "@/lib/nutrition-days";

export type Phase = "loading" | "ready" | "unavailable" | "error";
const reason = (e: unknown) => e instanceof Error && e.message ? e.message : "That didn’t save. Check your connection and try again.";

/** The week's steps, from the same records Daily Edit reads and writes. */
export function useWeekSteps(dates: readonly string[], timeZone: string) {
  const client = useMemo(() => createMuseBrowserClient(), []), start = dates[0], end = dates[6];
  const [phase, setPhase] = useState<Phase>("loading"), [days, setDays] = useState<Record<string, StepDay>>({}), [goal, setGoal] = useState(DEFAULT_STEP_GOAL), [loadedWeek, setLoadedWeek] = useState("");
  useEffect(() => {
    let live = true;
    const read = () => Promise.all([readStepRange(client, start, end), readGoal(client)]).then(([list, g]) => {
      if (!live) return;
      setDays((old) => ({ ...Object.fromEntries(Object.entries(old).filter(([d]) => d < start || d > end)), ...Object.fromEntries(list.map((d) => [d.date, d])) })); setGoal(g); setPhase("ready"); setLoadedWeek(start);
    }).catch((e) => { if (live) setPhase(stepsUnavailable(e) ? "unavailable" : "error"); });
    void read();
    window.addEventListener("focus", read);
    return () => { live = false; window.removeEventListener("focus", read); };
  }, [client, start, end]);
  const save = useCallback(async (date: string, steps: number) => {
    try { const d = await saveStepDay(client, { date, steps, goal, timeZone }, days[date] ?? null); setDays((o) => ({ ...o, [date]: d })); return ""; } catch (e) { return reason(e); }
  }, [client, goal, timeZone, days]);
  const clear = useCallback(async (date: string) => {
    try { await clearStepDay(client, date); setDays((o) => Object.fromEntries(Object.entries(o).filter(([d]) => d !== date))); return ""; } catch (e) { return reason(e); }
  }, [client]);
  const changeGoal = useCallback(async (next: number) => { try { await saveGoal(client, next); setGoal(next); return ""; } catch (e) { return reason(e); } }, [client]);
  return { phase: phase === "ready" && loadedWeek !== start ? "loading" as Phase : phase, days, goal, save, clear, changeGoal };
}
export type WeekSteps = ReturnType<typeof useWeekSteps>;

/** Optional nutrition totals: hidden until the owner shows them; entered totals only, never copied from meals. */
export function useWeekNutrition(dates: readonly string[], timeZone: string) {
  const client = useMemo(() => createMuseBrowserClient(), []), start = dates[0], end = dates[6];
  const [phase, setPhase] = useState<Phase>("loading"), [days, setDays] = useState<Record<string, NutritionDay>>({}), [settings, setSettings] = useState<NutritionSettings>(defaultNutritionSettings);
  useEffect(() => {
    let live = true;
    Promise.all([readNutritionRange(client, start, end), readNutritionSettings(client)]).then(([list, s]) => {
      if (!live) return;
      setDays((old) => ({ ...Object.fromEntries(Object.entries(old).filter(([d]) => d < start || d > end)), ...Object.fromEntries(list.map((d) => [d.date, d])) })); setSettings(s); setPhase("ready");
    }).catch((e) => { if (live) setPhase(nutritionUnavailable(e) ? "unavailable" : "error"); });
    return () => { live = false; };
  }, [client, start, end]);
  const save = useCallback(async (date: string, value: NutritionValues) => {
    try { const d = await saveNutritionDay(client, date, value, timeZone); setDays((o) => { const rest = Object.fromEntries(Object.entries(o).filter(([k]) => k !== date)); return d ? { ...rest, [date]: d } : rest; }); return ""; } catch (e) { return reason(e); }
  }, [client, timeZone]);
  const saveSettings = useCallback(async (next: NutritionSettings) => {
    const before = settings; setSettings(next);
    try { await saveNutritionSettings(client, next); return ""; } catch (e) { setSettings(before); return reason(e); }
  }, [client, settings]);
  return { phase, days, settings, save, saveSettings };
}
export type WeekNutrition = ReturnType<typeof useWeekNutrition>;
