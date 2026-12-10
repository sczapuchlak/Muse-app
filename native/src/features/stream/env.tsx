import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { readMyIdentity, socialOverview, type IdentityCard, type MyIdentity } from '@/lib/social/identity';
import { parseFeelings, readBackIds } from '@/lib/feelings';
import { readDays } from '@/lib/data/daily';
import { shiftDate, todayInTimeZone } from '@/lib/dates';
import type { StreamBundle, StreamMood } from '@/lib/stream/adapters';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { stores, useModule } from '@native/data/stores';
import { useBooks } from '@native/features/books/shared';
import { useCollections } from '@native/features/books/Library';
import { useAstrologyData } from '@native/features/whimsy/observatory/data';
import { useAtlas } from '@native/features/envision/atlas/store';

/** components/stream/StreamContext.tsx: the signed-in person's identity and friends, shared by every Stream piece. */
export type StreamEnv = { client: ReturnType<typeof supabase>; me: MyIdentity; friends: IdentityCard[] };
export const StreamEnvContext = createContext<StreamEnv | null>(null);
export function useStreamEnv() { const env = useContext(StreamEnvContext); if (!env) throw Error('Stream needs its signed-in environment'); return env; }

/** Stream.tsx useStreamEnvironment: identity (undefined while loading, null when there's none) plus friends. */
export function useStreamEnvironment() {
  const profile = useProfile(), client = useMemo(() => supabase(), []);
  const [me, setMe] = useState<MyIdentity | null | undefined>(undefined), [friends, setFriends] = useState<IdentityCard[]>([]), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    Promise.all([readMyIdentity(client as never, profile.id), socialOverview(client as never).then((o) => o.friends, () => [])])
      .then(([identity, list]) => { if (!cancelled) { setMe(identity); setFriends(list); } }, () => { if (!cancelled) setMe(null); });
    return () => { cancelled = true; };
  }, [client, profile.id, attempt]);
  const env = useMemo<StreamEnv | null>(() => (me ? { client, me, friends } : null), [client, me, friends]);
  return { me, env, reload: () => setAttempt((n) => n + 1) };
}

/**
 * components/stream/useStreamSources.ts: the author's own records, read on this device to pick what to share and
 * build the snapshot. Nothing is sent anywhere until they publish, and then only the fields they approved.
 */
export function useStreamSources() {
  const profile = useProfile(), books = useBooks(), collections = useCollections(), astrology = useAstrologyData(), atlas = useAtlas();
  const [rituals] = useModule(stores.rituals), [money] = useModule(stores.money);
  const [moods, setMoods] = useState<StreamMood[] | null>(null);
  useEffect(() => {
    let cancelled = false; const end = todayInTimeZone(profile.timeZone), start = shiftDate(end, -60);
    readDays(supabase() as never, start, end).then((days) => {
      if (cancelled) return;
      setMoods(Object.entries(days).flatMap(([date, day]) => day.checkins.map((c) => ({ id: c.id, date, period: c.period as 'morning' | 'evening', emotionIds: readBackIds(c.checkin_emotions.map((e) => e.emotion_id), parseFeelings(c.feelings)), feelings: parseFeelings(c.feelings) }))).sort((a, b) => b.date.localeCompare(a.date)));
    }, () => { if (!cancelled) setMoods([]); });
    return () => { cancelled = true; };
  }, [profile.timeZone]);
  const w = books.records, cr = collections.records;
  const bundle = useMemo<StreamBundle>(() => ({
    books: w?.books ?? [], questCompletions: w?.questCompletions ?? [], media: cr.media, curated: cr.curated, curatedMembers: cr.curatedMembers, rituals: rituals.loaded ? rituals.state : null, today: todayInTimeZone(profile.timeZone),
    moods: moods ?? [], dreams: w?.dreams ?? [], tarot: w?.tarot ?? [], fortunes: w?.fortunes ?? [], saved: w?.saved ?? [],
    chart: astrology.records.chart ? { id: astrology.records.chart.id, payload: astrology.records.chart.payload } : null, cards: money.state?.cards ?? [], bills: money.state?.bills ?? [],
    sessions: w?.sessions ?? [], episodes: cr.episodes, seasons: cr.seasons, activity: cr.activity, aspirations: atlas.aspirations, aspirationUpdates: atlas.updates,
  }), [w, cr, rituals, money.state, moods, astrology.records.chart, atlas.aspirations, atlas.updates, profile.timeZone]);
  return { bundle, loaded: !!w && collections.loaded && rituals.loaded && moods !== null };
}
