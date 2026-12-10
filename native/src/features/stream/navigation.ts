import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '@native/lib/supabase';

/**
 * lib/stream/navigation-preference.ts for the phone: whether Stream shows in More (account-synced through
 * stream_preferences). Hiding it only tidies navigation; posts and friendships are untouched.
 */
let visible = true, loadedFor: string | null = null;
const listeners = new Set<() => void>();
export function publishStreamNavigation(next: boolean) { if (next === visible) return; visible = next; listeners.forEach((l) => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useStreamNavigation(userId: string) {
  const value = useSyncExternalStore(subscribe, () => visible, () => true);
  useEffect(() => {
    if (loadedFor === userId) return; loadedFor = userId;
    (supabase().rpc as unknown as (f: string) => Promise<{ data: { showInNavigation?: boolean } | null; error: unknown }>)('stream_preferences')
      .then(({ data, error }) => { if (!error && data) publishStreamNavigation(data.showInNavigation !== false); }, () => {});
  }, [userId]);
  return value;
}
