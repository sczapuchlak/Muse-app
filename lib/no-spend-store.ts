/** Reads and writes for the No-Spend Challenge. Owner-only rows; transactions and balances are never touched. */
import type { createMuseBrowserClient } from "@/lib/supabase/client";
import { defaultNoSpendSettings, type NoSpendDay, type NoSpendDays, type NoSpendOutcome, type NoSpendSettings } from "./no-spend";

type Client = ReturnType<typeof createMuseBrowserClient>;
export const noSpendUnavailable = (e: unknown) => ["PGRST205", "42P01"].includes((e as { code?: string })?.code ?? "");
const PAGE = 1000;

/** Every marked day: streaks run across months, so a month alone is not enough. Paged past the API's row limit. */
export async function readNoSpendDays(client: Client): Promise<NoSpendDays> {
  const out: NoSpendDays = {};
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client.from("no_spend_days").select("local_date,outcome,note").order("local_date").range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data) out[r.local_date] = { date: r.local_date, outcome: r.outcome as NoSpendOutcome | null, note: r.note };
    if (data.length < PAGE) return out;
  }
}
export async function readNoSpendSettings(client: Client): Promise<NoSpendSettings> {
  const { data, error } = await client.from("no_spend_settings").select("enabled,started_on,suggestions,exclude_bills,excluded_category_ids,excluded_subcategory_ids,intention").maybeSingle();
  if (error) throw error;
  return data ? { enabled: data.enabled, startedOn: data.started_on, suggestions: data.suggestions, excludeBills: data.exclude_bills, excludedCategoryIds: data.excluded_category_ids, excludedSubcategoryIds: data.excluded_subcategory_ids, intention: data.intention } : defaultNoSpendSettings();
}
/** Saves a day, or removes it when there is neither an answer nor a note. */
export async function saveNoSpendDay(client: Client, day: NoSpendDay, timeZone: string): Promise<NoSpendDay | null> {
  const note = day.note?.trim() || null;
  if (!day.outcome && !note) {
    const { error } = await client.from("no_spend_days").delete().eq("local_date", day.date);
    if (error) throw error;
    return null;
  }
  const { error } = await client.from("no_spend_days").upsert({ local_date: day.date, outcome: day.outcome, note, captured_time_zone: timeZone || "UTC" }, { onConflict: "user_id,local_date" });
  if (error) throw error;
  return { ...day, note };
}
export async function saveNoSpendSettings(client: Client, s: NoSpendSettings): Promise<NoSpendSettings> {
  const intention = s.intention?.trim() || null;
  const { error } = await client.from("no_spend_settings").upsert({ enabled: s.enabled, started_on: s.startedOn, suggestions: s.suggestions, exclude_bills: s.excludeBills, excluded_category_ids: s.excludedCategoryIds, excluded_subcategory_ids: s.excludedSubcategoryIds, intention, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
  return { ...s, intention };
}
