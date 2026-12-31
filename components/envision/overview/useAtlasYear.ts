"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { aspirationProgress } from "@/lib/aspirations/progress";
import type { Aspiration } from "@/lib/aspirations/models";
import { missingTable, readIntentionPages, type IntentionPage } from "@/lib/intentions/persistence";
import { readLifeAreas, readRatingsForYear, readReviews, type Review } from "@/lib/reflections/persistence";
import type { LifeArea } from "@/lib/reflections/model";
import type { RatingRow } from "@/lib/reflections/level10";
import type { StorySources } from "@/lib/life-atlas/story";
import { yearSpace } from "@/lib/life-atlas/overview";
import { useRitualView } from "../../rituals/ConnectedRituals";
import { useWhimsyData } from "../../whimsy/WhimsyData";
import { useAspirations } from "../aspirations/useAspirations";
import { useBucketList } from "../bucket/useBucketList";

type Loaded = { year: number; pages: IntentionPage[]; reviews: Review[]; ratings: RatingRow[]; areas: LifeArea[] };
type Client = ReturnType<typeof createMuseBrowserClient>;
/** The Space made for a year, by its name or by the year its Life Atlas block shows. Null when there isn't one. */
async function findSpace(client: Client, year: number) {
  const [lists, blocks] = await Promise.all([client.from("lists").select("id,title").is("archived_at", null).eq("is_template", false).ilike("title", `%${year}%`), client.from("list_blocks").select("list_id").eq("kind", "widget").eq("data->ref->>kind", "life-atlas").eq("data->ref->>year", String(year)).limit(20)]);
  if (lists.error) throw lists.error;
  const linked = (blocks.data ?? []).map((b) => b.list_id), more = linked.filter((id) => !lists.data.some((l) => l.id === id));
  const extra = more.length ? await client.from("lists").select("id,title").in("id", more).is("archived_at", null).eq("is_template", false) : null;
  return yearSpace([...lists.data, ...(extra?.data ?? [])], year, linked) ?? null;
}

/** Everything Overview and Your Story read for one year, from the sections that own it. Nothing here writes. */
export function useAtlasYear(year: number, today: string, space = false) {
  const client = useMemo(() => createMuseBrowserClient(), []), asp = useAspirations(), bucket = useBucketList(today), { sources } = useRitualView(), whimsy = useWhimsyData();
  const [data, setData] = useState<Loaded | null>(null), [error, setError] = useState(""), [attempt, setAttempt] = useState(0), [home, setHome] = useState<{ year: number; space: { id: string; title: string } | null } | null>(null), [years, setYears] = useState<number[]>([]);
  useEffect(() => { let live = true; const span = { from: `${year - 1}-12-25`, to: `${year}-12-31` };
    Promise.all([readIntentionPages(client, span).catch((e) => { if (missingTable(e)) return []; throw e; }), readReviews(client, span), readRatingsForYear(client, year), readLifeAreas(client)])
      .then(([pages, reviews, ratings, areas]) => { if (live) { setData({ year, pages, reviews, ratings, areas }); setError(""); } }, (e) => { if (live) setError(e instanceof Error ? e.message : "That didn’t load. Check your connection."); });
    return () => { live = false; }; }, [client, year, attempt]);
  useEffect(() => { if (!space) return; let live = true; findSpace(client, year).then((s) => { if (live) setHome({ year, space: s }); }, () => undefined); return () => { live = false; }; }, [client, year, space]);
  // Every year with something written in it, for the year menu.
  useEffect(() => { let live = true; const first = (t: "intention_pages" | "reflection_reviews") => client.from(t).select("period_end").order("period_start").limit(1);
    Promise.all([first("intention_pages"), first("reflection_reviews")]).then((rs) => { const ys = rs.flatMap((r) => (r.data ?? []).map((x) => Number(x.period_end.slice(0, 4)))); if (live && ys.length) setYears(Array.from({ length: Math.max(1, Number(today.slice(0, 4)) - Math.min(...ys) + 1) }, (_, i) => Math.min(...ys) + i)); }, () => undefined);
    return () => { live = false; }; }, [client, today]);
  const books = whimsy.records?.books, readingGoals = whimsy.records?.goals, { aspirations, updates } = asp;
  const progressOf = useCallback((a: Aspiration) => aspirationProgress(a, { updates, sources, books, readingGoals, today }), [updates, sources, books, readingGoals, today]);
  const now = data?.year === year ? data : null;
  const story = useMemo<StorySources | null>(() => now ? { pages: now.pages, reviews: now.reviews, ratings: now.ratings, aspirations, updates, dreams: bucket.entries } : null, [now, aspirations, updates, bucket.entries]);
  return { loaded: !!now && asp.status.loaded && bucket.status.loaded, error: error || asp.status.error || bucket.status.error, retry: () => setAttempt((n) => n + 1), data: now, story, aspirations, dreams: bucket.entries, progressOf, writtenYears: years, space: home?.year === year ? home.space : undefined };
}
