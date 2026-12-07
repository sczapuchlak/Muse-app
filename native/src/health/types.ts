/**
 * Apple Health boundary for Muse. Everything here is platform-free so it runs under `node --test`.
 * The real HealthKit adapter plugs in behind HealthAdapter once the Apple Developer account and the
 * HealthKit capability exist (docs/MUSE_NATIVE_HANDOFF.md → HealthKit).
 */
export type HealthMetric = 'steps' | 'workouts' | 'water' | 'sleep' | 'mindful' | 'activeEnergy' | 'exerciseMinutes';
export const HEALTH_METRICS: readonly HealthMetric[] = ['steps', 'workouts', 'water', 'sleep', 'mindful', 'activeEnergy', 'exerciseMinutes'];

/** Canonical units Muse works in. Conversion happens once, at the adapter edge. */
export const CANONICAL_UNIT: Record<HealthMetric, 'count' | 'ml' | 'min' | 'kcal'> = {
  steps: 'count', workouts: 'min', water: 'ml', sleep: 'min', mindful: 'min', activeEnergy: 'kcal', exerciseMinutes: 'min',
};

export type HealthSample = {
  /** HealthKit's sample UUID: the identity used for dedupe and deletion. */
  uuid: string;
  metric: HealthMetric;
  /** ISO instants (UTC). */
  start: string;
  end: string;
  value: number;
  unit: string;
  sourceBundleId: string;
  sourceName?: string;
  /** Workouts: activity name (e.g. "Traditional Strength Training"). Sleep: stage. */
  kind?: string;
  /** Set on samples Muse wrote itself (HKMetadataKeySyncIdentifier = muse:<uuid>). */
  museSyncId?: string;
};

export type AuthorizationState = 'unavailable' | 'notDetermined' | 'denied' | 'authorized';

/** Incremental read result (HKAnchoredObjectQuery): new samples, deleted UUIDs, and the next anchor. */
export type AnchoredResult = { samples: HealthSample[]; deleted: string[]; anchor: string | null };

export interface HealthAdapter {
  readonly name: string;
  isAvailable(): Promise<boolean>;
  /** Shows the system sheet once; afterwards iOS never reveals read denial, so reads just return nothing. */
  requestAuthorization(read: HealthMetric[], write: HealthMetric[]): Promise<void>;
  /** Only write authorization is knowable on iOS; read status is 'notDetermined' or 'authorized'. */
  authorizationStatus(metric: HealthMetric, access: 'read' | 'write'): Promise<AuthorizationState>;
  readAnchored(metric: HealthMetric, since: string, anchor: string | null): Promise<AnchoredResult>;
  /** Writes one water sample tagged with Muse's sync id; returns the new sample UUID. */
  writeWater(ml: number, at: string, museSyncId: string): Promise<string>;
  deleteSample(uuid: string): Promise<void>;
}

/** What Muse keeps per day and metric: aggregates only, never raw samples (minimal retention). */
export type DailyHealthMetric = {
  date: string;
  metric: HealthMetric;
  value: number;
  unit: 'count' | 'ml' | 'min' | 'kcal';
  /** Samples that contributed, by UUID → value; kept on device only, to reconcile edits/deletes. */
  sampleCount: number;
  sources: string[];
  syncedAt: string;
};
