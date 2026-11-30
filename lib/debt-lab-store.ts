/** Reads and writes for Debt Lab: the person's own order, left-out cards and saved plans. Cards, payments, transactions
 *  and paychecks are never written here. */
import type { createMuseBrowserClient } from "@/lib/supabase/client";
import type { Json } from "@/lib/database.types";
import type { DebtPlan, OneTime, PlanCard, Strategy } from "./debt-lab";

type Client = ReturnType<typeof createMuseBrowserClient>;
export type DebtSettings = { customOrder: string[]; excluded: string[] };
export const debtLabUnavailable = (e: unknown) => ["PGRST205", "PGRST202", "42P01"].includes((e as { code?: string })?.code ?? "");

export async function readDebtSettings(client: Client): Promise<DebtSettings> {
  const { data, error } = await client.from("debt_settings").select("custom_order,excluded_card_ids").maybeSingle();
  if (error) throw error;
  return { customOrder: data?.custom_order ?? [], excluded: data?.excluded_card_ids ?? [] };
}
export async function saveDebtSettings(client: Client, s: DebtSettings): Promise<void> {
  const { error } = await client.from("debt_settings").upsert({ custom_order: s.customOrder, excluded_card_ids: s.excluded, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw error;
}
/** Newest first. The active plan is the one that hasn't ended; the rest are kept as they were. */
export async function readDebtPlans(client: Client, limit = 1000): Promise<DebtPlan[]> {
  const { data, error } = await client.from("debt_plans").select("id,started_on,ended_on,strategy,extra_cents,monthly_cents,interest_cents,debt_free_month,hybrid_first_id,custom_order,one_times,cards").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data.map((r) => ({ id: r.id, startedOn: r.started_on, endedOn: r.ended_on ?? undefined, strategy: r.strategy as Strategy, extraCents: r.extra_cents, monthlyCents: r.monthly_cents, interestCents: r.interest_cents, debtFreeMonth: r.debt_free_month, hybridFirstId: r.hybrid_first_id ?? undefined, customOrder: r.custom_order, oneTimes: r.one_times as unknown as OneTime[], cards: r.cards as unknown as PlanCard[] }));
}
export async function saveDebtPlan(client: Client, plan: DebtPlan): Promise<void> {
  const { error } = await client.rpc("save_debt_plan", { p_plan: plan as unknown as Json });
  if (error) throw error;
}
export async function endDebtPlan(client: Client, id: string, on: string): Promise<void> {
  const { error } = await client.from("debt_plans").update({ ended_on: on, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}
