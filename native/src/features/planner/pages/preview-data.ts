import {sampleMode} from '@native/data/previewMode';
import { intentionRange, type IntentionPeriod } from '@/lib/intentions/periods';
import { seedSections, type IntentionSection } from '@/lib/intentions/model';
import type { IntentionPage } from '@/lib/intentions/persistence';
import { glanceRange } from '@/lib/insights/glance';
import { defaultLifeAreas, seedModules, type LifeArea, type LifeRating, type ModuleContent, type ReflectionModule, type ReflectionPeriod } from '@/lib/reflections/model';
import type { Review } from '@/lib/reflections/persistence';

/**
 * Development-only Intentions (EXPO_PUBLIC_MUSE_PREVIEW=1): this month's page is the template's seeded sections with
 * writing in them, so read-first mode, the theme word and priorities can be seen. Every other period starts blank.
 */
export function previewIntentions(period: IntentionPeriod, start: string): IntentionPage | null {
  if(sampleMode==='empty')return null;
  const today = new Date().toISOString().slice(0, 10);
  const range = intentionRange('month', today);
  if (period !== 'month' || start !== range.start) return null;
  let n = 0;
  const id = () => `pi${++n}`;
  const writing: Record<string, string> = {
    'My intention': 'To move slowly enough to notice the light, and bravely enough to finish what matters.',
  };
  const sections = seedSections('month', id).map((s): IntentionSection => {
    switch (s.type) {
      case 'theme': return { ...s, content: { word: 'Glow', text: 'Warmth over hurry. Candles, long dinners, early nights.' } } as IntentionSection;
      case 'writing': return { ...s, content: { ...(s.content as object), text: writing[s.title] ?? 'Write a letter a week, by hand.' } } as IntentionSection;
      case 'list': return { ...s, content: { ...(s.content as object), items: [{ id: id(), text: 'A pottery class' }, { id: id(), text: 'The new bakery on Elm' }] } } as IntentionSection;
      case 'priorities': return { ...s, content: { items: [{ id: id(), text: 'Finish the studio shelves' }, { id: id(), text: 'Sleep by 10:30 on weeknights' }, { id: id(), text: 'Plan the spring trip' }] } } as IntentionSection;
      case 'forward': return { ...s, content: { items: [{ id: id(), text: 'Winter market with Mia' }, { id: id(), text: 'The solstice dinner' }] } } as IntentionSection;
      default: return s;
    }
  });
  return { id: 'preview-intentions-month', period, start: range.start, end: range.end, sections, revision: 1, updatedAt: new Date().toISOString() };
}

// ---------- Reflections ----------

export const previewAreas = (): LifeArea[] => defaultLifeAreas.map((a, i) => ({ id: `area${i}`, label: a.label, color: a.color, position: i, archived: false, revision: 1 }));
/** This week and this month come with ratings; other periods start unrated. */
export function previewRatings(period: ReflectionPeriod, start: string, areas: LifeArea[]): LifeRating[] {
  const today = new Date().toISOString().slice(0, 10);
  if (period === 'year' || start !== intentionRange(period, today).start) return [];
  const values = period === 'week' ? [7, 6, 5, 9, 8, 6, 7, 8, 5, 6] : [8, 7, 6, 8, 7, 7, 8, 6, 7, 5];
  return areas.map((a, i) => ({ id: `rt-${period}-${i}`, areaId: a.id, rating: values[i] ?? 6, note: i === 0 ? 'Three long walks and yoga twice.' : '', revision: 1 }));
}
/** This week is a filled "Little Moments" page; this month is a filled "Monthly Edit". */
export function previewReview(period: ReflectionPeriod, start: string): Review | null {
  if(sampleMode==='empty')return null;
  const today = new Date().toISOString().slice(0, 10), range = intentionRange(period, today);
  if (period === 'year' || start !== range.start) return null;
  let n = 0;
  const id = () => `pr${period}${++n}`;
  const fill = (m: ReflectionModule): ReflectionModule => {
    const set = <T extends keyof ModuleContent>(content: ModuleContent[T]) => ({ ...m, content }) as ReflectionModule;
    switch (m.type) {
      case 'memories': return set<'memories'>({ items: [
        { id: id(), title: 'Pancakes in the rain', text: 'We stayed in, made far too many pancakes and watched the storm roll over the hills.', date: range.start, caption: 'Sunday, slow.', photos: [] },
        { id: id(), title: 'The first snow', text: 'Walked home the long way just to hear it crunch.', caption: '', photos: [] }] });
      case 'highlights': return set<'highlights'>({ items: [{ id: id(), text: 'Shipped the studio shelves', kind: 'win' }, { id: id(), text: 'Ran 5k without stopping', kind: 'milestone' }, { id: id(), text: 'Called Grandma twice', kind: 'moment' }] });
      case 'guided': { const g = m.content as ModuleContent['guided']; const answers: Record<string, string[]> = { gratitude: ['Warm kitchens and long calls.', 'A body that carried me up the hill.'], lessons: ['Rest is part of the work.'], intentions: ['Fewer tabs, more pages.'] };
        return set<'guided'>({ ...g, entries: (answers[g.prompt] ?? ['A good, full week.']).map((text) => ({ id: id(), text })) }); }
      case 'music': return set<'music'>({ items: [{ id: id(), title: 'Golden Hour', artist: 'JVKE', note: 'Every single morning walk.' }, { id: id(), title: 'Cardigan', artist: 'Taylor Swift', note: '' }] });
      case 'books': return set<'books'>({ items: [{ id: id(), title: 'Tomorrow, and Tomorrow, and Tomorrow', author: 'Gabrielle Zevin', note: 'Stayed up far too late.', rating: 5 }, { id: id(), title: 'The Secret History', author: 'Donna Tartt', note: '', rating: 4 }] });
      case 'watching': return set<'watching'>({ items: [{ id: id(), title: 'The Bear', kind: 'show', note: 'Yes, chef.', rating: 5 }, { id: id(), title: 'Past Lives', kind: 'movie', note: '', rating: 4 }] });
      case 'favorites': return set<'favorites'>({ items: [{ id: id(), name: 'The bakery on Elm', category: 'Place', description: 'Cardamom buns, still warm.' }] });
      default: return m;
    }
  };
  const layout = period === 'week' ? 'little-moments' : 'monthly-edit';
  return { id: `preview-review-${period}`, period, start: range.start, end: range.end, layout, modules: seedModules(layout, id).map(fill), status: 'draft', title: period === 'week' ? 'Cozy and full' : '', revision: 1 };
}
