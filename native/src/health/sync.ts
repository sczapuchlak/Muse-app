/**
 * Apple Health → Muse, read-only, whenever Muse opens.
 *
 * - The phone keeps the daily totals it read (AsyncStorage, per account) so Rituals can use them instantly, and saves
 *   them to health_daily_metrics (owner-only) so history survives a reinstall and the web can show them later.
 * - First connection reads two years back; after that only the last 10 days are re-read (late Watch syncs and edits).
 *   A day that disappeared in Health within that window is removed from Muse too.
 * - Water (Stephanie, 2026-12-18): per day, Muse keeps the higher of its own log and Health's total. No Muse log →
 *   Health's amount. Health higher → Health's amount. Muse never lowers a day, so nothing is counted twice.
 */
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultWaterSettings } from '@/lib/water';
import { stores } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/preview';
import { authorize, healthKitPresent, readDays, type HealthDay } from './healthkit';

export type HealthSync = { present: boolean; enabled: boolean; water: boolean; days: HealthDay[]; syncing: boolean; lastSync?: string; error?: string; savedToAccount?: boolean };
let state: HealthSync = { present: false, enabled: false, water: true, days: [], syncing: false };
let owner: string | null = null;
const listeners = new Set<() => void>();
const publish = (next: Partial<HealthSync>) => { state = { ...state, ...next }; for (const l of listeners) l(); };
/** A day's Apple Health total for one metric, or 0 when Health is off or has nothing for it. */
export const healthTotal = (h: HealthSync, date: string, metric: string) => h.enabled ? Math.round(h.days.find((d) => d.date === date && d.metric === metric)?.value ?? 0) : 0;
/** Steps rule (same as water): show Health's count when it's higher than what was typed in Muse. Read-only: nothing is copied into step_days. */
export function withHealthSteps<D extends { date: string; steps: number; goal: number }>(h: HealthSync, date: string, saved: D | null, goal: number): (D | { date: string; steps: number; goal: number }) & { fromHealth?: boolean } | null {
  const health = healthTotal(h, date, 'steps');
  return health > (saved?.steps ?? 0) ? { date, steps: health, goal: saved?.goal ?? goal, fromHealth: true } : saved;
}
export const useHealthSync = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state);

const key = (user: string) => `muse.health.v1.${user}`;
type Saved = { enabled: boolean; water: boolean; lastSync?: string; days: [string, string, number, string, number][] };
const pad = (n: number) => String(n).padStart(2, '0');
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const shift = (date: string, days: number) => { const [y, m, d] = date.split('-').map(Number); const x = new Date(y!, m! - 1, d! + days); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };

async function persist() {
  if (!owner) return;
  const saved: Saved = { enabled: state.enabled, water: state.water, lastSync: state.lastSync, days: state.days.map((d) => [d.date, d.metric, d.value, d.unit, d.sampleCount]) };
  await AsyncStorage.setItem(key(owner), JSON.stringify(saved)).catch(() => undefined);
}

/** Called once per signed-in account: restores what this phone already read, then syncs. */
export async function startHealth(userId: string) {
  if (owner === userId) return;
  owner = userId;
  const present = !PREVIEW && healthKitPresent();
  let saved: Saved | null = null;
  try { const raw = await AsyncStorage.getItem(key(userId)); saved = raw ? (JSON.parse(raw) as Saved) : null; } catch { saved = null; }
  if (owner !== userId) return;
  publish({ present, enabled: !!saved?.enabled && present, water: saved?.water ?? true, lastSync: saved?.lastSync, error: undefined,
    days: (saved?.days ?? []).map(([date, metric, value, unit, sampleCount]) => ({ date, metric, value, unit: unit as HealthDay['unit'], sampleCount, sources: [] })) });
  void syncHealth();
}
export function stopHealth() { owner = null; publish({ present: false, enabled: false, days: [], syncing: false, lastSync: undefined, error: undefined }); }

/** Turn Apple Health on: Apple's permission sheet (once), then a two-year read. */
export async function connectHealth() {
  await authorize();
  publish({ enabled: true, lastSync: undefined });
  await persist();
  await syncHealth();
}
/** Turn it off: Muse stops reading and deletes the Health totals it saved. Water already logged in Muse stays. */
export async function disconnectHealth() {
  publish({ enabled: false, days: [], lastSync: undefined, error: undefined });
  await persist();
  if (!PREVIEW) await supabase().from('health_daily_metrics').delete().gte('local_date', '1900-01-01');
}
export async function setWaterFromHealth(on: boolean) { publish({ water: on }); await persist(); if (on) await syncHealth(); }

let running: Promise<void> | null = null, runningSince = 0, generation = 0;
const withTimeout = <T,>(work: Promise<T>, ms: number, what: string) => Promise.race([work, new Promise<never>((_, no) => setTimeout(() => no(new Error(`${what} took too long. Muse will try again next time you open it.`)), ms))]);
export function syncHealth(): Promise<void> {
  // One read at a time, but a read that hangs (a stuck Health or network call) must never block every later read.
  if (running && Date.now() - runningSince < 90_000) return running;
  runningSince = Date.now();
  const mine = ++generation;
  running = (async () => {
    const user = owner;
    if (!user || !state.present || !state.enabled) return;
    publish({ syncing: true, error: undefined });
    try {
      const to = localToday(), first = !state.lastSync, from = first ? shift(to, -730) : shift(to, -10);
      const fresh = await withTimeout(readDays(from, to), first ? 120_000 : 45_000, 'Reading Apple Health');
      if (owner !== user) return;
      const inWindow = (d: HealthDay) => d.date >= from && d.date <= to;
      const gone = state.days.filter((d) => inWindow(d) && !fresh.some((f) => f.date === d.date && f.metric === d.metric));
      const days = [...state.days.filter((d) => !inWindow(d)), ...fresh].sort((a, b) => a.date.localeCompare(b.date) || a.metric.localeCompare(b.metric));
      publish({ days, lastSync: new Date().toISOString() });
      if (__DEV__) console.log('[health] read', from, '→', to, JSON.stringify(fresh.filter((d) => d.metric === 'steps' && d.date >= shift(to, -2)).map((d) => [d.date, d.value, d.sources])));
      await persist();
      if (state.water) await withTimeout(fillWater(fresh.filter((d) => d.metric === 'water')), 20_000, 'Updating water');
      // Saving the totals to your account happens after; it never holds up the next read.
      void saveToAccount(fresh, gone).then((saved) => publish({ savedToAccount: saved })).catch(() => publish({ savedToAccount: false }));
    } catch (error) {
      if (__DEV__) console.log('[health] failed', error instanceof Error ? error.message : error);
      publish({ error: error instanceof Error ? error.message : 'Apple Health could not be read.' });
    } finally {
      if (generation === mine) { publish({ syncing: false }); running = null; }
    }
  })();
  return running;
}

/** Saves the daily totals to the account. Returns false (and keeps them on the phone) if the account can't take them yet. */
async function saveToAccount(rows: HealthDay[], gone: HealthDay[]) {
  if (PREVIEW) return false;
  const client = supabase(), zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } })();
  try {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await client.from('health_daily_metrics').upsert(rows.slice(i, i + 500).map((r) => ({
        local_date: r.date, metric: r.metric, value: Math.min(100_000_000, r.value), unit: r.unit, sample_count: Math.min(1_000_000, r.sampleCount),
        sources: r.sources.slice(0, 12).map((s) => s.slice(0, 60)), time_zone: zone, synced_at: new Date().toISOString(),
      })) as never, { onConflict: 'user_id,local_date,metric' });
      if (error) return false;
    }
    for (const d of gone) await client.from('health_daily_metrics').delete().eq('local_date', d.date).eq('metric', d.metric);
    return true;
  } catch { return false; }
}

const ML_PER_OZ = 29.5735295625;
/** The water rule: raise a Muse day to Health's total when Health has more. Never lowers, never adds on top. */
async function fillWater(health: HealthDay[]) {
  if (!health.length) return;
  const store = stores.wellness();
  await store.load();
  const view = store.getSnapshot();
  if (!view.loaded || view.error) return;
  const settings = view.state.waterSettings ?? defaultWaterSettings;
  for (const h of health) {
    const day = view.state.water.find((w) => w.date === h.date), unit = day?.unit ?? settings.unit;
    // Health water arrives in US fluid ounces (healthkit.ts); a day logged in mL is converted.
    const amount = unit === 'mL' ? Math.round(h.value * ML_PER_OZ) : Math.round(h.value * 10) / 10;
    if (amount > 0 && amount > (day?.total ?? 0) + 0.05) store.dispatch({ kind: 'water', date: h.date, mode: 'set', amount, settings });
  }
}

AppState.addEventListener('change', (s) => { if (s === 'active') void syncHealth(); });
