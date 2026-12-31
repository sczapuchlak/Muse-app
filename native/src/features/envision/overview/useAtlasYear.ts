import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { aspirationProgress } from '@/lib/aspirations/progress';
import type { Aspiration } from '@/lib/aspirations/models';
import { missingTable, type IntentionPage } from '@/lib/intentions/persistence';
import { readRatingsForYear, type Review } from '@/lib/reflections/persistence';
import type { RatingRow } from '@/lib/reflections/level10';
import type { StorySources } from '@/lib/life-atlas/story';
import { yearSpace } from '@/lib/life-atlas/overview';
import { PREVIEW } from '@native/data/preview';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';
import { useBooks } from '@native/features/books/shared';
import { useRitualView } from '@native/features/rituals/useRitualView';
import { useSpaces } from '@native/features/mindspace/spacesStore';
import { intentionStore, reviewStore, sampleRatings } from '@native/features/planner/pages/records';
import { previewAtlas } from '../atlas/preview-data';
import { reloadAtlas, useAtlas } from '../atlas/store';
import { useBucketEntries } from '../BucketList';

type Loaded = { key: string; pages: IntentionPage[]; reviews: Review[]; ratings: RatingRow[] };
export const ratingsFor = (year: number) => (PREVIEW ? Promise.resolve(sampleRatings(year).map((r) => ({ ...r, areaId: previewAtlas().areas[Number(r.areaId.replace('area', ''))]?.id ?? r.areaId }))) : readRatingsForYear(supabase(), year));

/** Everything Overview and Your Story read for one year, from the sections that own it (web: useAtlasYear.ts). Nothing here writes. */
export function useAtlasYear(year: number, today: string) {
  const profile = useProfile(), atlas = useAtlas(), bucket = useBucketEntries(), { sources } = useRitualView(), books = useBooks(), spaces = useSpaces();
  const [data, setData] = useState<Loaded | null>(null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0), [years, setYears] = useState<number[]>([]);
  const key = `${profile.id}/${year}`;
  // Read again whenever the page comes back into view, so what was just written shows.
  useFocusEffect(useCallback(() => {
    let live = true; const span = { from: `${year - 1}-12-25`, to: `${year}-12-31` };
    Promise.all([intentionStore.list(span).catch((e) => { if (missingTable(e)) return []; throw e; }), reviewStore.list(span), ratingsFor(year)])
      .then(([pages, reviews, ratings]) => { if (live) { setData({ key, pages, reviews, ratings }); setError(''); } }, (e) => { if (live) setError(e instanceof Error ? e.message : 'That didn’t load. Check your connection.'); });
    return () => { live = false; };
  }, [key, year, attempt])); // eslint-disable-line react-hooks/exhaustive-deps
  // Every year with something written in it, for the year menu.
  useEffect(() => {
    let live = true; const now = Number(today.slice(0, 4));
    const first = PREVIEW ? Promise.all([intentionStore.list(), reviewStore.list()]).then((all) => all.flat().map((x) => Number(x.end.slice(0, 4))))
      : Promise.all((['intention_pages', 'reflection_reviews'] as const).map((t) => supabase().from(t).select('period_end').order('period_start').limit(1))).then((rs) => rs.flatMap((r) => (r.data ?? []).map((x) => Number(String(x.period_end).slice(0, 4)))));
    first.then((ys) => { if (live && ys.length) { const from = Math.min(...ys); setYears(Array.from({ length: Math.max(1, now - from + 1) }, (_, i) => from + i)); } }, () => undefined);
    return () => { live = false; };
  }, [today, profile.id]);
  const { aspirations, updates } = atlas, shelf = books.records?.books, goals = books.records?.goals;
  const progressOf = useCallback((a: Aspiration) => aspirationProgress(a, { updates, sources, books: shelf, readingGoals: goals, today }), [updates, sources, shelf, goals, today]);
  const now = data?.key === key ? data : null;
  const story = useMemo<StorySources | null>(() => (now ? { pages: now.pages, reviews: now.reviews, ratings: now.ratings, aspirations, updates, dreams: bucket.entries } : null), [now, aspirations, updates, bucket.entries]);
  /** The Space made for this year; null when there isn't one, undefined until Spaces has loaded. */
  const space = useMemo(() => {
    if (!spaces.loaded || spaces.error) return undefined;
    const mine = spaces.lists.filter((l) => !l.archivedAt && !l.isTemplate), linked = spaces.blocks.filter((b) => { const ref = b.kind === 'widget' ? (b.data as { ref?: { kind?: string; year?: number } }).ref : undefined; return ref?.kind === 'life-atlas' && Number(ref.year) === year; }).map((b) => b.listId);
    return yearSpace(mine, year, linked) ?? null;
  }, [spaces.loaded, spaces.error, spaces.lists, spaces.blocks, year]);
  return { atlas, loaded: !!now && atlas.loaded && atlas.atlasLoaded && bucket.loaded, error: error || atlas.error || atlas.atlasError || bucket.error, retry: () => { setAttempt((n) => n + 1); void reloadAtlas(); }, data: now, story, aspirations, dreams: bucket.entries, progressOf, writtenYears: years, space };
}
