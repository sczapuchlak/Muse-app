/**
 * Two-way water, without loops or double counting.
 *
 * Muse keeps one water total per day (lib/water.ts DailyWater). On this device Muse also remembers, per
 * day, (a) the Health samples it wrote and (b) how much water it imported from other apps. Then:
 *  - export: only Muse's own logging goes to Health (total − imported), as tagged samples;
 *  - import: only water other apps wrote (never Muse-tagged samples) comes in, as the change since last time.
 */
export type WrittenSample = { uuid: string; ml: number; at: string };
export type WaterDayLedger = { date: string; written: WrittenSample[]; importedMl: number };

const EPS = 0.5; // half a milliliter: below this, totals are equal

/** Bring Health in line with Muse's own (non-imported) water for a day. Deletes newest Muse samples first. */
export function planWaterExport(ledger: WaterDayLedger, museTotalMl: number): { deletes: string[]; writeMl: number } {
  const target = Math.max(0, museTotalMl - ledger.importedMl);
  let written = ledger.written.reduce((n, s) => n + s.ml, 0);
  if (Math.abs(target - written) < EPS) return { deletes: [], writeMl: 0 };
  if (target > written) return { deletes: [], writeMl: round(target - written) };
  const deletes: string[] = [];
  for (const s of [...ledger.written].sort((a, b) => b.at.localeCompare(a.at))) {
    if (written - target < EPS) break;
    deletes.push(s.uuid);
    written -= s.ml;
  }
  return { deletes, writeMl: target - written >= EPS ? round(target - written) : 0 };
}

/**
 * How much to add to (or remove from) Muse's total so it reflects other apps' water for the day.
 * `externalMl` must already exclude Muse-written samples (normalize.dailyAggregates does).
 * Negative = another app deleted/edited water Muse had imported.
 */
export function planWaterImport(ledger: WaterDayLedger, externalMl: number): { deltaMl: number; importedMl: number } {
  const delta = externalMl - ledger.importedMl;
  if (Math.abs(delta) < EPS) return { deltaMl: 0, importedMl: ledger.importedMl };
  return { deltaMl: round(delta), importedMl: externalMl };
}
const round = (ml: number) => Math.round(ml * 10) / 10;
