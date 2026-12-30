import { envisionTabs, parseEnvisionTab, type EnvisionTab } from '@/lib/envision';

/**
 * Where Back goes inside Envision. Its sections share one route, so the tab shell's own history can't tell them apart:
 * without this, Back from Reflections left Envision for whatever tab came before it (Rituals, her Dec 30 report).
 */
export type EnvisionPlace = { view: EnvisionTab; period?: string; date?: string; /** Level 10 Insights was open over Life Atlas, on this year. */ insights?: number };
/** Moving on: remember where you were. A section appears once, so moving to and fro never builds a long way back. */
export const remember = (trail: EnvisionPlace[], from: EnvisionPlace, to: EnvisionTab): EnvisionPlace[] => (from.view === to ? trail : [...trail.filter((p) => p.view !== from.view && p.view !== to), from]);
/** The place a link names, or null when it isn't an Envision link. No view means Life Atlas, as on the web. */
export function parseEnvisionHref(href: string): { view: EnvisionTab; params: Record<string, string> } | null {
  const m = /^\/envision(?:\?(.*))?$/.exec(href); if (!m) return null;
  const params: Record<string, string> = {};
  for (const part of (m[1] ?? '').split('&')) { if (!part) continue; const [k, v = ''] = part.split('='); params[decodeURIComponent(k!)] = decodeURIComponent(v); }
  return { view: parseEnvisionTab(params.view), params };
}
export const placeName = (p: EnvisionPlace) => (p.insights ? 'Level 10 Insights' : envisionTabs.find((t) => t.id === p.view)!.label);
