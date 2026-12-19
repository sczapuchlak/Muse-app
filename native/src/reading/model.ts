import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { ReadingTimer } from '@/lib/whimsy/books';
import { bookPosition, featuredReadingBook, timerSeconds } from '@/lib/whimsy/books';
import { streakDetail } from '@/lib/whimsy/reading-streak';
import { todayInTimeZone } from '@/lib/dates';
import { sessionSeconds } from '@/lib/whimsy/reading-stats';

/** Display-only, bounded public book metadata. Never pass domain records to WidgetKit. */
export type ReadingSnapshot = {
  /** Home Screen widget look: Muse's dark card by default, or light, or following the phone. */
  appearance?: 'dark' | 'light' | 'system';
  bookId: string; title: string; author: string; cover: string; audiobook: boolean;
  page: number; total: number | null; percent: number | null; streak: number;
  week: { label: string; read: boolean; today: boolean }[];
  url: string; action: string; empty: boolean;
  /** "Started Dec 14" and "3h 5m read"; empty when unknown. */
  started: string; readTime: string;
};
export type ReadingActivitySnapshot = ReadingSnapshot & {
  sessionId: string; phase: string; elapsed: number; origin: number; pausedClock: string;
};
export const cleanText = (s: string | undefined, max = 140) => (s ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, max);
export const emptySnapshot = (scheme = 'muse'): ReadingSnapshot => ({
  bookId: '', title: 'Your next chapter', author: 'Choose a current read in Books', cover: '', audiobook: false,
  page: 0, total: null, percent: null, streak: 0, week: [], url: `${scheme}:///books`, action: 'Open Books', empty: true, started: '', readTime: '',
});
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const startedLabel = (date: string | undefined) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? ''); return m ? `Started ${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}` : ''; };
export function readTimeLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return '';
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return `${h ? `${h}h ` : ''}${h && !m ? '' : `${m}m `}read`.replace('  ', ' ');
}
export function readingURL(scheme: string, bookId: string, mode: 'continue' | 'open', sessionId?: string) {
  return `${scheme}:///reading/${encodeURIComponent(bookId)}?mode=${mode}${sessionId ? `&session=${encodeURIComponent(sessionId)}` : ''}`;
}
/**
 * The widget's book, one rule (Stephanie, 2026-12-18): the book being timed; else the book you most recently read;
 * else the Bookshelf card's book (its featured pick, or the first current read). `preferred` is the Bookshelf pick.
 */
export function chooseReadingBook(books: readonly Book[], sessions: readonly ReadingSession[], timer: ReadingTimer | null, preferred: string | null) {
  const active = timer && books.find(b => b.id === timer.bookId && !b.archivedAt);
  if (active) return active;
  const eligible = books.filter(b => b.status === 'reading' && !b.archivedAt);
  const when = (s: ReadingSession) => `${s.date}|${s.activeSegments.at(-1)?.end ?? s.positionRecordedAt ?? s.createdAt}`;
  let latest: { book: Book; key: string } | null = null;
  for (const s of sessions) {
    const book = eligible.find(b => b.id === s.bookId);
    if (book && (!latest || when(s) > latest.key)) latest = { book, key: when(s) };
  }
  return latest?.book ?? featuredReadingBook(books, preferred);
}
export function readingSnapshot(books: readonly Book[], sessions: ReadingSession[], timer: ReadingTimer | null, preferred: string | null, today: string, scheme: string): ReadingSnapshot {
  const b = chooseReadingBook(books, sessions, timer, preferred);
  if (!b) return emptySnapshot(scheme);
  const detail = streakDetail(sessions, today);
  const total = b.totalPages && Number.isFinite(b.totalPages) && b.totalPages > 0 ? b.totalPages : null;
  const raw = bookPosition(b, sessions);
  const page = Math.max(0, Math.min(total ?? Infinity, Number.isFinite(raw) ? raw : 0));
  return { bookId: b.id, title: cleanText(b.title), author: cleanText(b.author, 100), cover: '', audiobook: b.format === 'audiobook',
    page, total, percent: total ? Math.round(page / total * 100) : null, streak: detail.current,
    week: detail.week.map(d => ({ label: new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`)), read: d.read, today: d.today })),
    url: readingURL(scheme, b.id, 'continue'), action: timer ? 'Continue sitting' : b.format === 'audiobook' ? 'Continue listening' : 'Continue reading', empty: false,
    started: startedLabel(b.startedOn), readTime: readTimeLabel(sessions.filter(s => s.bookId === b.id).reduce((n, s) => n + sessionSeconds(s), 0)) };
}
export function activitySnapshot(snapshot: ReadingSnapshot, timer: ReadingTimer, now: number, scheme: string): ReadingActivitySnapshot {
  const elapsed = Math.max(0, Math.floor(timerSeconds(timer, now)));
  const h = Math.floor(elapsed / 3600), m = Math.floor(elapsed / 60) % 60, s = elapsed % 60;
  return { ...snapshot, sessionId: timer.sessionId, phase: timer.phase, elapsed, origin: now - elapsed * 1000,
    pausedClock: `${h ? `${h}:` : ''}${h ? String(m).padStart(2,'0') : m}:${String(s).padStart(2,'0')}`,
    url: readingURL(scheme, timer.bookId, 'open', timer.sessionId) };
}
/** Calendar boundaries in the profile zone, including DST; no daily background JS. */
export function nextReadingMidnight(timeZone: string, now: number) {
  const today = todayInTimeZone(timeZone, new Date(now));
  let lo = now, hi = now + 27 * 3600_000;
  while (hi - lo > 1000) { const mid = Math.floor((lo + hi) / 2); if (todayInTimeZone(timeZone, new Date(mid)) === today) lo = mid; else hi = mid; }
  return Math.ceil(hi / 1000) * 1000;
}
export function launchDecision(book: Book | undefined, timer: ReadingTimer | null, mode: string, expectedSession?: string) {
  // Any existing sitting wins, including one for another title; it is never replaced by a widget tap.
  if (timer) return { kind: 'open' as const, bookId: timer.bookId };
  if (!book || book.archivedAt) return { kind: 'empty' as const };
  if (mode !== 'continue' || expectedSession || book.status !== 'reading') return { kind: 'open' as const, bookId: book.id };
  return { kind: 'start' as const, bookId: book.id };
}
