// Development preview only (EXPO_PUBLIC_MUSE_PREVIEW=1): in-memory Books records so the native Books screens render
// without an account. Never used by a signed-in build.
import type { WhimsyRecords } from '@/lib/whimsy/persistence';
import type { Book, ReadingSession } from '@/lib/whimsy/models';

const own = (id: string, at = '2026-10-01T12:00:00.000Z') => ({ id, userId: 'preview', revision: 1, createdAt: at, updatedAt: at });
const book = (id: string, title: string, author: string, status: Book['status'], extra: Partial<Book> = {}): Book => ({ ...own(id), title, author, status, reviewEmojis: [], format: 'physical', ...extra });

export function previewBooks(today: string): WhimsyRecords {
  const books: Book[] = [
    book('b1', 'The Starless Sea', 'Erin Morgenstern', 'reading', { totalPages: 498, currentPage: 212, startedOn: '2026-11-20', genre: 'Fantasy, Literary', publisher: 'Doubleday', publishedDate: '2019-11-05', description: 'Zachary Ezra Rawlins is a graduate student in Vermont when he discovers a mysterious book hidden in the stacks.\n\nAs he reads, he is entranced by tales of lovelorn prisoners, key collectors, and nameless acolytes.', cycleId: 'c1' }),
    book('b2', 'Piranesi', 'Susanna Clarke', 'finished', { totalPages: 272, startedOn: '2026-09-02', finishedOn: '2026-09-10', rating: 5, favorite: true, genre: 'Fantasy', completions: [{ id: 'r2', startedOn: '2026-09-02', finishedOn: '2026-09-10', recordedAt: '2026-09-10T12:00:00.000Z', rating: 5, review: 'The Beauty of the House is immeasurable.', emojis: ['🌊', '🗿'] }] }),
    book('b3', 'Circe', 'Madeline Miller', 'planned', { totalPages: 393, genre: 'Mythology' }),
    book('b4', 'The Night Circus', 'Erin Morgenstern', 'paused', { totalPages: 387, currentPage: 140, startedOn: '2026-06-01', genre: 'Fantasy' }),
    book('b5', 'Babel', 'R. F. Kuang', 'dnf', { totalPages: 545, genre: 'Fantasy, Historical' }),
    ...Array.from({ length: 22 }, (_, i) => book(`x${i}`, `Library Book ${i + 1} (Saga, #${i + 1})`, i % 2 ? 'A. Author' : 'B. Writer', (['planned', 'finished', 'reading', 'planned'] as const)[i % 4], { totalPages: 300, rating: i % 3 ? 4 : undefined })),
  ];
  const sessions: ReadingSession[] = [
    { ...own('s1'), bookId: 'b1', date: today, timeZone: 'UTC', pages: 32, activeSegments: [{ start: `${today}T08:00:00.000Z`, end: `${today}T08:41:00.000Z` }], startingPage: 180, endingPage: 212, notes: 'The bee, the key and the sword.', cycleId: 'c1' },
    { ...own('s2'), bookId: 'b1', date: '2026-11-30', timeZone: 'UTC', pages: 40, activeSegments: [{ start: '2026-11-30T20:00:00.000Z', end: '2026-11-30T21:00:00.000Z' }], cycleId: 'c1' },
  ];
  return { questWeeks: [], questCompletions: [], tarot: [], meanings: [], dreams: [], fortunes: [], saved: [], books, sessions, goals: [{ ...own('g1'), period: 'year', start: `${today.slice(0, 4)}-01-01`, end: `${today.slice(0, 4)}-12-31`, target: 30, unit: 'books' }], widgets: [] };
}
