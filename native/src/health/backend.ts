import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import type { DailyHealthMetric, HealthMetric } from './types.ts';

/**
 * Backend side of Apple Health (migration 20270123000100_health_daily_metrics.sql): daily aggregates only.
 * Upserts are keyed by (user, local_date, metric), so re-syncing a day replaces it and never duplicates.
 */
type Client = SupabaseClient<Database>;
export async function upsertDailyMetrics(client: Client, rows: DailyHealthMetric[], timeZone: string) {
  if (!rows.length) return;
  const { error } = await client.from('health_daily_metrics').upsert(rows.map((r) => ({
    local_date: r.date, metric: r.metric, value: Math.min(1_000_000, Math.round(r.value * 10) / 10), unit: r.unit,
    sample_count: Math.min(100_000, r.sampleCount), sources: r.sources.slice(0, 12).map((x) => x.slice(0, 60)), time_zone: timeZone, synced_at: r.syncedAt,
  })), { onConflict: 'user_id,local_date,metric' });
  if (error) throw error;
}
/** A day whose samples were all deleted in Health loses its row too. */
export async function deleteDailyMetric(client: Client, date: string, metric: HealthMetric) {
  const { error } = await client.from('health_daily_metrics').delete().eq('local_date', date).eq('metric', metric);
  if (error) throw error;
}
/** Turning a metric off removes everything Muse stored for it (minimal retention). */
export async function forgetMetric(client: Client, metric: HealthMetric) {
  const { error } = await client.from('health_daily_metrics').delete().eq('metric', metric);
  if (error) throw error;
}
export async function readHealthSettings(client: Client) {
  const { data, error } = await client.from('health_settings').select('*').maybeSingle();
  if (error) throw error;
  return data ?? { metrics: [] as string[], water_direction: 'off' };
}
