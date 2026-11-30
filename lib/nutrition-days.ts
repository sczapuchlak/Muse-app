/**
 * Optional daily nutrition totals (Weekly Wellness V2). What the owner typed for a day, owner-only, separate from planned
 * meals. Every field may be unknown; unknown is never zero. Nothing here is copied from meals.
 */
import type { createMuseBrowserClient } from "@/lib/supabase/client";

type Client = ReturnType<typeof createMuseBrowserClient>;
export const nutrients = ["calories", "protein", "carbs", "fat"] as const;
export type Nutrient = typeof nutrients[number];
export type NutritionValues = Record<Nutrient, number | null>;
export type NutritionDay = NutritionValues & { date: string };
export type NutritionSettings = NutritionValues & { shown: boolean };
export const emptyValues = (): NutritionValues => ({ calories: null, protein: null, carbs: null, fat: null });
export const defaultNutritionSettings = (): NutritionSettings => ({ shown: false, ...emptyValues() });
export const nutritionUnavailable = (e: unknown) => ["PGRST205", "42P01"].includes((e as { code?: string })?.code ?? "");
const limit: Record<Nutrient, number> = { calories: 20000, protein: 2000, carbs: 2000, fat: 2000 };
const num = (v: unknown) => v === null || v === undefined ? null : Number(v);
const pick = (r: Record<string, unknown>): NutritionValues => ({ calories: num(r.calories), protein: num(r.protein), carbs: num(r.carbs), fat: num(r.fat) });

/** "" is unknown (null). Calories are whole; grams keep one decimal. Throws nothing: the reason is for the form. */
export function parseNutrient(raw: string, field: Nutrient, min = 0): { ok: true; value: number | null } | { ok: false; reason: string } {
  const text = raw.replace(/[\s,]/g, "");
  if (!text) return { ok: true, value: null };
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, reason: "Use numbers only." };
  const value = field === "calories" ? Math.round(Number(text)) : Math.round(Number(text) * 10) / 10;
  if (value < min) return { ok: false, reason: `Use ${min} or more.` };
  if (value > limit[field]) return { ok: false, reason: `That’s more than ${limit[field].toLocaleString("en-US")}. Check the number.` };
  return { ok: true, value };
}
export async function readNutritionRange(client: Client, start: string, end: string): Promise<NutritionDay[]> {
  const { data, error } = await client.from("nutrition_days").select("local_date,calories,protein,carbs,fat").gte("local_date", start).lte("local_date", end).order("local_date").limit(4000);
  if (error) throw error;
  return data.map((r) => ({ date: r.local_date, ...pick(r) }));
}
export async function readNutritionSettings(client: Client): Promise<NutritionSettings> {
  const { data, error } = await client.from("nutrition_settings").select("shown,calories,protein,carbs,fat").maybeSingle();
  if (error) throw error;
  return data ? { shown: data.shown, ...pick(data) } : defaultNutritionSettings();
}
export async function saveNutritionSettings(client: Client, value: NutritionSettings) {
  const { error } = await client.from("nutrition_settings").upsert({ ...value, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
}
/** Saves a day, or removes it when nothing is known. */
export async function saveNutritionDay(client: Client, date: string, value: NutritionValues, timeZone: string): Promise<NutritionDay | null> {
  if (nutrients.every((n) => value[n] === null)) {
    const { error } = await client.from("nutrition_days").delete().eq("local_date", date);
    if (error) throw error;
    return null;
  }
  const { error } = await client.from("nutrition_days").upsert({ local_date: date, ...value, captured_time_zone: timeZone || "UTC" }, { onConflict: "user_id,local_date" });
  if (error) throw error;
  return { date, ...value };
}
