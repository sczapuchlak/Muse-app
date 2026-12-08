import type { Chapter, Collection, Experience, Module } from '@/lib/inner-compass/stories';
import type { StoriesState } from './store';

/** Preview-only Chapters and Experiences (EXPO_PUBLIC_MUSE_PREVIEW=1): one season being lived, one closed, a few moments kept. */
export function previewStories(): Partial<StoriesState> {
  const t = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
  const day = (days: number) => t(days).slice(0, 10);
  const ch = (id: string, x: Partial<Chapter>): Chapter => ({ id, title: '', subtitle: '', word: '', meaning: '', startsOn: null, endsOn: null, cover: { preset: 'nocturne' }, isPrimary: false, showOnDaily: false, closing: {},
    closedAt: null, archivedAt: null, carriedFrom: null, carriedFromTitle: null, revision: 1, createdAt: t(200), updatedAt: t(2), ...x });
  const ex = (id: string, x: Partial<Experience>): Experience => ({ id, title: '', happenedOn: null, description: '', location: '', people: '', theme: '', tags: [], cover: { preset: 'dawn' }, photos: [], event: null, archivedAt: null, revision: 1, createdAt: t(40), updatedAt: t(2), ...x });
  const chapters: Chapter[] = [
    ch('ch1', { title: 'The Season of Becoming', subtitle: 'Learning to take up room', word: 'Courage', meaning: 'A year of saying yes to the things that scare me a little, and no to the things that shrink me.', startsOn: day(150), cover: { preset: 'nocturne' }, isPrimary: true, showOnDaily: true }),
    ch('ch2', { title: 'Coastal Year', word: 'Ease', startsOn: day(620), endsOn: day(260), cover: { preset: 'aurora' }, closedAt: t(258), closing: { learned: 'That rest is not a reward. It is part of the work.', carrying: 'Morning walks by the water, wherever I live.' } }),
    ch('ch3', { title: 'Summer of Saying Yes', startsOn: day(-20), endsOn: day(-110), cover: { preset: 'dawn' } }),
  ];
  const experiences: Experience[] = [
    ex('e1', { title: 'First pottery class', happenedOn: day(12), location: 'Clay Studio', people: 'Maya', theme: 'Creativity', tags: ['firsts', 'making'], cover: { preset: 'bloom' }, description: 'My bowl collapsed twice and I laughed both times.' }),
    ex('e2', { title: 'Full moon circle', happenedOn: day(30), location: 'The garden', tags: ['ritual'], cover: { preset: 'eclipse', board: { id: 'vb000001-0000-4000-8000-000000000001', label: 'My 2027 Vision' } } }),
    ex('e3', { title: 'Long talk with Dad', happenedOn: day(55), tags: ['family'], cover: { preset: 'atlas' } }),
    ex('e4', { title: 'An ordinary Sunday afternoon', happenedOn: day(70), cover: { preset: 'dawn' } }),
  ];
  const collections: Collection[] = [{ id: 'k1', name: 'Creative Adventures', description: 'Things I made, and tried to make.', cover: { preset: 'bloom' }, sort: 'chronological', revision: 1, createdAt: t(80), updatedAt: t(5) }];
  const mod = (id: string, type: Module['type'], position: number, content: Module['content'], width?: Module['width']): Module => ({ id, owner: { kind: 'chapter', id: 'ch1' }, type, position, title: '', collapsed: false, content, revision: 1, updatedAt: t(3), width });
  const modules: Module[] = [
    mod('m1', 'words', 0, { items: [{ id: 'w1', word: 'Courage', definition: 'Doing it with shaking hands.', primary: true }, { id: 'w2', word: 'Room' }] }),
    mod('m2', 'mantras', 1, { items: [{ id: 'mt1', text: 'I am allowed to take up room.', kind: 'mantra', featured: true }, { id: 'mt2', text: 'Not all who wander are lost.', kind: 'quote', attribution: 'J.R.R. Tolkien' }] }, 'half'),
    mod('m3', 'intentions', 2, { items: [{ id: 'i1', text: 'I want to approach uncertainty with curiosity.' }, { id: 'i2', text: 'I want to rest before I am empty.' }, { id: 'i3', text: 'I want to make something with my hands every week.' }] }, 'half'),
    mod('m4', 'embrace', 3, { embracing: [{ id: 'em1', text: 'Beginner’s mind' }, { id: 'em2', text: 'Asking for help' }], releasing: [{ id: 'r1', text: 'Being the reliable one, always', description: 'I can be reliable and still say no.' }] }),
    mod('m5', 'experiences', 4, {}),
    mod('m6', 'notes', 5, { text: { type: 'doc', content: [{ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Things I noticed' }] }, { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mornings are mine.' }] }] }, { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Fear is loud and usually wrong.' }] }] }] }] } }),
    { ...mod('m7', 'materials', 0, { items: [{ id: 'mat1', name: 'Rose quartz', refKey: 'rose-quartz', category: 'stone', meaning: 'Softness I am practising.' }, { id: 'mat2', name: 'Rosemary', category: 'botanical' }] }), owner: { kind: 'experience', id: 'e2' } },
  ];
  return {
    chapters, experiences, collections, modules,
    chapterExperiences: [{ a: 'ch1', b: 'e1', position: 0 }, { a: 'ch1', b: 'e2', position: 1 }, { a: 'ch1', b: 'e3', position: 2 }],
    collectionExperiences: [{ a: 'k1', b: 'e1', position: 0 }],
    areas: [{ areaId: 'la3', chapterId: 'ch1', experienceId: null }],
  };
}
