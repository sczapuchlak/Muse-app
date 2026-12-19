import { useEffect, useSyncExternalStore } from 'react';
import { AstrologyStore, type AstrologyCommand } from '@/lib/astrology/store';
import { emptyAstrology, type AstrologySnapshot, type BirthPlace, type BirthProfile, type ComparisonProfile, type NatalChart } from '@/lib/astrology/models';
import { forecastRange, type ForecastRequest, type HoroscopeResult } from '@/lib/astrology/forecast';
import { forecastPreview, parseForecastContent } from '@/lib/astrology/forecast-content';
import type { CosmicEvent } from '@/lib/astrology/calculations';
import { AccountStore, readAccount, writePreferences, type AccountData } from '@/lib/data/account';
import { PREVIEW } from '@native/data/preview';
import { supabase, webAuthHeaders, webOrigin } from '@native/lib/supabase';
import fixture from './preview.json';

/**
 * The Observatory's private records (components/astrology/AstrologyData): the web's own AstrologyStore, talking to
 * the same /api/astrology routes, signed by webAuthHeaders (lib/supabase.ts). Charts, calendar events and
 * birthplace search are calculated on the server exactly as on the web (astronomy-engine is not bundled here).
 * Preview (EXPO_PUBLIC_MUSE_PREVIEW=1) keeps a calculated sample chart and every write in memory.
 */
async function authHeaders(json = false): Promise<Record<string, string>> {
  return (PREVIEW ? null : await webAuthHeaders(json)) ?? (json ? { 'Content-Type': 'application/json' } : {});
}
/** The website's JSON, or an error that says what came back instead (a status, or a sign-in page). */
async function json(response: Response): Promise<Record<string, unknown> & { error?: string }> {
  const text = await response.text();
  try { return JSON.parse(text); } catch { throw Error(`Muse’s server answered ${response.status}${/<html/i.test(text) ? ' with a page instead of data (sign-in?)' : ''}.`); }
}
async function snapshotFrom(response: Response) {
  const payload = await json(response) as { error?: string; snapshot?: AstrologySnapshot };
  if (!response.ok || !payload.snapshot) throw Error(payload.error ?? 'Your private Observatory is unavailable.');
  return payload.snapshot as AstrologySnapshot;
}
export async function astrologyPost<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${webOrigin}${path}`, { method: 'POST', credentials: 'omit', headers: await authHeaders(true), body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error ?? 'That could not load. Please try again.');
  return data as T;
}

const preview = fixture as unknown as { profile: BirthProfile; chart: NatalChart; months: Record<string, CosmicEvent[]> };
let previewRecords: AstrologySnapshot = (() => {
  const now = new Date().toISOString(), day = now.slice(0, 10);
  return {
    profile: { id: 'p0000000-0000-4000-8000-000000000001', payload: preview.profile, revision: 1 },
    chart: { id: 'c0000000-0000-4000-8000-000000000001', payload: preview.chart, profile_revision: 1 },
    journal: [
      { id: 'j0000000-0000-4000-8000-000000000001', user_id: 'preview', date: day, time_zone: 'America/New_York', title: 'The Moon in my seventh house', text: 'Reading about this placement made the last month make more sense. I keep choosing people who feel like weather.', reference: { type: 'placement', id: 'c0000000-0000-4000-8000-000000000001/Moon', title: 'Moon · Sagittarius' }, revision: 1, created_at: now, updated_at: now },
      { id: 'j0000000-0000-4000-8000-000000000002', user_id: 'preview', date: day, time_zone: 'America/New_York', title: '', text: 'A quiet full moon. I want to remember how still the street was.', reference: { type: 'library', id: 'concept-lunar-phases', title: 'Lunar Phases' }, revision: 1, created_at: now, updated_at: now },
    ],
    activity: [{ user_id: 'preview', kind: 'library-viewed', reference_id: 'sign-libra', date: day, time_zone: 'America/New_York', created_at: now }],
  };
})();
async function previewWrite(command: AstrologyCommand): Promise<AstrologySnapshot> {
  const r = command.record as Record<string, unknown>, now = new Date().toISOString(), next = structuredClone(previewRecords);
  switch (command.operation) {
    case 'journal-save': {
      const prior = next.journal.find((e) => e.id === r.id);
      const entry = { ...(prior ?? { user_id: 'preview', created_at: now, revision: 0 }), ...(r as object), updated_at: now, revision: (prior?.revision ?? 0) + 1 } as AstrologySnapshot['journal'][number];
      next.journal = [entry, ...next.journal.filter((e) => e.id !== r.id)]; break;
    }
    case 'journal-delete': next.journal = next.journal.filter((e) => e.id !== r.id); break;
    case 'profile-save': next.profile = { id: next.profile?.id ?? 'p0000000-0000-4000-8000-000000000001', payload: r.profile as BirthProfile, revision: (next.profile?.revision ?? 0) + 1 }; next.chart = { id: 'c0000000-0000-4000-8000-000000000001', payload: preview.chart, profile_revision: next.profile.revision }; break;
    case 'profile-delete': next.profile = null; next.chart = null; break;
    case 'chart-delete': next.chart = null; break;
    case 'history-clear': next.activity = []; break;
    case 'activity': next.activity = [{ user_id: 'preview', kind: r.kind as never, reference_id: String(r.reference_id), date: now.slice(0, 10), time_zone: 'America/New_York', created_at: now }, ...next.activity]; break;
  }
  previewRecords = next; return next;
}

let store: AstrologyStore | null = null;
export function astrologyStore() {
  store ??= new AstrologyStore(PREVIEW
    ? { read: async () => previewRecords, write: previewWrite }
    : {
      read: async () => snapshotFrom(await fetch(`${webOrigin}/api/astrology/records`, { credentials: 'omit', headers: await authHeaders() })),
      write: async (command) => snapshotFrom(await fetch(`${webOrigin}/api/astrology/records`, { method: 'POST', credentials: 'omit', headers: await authHeaders(true), body: JSON.stringify(command) })),
    });
  return store;
}
/** useAstrologyData(): the store plus its live snapshot; loads on first use. */
export function useAstrologyData() {
  const s = astrologyStore();
  const snapshot = useSyncExternalStore(s.subscribe, s.getSnapshot, s.getSnapshot);
  useEffect(() => { void s.load(); }, [s]);
  return { store: s, ...snapshot };
}
export const emptyRecords = emptyAstrology;

/** observatoryForecasts.request: the CosmyDay overview reading for a sign and period, through Muse's forecast route. */
export async function requestForecast(query: ForecastRequest): Promise<HoroscopeResult> {
  if (query.category !== 'overview') return { status: 'unavailable', reason: 'unsupported', message: 'This source offers overview forecasts only.' };
  if (PREVIEW) return previewForecast(query);
  try {
    const params = new URLSearchParams(query as unknown as Record<string, string>);
    const response = await fetch(`${webOrigin}/api/astrology/forecast?${params}`, { credentials: 'omit', headers: await authHeaders() });
    return await json(response) as unknown as HoroscopeResult;
  } catch (e) { return { status: 'error', code: 'provider', message: `The forecast could not load. ${e instanceof Error ? e.message : ''}`.trim() }; }
}
/** Preview-only sample reading in CosmyDay's editorial shape (never shown outside development preview). */
function previewForecast(query: ForecastRequest): HoroscopeResult {
  const text = `✨ Sample reading · development preview\n\n🌙 Overview: A slower rhythm suits you now. Something you set aside returns with a clearer shape, and the people around you are more ready to listen than you expect.\n\n💼 Work & goals: Finish one thing completely before opening the next. A small, tidy ending clears more room than a bold new start.\n\n💗 Love & connection: Say the simple version of what you mean. Warmth lands best when it isn't dressed up.\n\n⚡ Energy & mood: Rest is part of the work this ${query.period === 'daily' ? 'day' : query.period === 'weekly' ? 'week' : 'month'}. Notice what restores you rather than what distracts you.`;
  const sections = parseForecastContent(text), range = forecastRange(query.date, query.period);
  return { status: 'ready', cached: false, stale: false, forecast: { provider: 'cosmyday', sign: query.sign, category: query.category, period: query.period, range, timeZone: query.timeZone, language: 'en', preview: forecastPreview(sections), text, sections, closing: 'Let the sky be a mirror, not a map.', keyDates: query.period === 'daily' ? [] : [{ date: range.start, title: 'A gentle beginning', description: 'A good moment to name what you want this period to hold.' }], attribution: 'CosmyDay', sourceUrl: 'https://cosmyday.com', retrievedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3600e3).toISOString(), snapshot: 'text' } };
}
/** POST /api/astrology/calendar: lunar phases and seasonal turnings for a month, in the profile's timezone. */
export async function calendarEvents(month: string): Promise<CosmicEvent[]> {
  if (PREVIEW) return preview.months[month] ?? [];
  return (await astrologyPost<{ events: CosmicEvent[] }>('/api/astrology/calendar', { month })).events;
}
export async function searchPlaces(query: string): Promise<BirthPlace[]> {
  if (PREVIEW) return [{ id: 'preview-lisbon', name: 'Lisbon, Lisbon, Portugal', latitude: 38.71667, longitude: -9.13333, timeZone: 'Europe/Lisbon' }, { id: 'preview-paris', name: 'Paris, Île-de-France, France', latitude: 48.85341, longitude: 2.3488, timeZone: 'Europe/Paris' }].filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase().split(' ')[0] ?? ''));
  return (await astrologyPost<{ places: BirthPlace[] }>('/api/astrology/places', { query })).places;
}
export const previewChart = () => preview.chart;

/**
 * Account preferences (components/AccountPreferences): the zodiac sign, default forecast period and category, and the
 * Daily Edit forecast switch live on the profile, saved through the web's own AccountStore command lane.
 */
let previewAccount: AccountData | null = null;
let account: AccountStore | null = null;
export function accountStore() {
  account ??= new AccountStore(PREVIEW
    ? {
      read: async () => (previewAccount ??= { email: 'preview@muse.local', profile: { id: 'preview', revision: 1, time_zone: 'America/New_York', zodiac_sign: 'libra', default_forecast_period: 'daily', default_forecast_category: 'overview', daily_forecast_category: 'overview', cosmic_enabled: true } as unknown as AccountData['profile'] }),
      write: async (revision, _id, patch) => { const p = previewAccount!.profile; if (p.revision !== revision) throw Error('This preference changed elsewhere.'); previewAccount = { ...previewAccount!, profile: { ...p, ...patch, revision: p.revision + 1 } as AccountData['profile'] }; return p.revision + 1; },
    }
    : { read: () => readAccount(supabase() as never), write: (v, id, patch) => writePreferences(supabase() as never, v, id, patch) });
  return account;
}
export function useAccountPreferences() {
  const s = accountStore();
  const status = useSyncExternalStore(s.subscribe, s.getSnapshot, s.getSnapshot);
  useEffect(() => { void s.load(); }, [s]);
  return { store: s, status };
}

/** POST /api/astrology/charts: temporary natal, synastry, composite and transit calculations (never stored). */
export async function calculateChart<T>(body: { kind: string; one: BirthProfile; two?: BirthProfile; selectedAt?: string }): Promise<T> {
  if (PREVIEW) { if (body.kind === 'natal') return { kind: 'natal', chart: preview.chart } as T; throw Error('Synastry, composite and transit charts are calculated by the Muse server, which development preview does not reach.'); }
  return (await astrologyPost<{ result: T }>('/api/astrology/charts', body)).result;
}
let previewComparisons: ComparisonProfile[] = [];
/** /api/astrology/comparisons: private saved birth details for the chart tools. */
export async function comparisonProfiles(): Promise<ComparisonProfile[]> {
  if (PREVIEW) return previewComparisons;
  const response = await fetch(`${webOrigin}/api/astrology/comparisons`, { credentials: 'omit', headers: await authHeaders() }), payload = await response.json();
  if (!response.ok) throw Error(payload.error ?? 'Saved profiles could not load.');
  return payload.profiles as ComparisonProfile[];
}
export async function saveComparison(body: { id: string; name: string; profile: BirthProfile; expectedRevision: number }): Promise<ComparisonProfile> {
  if (PREVIEW) { const now = new Date().toISOString(), prior = previewComparisons.find((p) => p.id === body.id); const profile = { id: body.id, name: body.name, payload: body.profile, revision: (prior?.revision ?? 0) + 1, created_at: prior?.created_at ?? now, updated_at: now }; previewComparisons = [...previewComparisons.filter((p) => p.id !== body.id), profile]; return profile; }
  return (await astrologyPost<{ profile: ComparisonProfile }>('/api/astrology/comparisons', body)).profile;
}
export async function deleteComparison(profile: ComparisonProfile) {
  if (PREVIEW) { previewComparisons = previewComparisons.filter((p) => p.id !== profile.id); return; }
  const response = await fetch(`${webOrigin}/api/astrology/comparisons`, { method: 'DELETE', credentials: 'omit', headers: await authHeaders(true), body: JSON.stringify({ id: profile.id, expectedRevision: profile.revision, confirmation: 'DELETE' }) }), payload = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(payload.error ?? 'Profile could not be deleted.');
}
