/** Recovery builds deliberately cannot load Production, even with a misconfigured public env. */
export const STAGING_ORIGIN = 'https://muse-staging-khaki.vercel.app';

export function recoveryOrigin(environment = 'staging', configured?: string): string {
  const url = new URL(configured || STAGING_ORIGIN);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Configure a Muse origin without credentials, a path, or a query.');
  }
  if (environment === 'staging' && url.origin === STAGING_ORIGIN) return url.origin;
  // Local web + local Supabase only. LAN/remote development servers need a deliberate policy change.
  if (environment === 'development' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      && ['http:', 'https:'].includes(url.protocol)) return url.origin;
  throw new Error('Muse recovery previews use the existing Staging app, or a local development server.');
}

export type NavigationAction = 'internal' | 'external' | 'block';
export function navigationAction(value: string, origin: string): NavigationAction {
  try {
    const url = new URL(value);
    if (url.username || url.password) return 'block';
    if (url.origin === origin && ['https:', 'http:'].includes(url.protocol)) return 'internal';
    if (['https:', 'mailto:', 'tel:'].includes(url.protocol)) return 'external';
  } catch { /* Malformed and executable URLs never leave the shell. */ }
  return 'block';
}

export type PageAppearance = { background: string; dark: boolean };
/** This bridge accepts display metadata only. It cannot read auth or invoke native data/HealthKit APIs. */
export function pageAppearance(data: string, source: string, origin: string): PageAppearance | null {
  if (navigationAction(source, origin) !== 'internal' || data.length > 256) return null;
  try {
    const value = JSON.parse(data);
    if (value?.type === 'muse:appearance' && /^#[0-9a-f]{6}$/i.test(value.background)
        && typeof value.dark === 'boolean') return { background: value.background, dark: value.dark };
  } catch { /* Ignore unsupported or malformed messages. */ }
  return null;
}
