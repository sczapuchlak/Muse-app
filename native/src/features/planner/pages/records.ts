import { shiftDate } from '@/lib/dates';
import { intentionRange, type IntentionPeriod } from '@/lib/intentions/periods';
import { newSection, type IntentionSection } from '@/lib/intentions/model';
import { deleteIntentions, readIntentionPages, readIntentions, saveIntentions, type IntentionPage } from '@/lib/intentions/persistence';
import { newModule, type ReflectionModule, type ReflectionPeriod } from '@/lib/reflections/model';
import { readReview, readReviews, saveReview, type Review } from '@/lib/reflections/persistence';
import type { RatingRow } from '@/lib/reflections/level10';
import { PREVIEW } from '@native/data/preview';
import { sampleMode } from '@native/data/previewMode';
import { supabase } from '@native/lib/supabase';
import { previewReviews } from '../weeklyReviews';
import { previewAreas, previewIntentions, previewReview } from './preview-data';

/**
 * Intentions and Reflections as saved, for their own pages and for Life Atlas (Overview, Your Story, history). The web's
 * persistence modules do the work; preview mode keeps every write in memory beside a small sample year.
 */
type Span = { from: string; to: string };
const pagesMem = new Map<string, IntentionPage | null>(), key = (p: string, s: string) => `${p}/${s}`;
let samples: { pages: IntentionPage[]; reviews: Review[] } | null = null;
function sampleYear() {
  if (samples) return samples;
  if (!PREVIEW || sampleMode === 'empty') return (samples = { pages: [], reviews: [] });
  const today = new Date().toISOString().slice(0, 10), ago = (n: number) => shiftDate(today, -n); let n = 0; const id = () => `sy${++n}`;
  const page = (period: IntentionPeriod, date: string, word: string, text = ''): IntentionPage => { const r = intentionRange(period, date), s = newSection('theme', id()); return { id: id(), period, start: r.start, end: r.end, sections: [{ ...s, content: { word, text } } as IntentionSection], revision: 1, updatedAt: `${r.start}T12:00:00Z` } as IntentionPage; };
  const review = (period: ReflectionPeriod, date: string, title: string, text: string): Review => { const r = intentionRange(period, date), m = newModule('writing', id()); return { id: id(), period, start: r.start, end: r.end, layout: 'little-moments', title, status: 'complete', modules: [{ ...m, content: { text } } as ReflectionModule], revision: 1 } as Review; };
  return (samples = {
    pages: [page('week', today, 'Make space for the things that matter'), page('quarter', today, 'Soft landings', 'Finish gently and leave room.'), page('year', today, 'The year of saying yes'), page('week', ago(14), 'Finish gently'), page('month', ago(35), 'Gather')],
    reviews: [review('week', ago(14), 'The week the lights went up', 'We finally hung the garland, and the whole apartment smelled like oranges.'), review('week', ago(21), '', 'Said no to one thing and it opened up the whole weekend.'), review('month', ago(35), 'A full table', 'Eleven people, two pies, one very happy dog.')],
  });
}
const within = (x: { start: string; end: string }, s?: Span) => !s || (x.end >= s.from && x.start <= s.to);
const seedPage = (p: IntentionPeriod, s: string) => previewIntentions(p, s) ?? sampleYear().pages.find((x) => x.period === p && x.start === s) ?? null;
const seedReview = (p: ReflectionPeriod, s: string) => previewReview(p, s) ?? sampleYear().reviews.find((x) => x.period === p && x.start === s) ?? null;

/** Lists wait for a save made as the last page closed, so Overview and history never show the words before it. */
let writing: Promise<unknown> = Promise.resolve();
const track = <T,>(work: Promise<T>) => { const done = work.catch(() => undefined); writing = Promise.all([writing, done]); return work; };
const settled = () => new Promise<void>((r) => setTimeout(r, 0)).then(() => writing);

export const intentionStore = {
  read: async (p: IntentionPeriod, s: string) => PREVIEW ? (pagesMem.has(key(p, s)) ? pagesMem.get(key(p, s))! : seedPage(p, s)) : readIntentions(supabase(), p, s),
  save: async (p: IntentionPage) => { if (!PREVIEW) return track(saveIntentions(supabase(), p)); const out = { ...p, revision: p.revision + 1 }; pagesMem.set(key(p.period, p.start), out); return out; },
  remove: async (p: IntentionPage) => { if (PREVIEW) { pagesMem.set(key(p.period, p.start), null); return; } await track(deleteIntentions(supabase(), p.id)); },
  list: async (span?: Span): Promise<IntentionPage[]> => {
    await settled(); if (!PREVIEW) return readIntentionPages(supabase(), span);
    const m = new Map<string, IntentionPage | null>(); for (const p of [previewIntentions('month', intentionRange('month', new Date().toISOString().slice(0, 10)).start), ...sampleYear().pages]) if (p) m.set(key(p.period, p.start), p);
    pagesMem.forEach((v, k) => m.set(k, v)); return [...m.values()].filter((p): p is IntentionPage => !!p && within(p, span)).sort((a, b) => b.start.localeCompare(a.start));
  },
};
export const reviewStore = {
  read: async (p: ReflectionPeriod, s: string) => PREVIEW ? (previewReviews.has(key(p, s)) ? previewReviews.get(key(p, s))! : seedReview(p, s)) : readReview(supabase(), p, s),
  save: async (r: Review) => { if (!PREVIEW) return track(saveReview(supabase(), r)); const out = { ...r, revision: r.revision + 1 }; previewReviews.set(key(r.period, r.start), out); return out; },
  list: async (span?: Span): Promise<Review[]> => {
    await settled(); if (!PREVIEW) return readReviews(supabase(), span);
    const today = new Date().toISOString().slice(0, 10), m = new Map<string, Review | null>();
    for (const r of [previewReview('week', intentionRange('week', today).start), previewReview('month', intentionRange('month', today).start), ...sampleYear().reviews]) if (r) m.set(key(r.period, r.start), r);
    previewReviews.forEach((v, k) => m.set(k, v)); return [...m.values()].filter((r): r is Review => !!r && within(r, span)).sort((a, b) => b.start.localeCompare(a.start));
  },
};
/** Preview only: a year of weekly ratings that climb a little, so Level 10's line has something to say. */
export function sampleRatings(year: number): RatingRow[] {
  if (sampleMode === 'empty') return []; const today = new Date().toISOString().slice(0, 10), out: RatingRow[] = [];
  for (let m = 1; m <= 12; m++) { const r = intentionRange('week', `${year}-${String(m).padStart(2, '0')}-12`); if (r.start > today) break; previewAreas().forEach((a, i) => out.push({ areaId: a.id, period: 'week', start: r.start, end: r.end, rating: Math.max(1, Math.min(10, Math.round(5 + m / 4 + 2 * Math.sin(m / 2 + i)))), note: '' } as unknown as RatingRow)); }
  return out;
}
