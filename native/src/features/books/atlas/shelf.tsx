import React, { useState } from 'react';
import { CoverImage } from '@native/components/CoverImage';
import { Image, Pressable, View } from 'react-native';
import { Card } from '@native/components/Surfaces';
import type { Book } from '@/lib/whimsy/models';
import { completionEvents, type DateRange } from '@/lib/whimsy/reading-stats';
import { emojiRanking } from '@/lib/whimsy/reading-dna';
import { isFavoriteRead, readOpinion } from '@/lib/whimsy/reading-cycles';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { HeartGlyph } from '@native/components/HeartGlyph';
import { Sheet } from '@native/components/Screen';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { PagedList } from './band';
import { BookCover, Muted, PALETTE, Panel, monthLabel, plural, shortMonth, yearDate } from './kit';

/** parts.tsx ICONS: the icon that goes with an insight's label. */
const ICONS: Record<string, string> = { 'Longest book finished': 'book', 'Shortest book finished': 'bookmark', 'Fastest finish': 'flame', 'Most reading time': 'timer', 'Most sessions': 'play', 'Highest rated': 'favorite', 'Most read genre': 'tag', 'Most common book emoji': 'sparkle', 'Average rating': 'favorite', 'Typical time to finish': 'timer', 'Favorite time of day': 'moon', 'New authors': 'edit', 'Authors read': 'edit', 'Most time spent': 'timer', 'Most pages read': 'book', 'Favorite reading day': 'calendar', 'Most active month': 'flame', 'Most consistent month': 'check', 'Favorite reading hour': 'moon', 'Longest session': 'timer', 'Average session': 'chart', 'Personality': 'sparkle', 'Favorite genre': 'tag', 'Genres explored': 'series', 'Longest book': 'book', 'Shortest book': 'bookmark', 'Most time with': 'timer' };

/**
 * .muse-atlas-insights > .muse-atlas-insight (the final Atlas V2 tile): a 3px top edge and a soft glow in the tile's
 * palette colour (nth-child 8n+k), a filled 32px icon disc with a dark glyph, an uppercase label, and the answer in
 * the editorial face; or an honest empty state.
 */
export function Insight({ label, value, detail, empty, index, fill }: { label: string; value?: React.ReactNode; detail?: string | false | null; empty: string; index: number; /** fill a fixed-size carousel slot (Production's equal 160×189 superlatives) */ fill?: boolean }) {
  const { theme } = useTheme(), c = theme.c, ink = PALETTE[index % 8]!;
  return <View style={{ minHeight: 108, ...(fill ? { flex: 1 } : null), overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderTopWidth: 3, borderColor: mixColor(ink, 0.55), borderTopColor: ink, paddingVertical: 14, paddingHorizontal: 16, gap: 6, backgroundColor: c.surfaceSubtle }}>
    <CssGradient css={`linear-gradient(170deg, ${mixColor(ink, 0.1)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
    <CssGradient css={`radial-gradient(closest-side, ${mixColor(ink, 0.42)}, transparent)`} style={{ position: 'absolute', right: -28, top: -28, width: 96, height: 96, borderRadius: 48 }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: ink, borderWidth: 2, borderColor: '#120c1f', alignItems: 'center', justifyContent: 'center', shadowColor: '#ffffff', shadowOpacity: 0.5, shadowRadius: 0.5 }}><Icon name={ICONS[label] ?? 'sparkle'} size={15} color="#1a1226" strokeWidth={2.4} /></View>
      <Text style={{ flex: 1, fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1, textTransform: 'uppercase', color: mixColor(ink, 0.85, c.text) }}>{label}</Text>
    </View>
    {value ? <>{typeof value === 'string' ? <Text numberOfLines={2} style={{ marginTop: 4, fontFamily: fonts.editorialBold, fontSize: 22.4, lineHeight: 25.76, color: c.text }}>{value}</Text> : value}{detail ? <Text style={{ fontSize: 12.8, color: c.muted }}>{detail}</Text> : null}</>
      : <Text style={{ fontFamily: fonts.editorial, fontSize: 14.5, color: c.muted }}>{empty}</Text>}
  </View>;
}

/** EmojiBoard.tsx: the top three in ranked circles, the rest paged in a grid, with each one's share of finished books. */
export function EmojiBoard({ books, range, label, title = 'Book emojis', top = 3, restSize = 8, restCols = 4, compact }: { books: Book[]; range: DateRange | null; label: string; title?: string; top?: number; restSize?: number; restCols?: number; /** inside .muse-atlas-bm-pair: 72px circles, no rest and no note */ compact?: boolean }) {
  const { theme } = useTheme(), c = theme.c, pop = c.pop ?? c.primary;
  const { ranking, finishedBooks, booksWithEmojis } = emojiRanking(books, range);
  const share = (n: number) => (finishedBooks ? Math.round((100 * n) / finishedBooks) : 0);
  const lead = ranking.slice(0, top), rest = ranking.slice(top);
  const head = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <View style={{ width: 28, height: 28, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}><CssGradient css={`linear-gradient(135deg, ${pop}, ${c.secondary})`} style={{ position: 'absolute', inset: 0 }} /><View style={{ zIndex: 1 }}><Icon name="sparkle" size={15} color="#1a1226" strokeWidth={2.3} /></View></View>
    <Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>{title}</Text><Muted size={12}>{label}</Muted>
  </View>;
  return <View style={{ borderRadius: 20, overflow: 'hidden' }}><PanelShell>{head}
    {!ranking.length ? <Muted>{finishedBooks ? 'Add Book in Three Emojis to your finished books and they gather here.' : `No finished books ${label} yet.`}</Muted> : <>
      <View accessibilityLabel="Most used emojis" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: compact ? 'space-around' : 'center', columnGap: 14, rowGap: 12, marginTop: 6 }}>
        {lead.map((e, i) => { const d = compact ? 72 : i === 0 ? 77 : 58, f = compact ? 32 : i === 0 ? 45 : i === 1 ? 34 : 32;
          return <View key={e.emoji} accessibilityLabel={`${e.emoji} on ${plural(e.books, 'book')} (${share(e.books)}% of finished books), used ${plural(e.reads, 'time')}`} style={{ alignItems: 'center', gap: 1 }}>
            <View style={{ width: d, height: d, borderRadius: d / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              <CssGradient css={`radial-gradient(circle at 30% 25%, ${mixColor('#ffffff', 0.28)}, transparent 60%), ${mixColor(c.pop ?? c.secondary, 0.2, '#ffffff')}`} style={{ position: 'absolute', inset: 0 }} />
              {/* Production's 1.5px primary ring (inset); her Dec 10 call: a light-blue disc behind the emoji */}
              <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: d / 2, borderWidth: 1.5, borderColor: mixColor(c.primary, 0.55) }} />
              <Text style={{ fontSize: f, lineHeight: f * 1.15 }}>{e.emoji}</Text>
            </View>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: 14.5, color: c.text, fontVariant: ['tabular-nums'] }}>×{e.books}</Text>
            <Text style={{ fontSize: 11.5, color: c.muted }}>{share(e.books)}%</Text>
          </View>; })}
      </View>
      {!compact ? <>
        <Muted center>{ranking[0]!.emoji} is on {share(ranking[0]!.books)}% of finished books ({plural(ranking[0]!.books, 'book')}, used {plural(ranking[0]!.reads, 'time')}).</Muted>
        {rest.length ? <PagedList items={rest} size={restSize} cols={restCols} gap={6} label="more emojis" render={(e) => <View key={e.emoji} accessibilityLabel={`${e.emoji} on ${plural(e.books, 'book')}, used ${plural(e.reads, 'time')}`} style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 30, lineHeight: 34 }}>{e.emoji}</Text><Text style={{ fontFamily: fonts.uiBold, fontSize: 12, color: c.text }}>×{e.books}</Text><Text style={{ fontSize: 10.5, color: c.muted }}>{share(e.books)}%</Text>
        </View>} /> : null}
      </> : null}
      <Muted size={12}>{booksWithEmojis} of {plural(finishedBooks, 'finished book')} have emojis. Each book counts each emoji once.</Muted>
    </>}
  </PanelShell></View>;
}
/** A .muse-books-panel without the standard head (EmojiBoard draws its own badge). */
function PanelShell({ children }: { children: React.ReactNode }) {
  return <Card><View style={{ gap: 12 }}>{children}</View></Card>;
}

const finishedIn = (books: Book[], prefix: string) => completionEvents(books).filter((e) => e.completion.finishedOn?.startsWith(prefix)).sort((x, y) => (x.completion.finishedOn ?? '').localeCompare(y.completion.finishedOn ?? ''));
const monthsOf = (year: string) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
const monthName = (m: string) => monthLabel(m).split(' ')[0]!;
export const bestYear = (books: Book[], today: string, rated = false) => { const years = completionEvents(books).filter((e) => e.completion.finishedOn && (!rated || (readOpinion(e.book, e.completion).rating ?? 0) > 0)).map((e) => e.completion.finishedOn!.slice(0, 4)).sort(); return years.includes(today.slice(0, 4)) || !years.length ? today.slice(0, 4) : years[years.length - 1]!; };

/** Highlights.tsx MonthShelf: each month's finished covers stacked on a shelf (6 to a row on a phone), the year steppable. */
export function MonthShelf({ books, today, onOpenBook, fixedYear, onMonth, title = 'Books a month' }: { books: Book[]; today: string; onOpenBook?: (id: string) => void; fixedYear?: string; onMonth?: (m: string) => void; title?: string }) {
  const { theme } = useTheme(), c = theme.c;
  const [picked, setYear] = useState(() => bestYear(books, today)), year = fixedYear ?? picked;
  const events = finishedIn(books, year), months = monthsOf(year), counts = months.map((m) => events.filter((e) => e.completion.finishedOn?.startsWith(m)).length), most = Math.max(...counts);
  const step = (label: string, glyph: string, onPress: () => void, disabled?: boolean) => <MuseButton height={30} accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ width: 30, paddingHorizontal: 0, backgroundColor: c.surfaceControl }}><Text style={{ fontSize: 15, color: c.text }}>{glyph}</Text></MuseButton>;
  return <Panel title={title} mark="Books a month" right={!fixedYear ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{step('Previous year', '‹', () => setYear(String(Number(year) - 1)))}<Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text, fontVariant: ['tabular-nums'] }}>{year}</Text>{step('Next year', '›', () => setYear(String(Number(year) + 1)), year >= today.slice(0, 4))}</View> : null}>
    {!events.length ? <Muted>Nothing finished in {year} yet.</Muted> : <>
      <Muted>{events.length} {events.length === 1 ? 'book' : 'books'} finished{most > 0 ? ` · best month: ${monthName(months[counts.indexOf(most)]!)}, ${most}` : ''}</Muted>
      <View accessibilityLabel={`Books finished each month of ${year}`} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
        {months.map((m, k) => { const list = events.filter((e) => e.completion.finishedOn?.startsWith(m)), shown = list.slice(-3), more = list.length - shown.length; // three covers a month; the rest behind +N (her Dec 20 ask)
          return <View key={m} style={{ width: `${100 / 6}%`, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'flex-end', gap: 2 }}>
            <View style={{ width: '100%', maxWidth: 48, minHeight: 44, justifyContent: 'flex-end', gap: 3, paddingBottom: 4 }}>
              {shown.map((e, i) => <Pressable key={`${e.book.id}-${i}`} accessibilityRole="button" accessibilityLabel={e.book.title} onPress={() => onOpenBook?.(e.book.id)}
                style={{ width: '100%', aspectRatio: 2 / 3, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 5, borderBottomRightRadius: 5, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 2.5, shadowOffset: { width: 1, height: 2 } }}>
                <FillCover book={e.book} />
                {isFavoriteRead(e.book, e.completion) ? <View style={{ position: 'absolute', right: 2, top: 2, width: 13, height: 13, borderRadius: 7, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 1.5, shadowOffset: { width: 0, height: 1 } }}><HeartGlyph size={8} color="#ffffff" /></View> : null}
                {i === 0 && more > 0 ? <Pressable accessibilityRole="button" accessibilityLabel={`${more} more finished in ${monthName(m)}. Show all`} hitSlop={8} onPress={() => onMonth?.(m)}
                  style={{ position: 'absolute', top: 2, left: 2, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: c.primary, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } }}>
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.5, lineHeight: 14, color: '#ffffff' }}>+{more}</Text>
                </Pressable> : null}
              </Pressable>)}
            </View>
            {onMonth && counts[k] ? <Pressable accessibilityRole="button" accessibilityLabel={`${monthName(m)} ${year}: ${counts[k]} finished. Show the books`} hitSlop={6} onPress={() => onMonth(m)} style={{ marginTop: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: mixColor(c.primary, 0.16) }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.52, lineHeight: 17.28, color: c.text }}>{shortMonth(m)}</Text></Pressable> : <Text style={{ marginTop: 6, fontFamily: fonts.ui, fontSize: 10.56, lineHeight: 15.84, color: c.muted }}>{shortMonth(m)}</Text>}
            <Text style={{ minHeight: 14, fontFamily: fonts.uiSemibold, fontSize: 11.84, color: c.text, fontVariant: ['tabular-nums'] }}>{counts[k] || ''}</Text>
          </View>; })}
      </View>
    </>}
  </Panel>;
}
/** A cover that fills its (2:3) box. */
function FillCover({ book }: { book: Book }) {
  const { theme } = useTheme();
  return <CoverImage uri={book.coverUrl} style={{ width: '100%', height: '100%' }}
    fallback={<View style={{ flex: 1, backgroundColor: theme.c.surfaceControl, alignItems: 'center', justifyContent: 'center', padding: 1 }}><Text numberOfLines={3} style={{ fontSize: 6.5, textAlign: 'center', color: theme.c.text }}>{book.title.slice(0, 22)}</Text></View>} />;
}

/** BooksOfYear MonthBooksModal: the books finished in one month, as a cover grid. */
export function MonthBooksSheet({ books, month, onClose, onOpenBook }: { books: Book[]; month: string | null; onClose: () => void; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const shown = month ? finishedIn(books, month) : [];
  return <Sheet visible={!!month} title={month ? monthLabel(month) : ''} onClose={onClose}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -7, rowGap: 14 }}>{shown.map((e) => <Pressable key={`${e.book.id}:${e.completion.id}`} accessibilityLabel={`${e.book.title}, finished ${yearDate(e.completion.finishedOn!)}`} onPress={() => { onClose(); onOpenBook?.(e.book.id); }} style={{ width: '33.33%', paddingHorizontal: 7, gap: 4 }}>
      <View style={{ aspectRatio: 2 / 3, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 7, shadowOffset: { width: 2, height: 6 } }}><FillCover book={e.book} /></View>
      <Text numberOfLines={2} style={{ fontFamily: fonts.editorial, fontSize: 13.5, lineHeight: 16, color: c.text }}>{e.book.title}</Text>
      <Text style={{ fontSize: 11.5, color: c.muted }}>{yearDate(e.completion.finishedOn!)}</Text>
    </Pressable>)}</View>
  </Sheet>;
}

/** BooksOfYear YearBooksModal: every book finished in a year, month by month, newest month first. */
export function YearBooksSheet({ books, year, onClose, onOpenBook }: { books: Book[]; year: string | null; onClose: () => void; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const all = year ? finishedIn(books, year) : [], months = year ? Array.from({ length: 12 }, (_, i) => `${year}-${String(12 - i).padStart(2, '0')}`).map((m) => ({ m, list: all.filter((e) => e.completion.finishedOn.startsWith(m)) })).filter((x) => x.list.length) : [];
  const best = months.reduce<{ m: string; n: number } | null>((b, x) => (!b || x.list.length > b.n ? { m: x.m, n: x.list.length } : b), null);
  return <Sheet visible={!!year} title={`Your ${year ?? ''} in books`} onClose={onClose}>
    <Text style={{ fontSize: 14, color: c.muted }}>{all.length ? <>{plural(all.length, 'book')} finished{best ? <> · best month <Text style={{ fontFamily: fonts.uiBold, color: c.text }}>{monthName(best.m)}</Text>, {best.n}</> : null}</> : `Nothing finished in ${year} yet.`}</Text>
    <View style={{ gap: 10 }}>{months.map(({ m, list }) => <View key={m} accessibilityLabel={`${monthLabel(m)}: ${plural(list.length, 'book')}`} style={{ padding: 12, gap: 10, borderWidth: 1, borderColor: c.border, borderRadius: 16, backgroundColor: mixColor(c.text, 0.03) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>{monthName(m)}</Text>
        <View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, overflow: 'hidden' }}><CssGradient css={`linear-gradient(120deg, ${c.primary}, ${c.secondary})`} style={{ position: 'absolute', inset: 0 }} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, color: c.onAccent ?? '#ffffff' }}>{list.length}</Text></View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, rowGap: 12 }}>{list.map((e) => <Pressable key={`${e.book.id}:${e.completion.id}`} accessibilityLabel={`${e.book.title}, finished ${yearDate(e.completion.finishedOn!)}`} onPress={() => { onClose(); onOpenBook?.(e.book.id); }} style={{ width: '25%', paddingHorizontal: 5, gap: 5 }}>
        <View style={{ aspectRatio: 2 / 3, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 6, borderBottomRightRadius: 6, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 7, shadowOffset: { width: 2, height: 6 } }}><FillCover book={e.book} /></View>
        <Text numberOfLines={2} style={{ fontSize: 11, color: c.muted }}>{e.book.title}</Text>
      </Pressable>)}</View>
    </View>)}</View>
  </Sheet>;
}

/** ReadingAtlas.tsx BooksByYear: one bar per year of history, the best year in the accent-to-pop gradient. */
export function BooksByYear({ years }: { years: { start: string; count: number }[] }) {
  const { theme } = useTheme(), c = theme.c;
  const list = [...years].reverse(), max = Math.max(1, ...years.map((y) => y.count)), best = Math.max(0, ...years.map((y) => y.count));
  return <Panel title="Books by year" right={null}>
    <Muted size={12}>every year of your history</Muted>
    {list.length ? <View accessibilityLabel="Books finished each year" style={{ gap: 7 }}>{list.map((y) => <View key={y.start} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ width: 38, fontSize: 12, color: c.muted, fontVariant: ['tabular-nums'] }}>{y.start.slice(0, 4)}</Text>
      <View style={{ flex: 1, height: 12, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.08) }}><CssGradient css={y.count === best ? `linear-gradient(90deg, ${c.pop ?? c.primary}, ${c.primary} 55%, ${c.secondary})` : `linear-gradient(90deg, ${mixColor(c.pop ?? c.primary, 0.75)}, ${mixColor(c.primary, 0.75)})`} style={{ width: `${Math.max(4, Math.round((100 * y.count) / max))}%`, height: '100%', borderRadius: 999 }} /></View>
      <Text style={{ width: 26, textAlign: 'right', fontFamily: fonts.editorial, fontSize: 16, color: c.text }}>{y.count}</Text>
    </View>)}</View> : <Muted>Finished books gather here by year.</Muted>}
  </Panel>;
}

