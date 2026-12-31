import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/database.types";
import { privateResponse, routeAuthClient, trustedOrigin } from "@/lib/auth/http";
import { createMuseAdminClient } from "@/lib/supabase/admin";
import { intentionRange } from "@/lib/intentions/periods";
import { readIntentionPages } from "@/lib/intentions/persistence";
import { readReviews } from "@/lib/reflections/persistence";
import { approxTokens } from "@/lib/journal/context";
import { generate, providerConfig, ProviderError } from "@/lib/journal/server/provider";
import { begin, estimateUsd, finish, UsageError } from "@/lib/journal/server/usage";
import { storySpan } from "@/lib/life-atlas/story";
import { fingerprint, MAX_OUTPUT, MIN_ENTRIES, readThemes, themeEntries, themeInput, themePeriod, themeSchema, THEME_RULES } from "@/lib/life-atlas/themes";

/**
 * Themes across Intentions and Reflections (Life Atlas). Runs only when the person asks for one period, after they agreed
 * to it (separately from Journal's AI). It shares Journal's allowance, usage log and provider. Entries are read with the
 * person's own client (RLS) and never written to logs; the result keeps their ids, not their words.
 */
export const maxDuration = 120;
/** Shorter than the usage log's two-minute "abandoned" mark, so a slow request still counts while it runs. */
const TIMEOUT = 100_000;
const status: Record<string, number> = { "not-entitled": 403, "limit-daily": 429, "limit-monthly": 429, "too-fast": 429, busy: 409, duplicate: 409, "in-progress": 409 };

export async function POST(request: NextRequest) {
  const base = privateResponse(NextResponse.json({}));
  const reply = (body: unknown, code = 200) => { const to = NextResponse.json(body, { status: code }); for (const c of base.cookies.getAll()) to.cookies.set(c); return privateResponse(to); };
  if (!trustedOrigin(request)) return reply({ error: "Use Muse from its configured origin." }, 403);
  const client = routeAuthClient(request, base) as SupabaseClient<Database>, user = (await client.auth.getUser()).data.user;
  if (!user) return reply({ error: "Sign in first." }, 401);
  let body: { period?: unknown; start?: unknown }; try { body = await request.json(); } catch { return reply({ error: "Unreadable request." }, 400); }
  const { period, start } = body ?? {};
  if (!themePeriod(period) || typeof start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(start) || Number.isNaN(Date.parse(start)) || intentionRange(period, start).start !== start) return reply({ error: "Choose a month, quarter or year." }, 400);
  const config = providerConfig(); if (!config) return reply({ error: "AI isn’t set up here yet. Everything else on this page works without it." }, 503);
  const admin = createMuseAdminClient();
  let usageId: string | null = null, model = config.model;
  try {
    const settings = await client.from("atlas_ai_settings").select("agreed_at,left_out").eq("user_id", user.id).maybeSingle(); if (settings.error) throw settings.error;
    if (!settings.data?.agreed_at) return reply({ error: "Turn on themes first." }, 403);
    const range = intentionRange(period, start), span = storySpan(range), [pages, reviews] = await Promise.all([readIntentionPages(client, span), readReviews(client, span)]);
    const entries = themeEntries({ pages, reviews }, range, settings.data.left_out);
    if (entries.length < MIN_ENTRIES) return reply({ error: `Themes need at least ${MIN_ENTRIES} entries.` }, 400);
    const mark = fingerprint(entries), saved = await client.from("atlas_themes").select("data,fingerprint,created_at").eq("user_id", user.id).eq("period", period).eq("period_start", start).maybeSingle(); if (saved.error) throw saved.error;
    if (saved.data?.fingerprint === mark) return reply({ data: saved.data.data, fingerprint: mark, createdAt: saved.data.created_at });
    const { text, ids, dropped } = themeInput(entries), facts = `Period: ${range.start} to ${range.end}. ${ids.size} entries, oldest first.${dropped ? ` ${dropped} earlier entries didn't fit and aren't shown; don't describe the start of the period.` : ""}`;
    // The key repeats while the same words are being read, so a double tap or a second device never pays twice. Asking again
    // after removing a finished result is a new, deliberate request: the count of finished ones makes its key.
    const prefix = `themes:${period}:${start}:${mark}:`, before = await admin.from("journal_ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("kind", "themes").eq("status", "ok").like("request_key", `${prefix}%`); if (before.error) throw before.error;
    const usage = await begin(admin, user.id, { kind: "themes", requestKey: `${prefix}${before.count ?? 0}`, conversationId: null, model, estimateUsd: estimateUsd(model, approxTokens(THEME_RULES.length + facts.length + text.length), MAX_OUTPUT) });
    usageId = usage.id;
    const out = await generate(config, { instructions: THEME_RULES, input: [{ role: "user", content: `${facts}\n\n${text}` }], maxOutputTokens: MAX_OUTPUT, effort: "low", timeoutMs: TIMEOUT, schema: { name: "atlas_themes", schema: themeSchema } });
    model = out.model;
    let raw: unknown = null; try { raw = JSON.parse(out.text); } catch { /* handled below */ }
    if (!raw) throw Object.assign(new ProviderError("failed", "The answer came back unreadable. Nothing was saved; try again."), { usage: out.usage });
    const data = readThemes(raw, ids), createdAt = new Date().toISOString();
    const kept = await client.from("atlas_themes").upsert({ user_id: user.id, period, period_start: start, data: data as unknown as NonNullable<Json>, fingerprint: mark, entries: ids.size, model, created_at: createdAt }, { onConflict: "user_id,period,period_start" }); if (kept.error) throw Object.assign(new Error("save"), { usage: out.usage });
    await finish(admin, usage.id, model, { usage: out.usage }); usageId = null;
    return reply({ data, fingerprint: mark, createdAt });
  } catch (e) {
    if (usageId) await finish(admin, usageId, model, { usage: (e as { usage?: never }).usage, error: e instanceof ProviderError ? e.code : "failed" });
    if (e instanceof UsageError) return reply({ error: e.message.replace(" Your journal works fully without it.", ""), code: e.code }, status[e.code] ?? 400);
    if (e instanceof ProviderError) return reply({ error: e.message, code: e.code }, e.code === "not-configured" ? 503 : 502);
    return reply({ error: "Something went wrong. Nothing you wrote was changed." }, 500);
  }
}
