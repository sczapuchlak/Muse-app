import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { DateRange } from '@/lib/whimsy/reading-stats';
import type { MediaItem, Series, SeriesMember } from '@/lib/collections/models';
import { emojiRanking, favoriteGenres, genreBreakdown, genrePersona, hourLabel, readingHabits, readingTraits, type Persona } from '@/lib/whimsy/reading-dna';
import { authorStats, bookSeries, finishSpeed, formatBreakdown, ratingsDistribution, readingRhythm, weekdayLabels } from '@/lib/whimsy/atlas-insights';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { GradientText, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { AtlasBand } from './band';
import { BookCover, Donut, Muted, Pager, Panel, days, duration, hours, monthLabel, num, paletteAt, plural } from './kit';

const bandNames = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', lateNight: 'Late night' };
const isPersona = (p: Persona | { needed: number }): p is Persona => 'title' in p;

/**
 * Reading DNA (components/whimsy/atlas/ReadingDNA.tsx): who you are as a reader at a glance. The hero band (persona and
 * four numbers), then genres, vibes, rhythm, habits, finish speed, formats & series — each computed by the same shared
 * functions as the web. On a phone the rows stack, as the web's ≤900px / ≤520px container rules do.
 */
export function ReadingDNA({ books, sessions, range, label, today, series = [], seriesMembers = [], media = [], onOpenBook }: { books: Book[]; sessions: ReadingSession[]; range: DateRange | null; label: string; today: string; series?: Series[]; seriesMembers?: SeriesMember[]; media?: MediaItem[]; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const genres = genreBreakdown(books, sessions, range), fav = favoriteGenres(genres.rows), persona = genrePersona(books, range), traits = readingTraits(books, sessions, range, today);
  const habits = readingHabits(sessions, range, today), ratings = ratingsDistribution(books, range), speed = finishSpeed(books, range), authors = authorStats(books, range), rhythm = readingRhythm(sessions, range), formats = formatBreakdown(books, range);
  const { ranking, finishedBooks } = emojiRanking(books, range), shelves = bookSeries(books, series, seriesMembers, media);
  const bands = Object.entries(rhythm.bands) as [keyof typeof bandNames, number][], topBand = rhythm.total ? bands.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
  const total = habits.hours.reduce((n, v) => n + v, 0);
  let best = 0, bestSum = -1;
  for (let h = 0; h < 24; h++) { const sum = Array.from({ length: 6 }, (_, i) => habits.hours[(h + i) % 24]!).reduce((n, v) => n + v, 0); if (sum > bestSum) { bestSum = sum; best = h; } }
  const share = total ? Math.round((100 * bestSum) / total) : 0, maxCell = Math.max(1, ...rhythm.grid.flat());
  const [g, setG] = useState(0), [v, setV] = useState(0), [h, setH] = useState(0);
  const gPages = Math.max(1, Math.ceil(genres.rows.length / 4)), gAt = Math.min(g, gPages - 1), gShown = genres.rows.slice(gAt * 4, gAt * 4 + 4), maxGenre = Math.max(1, ...genres.rows.map((r) => r.finished || r.reads));
  const vPages = Math.max(1, Math.ceil(ranking.length / 4)), vAt = Math.min(v, vPages - 1), vShown = ranking.slice(vAt * 4, vAt * 4 + 4);
  const habitRows: { icon: string; label: string; value?: string; detail?: string }[] = [
    { icon: 'flame', label: 'Most active month', value: habits.mostActiveMonth ? monthLabel(habits.mostActiveMonth.month) : undefined, detail: habits.mostActiveMonth ? (habits.anyTime ? hours(habits.mostActiveMonth.seconds) : `${habits.mostActiveMonth.pages} pages`) : undefined },
    { icon: 'calendar', label: 'Favorite reading day', value: habits.favoriteDay?.name, detail: habits.favoriteDay ? plural(habits.favoriteDay.days, 'reading day') : undefined },
    { icon: 'moon', label: 'Favorite reading hour', value: habits.topHour !== null ? hourLabel(habits.topHour) : undefined, detail: habits.topHour !== null ? plural(habits.timedSessions, 'timed session') : 'Needs three timed sessions' },
    { icon: 'timer', label: 'Longest session', value: habits.longestSession ? duration(habits.longestSession.seconds) : undefined, detail: 'pauses excluded' },
    { icon: 'chart', label: 'Average session', value: habits.averageSessionSeconds !== null ? duration(habits.averageSessionSeconds) : undefined, detail: 'timed sessions' },
    { icon: 'check', label: 'Most consistent month', value: habits.mostConsistentMonth ? monthLabel(habits.mostConsistentMonth.month) : undefined, detail: habits.mostConsistentMonth ? `read on ${habits.mostConsistentMonth.days} of ${habits.mostConsistentMonth.eligible} days` : 'Needs a month of 14+ days' },
    { icon: 'timer', label: 'Most time in a genre', value: fav.mostTime?.genre, detail: fav.mostTime ? hours(fav.mostTime.seconds) : undefined },
    { icon: 'book', label: 'Most pages in a genre', value: fav.mostPages?.genre, detail: fav.mostPages ? `${num(fav.mostPages.pages)} pages` : undefined },
  ];
  const hPages = Math.ceil(habitRows.length / 3), hAt = Math.min(h, hPages - 1);
  const stats: { icon: string; value: string; label: string }[] = [
    { icon: 'favorite', value: ratings.average !== null ? `${ratings.average} / 5` : '—', label: 'Avg. rating' },
    { icon: 'timer', value: speed.typicalDays !== null ? days(speed.typicalDays) : '—', label: 'Typical finish' },
    { icon: 'moon', value: topBand ? bandNames[topBand[0]] : '—', label: 'Favorite time' },
    { icon: 'edit', value: authors.authors.length ? String(authors.authors.length) : '—', label: 'Authors read' },
  ];
  const seriesCover = (id: string) => { const own = seriesMembers.filter((m) => m.series_id === id && m.book_id).map((m) => books.find((b) => b.id === m.book_id)).filter((b): b is Book => !!b); return own.find((b) => b.coverUrl) ?? own[0]; };
  const formatRows = formats.rows.filter((r) => r.reads);
  const pop = c.pop ?? c.primary, rule = mixColor(c.text, 0.12);
  const box = { borderWidth: 1, borderColor: c.border, borderRadius: 14, backgroundColor: c.surfaceSubtle } as const;

  return <View style={{ gap: 14 }}>
    <AtlasBand art="dna" kicker={`Your reading DNA · ${label}`} title={isPersona(persona) ? persona.title : 'Still taking shape'} line={isPersona(persona) ? persona.line : `Finish ${plural(persona.needed, 'more book')} with a genre to reveal it.`} stats={stats}>
      {traits.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>{traits.map((t) => <View key={t.title} accessibilityHint={t.evidence} style={{ paddingHorizontal: 10, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.primary, 0.35), backgroundColor: mixColor(c.primary, 0.16) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: c.text }}>{t.title}</Text></View>)}</View> : null}
    </AtlasBand>

    <Panel title="Genre breakdown" right={<Pager at={gAt} pages={gPages} onAt={setG} label="genres" />}>
      {!genres.rows.length ? <Muted>Add genres to your books to see their place in your reading life.</Muted> : <View style={{ alignItems: 'center', gap: 16 }}>
        <Donut size={128} slices={genres.rows.slice(0, 7).map((r) => ({ key: r.key, label: r.genre, value: r.finished || r.reads }))} main={genres.rows.length} sub={genres.rows.length === 1 ? 'genre' : 'genres'} label={`Genres by finished books: ${genres.rows.slice(0, 7).map((r) => `${r.genre} ${r.share}%`).join(', ')}`} />
        <View style={{ alignSelf: 'stretch', gap: 10 }}>{gShown.map((r) => { const i = genres.rows.indexOf(r), col = paletteAt(i < 7 ? i : 7), w = Math.max(4, Math.round((100 * (r.finished || r.reads)) / maxGenre));
          return <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: col }} />
            <Text numberOfLines={1} style={{ width: 92, fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.text }}>{r.genre}</Text>
            <View style={{ flex: 1, height: 9, borderRadius: 999, backgroundColor: mixColor(c.text, 0.09), overflow: 'hidden' }}><CssGradient css={`linear-gradient(90deg, ${mixColor(col, 0.6, '#ffffff')}, ${col})`} style={{ width: `${w}%`, height: '100%', borderRadius: 999 }} /></View>
            <Text style={{ fontSize: 12.5, color: c.muted, fontVariant: ['tabular-nums'] }}>{genres.finishedBooks ? `${r.share}%` : '—'} ({r.finished})</Text>
          </View>; })}</View>
      </View>}
      {genres.rows.length ? <Muted center size={11.5}>A book with several genres counts in each, so shares can add up to more than 100%{genres.overlapping ? ' (they do here)' : ''}.</Muted> : null}
    </Panel>

    <Panel title="Reading vibes" right={<Pager at={vAt} pages={vPages} onAt={setV} label="emojis" />}>
      {!ranking.length ? <Muted>{finishedBooks ? 'Add Book in Three Emojis to your finished books and their vibe collects here.' : `No finished books ${label} yet.`}</Muted>
        : <><View style={{ flexDirection: 'row', marginHorizontal: -5 }}>{vShown.map((e) => <View key={e.emoji} accessibilityLabel={`${e.emoji} on ${plural(e.books, 'book')}, used ${plural(e.reads, 'time')}`} style={{ width: '25%', paddingHorizontal: 5, alignItems: 'center', gap: 4 }}>
          <View style={{ width: 62, height: 62, borderRadius: 31, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: mixColor(pop, 0.45) }}>
            <CssGradient css={`radial-gradient(circle at 35% 30%, ${mixColor(c.primary, 0.3)}, ${mixColor(c.secondary, 0.14, c.surfaceControl)})`} style={{ position: 'absolute', inset: 0 }} />
            <Text style={{ fontSize: 30 }}>{e.emoji}</Text>
          </View>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: 14.5, color: c.text, fontVariant: ['tabular-nums'] }}>{finishedBooks ? Math.round((100 * e.books) / finishedBooks) : 0}%</Text>
          <Text style={{ fontSize: 11, color: c.muted }}>{plural(e.books, 'book')}</Text>
        </View>)}</View>
          <Muted center size={11.5}>Share of finished books with each emoji.</Muted></>}
    </Panel>

    <Panel title="Reading rhythm" right={<Muted size={12}>Weekday × hour</Muted>}>
      {!rhythm.total ? <Muted>Timed sessions will draw your week here.</Muted> : <View style={{ gap: 10 }}>
        <View accessibilityRole="image" accessibilityLabel={`Reading time by weekday and hour. Most on ${weekdayLabels[rhythm.topDay!]}s, around ${hourLabel(rhythm.topHour!)}.`} style={{ gap: 1 }}>
          <View style={{ flexDirection: 'row', gap: 1, height: 12 }}><View style={{ width: 32 }} />{Array.from({ length: 24 }, (_, hh) => <View key={hh} style={{ flex: 1, overflow: 'visible' }}>{hh % 6 === 0 ? <Text style={{ position: 'absolute', left: 0, top: 0, width: 60, fontSize: 8, color: c.muted }}>{hourLabel(hh)}</Text> : null}</View>)}</View>
          {rhythm.grid.map((row, d) => <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 1 }}>
            <Text style={{ width: 32, fontSize: 11, color: c.muted }}>{weekdayLabels[d]!.slice(0, 3)}</Text>
            {row.map((val, hh) => <View key={hh} style={{ flex: 1, aspectRatio: 1, minHeight: 6, borderRadius: 2, backgroundColor: mixColor(c.primary, val ? 0.15 + (0.85 * val) / maxCell : 0, c.surfaceControl) }} />)}
          </View>)}
        </View>
        {total > 0 ? <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: rule }}>
          <GradientText colors={[pop, c.secondary]} angle={120} letterSpacing={-1.1} fontFamily={fonts.editorial} fontSize={37} height={40}>{`${share}%`}</GradientText>
          <Text style={{ fontSize: 14.5, lineHeight: 20, color: c.muted }}>of your reading happens between <Text style={{ fontFamily: fonts.uiBold, color: pop }}>{hourLabel(best)} – {hourLabel((best + 6) % 24)}</Text></Text>
        </View> : null}
      </View>}
    </Panel>

    <Panel title="Reading habits" right={<Pager at={hAt} pages={hPages} onAt={setH} label="habits" />} gap={10}>
      <View style={{ gap: 8 }}>{habitRows.slice(hAt * 3, hAt * 3 + 3).map((r) => <View key={r.label} style={{ ...box, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 8, paddingRight: 12 }}>
        <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.primary, 0.14) }}><Icon name={r.icon} size={15} color={c.primary} /></View>
        <Text style={{ flex: 1, fontSize: 13.5, color: c.text }}>{r.label}</Text>
        {r.value ? <Text accessibilityHint={r.detail} numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 16, color: c.text }}>{r.value}</Text> : <Text style={{ fontSize: 12, color: c.muted }}>{r.detail ?? 'Not enough yet'}</Text>}
      </View>)}</View>
    </Panel>

    <Panel title="Finish speed" right={<Muted size={12}>Start to finish</Muted>}>
      {!speed.reads ? <Muted>Reads with a start and finish date will show how long stories stay with you.</Muted> : <View style={{ flexDirection: 'row', gap: 10 }}>
        {([['⚡', 'Fastest', speed.fastest!], ['🐢', 'Slowest', speed.slowest!]] as const).map(([emoji, name, x]) => <Pressable key={name} accessibilityRole="button" onPress={() => onOpenBook?.(x.book.bookId)} style={({ pressed }) => ({ ...box, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontSize: 26 }}>{emoji}</Text>
          <View style={{ flex: 1, minWidth: 0 }}><Text style={{ fontSize: 11.5, color: c.muted }}>{name}</Text><Text style={{ fontFamily: fonts.editorial, fontSize: 23, lineHeight: 26, color: c.text }}>{days(x.days)}</Text><Text numberOfLines={1} style={{ fontSize: 12, color: c.muted }}>{x.book.title}</Text></View>
        </Pressable>)}
      </View>}
    </Panel>

    <Panel title="Formats & series">
      {formats.reads ? <View>
        <View accessibilityRole="image" accessibilityLabel={formatRows.map((r) => `${r.label} ${r.share}%`).join(', ')} style={{ flexDirection: 'row', gap: 3, height: 16, borderRadius: 999, overflow: 'hidden' }}>
          {formatRows.map((r, i) => <CssGradient key={r.format} css={`linear-gradient(90deg, ${mixColor(paletteAt(i), 0.7, '#ffffff')}, ${paletteAt(i)})`} style={{ flexGrow: r.reads, flexBasis: 0, minWidth: 10 }} />)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 8 }}>{formatRows.map((r, i) => <View key={r.format} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: paletteAt(i) }} /><Text style={{ fontSize: 13, color: c.text }}>{r.label} <Text style={{ color: c.muted }}>{r.share}% ({r.reads})</Text></Text>
        </View>)}</View>
      </View> : <Muted>No finished reads {label} yet.</Muted>}
      {shelves.length ? <View accessibilityLabel="Series" style={{ flexDirection: 'row', gap: 8, paddingTop: 10, borderTopWidth: 1, borderColor: rule }}>
        {shelves.slice(0, 3).map(({ series: s, progress: p }) => <View key={s.id} accessibilityLabel={`${s.title}${p.availableTotal ? ` · ${p.completed} of ${p.availableTotal}` : ''}`} style={{ borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 6, borderBottomRightRadius: 6, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 5, shadowOffset: { width: 2, height: 4 } }}><BookCover book={seriesCover(s.id)} width={44} radius={0} /></View>)}
        {shelves.length > 3 ? <View style={{ width: 44, height: 66, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.26), alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 13, color: c.muted }}>+{shelves.length - 3}</Text></View> : null}
      </View> : null}
    </Panel>
  </View>;
}
