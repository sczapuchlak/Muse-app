import React, { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { AstrologyReference, CosmicJournalEntry } from '@/lib/astrology/models';
import { dateLabel } from '@/lib/dates';
import { forecastPeriodLabel, parseForecastReferenceId } from '@/lib/astrology/forecast-reference';
import { Text } from '@native/components/Text';
import { DateField } from '@native/components/DateField';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { SearchPill } from '@native/features/envision/compass/parts';
import { PickerSheet } from '@native/features/envision/compass/stories/parts';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { InviteCard, JournalPanel, JournalStat, sparkle } from '../JournalKit';
import { Kicker, Mark, Small, TextButton, chart } from './parts';

type Kind = AstrologyReference['type'];
/** What a reflection is about: one mark, tone and plain name per kind (journalKinds). */
export const journalKinds: Record<Kind, { icon: string; tone: number; label: string }> = { reflection: { icon: 'quill', tone: 3, label: 'Personal reflection' }, forecast: { icon: 'crescent', tone: 5, label: 'Horoscope' }, placement: { icon: 'planet', tone: 1, label: 'Chart placement' }, event: { icon: 'comet', tone: 7, label: 'Celestial event' }, library: { icon: 'openbook', tone: 6, label: 'Library entry' } };
const kindOf = (e: { reference: AstrologyReference | null }) => journalKinds[e.reference?.type ?? 'reflection'];
function referenceContext(r: AstrologyReference | null) { if (!r) return ''; if (r.type === 'forecast') { const p = parseForecastReferenceId(r.id); return p ? `${r.title} · ${forecastPeriodLabel(p)}` : r.title; } return r.title; }
const dayParts = (date: string) => { const d = new Date(`${date}T12:00:00Z`), f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(d); return { day: f({ day: 'numeric' }), month: f({ month: 'short' }), year: f({ year: 'numeric' }), weekday: f({ weekday: 'long' }) }; };
export type JournalDraft = { id: string; revision: number; date: string; time_zone: string; title: string; text: string; reference: AstrologyReference | null };
const typeLabels: Record<string, string> = { '': 'All reflections', reflection: 'Personal reflection', placement: 'Chart placement', event: 'Celestial event', library: 'Library entry', forecast: 'Horoscope' };

/** An open journal under a crescent with a short trail of stars (JournalArt). */
function JournalArt() {
  const { theme } = useTheme();
  const c = theme.c, a = chart(theme, 5), b = chart(theme, 3);
  // Half size on a phone (Stephanie, Dec 9): the hero keeps its words in view.
  return <Svg width={110} height={85} viewBox="0 0 260 200">
    <Path d="M24 150C70 90 120 70 196 42" fill="none" stroke={mixColor(c.text, 0.24)} strokeWidth={0.9} strokeDasharray="2 4" />
    {[[24, 150, 2], [96, 86, 1.6], [150, 60, 2.2]].map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} fill={c.secondary} />)}
    <Path d="M212 22a26 26 0 1 0 22 40a22 22 0 1 1-22-40Z" fill="#fbf1cf" />
    <Path d="M60 176c26-12 50-12 70 0c20-12 44-12 70 0v-62c-26-12-50-12-70 0c-20-12-44-12-70 0Z" fill={mixColor(a, 0.22, c.surface)} stroke={mixColor(a, 0.7, c.text)} strokeWidth={1.4} strokeLinejoin="round" />
    <Path d="M130 114v62M76 132c16-6 30-6 44 0M76 146c16-6 30-6 44 0M140 132c16-6 30-6 44 0M140 146c16-6 30-6 44 0" fill="none" stroke={mixColor(c.text, 0.35)} strokeWidth={1} strokeLinecap="round" />
    <Path d={sparkle(150, 95, 13)} fill={b} />
    <Path d={sparkle(58, 70, 5)} fill={mixColor('#fff6d8', 0.8, a)} /><Path d={sparkle(236, 110, 4)} fill={mixColor('#fff6d8', 0.8, a)} />
  </Svg>;
}
/** The invite card's drawing: a quill writing a trail of stars over a small open page (QuillArt). */
function QuillArt() {
  const { theme } = useTheme();
  const c = theme.c, a = chart(theme, 5);
  return <Svg width={220} height={112} viewBox="0 0 220 112">
    <Path d="M54 100c18-8 36-8 56 0c20-8 38-8 56 0V62c-18-8-36-8-56 0c-20-8-38-8-56 0Z" fill={mixColor(a, 0.22, c.surface)} stroke={mixColor(a, 0.7, c.text)} strokeWidth={1.4} strokeLinejoin="round" />
    <Path d="M110 62v38M66 76c12-4 22-4 34 0M66 86c12-4 22-4 34 0M120 76c12-4 22-4 34 0" fill="none" stroke={mixColor(c.text, 0.35)} strokeWidth={1} strokeLinecap="round" />
    <G><Path d="M150 66C160 40 182 16 206 8C198 30 180 54 156 70Z" fill={mixColor(a, 0.26, c.surface)} stroke={mixColor(a, 0.55, c.text)} strokeWidth={1.2} strokeLinejoin="round" /><Path d="M152 68L196 16" fill="none" stroke={mixColor(c.text, 0.35)} strokeWidth={1} strokeLinecap="round" /></G>
    <Path d="M150 70C130 58 116 40 92 34" fill="none" stroke={mixColor(c.text, 0.24)} strokeWidth={0.9} strokeDasharray="2 4" />
    {[[84, 30, 7], [40, 40, 4], [186, 52, 4]].map(([x, y, r], i) => <Path key={i} d={sparkle(x!, y!, r!)} fill={mixColor('#fff6d8', 0.8, a)} />)}
  </Svg>;
}

/** CosmicJournal: the hero with its open book, then the archive (search, filters, a card per reflection). */
export function CosmicJournal({ entries, onNew, onOpen }: { entries: CosmicJournalEntry[]; onNew: () => void; onOpen: (e: CosmicJournalEntry) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [query, setQuery] = useState(''), [type, setType] = useState(''), [sort, setSort] = useState('recent'), [menu, setMenu] = useState<'' | 'type' | 'sort'>('');
  const q = query.trim().toLocaleLowerCase();
  const filtered = entries.filter((e) => (!type || (e.reference?.type ?? 'reflection') === type) && (!q || [e.title, e.text, e.reference?.title ?? ''].join(' ').toLocaleLowerCase().includes(q))).sort((a, b) => sort === 'oldest' ? a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at) : b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  const thisMonth = entries.filter((e) => e.date.slice(0, 7) === new Date().toISOString().slice(0, 7)).length, horoscopes = entries.filter((e) => e.reference?.type === 'forecast').length;
  const menuBtn = (label: string, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 13.5, color: c.text }}>{label}</Text><Text style={{ color: c.muted }}>▾</Text></Pressable>;
  return <View style={{ gap: 16 }}>
    <JournalPanel glow={[chart(theme, 5), chart(theme, 3)]}>
      <View style={{ alignSelf: 'center' }}><JournalArt /></View>
      <View style={{ gap: 10 }}>
        <Kicker>Cosmic Journal</Kicker>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 31, lineHeight: 34, color: c.text }}>What the sky brings to mind</Text>
        <Text style={{ fontSize: 14.5, lineHeight: 22, color: c.muted }}>A horoscope line that landed, a placement you are still thinking about, a moon you want to remember. Private, and only ever in your own words.</Text>
        {entries.length > 0 && <View style={{ flexDirection: 'row', gap: 8 }}><JournalStat fill label="Reflections" value={String(entries.length)} /><JournalStat fill label="On horoscopes" value={String(horoscopes)} /><JournalStat fill label="This month" value={String(thisMonth)} /></View>}
        <MuseButton primary height={42} label={entries.length ? 'New reflection' : 'Write the first reflection'} onPress={onNew} style={{ alignSelf: 'flex-start', paddingHorizontal: 16 }} />
      </View>
    </JournalPanel>
    <JournalPanel pad={14}>
      <SearchPill label="Search reflections" value={query} onChange={setQuery} placeholder="Search your reflections…" />
      <View style={{ flexDirection: 'row', gap: 8 }}>{menuBtn(typeLabels[type] ?? 'All reflections', () => setMenu('type'))}{menuBtn(sort === 'recent' ? 'Newest date first' : 'Oldest date first', () => setMenu('sort'))}</View>
      <Small>{filtered.length} {filtered.length === 1 ? 'reflection' : 'reflections'}</Small>
      {filtered.map((e) => <JournalCard key={e.id} entry={e} onPress={() => onOpen(e)} />)}
      {!q && !type && filtered.length > 0 && <InviteCard title="New reflection" note="A horoscope line that landed, a placement, a moon." cta="Write" art={<QuillArt />} ink={chart(theme, 5)} onPress={onNew} />}
      {!filtered.length && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        <View style={{ flexDirection: 'row', gap: -8 }}><Mark icon="crescent" tone={5} /><Mark icon="quill" tone={3} /><Mark icon="comet" tone={7} /></View>
        <View style={{ flex: 1, gap: 3 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: c.text }}>{entries.length ? 'No matching reflections' : 'The first page is still blank.'}</Text><Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>{entries.length ? 'Try a different search or filter.' : 'Keep a thought, a horoscope line that landed, a placement, or a moon you want to remember.'}</Text></View>
      </View>}
    </JournalPanel>
    <PickerSheet visible={menu === 'type'} title="Linked item" options={Object.entries(typeLabels).map(([id, label]) => ({ id, label }))} onSelect={setType} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'sort'} title="Sort" options={[{ id: 'recent', label: 'Newest date first' }, { id: 'oldest', label: 'Oldest date first' }]} onSelect={setSort} onClose={() => setMenu('')} />
  </View>;
}
function JournalCard({ entry, onPress }: { entry: CosmicJournalEntry; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, kind = kindOf(entry), d = dayParts(entry.date), context = referenceContext(entry.reference), ink = chart(theme, kind.tone);
  const sub = context && entry.title ? context : context && !entry.title && entry.reference?.type === 'forecast' ? context.split(' · ').slice(2).join(' · ') : '';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${kind.label} · ${dateLabel(entry.date)} · ${entry.title || entry.reference?.title || 'A moment under the sky'}`} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', gap: 14, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden', transform: [{ translateY: pressed ? -2 : 0 }], shadowColor: ink, shadowOpacity: pressed ? 0.5 : 0, shadowRadius: 15, shadowOffset: { width: 0, height: 14 } })}>
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}><Svg width="100%" height="100%"><Circle cx="100%" cy="0" r="160" fill={mixColor(ink, 0.08)} /></Svg></View>
    <View style={{ alignSelf: 'flex-start', width: 54, alignItems: 'center', paddingTop: 8, paddingBottom: 7, borderRadius: 13, borderWidth: 1, borderColor: mixColor(ink, 0.35), backgroundColor: mixColor(ink, 0.14, c.surfaceSubtle) }}>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 23, lineHeight: 24, color: c.text, fontVariant: ['tabular-nums'] }}>{d.day}</Text>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.5, lineHeight: 16, letterSpacing: 1.5, textTransform: 'uppercase', color: c.text }}>{d.month}</Text>
      <Text style={{ fontSize: 10, color: c.muted }}>{d.year}</Text>
    </View>
    <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Mark icon={kind.icon} tone={kind.tone} size="sm" /><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted }}>{kind.label}</Text></View>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 18.5, lineHeight: 23, color: c.text }}>{entry.title || (entry.reference ? entry.reference.title : 'A moment under the sky')}</Text>
      {sub ? <Text style={{ fontSize: 12.5, lineHeight: 17, color: c.muted }}>{sub}</Text> : null}
      <View style={{ paddingLeft: 11, borderLeftWidth: 2, borderLeftColor: mixColor(ink, 0.65), borderStyle: entry.text ? 'solid' : 'dashed' }}>
        {entry.text ? <Text numberOfLines={4} style={{ fontFamily: fonts.editorialItalic, fontSize: 15.5, lineHeight: 24, color: c.text }}>{entry.text}</Text> : <Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>Saved to remember. Add a few words whenever you like.</Text>}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6 }}><Text style={{ fontSize: 12, color: c.muted }}>{d.weekday}</Text><Text style={{ fontSize: 12, color: c.muted }}>Open →</Text></View>
    </View>
  </Pressable>;
}

/** JournalEditor: title, a lined page, the journal date and the linked item, private to the reader. */
export function JournalEditor({ draft, setDraft, savedRevision, error }: { draft: JournalDraft; setDraft: (p: Partial<JournalDraft>) => void; savedRevision: number; error: string }) {
  const { theme } = useTheme();
  const c = theme.c, kind = kindOf(draft);
  return <View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Mark icon={kind.icon} tone={kind.tone} /><View style={{ flex: 1, gap: 3 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 22, color: c.text }}>{savedRevision ? 'Edit your reflection' : 'A new reflection'}</Text><Text style={{ fontSize: 13, lineHeight: 19, color: c.muted }}>Private to you. Horoscope text is never copied here; only your own words and a link to what prompted them.</Text></View></View>
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 14, color: c.text }}>{error}</Text> : null}
    {savedRevision !== draft.revision && <Text accessibilityRole="alert" style={{ fontSize: 14, lineHeight: 20, color: c.text }}>This entry changed elsewhere. Your draft is kept; close it only when you have copied any changes you want to keep, then reopen the saved version.</Text>}
    {draft.reference && <ReferenceRow reference={draft.reference} kind={kind} sub={`Linked ${kind.label.toLowerCase()}${draft.reference.type !== 'forecast' && draft.reference.date ? ` · ${dateLabel(draft.reference.date)}` : ''}`} action="Unlink" onAction={() => setDraft({ reference: null })} />}
    <TextInput accessibilityLabel="Title (optional)" maxLength={160} value={draft.title} placeholder="Give it a title, if you like" placeholderTextColor={c.muted} onChangeText={(v) => setDraft({ title: v })} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border, fontFamily: fonts.editorialItalic, fontSize: 22, color: c.text }} />
    <TextInput accessibilityLabel="Your reflection" multiline maxLength={10000} value={draft.text} placeholder="What did the sky bring to mind?" placeholderTextColor={c.muted} onChangeText={(v) => setDraft({ text: v })} style={{ minHeight: 8 * 28, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontFamily: fonts.editorial, fontSize: 17, lineHeight: 28, color: c.text, textAlignVertical: 'top' }} />
    <DateField label="Journal date" value={draft.date} onChange={(v) => v && setDraft({ date: v })} />
    <Small>Kept in {draft.time_zone}</Small>
  </View>;
}
function ReferenceRow({ reference, kind, sub, action, onAction }: { reference: AstrologyReference; kind: { icon: string; tone: number }; sub?: string; action: string; onAction: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
    <Mark icon={kind.icon} tone={kind.tone} size="sm" />
    <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>{referenceContext(reference)}</Text>{sub ? <Text style={{ fontSize: 12.5, color: c.muted }}>{sub}</Text> : null}</View>
    <TextButton label={action} onPress={onAction} />
  </View>;
}
/** JournalDetail: the saved reflection read as a page, with its linked item and the edit/remove actions. */
export function JournalDetail({ entry, onEdit, onDelete, onReference }: { entry: CosmicJournalEntry; onEdit: () => void; onDelete: () => void; onReference: (r: AstrologyReference) => void }) {
  const { theme } = useTheme();
  const c = theme.c, kind = kindOf(entry);
  const when = (iso: string) => { try { return new Date(iso).toLocaleString(undefined, { timeZone: entry.time_zone }); } catch { return new Date(iso).toLocaleString(); } };
  return <View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Mark icon={kind.icon} tone={kind.tone} size="lg" /><View style={{ flex: 1, gap: 3 }}><Kicker>{kind.label} · {dateLabel(entry.date)}</Kicker><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 24, lineHeight: 29, color: c.text }}>{entry.title || entry.reference?.title || 'A moment under the sky'}</Text></View></View>
    {entry.reference && <ReferenceRow reference={entry.reference} kind={kind} sub={entry.reference.instant ? new Date(entry.reference.instant).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' }) : undefined} action={entry.reference.type === 'forecast' ? 'About this forecast' : `Open ${kind.label.toLowerCase()}`} onAction={() => onReference(entry.reference!)} />}
    <Text style={{ fontFamily: fonts.editorial, fontSize: 17, lineHeight: 28, color: c.text }}>{entry.text || 'A saved reference, with room for a reflection whenever you like.'}</Text>
    <Small>Saved {when(entry.created_at)} · Updated {when(entry.updated_at)} · {entry.time_zone}</Small>
    <View style={{ flexDirection: 'row', gap: 8 }}><MuseButton primary height={42} label="Edit reflection" onPress={onEdit} style={{ flex: 1 }} /><MuseButton height={42} label="Remove reflection" onPress={onDelete} style={{ flex: 1 }} /></View>
  </View>;
}
export const confirmDiscard = (onDiscard: () => void) => Alert.alert('Close this unfinished reflection without saving?', undefined, [{ text: 'Keep writing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: onDiscard }]);
