/**
 * Apple Health reader for Muse (read-only: Muse never writes to Health), on @kingstinct/react-native-healthkit 16.2,
 * the same library and patterns Riot Club runs on device.
 *
 * - The native module is required lazily, so Expo Go, web and tests (which lack it) still load: no module = unavailable.
 * - The library crashes when a type is queried before authorization was ever requested, so nothing is read until
 *   `authorize()` has run on this phone (remembered in AsyncStorage; only the fact that Muse asked, never data).
 * - Read grants are never knowable on iOS: a type you declined simply returns no days. No data is never zero.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { healthTypes, healthWorkouts, type HealthUnit } from '@/lib/health/catalog';

type HK = typeof import('@kingstinct/react-native-healthkit');
let mod: HK | null | undefined;
function hk(): HK | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = Platform.OS === 'ios' ? (require('@kingstinct/react-native-healthkit') as HK) : null;
    if (mod && typeof mod.isHealthDataAvailable !== 'function') mod = null;
  } catch { mod = null; }
  return mod;
}
/** True only in a Muse build that contains HealthKit (Muse Dev / Muse Beta), never in Expo Go or the browser preview. */
export const healthKitPresent = () => hk() !== null;
export async function healthAvailable() { const m = hk(); if (!m) return false; try { return await m.isHealthDataAvailableAsync(); } catch { return false; } }

/** Muse key → HealthKit quantity type and the unit HealthKit returns it in. */
const QUANTITY: Record<string, { id: string; unit: string; cumulative: true; scale?: number }> = {
  steps: { id: 'HKQuantityTypeIdentifierStepCount', unit: 'count', cumulative: true },
  distance: { id: 'HKQuantityTypeIdentifierDistanceWalkingRunning', unit: 'mi', cumulative: true },
  activeEnergy: { id: 'HKQuantityTypeIdentifierActiveEnergyBurned', unit: 'kcal', cumulative: true },
  exerciseMinutes: { id: 'HKQuantityTypeIdentifierAppleExerciseTime', unit: 'min', cumulative: true },
  flights: { id: 'HKQuantityTypeIdentifierFlightsClimbed', unit: 'count', cumulative: true },
  daylight: { id: 'HKQuantityTypeIdentifierTimeInDaylight', unit: 'min', cumulative: true },
  water: { id: 'HKQuantityTypeIdentifierDietaryWater', unit: 'fl_oz_us', cumulative: true }, // US fluid ounces, like Muse's water log
  protein: { id: 'HKQuantityTypeIdentifierDietaryProtein', unit: 'g', cumulative: true },
  calories: { id: 'HKQuantityTypeIdentifierDietaryEnergyConsumed', unit: 'kcal', cumulative: true },
  carbs: { id: 'HKQuantityTypeIdentifierDietaryCarbohydrates', unit: 'g', cumulative: true },
  fat: { id: 'HKQuantityTypeIdentifierDietaryFatTotal', unit: 'g', cumulative: true },
  fiber: { id: 'HKQuantityTypeIdentifierDietaryFiber', unit: 'g', cumulative: true },
  sugar: { id: 'HKQuantityTypeIdentifierDietarySugar', unit: 'g', cumulative: true },
  caffeine: { id: 'HKQuantityTypeIdentifierDietaryCaffeine', unit: 'mg', cumulative: true },
};
const MINDFUL = 'HKCategoryTypeIdentifierMindfulSession', SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis', STAND = 'HKCategoryTypeIdentifierAppleStandHour', WORKOUT = 'HKWorkoutTypeIdentifier';
/** Asleep values of HKCategoryValueSleepAnalysis (unspecified, core, deep, REM). In-bed and awake never count. */
const ASLEEP = new Set([1, 3, 4, 5]);
/** HKWorkoutActivityType names per Muse workout family. Anything not listed is "other"; every workout is "any". */
const FAMILY: Record<string, string[]> = {
  walking: ['walking'], running: ['running'], hiking: ['hiking'], cycling: ['cycling', 'handCycling'],
  strength: ['traditionalStrengthTraining', 'functionalStrengthTraining'], flexibility: ['flexibility', 'cooldown'],
  yoga: ['yoga'], pilates: ['pilates'], hiit: ['highIntensityIntervalTraining'], dance: ['dance', 'cardioDance', 'socialDance'],
  swimming: ['swimming'], core: ['coreTraining'], elliptical: ['elliptical'], rowing: ['rowing'], barre: ['barre'], mindAndBody: ['mindAndBody', 'taiChi'],
};
const familyOf = (name: string) => Object.keys(FAMILY).find((f) => FAMILY[f]!.includes(name)) ?? 'other';
const READ_TYPES = [...new Set([...Object.values(QUANTITY).map((q) => q.id), MINDFUL, SLEEP, STAND, WORKOUT])];

const ASKED_KEY = 'muse.health.asked.v1';
let asked: boolean | undefined;
export async function wasAsked() { if (asked !== undefined) return asked; try { asked = (await AsyncStorage.getItem(ASKED_KEY)) === '1'; } catch { asked = false; } return asked; }
/** Shows Apple's Health permission sheet once, for every type Muse can read. Read-only: nothing is requested to write. */
export async function authorize() {
  const m = hk();
  if (!m) throw new Error('Apple Health is only available in the Muse app on iPhone.');
  await m.requestAuthorization({ toRead: READ_TYPES, toShare: [] } as unknown as Parameters<HK['requestAuthorization']>[0]);
  asked = true;
  await AsyncStorage.setItem(ASKED_KEY, '1').catch(() => undefined);
}

export type HealthDay = { date: string; metric: string; value: number; unit: HealthUnit; sampleCount: number; sources: string[] };
const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayStart = (date: string) => { const [y, mo, d] = date.split('-').map(Number); return new Date(y!, mo! - 1, d!); };
const round = (v: number, places = 2) => Math.round(v * 10 ** places) / 10 ** places;
const names = (list: readonly { name?: string }[] | undefined) => [...new Set((list ?? []).map((s) => s.name).filter((n): n is string => !!n))].slice(0, 12);

/** Daily totals for every Health type Muse reads, from `from` through `to` (local dates, inclusive). */
export async function readDays(from: string, to: string): Promise<HealthDay[]> {
  const m = hk();
  if (!m || !(await wasAsked())) return [];
  const start = dayStart(from), end = new Date(dayStart(to).getTime() + 86_400_000);
  const filter = { date: { startDate: start, endDate: end } };
  const out: HealthDay[] = [];
  const unitOf = (key: string) => healthTypes.find((t) => t.key === key)!.unit;

  // Quantities: one statistics query per type, summed per local day (HealthKit merges overlapping sources itself).
  for (const [key, q] of Object.entries(QUANTITY)) {
    try {
      const rows = await m.queryStatisticsCollectionForQuantity(q.id as never, ['cumulativeSum'], start, { day: 1 }, { unit: q.unit, filter } as never);
      for (const r of rows) {
        const sum = r.sumQuantity;
        if (!r.startDate || !sum || !Number.isFinite(sum.quantity) || sum.quantity <= 0) continue;
        out.push({ date: localDate(new Date(r.startDate)), metric: key, value: round(sum.quantity, key === 'distance' ? 2 : 1), unit: unitOf(key), sampleCount: 1, sources: names(r.sources) });
      }
    } catch { /* a type the phone can't read contributes nothing */ }
  }
  const bucket = new Map<string, HealthDay>();
  const put = (date: string, metric: string, value: number, source?: string) => {
    if (date < from || date > to) return;
    const k = `${date}/${metric}`, b = bucket.get(k) ?? { date, metric, value: 0, unit: unitOf(metric), sampleCount: 0, sources: [] };
    b.value += value; b.sampleCount++; if (source && !b.sources.includes(source) && b.sources.length < 12) b.sources.push(source);
    bucket.set(k, b);
  };
  // Mindful minutes: sessions on the day they start.
  try {
    for (const s of await m.queryCategorySamples(MINDFUL as never, { limit: 0, ascending: true, filter } as never)) put(localDate(new Date(s.startDate)), 'mindful', (new Date(s.endDate).getTime() - new Date(s.startDate).getTime()) / 60000, s.sourceRevision?.source?.name);
  } catch { /* none */ }
  // Stand hours: each hour Apple Watch marked "stood".
  try {
    for (const s of await m.queryCategorySamples(STAND as never, { limit: 0, ascending: true, filter } as never)) if (Number(s.value) === 0) put(localDate(new Date(s.startDate)), 'standHours', 1, s.sourceRevision?.source?.name);
  } catch { /* none */ }
  // Sleep: a night counts on the day it ends. Overlapping samples from several sources count once (union of asleep time).
  try {
    const rows = await m.queryCategorySamples(SLEEP as never, { limit: 0, ascending: true, filter: { date: { startDate: new Date(start.getTime() - 12 * 3_600_000), endDate: end } } } as never);
    const byDay = new Map<string, { spans: [number, number][]; sources: Set<string> }>();
    for (const s of rows) {
      if (!ASLEEP.has(Number(s.value))) continue;
      const day = localDate(new Date(s.endDate)), b = byDay.get(day) ?? { spans: [], sources: new Set<string>() };
      b.spans.push([new Date(s.startDate).getTime(), new Date(s.endDate).getTime()]);
      if (s.sourceRevision?.source?.name) b.sources.add(s.sourceRevision.source.name);
      byDay.set(day, b);
    }
    for (const [day, b] of byDay) {
      let total = 0, cursor = -Infinity;
      for (const [a, z] of b.spans.sort((x, y) => x[0] - y[0])) { const s0 = Math.max(a, cursor); if (z > s0) { total += z - s0; cursor = z; } }
      if (total > 0 && day >= from && day <= to) out.push({ date: day, metric: 'sleep', value: round(total / 3_600_000, 1), unit: 'hr', sampleCount: b.spans.length, sources: [...b.sources].slice(0, 12) });
    }
  } catch { /* none */ }
  // Workouts: minutes and sessions per family, plus "any", on the day each workout starts.
  try {
    const types = m.WorkoutActivityType as unknown as Record<number, string>;
    for (const w of await m.queryWorkoutSamples({ limit: 0, ascending: true, filter } as never)) {
      const date = localDate(new Date(w.startDate)), seconds = (new Date(w.endDate).getTime() - new Date(w.startDate).getTime()) / 1000;
      const minutes = Number.isFinite(seconds) && seconds > 0 ? seconds / 60 : 0, source = w.sourceRevision?.source?.name;
      for (const family of ['any', familyOf(types[Number(w.workoutActivityType)] ?? '')]) {
        put(date, `workout:${family}`, minutes, source);
        put(date, `workouts:${family}`, 1, source);
      }
    }
  } catch { /* none */ }
  for (const b of bucket.values()) if (b.value > 0) out.push({ ...b, value: round(b.value, b.unit === 'min' ? 0 : 1) });
  return out;
}
export const knownWorkoutFamilies = healthWorkouts.map((w) => w.id);
