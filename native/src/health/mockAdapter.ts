import type { AnchoredResult, AuthorizationState, HealthAdapter, HealthMetric, HealthSample } from './types.ts';

/** In-memory HealthKit stand-in for tests and simulator-free development. Anchors are change counters. */
export class MockHealthAdapter implements HealthAdapter {
  readonly name = 'mock';
  private log: { seq: number; sample?: HealthSample; deleted?: string; metric: HealthMetric }[] = [];
  private seq = 0;
  private granted = new Set<string>();
  private bundleId: string;
  private available: boolean;
  constructor(bundleId = 'life.hellomuse.app', available = true) { this.bundleId = bundleId; this.available = available; }
  async isAvailable() { return this.available; }
  async requestAuthorization(read: HealthMetric[], write: HealthMetric[]) {
    for (const m of read) this.granted.add(`read:${m}`);
    for (const m of write) this.granted.add(`write:${m}`);
  }
  async authorizationStatus(metric: HealthMetric, access: 'read' | 'write'): Promise<AuthorizationState> {
    if (!this.available) return 'unavailable';
    return this.granted.has(`${access}:${metric}`) ? 'authorized' : 'notDetermined';
  }
  revoke(metric: HealthMetric, access: 'read' | 'write') { this.granted.delete(`${access}:${metric}`); }
  /** Test helper: another app writes or edits a sample. */
  add(sample: HealthSample) { this.log.push({ seq: ++this.seq, sample, metric: sample.metric }); }
  remove(uuid: string, metric: HealthMetric) { this.log.push({ seq: ++this.seq, deleted: uuid, metric }); }
  async readAnchored(metric: HealthMetric, since: string, anchor: string | null): Promise<AnchoredResult> {
    // iOS returns nothing (not an error) when read access was denied.
    if (!this.granted.has(`read:${metric}`)) return { samples: [], deleted: [], anchor };
    const from = anchor ? Number(anchor) : 0;
    const changes = this.log.filter((e) => e.metric === metric && e.seq > from);
    return {
      samples: changes.flatMap((e) => (e.sample && e.sample.end >= since ? [e.sample] : [])),
      deleted: changes.flatMap((e) => (e.deleted ? [e.deleted] : [])),
      anchor: String(changes.at(-1)?.seq ?? from),
    };
  }
  async writeWater(ml: number, at: string, museSyncId: string) {
    if (!this.granted.has('write:water')) throw new Error('Water write not authorized');
    const uuid = `mock-${this.seq + 1}`;
    this.add({ uuid, metric: 'water', start: at, end: at, value: ml, unit: 'ml', sourceBundleId: this.bundleId, sourceName: 'Muse', museSyncId });
    return uuid;
  }
  async deleteSample(uuid: string) {
    const entry = this.log.find((e) => e.sample?.uuid === uuid);
    if (entry) this.remove(uuid, entry.metric);
  }
}
