import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Switch, TextInput, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { zodiacLabel, zodiacSigns } from '@/lib/cosmic-forecast';
import { libraryEntry, signInfo } from '@/lib/astrology/library';
import type { AstrologyReference, BirthPlace, BirthProfile, ComparisonProfile, NatalChart, Placement } from '@/lib/astrology/models';
import type { CompositeResult, CrossAspect, SynastryResult, TransitResult } from '@/lib/astrology/chart-tools';
import { wheelLabels } from '@/lib/astrology/wheel';
import { Text } from '@native/components/Text';
import { DateField } from '@native/components/DateField';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { PickerSheet } from '@native/features/envision/compass/stories/parts';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { calculateChart, comparisonProfiles, deleteComparison, saveComparison, searchPlaces } from './data';
import { Mark, Notice, Small, TextButton, chart as ink, planetGlyphs } from './parts';

type Tool = 'natal' | 'synastry' | 'composite' | 'transit';
type ToolResult = { kind: 'natal'; chart: NatalChart } | SynastryResult | CompositeResult | TransitResult;
const toolMarks = { natal: { icon: 'wheel', tone: 5 }, synastry: { icon: 'heart', tone: 2 }, composite: { icon: 'orbit', tone: 1 }, transit: { icon: 'comet', tone: 4 } } as const;
const tools = [
  { id: 'natal', title: 'Natal Chart', description: 'Map one birth sky, either from your saved profile or a separate temporary profile.', action: 'Create' },
  { id: 'synastry', title: 'Synastry Chart', description: 'Overlay two birth skies and inspect calculated inter-chart aspects for any relationship.', action: 'Compare' },
  { id: 'composite', title: 'Composite Chart', description: 'Explore the shortest-arc midpoint chart derived from two natal charts.', action: 'Create' },
  { id: 'transit', title: 'Transit Chart', description: 'Compare a selected date and time with a natal chart.', action: 'Explore' },
] as const;
const blank = (): BirthProfile => ({ date: '', time: '', accuracy: 'unknown', uncertaintyMinutes: 30, place: null, zodiac: 'tropical', houseSystem: 'whole-sign' });
const accuracyLabels = { unknown: 'Unknown time', approximate: 'Approximate time', exact: 'Exact recorded time' } as const;
const foldLabels: Record<string, string> = { '': 'Ask if ambiguous', earlier: 'Earlier occurrence', later: 'Later occurrence' };

export function FieldLabel({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <Text style={{ fontSize: 13.5, color: theme.c.text }}>{children}</Text>;
}
export function Field({ label, value, onChange, placeholder, numeric, max }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean; max?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ flexGrow: 1, flexBasis: '45%', gap: 5 }}><FieldLabel>{label}</FieldLabel><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted} maxLength={max} keyboardType={numeric ? 'numbers-and-punctuation' : 'default'} autoCapitalize="none" autoCorrect={false}
    style={{ fontFamily: fonts.ui, height: 42, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 15, color: c.text }} /></View>;
}
export function MenuField({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ flexGrow: 1, flexBasis: '45%', gap: 5 }}><FieldLabel>{label}</FieldLabel><Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress} style={{ height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 15, color: c.text }}>{value}</Text><Text style={{ color: c.muted }}>▾</Text></Pressable></View>;
}
export function CheckRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: theme.c.selectedBorder }} /><Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: theme.c.text }}>{label}</Text></View>;
}
/** The shared birth-information fields: date, time accuracy, local time, uncertainty and the repeated-hour fold. */
export function BirthTimeFields({ value, patch, foldDisclosure = false }: { value: BirthProfile; patch: (p: Partial<BirthProfile>) => void; foldDisclosure?: boolean }) {
  const { theme } = useTheme();
  const [menu, setMenu] = useState<'' | 'accuracy' | 'fold'>(''), [foldOpen, setFoldOpen] = useState(false);
  return <View style={{ gap: 12 }}>
    <DateField label="Birth date" value={value.date || undefined} optional emptyLabel="Choose date" onChange={(v) => patch({ date: v ?? '' })} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <MenuField label="Time accuracy" value={accuracyLabels[value.accuracy]} onPress={() => setMenu('accuracy')} />
      {value.accuracy !== 'unknown' && <Field label="Local birth time" value={value.time} onChange={(v) => patch({ time: v })} placeholder="HH:MM (24-hour)" numeric max={5} />}
      {value.accuracy === 'approximate' && <Field label="Uncertainty ± minutes" value={String(value.uncertaintyMinutes)} onChange={(v) => patch({ uncertaintyMinutes: Number(v.replace(/\D/g, '')) || 0 })} numeric max={3} />}
      {value.accuracy !== 'unknown' && !foldDisclosure && <MenuField label="Repeated clock time" value={foldLabels[value.fold ?? '']!} onPress={() => setMenu('fold')} />}
    </View>
    {value.accuracy !== 'unknown' && foldDisclosure && <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: foldOpen }} onPress={() => setFoldOpen(!foldOpen)}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: theme.c.text }}>{foldOpen ? '▾' : '▸'} Time near a clock change?</Text></Pressable>
      {foldOpen && <><Small>If the recorded time occurred twice, select its earlier or later occurrence. A nonexistent time must be corrected from the birth record.</Small><MenuField label="Repeated time occurrence" value={foldLabels[value.fold ?? '']!} onPress={() => setMenu('fold')} /></>}
    </View>}
    <PickerSheet visible={menu === 'accuracy'} title="Birth time accuracy" options={(['unknown', 'approximate', 'exact'] as const).map((id) => ({ id, label: accuracyLabels[id] }))} onSelect={(v) => patch({ accuracy: v as BirthProfile['accuracy'] })} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'fold'} title="Repeated time occurrence" options={Object.entries(foldLabels).map(([id, label]) => ({ id, label }))} onSelect={(v) => patch({ fold: (v || undefined) as BirthProfile['fold'] })} onClose={() => setMenu('')} />
  </View>;
}
/** Birthplace search (GeoNames through Muse's places route) plus manual name, coordinates and timezone. */
export function PlaceFields({ place, onPlace, manualOpen = true }: { place: BirthPlace; onPlace: (p: BirthPlace, picked?: boolean) => void; manualOpen?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [query, setQuery] = useState(''), [places, setPlaces] = useState<BirthPlace[]>([]), [searching, setSearching] = useState(false), [error, setError] = useState('');
  async function find() { if (query.trim().length < 2) return; setSearching(true); setError(''); try { setPlaces(await searchPlaces(query)); } catch (e) { setError(e instanceof Error ? e.message : 'Birthplace search is unavailable.'); } finally { setSearching(false); } }
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <View style={{ flex: 1 }}><Field label="Search city, region or country" value={query} onChange={setQuery} placeholder="For example, Paris France" max={100} /></View>
      <MuseButton height={42} label={searching ? 'Searching…' : 'Find place'} disabled={searching || query.trim().length < 2} onPress={() => void find()} style={{ paddingHorizontal: 12 }} />
    </View>
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text> : null}
    {places.length > 0 && <View accessibilityLabel="Birthplace results" style={{ gap: 6 }}>{places.map((p) => <Pressable key={p.id} accessibilityRole="button" onPress={() => { onPlace(p, true); setPlaces([]); }} style={({ pressed }) => ({ gap: 2, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: pressed ? c.primary : c.border, backgroundColor: c.surfaceSubtle })}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{p.name}</Text><Text style={{ fontSize: 12.5, color: c.muted }}>{p.latitude.toFixed(4)}, {p.longitude.toFixed(4)} · {p.timeZone}</Text></Pressable>)}</View>}
    {manualOpen && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      <Field label="Place name" value={place.name} onChange={(v) => onPlace({ ...place, id: 'manual', name: v })} max={200} />
      <Field label="IANA timezone" value={place.timeZone} onChange={(v) => onPlace({ ...place, timeZone: v })} placeholder="Europe/Paris" />
      <Field label="Latitude (north +)" value={String(place.latitude)} onChange={(v) => onPlace({ ...place, id: 'manual', latitude: Number(v) || 0 })} numeric />
      <Field label="Longitude (east +)" value={String(place.longitude)} onChange={(v) => onPlace({ ...place, id: 'manual', longitude: Number(v) || 0 })} numeric />
    </View>}
  </View>;
}

function PersonInput({ label, value, onChange, saved }: { label: string; value: BirthProfile; onChange: (v: BirthProfile) => void; saved: BirthProfile | null }) {
  const { theme } = useTheme();
  const c = theme.c, patch = (u: Partial<BirthProfile>) => onChange({ ...value, ...u });
  return <View style={{ gap: 12, padding: 14, borderRadius: 15, borderWidth: 1, borderColor: c.border }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{label}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><MuseButton height={38} label="Use my saved birth profile" disabled={!saved} onPress={() => saved && onChange(structuredClone(saved))} style={{ paddingHorizontal: 12 }} /><TextButton label="Clear" onPress={() => onChange(blank())} /></View>
    <BirthTimeFields value={value} patch={patch} />
    <CheckRow label="Birthplace unknown" value={!value.place} onChange={(v) => patch({ place: v ? null : { id: 'manual', name: '', latitude: 0, longitude: 0, timeZone: '' } })} />
    {value.place && <><PlaceFields place={value.place} onPlace={(p) => patch({ place: p })} /><Small>Confirm the location and historical timezone against the birth record, especially before 1970.</Small></>}
  </View>;
}

/** Two rings of planet glyphs over the zodiac (ChartOverlay), or one ring for a single chart (ChartSingleWheel). */
function ChartRings({ one, two, oneLabel, twoLabel, center }: { one: NatalChart; two?: NatalChart; oneLabel: string; twoLabel?: string; center?: string }) {
  const { theme } = useTheme();
  const c = theme.c, [w, setW] = useState(0);
  const anchor = one.ascendant?.longitude ?? 0, point = (lon: number, r: number) => { const a = (180 - lon + anchor) * Math.PI / 180; return { x: 250 + r * Math.cos(a), y: 250 + r * Math.sin(a) }; };
  const ring = (chart: NatalChart, from: number, to: number, fill: string) => { const labels = wheelLabels(chart.placements); return chart.placements.map((p) => { const o = point(p.longitude, from), l = point(labels.get(p.body)!, to); return <G key={`${fill}/${p.body}`}><Line x1={o.x} y1={o.y} x2={l.x} y2={l.y} stroke={c.muted} /><SvgText x={l.x} y={l.y + 7} textAnchor="middle" fontSize={19} fill={c.surfaceSubtle} stroke={c.surfaceSubtle} strokeWidth={3}>{planetGlyphs[p.body]}</SvgText><SvgText x={l.x} y={l.y + 7} textAnchor="middle" fontSize={19} fill={fill}>{planetGlyphs[p.body]}</SvgText></G>; }); };
  return <View style={{ alignItems: 'center', gap: 7 }} onLayout={(e) => setW(Math.min(e.nativeEvent.layout.width, 420))}>
    {w > 0 && <Svg width={w} height={w} viewBox="0 0 500 500" accessibilityLabel={two ? `${oneLabel} and ${twoLabel} tropical planetary positions on two rings. A complete text list follows.` : `${oneLabel} tropical planetary positions. A complete text list follows.`}>
      {(two ? [226, 187, 140] : [226, 179]).map((r) => <Circle key={r} cx={250} cy={250} r={r} fill="none" stroke={c.border} strokeWidth={2} />)}
      {zodiacSigns.map((s, i) => { const p = point(i * 30 + 15, 244); return <SvgText key={s} x={p.x} y={p.y + 6} textAnchor="middle" fontSize={18} fill={c.text}>{signInfo[s].glyph}</SvgText>; })}
      {two ? <>{ring(one, 188, 211, c.primary)}{ring(two, 139, 164, c.secondary)}</> : ring(one, 180, 205, c.primary)}
      {center ? <SvgText x={250} y={256} textAnchor="middle" fontSize={18} fontFamily={fonts.ui} fill={c.muted}>{center}</SvgText> : null}
    </Svg>}
    {two && <View style={{ flexDirection: 'row', gap: 20 }}>{[[oneLabel, c.primary], [twoLabel, c.secondary]].map(([l, col]) => <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: col }} /><Text style={{ fontSize: 13.5, color: c.text }}>{l}</Text></View>)}</View>}
  </View>;
}
function PlacementList({ title, placements, onLibrary }: { title: string; placements: Placement[]; onLibrary: (id: string, context?: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 6 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{title}</Text>
    {placements.map((p) => <Pressable key={p.body} accessibilityRole="button" onPress={() => onLibrary(`planet-${p.body.toLowerCase()}`, `${title}: ${p.body} in ${zodiacLabel(p.sign)} at ${p.degree.toFixed(2)}°${p.house ? `, house ${p.house}` : ''}${p.retrograde ? ' · retrograde' : ''}${p.uncertain ? ' · provisional' : ''}.`)} style={{ paddingVertical: 9, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}>
      <Text style={{ fontSize: 14, color: c.text, textDecorationLine: 'underline' }}>{planetGlyphs[p.body]} {p.body} · {zodiacLabel(p.sign)} {p.degree.toFixed(2)}°{p.uncertain ? ' · provisional' : ''}</Text></Pressable>)}</View>;
}
function Aspects({ items, oneLabel, twoLabel, onLibrary }: { items: CrossAspect[]; oneLabel: string; twoLabel: string; onLibrary: (id: string, context?: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 8 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Calculated aspects</Text>
    {items.length ? items.map((i) => <Pressable key={`${i.one}/${i.two}/${i.kind}`} accessibilityRole="button" onPress={() => onLibrary(`aspect-${i.kind}`, `${oneLabel} ${i.one} and ${twoLabel} ${i.two}: ${i.angle.toFixed(2)}° separation; ${i.orb.toFixed(2)}° orb.`)} style={({ pressed }) => ({ gap: 5, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: pressed ? c.primary : c.border, backgroundColor: c.surface })}>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 14.5, color: c.text }}>{oneLabel} {i.one} · {i.kind} · {twoLabel} {i.two}</Text><Text style={{ fontSize: 13, color: c.text }}>{i.angle.toFixed(2)}° separation · {i.orb.toFixed(2)}° orb</Text><Text style={{ fontSize: 12.5, lineHeight: 18, color: c.muted }}>{libraryEntry(`aspect-${i.kind}`)?.summary}</Text></Pressable>)
      : <Text style={{ fontSize: 14, color: c.muted }}>No major aspects are available within the declared orbs for these birth details.</Text>}</View>;
}
const synastryThemes = [
  { title: 'Communication', test: (i: CrossAspect) => i.one === 'Mercury' || i.two === 'Mercury', prompt: 'Mercury aspects can frame a conversation about how ideas are shared and heard.' },
  { title: 'Emotional connection', test: (i: CrossAspect) => i.one === 'Moon' || i.two === 'Moon', prompt: 'Moon aspects can invite reflection on emotional needs and responses.' },
  { title: 'Shared values', test: (i: CrossAspect) => ['Venus', 'Jupiter'].includes(i.one) || ['Venus', 'Jupiter'].includes(i.two), prompt: 'Venus and Jupiter aspects can open questions about values and meaning.' },
  { title: 'Cooperation & support', test: (i: CrossAspect) => ['Mars', 'Saturn'].includes(i.one) || ['Mars', 'Saturn'].includes(i.two), prompt: 'Mars and Saturn aspects can frame how effort, limits and practical support meet.' },
  { title: 'Differences & friction', test: (i: CrossAspect) => i.kind === 'square' || i.kind === 'opposition', prompt: 'Squares and oppositions mark contrasting positions; they do not predict conflict or failure.' },
  { title: 'Growth & learning', test: (i: CrossAspect) => i.one === 'Jupiter' || i.two === 'Jupiter' || i.one === 'Saturn' || i.two === 'Saturn', prompt: 'Jupiter and Saturn aspects can invite discussion of expansion, commitments and changing expectations.' },
] as const;
function SynastryThemes({ aspects, context }: { aspects: CrossAspect[]; context: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 10 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Overall dynamics</Text>
    <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{aspects.length} major inter-chart aspects fall within Muse’s declared orbs. {context ? `You selected ${context} as a reading context; the calculations are the same.` : 'The reading is relationship-neutral.'} These are prompts for reflection, not measures of compatibility.</Text>
    {synastryThemes.map((t) => { const m = aspects.filter(t.test); return <View key={t.title} style={{ gap: 6, padding: 13, ...theme.lift, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}><CardSky radius={16} />
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text }}>{t.title}</Text><Text style={{ fontSize: 13.5, lineHeight: 20, color: c.text }}>{t.prompt}</Text>
      {m.length ? m.slice(0, 3).map((i) => <Text key={`${i.one}/${i.two}/${i.kind}`} style={{ fontSize: 13, color: c.muted }}>• {i.one} {i.kind} {i.two} · {i.orb.toFixed(2)}° orb</Text>) : <Small>No major inter-chart aspects in this category.</Small>}</View>; })}
  </View>;
}
function SavedComparisonProfiles({ one, two, onUse }: { one: BirthProfile; two: BirthProfile; onUse: (target: 'one' | 'two', p: BirthProfile) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [profiles, setProfiles] = useState<ComparisonProfile[]>([]), [name, setName] = useState(''), [target, setTarget] = useState<'one' | 'two'>('two'), [editing, setEditing] = useState<ComparisonProfile | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [menu, setMenu] = useState(false);
  useEffect(() => { let live = true; comparisonProfiles().then((p) => { if (live) setProfiles(p); }, (e) => { if (live) setError(e instanceof Error ? e.message : 'Saved profiles could not load.'); }); return () => { live = false; }; }, []);
  async function save() { if (!name.trim()) return; setBusy(true); setError(''); try { const p = await saveComparison({ id: editing?.id ?? crypto.randomUUID(), name: name.trim(), profile: target === 'one' ? one : two, expectedRevision: editing?.revision ?? 0 }); setProfiles((cur) => [...cur.filter((x) => x.id !== p.id), p].sort((a, b) => a.name.localeCompare(b.name))); setName(''); setEditing(null); } catch (e) { setError(e instanceof Error ? e.message : 'Profile could not be saved.'); } finally { setBusy(false); } }
  const remove = (p: ComparisonProfile) => Alert.alert(`Delete ${p.name}'s saved birth details?`, 'This will not delete any chart reflection.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void (async () => { setBusy(true); setError(''); try { await deleteComparison(p); setProfiles((cur) => cur.filter((x) => x.id !== p.id)); if (editing?.id === p.id) { setEditing(null); setName(''); } } catch (e) { setError(e instanceof Error ? e.message : 'Profile could not be deleted.'); } finally { setBusy(false); } })() }]);
  return <View style={{ gap: 10, padding: 14, ...theme.lift, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}><CardSky radius={16} />
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 14.5, color: c.text }}>Private saved birth details</Text>
    <Small>Reuse someone’s details in either position. These stay in your private account until you delete them; calculated charts remain temporary.</Small>
    {profiles.map((p) => <View key={p.id} style={{ gap: 4, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.border }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{p.name}</Text><Small>{p.payload.date} · {p.payload.accuracy} time</Small>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}><TextButton label="Use for Person One" onPress={() => onUse('one', structuredClone(p.payload))} /><TextButton label="Use for Person Two" onPress={() => onUse('two', structuredClone(p.payload))} /><TextButton label="Edit" disabled={busy} onPress={() => { setEditing(p); setName(p.name); setTarget('two'); onUse('two', structuredClone(p.payload)); }} /><TextButton label="Delete" disabled={busy} onPress={() => remove(p)} /></View>
    </View>)}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><Field label="Name" value={name} onChange={setName} placeholder="Name for these birth details" max={80} /><MenuField label="Save details from" value={target === 'one' ? 'Person One' : 'Person Two'} onPress={() => setMenu(true)} /></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><MuseButton height={38} label={busy ? 'Saving…' : editing ? 'Save changes' : 'Save birth details'} disabled={busy || !name.trim()} onPress={() => void save()} style={{ paddingHorizontal: 12 }} />{editing && <TextButton label="Cancel edit" onPress={() => { setEditing(null); setName(''); }} />}</View>
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text> : null}
    <PickerSheet visible={menu} title="Save details from" options={[{ id: 'one', label: 'Person One' }, { id: 'two', label: 'Person Two' }]} onSelect={(v) => setTarget(v as 'one' | 'two')} onClose={() => setMenu(false)} />
  </View>;
}

/** ChartTools: Natal, Synastry, Composite and Transit calculators. Temporary charts are never saved. */
export function ChartTools({ saved, onLibrary, onReflect }: { saved: BirthProfile | null; onLibrary: (id: string, context?: string) => void; onReflect: (r: AstrologyReference) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const requestId = useRef(0);
  const [tool, setTool] = useState<Tool | null>(null), [one, setOne] = useState<BirthProfile>(blank), [two, setTwo] = useState<BirthProfile>(blank), [context, setContext] = useState(''), [selectedAt, setSelectedAt] = useState({ date: '', time: '' }), [result, setResult] = useState<ToolResult | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [contextMenu, setContextMenu] = useState(false);
  const invalidate = () => { requestId.current++; setResult(null); setBusy(false); };
  const choose = (id: Tool) => { invalidate(); setTool(id); setError(''); };
  async function calculate() {
    if (!tool) return; const current = ++requestId.current; setBusy(true); setError(''); setResult(null);
    try {
      if (tool === 'transit' && (!selectedAt.date || !/^\d{1,2}:\d{2}$/.test(selectedAt.time))) throw Error('Choose a transit date and time.');
      const at = tool === 'transit' ? new Date(`${selectedAt.date}T${selectedAt.time.padStart(5, '0')}:00`).toISOString() : undefined;
      const r = await calculateChart<ToolResult>({ kind: tool, one, two, selectedAt: at });
      if (current === requestId.current) setResult(r);
    } catch (e) { if (current === requestId.current) setError(e instanceof Error ? e.message : 'This chart could not be calculated.'); }
    finally { if (current === requestId.current) setBusy(false); }
  }
  const isPair = tool === 'synastry' || tool === 'composite', info = tools.find((t) => t.id === tool);
  const contexts = [['', 'No context'], ['friends', 'Friends'], ['family', 'Family'], ['siblings', 'Siblings'], ['colleagues', 'Colleagues'], ['romantic', 'Romantic partners'], ['other', 'Other']] as const;
  return <View accessibilityLabel="Charts and Calculations" style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Mark icon="wheel" tone={5} /><View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 23, color: c.text }}>Charts & Calculations</Text><Text style={{ fontSize: 13.5, lineHeight: 19, color: c.muted }}>Explore the geometry first, then its traditional interpretations. Temporary charts are not saved.</Text></View></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{tools.map((t) => { const on = tool === t.id, m = toolMarks[t.id]; return <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => choose(t.id)} style={{ flexBasis: '47%', flexGrow: 1, gap: 8, padding: 14, borderRadius: 20, borderWidth: on ? 2 : 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
      <CssGradient css={`radial-gradient(110% 80% at 100% 0%, ${mixColor(ink(theme, m.tone), 0.14)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
      <Mark icon={m.icon} tone={m.tone} size="lg" /><Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{t.title}</Text><Text style={{ fontSize: 12.5, lineHeight: 18, color: c.muted }}>{t.description}</Text><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.text }}>{t.action} →</Text></Pressable>; })}</View>
    {tool && info && <View style={{ gap: 14, padding: 16, ...theme.lift, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}><CardSky radius={20} />
      <View style={{ gap: 4 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 16, color: c.text }}>{info.title}</Text><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{tool === 'synastry' ? 'Synastry compares two natal charts and their inter-chart aspects. It does not measure relationship quality.' : tool === 'composite' ? 'A composite chart uses midpoints of two natal positions. It is a symbolic chart, unlike a synastry overlay.' : tool === 'transit' ? 'A transit compares the selected sky with a natal chart. It is not a personalized forecast.' : 'Create a separate natal chart without changing your saved profile.'}</Text></View>
      <PersonInput label={isPair ? 'Person One' : 'Birth profile'} value={one} onChange={(v) => { setOne(v); invalidate(); }} saved={saved} />
      {isPair && <PersonInput label="Person Two" value={two} onChange={(v) => { setTwo(v); invalidate(); }} saved={saved} />}
      {isPair && <SavedComparisonProfiles one={one} two={two} onUse={(t, p) => { if (t === 'one') setOne(p); else setTwo(p); invalidate(); }} />}
      {tool === 'synastry' && <MenuField label="Relationship context (optional)" value={contexts.find(([id]) => id === context)![1]} onPress={() => setContextMenu(true)} />}
      {tool === 'transit' && <View style={{ gap: 8 }}><DateField label="Transit date" value={selectedAt.date || undefined} optional emptyLabel="Choose date" onChange={(v) => { setSelectedAt({ ...selectedAt, date: v ?? '' }); invalidate(); }} /><Field label="Transit time on this device" value={selectedAt.time} onChange={(v) => { setSelectedAt({ ...selectedAt, time: v }); invalidate(); }} placeholder="HH:MM (24-hour)" numeric max={5} /></View>}
      <Small>{isPair ? 'Person One and Person Two are neutral labels. The optional context changes no astronomical calculations.' : 'Birth details are sent only to this authenticated Muse calculation route and are not stored.'}</Small>
      {error ? <Text accessibilityRole="alert" style={{ fontSize: 14, color: c.text }}>{error}</Text> : null}
      <MuseButton primary height={44} label={busy ? 'Calculating…' : `${info.action} chart`} disabled={busy} onPress={() => void calculate()} />
    </View>}
    {result && <View accessibilityLiveRegion="polite" style={{ gap: 16, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      <View style={{ gap: 3 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 16, color: c.text }}>{result.kind === 'natal' ? 'Temporary natal chart' : result.kind === 'synastry' ? 'Synastry results' : result.kind === 'composite' ? 'Composite midpoint chart' : 'Selected-date transits'}</Text><Small>Western tropical zodiac · Astronomy Engine 2.1.19 · calculated locally on Muse’s server</Small></View>
      {result.kind === 'natal' ? <><ChartRings one={result.chart} oneLabel="Natal" center="Natal" /><PlacementList title="Calculated placements" placements={result.chart.placements} onLibrary={onLibrary} /></>
        : result.kind === 'synastry' ? <><ChartRings one={result.one} two={result.two} oneLabel="Person One" twoLabel="Person Two" /><SynastryThemes aspects={result.aspects} context={context} /><Aspects items={result.aspects} oneLabel="Person One" twoLabel="Person Two" onLibrary={onLibrary} /><PlacementList title="Person One positions" placements={result.one.placements} onLibrary={onLibrary} /><PlacementList title="Person Two positions" placements={result.two.placements} onLibrary={onLibrary} /></>
          : result.kind === 'composite' ? <><ChartRings one={result.chart} oneLabel="Composite" center="Composite" /><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>The wheel shows constructed midpoints on the shorter zodiac arc. An exact 180° pair has no unique midpoint and is omitted. Composite houses are unavailable.</Text><PlacementList title="Composite midpoints" placements={result.chart.placements} onLibrary={onLibrary} /><Aspects items={result.chart.aspects.map((a) => ({ one: a.a, two: a.b, kind: a.kind, angle: a.angle, orb: a.orb }))} oneLabel="Composite" twoLabel="Composite" onLibrary={onLibrary} /></>
            : <><ChartRings one={result.natal} two={result.transit} oneLabel="Natal" twoLabel="Transit" /><Text style={{ fontSize: 14, color: c.text }}>Selected instant: {new Date(result.selectedAt).toLocaleString()}</Text><Aspects items={result.aspects} oneLabel="Natal" twoLabel="Transit" onLibrary={onLibrary} /><PlacementList title="Transit positions" placements={result.transit.placements} onLibrary={onLibrary} /></>}
      {'warnings' in result && (result.warnings as string[]).map((w) => <Notice key={w}>{w}</Notice>)}
      <MuseButton height={40} label="Reflect in Cosmic Journal" onPress={() => { const id = result.kind === 'synastry' ? 'concept-synastry' : result.kind === 'composite' ? 'concept-composite' : result.kind === 'transit' ? 'concept-transits' : 'concept-natal-chart'; onReflect({ type: 'library', id, title: libraryEntry(id)!.title }); }} />
      <Small>Astrological meanings are interpretive traditions, not scientific measures or predictions.</Small>
    </View>}
    <PickerSheet visible={contextMenu} title="Relationship context" options={contexts.map(([id, label]) => ({ id, label }))} onSelect={setContext} onClose={() => setContextMenu(false)} />
  </View>;
}
