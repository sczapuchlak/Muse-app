/** Set once during boot, before any screens/stores mount. Switching datasets reloads the app. */
export type SampleMode = 'account' | 'populated' | 'empty';
export const SAMPLE_MODE_KEY = 'muse.expo.sampleMode.v1';
export const SAMPLE_TOOLS = typeof __DEV__ !== 'undefined' && __DEV__;
export let PREVIEW = SAMPLE_TOOLS && process.env.EXPO_PUBLIC_MUSE_PREVIEW === '1';
export let sampleMode: SampleMode = PREVIEW ? 'populated' : 'account';
export function initializeSampleMode(mode: string | null) {
  if (!SAMPLE_TOOLS) return;
  if (mode === 'account' || mode === 'empty' || mode === 'populated') sampleMode = mode;
  PREVIEW = sampleMode !== 'account';
}
