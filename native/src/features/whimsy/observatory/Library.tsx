import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { astrologyLibrary, libraryEntry, searchAstrologyLibrary, type AstrologyEntry, type LibraryCategory } from '@/lib/astrology/library';
import type { AstrologyActivity } from '@/lib/astrology/models';
import { Text } from '@native/components/Text';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { SearchPill } from '@native/features/envision/compass/parts';
import { PickerSheet } from '@native/features/envision/compass/stories/parts';
import { useTheme, type MuseTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { celestialAccents } from './accents';
import { Kicker, Mark, Small, TextButton, chart } from './parts';

/** --celestial-accent per topic (CosmicObservatory.css), from the theme's own accent inks. */
export function celestial(theme: MuseTheme, category: LibraryCategory | '' | undefined) {
  const a = celestialAccents[theme.id] ?? { purple: theme.c.primary, pink: theme.c.pop, aqua: theme.c.secondary }, warm = theme.c.warm ?? theme.c.pop;
  switch (category) {
    case 'Signs': return a.purple; case 'Planets': return warm; case 'Houses': return a.aqua; case 'Elements': return mixColor(warm, 0.55, a.aqua);
    case 'Modalities': return a.pink; case 'Aspects': return theme.c.secondary; case 'Concepts': return mixColor(a.aqua, 0.5, warm);
    default: return theme.c.secondary;
  }
}
/** One meaningful mark per topic (categoryMark), and a few entries drawn on their own (entryMark). */
export const categoryMark: Record<LibraryCategory, { icon: string; tone: number }> = { Signs: { icon: 'constellation', tone: 1 }, Planets: { icon: 'planet', tone: 3 }, Houses: { icon: 'house', tone: 5 }, Elements: { icon: 'leaf', tone: 7 }, Modalities: { icon: 'repeat', tone: 2 }, Aspects: { icon: 'aspect', tone: 4 }, Concepts: { icon: 'telescope', tone: 6 } };
export function entryMark(entry: { id: string; category: LibraryCategory }) {
  const tone = categoryMark[entry.category].tone, id = entry.id;
  const icon = /lunar|moon/.test(id) ? 'phase' : /natal-chart|house-systems/.test(id) ? 'wheel' : /ascendant|rising/.test(id) ? 'sun' : /retrograde/.test(id) ? 'repeat' : /transit/.test(id) ? 'orbit' : /synastry|composite/.test(id) ? 'heart' : /eclipse/.test(id) ? 'crescent' : null;
  return icon ? { icon, tone: /lunar|moon|eclipse/.test(id) ? 7 : /ascendant/.test(id) ? 2 : tone } : categoryMark[entry.category];
}
export const libraryCategories: Record<LibraryCategory, { symbol: string; description: string }> = {
  Signs: { symbol: '♈', description: 'Twelve symbolic archetypes and their traditional associations.' },
  Planets: { symbol: '☉', description: 'The celestial bodies and the meanings people give them.' },
  Houses: { symbol: '⌂', description: 'Twelve life areas used in a natal chart.' },
  Elements: { symbol: '◇', description: 'Fire, Earth, Air and Water as interpretive languages.' },
  Modalities: { symbol: '✧', description: 'Cardinal, Fixed and Mutable ways of beginning and changing.' },
  Aspects: { symbol: '△', description: 'The geometry between chart placements.' },
  Concepts: { symbol: '✦', description: 'A glossary for the ideas behind the chart and sky.' },
};
const categories = Object.keys(libraryCategories) as LibraryCategory[];
const featuredIds = ['concept-natal-chart', 'concept-lunar-phases', 'concept-ascendant'];
const astro101 = [
  { number: '01', title: 'What is a birth chart?', diagram: ['Birth instant', '→', 'Sky map'], text: 'A natal chart maps selected celestial positions at a birth instant. Time and place determine the local horizon; without them, Rising and houses stay unknown.', entry: 'concept-natal-chart' },
  { number: '02', title: 'Meet the Big Three', diagram: ['☉ Sun', '☽ Moon', '↑ Rising'], text: 'The Sun and Moon are calculated positions. Rising is the sign on the eastern horizon and needs a reliable birth time and place.', entry: 'concept-ascendant' },
  { number: '03', title: 'Read a placement', diagram: ['Planet · what', 'Sign · how', 'House · where'], text: 'Astrologers read a planet’s symbolism through its sign and, when the birth geometry is known, its house. The three pieces remain distinct.', entry: 'concept-house-systems' },
  { number: '04', title: 'Understand an aspect', diagram: ['Planet', '△ 120°', 'Planet'], text: 'An aspect is a measured angle between two chart positions. A trine is near 120°; its traditional meaning is an interpretation, not a measured effect.', entry: 'aspect-trine' },
  { number: '05', title: 'Natal sky and moving sky', diagram: ['Natal position', '↔', 'Later position'], text: 'A natal placement is tied to birth. A transit compares it with a position at another time. The geometry can be calculated without claiming a prediction.', entry: 'concept-transits' },
  { number: '06', title: 'Compare two charts', diagram: ['Person One', '↔', 'Person Two'], text: 'Synastry keeps two natal charts distinct and measures aspects between them. It can frame any relationship and gives no compatibility score.', entry: 'concept-synastry' },
  { number: '07', title: 'Understand a composite', diagram: ['First position', '→ Midpoint ←', 'Second position'], text: 'A composite combines matching placements into constructed midpoints. It differs from a synastry overlay and is not a real sky at one moment.', entry: 'concept-composite' },
] as const;

/** LessonDiagram: small teaching drawings in the theme's chart inks (never decoration). */
function LessonDiagram({ index, label }: { index: number; label: string }) {
  const { theme } = useTheme();
  const A = chart(theme, 1), B = chart(theme, 3), C = chart(theme, 5), ink = theme.c.text;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const P = (a: number, r: number) => [r2(60 + r * Math.cos(a)), r2(60 + r * Math.sin(a))] as const;
  const dot = (a: number, r: number, fill: string, size = 4.5) => { const [x, y] = P(a, r); return <Circle key={`${a}/${r}/${fill}`} cx={x} cy={y} r={size} fill={fill} />; };
  const wheel = <>{<Circle cx={60} cy={60} r={46} fill="none" stroke={ink} strokeOpacity={0.35} />}<Circle cx={60} cy={60} r={32} fill="none" stroke={ink} strokeOpacity={0.2} />{Array.from({ length: 12 }, (_, i) => { const a = Math.PI * 2 * i / 12, [x1, y1] = P(a, 32), [x2, y2] = P(a, 46); return <Path key={i} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={ink} strokeOpacity={0.3} />; })}</>;
  const t = (x: number, y: number, fill: string, s: string, size = 8, anchor: 'middle' | 'start' = 'middle') => <SvgText x={x} y={y} textAnchor={anchor} fill={fill} fontSize={size} fontWeight="700" fontFamily={fonts.ui}>{s}</SvgText>;
  const [tx, ty] = P(-Math.PI / 2, 44), [bx, by] = P(Math.PI / 6, 44);
  const arc = (from: number, to: number, r: number) => { const [x1, y1] = P(from, r), [x2, y2] = P(to, r); return `M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}`; };
  const [mx, my] = P(-1.55, 44);
  const diagrams = [
    <>{wheel}<Path d="M8 60H112" stroke={A} strokeWidth={1.6} />{t(6, 54, A, 'ASC', 8, 'start')}{dot(-2.2, 39, B)}{dot(-0.7, 39, C)}{dot(1.1, 39, A)}{dot(2.6, 39, B, 3.5)}</>,
    <><Path d="M10 84H110" stroke={ink} strokeOpacity={0.4} /><Circle cx={60} cy={40} r={13} fill="none" stroke={A} strokeWidth={1.6} /><Circle cx={60} cy={40} r={2.2} fill={A} /><Path d="M96 30a11 11 0 1 0 8 19 9 9 0 0 1-8-19Z" fill={B} /><Path d="M22 84V56m0 0-6 7m6-7 6 7" stroke={C} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />{t(22, 98, C, 'RISING')}{t(60, 98, A, 'SUN')}{t(98, 98, B, 'MOON')}</>,
    <>{wheel}<Path d="M60 60 99.8 37 106 60Z" fill={B} fillOpacity={0.22} stroke={B} /><Path d="M60 60 87.7 44 92 60Z" fill={C} fillOpacity={0.3} stroke={C} />{dot(-0.26, 39, A, 5.5)}<SvgText x={60} y={112} textAnchor="middle" fill={ink} fillOpacity={0.7} fontSize={7.5} fontFamily={fonts.ui}>planet · sign · house</SvgText></>,
    <><Circle cx={60} cy={60} r={44} fill="none" stroke={ink} strokeOpacity={0.35} /><Path d={`M60 60 ${tx} ${ty}M60 60 ${bx} ${by}`} stroke={ink} strokeOpacity={0.35} strokeDasharray="3 3" /><Path d={`M${tx} ${ty}L${bx} ${by}`} stroke={A} strokeWidth={1.8} /><Path d="M60 46a14 14 0 0 1 12.100 21" fill="none" stroke={B} strokeWidth={1.4} />{t(76, 50, B, '120°', 9, 'start')}{dot(-Math.PI / 2, 44, C, 5)}{dot(Math.PI / 6, 44, C, 5)}</>,
    <><Circle cx={60} cy={60} r={30} fill="none" stroke={ink} strokeOpacity={0.35} /><Circle cx={60} cy={60} r={46} fill="none" stroke={ink} strokeOpacity={0.2} strokeDasharray="2 4" />{dot(-1, 30, A, 5)}{dot(0.5, 46, B, 5)}<Path d={arc(-0.9, 0.25, 46)} fill="none" stroke={B} strokeWidth={1.4} strokeDasharray="1 4" strokeLinecap="round" />{t(60, 58, A, 'NATAL', 7.5)}{t(60, 68, B, 'TRANSIT', 7.5)}</>,
    <><Circle cx={42} cy={60} r={30} fill="none" stroke={A} strokeWidth={1.4} /><Circle cx={78} cy={60} r={30} fill="none" stroke={B} strokeWidth={1.4} /><Path d="M30 44 88 52M36 78 92 70M50 34 70 84" stroke={ink} strokeOpacity={0.4} strokeDasharray="2 3" />{[[30, 44, A], [36, 78, A], [50, 34, A], [88, 52, B], [92, 70, B], [70, 84, B]].map(([x, y, f], i) => <Circle key={i} cx={x as number} cy={y as number} r={4} fill={f as string} />)}</>,
    <><Circle cx={60} cy={60} r={44} fill="none" stroke={ink} strokeOpacity={0.35} /><Path d={arc(-2.3, -0.8, 44)} fill="none" stroke={C} strokeWidth={2} />{dot(-2.3, 44, A, 5)}{dot(-0.8, 44, B, 5)}<Path d={`M60 60 ${mx} ${my}`} stroke={C} strokeDasharray="3 3" />{dot(-1.55, 44, C, 6)}{t(60, 78, C, 'MIDPOINT')}</>,
  ];
  return <Svg accessibilityLabel={label} width={150} height={150} viewBox="0 0 120 120">{diagrams[index] ?? diagrams[0]}</Svg>;
}

function SideRow({ entry, onOpen }: { entry: AstrologyEntry; onOpen: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c, accent = celestial(theme, entry.category);
  return <Pressable accessibilityRole="button" onPress={() => onOpen(entry.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: pressed ? accent : c.border, backgroundColor: c.surfaceSubtle, transform: [{ translateX: pressed ? 2 : 0 }] })}>
    <Mark {...entryMark(entry)} /><View style={{ flex: 1, minWidth: 0 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 16, color: c.text }}>{entry.title}</Text><Text style={{ fontSize: 12, color: c.muted }}>{entry.category}</Text></View>
    {entry.glyph ? <Text style={{ fontSize: 20, color: accent, opacity: 0.9 }}>{entry.glyph}</Text> : null}
  </Pressable>;
}
function SmallHeading({ icon, tone, title }: { icon: string; tone: number; title: string }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Mark icon={icon} tone={tone} size="sm" /><Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: theme.c.text }}>{title}</Text></View>;
}

/** AstrologyLibrary: Learn (Astro 101 + a spark + recently explored), Topics, and All entries. */
export function AstrologyLibrary({ onOpen, activity = [] }: { onOpen: (id: string) => void; activity?: AstrologyActivity[] }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [mode, setMode] = useState<'learn' | 'topics' | 'all'>('learn'), [query, setQuery] = useState(''), [category, setCategory] = useState<LibraryCategory | ''>(''), [sort, setSort] = useState<'category' | 'title'>('category'), [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable'), [sortMenu, setSortMenu] = useState(false);
  const entries = searchAstrologyLibrary(query, category).sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title) : categories.indexOf(a.category) - categories.indexOf(b.category) || a.title.localeCompare(b.title));
  const recent = [...activity].filter((i) => i.kind === 'library-viewed').sort((a, b) => b.created_at.localeCompare(a.created_at)).map((i) => libraryEntry(i.reference_id)).filter((e): e is AstrologyEntry => !!e).filter((e, i, arr) => arr.findIndex((o) => o.id === e.id) === i).slice(0, 3);
  const [step, setStep] = useState(0), showEntries = mode === 'all' || !!query || !!category, lesson = astro101[step]!;
  const chooseCategory = (v: LibraryCategory) => { setCategory(v); setMode('all'); setQuery(''); };
  const reset = () => { setMode('learn'); setCategory(''); setQuery(''); };
  const seg = (items: readonly (readonly [string, string, boolean, () => void])[]) => <View style={{ flexDirection: 'row', padding: 3, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
    {items.map(([id, label, on, press]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={press} style={{ flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: on ? 1 : 0, borderColor: c.selectedBorder ?? c.primary, backgroundColor: on ? mixColor(c.primary, 0.12, c.surfaceSubtle) : 'transparent' }}><Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.5, color: c.text }}>{label}</Text></Pressable>)}
  </View>;
  return <View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Mark icon="telescope" tone={6} size="lg" /><View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 26, lineHeight: 30, color: c.text }}>Astrology Library</Text><Text style={{ fontSize: 13.5, lineHeight: 19, color: c.muted }}>A celestial encyclopedia for curious minds. No chart required.</Text></View></View>
    <Small>{astrologyLibrary.length} original entries</Small>
    {seg([['learn', 'Learn', mode === 'learn' && !category && !query, () => { setCategory(''); setQuery(''); setMode('learn'); }], ['topics', 'Topics', mode === 'topics' && !category && !query, () => { setCategory(''); setQuery(''); setMode('topics'); }], ['all', 'All entries', (mode === 'all' && !category) || !!category, () => { setCategory(''); setQuery(''); setMode('all'); }]] as const)}
    <SearchPill label="Search the library" value={query} onChange={setQuery} placeholder="Signs, houses, retrograde…" />

    {!showEntries && mode === 'learn' && <>
      <View style={{ gap: 16, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
        <CssGradient css={`radial-gradient(110% 80% at 100% 0%, ${mixColor(chart(theme, 3), 0.1)}, transparent 62%)`} style={{ position: 'absolute', inset: 0 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Mark icon="lightbulb" tone={3} /><View style={{ flex: 1 }}><Kicker>A short learning path</Kicker><Text style={{ fontFamily: fonts.editorial, fontSize: 20, color: c.text }}>Astro 101</Text></View>
          <View accessibilityLabel={`Lesson ${step + 1} of ${astro101.length}`} style={{ width: 80, height: 6, borderRadius: 999, backgroundColor: mixColor(c.text, 0.12), overflow: 'hidden' }}><CssGradient css={`linear-gradient(90deg, ${chart(theme, 3)}, ${chart(theme, 5)})`} style={{ height: '100%', width: `${(step + 1) / astro101.length * 100}%`, borderRadius: 999 }} /></View></View>
        <View accessibilityLabel="Astro 101 lessons" style={{ flexDirection: 'row', gap: 4 }}>{astro101.map((item, i) => {
          const cur = i === step, done = i < step;
          return <Pressable key={item.number} accessibilityRole="button" accessibilityLabel={item.title} accessibilityState={{ selected: cur }} onPress={() => setStep(i)} style={{ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 13, borderWidth: 1, borderColor: c.border, backgroundColor: cur ? mixColor(chart(theme, 3), 0.1, c.surfaceSubtle) : c.surfaceSubtle }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: cur || done ? 0 : 1, borderColor: c.border, backgroundColor: done ? mixColor(chart(theme, 3), 0.28, c.surfaceControl ?? c.surfaceSubtle) : 'transparent', shadowColor: chart(theme, 3), shadowOpacity: cur ? 0.4 : 0, shadowRadius: 4 }}>
              {cur && <CssGradient css={`linear-gradient(140deg, ${chart(theme, 3)}, ${chart(theme, 5)})`} style={{ position: 'absolute', inset: 0 }} />}
              <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, color: cur ? '#170f24' : done ? c.text : c.muted, fontVariant: ['tabular-nums'] }}>{item.number}</Text></View>
          </Pressable>;
        })}</View>
        <View style={{ gap: 14, padding: 16, borderRadius: 16, backgroundColor: c.surfaceSubtle }}>
          <View style={{ gap: 6 }}><Small>Lesson {lesson.number} of {astro101.length}</Small><Text style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 27, color: c.text }}>{lesson.title}</Text><Text style={{ fontSize: 15, lineHeight: 24, color: c.text }}>{lesson.text}</Text></View>
          <View style={{ alignItems: 'center', gap: 10 }}><LessonDiagram index={step} label={lesson.diagram.join(' ')} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 }}>{lesson.diagram.map((p, i) => <View key={i} style={{ paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, borderColor: c.border }}><Text style={{ fontSize: 11, color: c.muted }}>{p}</Text></View>)}</View></View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <MuseButton height={40} label="← Previous" disabled={step === 0} onPress={() => setStep(step - 1)} style={{ flexGrow: 1, paddingHorizontal: 10 }} />
          <MuseButton primary height={40} label="Next lesson →" disabled={step === astro101.length - 1} onPress={() => setStep(step + 1)} style={{ flexGrow: 1, paddingHorizontal: 10 }} />
          <MuseButton height={40} label={`Explore ${libraryEntry(lesson.entry)!.title}`} onPress={() => onOpen(lesson.entry)} style={{ flexBasis: '100%', paddingHorizontal: 10 }} />
        </View>
      </View>
      <View accessibilityLabel="More to explore" style={{ gap: 18, padding: 14, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
        <View style={{ gap: 10 }}><SmallHeading icon="sparkle" tone={8} title="Start with a spark" />{featuredIds.map((id) => { const e = libraryEntry(id); return e ? <SideRow key={id} entry={e} onOpen={onOpen} /> : null; })}</View>
        <View style={{ gap: 10 }}><SmallHeading icon="clock" tone={2} title="Recently explored" />{recent.length ? recent.map((e) => <SideRow key={e.id} entry={e} onOpen={onOpen} />) : <Small>Entries you open will appear here.</Small>}</View>
      </View>
    </>}

    {!showEntries && mode === 'topics' && <View style={{ gap: 12 }}>
      {[...categories, null].map((value) => {
        const accent = celestial(theme, value ?? undefined), mark = value ? categoryMark[value] : { icon: 'openbook', tone: 8 };
        return <Pressable key={value ?? 'all'} accessibilityRole="button" onPress={() => value ? chooseCategory(value) : (setCategory(''), setMode('all'))} style={({ pressed }) => ({ gap: 6, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: pressed ? accent : c.border, backgroundColor: c.surface, overflow: 'hidden' })}>
          <CssGradient css={`radial-gradient(110% 90% at 100% 0%, ${mixColor(accent, 0.16)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}><Mark icon={mark.icon} tone={mark.tone} size="lg" /><Text style={{ fontSize: 40, lineHeight: 44, color: accent, opacity: 0.5 }}>{value ? libraryCategories[value].symbol : '✺'}</Text></View>
          <Small>{value ? astrologyLibrary.filter((e) => e.category === value).length : astrologyLibrary.length} entries</Small>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 20, color: c.text }}>{value ?? 'Everything'}</Text>
          <Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>{value ? libraryCategories[value].description : 'Search and browse the whole library.'}</Text>
          <Text style={{ marginTop: 6, fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.text }}>{value ? 'Explore collection →' : 'All entries →'}</Text>
        </Pressable>;
      })}
    </View>}

    {showEntries && <>
      <View style={{ gap: 4 }}><TextButton label="← Explore" onPress={reset} /><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 22, color: c.text }}>{category ? `${category} collection` : 'All entries'}</Text><Small>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}{query ? ` matching “${query}”` : ''}</Small></View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Sort entries" onPress={() => setSortMenu(true)} style={{ flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><Text style={{ fontSize: 13.5, color: c.text }}>{sort === 'category' ? 'By category' : 'Alphabetical'}</Text><Text style={{ color: c.muted }}>▾</Text></Pressable>
        <View style={{ flex: 1 }}>{seg([['comfortable', 'Expanded', density === 'comfortable', () => setDensity('comfortable')], ['compact', 'Compact', density === 'compact', () => setDensity('compact')]] as const)}</View>
      </View>
      <View accessibilityLabel="Library categories" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(['', ...categories] as const).map((v) => {
        const on = category === v, accent = celestial(theme, v);
        return <Pressable key={v || 'all'} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setCategory(v)} style={{ height: 34, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? accent : c.border, backgroundColor: on ? mixColor(accent, 0.14, c.surfaceSubtle) : c.surfaceSubtle }}><Text style={{ fontSize: 13, color: c.text }}>{v ? `${libraryCategories[v].symbol} ${v}` : 'All topics'}</Text></Pressable>;
      })}</View>
      <View style={{ gap: density === 'compact' ? 8 : 12 }}>{entries.map((e) => {
        const accent = celestial(theme, e.category);
        return <Pressable key={e.id} accessibilityRole="button" onPress={() => onOpen(e.id)} style={({ pressed }) => ({ gap: density === 'compact' ? 4 : 7, padding: density === 'compact' ? 12 : 14, borderRadius: 16, borderWidth: 1, borderColor: pressed ? accent : c.border, backgroundColor: c.surface, overflow: 'hidden' })}>
          <CssGradient css={`radial-gradient(110% 90% at 100% 0%, ${mixColor(accent, 0.12)}, transparent 58%)`} style={{ position: 'absolute', inset: 0 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Mark {...entryMark(e)} size="sm" /><Text style={{ flex: 1, fontSize: 12, color: c.muted }}>{e.category}</Text>{e.glyph ? <Text style={{ fontSize: 22, lineHeight: 24, color: accent }}>{e.glyph}</Text> : null}</View>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>{e.title}</Text>
          {density === 'comfortable' && <Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>{e.summary}</Text>}
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.text }}>Explore →</Text>
        </Pressable>;
      })}</View>
      {!entries.length && <Small>No matching entries. Try another term or category.</Small>}
      <PickerSheet visible={sortMenu} title="Sort entries" options={[{ id: 'category', label: 'By category' }, { id: 'title', label: 'Alphabetical' }]} onSelect={(v) => setSort(v as 'category' | 'title')} onClose={() => setSortMenu(false)} />
    </>}
  </View>;
}

/** One reading surface for every library entry (AstrologyEntryDetail), in the dialog's editorial form. */
export function AstrologyEntryDetail({ entry, onOpen, onReflect, onCalendar }: { entry: AstrologyEntry; onOpen: (id: string) => void; onReflect?: (id: string) => void; onCalendar?: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, accent = celestial(theme, entry.category);
  const symbol = entry.glyph ?? ({ Planets: '☉', Houses: '⌂', Elements: '◇', Modalities: '✧', Aspects: '✳', Concepts: '✦', Signs: '✦' } as const)[entry.category];
  return <View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: entry.category === 'Houses' ? 26 : 14, borderWidth: 1, borderColor: c.selectedBorder ?? c.border, backgroundColor: mixColor(accent, 0.18, c.surfaceControl ?? c.surfaceSubtle), transform: [{ rotate: entry.category === 'Aspects' ? '45deg' : '0deg' }] }}>
        <Text style={{ fontSize: 30, lineHeight: 36, color: c.text, transform: [{ rotate: entry.category === 'Aspects' ? '-45deg' : '0deg' }] }}>{symbol}</Text></View>
      <View style={{ flex: 1, gap: 4 }}><Small>{entry.category} · Muse original editorial</Small><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 25, lineHeight: 30, color: c.text }}>{entry.title}</Text></View>
    </View>
    <Text style={{ fontSize: 16, lineHeight: 25, color: c.text }}>{entry.summary}</Text>
    {entry.tags.length > 0 && <View accessibilityLabel="Related themes" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{entry.tags.slice(0, 4).map((t) => <View key={t} style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.secondary, 0.09, c.surfaceControl ?? c.surfaceSubtle) }}><Text style={{ fontSize: 12.5, color: c.text }}>{t}</Text></View>)}</View>}
    <EntrySections sections={entry.sections} />
    {onReflect && <MuseButton primary height={42} label="✦ Keep a Reflection" onPress={() => onReflect(entry.id)} />}
    {onCalendar && ['concept-lunar-phases', 'concept-transits'].includes(entry.id) && <MuseButton height={42} label="View calculated lunar and seasonal events →" onPress={onCalendar} />}
    <View style={{ gap: 8 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: c.muted }}>Keep exploring</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{entry.related.map((id) => { const r = libraryEntry(id); return r ? <MuseButton key={id} height={38} label={`${r.glyph ? `${r.glyph} ` : ''}${r.title}`} onPress={() => onOpen(id)} style={{ paddingHorizontal: 12 }} /> : null; })}</View></View>
    <Text style={{ fontSize: 12.5, lineHeight: 19, color: c.muted }}>Reference traditions and factual sources: {entry.sources.map((s, i) => <Text key={s.url}>{i ? ' · ' : ''}<Text accessibilityRole="link" onPress={() => void Linking.openURL(s.url)} style={{ textDecorationLine: 'underline', color: c.text }}>{s.name} ↗</Text></Text>)}</Text>
  </View>;
}
/** The dialog's sections: hairline-divided, each with a small tracked heading in the primary ink. */
export function EntrySections({ sections }: { sections: { title: string; text: string }[] }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View>{sections.map((s, i) => <View key={s.title} style={{ gap: 6, paddingVertical: 14, paddingHorizontal: 2, borderTopWidth: i ? 1 : 0, borderTopColor: c.divider ?? c.border }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: mixColor(c.primary, 0.6, c.text) }}>{s.title}</Text>
    <Text style={{ fontSize: 16, lineHeight: 25.5, color: c.text }}>{s.text}</Text>
  </View>)}</View>;
}
