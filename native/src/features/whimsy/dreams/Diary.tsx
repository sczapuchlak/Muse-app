import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { emotionCatalog } from '@/lib/emotions';
import { dateLabel } from '@/lib/dates';
import type { DreamEntry } from '@/lib/whimsy/models';
import { dreamClassifications, dreamDisplayTitle, dreamSearch, dreamsByMonth, paginate, type DreamSymbol } from '@/lib/whimsy/dreams';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { openMenu } from '@native/features/envision/compass/stories/parts';
import { MenuButton } from '@native/features/books/Library';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { InviteCard, JournalHeroCopy, JournalPanel, Twinkles } from '../JournalKit';
import { Artifact, DreamCalendar, DreamChip, DreamPager, DreamSearch, DreamSegmented, DreamTypeBadge, Intensity, PillToggle, Quiet, dreamTypes, emotionName, monthTitle, shortDate, symbolGlyph, useDreamInk } from './parts';

const PAGE = 12;
type Props = { dreams: DreamEntry[]; symbols: DreamSymbol[]; today: string; seriesName: (id: string) => string; onSymbol: (id: string, dreamId: string) => void; onCapture: () => void; onOpen: (d: DreamEntry) => void; onEdit: (d: DreamEntry) => void; onDelete: (d: DreamEntry) => void; onDecode: (d: DreamEntry) => void };

/** Dream Diary, the Archive: month-grouped journal fragments with search, filters, calendar and pagination. */
export function DreamDiary(p: Props) {
  const { theme } = useTheme();
  const c = theme.c, ink = useDreamInk();
  const [search, setSearch] = useState(''), [type, setType] = useState(''), [symbol, setSymbol] = useState(''), [emotion, setEmotion] = useState(''), [sort, setSort] = useState<'newest' | 'oldest'>('newest'), [filtersOpen, setFiltersOpen] = useState(false), [pageNo, setPageNo] = useState(0);
  const [view, setView] = useState<'timeline' | 'calendar'>('timeline'), [month, setMonth] = useState(p.today.slice(0, 7)), [date, setDate] = useState('');
  const reset = (fn: () => void) => { fn(); setPageNo(0); };
  const symbolName = (id: string) => p.symbols.find((s) => s.id === id)?.name ?? 'Unavailable symbol';
  const matches = dreamSearch(p.dreams, search, { classification: type, symbol, emotion, from: date, to: date }).sort((a, b) => sort === 'newest' ? b.date.localeCompare(a.date) || b.loggedAt.localeCompare(a.loggedAt) : a.date.localeCompare(b.date) || a.loggedAt.localeCompare(b.loggedAt));
  const page = paginate(matches, pageNo, PAGE), advanced = [symbol, emotion, type].filter(Boolean).length + (sort === 'oldest' ? 1 : 0);
  const filters = [type && { key: 'type', label: `Type: ${type}`, clear: () => setType('') }, sort === 'oldest' && { key: 'sort', label: 'Oldest first', clear: () => setSort('newest') }, symbol && { key: 'symbol', label: `Symbol: ${symbolName(symbol)}`, clear: () => setSymbol('') }, emotion && { key: 'emotion', label: `Feeling: ${emotionName(emotion)}`, clear: () => setEmotion('') }, date && { key: 'date', label: `Night of ${dateLabel(date)}`, clear: () => setDate('') }].filter(Boolean) as { key: string; label: string; clear: () => void }[];
  const used = useMemo(() => new Set(p.dreams.flatMap((d) => d.symbolIds)), [p.dreams]);
  const hero = <DreamHero dreams={p.dreams} today={p.today} onCapture={p.onCapture} />;
  if (!p.dreams.length) return <View style={{ gap: 16 }}>{hero}<JournalPanel pad={14}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><CssGradient css={`radial-gradient(circle at 35% 30%, ${mixColor('#ffe7a6', 0.55, ink.chart(6))}, ${ink.chart(6)})`} style={{ position: 'absolute', inset: 0 }} /><Text style={{ fontSize: 21, color: '#fff' }}>☾</Text></View>
      <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 19, color: c.text }}>Your dream archive is waiting for its first strange little story.</Text><Text style={{ fontSize: 14, color: c.muted }}>A fragment is enough: a place, a face, a feeling that followed you out of sleep.</Text></View>
    </View></JournalPanel></View>;
  const sortLabel = sort === 'newest' ? 'Newest first' : 'Oldest first';
  // Phones (Dreamscapes.css max-width 600): search on its own row; Timeline/Calendar beside Filters; Sort, dream type
  // and the symbol/feeling menus live behind Filters (with a count).
  return <View style={{ gap: 16 }}>{hero}<JournalPanel pad={14}>
    <View style={{ gap: 8 }}>
      <DreamSearch label="Search dreams" value={search} onChange={(v) => reset(() => setSearch(v))} placeholder="Search stories, titles, symbols…" count={matches.length} noun={['dream', 'dreams']} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}><DreamSegmented label="Dream display" value={view} options={[{ id: 'timeline', label: 'Timeline', icon: 'sort' }, { id: 'calendar', label: 'Calendar', icon: 'calendar' }]} onChange={setView} /></View>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: filtersOpen }} onPress={() => setFiltersOpen(!filtersOpen)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: filtersOpen ? c.selectedBorder : c.border, backgroundColor: mixColor('#ffffff', 0.32) }}>
          <Icon name="filter" size={14} color={c.text} /><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>Filters{advanced ? ` · ${advanced}` : ''}</Text></Pressable>
      </View>
      {filtersOpen && <MenuButton label="Sort" trigger={sortLabel} value={sort} options={[{ id: 'newest', label: 'Newest first' }, { id: 'oldest', label: 'Oldest first' }]} onSelect={(id) => reset(() => setSort(id))} height={44} />}
    </View>
    {filtersOpen && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 32 }} accessibilityLabel="Dream type">
      <PillToggle on={!type} onPress={() => reset(() => setType(''))}>All dreams</PillToggle>
      {dreamClassifications.map((t) => <PillToggle key={t} on={type === t} onPress={() => reset(() => setType(type === t ? '' : t))}><DreamTypeBadge type={t} bare /></PillToggle>)}
    </ScrollView>}
    {filtersOpen && <View style={{ flexDirection: 'row', gap: 8 }}>
      <MenuButton label="Symbol" trigger={symbol ? symbolName(symbol) : 'Any symbol'} value={symbol} options={[{ id: '', label: 'Any symbol' }, ...p.symbols.filter((s) => used.has(s.id)).map((s) => ({ id: s.id, label: s.name }))]} onSelect={(id) => reset(() => setSymbol(id))} height={44} style={{ flex: 1, minWidth: 0 }} />
      <MenuButton label="Feeling" trigger={emotion ? emotionName(emotion) : 'Any feeling'} value={emotion} options={[{ id: '', label: 'Any feeling' }, ...emotionCatalog.filter((e) => p.dreams.some((d) => d.emotions.includes(e.id))).map((e) => ({ id: e.id, label: e.name }))]} onSelect={(id) => reset(() => setEmotion(id))} height={44} style={{ flex: 1, minWidth: 0 }} />
    </View>}
    {filters.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {filters.map((f) => <Pressable key={f.key} accessibilityRole="button" accessibilityLabel={`Remove ${f.label}`} onPress={() => reset(f.clear)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.secondary, 0.35, c.border), backgroundColor: mixColor(c.secondary, 0.1, c.surfaceSubtle) }}>
        <Text style={{ fontSize: 13, color: c.text }}>{f.label}</Text><Icon name="close" size={12} color={c.text} /></Pressable>)}
      <Pressable accessibilityRole="button" onPress={() => reset(() => { setSymbol(''); setEmotion(''); setType(''); setSort('newest'); setSearch(''); setDate(''); })}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.primary }}>Clear all</Text></Pressable>
    </View>}
    {view === 'calendar' && <DreamCalendar month={month} setMonth={setMonth} dreams={p.dreams} selected={date} today={p.today} onDate={(d) => reset(() => setDate(date === d ? '' : d))} />}
    {view === 'calendar' && !date ? <Quiet>Choose a night to read what you remembered.</Quiet>
      : !matches.length ? <Quiet>{date ? 'No dreams recorded for this night. Some stories slip away before morning.' : 'No dreams match these filters. Try a softer search.'}</Quiet>
      : <View style={{ gap: 22 }}>{dreamsByMonth(page.items).map((group, gi) => { const n = matches.filter((d) => d.date.startsWith(group.month)).length;
        return <View key={group.month} accessibilityLabel={monthTitle(group.month)} style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 10 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowColor: ink.chart(6), shadowOpacity: 0.8, shadowRadius: 8 }}><CssGradient css={`radial-gradient(circle at 35% 30%, ${mixColor('#ffe7a6', 0.6, ink.chart(6))}, ${ink.chart(6)})`} style={{ position: 'absolute', inset: 0 }} /><Text style={{ fontSize: 16, color: '#fff6d8' }}>☾</Text></View>
            <Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 21.6, lineHeight: 28, color: c.text }}>{monthTitle(group.month)}</Text>
            <Text style={{ fontSize: 11.52, lineHeight: 17.28, color: c.muted }}>{n} {n === 1 ? 'dream' : 'dreams'}</Text>
            <CssGradient css={`linear-gradient(90deg, ${mixColor(ink.chart(6), 0.55)}, transparent 70%)`} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 }} />
          </View>
          {group.dreams.map((entry) => <DreamCard key={entry.id} entry={entry} series={p.seriesName(entry.id)} symbolName={symbolName} symbols={p.symbols} onSymbol={p.onSymbol} onOpen={p.onOpen} onEdit={p.onEdit} onDelete={p.onDelete} onDecode={p.onDecode} />)}
          {gi === 0 && view === 'timeline' && <InviteCard title="Capture a dream" note="Even a fragment is worth keeping: a place, a face, a feeling." cta="Capture" ink={ink.chart(6)} art={<DreamcatcherArt />} onPress={p.onCapture} />}
        </View>; })}</View>}
    {(view === 'timeline' || !!date) && <DreamPager page={page} onPage={setPageNo} label="Dream pages" />}
  </JournalPanel></View>;
}

/** The Dream Diary's hero: what you've remembered, and the newest dream drifting by the moon. */
function DreamHero({ dreams, today, onCapture }: { dreams: DreamEntry[]; today: string; onCapture: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, ink = useDreamInk(), a = ink.chart(6), b = ink.chart(5);
  const month = today.slice(0, 7), thisMonth = dreams.filter((d) => d.date.startsWith(month)).length, lucid = dreams.filter((d) => d.lucid || d.classifications?.includes('Lucid')).length;
  const felt = new Map<string, number>(); for (const d of dreams) for (const e of d.emotions) felt.set(e, (felt.get(e) ?? 0) + 1);
  const top = [...felt].sort((x, y) => y[1] - x[1])[0], latest = [...dreams].sort((x, y) => y.date.localeCompare(x.date) || y.loggedAt.localeCompare(x.loggedAt))[0];
  const cloud = (back: boolean) => ({ fill: mixColor(back ? b : a, back ? 0.16 : 0.26, c.surface), stroke: back ? mixColor(b, 0.4) : mixColor(a, 0.55, c.text), strokeWidth: 1.2, strokeLinejoin: 'round' as const });
  return <JournalPanel glow={[a, b]}>
    <JournalHeroCopy kicker="Dream Diary" title="What the night left behind" body="A place, a face, a feeling that followed you out of sleep. Every dream stays private, in your own words, ready to explore in the Decoder whenever you like."
      stats={dreams.length ? [{ label: 'Dreams', value: String(dreams.length) }, { label: 'This month', value: String(thisMonth) }, { label: 'Lucid', value: String(lucid) }, ...(top ? [{ label: 'Most felt', value: emotionName(top[0]) }] : [])] : undefined}
      action={dreams.length ? '+ Capture a dream' : 'Capture the first dream'} onAction={onCapture} />
    <View importantForAccessibility="no-hide-descendants" style={{ alignSelf: 'center', width: '100%', maxWidth: 240, aspectRatio: 280 / 210, marginTop: -6 }}>
      <Svg viewBox="0 0 280 210" width="100%" height="100%">
        <Path d="M30 70C80 40 130 36 196 60" fill="none" stroke={mixColor(c.text, 0.24)} strokeWidth={0.9} strokeDasharray="2 4" />
        <Circle cx={30} cy={70} r={2} fill={c.secondary} /><Circle cx={110} cy={42} r={1.6} fill={c.secondary} />
        <Path d="M214 30a34 34 0 1 0 30 52a29 29 0 1 1-30-52Z" fill="#fbf1cf" />
        <Path d="M40 186c-18 0-26-20-10-30c-2-18 22-26 34-14c8-18 38-16 42 4c18-4 28 16 16 28c4 10-4 12-14 12Z" {...cloud(true)} />
        <Path d="M168 196c-16 0-22-18-8-26c0-16 20-22 30-10c10-14 36-10 38 8c16 0 22 20 6 28Z" {...cloud(true)} />
        <Path d="M96 202c-22 0-30-24-12-34c-2-22 26-30 40-16c10-22 46-20 50 6c22-4 34 20 18 34c4 8-2 10-14 10Z" {...cloud(false)} />
        <Twinkles points={[[70, 104, 6], [252, 128, 5], [150, 96, 4], [22, 128, 3.5]]} color={mixColor('#fff6d8', 0.8, a)} />
        <Twinkles points={[[186, 118, 10]]} color={b} />
      </Svg>
      {latest && <View style={{ position: 'absolute', left: 0, top: '34%', maxWidth: '86%', gap: 2, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: mixColor(a, 0.4, c.border), backgroundColor: mixColor(c.surface, 0.88, a), shadowColor: a, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 12 } }}>
        <Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: 9.28, letterSpacing: 0.93, textTransform: 'uppercase', color: c.muted }}>Last remembered · {shortDate(latest.date)}</Text>
        <Text numberOfLines={1} style={{ fontFamily: fonts.editorialItalic, fontSize: 16, color: c.text }}>{dreamDisplayTitle(latest)}</Text>
      </View>}
    </View>
  </JournalPanel>;
}

/** The invite card's drawing: a dreamcatcher with three feathers, distinct from the hero's moon and clouds. */
export function DreamcatcherArt() {
  const { theme } = useTheme();
  const ink = useDreamInk(), a = ink.chart(6), line = mixColor(theme.c.text, 0.35);
  const cx = 110, cy = 44, r = 32, pt = (k: number, rr: number, off: number) => { const an = Math.PI / 4 * k - Math.PI / 2 + off; return `${(cx + rr * Math.cos(an)).toFixed(1)} ${(cy + rr * Math.sin(an)).toFixed(1)}`; };
  const web = Array.from({ length: 8 }, (_, k) => pt(k, r, 0)), inner = Array.from({ length: 8 }, (_, k) => pt(k, r * 0.55, Math.PI / 8));
  return <Svg viewBox="0 0 220 112" width={220} height={112}>
    <G><Circle cx={cx} cy={cy} r={r} fill="none" stroke={mixColor(a, 0.7, theme.c.text)} strokeWidth={2} />
      <Path d={`M${web.join('L')}Z M${inner.join('L')}Z ${web.map((p, k) => `M${p}L${inner[k]}`).join(' ')}`} fill="none" stroke={line} strokeWidth={1} />
      <Circle cx={cx} cy={cy} r={4.5} fill="#fbf1cf" />
      {[[84, 72, 92], [110, 76, 104], [136, 72, 92]].map(([x, y0, y1], k) => <G key={k}><Path d={`M${x} ${y0}V${y1! - 12}`} stroke={line} strokeWidth={1} /><Circle cx={x} cy={y1! - 14} r={2} fill={theme.c.secondary} />
        <Path d={`M${x} ${y1! - 12}C${x! + 7} ${y1! - 4} ${x! + 6} ${y1! + 6} ${x} ${y1! + 12}C${x! - 6} ${y1! + 6} ${x! - 7} ${y1! - 4} ${x} ${y1! - 12}Z`} fill={mixColor(a, 0.3, theme.c.surface)} stroke={mixColor(a, 0.7)} strokeWidth={1} /></G>)}
    </G>
    <Twinkles points={[[52, 30, 6], [172, 26, 5], [40, 74, 3.5], [186, 80, 3.5]]} color={mixColor('#fff6d8', 0.8, a)} />
  </Svg>;
}

/** One dream as a small night sky tinted by its kind, with stardust and a glowing crescent. */
function DreamCard({ entry, series, symbolName, symbols, onSymbol, onOpen, onEdit, onDelete, onDecode }: { entry: DreamEntry; series: string; symbolName: (id: string) => string; symbols: DreamSymbol[]; onSymbol: (id: string, dreamId: string) => void; onOpen: (d: DreamEntry) => void; onEdit: (d: DreamEntry) => void; onDelete: (d: DreamEntry) => void; onDecode: (d: DreamEntry) => void }) {
  const { theme } = useTheme();
  const c = theme.c, types = dreamTypes(entry), dream = useDreamInk().dream(types[0]);
  const stars = [[14, 24, 1], [72, 14, 1.3], [38, 70, 1], [86, 58, 1], [58, 40, 1.2]];
  return <View style={{ minHeight: 220, gap: 8, paddingTop: 16, paddingHorizontal: 18, paddingBottom: 14, borderRadius: 20, borderWidth: 1, borderColor: mixColor(dream, 0.32, c.border), backgroundColor: c.surface, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(circle at 100% 0%, ${mixColor(dream, 0.24)}, transparent 62%), radial-gradient(circle at 0% 100%, ${mixColor(dream, 0.1)}, transparent 70%), linear-gradient(180deg, ${mixColor(dream, 0.06, c.surface)}, ${c.surface})`} style={{ position: 'absolute', inset: 0 }} />
    <Svg width="100%" height="100%" style={{ position: 'absolute', opacity: 0.55 }} viewBox="0 0 100 100" preserveAspectRatio="none">{stars.map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r! * 0.4} fill={i === 4 ? mixColor(dream, 0.8, '#ffffff') : '#ffffff'} />)}</Svg>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ fontSize: 11.52, lineHeight: 17.28, letterSpacing: 0.92, textTransform: 'uppercase', color: c.muted }}>{shortDate(entry.date)}</Text>
      <View style={{ flex: 1, flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>{types.slice(0, 2).map((t) => <DreamTypeBadge key={t} type={t} />)}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Actions for ${dreamDisplayTitle(entry)}`} hitSlop={8} onPress={() => openMenu(dreamDisplayTitle(entry), [{ label: 'Explore in Decoder', run: () => onDecode(entry) }, { label: 'Edit dream', run: () => onEdit(entry) }, { label: 'Delete dream', destructive: true, run: () => onDelete(entry) }])}>
        <Text style={{ paddingVertical: 2, paddingHorizontal: 7, fontSize: 14, lineHeight: 28, color: c.text }}>•••</Text></Pressable>
    </View>
    <Pressable accessibilityRole="button" onPress={() => onOpen(entry)}><Text style={{ fontFamily: fonts.editorial, fontSize: 17.92, lineHeight: 23.3, color: c.text }}>{dreamDisplayTitle(entry)}</Text></Pressable>
    <Text numberOfLines={4} style={{ fontSize: 14.4, lineHeight: 21.6, color: c.muted }}>{entry.text}</Text>
    {(entry.emotions.length > 0 || entry.intensity != null) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
      {entry.emotions.slice(0, 3).map((id) => <DreamChip key={id} label={emotionName(id)} />)}{entry.emotions.length > 3 && <Text style={{ fontSize: 12, color: c.muted }}>+{entry.emotions.length - 3}</Text>}<Intensity value={entry.intensity} /></View>}
    {entry.symbolIds.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center', paddingRight: 30 }}>
      {entry.symbolIds.slice(0, 3).map((id) => <Artifact key={id} glyph={symbolGlyph(symbols.find((x) => x.id === id))} label={symbolName(id)} onPress={() => onSymbol(id, entry.id)} />)}
      {entry.symbolIds.length > 3 && <Text style={{ fontSize: 12, color: c.muted }}>+{entry.symbolIds.length - 3} more</Text>}</View>}
    <View pointerEvents="none" style={{ position: 'absolute', right: 14, bottom: 12, width: 26, height: 26, opacity: 0.75, shadowColor: dream, shadowOpacity: 1, shadowRadius: 6 }}>
      <Svg width={26} height={26} viewBox="0 0 26 26"><Path d="M17 2.5a11 11 0 1 0 6.5 17.5a9 9 0 1 1-6.5-17.5Z" fill={mixColor(dream, 0.55, '#fff3c4')} /></Svg></View>
    {(series || entry.notes || entry.interpretation) ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center', paddingRight: 30 }}>
      {series ? <SeriesTag name={series} /> : null}{entry.interpretation ? <Text style={{ fontSize: 12, color: c.muted }}>✎ Reflection</Text> : null}{entry.notes ? <Text style={{ fontSize: 12, color: c.muted }}>Private note</Text> : null}</View> : null}
  </View>;
}
export function SeriesTag({ name }: { name: string }) {
  const { theme } = useTheme();
  const warm = (theme.c as unknown as Record<string, string>).warm ?? theme.c.primary;
  return <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: mixColor(warm, 0.1) }}><Text style={{ fontSize: 12, color: warm }}>↻ {name}</Text></View>;
}
