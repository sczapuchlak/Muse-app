// Muse for iPhone signs its calls to Muse Web with @supabase/ssr's own session cookie (native/src/lib/webSessionCookie.ts),
// so the website works as deployed. This feeds that cookie to the real @supabase/ssr server client, the one proxy.ts and
// lib/auth/http.ts routeAuthClient use, with Supabase Auth's network replaced by a stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createServerClient } from '@supabase/ssr';
import { sessionCookie } from '../native/src/lib/webSessionCookie.ts';

const url = 'https://ajjtlpwpvxirwsygnzlt.supabase.co';
const parse = (header) => header.split('; ').map((pair) => { const i = pair.indexOf('='); return { name: pair.slice(0, i), value: pair.slice(i + 1) }; });

function server(cookieHeader, calls) {
  const fetch = async (input, init = {}) => {
    const href = String(input?.url ?? input), auth = new Headers(init.headers ?? input?.headers).get('authorization');
    calls.push({ href, method: init.method ?? 'GET', auth });
    if (href.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: 'person-1', aud: 'authenticated', role: 'authenticated', email: 'p@example.com' }), { status: 200, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' }), { status: 400, headers: { 'content-type': 'application/json' } });
  };
  return createServerClient(url, 'sb_publishable_test', { global: { fetch }, cookies: { getAll: () => parse(cookieHeader), setAll: () => {} } });
}
const session = (token, expiresIn) => ({ access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + expiresIn, refresh_token: 'real-refresh-token-never-sent', user: { id: 'person-1', aud: 'authenticated', role: 'authenticated', email: 'p@example.com' } });

test('the server reads the session cookie and verifies its access token with Supabase Auth', async () => {
  const token = 'header.' + 'a'.repeat(900) + '.signature', calls = [];
  const cookie = sessionCookie(url, session(token, 3000));
  assert.match(cookie, /^sb-ajjtlpwpvxirwsygnzlt-auth-token=base64-/);
  assert.doesNotMatch(cookie, /real-refresh-token|p@example\.com/);
  const { data, error } = await server(cookie, calls).auth.getUser();
  assert.equal(error, null);
  assert.equal(data.user.id, 'person-1');
  assert.ok(calls.some((c) => c.href.endsWith('/auth/v1/user') && c.auth === `Bearer ${token}`));
  assert.ok(!calls.some((c) => c.href.includes('/token')), 'never refreshes, so the app keeps its own session');
});

test('long tokens are chunked the way @supabase/ssr reads them', async () => {
  const token = 'header.' + 'b'.repeat(4000) + '.signature', calls = [];
  const cookie = sessionCookie(url, session(token, 3000));
  assert.match(cookie, /auth-token\.0=base64-.*; sb-ajjtlpwpvxirwsygnzlt-auth-token\.1=/);
  const { data } = await server(cookie, calls).auth.getUser();
  assert.equal(data.user?.id, 'person-1');
  assert.ok(calls.some((c) => c.auth === `Bearer ${token}`));
});

test('an expired cookie cannot rotate the session: there is no refresh token in it', () => {
  // Run in a child process: auth-js also rejects "Auth session missing" in the background, which the runner counts.
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { createServerClient } from '@supabase/ssr';
    import { sessionCookie } from './native/src/lib/webSessionCookie.ts';
    process.on('unhandledRejection', () => {});
    const calls = [];
    const fetch = async (input, init = {}) => { calls.push(String(input?.url ?? input)); return new Response('{}', { status: 400, headers: { 'content-type': 'application/json' } }); };
    const header = sessionCookie('${url}', { access_token: 'h.' + 'c'.repeat(300) + '.s', expires_at: Math.floor(Date.now() / 1000) - 60, user: { id: 'person-1' } });
    const cookies = header.split('; ').map((p) => ({ name: p.slice(0, p.indexOf('=')), value: p.slice(p.indexOf('=') + 1) }));
    const client = createServerClient('${url}', 'sb_publishable_test', { global: { fetch }, cookies: { getAll: () => cookies, setAll: () => {} } });
    const { data } = await client.auth.getUser();
    await new Promise((r) => setTimeout(r, 100));
    console.log(JSON.stringify({ user: data.user, calls }));
  `], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  const out = JSON.parse(child.stdout.trim().split('\n').pop());
  assert.equal(out.user, null);
  assert.deepEqual(out.calls.filter((c) => c.includes('/token')), [], 'no refresh request is ever sent');
});
