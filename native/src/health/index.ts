import type { HealthAdapter } from './types.ts';

/**
 * The app's Health entry point. Until the HealthKit capability exists there is no native adapter,
 * so Health features stay hidden and nothing is requested. See docs/MUSE_NATIVE_HANDOFF.md.
 */
let adapter: HealthAdapter | null = null;
export const setHealthAdapter = (a: HealthAdapter | null) => { adapter = a; };
export const healthAdapter = () => adapter;
export const healthStatusLabel = () => (adapter ? `Connected (${adapter.name})` : 'Coming soon — needs the Apple Developer account');
export * from './types.ts';
