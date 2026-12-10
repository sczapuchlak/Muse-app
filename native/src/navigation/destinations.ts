import { allDestinations } from '@/lib/navigation';
import { hiddenNavIds } from '@/lib/module-visibility';

/**
 * Native routes for Muse's destinations. Labels, icons, groups and descriptions come from the web's
 * lib/navigation.ts so both apps name things the same way; hidden modules (lib/module-visibility.ts)
 * are left out exactly as on the web.
 */
export const primaryTabs = [
  { route: 'index', id: 'daily', label: 'Today', icon: 'home' },
  { route: 'planner', id: 'planner', label: 'Planner', icon: 'calendar' },
  { route: 'journal', id: 'journal', label: 'Journal', icon: 'journal' },
  { route: 'more', id: 'more', label: 'More', icon: 'more' },
] as const;

/** Native route for each web destination id; undefined = not yet ported (shown as "On the web"). */
export const nativeRoutes: Record<string, string | undefined> = {
  rituals: '/rituals',
  nourish: '/wellness',
  insights: '/insights',
  envision: '/envision',
  money: '/money',
  notes: '/mindspace',
  collections: '/books',
  tarot: '/tarot',
  dreams: '/dreams',
  astrology: '/observatory',
  stream: '/stream',
  profile: '/profile',
  /** Hidden (lib/module-visibility), so it is left out of More, but its links open natively. */
  'fortune-fun': '/side-quests',
  appearance: '/appearance',
  settings: '/settings',
};

const primary = new Set(['daily', 'planner', 'journal']);
export const moreDestinations = allDestinations
  .filter((d) => !primary.has(d.id) && !hiddenNavIds.has(d.id))
  .map((d) => ({ ...d, route: nativeRoutes[d.id] }));
