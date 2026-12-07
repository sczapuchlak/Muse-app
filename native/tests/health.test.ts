import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SampleLedger, dailyAggregates, localDate, toCanonical, waterUnitToMl, mlToWaterUnit } from '../src/health/normalize.ts';
import { planWaterExport, planWaterImport } from '../src/health/water.ts';
import { evaluateRule, ritualValue } from '../src/health/rituals.ts';
import { MockHealthAdapter } from '../src/health/mockAdapter.ts';
import type { HealthSample } from '../src/health/types.ts';

const MUSE = 'life.hellomuse.app';
const zone = 'America/Chicago';
const s = (p: Partial<HealthSample> & Pick<HealthSample, 'uuid' | 'metric' | 'start'>): HealthSample => ({ end: p.start, value: 0, unit: 'count', sourceBundleId: 'com.apple.health', ...p });

test('unit conversion is exact and rejects unknown units', () => {
  assert.equal(Math.round(toCanonical('water', 8, 'oz') * 100) / 100, 236.59);
  assert.equal(toCanonical('water', 1, 'L'), 1000);
  assert.equal(toCanonical('mindful', 120, 's'), 2);
  assert.throws(() => toCanonical('water', 1, 'gallon'));
  assert.throws(() => toCanonical('steps', -1, 'count'));
  assert.ok(Math.abs(mlToWaterUnit(waterUnitToMl(12, 'oz'), 'oz') - 12) < 1e-9);
});

test('local dates follow the profile time zone, across midnight UTC', () => {
  assert.equal(localDate('2026-12-06T04:30:00Z', zone), '2026-12-05');
  assert.equal(localDate('2026-12-06T07:30:00Z', zone), '2026-12-06');
});

test('ledger dedupes by UUID, applies edits, and honours deletions', () => {
  const l = new SampleLedger();
  l.apply([s({ uuid: 'a', metric: 'steps', start: '2026-12-06T15:00:00Z', value: 100 }), s({ uuid: 'a', metric: 'steps', start: '2026-12-06T15:00:00Z', value: 100 })]);
  assert.equal(l.size, 1);
  l.apply([s({ uuid: 'a', metric: 'steps', start: '2026-12-06T15:00:00Z', value: 250 })]);
  assert.equal(dailyAggregates(l.all(), { timeZone: zone, now: 'x', museBundleId: MUSE })[0]!.value, 250);
  l.apply([], ['a']);
  assert.equal(dailyAggregates(l.all(), { timeZone: zone, now: 'x', museBundleId: MUSE }).length, 0);
});

test('aggregates: sleep counts on the wake day and only asleep stages; Muse water is excluded', () => {
  const rows = dailyAggregates([
    s({ uuid: 's1', metric: 'sleep', kind: 'asleepCore', start: '2026-12-06T05:00:00Z', end: '2026-12-06T12:00:00Z' }),
    s({ uuid: 's2', metric: 'sleep', kind: 'inBed', start: '2026-12-06T04:30:00Z', end: '2026-12-06T12:30:00Z' }),
    s({ uuid: 'w1', metric: 'water', start: '2026-12-06T16:00:00Z', value: 500, unit: 'ml', sourceBundleId: 'com.other.app', sourceName: 'Other' }),
    s({ uuid: 'w2', metric: 'water', start: '2026-12-06T17:00:00Z', value: 300, unit: 'ml', sourceBundleId: MUSE, museSyncId: 'muse:1' }),
  ], { timeZone: zone, now: 'x', museBundleId: MUSE });
  assert.deepEqual(rows.map((r) => [r.date, r.metric, r.value, r.sources]), [['2026-12-06', 'sleep', 420, ['com.apple.health']], ['2026-12-06', 'water', 500, ['Other']]]);
});

test('water export writes only Muse-logged water and deletes newest-first on decrease', () => {
  assert.deepEqual(planWaterExport({ date: 'd', written: [], importedMl: 0 }, 710), { deletes: [], writeMl: 710 });
  const ledger = { date: 'd', importedMl: 500, written: [{ uuid: 'a', ml: 355, at: '1' }, { uuid: 'b', ml: 355, at: '2' }] };
  // Muse total 1210 = 500 imported + 710 own → already in sync.
  assert.deepEqual(planWaterExport(ledger, 1210), { deletes: [], writeMl: 0 });
  // Undo one glass: own water drops to 355 → delete the newest sample.
  assert.deepEqual(planWaterExport(ledger, 855), { deletes: ['b'], writeMl: 0 });
  // Set to 600 own: delete newest (355 left) then write 245.
  assert.deepEqual(planWaterExport(ledger, 1100), { deletes: ['b'], writeMl: 245 });
});

test('water import brings in only the change from other apps, never twice', () => {
  const ledger = { date: 'd', written: [], importedMl: 0 };
  const first = planWaterImport(ledger, 500);
  assert.deepEqual(first, { deltaMl: 500, importedMl: 500 });
  assert.deepEqual(planWaterImport({ ...ledger, importedMl: 500 }, 500), { deltaMl: 0, importedMl: 500 });
  assert.deepEqual(planWaterImport({ ...ledger, importedMl: 500 }, 200), { deltaMl: -300, importedMl: 200 });
});

test('ritual rules never complete without data; manual entries win', () => {
  const day = [{ date: '2026-12-06', metric: 'steps' as const, value: 10400, unit: 'count' as const, sampleCount: 3, sources: [], syncedAt: 'x' }];
  const rule = { metric: 'steps' as const, atLeast: 10000, unit: 'count' as const };
  assert.deepEqual(evaluateRule(rule, day, '2026-12-06'), { status: 'met', value: 10400 });
  assert.deepEqual(evaluateRule(rule, day, '2026-12-05'), { status: 'noData', value: null });
  assert.deepEqual(ritualValue(undefined, { status: 'noData', value: null }, 1), { value: null, source: 'none' });
  assert.deepEqual(ritualValue(undefined, { status: 'met', value: 10400 }, 1), { value: 1, source: 'health' });
  assert.deepEqual(ritualValue({ value: 0, outcome: 'missed' }, { status: 'met', value: 10400 }, 1), { value: 0, source: 'manual' });
});

test('mock adapter: anchored reads, revoked access reads nothing, Muse writes are tagged', async () => {
  const hk = new MockHealthAdapter(MUSE);
  await hk.requestAuthorization(['water', 'steps'], ['water']);
  hk.add(s({ uuid: 'x1', metric: 'steps', start: '2026-12-06T15:00:00Z', value: 50 }));
  const r1 = await hk.readAnchored('steps', '2026-12-01', null);
  assert.equal(r1.samples.length, 1);
  hk.remove('x1', 'steps');
  const r2 = await hk.readAnchored('steps', '2026-12-01', r1.anchor);
  assert.deepEqual([r2.samples.length, r2.deleted], [0, ['x1']]);
  const id = await hk.writeWater(355, '2026-12-06T16:00:00Z', 'muse:abc');
  const w = await hk.readAnchored('water', '2026-12-01', null);
  assert.equal(w.samples.find((x) => x.uuid === id)?.museSyncId, 'muse:abc');
  assert.equal(dailyAggregates(w.samples, { timeZone: zone, now: 'x', museBundleId: MUSE }).length, 0);
  hk.revoke('steps', 'read');
  assert.equal((await hk.readAnchored('steps', '2026-12-01', null)).samples.length, 0);
  assert.equal(await hk.authorizationStatus('steps', 'read'), 'notDetermined');
});
