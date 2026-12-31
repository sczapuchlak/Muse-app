/** Browser side of Themes: the person's own settings and saved results (RLS), and the one request that uses AI. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { ThemePeriod } from "./themes";

type Client = SupabaseClient<Database>;
export type ThemeSettings = { agreed: boolean; leftOut: string[] };
export type SavedThemes = { data: unknown; fingerprint: string; createdAt: string };

export async function readThemeState(client: Client, period: ThemePeriod, start: string): Promise<{ settings: ThemeSettings; saved: SavedThemes | null }> {
  const [s, t] = await Promise.all([client.from("atlas_ai_settings").select("agreed_at,left_out").maybeSingle(), client.from("atlas_themes").select("data,fingerprint,created_at").eq("period", period).eq("period_start", start).maybeSingle()]);
  if (s.error) throw s.error; if (t.error) throw t.error;
  return { settings: { agreed: !!s.data?.agreed_at, leftOut: s.data?.left_out ?? [] }, saved: t.data ? { data: t.data.data, fingerprint: t.data.fingerprint, createdAt: t.data.created_at } : null };
}
export async function saveThemeSettings(client: Client, s: ThemeSettings) {
  const user = (await client.auth.getSession()).data.session?.user.id; if (!user) throw Error("Sign in first.");
  const { error } = await client.from("atlas_ai_settings").upsert({ user_id: user, agreed_at: s.agreed ? new Date().toISOString() : null, left_out: s.leftOut, updated_at: new Date().toISOString() }); if (error) throw error;
}
/** Turning it off also removes every saved result. */
export async function forgetThemes(client: Client, leftOut: string[]) {
  await saveThemeSettings(client, { agreed: false, leftOut });
  const { error } = await client.from("atlas_themes").delete().not("id", "is", null); if (error) throw error;
}
export async function findThemes(period: ThemePeriod, start: string): Promise<SavedThemes> {
  let r: Response;
  try { r = await fetch("/api/life-atlas/themes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ period, start }) }); } catch { throw Error("Muse couldn’t be reached. Try again."); }
  const json = await r.json().catch(() => ({})); if (!r.ok) throw Error(json.error ?? "That didn’t work. Try again.");
  return json as SavedThemes;
}
