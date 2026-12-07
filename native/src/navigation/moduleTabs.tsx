import React from 'react';
import { router } from 'expo-router';
import { SubTabs } from '@native/components/SubTabs';

/**
 * Each module's subpages, labelled and ordered exactly as on Muse Web (lib/envision.ts, components/money/Money.tsx,
 * components/nourish/Nourish.tsx, components/rituals/Rituals.tsx, components/notes/Notes.tsx, Books section nav).
 * `route` is where that subpage lives natively; tabs switch in place (router.replace) so Back leaves the module.
 */
export const moduleTabs = {
  rituals: [{ id: 'rituals', label: 'Rituals', route: '/rituals' }, { id: 'routines', label: 'Routines', route: '/routines' }],
  wellness: [{ id: 'mood', label: 'Mood', route: '/mood' }, { id: 'goals', label: 'Goals', route: '/wellness?tab=goals' }, { id: 'plan', label: 'Meals', route: '/wellness?tab=plan' }, { id: 'grocery', label: 'Grocery List', route: '/wellness?tab=grocery' }],
  mindspace: [{ id: 'board', label: 'Sticky Board', route: '/mindspace/board' }, { id: 'spaces', label: 'Spaces', route: '/mindspace/spaces' }, { id: 'notes', label: 'Notes', route: '/mindspace' }],
  money: [{ id: 'overview', label: 'Overview' }, { id: 'paychecks', label: 'Paychecks' }, { id: 'spending', label: 'Spending' }, { id: 'recurring', label: 'Recurring' }, { id: 'cards', label: 'Cards' }, { id: 'categories', label: 'Categories' }],
  books: [{ id: 'home', label: 'Dashboard' }, { id: 'library', label: 'Library' }, { id: 'plan', label: 'Reading Plan' }, { id: 'atlas', label: 'Reading Atlas' }],
  envision: [{ id: 'aspirations', label: 'Life Atlas' }, { id: 'vision-boards', label: 'Visions' }, { id: 'bucket', label: 'Bucket List' }, { id: 'inner-compass', label: 'Inner Compass' }],
} as const;

type RouteTabs = readonly { id: string; label: string; route: string }[];
/** Tabs that move between sibling screens of one module. */
export function ModuleTabs({ tabs, current }: { tabs: RouteTabs; current: string }) {
  return <SubTabs value={current} tabs={tabs} onChange={(id) => { const t = tabs.find((x) => x.id === id); if (t) router.replace(t.route as never); }} />;
}
