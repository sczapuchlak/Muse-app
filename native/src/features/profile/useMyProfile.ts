import { useCallback, useEffect, useMemo, useState } from 'react';
import { readMyIdentity, type MyIdentity } from '@/lib/social/identity';
import { readProfileDetails, readShowcases, type Showcase } from '@/lib/profile/persistence';
import { adapters, type SourceBundle } from '@/lib/profile/adapters';
import type { ProfileDetails } from '@/lib/profile/model';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';

type State = { loaded: boolean; error: string; identity: MyIdentity | null; details: ProfileDetails | null; showcases: Showcase[] };
const FAILED = 'Your profile could not be loaded. Please try again.';

/** components/profile/useMyProfile.ts: the signed-in person's identity, profile and Showcases (owner-only reads). */
export function useMyProfile() {
  const profile = useProfile(), userId = profile.id, client = useMemo(() => supabase(), []);
  const [state, setState] = useState<State>({ loaded: false, error: '', identity: null, details: null, showcases: [] });
  const read = useCallback(() => Promise.all([readMyIdentity(client as never, userId), readProfileDetails(client as never, userId), readShowcases(client as never, userId)]), [client, userId]);
  const reload = useCallback(async () => { try { const [identity, details, showcases] = await read(); setState({ loaded: true, error: '', identity, details, showcases }); } catch { setState((s) => ({ ...s, loaded: true, error: FAILED })); } }, [read]);
  useEffect(() => { let cancelled = false; read().then(([identity, details, showcases]) => { if (!cancelled) setState({ loaded: true, error: '', identity, details, showcases }); }, () => { if (!cancelled) setState((s) => ({ ...s, loaded: true, error: FAILED })); }); return () => { cancelled = true; }; }, [read]);
  return { ...state, reload, setShowcases: (showcases: Showcase[]) => setState((s) => ({ ...s, showcases })), client: client as never, userId, firstName: profile.firstName ?? '', timeZone: profile.timeZone };
}

/** useShowcaseSources.ts sourceStates: items whose source no longer exists (or came back). Written victories never go missing. */
export function sourceStates(showcases: Showcase[], bundle: SourceBundle) {
  const missing: string[] = [], restored: string[] = [];
  for (const showcase of showcases) for (const item of showcase.items) {
    if (item.kind === 'victory' || !item.sourceId) continue;
    const exists = !!adapters[item.kind].display(bundle, item.sourceId, ['title']);
    if (!exists && item.sourceState === 'ok') missing.push(item.id); if (exists && item.sourceState === 'missing') restored.push(item.id);
  }
  return { missing, restored };
}
