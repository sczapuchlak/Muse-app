import { CANONICAL_UNIT, type DailyHealthMetric, type HealthMetric, type HealthSample } from './types.ts';

const ML_PER: Record<string, number> = { ml: 1, mL: 1, l: 1000, L: 1000, 'fl_oz_us': 29.5735295625, oz: 29.5735295625, 'fl oz': 29.5735295625, cup: 236.5882365, cups: 236.5882365 };
const MIN_PER: Record<string, number> = { min: 1, s: 1 / 60, sec: 1 / 60, h: 60, hr: 60 };
const KCAL_PER: Record<string, number> = { kcal: 1, Cal: 1, kJ: 1 / 4.184 };

/** Convert a sample's value to Muse's canonical unit for its metric. Unknown units are rejected, not guessed. */
export function toCanonical(metric: HealthMetric, value: number, unit: string): number {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`Invalid ${metric} value`);
  const target = CANONICAL_UNIT[metric];
  const table = target === 'ml' ? ML_PER : target === 'min' ? MIN_PER : target === 'kcal' ? KCAL_PER : { count: 1 } as Record<string, number>;
  const factor = table[unit];
  if (factor === undefined) throw new RangeError(`Unsupported unit ${unit} for ${metric}`);
  return value * factor;
}
export const mlToWaterUnit = (ml: number, unit: 'oz' | 'ml' | 'cups' | string) => unit === 'oz' ? ml / ML_PER.oz! : unit === 'cups' ? ml / ML_PER.cup! : ml;
export const waterUnitToMl = (amount: number, unit: 'oz' | 'ml' | 'cups' | string) => unit === 'oz' ? amount * ML_PER.oz! : unit === 'cups' ? amount * ML_PER.cup! : amount;

/** Local calendar date of an instant in an IANA zone (the profile's zone, like everything else in Muse). */
export function localDate(instant: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(instant));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Which day a sample belongs to. Sleep belongs to the morning you woke up (its end); everything else to
 * when it started. A sample is never split across days (HealthKit's own daily totals don't either).
 */
export const sampleDate = (s: HealthSample, timeZone: string) => localDate(s.metric === 'sleep' ? s.end : s.start, timeZone);

/** Sleep stages that count as asleep (in-bed and awake time don't). */
const ASLEEP = new Set(['asleep', 'asleepCore', 'asleepDeep', 'asleepREM', 'asleepUnspecified', undefined]);

/**
 * Keyed sample store with dedupe and deletion: the device-side ledger an anchored query feeds.
 * Same UUID twice = one sample (an edit replaces it); deleted UUIDs disappear from every total.
 */
export class SampleLedger {
  private samples = new Map<string, HealthSample>();
  apply(samples: HealthSample[], deleted: string[] = []) {
    for (const s of samples) this.samples.set(s.uuid, s);
    for (const id of deleted) this.samples.delete(id);
  }
  all() { return [...this.samples.values()]; }
  get size() { return this.samples.size; }
}

export type AggregateOptions = { timeZone: string; now: string; museBundleId: string; includeMuseWater?: boolean };

/**
 * Daily aggregates per metric. Water Muse wrote to Health is excluded by default, because Muse already
 * has that water as its own record: importing it back would double count (the feedback loop).
 */
export function dailyAggregates(samples: HealthSample[], o: AggregateOptions): DailyHealthMetric[] {
  const out = new Map<string, DailyHealthMetric & { _src: Set<string> }>();
  for (const s of samples) {
    if (s.metric === 'water' && !o.includeMuseWater && isMuseWritten(s, o.museBundleId)) continue;
    if (s.metric === 'sleep' && !ASLEEP.has(s.kind)) continue;
    let value: number;
    if (s.metric === 'sleep' || s.metric === 'mindful' || s.metric === 'workouts') value = (Date.parse(s.end) - Date.parse(s.start)) / 60000;
    else value = toCanonical(s.metric, s.value, s.unit);
    if (!(value >= 0)) continue;
    const date = sampleDate(s, o.timeZone);
    const key = `${date}|${s.metric}`;
    const row = out.get(key) ?? { date, metric: s.metric, value: 0, unit: CANONICAL_UNIT[s.metric], sampleCount: 0, sources: [], syncedAt: o.now, _src: new Set<string>() };
    row.value += value; row.sampleCount += 1; row._src.add(s.sourceName ?? s.sourceBundleId);
    out.set(key, row);
  }
  return [...out.values()].map(({ _src, ...r }) => ({ ...r, value: round(r.metric, r.value), sources: [..._src].sort() }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.metric.localeCompare(b.metric));
}
const round = (m: HealthMetric, v: number) => m === 'steps' ? Math.round(v) : Math.round(v * 10) / 10;
export const isMuseWritten = (s: HealthSample, museBundleId: string) => !!s.museSyncId || s.sourceBundleId === museBundleId;

/** Overlapping step sources (iPhone + Watch) are already merged by HealthKit's statistics query; the adapter
 * must read steps via HKStatisticsCollectionQuery (cumulativeSum), not raw samples, to avoid double counting. */
export const STEPS_READ_WITH_STATISTICS = true;
