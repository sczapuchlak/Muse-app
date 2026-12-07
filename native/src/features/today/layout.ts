/**
 * Native mirror of the pure layout rules in components/daily/DailyLayout.tsx (that file also holds browser-only UI, so it
 * cannot be imported here). Same record (`daily_edit_layouts.layout`), same keys, same normalisation; keep in step.
 */
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/preview';

export type DailyCardKey = 'forecast' | 'priorities' | 'movement' | 'water' | 'goals' | 'mood' | 'dayInThree' | 'books' | 'rituals' | 'schedule' | 'meals' | 'pulse' | 'dreams' | 'fortune' | 'chapter' | 'journal';
export type DailyLayout = { left: DailyCardKey[]; right: DailyCardKey[]; hidden?: DailyCardKey[]; phone?: DailyCardKey[]; phoneHidden?: DailyCardKey[] };
export const dailyCards: { key: DailyCardKey; label: string; icon: string }[] = [
  { key: 'forecast', label: 'Cosmic Forecast', icon: 'moon' }, { key: 'priorities', label: 'Today’s priorities', icon: 'focus' },
  { key: 'movement', label: 'Movement', icon: 'movement' }, { key: 'water', label: 'Water', icon: 'water' },
  { key: 'goals', label: 'Wellness goals', icon: 'chart' }, { key: 'mood', label: 'Mood', icon: 'mood' },
  { key: 'dayInThree', label: 'Day in Three', icon: 'sparkle' },
  { key: 'books', label: 'Bookshelf', icon: 'bookshelf' }, { key: 'rituals', label: 'Little Rituals', icon: 'rituals' },
  { key: 'schedule', label: 'Today’s plan', icon: 'calendar' }, { key: 'meals', label: 'Meals', icon: 'meals' },
  { key: 'pulse', label: 'Day Pulse', icon: 'insights' }, { key: 'dreams', label: 'Dreams', icon: 'dreams' },
  { key: 'fortune', label: 'Fortune', icon: 'wand' }, { key: 'chapter', label: 'Your chapter', icon: 'envision' },
  { key: 'journal', label: 'Journal', icon: 'notes' },
];
export const defaultDailyLayout: DailyLayout = {
  left: ['forecast', 'priorities', 'movement', 'water', 'goals', 'mood', 'dayInThree'],
  right: ['books', 'rituals', 'schedule', 'meals', 'pulse', 'dreams', 'fortune', 'chapter', 'journal'],
};
export const defaultPhoneOrder: DailyCardKey[] = ['forecast', 'books', 'schedule', 'priorities', 'rituals', 'water', 'movement', 'goals', 'meals', 'mood', 'pulse', 'dayInThree', 'dreams', 'fortune', 'chapter', 'journal'];
const known = new Set<string>(dailyCards.map((c) => c.key));

export function normalizeLayout(raw: unknown): DailyLayout {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof DailyLayout, unknown>>, seen = new Set<string>();
  const pick = (v: unknown) => (Array.isArray(v) ? v : []).filter((k): k is DailyCardKey => typeof k === 'string' && known.has(k) && !seen.has(k) && Boolean(seen.add(k)));
  const left = pick(r.left), right = pick(r.right);
  for (const k of defaultDailyLayout.left) if (!seen.has(k)) { left.push(k); seen.add(k); }
  for (const k of defaultDailyLayout.right) if (!seen.has(k)) { right.push(k); seen.add(k); }
  const set = (v: unknown) => (Array.isArray(v) ? v : []).filter((k, i, all): k is DailyCardKey => typeof k === 'string' && known.has(k) && all.indexOf(k) === i);
  const out: DailyLayout = { left, right, hidden: set(r.hidden) };
  if (Array.isArray(r.phone)) { const phone = set(r.phone); for (const k of defaultPhoneOrder) if (!phone.includes(k)) phone.push(k); out.phone = phone; }
  if (Array.isArray(r.phoneHidden)) out.phoneHidden = set(r.phoneHidden);
  return out;
}
/** The one-column (phone) order and its hidden cards — the view an iPhone always shows. */
export const phoneList = (l: DailyLayout) => l.phone ?? defaultPhoneOrder;
export const phoneHidden = (l: DailyLayout) => l.phoneHidden ?? [];

const CACHE = 'muse.daily.layout';
/** The account's layout: this device's copy at once, then the account's (same table and upsert as the web). */
export function useDailyLayout() {
  const [layout, setLayout] = useState<DailyLayout>(defaultDailyLayout);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    void AsyncStorage.getItem(CACHE).then((c) => { if (c && live) setLayout(normalizeLayout(JSON.parse(c))); }).catch(() => undefined);
    if (!PREVIEW) void (async () => {
      const { data } = await supabase().from('daily_edit_layouts').select('layout').maybeSingle();
      if (!live || !data) return;
      const next = normalizeLayout((data as { layout: unknown }).layout); setLayout(next);
      void AsyncStorage.setItem(CACHE, JSON.stringify(next)).catch(() => undefined);
    })().catch(() => undefined);
    return () => { live = false; };
  }, []);
  const save = useCallback(async (next: DailyLayout) => {
    setLayout(next); setError('');
    void AsyncStorage.setItem(CACHE, JSON.stringify(next)).catch(() => undefined);
    if (PREVIEW) return true;
    const auth = await supabase().auth.getUser(), uid = auth.data.user?.id;
    if (!uid) { setError('Sign in to save your layout.'); return false; }
    const r = await supabase().from('daily_edit_layouts').upsert({ user_id: uid, layout: next, updated_at: new Date().toISOString() } as never, { onConflict: 'user_id' });
    if (r.error) { setError('Your layout is saved on this device but couldn’t reach your account. It will try again next time.'); return false; }
    return true;
  }, []);
  return { layout, save, error };
}
