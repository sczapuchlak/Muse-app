import type { BookCandidate } from '@/lib/books/metadata';

/**
 * Sample mode's stand-in for the web's /api/books routes: a few public-domain books so search, Quick Add, Which
 * edition? and Add with details can be tried without calling any hosted service. One title has two editions.
 */
const book = (key: string, title: string, author: string, year: string, pages: number, description: string, extra: Partial<BookCandidate> = {}): BookCandidate =>
  ({ key, provider: 'open-library', title, authors: [author], year, publishedDate: year, pageCount: pages, genres: ['Classics'], description, workKey: `/works/${key}`, editionKey: `/books/${key}-1`, formatLabel: 'Paperback', format: 'physical', language: 'English', publisher: 'Sample Press', editionCount: 1, ...extra });
const CATALOG: BookCandidate[] = [
  book('S1W', 'Sample · Persuasion', 'Jane Austen', '1817', 249, 'Anne Elliot, persuaded years ago to give up the man she loved, meets him again when his fortunes have risen and hers have not.', { editionCount: 2 }),
  book('S2W', 'Sample · Northanger Abbey', 'Jane Austen', '1817', 251, 'A young reader of gothic novels visits Bath and an old abbey, and learns to tell stories from life.'),
  book('S3W', 'Sample · Middlemarch', 'George Eliot', '1871', 880, 'A provincial town and the hopes of the people who live in it.'),
  book('S4W', 'Sample · The Mill on the Floss', 'George Eliot', '1860', 560, 'Maggie Tulliver and her brother Tom grow up beside the river that shapes their lives.'),
  book('S5W', 'Sample · Little Women', 'Louisa May Alcott', '1868', 449, 'Four sisters grow up in Concord while their father is away at war.'),
];
const EDITIONS: Record<string, BookCandidate[]> = {
  '/works/S1W': [
    { ...CATALOG[0]!, key: 'S1W-print', editionKey: '/books/S1W-1', isbn13: '9780000000011', formatLabel: 'Paperback', format: 'physical', pageCount: 249, year: '2003', publisher: 'Sample Press' },
    { ...CATALOG[0]!, key: 'S1W-ebook', editionKey: '/books/S1W-2', isbn13: '9780000000028', formatLabel: 'Ebook', format: 'ebook', pageCount: 236, year: '2012', publisher: 'Sample Digital' },
  ],
};

export function sampleBookLookup(path: string, body: Record<string, unknown>): unknown {
  if (path === '/api/books/search') {
    const words = String(body.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const results = CATALOG.filter((b) => words.every((w) => `${b.title} ${b.authors.join(' ')}`.toLowerCase().includes(w)));
    return { results, attribution: ['Muse samples'] };
  }
  if (path === '/api/books/editions') return { editions: EDITIONS[String(body.workKey ?? '')] ?? [] };
  if (path === '/api/books/series') return body.action === 'chips' ? { chips: {} } : body.action === 'search' ? { results: [], bookSeries: [] } : null;
  return {};
}
