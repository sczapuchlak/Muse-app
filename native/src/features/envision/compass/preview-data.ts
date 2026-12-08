import type { Category } from '@/lib/inner-compass/categories';
import type { Discovery, Reflection, Response, Version } from '@/lib/inner-compass/model';
import type { CompassState } from './store';

/** Preview-only Inner World (EXPO_PUBLIC_MUSE_PREVIEW=1): a lived-in portrait across the six collections. */
export function previewCompass(): Partial<CompassState> {
  const t = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
  const d = (id: string, category: Category, title: string, days: number, x: Partial<Discovery> = {}): Discovery => ({
    id, category, title, meaning: '', reflection: '', details: {}, tags: [], favorite: false, significanceDate: null, source: null, evolvedAt: null, archivedAt: null, revision: 1, createdAt: t(days), updatedAt: t(days), ...x });
  const discoveries: Discovery[] = [
    d('v1', 'values', 'Curiosity', 2, { meaning: 'Asking the second question, and the third.', favorite: true, details: { stance: 'core', why: 'A life without questions feels small.' }, tags: ['growth'] }),
    d('v2', 'values', 'Gentleness', 9, { meaning: 'Soft with people, firm with problems.', details: { stance: 'cultivating' } }),
    d('v3', 'values', 'Freedom', 30, { details: { stance: 'core' } }),
    d('c1', 'character', 'Generosity, even when life is difficult', 4, { meaning: 'I give the good chair, the last slice, the benefit of the doubt.', evolvedAt: t(1) }),
    d('c2', 'character', 'Steady in a storm', 18),
    d('b1', 'beliefs', 'People can change', 6, { details: { stance: 'core' }, meaning: 'I have watched it happen, in me most of all.' }),
    d('p1', 'philosophy', 'Leave every place a little kinder than you found it', 3, { favorite: true, details: { kind: 'principle' } }),
    d('p2', 'philosophy', 'The obstacle is the way', 21, { details: { kind: 'quote', attribution: 'Marcus Aurelius' } }),
    d('bo1', 'boundaries', 'No work email after 7pm', 12, { details: { area: 'work' } }),
    d('pa1', 'patterns', 'I overcommit when I feel unseen', 7, { meaning: 'Saying yes is how I ask to matter.', details: { kind: 'noticing' } }),
  ];
  const versions: Version[] = [{ id: 'ver1', discoveryId: 'c1', title: 'Generosity', meaning: 'Giving freely.', details: {}, nextTitle: 'Generosity, even when life is difficult', nextMeaning: 'I give the good chair, the last slice, the benefit of the doubt.', reason: 'It got tested this year and held.', reflection: '', evolvedOn: t(1).slice(0, 10), createdAt: t(1) }];
  const reflections: Reflection[] = [{ id: 'r1', discoveryId: 'v1', discoveryTitle: 'Curiosity', responseId: null, body: 'Took the long way home just to see the river. Small, but it counts.', feeling: 'light', writtenOn: t(2).slice(0, 10), revision: 1, createdAt: t(2), updatedAt: t(2) }];
  const responses: Response[] = [];
  return {
    discoveries, versions, reflections, responses, links: [{ a: 'p1', b: 'v2', createdAt: t(3) }], areaLinks: [],
    areas: [{ id: 'la1', label: 'Health & Fitness', color: '#22d3ee', position: 0 }, { id: 'la2', label: 'Friends', color: '#8b5cf6', position: 1 }, { id: 'la3', label: 'Personal Growth', color: '#ec4899', position: 2 }],
    manifesto: { title: 'My Manifesto', revision: 1, updatedAt: t(5), blocks: [
      { id: 'm1', kind: 'heading', text: 'What I value' },
      { id: 'm2', kind: 'line', text: 'I stay curious, even when certainty would be easier.', ref: { id: 'v1', category: 'values', label: 'Curiosity' } },
      { id: 'm3', kind: 'line', text: 'I leave every place a little kinder than I found it.' },
      { id: 'm4', kind: 'heading', text: 'Who I am becoming' },
      { id: 'm5', kind: 'line', text: 'Steady in a storm, soft with the people in it.' },
    ] },
    manifestoVersions: [],
  };
}
