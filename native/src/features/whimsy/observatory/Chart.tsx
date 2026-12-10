import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { zodiacLabel, zodiacSigns, type ZodiacSign } from '@/lib/cosmic-forecast';
import { libraryEntry, signInfo } from '@/lib/astrology/library';
import { wheelLabels } from '@/lib/astrology/wheel';
import type { NatalAspect, NatalChart, Placement, PlanetId } from '@/lib/astrology/models';
import { Text } from '@native/components/Text';
import { CssGradient } from '@native/components/CssGradient';
import { LinearGradient } from 'expo-linear-gradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { AstrologyEntryDetail, EntrySections } from './Library';
import { SkyField, TwinkleStar } from '@native/features/today/DailyCard';
import { Kicker, Notice, Small, TextButton, chart as ink, planetGlyphs } from './parts';

/** Each element keeps one chart ink across the Birth Chart (elementInk). */
const elementInk: Record<string, number> = { Fire: 2, Earth: 3, Air: 5, Water: 6 };
const modalityInk: Record<string, number> = { Cardinal: 1, Fixed: 4, Mutable: 7 };
const aspectGlyph = { conjunction: '☌', opposition: '☍', trine: '△', square: '□', sextile: '✶' } as const;

/** NatalWheel: signs ring, whole-sign houses, aspect lines and planets with leader lines to their true longitudes. */
export function NatalWheel({ chart, selected, selectedSign, onSelect, onSelectSign, onOpen, size }: { chart: NatalChart; selected: PlanetId | null; selectedSign: ZodiacSign | null; onSelect: (p: PlanetId) => void; onSelectSign: (s: ZodiacSign) => void; onOpen?: (id: string, context?: string) => void; size: number }) {
  const { theme } = useTheme();
  const c = theme.c, muted = c.muted, control = c.surfaceControl ?? c.surfaceSubtle;
  const anchor = chart.ascendant?.longitude ?? 0;
  const point = (lon: number, r: number) => { const a = (180 - (lon - anchor)) * Math.PI / 180; return { x: 270 + r * Math.cos(a), y: 270 + r * Math.sin(a) }; };
  const pos = new Map(chart.placements.map((p) => [p.body, p.longitude])), labels = wheelLabels(chart.placements);
  const segment = (s: number) => { const a = point(s, 252), b = point(s + 30, 252), cc = point(s + 30, 211), d = point(s, 211); return `M ${a.x} ${a.y} A 252 252 0 0 0 ${b.x} ${b.y} L ${cc.x} ${cc.y} A 211 211 0 0 1 ${d.x} ${d.y} Z`; };
  return <Svg width={size} height={size} viewBox="0 0 540 540" accessibilityLabel="Tropical natal chart. Select a planet, or use the placement list below.">
    <Circle cx={270} cy={270} r={252} fill={c.surfaceSubtle} stroke={muted} strokeWidth={1} /><Circle cx={270} cy={270} r={211} fill="none" stroke={muted} /><Circle cx={270} cy={270} r={125} fill="none" stroke={muted} />
    {zodiacSigns.map((sign, i) => { const s = point(i * 30, 211), e = point(i * 30, 252), l = point(i * 30 + 15, 233), on = selectedSign === sign;
      return <G key={sign} onPress={() => onSelectSign(sign)} accessibilityLabel={`Select ${zodiacLabel(sign)} on chart`}><Path d={segment(i * 30)} fill={on ? mixColor(c.primary, 0.19) : 'transparent'} stroke={on ? c.primary : 'transparent'} strokeWidth={2} /><Line x1={s.x} y1={s.y} x2={e.x} y2={e.y} stroke={muted} /><SvgText x={l.x} y={l.y + 8} textAnchor="middle" fontSize={24} fontWeight={on ? '700' : '400'} fill={c.text}>{signInfo[sign].glyph}</SvgText></G>; })}
    {chart.cusps.map((lon, i) => { const s = point(lon, 125), e = point(lon, 211), l = point(lon + 15, 141);
      return <G key={i} onPress={() => onOpen?.(`house-${i + 1}`)}><Line x1={s.x} y1={s.y} x2={e.x} y2={e.y} stroke={muted} strokeWidth={0.8} strokeDasharray="3 4" /><SvgText x={l.x} y={l.y + 4.5} textAnchor="middle" fontSize={13} fill={c.text}>{i + 1}</SvgText></G>; })}
    {chart.aspects.map((a) => { const p = point(pos.get(a.a)!, 117), q = point(pos.get(a.b)!, 117), ctx = `${a.a} ${a.kind} ${a.b}: orb ${a.orb.toFixed(2)}°.`;
      return <G key={`${a.a}/${a.b}`} onPress={() => onOpen?.(`aspect-${a.kind}`, ctx)}><Line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="transparent" strokeWidth={14} /><Line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={muted} strokeWidth={1} opacity={0.7} strokeDasharray={a.kind === 'trine' || a.kind === 'sextile' ? '4 3' : undefined} /></G>; })}
    {chart.placements.map((p) => { const t = point(p.longitude, 207), l = point(labels.get(p.body)!, 180), on = selected === p.body, signOn = selectedSign !== null && p.possibleSigns.includes(selectedSign), dim = selectedSign !== null && !signOn, lit = on || signOn;
      return <G key={p.body} onPress={() => onSelect(p.body)} opacity={dim ? 0.55 : 1} accessibilityLabel={`${p.body}, ${p.possibleSigns.join(' or ')}, ${p.degree.toFixed(1)} degrees${p.uncertain ? ', time-sensitive' : ''}`}>
        <Line x1={t.x} y1={t.y} x2={l.x} y2={l.y} stroke={muted} /><Circle cx={l.x} cy={l.y} r={22} fill={lit ? mixColor(c.primary, 0.2, control) : control} stroke={lit ? c.primary : muted} strokeWidth={lit ? 3 : 1} />
        <SvgText x={l.x} y={l.y + 8} textAnchor="middle" fontSize={23} fill={c.text}>{planetGlyphs[p.body]}</SvgText></G>; })}
    {chart.ascendant && ['ASC', 'MC'].map((label, i) => { const lon = i ? chart.midheaven! : chart.ascendant!.longitude, p = point(lon, 263); return <G key={label}><SvgText x={p.x} y={p.y + 4} textAnchor="middle" fontSize={11} fontFamily={fonts.uiBold} fill={control} stroke={control} strokeWidth={3}>{label}</SvgText><SvgText x={p.x} y={p.y + 4} textAnchor="middle" fontSize={11} fontFamily={fonts.uiBold} fill={c.text}>{label}</SvgText></G>; })}
  </Svg>;
}

/** "Virgo Sun, Sagittarius Moon, Virgo Rising": the Big Three as a title, honest about undecided signs. */
const heroTitle = (chart: NatalChart) => { const name = (s: ZodiacSign[]) => s.map(zodiacLabel).join(' / '); const sun = chart.placements.find((p) => p.body === 'Sun'), moon = chart.placements.find((p) => p.body === 'Moon'); return [sun && `${name(sun.possibleSigns)} Sun`, moon && `${name(moon.possibleSigns)} Moon`, chart.ascendant && `${name(chart.ascendant.possibleSigns)} Rising`].filter(Boolean).join(', '); };
const signs = (list: ZodiacSign[]) => list.map((s) => `${signInfo[s].glyph} ${zodiacLabel(s)}`).join(' / ');

function BigThree({ chart, onPlanet, onLibrary }: { chart: NatalChart; onPlanet: (b: PlanetId) => void; onLibrary: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  // .muse-cosmic-tile in the chart hero: the theme's glass card with Muse's thin gradient ring (surfaces.css ::after, .8).
  const row = (key: string, label: string, value: string, note: string, onPress: () => void) => <LinearGradient key={key} colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ borderRadius: 14, padding: 1 }}>
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', columnGap: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 13, overflow: 'hidden', backgroundColor: pressed ? mixColor(c.primary, 0.08, c.surface) : c.surface })}>
      {/* .muse-cosmic-tile: linear-gradient(140deg, color-mix(accent-primary 7%), transparent) over the glass — the light pink wash */}
      <CssGradient css={`linear-gradient(140deg, ${mixColor(c.primary, 0.07)}, transparent)`} style={{ position: 'absolute', inset: 0 }} />
      <Text style={{ width: 70, fontFamily: fonts.uiBold, fontSize: 10.56, lineHeight: 12.67, letterSpacing: 1.27, textTransform: 'uppercase', color: c.muted }}>{label}</Text>
      <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 17.92, lineHeight: 21.5, color: c.text }}>{value}</Text><Text style={{ fontSize: 13.12, lineHeight: 19.68, color: c.muted }}>{note}</Text></View>
    </Pressable>
  </LinearGradient>;
  return <View style={{ gap: 8 }}>
    {(['Sun', 'Moon'] as const).map((b) => { const p = chart.placements.find((x) => x.body === b)!; return row(b, `${planetGlyphs[b]} ${b}`, signs(p.possibleSigns), b === 'Sun' ? 'Identity and self-expression.' : 'Emotions and inner needs.', () => onPlanet(b)); })}
    {row('rising', '↗ Rising', chart.ascendant ? signs(chart.ascendant.possibleSigns) : 'Time needed', 'How you meet the world.', () => onLibrary('concept-ascendant'))}
  </View>;
}
/** The Moon as it looked at birth: the lit part drawn from the Moon–Sun separation (0° new, 180° full). */
function MoonPhase({ angle, size }: { angle: number; size: number }) {
  const { theme } = useTheme();
  const r = 20, t = angle * Math.PI / 180, rx = Math.abs(Math.cos(t)) * r, waxing = angle < 180, outer = waxing ? 1 : 0, inner = waxing ? (angle < 90 ? 0 : 1) : (angle > 270 ? 1 : 0);
  return <View style={{ shadowColor: '#ffe7a6', shadowOpacity: 0.5, shadowRadius: 22 }}><Svg width={size} height={size} viewBox="-24 -24 48 48"><Circle r={r} fill={mixColor(theme.c.text, 0.12)} stroke={mixColor(theme.c.text, 0.22)} strokeWidth={0.6} /><Path fill="#fbf1cf" d={`M0 ${-r}A${r} ${r} 0 0 ${outer} 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${inner} 0 ${-r}Z`} /></Svg></View>;
}
function Meter({ value, color }: { value: number; color: string }) {
  const { theme } = useTheme();
  return <View style={{ flex: 1, height: 10, borderRadius: 999, backgroundColor: mixColor(theme.c.text, 0.12), overflow: 'hidden' }}>{value > 0 && <CssGradient css={`linear-gradient(90deg, ${color}, ${mixColor(color, 0.55, '#ffffff')})`} style={{ height: '100%', width: `${value * 10}%`, borderRadius: 999 }} />}</View>;
}
function ChartSnapshot({ chart, onLibrary }: { chart: NatalChart; onLibrary: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const sun = chart.placements.find((p) => p.body === 'Sun')!, moon = chart.placements.find((p) => p.body === 'Moon')!;
  const phaseAngle = ((moon.longitude - sun.longitude) % 360 + 360) % 360, phase = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'][Math.floor(((phaseAngle + 22.5) % 360) / 45)];
  const groups = [{ title: 'Elements', items: ['Fire', 'Earth', 'Air', 'Water'] }, { title: 'Modalities', items: ['Cardinal', 'Fixed', 'Mutable'] }].map((g) => ({ title: g.title, items: g.items.map((name) => ({ name, count: chart.placements.filter((p) => signInfo[p.sign][g.title === 'Elements' ? 'element' : 'modality'] === name).length })) }));
  const axes = chart.ascendant && chart.midheaven !== null ? [['Ascendant', 'concept-ascendant', chart.ascendant.longitude], ['Descendant', 'concept-descendant', (chart.ascendant.longitude + 180) % 360], ['Midheaven', 'concept-midheaven', chart.midheaven], ['IC', 'concept-imum-coeli', (chart.midheaven + 180) % 360]] as const : [];
  const retro = chart.placements.filter((p) => p.retrograde).map((p) => p.body);
  const dominant = (items: { name: string; count: number }[]) => { const top = Math.max(...items.map((i) => i.count)); return items.filter((i) => i.count === top).map((i) => i.name).join(' & '); };
  const inSign = (lon: number) => zodiacSigns[Math.floor(lon / 30)]!;
  const panel = (children: React.ReactNode) => <View style={{ flexBasis: '47%', flexGrow: 1, gap: 8, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>{children}</View>;
  const h5 = (t: string) => <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
  return <View accessibilityLabel="My Cosmic Snapshot" style={{ gap: 16, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(60% 80% at 100% 0%, ${mixColor(ink(theme, 5), 0.12)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ gap: 4 }}><Kicker>At a glance</Kicker><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 24, color: c.text }}>My Cosmic Snapshot</Text><Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>A quick map of calculated patterns in this chart. Traditions give them meaning; the numbers come from placements.</Text></View>
    {panel(<>{h5('Approximate natal lunar phase')}<View style={{ alignItems: 'center', gap: 6, paddingVertical: 6 }}><MoonPhase angle={phaseAngle} size={86} /><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 24, lineHeight: 27, color: c.text }}>{phase}</Text><Text style={{ fontSize: 13, color: c.muted }}>{phaseAngle.toFixed(1)}° from the Sun</Text></View>
      <Small>Geocentric Moon–Sun ecliptic separation · {chart.accuracy === 'exact' ? 'from your recorded instant' : 'provisional from the interval midpoint'}</Small><View style={{ alignSelf: 'center' }}><TextButton label="Understand lunar phases →" onPress={() => onLibrary('concept-lunar-phases')} /></View></>)}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{groups.map((g) => <React.Fragment key={g.title}>{panel(<>{h5(g.title)}<Text style={{ fontFamily: fonts.editorialItalic, fontSize: 15, color: c.muted }}>Mostly <Text style={{ fontFamily: fonts.editorial, fontSize: 20, color: c.text }}>{dominant(g.items)}</Text></Text>
      <View style={{ gap: 7 }}>{g.items.map((i) => <View key={i.name} accessibilityLabel={`${i.name}: ${i.count} of 10 placements`} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Text style={{ width: 62, fontSize: 12.5, color: c.text }}>{i.name}</Text><Meter value={i.count} color={ink(theme, (g.title === 'Elements' ? elementInk : modalityInk)[i.name]!)} /><Text style={{ width: 16, textAlign: 'right', fontFamily: fonts.uiBold, fontSize: 12.5, color: c.text }}>{i.count}</Text></View>)}</View>
      <Small>Ten calculated bodies{chart.placements.some((p) => p.possibleSigns.length > 1) ? ' · some signs may change within the birth-time interval' : ''}.</Small></>)}</React.Fragment>)}</View>
    {axes.length > 0 && <View style={{ gap: 8 }}>{h5('Angles')}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{axes.map(([label, id, lon]) => { const s = inSign(lon), a = ink(theme, elementInk[signInfo[s].element]!); return <Pressable key={label} accessibilityRole="button" onPress={() => onLibrary(id)} style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, gap: 3, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: pressed ? a : mixColor(a, 0.35, c.border), backgroundColor: c.surfaceSubtle, overflow: 'hidden', transform: [{ translateY: pressed ? -2 : 0 }] })}>
      <CssGradient css={`radial-gradient(90% 90% at 100% 0%, ${mixColor(a, 0.16)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: c.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 20, lineHeight: 23, color: c.text }}><Text style={{ color: a }}>{signInfo[s].glyph}</Text> {zodiacLabel(s)}</Text>
      <Text style={{ fontSize: 12, lineHeight: 16, color: c.muted }}>{(lon % 30).toFixed(2)}° · {lon.toFixed(2)}° ecliptic{chart.accuracy === 'approximate' ? ' · provisional' : ''}</Text></Pressable>; })}</View></View>}
    <Small>{retro.length ? `Apparent retrograde at birth: ${retro.join(', ')}.` : 'No displayed bodies were retrograde at the calculated instant.'} <Text accessibilityRole="button" onPress={() => onLibrary('concept-retrograde')} style={{ color: c.text, textDecorationLine: 'underline' }}>What does retrograde mean? →</Text></Small>
  </View>;
}

const chartViews = [['snapshot', 'Snapshot'], ['charts', 'Charts'], ['houses', 'Houses'], ['aspects', 'Aspects']] as const;
type ChartView = typeof chartViews[number][0];
/** CosmicChart: the empty invitation, or the chart hero (title, Big Three, wheel) with its four views. */
export function CosmicChart({ chart, onPlanet, onLibrary, onDelete, onProfile, tools, share }: { chart: NatalChart | null; onPlanet: (b: PlanetId) => void; onLibrary: (id: string, context?: string) => void; onDelete: () => void; onProfile: () => void; tools?: React.ReactNode; share?: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [view, setView] = useState<ChartView>('snapshot'), [selection, setSelection] = useState<{ kind: 'planet'; id: PlanetId } | { kind: 'sign'; id: ZodiacSign } | null>(null), [aspectFilter, setAspectFilter] = useState<'all' | NatalAspect['kind']>('all'), [width, setWidth] = useState(0), [heroH, setHeroH] = useState(0);
  const selectedPlanet = selection?.kind === 'planet' ? selection.id : null, selectedSign = selection?.kind === 'sign' ? selection.id : null;
  const select = (b: PlanetId) => { setSelection({ kind: 'planet', id: b }); onPlanet(b); };
  const selectSign = (s: ZodiacSign) => setSelection((cur) => cur?.kind === 'sign' && cur.id === s ? null : { kind: 'sign', id: s });
  if (!chart) return <View style={{ gap: 16 }}>
    <View style={{ alignItems: 'center', gap: 10, padding: 24, borderRadius: 26, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
      <CssGradient css={`radial-gradient(70% 60% at 50% 30%, ${mixColor(ink(theme, 5), 0.16)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
      <Svg width={150} height={150} viewBox="0 0 160 160">{[74, 56, 20].map((r, i) => <Circle key={r} cx={80} cy={80} r={r} fill="none" stroke={mixColor(c.text, 0.35)} strokeDasharray={i === 1 ? '2 4' : undefined} />)}
        {Array.from({ length: 12 }, (_, i) => { const a = Math.PI * 2 * i / 12; return <Line key={i} x1={80 + 20 * Math.cos(a)} y1={80 + 20 * Math.sin(a)} x2={80 + 74 * Math.cos(a)} y2={80 + 74 * Math.sin(a)} stroke={mixColor(c.text, 0.35)} />; })}
        {[0.4, 1.6, 2.5, 3.9, 5.1].map((a, i) => <Circle key={`p${i}`} cx={80 + 65 * Math.cos(a)} cy={80 + 65 * Math.sin(a)} r={i === 0 ? 5 : 3.5} fill={ink(theme, i + 1)} />)}</Svg>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 26, color: c.text, textAlign: 'center' }}>Your sky, when you’re ready</Text>
      <Text style={{ fontSize: 14.5, lineHeight: 22, color: c.muted, textAlign: 'center' }}>Add optional birth details to calculate a chart. Unknown time is welcome: Muse shows reliable signs and possibilities, with no invented Rising sign.</Text>
      <MuseButton primary height={42} label="Open My Cosmic Profile" onPress={onProfile} style={{ paddingHorizontal: 16 }} />
    </View>{tools}</View>;
  const tile = (key: string, onPress: () => void, children: React.ReactNode, accent?: string) => <Pressable key={key} accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ gap: 6, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: pressed ? c.primary : c.border, backgroundColor: c.surface, overflow: 'hidden' })}>
    <CssGradient css={`radial-gradient(110% 80% at 100% 0%, ${mixColor(accent ?? ink(theme, 5), 0.14)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />{children}</Pressable>;
  return <View style={{ gap: 16 }}>
    {/* .muse-chart-hero (surfaces.css + CosmicObservatory.css): rainbow ring at .8, glass, a secondary glow top-right, a warm glow
        bottom-left, the sky.css starfield fading downward, and the twinkling star after the title. */}
    <View style={{ borderRadius: 20, shadowColor: 'rgb(40,60,50)', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } }}>
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ position: 'absolute', inset: 0, borderRadius: 20, opacity: 0.8 }} />
    <View style={{ margin: 1, gap: 12, padding: 17, borderRadius: 19, backgroundColor: c.surface, overflow: 'hidden' }} onLayout={(e) => { setWidth(e.nativeEvent.layout.width - 34); setHeroH(e.nativeEvent.layout.height); }}>
      <CssGradient css={`radial-gradient(70% 90% at 100% 0%, ${mixColor(c.secondary, 0.18)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
      <CssGradient css={`radial-gradient(60% 80% at 0% 100%, ${mixColor(c.warm, 0.1)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
      {width > 0 && heroH > 0 ? <Svg pointerEvents="none" width={width + 34} height={heroH} style={{ position: 'absolute', left: 0, top: 0 }}><SkyField w={width + 34} h={heroH} ink={mixColor(c.secondary, 0.6, '#ffffff')} text={c.text} /></Svg> : null}
      <Kicker>Your birth chart</Kicker>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 29, lineHeight: 31, color: c.text }}>{heroTitle(chart)}<Text>{' '}</Text></Text>
      <View pointerEvents="none" style={{ position: 'absolute', right: 18, top: 70 }}><TwinkleStar color={mixColor(c.secondary, 0.6, c.text)} /></View>
      <Text style={{ fontSize: 13.5, color: c.muted }}>Western tropical · Whole Sign houses · Astronomy Engine {chart.version}</Text>
      <BigThree chart={chart} onPlanet={select} onLibrary={(id) => onLibrary(id)} />
      <TextButton label="Delete calculated chart" onPress={onDelete} />
      {width > 0 && <View style={{ alignItems: 'center' }}><NatalWheel chart={chart} selected={selectedPlanet} selectedSign={selectedSign} onSelect={select} onSelectSign={selectSign} onOpen={onLibrary} size={Math.min(width, 460)} /></View>}
      {selection && <View accessibilityLiveRegion="polite" style={{ gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.selectedBorder ?? c.primary, backgroundColor: c.surfaceSubtle }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{selection.kind === 'sign' ? `${signInfo[selection.id].glyph} ${zodiacLabel(selection.id)}` : `${planetGlyphs[selection.id]} ${selection.id}`}</Text>
        <Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>{selection.kind === 'sign' ? `${chart.placements.filter((p) => p.possibleSigns.includes(selection.id)).length} calculated placements may occupy this sign. ${signInfo[selection.id].themes}.` : 'Selected planet highlighted on the wheel and in the placement list.'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{selection.kind === 'sign' && <MuseButton height={36} label="Explore sign" onPress={() => onLibrary(`sign-${selection.id}`)} style={{ paddingHorizontal: 12 }} />}<TextButton label="Clear selection" onPress={() => setSelection(null)} /></View>
      </View>}
      <Small style={{ textAlign: 'center' }}>Select a planet or use the text list. Positions use {chart.accuracy === 'unknown' ? 'the local-day interval midpoint' : chart.accuracy === 'approximate' ? 'your approximate time' : 'the recorded instant'}. Glyph labels may be spaced for readability; leader lines retain the true longitude.</Small>
    </View>
    </View>
    <View accessibilityLabel="Birth chart views" style={{ flexDirection: 'row', padding: 3, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>{chartViews.map(([id, label]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: view === id }} onPress={() => setView(id)} style={{ flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: view === id ? 1 : 0, borderColor: c.selectedBorder ?? c.primary, backgroundColor: view === id ? mixColor(c.primary, 0.12, c.surfaceSubtle) : 'transparent' }}><Text style={{ fontFamily: view === id ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.5, color: c.text }}>{label}</Text></Pressable>)}</View>

    {view === 'snapshot' && <>
      <ChartSnapshot chart={chart} onLibrary={(id) => onLibrary(id)} />
      <View style={{ gap: 12, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: c.text }}>Planetary placements</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{chart.placements.map((p) => {
          const pl = ink(theme, elementInk[signInfo[p.sign].element]!), on = selectedPlanet === p.body, signOn = selectedSign !== null && p.possibleSigns.includes(selectedSign), dim = selectedSign !== null && !signOn;
          return <Pressable key={p.body} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => select(p.body)} style={{ flexBasis: '47%', flexGrow: 1, gap: 6, paddingVertical: 12, paddingHorizontal: 13, borderRadius: 16, borderWidth: 1, borderColor: on || signOn ? c.selectedBorder ?? c.primary : mixColor(pl, 0.3, c.border), backgroundColor: c.surfaceSubtle, opacity: dim ? 0.65 : 1, overflow: 'hidden' }}>
            <CssGradient css={`radial-gradient(90% 90% at 100% 0%, ${mixColor(pl, 0.14)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(pl, 0.22) }}><Text style={{ fontSize: 15, color: mixColor(pl, 0.6, c.text) }}>{planetGlyphs[p.body]}</Text></View><Text style={{ flex: 1, fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{p.body}</Text>
              {p.retrograde && <View accessibilityLabel="Apparent retrograde" style={{ paddingVertical: 2, paddingHorizontal: 7, borderRadius: 999, backgroundColor: mixColor(ink(theme, 2), 0.18) }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, color: mixColor(ink(theme, 2), 0.6, c.text) }}>℞</Text></View>}</View>
            <Text style={{ fontFamily: fonts.editorial, fontSize: 17, lineHeight: 21, color: c.text }}>{signs(p.possibleSigns)}</Text>
            <Text style={{ fontSize: 12.5, color: c.muted }}>{p.degree.toFixed(2)}°{p.house ? ` · House ${p.house}` : ''}{p.uncertain ? <Text style={{ fontStyle: 'italic' }}> · provisional</Text> : null}</Text>
          </Pressable>;
        })}</View>
        <Small>{chart.instant ? `Resolved instant: ${chart.instant}` : `Time interval: ${chart.interval.start} – ${chart.interval.end}`}{'\n'}Calculated {new Date(chart.calculatedAt).toLocaleString()} · stated position precision ±{chart.precisionArcminutes}′</Small>
      </View>
      {chart.warnings.length > 0 && <Notice>{chart.warnings.map((w) => <Text key={w} style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{w}</Text>)}</Notice>}
      {chart.ascendant && <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>ASC {chart.ascendant.longitude.toFixed(2)}° · MC {chart.midheaven!.toFixed(2)}°. The Midheaven is calculated independently and need not equal the tenth Whole Sign cusp.</Text>}
      {share}
    </>}
    {view === 'charts' && tools}
    {view === 'houses' && <View style={{ gap: 10 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: c.text }}>The twelve houses</Text>
      {chart.cusps.length ? chart.cusps.map((cusp, i) => { const s = zodiacSigns[Math.floor(cusp / 30)]!, here = chart.placements.filter((p) => p.house === i + 1);
        return tile(`h${i}`, () => onLibrary(`house-${i + 1}`, `House ${i + 1}: ${zodiacLabel(s)} begins at 0°. ${chart.accuracy === 'approximate' ? 'House assignments are provisional.' : ''}`), <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 26, lineHeight: 28, color: mixColor(c.primary, 0.7, c.text) }}>{String(i + 1).padStart(2, '0')}</Text><Text style={{ fontFamily: fonts.uiBold, fontSize: 15.5, color: c.text }}>House {i + 1}</Text><Text style={{ marginLeft: 'auto', fontSize: 13, color: c.muted }}>{signInfo[s].glyph} {zodiacLabel(s)} · 0°</Text></View>
          <Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>{libraryEntry(`house-${i + 1}`)!.summary}</Text>
          <Text style={{ fontSize: 12.5, color: c.text }}>{here.length ? `Your placements: ${here.map((p) => p.body).join(', ')}` : 'No recorded planets in this house'}</Text></>); })
        : <Text style={{ color: c.muted }}>Houses require a resolved birth time and horizon geometry.</Text>}</View>}
    {view === 'aspects' && <View style={{ gap: 10 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: c.text }}>Major aspects</Text>
      {chart.aspects.length > 0 && <View accessibilityLabel="Filter aspects by type" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(['all', 'conjunction', 'sextile', 'square', 'trine', 'opposition'] as const).filter((k) => k === 'all' || chart.aspects.some((a) => a.kind === k)).map((k) => <MuseButton key={k} selected={aspectFilter === k} height={34} label={k === 'all' ? 'All' : k} onPress={() => setAspectFilter(k)} style={{ paddingHorizontal: 12 }} />)}</View>}
      {chart.aspects.length ? chart.aspects.filter((a) => aspectFilter === 'all' || a.kind === aspectFilter).map((a) => tile(`${a.a}/${a.b}`, () => onLibrary(`aspect-${a.kind}`, `${a.a} ${a.kind} ${a.b}: separation ${a.angle.toFixed(2)}°, orb ${a.orb.toFixed(2)}°${a.uncertain ? ' · provisional' : ''}.`), <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ fontSize: 24, lineHeight: 28, color: c.primary }}>{aspectGlyph[a.kind]}</Text><Text style={{ flex: 1, fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{a.a} · {a.kind} · {a.b}</Text></View>
        <Text style={{ fontSize: 13, color: c.text }}>{a.angle.toFixed(2)}° separation · {a.orb.toFixed(2)}° orb{a.uncertain ? ' · provisional' : ''}</Text>
        <Text style={{ fontSize: 13, lineHeight: 19, color: c.muted }}>{libraryEntry(`aspect-${a.kind}`)!.summary}</Text></>, ink(theme, 4)))
        : <Text style={{ color: c.muted }}>{chart.accuracy === 'unknown' ? 'Exact aspects are unavailable with unknown birth time.' : 'No major aspects fall within the declared orbs.'}</Text>}</View>}
  </View>;
}

/** PlacementDetail: read like a horoscope (strength, edge, love, work, symbolism), then house, aspects and details. */
export function PlacementDetail({ placement, chart, onLibrary }: { placement: Placement; chart: NatalChart; onLibrary: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [more, setMore] = useState(false);
  const body = libraryEntry(`planet-${placement.body.toLowerCase()}`)!, sign = libraryEntry(`sign-${placement.sign}`)!, s = signInfo[placement.sign];
  const possible = placement.possibleSigns.map(zodiacLabel).join(' / '), single = placement.possibleSigns.length === 1, name = zodiacLabel(placement.sign);
  const relevant = chart.aspects.filter((a) => a.a === placement.body || a.b === placement.body);
  const themes = body.summary.replace(/^Traditional or modern astrological themes:\s*/, '').replace(/\.$/, '');
  const house = placement.house ? libraryEntry(`house-${placement.house}`) : undefined, section = (t: string) => body.sections.find((x) => x.title === t), symbolism = sign.sections.find((x) => x.title === 'Symbolism');
  const chip = (t: string, provisional = false) => <View key={t} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: provisional ? c.secondary : c.border, backgroundColor: c.surfaceSubtle }}><Text style={{ fontSize: 12.5, color: c.text }}>{t}</Text></View>;
  const sections: { title: string; text: string }[] = [];
  if (single) { sections.push({ title: 'Love & relationships', text: s.love }, { title: 'Career & creativity', text: s.work }); if (symbolism) sections.push({ title: `${s.glyph} Symbolism`, text: symbolism.text }); }
  if (house) sections.push({ title: house.title, text: `${house.summary}\n\n${house.sections[0]!.text}` });
  return <View style={{ gap: 14 }}>
    <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 3, borderTopColor: c.primary }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: c.selectedBorder ?? c.border, backgroundColor: mixColor(c.warm ?? c.pop, 0.18, c.surfaceControl ?? c.surfaceSubtle) }}><Text style={{ fontSize: 30, lineHeight: 36, color: c.text }}>{planetGlyphs[placement.body]}</Text></View>
        <View style={{ flex: 1, gap: 3 }}><Kicker>Your {placement.body} · {chart.zodiac} zodiac</Kicker><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 25, lineHeight: 29, color: c.text }}>{placement.body} in {possible}{single ? ` ${s.glyph}` : ''}</Text></View>
      </View>
      <Text style={{ fontSize: 16, lineHeight: 25, color: c.text }}>{single ? `${themes[0]!.toUpperCase() + themes.slice(1)}, expressed through ${name}’s ${s.themes}.` : `${body.summary} More than one sign is possible for this placement; each is below.`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{single && [s.element, s.modality, `Ruled by ${s.traditional}`].map((t) => chip(t))}{placement.house ? chip(`House ${placement.house}`) : null}{placement.retrograde ? chip('Retrograde') : null}{placement.uncertain ? chip('Provisional', true) : null}</View>
    </View>
    {single && <View style={{ flexDirection: 'row', gap: 10 }}>{([['Strength', s.strength, ink(theme, 3)], ['Growing edge', s.challenge, ink(theme, 2)]] as const).map(([t, text, a]) => <View key={t} style={{ flex: 1, gap: 6, padding: 13, borderRadius: 15, borderWidth: 1, borderColor: mixColor(a, 0.35, c.border), backgroundColor: mixColor(a, 0.08, c.surfaceSubtle) }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: mixColor(a, 0.7, c.text) }}>{t}</Text><Text style={{ fontSize: 14.5, lineHeight: 22, color: c.text }}>{text}</Text></View>)}</View>}
    <EntrySections sections={sections} />
    {relevant.length > 0 && <View style={{ gap: 8 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: mixColor(c.primary, 0.6, c.text) }}>Calculated aspects involving {placement.body}</Text><Text style={{ fontSize: 14.5, lineHeight: 22, color: c.text }}>These links connect this placement to the other bodies in your chart. The geometry is calculated; traditional meanings are interpretive.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{relevant.map((a) => <MuseButton key={`${a.a}/${a.b}`} height={36} label={`${a.a} ${a.kind} ${a.b} · ${a.orb.toFixed(2)}° orb${a.uncertain ? ' · provisional' : ''}`} onPress={() => onLibrary(`aspect-${a.kind}`)} style={{ paddingHorizontal: 12 }} />)}</View></View>}
    {single && <Notice><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: c.muted }}>Reflect</Text><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, lineHeight: 25, color: c.text }}>{s.prompt}</Text></Notice>}
    {placement.possibleSigns.filter((v) => v !== placement.sign).map((v) => <AstrologyEntryDetail key={v} entry={libraryEntry(`sign-${v}`)!} onOpen={onLibrary} />)}
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore(!more)} style={{ paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{more ? '▾' : '▸'} About the {placement.body} & chart details</Text></Pressable>
    {more && <View style={{ gap: 10 }}>
      <EntrySections sections={(['Interpretive tradition', 'Reflect', 'Astronomical fact'] as const).map((t) => { const x = section(t); return x ? { title: t === 'Reflect' ? `Reflect on your ${placement.body}` : t, text: x.text } : null; }).filter((x): x is { title: string; text: string } => !!x)} />
      <Notice><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>Position in your chart</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 4 }}>{[`${placement.degree.toFixed(2)}° ${name}`, ...(placement.house ? [`House ${placement.house}`] : []), ...(placement.retrograde ? ['Apparent retrograde'] : []), placement.uncertain ? 'Provisional' : 'Calculated'].map((t) => chip(t))}</View>
        <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>Planetary position: {placement.longitude.toFixed(2)}° tropical longitude. {placement.house ? `Whole Sign House ${placement.house}.` : 'House unavailable without a resolved birth time and place.'}</Text>
        {placement.uncertain && <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{chart.accuracy === 'exact' ? 'This sign boundary is within the engine’s stated ±1 arcminute precision.' : 'This degree is a representative position, not a precise birth-time result.'} Possible signs: {placement.possibleSigns.map(zodiacLabel).join(' or ')}. {chart.accuracy === 'unknown' ? 'The birth instant is unresolved; Rising, houses and exact aspects are unavailable.' : chart.accuracy === 'approximate' ? 'Time-sensitive chart details remain provisional.' : 'The recorded time remains exact.'}</Text>}
      </Notice>
    </View>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[`planet-${placement.body.toLowerCase()}`, ...placement.possibleSigns.map((v) => `sign-${v}`), ...(placement.house ? [`house-${placement.house}`] : [])].map((id) => <MuseButton key={id} height={36} label={libraryEntry(id)!.title} onPress={() => onLibrary(id)} style={{ paddingHorizontal: 12 }} />)}</View>
  </View>;
}
