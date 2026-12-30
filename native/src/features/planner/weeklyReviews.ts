import { weeksOf, reviewWithNote, type WeeklyNote } from '@/lib/reflections/weekly-notes';
import { readWeeklyReviews, saveWeeklyNote, type Review } from '@/lib/reflections/persistence';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { previewReview } from './pages/preview-data';

/** The weekly Reflection, for the places that show it (Reflections, and Spaces' Weekly highlights). Preview keeps writes in memory. */
export const previewReviews = new Map<string, Review | null>();
const previewWeek = (start: string) => previewReviews.has(`week/${start}`) ? previewReviews.get(`week/${start}`)! : previewReview('week', start);
export const readWeeks = async (year: number): Promise<Review[]> => PREVIEW ? weeksOf(year).map(previewWeek).filter((r): r is Review => !!r).reverse() : readWeeklyReviews(supabase(), year);
export async function writeWeek(start: string, patch: Partial<WeeklyNote>): Promise<Review> {
  if (!PREVIEW) return saveWeeklyNote(supabase(), start, patch);
  const r = reviewWithNote(previewWeek(start), start, patch), out = { ...r, revision: r.revision + 1 };
  previewReviews.set(`week/${start}`, out); return out;
}
