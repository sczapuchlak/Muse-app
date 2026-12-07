import type { DailyHealthMetric, HealthMetric } from './types.ts';

/**
 * Optional, person-configured ritual rules ("10,000 steps", "a workout", "10 mindful minutes").
 * A rule only ever completes a ritual from verified matching data: no data is never "done", and a
 * manual check-off always wins over Health (the person is the authority on their own day).
 */
export type HealthRitualRule = { metric: HealthMetric; atLeast: number; unit: 'count' | 'ml' | 'min' | 'kcal'; workoutKinds?: string[] };
export type RuleOutcome = { status: 'met' | 'notYet' | 'noData'; value: number | null };

export function evaluateRule(rule: HealthRitualRule, day: DailyHealthMetric[], date: string): RuleOutcome {
  const row = day.find((m) => m.date === date && m.metric === rule.metric);
  if (!row || row.sampleCount === 0) return { status: 'noData', value: null };
  if (row.unit !== rule.unit) throw new RangeError(`Rule unit ${rule.unit} does not match ${row.unit}`);
  return { status: row.value >= rule.atLeast ? 'met' : 'notYet', value: row.value };
}

/** Manual entries (lib/rituals RitualEntry) beat Health; Health fills in only when nothing was recorded. */
export function ritualValue(manual: { value: number; outcome?: 'missed' } | undefined, health: RuleOutcome, goal: number): { value: number | null; source: 'manual' | 'health' | 'none' } {
  if (manual) return { value: manual.outcome === 'missed' ? 0 : manual.value, source: 'manual' };
  if (health.status === 'met') return { value: goal, source: 'health' };
  if (health.status === 'notYet' && health.value !== null) return { value: 0, source: 'health' };
  return { value: null, source: 'none' };
}
