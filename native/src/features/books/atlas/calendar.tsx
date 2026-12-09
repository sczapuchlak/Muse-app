import React, { useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { shiftDate } from '@/lib/dates';
import { activeSeconds, endOfPeriod, validCoverUrl } from '@/lib/whimsy/books';
import { completionEvents } from '@/lib/whimsy/reading-stats';
import { Text } from '@native/components/Text';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * components/whimsy/atlas/CoverCalendar.tsx on a phone, from CoverCalendar.css as Production computes it at 390px:
 * a 26-radius glass card; a seasonal header (‹ Month year ›, then the Month | Year toggle); three stats; a Monday-first grid
 * whose read days show the book's cover with the date in a dark pill, today ringed in the primary, a ✦ on finishing days.
 */
const SEASON = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'] as const;
const monthName = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${m}-01T12:00:00Z`));
const shortName = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(`${m}-01T12:00:00Z`));
const longDay = (d: string) => new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
const shiftMonth = (month: string, by: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(Date.UTC(y!, m! - 1 + by, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const SPARKS: [number, number, number][] = [[0.08, 0.22, 6], [0.23, 0.7, 4], [0.38, 0.3, 3], [0.62, 0.18, 6], [0.74, 0.66, 4], [0.88, 0.34, 3]];

/** .muse-cal-cover-blank / img: the cover, or the title in the editorial face when there is none. */
export function CalCover({ book, size = 9.92, top }: { book: Pick<Book, 'title' | 'coverUrl'> | undefined; size?: number; /** title at the top, as an unsized blank cover lays out */ top?: boolean }) {
  const { theme } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  if (book?.coverUrl && validCoverUrl(book.coverUrl) && failed !== book.coverUrl) return <Image source={{ uri: book.coverUrl }} resizeMode="contain" onError={() => setFailed(book.coverUrl ?? null)} style={{ width: '100%', height: '100%', borderRadius: 3 }} accessibilityIgnoresInvertColors />;
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: top ? 'flex-start' : 'center', padding: 4, overflow: 'hidden' }}><Text style={{ fontFamily: fonts.editorial, fontSize: size, lineHeight: size * 1.1, textAlign: 'center', color: theme.c.cardInk }}>{book?.title?.slice(0, 22) ?? 'Book'}</Text></View>;
}

function SeasonHead({ season, children }: { season: (typeof SEASON)[number]; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  const a = season === 'winter' ? mixColor(c.inkPrimary, 0.8, '#ffffff') : season === 'spring' ? mixColor(c.pop, 0.8, '#ffffff') : season === 'summer' ? mixColor('#ffc65c', 0.75, c.primary) : mixColor('#e08a3c', 0.75, c.primary);
  const b = season === 'winter' ? mixColor(c.secondary, 0.7, '#7a8cff') : season === 'spring' ? mixColor('#8fd3a8', 0.7, c.secondary) : season === 'summer' ? mixColor('#ff8f6b', 0.6, c.pop) : mixColor('#9c3b5a', 0.7, c.secondary);
  const leaf = season === 'autumn' || season === 'spring';
  const [box, setBox] = useState({ w: 0, h: 0 });
  return (
    <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ paddingVertical: 10, paddingHorizontal: 14, rowGap: 8, overflow: 'hidden' }}>
      {/* linear-gradient(120deg, a, b) under radial-gradient(70% 120% at 15% 0, a+15% white, transparent 70%); inset 0 -60px 80px -40px .28 black */}
      <LinearGradient colors={[a, b]} start={{ x: 0.21, y: 0.12 }} end={{ x: 0.79, y: 0.88 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      {box.w ? <Svg width={box.w} height={box.h} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Defs><RadialGradient id="calA" gradientUnits="userSpaceOnUse" cx={box.w * 0.15} cy={0} fx={box.w * 0.15} fy={0} r={box.w * 0.7} rx={box.w * 0.7} ry={box.h * 1.2}><Stop offset="0" stopColor={mixColor(a, 0.85, '#ffffff')} stopOpacity={1} /><Stop offset="0.7" stopColor={a} stopOpacity={0} /></RadialGradient></Defs>
        <Rect x={0} y={0} width={box.w} height={box.h} fill="url(#calA)" />
      </Svg> : null}
      <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.2)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 44 }} />
      {box.w ? SPARKS.map(([x, y, s], i) => <View key={i} pointerEvents="none" style={leaf ? { position: 'absolute', left: x * box.w, top: y * box.h, width: 10, height: 10, borderTopLeftRadius: 6, borderBottomRightRadius: 6, transform: [{ rotate: '25deg' }], backgroundColor: mixColor(b, 0.6, '#ffffff') }
        : { position: 'absolute', left: x * box.w, top: y * box.h, width: s, height: s, borderRadius: s, backgroundColor: 'rgba(255,255,255,0.8)', boxShadow: '0 0 10px rgba(255,255,255,0.8)' }} />) : null}
      {children}
    </View>
  );
}

function NavButton({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6}
    style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
    <Text style={{ fontFamily: fonts.ui, color: '#fff', fontSize: 18.4, lineHeight: 22, marginTop: -2 }}>{glyph}</Text>
  </Pressable>;
}

export function CoverCalendar({ books, sessions, month, setMonth, today, onOpenBook, lockView }: { books: Book[]; sessions: ReadingSession[]; month: string; setMonth: (m: string) => void; today: string; onOpenBook?: (id: string) => void; lockView?: 'month' | 'year' }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [chosen, setView] = useState<'month' | 'year'>('month');
  const view = lockView ?? chosen;
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const first = `${month}-01`, last = endOfPeriod(first, 'month'), length = Number(last.slice(-2)), offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const days = useMemo(() => { const map = new Map<string, { books: string[]; seconds: number; pages: number }>(); for (const s of sessions) { if (s.date < first || s.date > last) continue; const d = map.get(s.date) ?? { books: [], seconds: 0, pages: 0 }; if (!d.books.includes(s.bookId)) d.books.push(s.bookId); d.seconds += activeSeconds(s.activeSegments); d.pages += s.pages; map.set(s.date, d); } return map; }, [sessions, first, last]);
  const finished = useMemo(() => { const map = new Map<string, string[]>(); for (const e of completionEvents(books)) { const d = e.completion.finishedOn; if (!d || d < first || d > last) continue; map.set(d, [...(map.get(d) ?? []), e.book.id]); } return map; }, [books, first, last]);
  const pages = [...days.values()].reduce((n, d) => n + d.pages, 0), finishedCount = [...finished.values()].reduce((n, l) => n + l.length, 0), elapsed = month === today.slice(0, 7) ? Number(today.slice(-2)) : length;
  const season = SEASON[Number(month.slice(5, 7)) - 1]!;
  const cells: (string | null)[] = [...Array.from({ length: offset }, () => null), ...Array.from({ length }, (_, i) => shiftDate(first, i))];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const year = month.slice(0, 4);
  const stat = (value: string, label: string, i: number) => <View key={label} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 4, borderLeftWidth: i ? 1 : 0, borderColor: c.border }}>
    <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 20, lineHeight: 20, color: c.cardInk, fontVariant: ['tabular-nums'] }}>{value}</Text>
    <Text style={{ fontFamily: fonts.ui, fontSize: 9.6, lineHeight: 14.4, letterSpacing: 1.15, textTransform: 'uppercase', color: c.cardMuted }}>{label}</Text>
  </View>;
  return (
    <View style={{ borderRadius: 26, borderWidth: 1, borderColor: c.border, overflow: 'hidden', backgroundColor: c.surfaceSubtle }}>
      <SeasonHead season={season}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {view === 'month' ? <NavButton label="Previous month" glyph="‹" onPress={() => setMonth(shiftMonth(month, -1))} /> : <NavButton label="Previous year" glyph="‹" onPress={() => setMonth(`${Number(year) - 1}-${month.slice(5)}`)} />}
          <View accessibilityRole="header" style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8 }}>
            <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 20.8, lineHeight: 24, letterSpacing: -0.62, color: '#fff', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 14, textShadowOffset: { width: 0, height: 2 } }}>{view === 'month' ? monthName(month) : year}</Text>
            <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 11.84, letterSpacing: 2.37, color: '#fff', opacity: 0.9, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 14 }}>{view === 'month' ? year : 'in books'}</Text>
          </View>
          {view === 'month' ? <NavButton label="Next month" glyph="›" disabled={month >= today.slice(0, 7)} onPress={() => setMonth(shiftMonth(month, 1))} />
            : <NavButton label="Next year" glyph="›" disabled={year >= today.slice(0, 4)} onPress={() => { const next = `${Number(year) + 1}-${month.slice(5)}`; setMonth(next > today.slice(0, 7) ? today.slice(0, 7) : next); }} />}
        </View>
        {!lockView ? <View accessibilityRole="radiogroup" accessibilityLabel="Calendar view" style={{ alignSelf: 'center', flexDirection: 'row', gap: 2, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', backgroundColor: 'rgba(0,0,0,0.18)' }}>
          {(['month', 'year'] as const).map((v) => { const on = view === v; return <Pressable key={v} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setView(v)} style={{ minHeight: 28, paddingHorizontal: 12, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? 'rgba(255,255,255,0.92)' : 'transparent' }}>
            <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.ui, fontSize: 14, color: on ? '#1d1840' : '#fff' }}>{v === 'month' ? 'Month' : 'Year'}</Text>
          </Pressable>; })}
        </View> : null}
      </SeasonHead>
      {view === 'year' ? <ReadingYear books={books} year={year} onOpenMonth={(m) => { setMonth(m); setView('month'); }} /> : (
        <View style={{ paddingTop: 14, paddingHorizontal: 12, paddingBottom: 16, gap: 8 }}>
          <View style={{ flexDirection: 'row' }}>{[stat(String(finishedCount), finishedCount === 1 ? 'book finished' : 'books finished', 0), stat(pages.toLocaleString('en-US'), 'pages', 1), stat(String(elapsed ? Math.round(pages / elapsed) : 0), 'pages / day', 2)]}</View>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 4 }}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <Text key={d} style={{ flex: 1, paddingVertical: 2, textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: 9.6, lineHeight: 14.4, letterSpacing: 0.96, textTransform: 'uppercase', color: c.cardMuted }}>{d}</Text>)}</View>
            {rows.map((row, ri) => <View key={ri} style={{ flexDirection: 'row', gap: 4 }}>{row.map((date, i) => {
              if (!date) return <View key={`e${i}`} style={{ flex: 1 }} />;
              const day = days.get(date), ids = day?.books ?? [], done = finished.get(date) ?? [], shown = ids.length ? ids : done, n = Math.min(shown.length, 2);
              const isToday = date === today;
              return <Pressable key={date} accessibilityRole="button" disabled={!shown.length} onPress={() => { if (shown[0]) onOpenBook?.(shown[0]); }}
                accessibilityLabel={`${longDay(date)}${ids.length ? `, read ${ids.map((id) => byId.get(id)?.title ?? 'a book').join(' and ')}` : ''}${done.length ? ', finished a book' : ''}`}
                style={{ flex: 1, aspectRatio: 1 / 1.15, borderRadius: 7, borderWidth: 1, borderColor: isToday ? c.primary : c.border, overflow: 'hidden', backgroundColor: mixColor(c.surfaceControl, 0.8), opacity: date > today ? 0.45 : 1, alignItems: 'center', justifyContent: 'center', ...(isToday ? { boxShadow: `0 0 0 1px ${c.primary}` } : null) }}>
                {n === 1 ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: 3 }}><CalCover book={byId.get(shown[0]!)} /></View> : null}
                {n === 2 ? shown.slice(0, 2).map((id, k) => <View key={id} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, ...(k === 0 ? { right: '50%' } : { left: '50%' }) }}><CalCover book={byId.get(id)} /></View>) : null}
                {n ? <View style={{ position: 'absolute', left: 3, top: 2, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.56, lineHeight: 15.84, color: '#fff', fontVariant: ['tabular-nums'] }}>{Number(date.slice(-2))}</Text></View>
                  : <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 13.6, lineHeight: 20.4, color: c.cardMuted, fontVariant: ['tabular-nums'] }}>{Number(date.slice(-2))}</Text>}
                {done.length ? <LinearGradient colors={[c.pop, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', right: 2, bottom: 2, width: 15, height: 15, borderRadius: 7.5, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }}><Text style={{ color: '#fff', fontSize: 8.8, lineHeight: 11 }}>✦</Text></LinearGradient> : null}
                {shown.length > 2 ? <View style={{ position: 'absolute', right: 4, top: 4, paddingHorizontal: 5, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.55)' }}><Text style={{ color: '#fff', fontSize: 10.56 }}>+{shown.length - 2}</Text></View> : null}
              </Pressable>;
            })}</View>)}
          </View>
        </View>
      )}
    </View>
  );
}

/** ReadingYear (data-embedded): twelve months in one column on a phone, each a short shelf of the covers finished in it. */
export function ReadingYear({ books, year, onOpenMonth }: { books: Book[]; year: string; onOpenMonth: (month: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const events = completionEvents(books).filter((e) => e.completion.finishedOn?.startsWith(year)).sort((a, b) => (a.completion.finishedOn ?? '').localeCompare(b.completion.finishedOn ?? ''));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  return (
    <View style={{ paddingTop: 14, paddingHorizontal: 12, paddingBottom: 16, gap: 4 }}>
      <Text style={{ marginBottom: 6, fontFamily: fonts.ui, fontSize: 13.44, color: c.cardMuted, fontVariant: ['tabular-nums'] }}>{events.length} {events.length === 1 ? 'book' : 'books'} finished in {year}</Text>
      {months.map((m) => { const list = events.filter((e) => e.completion.finishedOn?.startsWith(m)); return (
        <Pressable key={m} accessibilityRole="button" accessibilityLabel={`${monthName(m)}: ${list.length} finished`} onPress={() => onOpenMonth(m)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 12, backgroundColor: pressed ? mixColor(c.surfaceControl, 0.7) : 'transparent' })}>
          <Text style={{ width: 42, fontFamily: fonts.uiSemibold, fontSize: 12.48, letterSpacing: 1, textTransform: 'uppercase', color: c.cardMuted }}>{shortName(m)}</Text>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 4, minHeight: 46, paddingTop: 4, paddingHorizontal: 8, borderBottomWidth: 3, borderColor: mixColor(c.primary, 0.3, c.border), borderRadius: 4 }}>
            {list.length ? list.slice(0, 8).map((e, i) => <View key={`${e.book.id}-${i}`} style={{ width: 32, aspectRatio: 2 / 3, borderRadius: 3, overflow: 'hidden', backgroundColor: mixColor(c.primary, 0.3, c.surface), boxShadow: '2px 3px 6px rgba(0,0,0,0.25)' }}><CalCover book={e.book} size={7} /></View>) : <View style={{ height: 2 }} />}
            {list.length > 8 ? <Text style={{ alignSelf: 'center', fontSize: 11.52, color: c.cardMuted }}>+{list.length - 8}</Text> : null}
          </View>
        </Pressable>); })}
    </View>
  );
}
