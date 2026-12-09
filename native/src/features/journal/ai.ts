import {PREVIEW} from '@native/data/previewMode';
import { fetch } from 'expo/fetch';
import type { AiStatus } from '@/lib/journal/ai-client';
import { accessToken, webOrigin } from '@native/lib/supabase';

/**
 * Muse for iPhone's side of Muse Web's /api/journal/ai: the same requests as lib/journal/ai-client.ts, authenticated
 * with the person's Supabase access token (verified by the server on every call) instead of a browser cookie.
 */
export class AiError extends Error { code: string; constructor(code: string, message: string) { super(message); this.code = code; } }
const off: AiStatus = { enabled: false, entitled: false, configured: false, provider: null, model: null, allowance: null };
const url = () => `${webOrigin}/api/journal/ai`;
async function headers(json = false): Promise<Record<string, string>> {
  const token = await accessToken();
  if (!token) throw new AiError('signed-out', 'Sign in again to use the journal AI.');
  return { Authorization: `Bearer ${token}`, ...(json ? { 'Content-Type': 'application/json' } : {}) };
}

export async function aiStatus(): Promise<AiStatus&{unavailable?:string}> {
  if(PREVIEW)return off;
  try { const r = await fetch(url(), { headers: await headers() }); if (!r.ok) return {...off,unavailable:r.status===401?'Sign in again to reconnect your companion.':'Companion settings could not load. Retry the connection.'}; return (await r.json()) as AiStatus; }
  catch { return {...off,unavailable:'Muse could not reach your companion settings. Retry the connection.'}; }
}

/** Streams one generation (newline-delimited JSON); resolves with the closing event. */
export async function aiStream<T = Record<string, unknown>>(body: Record<string, unknown>, onDelta: (text: string) => void): Promise<T> {
  let r: Response;
  try { r = await fetch(url(), { method: 'POST', headers: await headers(true), body: JSON.stringify(body) }) as unknown as Response; }
  catch (e) { if (e instanceof AiError) throw e; throw new AiError('offline', 'Muse couldn’t reach the journal AI. Your words are saved; try again.'); }
  if (!r.ok || !r.body) { const e = await r.json().catch(() => ({})) as { code?: string; error?: string }; throw new AiError(e.code ?? 'failed', e.error ?? 'The reply couldn’t start.'); }
  const reader = r.body.getReader(), decoder = new TextDecoder();
  let buffer = '', done: T | null = null;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    buffer += decoder.decode(value, { stream: true });
    let cut: number;
    while ((cut = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, cut).trim(); buffer = buffer.slice(cut + 1);
      if (!line) continue;
      const event = JSON.parse(line) as { t: string; d?: string; code?: string; error?: string };
      if (event.t === 'delta' && event.d) onDelta(event.d);
      else if (event.t === 'error') throw new AiError(event.code ?? 'failed', event.error ?? 'The reply couldn’t be finished.');
      else if (event.t === 'done') done = event as unknown as T;
    }
  }
  if (!done) throw new AiError('interrupted', 'The reply was interrupted. Your message is saved; try again.');
  return done;
}

export async function aiAction<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  let r: Response;
  try { r = await fetch(url(), { method: 'POST', headers: await headers(true), body: JSON.stringify(body) }) as unknown as Response; }
  catch (e) { if (e instanceof AiError) throw e; throw new AiError('offline', 'Muse couldn’t reach the journal AI.'); }
  const json = await r.json().catch(() => ({})) as { code?: string; error?: string };
  if (!r.ok) throw new AiError(json.code ?? 'failed', json.error ?? 'That didn’t work.');
  return json as T;
}
