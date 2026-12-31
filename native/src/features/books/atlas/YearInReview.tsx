import { CardSky } from '@native/components/CardSky';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { completionEvents } from '@/lib/whimsy/reading-stats';
import { isFavoriteRead, readEmojis, readOpinion } from '@/lib/whimsy/reading-cycles';
import { emojiRanking, yearReview, yearsWithReading } from '@/lib/whimsy/reading-dna';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { ChoiceMenu, GradientText, MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { RatingStars } from '../Library';
import { BookCover, Muted, Pager, Panel, SeeAll, compactTime, coverShadow, days, duration, monthLabel, num, plural, shortMonth, yearDate } from './kit';
import { OverviewHighlights } from './Highlights';
import { MonthBooksSheet, YearBooksSheet } from './shelf';

/** YearInReview.tsx Carousel: a titled panel that pages through its items, `per` at a time, with the round arrows. */
function Carousel<T>({ title, per, items, empty, render }: { title: string; per: number; items: T[]; empty: string; render: (item: T) => React.ReactNode }) {
  const { theme } = useTheme();
  const [at, setAt] = useState(0), pages = Math.max(1, Math.ceil(items.length / per)), page = Math.min(at, pages - 1);
  return <Panel title={title} right={pages > 1 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ fontSize: 11.5, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{page + 1} / {pages}</Text><Pager at={page} pages={pages} onAt={setAt} label={title.toLowerCase()} /></View> : null}>
    {items.length ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>{items.slice(page * per, page * per + per).map(render)}{per > 1 ? Array.from({ length: per - Math.min(per, items.length - page * per) }, (_, i) => <View key={`gap${i}`} style={{ flex: 1 }} />) : null}</View> : <Muted>{empty}</Muted>}
  </Panel>;
}

/**
 * components/whimsy/atlas/YearInReview.tsx at phone width: a literary scrapbook of one year, computed live. The hero
 * (kicker, the year in gradient numerals, the sentence, year menu and See all books, the last four covers, four lines and
 * the month spark), six number chips two to a row, Highlights, Your year in emojis, the reading journey (two rows of six
 * months), then Recently finished, Top rated and Favorites as carousels.
 */
export function YearInReview({ books, sessions, today, onOpenBook }: { books: Book[]; sessions: ReadingSession[]; today: string; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c, pop = c.pop ?? c.primary;
  const years = yearsWithReading(books, sessions), [chosen, setChosen] = useState(today.slice(0, 4)), [allBooks, setAllBooks] = useState(false), [month, setMonth] = useState<string | null>(null);
  const year = years.includes(chosen) ? chosen : years[0];
  if (!year) return <Card><View style={{ gap: 6, alignItems: 'center', paddingVertical: 18 }}>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 20, color: c.text, textAlign: 'center' }}>Your first year in books is waiting.</Text>
    <Muted center>Once you log a session or finish a book, its year will have a recap here.</Muted>
  </View></Card>;
  const r = yearReview(books, sessions, year, today), n = r.numbers, progress = year === today.slice(0, 4);
  const covers = completionEvents(books).filter((e) => e.completion.finishedOn?.startsWith(year)).sort((x, y) => (x.completion.finishedOn ?? '').localeCompare(y.completion.finishedOn ?? ''));
  const range = { start: `${year}-01-01`, end: `${year}-12-31` };
  const stats = [
    { k: 'Books finished', v: String(n.reads), icon: 'book' }, { k: 'Pages read', v: num(n.pages), icon: 'series' }, { k: 'Reading time', v: compactTime(n.seconds), icon: 'timer' },
    { k: 'Reading days', v: String(n.readingDays), icon: 'calendar' }, { k: 'Sessions', v: String(n.sessions), icon: 'chart' }, { k: 'Longest streak', v: days(n.longestStreak), icon: 'flame' }];
  const emo = emojiRanking(books, range), share = (x: number) => (emo.finishedBooks ? Math.round((100 * x) / emo.finishedBooks) : 0);
  const rated = covers.map((e) => ({ e, rating: readOpinion(e.book, e.completion).rating ?? 0 })).filter((x) => x.rating > 0).sort((a, b) => b.rating - a.rating);
  const favs = covers.filter((e) => isFavoriteRead(e.book, e.completion)).reverse();
  const halves = [r.months.slice(0, 6), r.months.slice(6)], maxFinished = Math.max(1, ...r.months.map((x) => x.finished));
  const open = (id: string) => onOpenBook?.(id);
  const shelfBook = (key: string, book: Book, title: string, rating?: number) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={title} onPress={() => open(book.id)} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
    <View style={[{ borderRadius: 5 }, coverShadow]}><BookCover book={book} width={66} radius={5} /></View>
    {rating ? <RatingStars value={rating} size={9} /> : null}
  </Pressable>;
  return <View style={{ gap: 12 }}>
    {/* .muse-yir2-hero: two soft glows (primary from the top-left, secondary from the bottom-right) on glass. */}
    <View style={{ overflow: 'hidden', borderRadius: 26, borderWidth: 1, borderColor: c.border, padding: 16, gap: 22, backgroundColor: c.surface, ...theme.lift }}><CardSky aura={false} />
      <CssGradient css={`radial-gradient(60% 140% at 0% 0%, ${mixColor(c.primary, 0.24, 'transparent')}, transparent 65%), radial-gradient(50% 120% at 100% 100%, ${mixColor(c.secondary, 0.18, 'transparent')}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text style={{ color: pop, fontSize: 16 }}>✦</Text><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17.6, lineHeight: 26.4, color: c.text }}>{progress ? 'Your year so far' : 'Your year in reading'}</Text></View>
        <GradientText colors={[pop, c.primary, c.secondary]} angle={120} fontFamily={fonts.editorialSemibold} fontSize={51.2} letterSpacing={-1.5} height={54}>{year}</GradientText>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 14.4, lineHeight: 21.6, color: c.muted }}>{n.reads ? `${progress ? 'So far: ' : ''}${plural(n.reads, 'book')}, ${num(n.pages)} pages and ${n.seconds ? compactTime(n.seconds) : 'no timed reading'} across ${plural(n.readingDays, 'reading day')}.` : `${num(n.pages)} pages across ${plural(n.readingDays, 'reading day')}; no finished books ${progress ? 'yet' : 'that year'}.`}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          <ChoiceMenu label="Year" value={year} options={years.map((y) => ({ id: y, label: y }))} onSelect={setChosen} style={{ minWidth: 87 }} />
          {covers.length ? <MuseButton accessibilityLabel={`See all ${year} books`} onPress={() => setAllBooks(true)} style={{ backgroundColor: 'transparent' }}>
            <Icon name="book" size={14} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: c.text }}>See all {year} books</Text>
          </MuseButton> : null}
        </View>
      </View>
      {/* .muse-yir2-covers: the last four, 66px each, 12px apart, rounded 4/8/8/4 with a long soft shadow */}
      <View accessibilityLabel={`Books finished in ${year}`} style={{ flexDirection: 'row', gap: 12 }}>
        {covers.length ? covers.slice(-4).reverse().map((e, i) => <Pressable key={`${e.book.id}-${i}`} accessibilityRole="button" accessibilityLabel={e.book.title} onPress={() => open(e.book.id)} style={{ width: 66, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', boxShadow: '3px 8px 18px -4px rgba(0,0,0,.55)' }}>
          <BookCover book={e.book} width={66} radius={0} />
        </Pressable>)
          : Array.from({ length: 4 }, (_, i) => <View key={i} style={{ width: 66, height: 99, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.24, 'transparent') }} />)}
      </View>
      <View style={{ gap: 8 }}>
        {([['book', String(n.reads), n.reads === 1 ? 'finished read' : 'finished reads'], ['series', num(n.pages), 'pages'], ['timer', compactTime(n.seconds), 'reading time'], ['calendar', String(n.readingDays), 'reading days']] as const).map(([ic, v, l]) =>
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 }}><Icon name={ic} size={18} color={c.primary} /><Text style={{ fontFamily: fonts.editorialNumeric, fontSize: 22.4, lineHeight: 33.6, color: c.text }}>{v}</Text><Text style={{ fontSize: 13.76, lineHeight: 20.64, color: c.muted }}>{l}</Text></View>)}
      </View>
      <View accessibilityRole="image" accessibilityLabel={`Books finished each month of ${year}`} style={{ flexDirection: 'row', gap: 6, height: 100, alignItems: 'flex-end' }}>
        {r.months.map((m) => { const on = m.finished > 0, h = on ? Math.max(14, Math.round((100 * m.finished) / maxFinished)) : 6;
          return <View key={m.month} accessibilityLabel={`${monthLabel(m.month)}: ${m.finished} finished · ${duration(m.seconds)}`} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, height: '100%' }}>
            <View style={{ width: '100%', maxWidth: 16, height: Math.min(76, (76 * h) / 100), borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, overflow: 'hidden', backgroundColor: on ? undefined : mixColor(c.text, 0.14, 'transparent') }}>
              {on ? <CssGradient css={`linear-gradient(180deg, ${pop}, ${c.secondary})`} style={{ position: 'absolute', inset: 0 }} /> : null}
            </View>
            <Text style={{ fontSize: 9.5, color: c.muted }}>{shortMonth(m.month).slice(0, 1)}</Text>
          </View>; })}
      </View>
    </View>

    <View accessibilityLabel="The numbers" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {stats.map((x) => <View key={x.k} style={{ width: '48.5%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.surface, 0.85, 'transparent') }}>
        <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.primary, 0.14, 'transparent') }}><Icon name={x.icon} size={19} color={c.primary} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.editorialNumeric, fontSize: 20.8, lineHeight: 23, color: c.text }}>{x.v}</Text>
          <Text numberOfLines={1} style={{ fontSize: 11.5, color: c.muted }}>{x.k}</Text>
        </View>
      </View>)}
    </View>

    <OverviewHighlights books={books} sessions={sessions} range={range} label={year} today={today} />

    <Panel title={`Your ${year} in emojis`} mark="Vibes">
      {!emo.ranking.length ? <Muted>Add emojis to finished books and their mood gathers here.</Muted> : <>
        <View style={{ flexDirection: 'row', gap: 10 }}>{emo.ranking.slice(0, 4).map((e) => <View key={e.emoji} accessibilityLabel={`${e.emoji} on ${plural(e.books, 'book')}`} style={{ width: '25%', flexShrink: 1, alignItems: 'center', gap: 4 }}>
          {/* .muse-dna-vibes span: 62px, 2px pop ring and a primary glow beneath; her Dec 10 call: light-blue disc */}
          <View style={{ width: 62, height: 62, borderRadius: 31, boxShadow: `0 8px 20px -8px ${c.primary}` }}>
            <View style={{ flex: 1, borderRadius: 31, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: mixColor(pop, 0.45, 'transparent') }}>
              <CssGradient css={`radial-gradient(circle at 30% 25%, ${mixColor('#ffffff', 0.28)}, transparent 60%), ${mixColor(pop, 0.2, '#ffffff')}`} style={{ position: 'absolute', inset: 0 }} />
              <Text style={{ fontSize: 30, lineHeight: 36 }}>{e.emoji}</Text>
            </View>
          </View>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text, fontVariant: ['tabular-nums'] }}>{share(e.books)}%</Text>
          <Text style={{ fontSize: 11, color: c.muted, fontVariant: ['tabular-nums'] }}>×{e.books}</Text>
        </View>)}</View>
        <Text style={{ fontSize: 11.5, color: c.muted, textAlign: 'center' }}>{emo.ranking[0]!.emoji} is on {share(emo.ranking[0]!.books)}% of finished books ({plural(emo.ranking[0]!.books, 'book')}).</Text>
      </>}
    </Panel>

    <Panel title="Your reading journey" right={covers.length ? <SeeAll label={`${plural(n.reads, 'book')} · See all`} onPress={() => setAllBooks(true)} /> : <Text style={{ fontSize: 12, color: c.muted }}>No books finished yet</Text>}>
      {halves.map((half, hi) => <View key={hi} style={{ flexDirection: 'row', height: 92, marginVertical: 2 }}>
        <View style={{ position: 'absolute', left: '4%', right: '4%', bottom: 22, height: 2, overflow: 'hidden' }}><CssGradient css={`linear-gradient(90deg, ${c.secondary}, ${c.primary})`} style={{ position: 'absolute', inset: 0 }} /></View>
        {half.map((m) => { const list = covers.filter((e) => e.completion.finishedOn.startsWith(m.month)), on = list.length > 0, last = list[list.length - 1];
          return <View key={m.month} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}>
            {last ? <Pressable accessibilityRole="button" accessibilityLabel={list.length > 1 ? `${monthLabel(m.month)}: ${list.length} finished. Show the books` : last.book.title} onPress={() => (list.length > 1 ? setMonth(m.month) : open(last.book.id))}>
              <View style={[{ borderRadius: 4 }, coverShadow]}><BookCover book={last.book} width={34} radius={4} /></View>
              {list.length > 1 ? <View style={{ position: 'absolute', right: -7, top: -7, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary }}><Text style={{ fontSize: 10, color: '#fff', fontFamily: fonts.uiBold }}>{list.length}</Text></View> : null}
            </Pressable> : null}
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: on ? pop : mixColor(c.text, 0.3, c.surface), ...(on ? { borderWidth: 0, shadowColor: c.primary, shadowOpacity: 0.35, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } } : null) }} />
            <Text style={{ fontSize: 10, letterSpacing: 0.4, textTransform: 'uppercase', color: c.muted }}>{shortMonth(m.month)}</Text>
          </View>; })}
      </View>)}
    </Panel>

    <Carousel title="Recently finished" per={1} items={r.recent} empty={`Nothing finished ${progress ? 'yet' : 'that year'}.`} render={(x) => { const o = readOpinion(x.book, x.completion);
      return <Pressable key={`${x.book.id}${x.completion.id}`} accessibilityRole="button" onPress={() => open(x.book.id)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={[{ borderRadius: 6 }, coverShadow]}><BookCover book={x.book} width={84} radius={6} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text numberOfLines={3} style={{ fontFamily: fonts.editorialBold, fontSize: 16.8, lineHeight: 21, color: c.text }}>{x.book.title}{x.reread ? ' · reread' : ''}</Text>
          <Text style={{ fontSize: 11.5, color: c.muted }}>{yearDate(x.completion.finishedOn)}</Text>
          {o.rating ? <RatingStars value={o.rating} /> : null}
          <Text style={{ fontSize: 14 }}>{readEmojis(x.book, x.completion).join(' ')}</Text>
        </View>
      </Pressable>; }} />
    <Carousel title="Top rated" per={4} items={rated} empty="No rated reads." render={({ e, rating }) => shelfBook(`${e.book.id}${e.completion.id}`, e.book, `${e.book.title} · ${rating}/5`, rating)} />
    <Carousel title="Favorites" per={4} items={favs} empty="Heart a finished read." render={(e) => shelfBook(`${e.book.id}${e.completion.id}`, e.book, e.book.title)} />

    <MonthBooksSheet books={books} month={month} onOpenBook={onOpenBook} onClose={() => setMonth(null)} />
    <YearBooksSheet books={books} year={allBooks ? year : null} onOpenBook={onOpenBook} onClose={() => setAllBooks(false)} />
  </View>;
}

/** A cover that fills its (2:3) box, for the hero's four equal columns. */
function BookCoverFill({ book }: { book: Book }) {
  const [w, setW] = useState(0);
  return <View style={{ flex: 1 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{w ? <BookCover book={book} width={w} radius={6} /> : null}</View>;
}
