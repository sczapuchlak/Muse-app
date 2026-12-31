import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Book } from '@/lib/whimsy/models';
import type { BookRef } from '@/lib/whimsy/atlas-insights';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Sheet } from '@native/components/Screen';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { BookCover, plural, yearDate } from './kit';

export type BandStat = { icon: string; value: string; label: string };
export type BandArtKind = 'overview' | 'patterns' | 'milestones' | 'dna';
const spark = 'M0 -9 Q1.6 -1.6 9 0 Q1.6 1.6 0 9 Q-1.6 1.6 -9 0 Q-1.6 -1.6 0 -9Z';

/** AtlasBand.tsx BandArt (and Reading DNA's moon over clouds): each Atlas page's own little scene, 60×50 on a phone. */
export function BandArt({ kind }: { kind: BandArtKind }) {
  const { theme } = useTheme(), c = theme.c, pop = c.pop ?? '#ffc36b', g = `band-${kind}`;
  const glow = Platform.OS === 'web' ? { filter: `drop-shadow(0 0 10px ${mixColor(pop, 0.7)})` } : { shadowColor: pop, shadowOpacity: 0.7, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } };
  if (kind === 'dna') return <View style={{ width: 56, height: 48 }}>
    <Svg width={40} height={40} viewBox="0 0 64 64" style={{ position: 'absolute', left: 8, top: 0, ...(Platform.OS === 'web' ? { filter: `drop-shadow(0 0 14px ${mixColor(pop, 0.7)})` } : { shadowColor: pop, shadowOpacity: 0.7, shadowRadius: 14 }) } as never}><Path d="M40 8a22 22 0 1 0 16 34A19 19 0 0 1 40 8z" fill={pop} /></Svg>
    {([[0, 34, 2, 1], [18, 39, 8, 0.85], [10, 23, 14, 0.6]] as const).map(([left, width, bottom, opacity], i) =>
      <CssGradient key={i} css={`linear-gradient(180deg, ${mixColor(c.primary, 0.7, '#ffffff')}, ${mixColor(c.secondary, 0.7)})`} radius={999} style={{ position: 'absolute', left, width, bottom, height: 14, borderRadius: 999, opacity }} />)}
  </View>;
  const line = { fill: 'none', stroke: mixColor('#ffffff', 0.55), strokeWidth: 1.4, strokeLinecap: 'round' } as const;
  const grad = <Defs><LinearGradient id={g} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={c.primary} /><Stop offset="1" stopColor={c.secondary} /></LinearGradient></Defs>;
  return <View style={{ width: 60, height: 50 }}><Svg width={60} height={50} viewBox="0 0 76 64" style={{ overflow: 'visible', ...glow } as never}>{grad}
    {kind === 'overview' ? <G>
      <Path transform="translate(38 16)" d={spark} fill={pop} /><Circle cx={22} cy={12} r={1.6} fill={pop} opacity={0.8} /><Circle cx={56} cy={20} r={1.3} fill={pop} opacity={0.8} />
      <Path fill={`url(#${g})`} d="M38 36c-8-5-18-6-28-4v24c10-2 20-1 28 4z" /><Path fill={`url(#${g})`} opacity={0.78} d="M38 36c8-5 18-6 28-4v24c-10-2-20-1-28 4z" />
      <Path {...line} d="M16 38c6-1 12-.4 18 2M16 44c6-1 12-.4 18 2M42 40c6-2.4 12-3 18-2M42 46c6-2.4 12-3 18-2" />
    </G> : kind === 'patterns' ? <G>
      <Circle cx={38} cy={34} r={15} fill={pop} /><Path d="M38 8v6M20 16l4 4M56 16l-4 4M12 32h6M58 32h6" fill="none" stroke={pop} strokeWidth={2.4} strokeLinecap="round" opacity={0.75} />
      <Path fill="none" stroke={`url(#${g})`} strokeWidth={5} strokeLinecap="round" d="M6 42c6-5 12-5 18 0s12 5 18 0 12-5 18 0 8 4 10 2" />
      <Path fill="none" stroke={`url(#${g})`} strokeWidth={4} strokeLinecap="round" opacity={0.7} d="M10 52c6-4 11-4 16 0s11 4 16 0 11-4 16 0 6 3 8 1" />
    </G> : <G>
      <Rect fill={`url(#${g})`} x={12} y={50} width={52} height={9} rx={2.5} /><Rect fill={`url(#${g})`} opacity={0.8} x={16} y={40} width={44} height={9} rx={2.5} /><Rect fill={`url(#${g})`} opacity={0.62} x={20} y={30} width={38} height={9} rx={2.5} />
      <Path {...line} d="M20 54.5h10M24 44.5h8M28 34.5h7" /><Path d="M44 30V6" fill="none" stroke={mixColor(c.text, 0.7)} strokeWidth={2} strokeLinecap="round" /><Path d="M44 6l16 5-16 6z" fill={pop} />
      <Path transform="translate(20 14) scale(.6)" d={spark} fill={pop} />
    </G>}
  </Svg></View>;
}

/** AtlasBand (.muse-dna-hero .muse-atlas-band) at the web's ≤520px arrangement: art + words, then the stats two by two. */
export function AtlasBand({ art, kicker, title, line, stats, children }: { art: BandArtKind; kicker: string; title: string; line?: string; stats: BandStat[]; children?: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c, pop = c.pop ?? c.primary;
  // The page's heading: open on the container (web MuseCanvas.css .muse-dna-hero), never in a box of its own.
  return <View style={{ paddingHorizontal: 5, paddingTop: 4, paddingBottom: 10, gap: 14 }}>
    {theme.page ? null : <CssGradient css={`radial-gradient(60% 160% at 0% 50%, ${mixColor(c.primary, 0.26)}, transparent 65%), radial-gradient(50% 120% at 100% 0%, ${mixColor(c.secondary, 0.18)}, transparent 60%), ${c.surface}`} style={{ position: 'absolute', inset: 0 }} />}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><BandArt kind={art} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, letterSpacing: 1.61, color: mixColor(c.primary, 0.7, c.text) }}>{kicker}</Text>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: art === 'dna' ? 22.4 : 25.6, lineHeight: art === 'dna' ? 28 : 32, color: c.cardInk }}>{title}</Text>
        {line ? <Text style={{ fontFamily: fonts.editorial, fontSize: 15.2, lineHeight: 22.8, color: c.cardMuted }}>{line}</Text> : null}
        {children}
      </View>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
      {stats.map((s, i) => <View key={s.label} style={{ width: '50%', alignItems: 'center', gap: 2, paddingHorizontal: 6, borderLeftWidth: i % 2 ? 1 : 0, borderColor: mixColor(c.text, 0.14) }}>
        <Icon name={s.icon} size={17} color={pop} />
        <Text numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 25, color: c.text, fontVariant: ['tabular-nums'] }}>{s.value}</Text>
        <Text style={{ fontSize: 11.5, color: c.muted }}>{s.label}</Text>
      </View>)}
    </View>
  </View>;
}

/** PagedList.tsx: a few rows at a time with "1–5 of 12" and previous / next. */
export function PagedList<T>({ items, size, label, render, gap = 8, cols }: { items: T[]; size: number; label: string; render: (item: T) => React.ReactNode; gap?: number; cols?: number }) {
  const { theme } = useTheme(), c = theme.c;
  const [page, setPage] = useState(0), pages = Math.max(1, Math.ceil(items.length / size)), current = Math.min(page, pages - 1), first = current * size;
  const nav = (dir: -1 | 1) => <MuseButton height={32} accessibilityLabel={`${dir < 0 ? 'Previous' : 'Next'} ${label}`} disabled={dir < 0 ? current === 0 : current >= pages - 1} onPress={() => setPage(current + dir)} style={{ width: 32, paddingHorizontal: 0, backgroundColor: c.surfaceControl }}>
    <View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={15} color={c.text} /></View>
  </MuseButton>;
  const shown = items.slice(first, first + size).map(render);
  return <View style={{ gap: 8 }}>
    {cols ? <View accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2, rowGap: gap }}>{shown.map((n, i) => <View key={i} style={{ width: `${100 / cols}%`, paddingHorizontal: gap / 2 }}>{n}</View>)}</View>
      : <View accessibilityLabel={label} style={{ gap }}>{shown}</View>}
    {pages > 1 ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7 }}>
      <Text style={{ marginRight: 4, fontSize: 12, color: c.muted, fontVariant: ['tabular-nums'] }}>{first + 1}–{Math.min(items.length, first + size)} of {items.length}</Text>{nav(-1)}{nav(1)}
    </View> : null}
  </View>;
}

/** Patterns BookList: the books behind a figure, opened in a sheet (the web's modal). */
export function BookList({ books, label, title, lookup, onOpenBook }: { books: BookRef[]; label: string; title: string; lookup: Map<string, Book>; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [open, setOpen] = useState(false);
  if (!books.length) return null;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${label || 'the books'}`} hitSlop={8} onPress={() => setOpen(true)}><Text style={{ fontSize: 12.5, color: c.muted }}>{label}{label ? ' ' : ''}›</Text></Pressable>
    {/* Mounted only while open (as the web's modal is): Patterns has a list behind every bar, and a page of hidden
        native modals is what we suspect breaks Patterns on iPhone. */}
    {open ? <Sheet visible title={title} onClose={() => setOpen(false)}>
      <Text style={{ fontSize: 13, color: c.muted }}>{plural(books.length, 'read')}</Text>
      <View style={{ gap: 10 }}>{books.map((b, i) => <View key={`${b.bookId}:${b.finishedOn ?? i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BookCover book={lookup.get(b.bookId)} width={34} />
        <View style={{ flex: 1, gap: 2 }}>
          {onOpenBook ? <Pressable accessibilityRole="button" onPress={() => { setOpen(false); onOpenBook(b.bookId); }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{b.title}</Text></Pressable> : <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{b.title}</Text>}
          {b.finishedOn ? <Text style={{ fontSize: 12, color: c.muted }}>Finished {yearDate(b.finishedOn)}</Text> : null}
        </View>
      </View>)}</View>
    </Sheet> : null}
  </>;
}

/** .muse-atlas-row (Atlas V2 grid): label and count on one line, the books link at the right, a 7px gradient bar below. */
export function BarRow({ label, value, max, text, books, lookup, onOpenBook, barHeight = 7, size = 13.5 }: { label: string; value: number; max: number; text: string; books: BookRef[]; lookup: Map<string, Book>; onOpenBook?: (id: string) => void; barHeight?: number; size?: number }) {
  const { theme } = useTheme(), c = theme.c, pct = max ? Math.round((value / max) * 100) : 0;
  return <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
        <Text style={{ flexShrink: 1, fontSize: size, color: c.text }}>{label}</Text>
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: size, color: c.text, fontVariant: ['tabular-nums'] }}>{text}</Text>
      </View>
      <BookList books={books} title={label} label="" lookup={lookup} onOpenBook={onOpenBook} />
    </View>
    <View style={{ height: barHeight, borderRadius: 99, backgroundColor: c.surfaceControl, overflow: 'hidden' }}>{pct ? <CssGradient css={`linear-gradient(90deg, ${c.primary}, ${c.secondary})`} style={{ width: `${pct}%`, height: '100%' }} /> : null}</View>
  </View>;
}
