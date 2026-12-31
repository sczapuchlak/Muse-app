import { atlasPages, envisionTabs, envisionView, type EnvisionTab } from '@/lib/envision';

/**
 * Where Back goes inside Life Atlas. Its sections share one route, so the tab shell's own history can't tell them apart:
 * without this, Back from Reflections left Life Atlas for whatever tab came before it (Rituals, her Dec 30 report).
 */
export type EnvisionPlace = { view: EnvisionTab; /** Overview's year. */ year?: string; /** A saved page was open, not its landing. */ entry?: string; period?: string; date?: string; /** Level 10 Insights was open over the page, on this year. */ insights?: number };
/** Moving on: remember where you were. A section appears once, so moving to and fro never builds a long way back. */
export const remember = (trail: EnvisionPlace[], from: EnvisionPlace, to: EnvisionTab): EnvisionPlace[] => (from.view === to ? trail : [...trail.filter((p) => p.view !== from.view && p.view !== to), from]);
/** The place a link names, or null when it isn't a Life Atlas link. No view means Overview (or Level 10 Life when it names an aspiration), as on the web. */
export function parseEnvisionHref(href: string): { view: EnvisionTab; params: Record<string, string> } | null {
  const m = /^\/envision(?:\?(.*))?$/.exec(href); if (!m) return null;
  const params: Record<string, string> = {};
  for (const part of (m[1] ?? '').split('&')) { if (!part) continue; const [k, v = ''] = part.split('='); params[decodeURIComponent(k!)] = decodeURIComponent(v); }
  return { view: envisionView(params.view, params.open), params };
}
export const placeName = (p: EnvisionPlace) => (p.insights ? 'Level 10 Insights' : [...envisionTabs, ...atlasPages].find((t) => t.id === p.view)!.label);
