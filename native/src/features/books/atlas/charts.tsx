import { CardSky } from '@native/components/CardSky';
import React, { useState } from 'react';
import { CoverImage } from '@native/components/CoverImage';
import { Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Polygon, Polyline } from 'react-native-svg';
import type { Book } from '@/lib/whimsy/models';
import { completionEvents } from '@/lib/whimsy/reading-stats';
import { readOpinion } from '@/lib/whimsy/reading-cycles';
import { Text } from '@native/components/Text';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { AtlasMark, monthLabel, num, shortMonth } from './kit';
import { bestYear, MonthBooksSheet, YearBooksSheet } from './shelf';

/**
 * The Atlas overview's .muse-atlas-charts on a phone: a sideways carousel (each panel 86% wide, 14px apart, snapping) of
 * parts.tsx ActivityBars, Highlights.tsx RatingsByMonth and ReadingAtlas BooksAMonth. Values are Production's computed
 * styles at 390px: an 18-radius panel, a 26px value axis, a 104px plot (86px of bar, 4px gap, 14px labels).
 */
export type BarItem = { key: string; label: string; short: string; value: number; text: string };
const axisValue = (value: number, unit: 'time' | 'count' | 'rating') => unit === 'rating' ? `${Math.round(value * 10) / 10}★` : unit === 'time' ? (value >= 3600 ? `${+(value / 3600).toFixed(1)}h` : value >= 60 ? `${Math.round(value / 60)}m` : value > 0 ? `${Math.round(value)}s` : '0') : num(value);

export function ChartPanel({ title, sub, right, note, width, children }: { title: string; sub?: string; right?: React.ReactNode; note?: string; width?: number; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, width, borderRadius: 18, padding: 1 }}>
      <View style={{ flex: 1, borderRadius: 17, backgroundColor: c.surface, paddingVertical: 14, paddingHorizontal: 16, gap: 10 }}><CardSky radius={17} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <AtlasMark title={title} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: fonts.editorialSemibold, fontSize: 16, lineHeight: 18.4, color: c.cardInk }}>{title}</Text>
            {sub ? <Text numberOfLines={1} style={{ fontFamily: fonts.editorialSemibold, fontSize: 11.2, lineHeight: 12.88, color: c.cardMuted }}>{sub}</Text> : null}
          </View>
          {right}
        </View>
        <View style={{ flex: 1 }}>{children}</View>
        {note ? <Text numberOfLines={2} style={{ fontFamily: fonts.ui, fontSize: 11.2, lineHeight: 15.12, color: c.cardMuted }}>{note}</Text> : null}
      </View>
    </LinearGradient>
  );
}

export function ActivityBars({ title, sub, note, items, unit = 'count', max: fixedMax, variant = 'bars', width }: { title: string; sub?: string; note: string; items: BarItem[]; unit?: 'time' | 'count' | 'rating'; max?: number; variant?: 'bars' | 'area' | 'line'; width?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [active, setActive] = useState<number | null>(null);
  const [plotW, setPlotW] = useState(0);
  const max = fixedMax ?? Math.max(1, ...items.map((i) => i.value)), empty = items.every((i) => !i.value), n = items.length;
  const PLOT = 119 - 18, BAR = 86; // plot height above the 18px label band; bar area above the labels
  const halfLine = unit !== 'count' || max >= 4;
  const pts = items.map((it, k) => ({ x: ((k + 0.5) / n) * plotW, y: PLOT - (it.value / max) * PLOT, v: it.value }));
  const shown = active !== null ? items[active] : null;
  return (
    <ChartPanel title={title} sub={sub} note={note} width={width}>
      {empty ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.cardMuted }}>Nothing recorded in this window yet.</Text> : (
        <View style={{ flexDirection: 'row', gap: 8, paddingTop: 26 }}>
          <View style={{ width: 26, height: 119, paddingBottom: 18, justifyContent: 'space-between', alignItems: 'flex-end' }}>
            {[axisValue(max, unit), ...(halfLine ? [axisValue(unit === 'count' ? Math.round(max / 2) : max / 2, unit)] : []), '0'].map((t, i) => <Text key={i} style={{ fontFamily: fonts.ui, fontSize: 9.6, lineHeight: 14.4, color: c.cardMuted }}>{t}</Text>)}
          </View>
          <View style={{ flex: 1, height: 119 }} onLayout={(e) => setPlotW(e.nativeEvent.layout.width)}>
            {/* .muse-bars-grid: a line at the top, the middle and the baseline */}
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: PLOT, justifyContent: 'space-between' }}>
              {[0, ...(halfLine ? [1] : []), 2].map((k) => <View key={k} style={{ height: 1, backgroundColor: mixColor(c.cardInk, 0.12) }} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: 3, height: 104, alignItems: 'flex-end' }}>
              {items.map((it, k) => (
                <Pressable key={it.key} accessibilityRole="button" accessibilityLabel={`${it.label}: ${it.text}`} onPress={() => setActive(active === k ? null : k)} style={{ flex: 1, height: 104, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                  {variant === 'bars' ? <LinearGradient colors={[c.primary, mixColor(c.primary, 0.3, c.secondary)]} style={{ width: '100%', maxWidth: 28, height: Math.max(2, Math.round((it.value / max) * BAR)), borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, opacity: active === null || active === k ? 1 : 0.55 }} /> : <View style={{ height: BAR }} />}
                  <Text numberOfLines={1} style={{ position: 'absolute', bottom: 0, width: 56, left: '50%', marginLeft: -28, textAlign: 'center', fontFamily: fonts.ui, fontSize: 9.6, lineHeight: 14, color: c.cardMuted }}>{it.short}</Text>
                </Pressable>
              ))}
            </View>
            {variant !== 'bars' && n > 1 && plotW ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: plotW, height: PLOT }}>
                <Svg width={plotW} height={PLOT}>
                  {variant === 'area' ? <Polygon points={`${pts[0]!.x},${PLOT} ${pts.map((p) => `${p.x},${p.y}`).join(' ')} ${pts[n - 1]!.x},${PLOT}`} fill={mixColor(c.primary, 0.24)} /> : null}
                  <Polyline points={pts.filter((p) => variant !== 'line' || p.v > 0).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={variant === 'line' ? c.secondary : c.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                </Svg>
                {pts.map((p, k) => p.v > 0 ? <View key={k} style={{ position: 'absolute', left: p.x - (variant === 'line' ? 4 : 2.5), top: p.y - (variant === 'line' ? 4 : 2.5), width: variant === 'line' ? 8 : 5, height: variant === 'line' ? 8 : 5, borderRadius: 4, backgroundColor: c.pop, boxShadow: `0 0 0 2px ${c.surface}` }} /> : null)}
              </View>
            ) : null}
            {shown && active !== null && plotW ? (
              <View pointerEvents="none" style={{ position: 'absolute', left: Math.min(Math.max(pts[active]!.x - 60, 0), plotW - 120), top: Math.max(0, pts[active]!.y - 44), width: 120, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
                <Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: 11.5, color: c.cardInk }}>✦ {shown.text}</Text>
                <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: 10.5, color: c.cardMuted }}>{shown.label}</Text>
              </View>
            ) : null}
          </View>
        </View>
      )}
    </ChartPanel>
  );
}

const monthsOf = (year: string) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
const monthName = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${m}-01T12:00:00Z`));

/** Highlights.tsx RatingsByMonth: the average rating of the reads finished each month of the best-rated year. */
export function RatingsByMonth({ books, today, width }: { books: Book[]; today: string; width?: number }) {
  const year = bestYear(books, today, true), events = completionEvents(books).map((e) => ({ e, rating: readOpinion(e.book, e.completion).rating ?? 0 })).filter((x) => x.rating > 0 && x.e.completion.finishedOn?.startsWith(year));
  const items = monthsOf(year).map((m, i) => { const r = events.filter((x) => x.e.completion.finishedOn?.startsWith(m)), avg = r.length ? r.reduce((n, x) => n + x.rating, 0) / r.length : 0; return { key: m, label: `${monthName(m)} ${year}`, short: i % 2 === 0 ? shortMonth(m) : '', value: avg, text: r.length ? `${avg.toFixed(1)}★ average · ${r.length} rated` : 'No rated reads' }; });
  return <ActivityBars variant="line" title="Ratings" sub={`by month · ${year}`} note="The average star rating of the reads finished each month; months without a rated read are skipped" items={items} unit="rating" max={5} width={width} />;
}

/** ReadingAtlas BooksAMonth: a dot per month on a secondary→primary line, the latest cover finished that month above it. */
export function BooksAMonth({ books, year, onOpenBook, width }: { books: Book[]; year: string; onOpenBook?: (id: string) => void; width?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [openMonth, setOpenMonth] = useState<string | null>(null), [allBooks, setAllBooks] = useState(false);
  const events = completionEvents(books).filter((e) => e.completion.finishedOn?.startsWith(year));
  const months = monthsOf(year), best = Math.max(0, ...months.map((m) => events.filter((e) => e.completion.finishedOn.startsWith(m)).length));
  return (
    <ChartPanel title="Books a month" sub={`${year} · ${events.length} finished`} width={width}
      right={events.length ? <Pressable accessibilityRole="button" onPress={() => setAllBooks(true)} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}><Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.cardInk }}>See all</Text></Pressable> : null}>
      {!events.length ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.cardMuted }}>Books you finish in {year} gather here, month by month.</Text> : (
        <View accessibilityLabel={`Books finished each month of ${year}`} style={{ height: 132, flexDirection: 'row', alignItems: 'flex-end' }}>
          <LinearGradient colors={[c.secondary, c.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: '4%', right: '4%', bottom: 23.5, height: 2, borderRadius: 2 }} />
          {months.map((m) => { const list = events.filter((e) => e.completion.finishedOn.startsWith(m)), on = list.length > 0, top = list.length === best && best > 0; const last = list[list.length - 1]; return (
            <View key={m} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
              {last ? <Pressable accessibilityRole="button" accessibilityLabel={`${monthLabel(m)}: ${list.length} finished. Show the books`} onPress={() => list.length > 1 ? setOpenMonth(m) : onOpenBook?.(last.book.id)}
                style={{ width: 8, aspectRatio: 2 / 3, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderTopRightRadius: 4, borderBottomRightRadius: 4, overflow: 'hidden', backgroundColor: c.surfaceControl, boxShadow: '1px 3px 8px rgba(0,0,0,0.4)' }}>
                {last.book.coverUrl ? <CoverImage uri={last.book.coverUrl} style={{ width: '100%', height: '100%' }} /> : null}
                {list.length > 1 ? <View style={{ position: 'absolute', right: -6, top: -6, minWidth: 16, height: 16, paddingHorizontal: 3, borderRadius: 999, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 9.6, color: '#fff' }}>{list.length}</Text></View> : null}
              </Pressable> : null}
              <View style={{ width: on ? 12 : 9, height: on ? 12 : 9, borderRadius: 6, marginBottom: 1, backgroundColor: on ? (top ? c.pop : c.primary) : mixColor(c.cardInk, 0.3, c.surface), ...(on ? { boxShadow: `0 0 0 3px ${mixColor(c.primary, 0.25)}` } : null) }} />
              <Text style={{ fontFamily: fonts.ui, fontSize: 9.28, lineHeight: 13.92, color: c.cardMuted }}>{shortMonth(m).slice(0, 3)}</Text>
            </View>); })}
        </View>
      )}
      <MonthBooksSheet books={books} month={openMonth} onClose={() => setOpenMonth(null)} onOpenBook={onOpenBook} />
      <YearBooksSheet books={books} year={allBooks ? year : null} onClose={() => setAllBooks(false)} onOpenBook={onOpenBook} />
    </ChartPanel>
  );
}

/** .muse-atlas-charts: 86%-wide panels side by side, 14px apart, snapping to each. */
export function ChartCarousel({ children }: { children: (width: number) => React.ReactNode[] }) {
  const [w, setW] = useState(0);
  const win = useWindowDimensions();
  const width = Math.round((w || win.width - 56) * 0.86);
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width + 14} decelerationRate="fast" contentContainerStyle={{ gap: 14, paddingBottom: 6 }}>
      {children(width)}
    </ScrollView>
  </View>;
}
