import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Database } from '@/lib/database.types';
import { secureStorage } from './secureStorage';
import { PREVIEW } from '@native/data/previewMode';
import {createSampleBackend} from '@native/data/sampleBackend';
import { sessionCookie } from './webSessionCookie';

/**
 * The one Supabase client. Public URL + publishable key only; row-level security enforces ownership,
 * exactly as for Muse Web. Staging/production are chosen at build time (EXPO_PUBLIC_MUSE_ENV + .env).
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const museEnv = process.env.EXPO_PUBLIC_MUSE_ENV ?? 'staging';
export const backendConfigured = () => !!url && !!key;

let client: SupabaseClient<Database> | null = null;
let sampleClient: SupabaseClient<Database> | null = null;
export function supabase(): SupabaseClient<Database> {
  if (PREVIEW) return sampleClient ??= createSampleBackend();
  if (!url || !key) throw new Error('Muse isn’t configured: set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in native/.env.local.');
  if (!client) {
    client = createClient<Database>(url, key, {
      auth: {
        flowType: 'pkce',
        storage: Platform.OS === 'web' ? undefined : secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return client;
}

/** Muse Web's origin, for features that run on its server (Journal AI). */
export const webOrigin = process.env.EXPO_PUBLIC_MUSE_WEB_URL ?? (museEnv === 'production' ? 'https://hellomuse.life' : 'https://muse-staging-khaki.vercel.app');
/**
 * How Muse for iPhone signs its calls to Muse Web's API routes, so they work against the website exactly as deployed.
 *
 * Production's routes (and its proxy in front of every page and route) recognise a person by the same Supabase session
 * cookie a browser holds, plus the browser's Origin header; newer web code also accepts a bearer token. A native app
 * may send all three itself, so every request carries:
 * - `Authorization: Bearer <access token>`, used by web code that understands it;
 * - the session cookie in @supabase/ssr's own format (`sb-<project>-auth-token`, `base64-` + base64url JSON, chunked
 *   at 3180 characters), which the server verifies with Supabase Auth on every request, exactly as for a browser;
 * - `Origin: <the deployment's canonical address>`, which the routes compare with their own.
 * The cookie carries the person's current access token and NO refresh token: the server can verify the session but
 * can never rotate it (which would sign the app out). The token is refreshed here first when it's near expiry.
 * Send with `credentials: 'omit'` so iOS neither replaces this cookie nor stores cookies the server sets.
 */
export async function webAuthHeaders(json = false): Promise<Record<string, string> | null> {
  if (PREVIEW) throw new Error('This action needs your account. Sample mode stays local.');
  let session = (await supabase().auth.getSession()).data.session;
  if (session && (session.expires_at ?? 0) * 1000 - Date.now() < 150_000) session = (await supabase().auth.refreshSession()).data.session ?? session;
  if (!session) return null;
  const headers: Record<string, string> = { Authorization: `Bearer ${session.access_token}`, Accept: 'application/json', ...(json ? { 'Content-Type': 'application/json' } : {}) };
  if (Platform.OS !== 'web' && url) {
    headers.Origin = webOrigin;
    headers.Cookie = sessionCookie(url, session);
  }
  return headers;
}
/** The signed-in person's current access token (refreshed by supabase-js), for Muse Web API calls. */
export async function accessToken(): Promise<string | null> {
  if (PREVIEW) throw new Error('This action needs your account. Sample mode stays local.');
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}
