/**
 * @supabase/ssr's session cookie (v0.12 format) for a Supabase session, without its refresh token: see webAuthHeaders
 * in ./supabase.ts. No imports, so tests/web-session-cookie.test.mjs can check it against the real @supabase/ssr.
 */
export function sessionCookie(supabaseUrl: string, session: { access_token: string; token_type?: string; expires_in?: number; expires_at?: number; user: { id: string; aud?: string; role?: string } }) {
  const name = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
  // ASCII-only JSON (no names or emails), so btoa is safe.
  const json = JSON.stringify({ access_token: session.access_token, token_type: session.token_type ?? 'bearer', expires_in: session.expires_in ?? 3600, expires_at: session.expires_at, refresh_token: '', user: { id: session.user.id, aud: session.user.aud ?? 'authenticated', role: session.user.role ?? 'authenticated' } });
  const value = 'base64-' + btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (value.length <= 3180) return `${name}=${value}`;
  const parts: string[] = [];
  for (let i = 0; i * 3180 < value.length; i++) parts.push(`${name}.${i}=${value.slice(i * 3180, (i + 1) * 3180)}`);
  return parts.join('; ');
}
