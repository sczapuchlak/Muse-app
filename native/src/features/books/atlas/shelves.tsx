import React from 'react';
import { Image, Pressable, View } from 'react-native';
import type { Book } from '@/lib/whimsy/models';
import type { DateRange } from '@/lib/whimsy/reading-stats';
import { readsIn } from '@/lib/whimsy/reading-dna';
import { isFavoriteRead, readOpinion } from '@/lib/whimsy/reading-cycles';
import { Text } from '@native/components/Text';
import { HeartGlyph } from '@native/components/HeartGlyph';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { RatingStars } from '../Library';
import { PagedList } from './band';
import { BookCover, Muted, Panel, coverShadow, yearDate } from './kit';

/**
 * BookAtmosphere.tsx CoverGlow + CoverGlow.css: the book's own cover, blurred and saturated, as ambient light behind
 * its card (.muse-toprated-item: opacity .4, 30% past every edge). Nothing when there's no cover image.
 */
export function CoverGlow({ url, opacity = 0.4 }: { url?: string | null; opacity?: number }) {
  if (!url || !/^https?:\/\//.test(url)) return null;
  return <Image source={{ uri: url }} blurRadius={36} accessibilityIgnoresInvertColors pointerEvents="none"
    style={{ position: 'absolute', top: '-30%', left: '-30%', width: '160%', height: '160%', opacity }} />;
}

type Read = ReturnType<typeof readsIn>[number];

/** .muse-toprated-item: the cover with its glow, the stars (or ♥), the title on one line. */
function ShelfItem({ r, mark, onOpenBook }: { r: Read; mark: React.ReactNode; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${r.book.title} · ${yearDate(r.completion.finishedOn)}`} onPress={() => onOpenBook?.(r.book.id)} style={{ flex: 1, minWidth: 0, gap: 4, overflow: 'hidden', borderRadius: 8 }}>
    <CoverGlow url={r.book.coverUrl} />
    <View onLayout={() => undefined} style={[{ width: '100%', aspectRatio: 2 / 3, borderRadius: 6, overflow: 'hidden' }, coverShadow]}><FillCover book={r.book} /></View>
    {mark}
    <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, lineHeight: 14, color: theme.c.text }}>{r.book.title}</Text>
  </Pressable>;
}

function FillCover({ book }: { book: Book }) {
  const [w, setW] = React.useState(0);
  return <View style={{ flex: 1 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{w ? <BookCover book={book} width={w} radius={6} /> : null}</View>;
}

/** TopRated.tsx inside .muse-atlas-shelves: the period's best reads, highest first, four to a row, paged. */
export function TopRated({ books, range, label, onOpenBook, size = 4, cols = 4 }: { books: Book[]; range: DateRange | null; label: string; onOpenBook?: (id: string) => void; size?: number; cols?: number }) {
  const rated = readsIn(books, range).map((r) => ({ ...r, rating: readOpinion(r.book, r.completion).rating ?? 0 })).filter((r) => r.rating > 0).sort((a, b) => b.rating - a.rating || b.completion.finishedOn.localeCompare(a.completion.finishedOn));
  return <Panel title="Top rated" right={<Muted size={12}>{label}</Muted>}>
    {!rated.length ? <Muted>Rate a finished read and your favorites will line up here.</Muted>
      : <PagedList items={rated} size={size} cols={cols} label="top rated reads" render={(r) => <ShelfItem key={`${r.book.id}:${r.completion.id}`} r={r} onOpenBook={onOpenBook} mark={<RatingStars value={r.rating} size={10} />} />} />}
  </Panel>;
}

/** Favourites.tsx: the hearted reads finished in the period, newest first. */
export function Favorites({ books, range, label, onOpenBook, size = 4, cols = 4 }: { books: Book[]; range: DateRange | null; label: string; onOpenBook?: (id: string) => void; size?: number; cols?: number }) {
  const { theme } = useTheme();
  const picks = readsIn(books, range).filter((r) => isFavoriteRead(r.book, r.completion)).sort((a, b) => b.completion.finishedOn.localeCompare(a.completion.finishedOn));
  return <Panel title="Favorites" right={<Muted size={12}>{label}</Muted>}>
    {!picks.length ? <Muted>Tap the heart on a finished book and it lands on this shelf.</Muted>
      : <PagedList items={picks} size={size} cols={cols} label="favorites" render={(r) => <ShelfItem key={`${r.book.id}:${r.completion.id}`} r={r} onOpenBook={onOpenBook} mark={<HeartGlyph size={12} color={theme.c.pop ?? theme.c.primary} />} />} />}
  </Panel>;
}
