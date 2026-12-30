import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { allDestinations, type NavItem } from '@/lib/navigation';
import { hiddenNavIds } from '@/lib/module-visibility';

/**
 * Her Dec 18 navigation rules (iPhone only, kept on this device):
 * - The bar has three places you choose, then More. Default: Today, Rituals, Journal (Planner moves into Everyday).
 * - Anything not on the bar lives in its own More section (Everyday, Life, Whimsy, Tools); sections never change.
 * - Any module can be switched off. That only hides it from the bar and More; nothing is deleted.
 * Today, Settings and My Profile can't be switched off, so there is always a way back.
 */
export type NavPrefs = { bar: [string, string, string]; off: string[] };
const KEY = 'muse.nav.v1';
export const DEFAULT_BAR: NavPrefs['bar'] = ['daily', 'rituals', 'journal'];
export const ALWAYS_ON = new Set(['daily', 'settings', 'profile']);

/** Route name inside the (tabs) shell for each destination this app can open. */
export const routeName: Record<string, string> = {
  daily: 'index', planner: 'planner', journal: 'journal', rituals: 'rituals', nourish: 'wellness', insights: 'insights',
  envision: 'envision', money: 'money', spaces: 'spaces', notes: 'mindspace', collections: 'books', astrology: 'observatory', tarot: 'tarot',
  dreams: 'dreams', stream: 'stream', profile: 'profile', appearance: 'appearance', settings: 'settings',
};
/** Destinations that can sit on the bar: native screens that aren't app chrome (Settings, Appearance). */
export const barChoices: NavItem[] = allDestinations.filter((d) => routeName[d.id] && !hiddenNavIds.has(d.id) && d.id !== 'settings' && d.id !== 'appearance');
export const barLabel = (d: NavItem) => (d.id === 'daily' ? 'Today' : d.label);

let prefs: NavPrefs = { bar: DEFAULT_BAR, off: [] };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const valid = (p: unknown): p is NavPrefs => !!p && typeof p === 'object' && Array.isArray((p as NavPrefs).bar) && (p as NavPrefs).bar.length === 3
  && (p as NavPrefs).bar.every((id) => typeof id === 'string') && new Set((p as NavPrefs).bar).size === 3 && Array.isArray((p as NavPrefs).off);
/**
 * A saved bar can name a module that has since been hidden app-wide (Stream, 2026-12-29). Swap just that place for
 * the first default (then any choice) not already on the bar, so the rest of her bar and her switched-off modules
 * survive; before this, one hidden id failed validation and reset everything to defaults.
 */
export function repairBar(bar: NavPrefs['bar']): NavPrefs['bar'] {
  const ok = (id: string) => barChoices.some((d) => d.id === id);
  const spare = [...DEFAULT_BAR, ...barChoices.map((d) => d.id)].filter((id, i, all) => all.indexOf(id) === i && !bar.includes(id));
  return bar.map((id) => (ok(id) ? id : spare.shift()!)) as NavPrefs['bar'];
}
void AsyncStorage.getItem(KEY).then((raw) => { try { const p = raw ? JSON.parse(raw) : null; if (valid(p)) { const bar = repairBar(p.bar); prefs = { bar, off: p.off.filter((id) => !ALWAYS_ON.has(id) && !bar.includes(id)) }; emit(); } } catch { /* keep defaults */ } });
function save(next: NavPrefs) { prefs = next; emit(); void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined); }

export function useNavPrefs() { return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => prefs, () => prefs); }

/** Put `id` in bar place `slot`; if it was already in another place the two swap, so the bar never repeats. */
export function setBarSlot(slot: 0 | 1 | 2, id: string) {
  const bar = [...prefs.bar] as NavPrefs['bar'], from = bar.indexOf(id);
  if (from === slot) return;
  if (from >= 0) bar[from] = bar[slot]; bar[slot] = id;
  save({ bar, off: prefs.off.filter((x) => x !== id) });
}
/** Show or hide a module. A module on the bar stays on (move it off the bar first). */
export function setModuleOn(id: string, on: boolean) {
  if (ALWAYS_ON.has(id) || (!on && prefs.bar.includes(id))) return;
  save({ bar: prefs.bar, off: on ? prefs.off.filter((x) => x !== id) : [...new Set([...prefs.off, id])] });
}
export function resetNavPrefs() { save({ bar: DEFAULT_BAR, off: [] }); }

/** What More lists: everything not on the bar, not switched off and not hidden app-wide, in the web's order. */
export function useMoreDestinations() {
  const p = useNavPrefs();
  return allDestinations.filter((d) => !p.bar.includes(d.id) && !p.off.includes(d.id) && !hiddenNavIds.has(d.id));
}
