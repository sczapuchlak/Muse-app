import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Database } from '@/lib/database.types';
import { secureStorage } from './secureStorage';
import { PREVIEW } from '@native/data/previewMode';
import {createSampleBackend} from '@native/data/sampleBackend';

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
/** The signed-in person's current access token (refreshed by supabase-js), for Muse Web API calls. */
export async function accessToken(): Promise<string | null> {
  if (PREVIEW) throw new Error('This action needs your account. Sample mode stays local.');
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}
