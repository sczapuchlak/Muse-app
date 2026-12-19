import React, { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { completedReadAverages, inclusiveCalendarDays, type DateRange } from '@/lib/whimsy/reading-stats';
import { readOpinion } from '@/lib/whimsy/reading-cycles';
import { bookSuperlatives, emojiRanking, favoriteGenres, genreBreakdown, milestoneUnit, readsIn, readingMilestones } from '@/lib/whimsy/reading-dna';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts, layout } from '@native/theme/tokens';
import { RatingStars } from '../Library';
import { AtlasBand, PagedList, type BandStat } from './band';
import { BookCover, coverShadow, Muted, SeeAll, Panel, days, hours, plural, yearDate } from './kit';
import { EmojiBoard, Insight, MonthBooksSheet, MonthShelf, YearBooksSheet } from './shelf';

/** .muse-books-panel .text-button: link colour, underlined, 14px. */
function TextLink({ label, onPress, expanded }: { label: string; onPress: () => void; expanded?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={expanded === undefined ? undefined : { expanded }} onPress={onPress} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, marginHorizontal: -8, marginVertical: -8 }}>
    <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: theme.c.link, textDecorationLine: 'underline' }}>{label}</Text>
  </Pressable>;
}
/** .text-button: a small link-coloured action. */
function HeadLink({ label, onPress, expanded }: { label: string; onPress: () => void; expanded?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={expanded === undefined ? undefined : { expanded }} hitSlop={8} onPress={onPress}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: theme.c.link }}>{label}</Text>
  </Pressable>;
}

/**
 * components/whimsy/atlas/BooksMilestones.tsx (Atlas V2) at phone width: the band, Book superlatives (the longest book
 * featured, the rest in a row you swipe), the milestone journey (three to a row, as the web below 520px), the book
 * emojis, Books by year, the reading timeline and Completed books. Milestones are all time; the rest follow the period.
 */
export function BooksMilestones({ books, sessions, range, label, onOpenBook, today, stats, byYear }: { books: Book[]; sessions: ReadingSession[]; range: DateRange | null; label: string; onOpenBook?: (id: string) => void; today: string; stats: BandStat[]; byYear?: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c;
  const { width } = useWindowDimensions();
  const [openMonth, setOpenMonth] = useState<string | null>(null), [allBooks, setAllBooks] = useState(false), [allMilestones, setAllMilestones] = useState(false);
  const seeYear = range ? (range.end.slice(0, 4) > today.slice(0, 4) ? today.slice(0, 4) : range.end.slice(0, 4)) : today.slice(0, 4);
  const sup = bookSuperlatives(books, sessions, range), reads = readsIn(books, range), averages = completedReadAverages(books, sessions);
  const genre = favoriteGenres(genreBreakdown(books, sessions, range).rows).mostRead, emoji = emojiRanking(books, range).ranking[0];
  const milestones = readingMilestones(books, sessions), reached = milestones.filter((m) => m.achievedOn).sort((a, b) => b.achievedOn!.localeCompare(a.achievedOn!)), next = milestones.filter((m) => !m.achievedOn).slice(0, 3);
  const journey = [...reached.slice(0, 2).reverse(), ...next], firstNext = next[0]?.id;
  // .muse-sup-scroll below 900px: each tile 70% of the row (at least 160px), swiped sideways.
  // Production measures 160px tiles on a phone (minmax(160px, …)), so the next one peeks in.
  const tileW = 160;
  const insights: [string, React.ReactNode, string | false | null | undefined, string][] = [
    ['Fastest finish', sup.fastest?.book.title, sup.fastest && `${days(sup.fastest.days)}, start to finish (inclusive)${sup.fastest.reread ? ' · reread' : ''}`, 'Needs a finished read with a start date'],
    ['Most read genre', genre?.genre, genre && plural(genre.reads, 'finished read'), 'Add genres to finished books'],
    ['Most reading time', sup.mostTime?.book.title, sup.mostTime && hours(sup.mostTime.seconds), 'No timed sessions yet'],
    ['Highest rated', sup.highestRated?.book.title, sup.highestRated && `${sup.highestRated.rating}/5 for that read${sup.highestRated.tied ? ` · tied with ${plural(sup.highestRated.tied, 'other read')}` : ''}`, 'Rate a finished read to see it here'],
    ['Shortest book finished', sup.shortest?.book.title, sup.shortest && `${sup.shortest.book.totalPages} pages`, 'Needs two finished books with page counts'],
    ['Most sessions', sup.mostSessions?.book.title, sup.mostSessions && plural(sup.mostSessions.sessions, 'session'), 'No sessions yet'],
    ['Most common book emoji', emoji ? <Text style={{ marginTop: 4, fontSize: 30, lineHeight: 36 }}>{emoji.emoji}</Text> : undefined, emoji && plural(emoji.books, 'book'), 'Add emojis to finished books'],
  ];
  // .muse-sup-tag: a full-width pill that wraps when the copy column is narrow
  const tag = <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999, backgroundColor: mixColor(c.primary, 0.18, 'transparent') }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.56, lineHeight: 15.84, letterSpacing: 0.85, textTransform: 'uppercase', color: c.text }}>Longest book finished</Text>
  </View>;
  return <View style={{ gap: 12 }}>
    <AtlasBand art="milestones" kicker="Your reading journey" title="Books & Milestones" line={`Your reading journey at a glance · ${label}`} stats={stats} />

    <Panel title="Book superlatives" gap={10} right={<Text style={{ fontSize: 11.52, lineHeight: 17.28, color: c.muted }}>{plural(sup.finishedBooks, 'book')} finished {label}</Text>}>
      {/* .muse-sup-feature: a soft primary glow from the top-left corner behind the cover and its tag. */}
      <Pressable accessibilityRole={sup.longest ? 'button' : undefined} disabled={!sup.longest} onPress={() => sup.longest && onOpenBook?.(sup.longest.book.id)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: mixColor(c.primary, 0.55, c.border), backgroundColor: 'rgba(255,255,255,.32)', overflow: 'hidden' }}>
        <CssGradient css={`radial-gradient(90% 120% at 0% 0%, ${mixColor(c.primary, 0.18, 'transparent')}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
        {sup.longest ? <View style={{ borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 7, borderBottomRightRadius: 7, boxShadow: '3px 6px 16px rgba(0,0,0,.35)' }}><BookCover book={sup.longest.book} width={78} radius={5} /></View> : null}
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          {tag}
          {sup.longest ? <>
            <Text numberOfLines={3} style={{ fontFamily: fonts.editorialBoldItalic, fontSize: 20, lineHeight: 23, color: c.text }}>{sup.longest.book.title}</Text>
            <Text style={{ fontSize: 12.8, lineHeight: 19.2, color: c.muted }}>{sup.longest.book.totalPages} pages</Text>
          </> : <Text style={{ fontSize: 12.5, color: c.muted }}>Needs a finished book with its page count</Text>}
        </View>
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={tileW + 10} decelerationRate="fast" contentContainerStyle={{ gap: 10, paddingBottom: 2 }}>
        {insights.map(([l, v, d, e], i) => <View key={l} style={{ width: tileW, height: 189 }}><Insight index={i} label={l} value={v} detail={d} empty={e} fill /></View>)}
      </ScrollView>
    </Panel>

    <Panel title="Your milestone journey" mark="Milestones" right={<Text style={{ fontSize: 11.52, lineHeight: 17.28, color: c.muted }}>{reached.length} of {milestones.length} reached · all time</Text>}>
      {journey.length ? <View accessibilityLabel="Recent and next milestones" style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
        {journey.map((m) => {
          const done = !!m.achievedOn, isNext = m.id === firstNext;
          return <View key={m.id} style={{ width: '33.333%', alignItems: 'center', gap: 4, paddingHorizontal: 3 }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 2, borderColor: done ? '#4ad28a' : isNext ? c.primary : mixColor(c.text, 0.22, 'transparent'), backgroundColor: done ? c.completionBadge : c.surface,
              // her Dec 10 call: reached milestones wear the ritual done badge (completion disc + check, neon-green ring)
              ...(done ? { boxShadow: `0 1px 3px ${c.completionShadow}, 0 0 6px rgba(74,210,138,0.45)` } : isNext ? { shadowColor: c.primary, shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } } : null) }}>
              {done ? <Icon name="check" size={16} color={c.completionCheck} strokeWidth={2.4} /> : <Text style={{ fontSize: 13.6, color: isNext ? c.primary : c.muted }}>✦</Text>}
            </View>
            <Text numberOfLines={2} style={{ textAlign: 'center', fontFamily: fonts.uiBold, fontSize: 12.8, lineHeight: 15.36, color: c.text }}>{m.title}</Text>
            <Text style={{ textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: 10.88, lineHeight: 16.32, color: c.muted, fontVariant: ['tabular-nums'] }}>{m.achievedOn ? yearDate(m.achievedOn) : `${m.metric === 'hours' ? m.progress.toFixed(1) : Math.floor(m.progress)} / ${m.threshold} ${milestoneUnit[m.metric]}`}</Text>
          </View>;
        })}
      </View> : <Muted>Your first finished book or first 100 pages will light the first star.</Muted>}
      {reached.length > 0 ? <TextLink label={`${allMilestones ? 'Hide' : 'All'} reached milestones (${reached.length})`} expanded={allMilestones} onPress={() => setAllMilestones((v) => !v)} /> : null}
      {allMilestones ? <PagedList items={reached} size={6} label="milestones reached" gap={6} render={(m) => <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: c.pop ?? c.primary, fontSize: 13 }}>✦</Text>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{m.title}</Text>
        <Text style={{ fontSize: 11.5, color: c.muted }}>{yearDate(m.achievedOn!)}</Text>
      </View>} /> : null}
      <Muted size={12}>Reached on the first day your saved history crossed each line; a milestone is only ever celebrated once.</Muted>
    </Panel>

    <EmojiBoard books={books} range={range} label={label} top={3} restSize={6} restCols={6} compact />

    {byYear}
    <MonthShelf books={books} today={today} onOpenBook={onOpenBook} onMonth={setOpenMonth} title="Your reading timeline" />

    <Panel title="Completed books" right={<SeeAll label={`See all of ${seeYear} by month`} onPress={() => setAllBooks(true)} />}>
      <Text style={{ fontSize: 12, color: c.muted, marginTop: -6 }}>{label}</Text>
      {!reads.length ? <Muted>{label === 'all time' ? 'A finished book belongs here whenever you reach its last page.' : `Nothing finished ${label} yet.`}</Muted> : <>
        <Muted size={12}>{averages.averageCalendarDays !== null ? `${averages.averageCalendarDays.toFixed(1)} days on average, start to finish` : 'Start dates not recorded'}{averages.averageActiveSeconds !== null ? ` · ${hours(averages.averageActiveSeconds)} average active time` : ''} · all time</Muted>
        <PagedList items={reads} size={9} label="completed books" gap={6} render={({ book, completion, reread }) => {
          const opinion = readOpinion(book, completion);
          return <Pressable key={`${book.id}:${completion.id}`} accessibilityRole="button" onPress={() => onOpenBook?.(book.id)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 12, borderWidth: 1, borderColor: pressed ? c.selectedBorder : c.border, backgroundColor: c.surfaceSubtle })}>
            <BookCover book={book} width={30} radius={3} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: fonts.editorialBold, fontSize: 15.2, color: c.text }}>{book.title}{reread ? ' · reread' : ''}</Text>
              <Text numberOfLines={1} style={{ fontSize: 11.5, color: c.muted }}>{yearDate(completion.finishedOn)}{completion.startedOn ? ` · ${days(inclusiveCalendarDays(completion.startedOn, completion.finishedOn) ?? 0)}` : ''} {book.reviewEmojis.join(' ')}</Text>
            </View>
            {opinion.rating ? <RatingStars value={opinion.rating} /> : <Text style={{ fontSize: 11.5, color: c.muted }}>Not rated</Text>}
          </Pressable>;
        }} />
      </>}
    </Panel>
    <MonthBooksSheet books={books} month={openMonth} onOpenBook={onOpenBook} onClose={() => setOpenMonth(null)} />
    <YearBooksSheet books={books} year={allBooks ? seeYear : null} onOpenBook={onOpenBook} onClose={() => setAllBooks(false)} />
  </View>;
}
