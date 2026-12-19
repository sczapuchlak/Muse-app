import React from 'react';
import { CalCover } from './calendar';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { DateRange } from '@/lib/whimsy/reading-stats';
import { bookSuperlatives, favoriteGenres, genreBreakdown, genrePersona, readingHabits, hourLabel, type Persona } from '@/lib/whimsy/reading-dna';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { compactTime, num, paletteAt, plural } from './kit';

const isPersona = (p: Persona | { needed: number }): p is Persona => 'title' in p;
const monthName = (month: string) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${month}-01T12:00:00Z`));
const STAR = 'M50 34 Q53 47 66 50 Q53 53 50 66 Q47 53 34 50 Q47 47 50 34Z';

/** Highlights3.tsx Constellation: the reading personality's mark, seeded by its title. */
function Constellation({ seed = '' }: { seed?: string }) {
  const { theme } = useTheme(), c = theme.c, pop = c.pop ?? '#ffc36b';
  const seedNum = [...seed].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7), rnd = (i: number) => (((Math.sin(seedNum * 12.9898 + i * 78.233) * 43758.5453) % 1) + 1) % 1;
  const n = seed ? 5 + Math.floor(rnd(0) * 3) : 5;
  const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2 + (rnd(i + 1) - 0.5) * 0.5, r = 26 + rnd(i + 11) * 14; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)] as const; });
  return <Svg width={84} height={84} viewBox="0 0 100 100" style={{ overflow: 'visible' }}>
    <Circle cx={50} cy={50} r={46} fill={mixColor(c.primary, 0.1, 'transparent')} stroke={mixColor(c.primary, 0.55, 'transparent')} strokeWidth={1.2} />
    {pts.map(([x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]!; return <Line key={i} x1={x} y1={y} x2={nx} y2={ny} stroke={mixColor(c.secondary, 0.6, 'transparent')} strokeWidth={0.8} strokeDasharray="2 2" />; })}
    {pts.map(([x, y], i) => <Circle key={`s${i}`} cx={x} cy={y} r={2.6} fill="#fff" />)}
    <Path d={STAR} fill={pop} />
  </Svg>;
}

/** Highlights3.tsx HourMoon: a crescent over a dashed dial, the favourite hour beside it. */
function HourMoon({ label }: { label: string }) {
  const { theme } = useTheme(), c = theme.c, pop = c.pop ?? '#ff8a5c';
  return <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={96} height={96} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
      <Circle cx={50} cy={50} r={44} fill="none" stroke={mixColor(c.text, 0.4, 'transparent')} strokeWidth={1.6} strokeDasharray="1 5" strokeLinecap="round" />
      <Path d="M58 18a33 33 0 1 0 24 52A28 28 0 0 1 58 18z" fill={mixColor(c.primary, 0.6, pop)} opacity={0.85} />
      <Path d="M70 26 Q71.5 31 76 32 Q71.5 33 70 38 Q68.5 33 64 32 Q68.5 31 70 26Z" fill={pop} />
    </Svg>
    <Text style={{ marginLeft: 20, fontFamily: fonts.editorial, fontSize: 20, color: c.text, textShadowColor: 'rgba(0,0,0,.6)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 2 } }}>{label}</Text>
  </View>;
}

/** .muse-hl3-col h4: an accent glyph and an editorial heading; columns stack with a hairline between below 700px. */
function Col({ glyph, title, first, children }: { glyph: string; title: string; first?: boolean; children: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ gap: 12, paddingTop: first ? 0 : 14, borderTopWidth: first ? 0 : 1, borderColor: mixColor(c.text, 0.1, 'transparent') }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
      <Text style={{ fontSize: 17, color: c.pop ?? c.primary }}>{glyph}</Text>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>{title}</Text>
    </View>
    {children}
  </View>;
}

/**
 * components/whimsy/atlas/Highlights3.tsx (OverviewHighlights) at phone width: one panel in three parts stacked —
 * Reader portrait, Book superlatives (grouped by book, up to three covers), Reading rhythm (the week's bars, the
 * favourite hour as a moon, the busiest stretch and longest sitting). Same functions, honest empty states.
 */
export function OverviewHighlights({ books, sessions, range, label, today }: { books: Book[]; sessions: ReadingSession[]; range: DateRange | null; label: string; today: string }) {
  const { theme } = useTheme(), c = theme.c, pop = c.pop ?? '#ff8a5c';
  const sup = bookSuperlatives(books, sessions, range), habits = readingHabits(sessions, range, today), genres = genreBreakdown(books, sessions, range), fav = favoriteGenres(genres.rows), persona = genrePersona(books, range);
  const explored = genres.rows.filter((g) => g.finished), week = habits.weekdays.map((w) => (habits.anyTime ? w.seconds : w.days)), wmax = Math.max(1, ...week), hot = habits.favoriteDay ? habits.favoriteDay.index : -1;
  const marks: { book: Book; label: string; value: string; icon: string }[] = [
    ...(sup.longest ? [{ book: sup.longest.book, label: 'Longest book', value: `${num(sup.longest.book.totalPages ?? 0)} pages`, icon: 'book' }] : []),
    ...(sup.shortest ? [{ book: sup.shortest.book, label: 'Shortest book', value: `${num(sup.shortest.book.totalPages ?? 0)} pages`, icon: 'bookmark' }] : []),
    ...(sup.highestRated ? [{ book: sup.highestRated.book, label: 'Highest rated', value: `${sup.highestRated.rating}/5`, icon: 'favorite' }] : []),
    ...(sup.mostTime ? [{ book: sup.mostTime.book, label: 'Most time with', value: compactTime(sup.mostTime.seconds), icon: 'timer' }] : []),
    ...(sup.fastest ? [{ book: sup.fastest.book, label: 'Fastest finish', value: plural(sup.fastest.days, 'day'), icon: 'flame' }] : [])];
  const groups = [...marks.reduce((m, x) => { const g = m.get(x.book.id) ?? { book: x.book, marks: [] as typeof marks }; g.marks.push(x); m.set(x.book.id, g); return m; }, new Map<string, { book: Book; marks: typeof marks }>()).values()].sort((a, b) => b.marks.length - a.marks.length);
  const shown = groups.slice(0, 3), one = shown.length === 1;
  const ic = (chart: string, name: string) => <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(chart, 0.16, 'transparent'), borderWidth: 1, borderColor: mixColor(chart, 0.4, 'transparent') }}><Icon name={name} size={17} color={chart} /></View>;
  const sep = <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: mixColor(c.text, 0.12, 'transparent') }} />;
  const small = (t: string) => <Text style={{ fontSize: 11.5, color: c.muted }}>{t}</Text>;
  return <Card>
    <View style={{ gap: 14, padding: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderColor: mixColor(c.text, 0.1, 'transparent') }}>
        <Text style={{ fontSize: 21, color: c.pop ?? '#ffc36b' }}>✦</Text>
        <Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 22.4, lineHeight: 28, color: c.text }}>Highlights</Text>
        <Text style={{ fontSize: 11.52, lineHeight: 17.28, color: c.muted }}>{label}</Text>
      </View>

      <Col glyph="✦" title="Reader portrait" first>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Constellation seed={isPersona(persona) ? persona.title : ''} />
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            {small('Reading personality')}
            {isPersona(persona) ? <>
              <Text style={{ fontFamily: fonts.editorialBold, fontSize: 21.6, lineHeight: 23.8, color: c.text }}>{persona.title}</Text>
              <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 13.5, color: c.muted }}>{persona.line}</Text>
            </> : <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 13.5, color: c.muted }}>Finish {plural(persona.needed, 'more book')} with a genre to reveal your personality.</Text>}
          </View>
        </View>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            {ic(c.chart4, 'tag')}
            <View style={{ flexShrink: 1, gap: 1 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: c.text }}>{fav.mostRead?.genre ?? '—'}</Text>{small('Favorite genre')}</View>
            {fav.mostRead ? <>{sep}<Text style={{ fontSize: 12, color: c.muted }}>{plural(fav.mostRead.reads, 'finished read')}</Text></> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            {ic(c.chart2, 'chart')}
            <View style={{ flexDirection: 'row', gap: 6 }}>{explored.slice(0, 6).map((g, i) => <View key={g.key} style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: paletteAt(i), shadowColor: paletteAt(i), shadowOpacity: 0.8, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } }} />)}</View>
            {explored.length ? sep : null}
            <Text style={{ fontSize: 12, color: c.muted }}>{explored.length ? `${plural(explored.length, 'genre')} explored` : 'No genres yet'}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            {ic(c.chart1, 'timer')}
            <View style={{ flexShrink: 1, gap: 1 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: c.text }}>{fav.mostTime ? `${fav.mostTime.genre} · ${compactTime(fav.mostTime.seconds)}` : '—'}</Text>{small('Most time in a genre')}</View>
          </View>
        </View>
      </Col>

      <Col glyph="♕" title="Book superlatives">
        {!groups.length ? <Text style={{ fontSize: 13.5, color: c.muted }}>Finish a book with its page count and these fill in.</Text> : <View style={{ gap: 12 }}>
          <View style={{ flexDirection: one ? 'column' : 'row', gap: 14 }}>
            {shown.map((g) => <View key={g.book.id} style={one ? { flexDirection: 'row', gap: 14, alignItems: 'flex-start' } : { flex: 1, minWidth: 0, gap: 6 }}>
              {/* .muse-hl3-cover: 2/3, radius 4 8 8 4, 3px 8px 18px -4px rgba(0,0,0,.55) */}
              <View style={{ width: one ? 88 : '100%', aspectRatio: 2 / 3, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', backgroundColor: c.surfaceControl, boxShadow: '3px 8px 18px -4px rgba(0,0,0,0.55)' }}><CalCover book={g.book} top /></View>
              <View style={{ flex: one ? 1 : undefined, minWidth: 0, gap: 2 }}>
                <Text numberOfLines={2} style={{ fontFamily: fonts.editorialBoldItalic, fontSize: 15.68, lineHeight: 18.8, color: c.cardInk }}>{g.book.title}</Text>
                {g.book.author ? <Text style={{ fontFamily: fonts.ui, fontSize: 12.16, lineHeight: 18.24, color: c.cardMuted }}>by {g.book.author}</Text> : null}
                <View style={{ gap: 6, marginTop: 4 }}>{g.marks.map((m) => <View key={m.label} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ width: 15, height: 15, marginTop: 1 }}><Icon name={m.icon} size={15} color={c.primary} /></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontFamily: fonts.ui, fontSize: 12.48, lineHeight: 16.85, color: c.pop }}>{m.label}</Text>
                    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.48, lineHeight: 16.85, color: c.cardInk }}>{m.value}</Text>
                  </View>
                </View>)}</View>
              </View>
            </View>)}
          </View>
          {groups.length > 3 ? <View style={{ gap: 6 }}>{groups.slice(3).flatMap((g) => g.marks.map((m) => <View key={g.book.id + m.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name={m.icon} size={15} color={c.primary} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 12.8, lineHeight: 19.2, color: c.cardMuted }}>{m.label} · <Text style={{ fontFamily: fonts.uiSemibold, color: c.cardInk }}>{g.book.title}</Text> · {m.value}</Text>
          </View>))}</View> : null}
        </View>}
      </Col>

      <Col glyph="☾" title="Reading rhythm">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1.2, alignItems: 'center', gap: 2, paddingRight: 14, borderRightWidth: 1, borderColor: mixColor(c.text, 0.1, 'transparent') }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, width: '100%', height: 74, marginBottom: 18 }}>
              {week.map((v, i) => <View key={i} style={{ flex: 1, height: `${Math.max(10, Math.round((100 * v) / wmax))}%` }}>
                <View style={{ flex: 1, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, overflow: 'hidden', backgroundColor: i === hot ? undefined : mixColor(c.primary, 0.34, 'transparent'), ...(i === hot ? { shadowColor: pop, shadowOpacity: 0.6, shadowRadius: 7, shadowOffset: { width: 0, height: 0 } } : null) }}>
                  {i === hot ? <CssGradient css={`linear-gradient(180deg, ${c.secondary}, ${pop})`} style={{ position: 'absolute', inset: 0 }} /> : null}
                </View>
                <Text style={{ position: 'absolute', bottom: -17, left: 0, right: 0, textAlign: 'center', fontSize: 10, color: c.muted }}>{'MTWTFSS'[i]}</Text>
              </View>)}
            </View>
            {small('Favorite reading day')}
            <Text style={{ fontFamily: fonts.editorial, fontSize: 20, lineHeight: 23, color: c.text }}>{habits.favoriteDay?.name ?? '—'}</Text>
            {habits.favoriteDay ? small(plural(habits.favoriteDay.days, 'reading day')) : null}
          </View>
          <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <HourMoon label={habits.topHour !== null ? hourLabel(habits.topHour) : '—'} />
            <Text style={{ textAlign: 'center', fontSize: 12, color: c.muted }}>{habits.topHour !== null ? 'Favorite reading hour' : 'Needs three timed sessions'}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 12, paddingTop: 12, borderTopWidth: 1, borderColor: mixColor(c.text, 0.1, 'transparent') }}>
          <View style={{ flex: 1.3, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Icon name="calendar" size={20} color={pop} />
            <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 16, color: c.text }}>{habits.mostActiveMonth ? `${monthName(habits.mostActiveMonth.month)} · ${habits.anyTime ? compactTime(habits.mostActiveMonth.seconds) : `${habits.mostActiveMonth.pages} pages`}` : '—'}</Text>{small('Busiest stretch')}</View>
          </View>
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Icon name="timer" size={20} color={pop} />
            <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 16, color: c.text }}>{habits.longestSession ? compactTime(habits.longestSession.seconds) : '—'}</Text>{small('Longest sitting')}</View>
          </View>
        </View>
      </Col>
    </View>
  </Card>;
}
