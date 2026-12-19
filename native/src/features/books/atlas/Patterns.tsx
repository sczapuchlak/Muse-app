import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { DateRange } from '@/lib/whimsy/reading-stats';
import type { MediaItem, Series, SeriesMember } from '@/lib/collections/models';
import { authorStats, bookSeries, finishSpeed, formatBreakdown, ratingsDistribution, readingRhythm, weekdayLabels } from '@/lib/whimsy/atlas-insights';
import { emojisByGenre, emojisByYear, hourLabel } from '@/lib/whimsy/reading-dna';
import { Text } from '@native/components/Text';
import { Sheet } from '@native/components/Screen';
import { Segmented } from '@native/components/Controls';
import { SectionBoundary, safely } from '@native/components/SectionBoundary';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { AtlasBand, BarRow, BookList, PagedList } from './band';
import { BookCover, Muted, Panel, SegBar, ValueRing, days, duration, plural } from './kit';

const bandNames = { morning: 'Morning (5–12)', afternoon: 'Afternoon (12–5)', evening: 'Evening (5–10)', lateNight: 'Late night (10–5)' };
const short = (k: keyof typeof bandNames) => bandNames[k].split(' (')[0]!;

/**
 * Patterns (components/whimsy/atlas/Patterns.tsx): ratings, rhythm, formats, finish speed, emotions, authors and series.
 * Every figure names what it counts and opens the books behind it. Rows stack as the web's ≤900px rule does.
 */
export function Patterns({ books, sessions, range, label, series, seriesMembers, media, onOpenBook }: { books: Book[]; sessions: ReadingSession[]; range: DateRange | null; label: string; series: Series[]; seriesMembers: SeriesMember[]; media: MediaItem[]; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c, chart = c as unknown as Record<string, string>;
  const lookup = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const [table, setTable] = useState(false), [emojiBy, setEmojiBy] = useState<'genre' | 'year'>('genre');
  // Each calculation is guarded: a single odd record (or an Intl feature this iPhone lacks) empties that panel, not the page.
  const emptyRhythm = { grid: Array.from({ length: 7 }, () => Array<number>(24).fill(0)), total: 0, timedSessions: 0, excludedSessions: 0, topDay: null, topHour: null, bands: { morning: 0, afternoon: 0, evening: 0, lateNight: 0 } } as ReturnType<typeof readingRhythm>;
  const ratings = safely(() => ratingsDistribution(books, range), { buckets: [], average: null, rated: 0, unrated: 0 } as unknown as ReturnType<typeof ratingsDistribution>), rhythm = safely(() => readingRhythm(sessions, range), emptyRhythm), formats = safely(() => formatBreakdown(books, range), { reads: 0, rows: [] } as unknown as ReturnType<typeof formatBreakdown>), speed = safely(() => finishSpeed(books, range), { typicalDays: null, fastest: null, slowest: null, reads: 0, missingStart: 0 } as unknown as ReturnType<typeof finishSpeed>), authors = safely(() => authorStats(books, range), { authors: [], newAuthors: 0 } as unknown as ReturnType<typeof authorStats>);
  const shelves = safely(() => bookSeries(books, series ?? [], seriesMembers ?? [], media ?? []), []), byGenre = safely(() => emojisByGenre(books, range, 3), []), byYear = safely(() => emojisByYear(books, 3), []);
  const seriesCover = (id: string) => { const own = seriesMembers.filter((m) => m.series_id === id && m.book_id).map((m) => books.find((b) => b.id === m.book_id)).filter((b): b is Book => !!b); return own.find((b) => b.coverUrl) ?? own[0]; };
  const maxRating = Math.max(0, ...ratings.buckets.map((b) => b.reads)), maxCell = Math.max(1, ...rhythm.grid.flat());
  const bands = Object.entries(rhythm.bands) as [keyof typeof bandNames, number][], topBand = rhythm.total ? bands.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
  const emojiRows = emojiBy === 'genre' ? byGenre.slice(0, 3).map((g) => ({ k: g.genre, top: g.top })) : byYear.slice(0, 3).map((y) => ({ k: String(y.year), top: y.top }));
  const rule = mixColor(c.text, 0.1), box = { borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle } as const;
  const tableRows = rhythm.grid.map((row, d) => { const sum = (x: number, y: number) => row.slice(x, y).reduce((m, n) => m + n, 0); const cells = [sum(5, 12), sum(12, 17), sum(17, 22), sum(22, 24) + sum(0, 5)]; return { d, cells, total: cells.reduce((m, n) => m + n, 0) }; });
  const peak = Math.max(1, ...tableRows.flatMap((r) => r.cells));

  return <View style={{ gap: 14 }}>
    <AtlasBand art="patterns" kicker={`Your reading patterns · ${label}`} title={topBand ? `${short(topBand[0])} reader` : 'Patterns taking shape'} line={authors.authors[0] ? `Most read: ${authors.authors[0].author}.` : 'Finish and rate books to see your patterns.'}
      stats={[{ icon: 'favorite', value: ratings.average !== null ? `${ratings.average} / 5` : '—', label: 'Avg. rating' }, { icon: 'timer', value: speed.typicalDays !== null ? days(speed.typicalDays) : '—', label: 'Typical finish' }, { icon: 'moon', value: topBand ? short(topBand[0]) : '—', label: 'Favorite time' }, { icon: 'edit', value: authors.authors.length ? String(range ? authors.newAuthors : authors.authors.length) : '—', label: range ? 'New authors' : 'Authors read' }]} />

    <Panel title="Reading rhythm" right={<Muted size={12}>Weekday × hour</Muted>}>
      {!rhythm.total ? <Muted>Timed sessions will draw your week here.</Muted> : <>
        <View accessibilityRole="image" accessibilityLabel={`Reading time by weekday and hour. Most on ${weekdayLabels[rhythm.topDay!]}s, around ${hourLabel(rhythm.topHour!)}.`} style={{ gap: 1 }}>
          <View style={{ flexDirection: 'row', gap: 1, height: 12 }}><View style={{ width: 32 }} />{Array.from({ length: 24 }, (_, hh) => <View key={hh} style={{ flex: 1, overflow: 'visible' }}>{hh % 6 === 0 ? <Text style={{ position: 'absolute', left: 0, top: 0, width: 60, fontSize: 8, color: c.muted }}>{hourLabel(hh)}</Text> : null}</View>)}</View>
          {rhythm.grid.map((row, d) => <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 1 }}>
            <Text style={{ width: 32, fontSize: 11, color: c.muted }}>{weekdayLabels[d]!.slice(0, 3)}</Text>
            {row.map((val, hh) => <View key={hh} style={{ flex: 1, aspectRatio: 1, minHeight: 6, borderRadius: 2, backgroundColor: mixColor(c.primary, val ? 0.15 + (0.85 * val) / maxCell : 0, c.surfaceControl) }} />)}
          </View>)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: rule }}>
          {bands.filter(([, v]) => v).map(([k, v], i) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: chart[`chart${i + 1}`] ?? c.primary }} />
            <Text style={{ fontSize: 13, color: c.text }}>{short(k)} <Text style={{ fontFamily: fonts.uiBold, fontVariant: ['tabular-nums'] }}>{Math.round((v / rhythm.total) * 100)}%</Text></Text>
          </View>)}
          <Pressable accessibilityRole="button" accessibilityLabel="Reading rhythm as a table" hitSlop={8} onPress={() => setTable(true)} style={{ marginLeft: 'auto' }}><Text style={{ fontSize: 12.5, color: c.muted }}>Table ›</Text></Pressable>
        </View>
        {table ? <Sheet visible title="Reading rhythm" onClose={() => setTable(false)}>
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.border, paddingBottom: 6 }}>
            <Text style={{ width: 78, fontFamily: fonts.uiSemibold, fontSize: 12, color: c.muted }}>Day</Text>
            {bands.map(([k]) => <Text key={k} style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 12, color: c.muted, textAlign: 'center' }}>{short(k)}</Text>)}
            <Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 12, color: c.muted, textAlign: 'right' }}>Total</Text>
          </View>
          {tableRows.map((r) => <View key={r.d} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 2 }}>
            <Text style={{ width: 78, fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{weekdayLabels[r.d]}</Text>
            {r.cells.map((v, i) => <View key={i} style={{ flex: 1, paddingVertical: 4, borderRadius: 6, backgroundColor: v ? mixColor(c.primary, 0.18 + (0.82 * v) / peak, c.surfaceControl) : 'transparent' }}><Text style={{ fontSize: 11.5, textAlign: 'center', color: v ? c.text : c.muted }}>{v ? duration(v) : '·'}</Text></View>)}
            <Text style={{ flex: 1, fontSize: 12, textAlign: 'right', color: c.text }}>{r.total ? duration(r.total) : '—'}</Text>
          </View>)}
        </Sheet> : null}
      </>}
    </Panel>

    <Panel title="Ratings" right={<Muted size={12}>{ratings.rated ? plural(ratings.rated, 'rated read') : label}</Muted>}>
      {!ratings.rated ? <Muted>{ratings.unrated ? 'Rate a finished read to see your ratings take shape.' : `No finished reads ${label} yet.`}</Muted> : <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 }}>
          <ValueRing value={ratings.average} max={5} main={ratings.average !== null ? ratings.average.toFixed(1) : '—'} sub="out of 5" label={`Average rating ${ratings.average ?? 'none'} out of 5`} size={110} />
          <View accessibilityLabel="Ratings distribution" style={{ flex: 1, gap: 5 }}>{[...ratings.buckets].filter((b) => Number.isInteger(b.value) || b.reads).map((b) => <BarRow key={b.value} label={`${b.value} ${b.value === 1 ? 'star' : 'stars'}`} value={b.reads} max={maxRating} text={String(b.reads)} books={b.books} lookup={lookup} onOpenBook={onOpenBook} barHeight={6} size={12.8} />)}</View>
        </View>
        {ratings.unrated > 0 ? <Muted size={11.5}>{plural(ratings.unrated, 'unrated read')} not shown</Muted> : null}
      </View>}
    </Panel>

    <Panel title="Formats" right={<Muted size={12}>{plural(formats.reads, 'finished read')}</Muted>}>
      {!formats.reads ? <Muted>No finished reads {label} yet.</Muted> : <SegBar label="Formats of finished reads" slices={formats.rows.filter((r) => r.reads).map((r) => ({ key: r.format, label: r.label, value: r.reads, detail: `${r.reads} · ${r.share}%`, extra: <BookList books={r.books} title={r.label} label="" lookup={lookup} onOpenBook={onOpenBook} /> }))} />}
    </Panel>

    <Panel title="Finish speed" right={<Muted size={12}>Start to finish</Muted>}>
      {!speed.reads ? <View style={{ gap: 4 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>Not enough dated reads</Text><Muted>{speed.missingStart ? `${plural(speed.missingStart, 'read')} missing a start date` : 'Add start dates to unlock this insight'}</Muted></View>
        : <View style={{ flexDirection: 'row', gap: 10 }}>{([['Fastest', speed.fastest!], ['Slowest', speed.slowest!]] as const).map(([name, x]) => <View key={name} style={{ flex: 1, minWidth: 0, gap: 2, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: c.border, borderRadius: 12 }}>
          <Text style={{ fontSize: 12, color: c.muted }}>{name}</Text>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: 19, color: c.text, fontVariant: ['tabular-nums'] }}>{days(x.days)}</Text>
          <Text style={{ fontSize: 12, color: c.muted }}>{x.book.title}</Text>
        </View>)}</View>}
    </Panel>

    <Panel title="Book emotions" mark="Emojis by genre" right={<View style={{ width: 132 }}><Segmented value={emojiBy} options={[{ value: 'genre', label: 'Genre' }, { value: 'year', label: 'Year' }]} onChange={setEmojiBy} /></View>}>
      {!emojiRows.length ? <Muted>Emojis on finished books will show each {emojiBy}’s mood.</Muted> : <View style={{ gap: 6 }}>{emojiRows.map((r) => <View key={r.k} style={{ ...box, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 12 }}>
        <Text style={{ flexShrink: 1, fontSize: 13.5, color: c.text }}>{r.k}</Text>
        <Text accessibilityLabel={r.top.map((e) => `${e.emoji} on ${plural(e.books, 'book')}`).join(', ')} style={{ fontSize: 18, letterSpacing: 2 }}>{r.top.map((e) => e.emoji).join(' ')}</Text>
      </View>)}</View>}
    </Panel>

    <Panel title="Favorite authors" mark="Authors" right={<Muted size={12}>{authors.authors.length ? `Top ${Math.min(5, authors.authors.length)} of ${authors.authors.length}` : label}</Muted>}>
      {!authors.authors.length ? <Muted>Finished books with an author will gather here.</Muted>
        : <PagedList items={authors.authors} size={5} label="authors" gap={9} render={(x) => <BarRow key={x.author} label={`${x.author}${x.isNew && range ? ' · new' : ''}`} value={x.reads} max={authors.authors[0]!.reads} text={plural(x.books, 'book')} books={x.bookList} lookup={lookup} onOpenBook={onOpenBook} />} />}
    </Panel>

    {shelves.length ? <Panel title="Your series" mark="Series" right={<Muted size={12}>From Collections</Muted>}>
      <PagedList items={shelves} size={3} label="series" render={({ series: sr, progress: p }) => <View key={sr.id} style={{ ...box, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, paddingLeft: 8, paddingRight: 12, borderRadius: 14 }}>
        <View style={{ borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 5, borderBottomRightRadius: 5, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 1, height: 3 } }}><BookCover book={seriesCover(sr.id)} width={40} radius={0} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{sr.title}</Text>
          <Text style={{ fontSize: 12, color: c.muted }}>{p.availableTotal ? `${p.completed} of ${p.availableTotal} ${sr.kind === 'book' && sr.catalog_source ? 'primary books read' : 'read'}` : 'Release order not set'}</Text>
          {p.next ? <Text style={{ fontSize: 12, color: c.pop ?? c.primary }}>Next: {p.next.kind === 'book' && onOpenBook ? <Text style={{ fontFamily: fonts.uiSemibold, color: c.pop ?? c.primary }} onPress={() => onOpenBook(p.next!.id)}>{p.next.title}</Text> : p.next.title}</Text> : null}
        </View>
        {p.percentage !== null ? <View accessibilityRole="progressbar" accessibilityLabel={`${sr.title}: ${p.completed} of ${p.availableTotal}`} accessibilityValue={{ now: p.percentage, min: 0, max: 100 }} style={{ width: 90, height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.1) }}>
          <CssGradient css={`linear-gradient(90deg, ${c.secondary}, ${c.primary})`} style={{ width: `${Math.max(3, p.percentage)}%`, height: '100%', borderRadius: 999 }} />
        </View> : null}
      </View>} />
    </Panel> : null}
  </View>;
}
