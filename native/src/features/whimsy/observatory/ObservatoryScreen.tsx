import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { zodiacLabel, zodiacSigns, type ZodiacSign } from '@/lib/cosmic-forecast';
import { forecastCategoryLabels, observatoryForecasts, type ForecastCategory, type ForecastPeriod } from '@/lib/astrology/forecast';
import { libraryEntry } from '@/lib/astrology/library';
import { planetIds, type AstrologyReference, type BirthProfile, type PlanetId } from '@/lib/astrology/models';
import type { CosmicEvent } from '@/lib/astrology/calculations';
import { forecastPeriodLabel, forecastReferenceRange, parseForecastReferenceId } from '@/lib/astrology/forecast-reference';
import { todayInTimeZone } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Screen, Sheet } from '@native/components/Screen';
import { useTabBack } from '@native/components/useTabBack';
import { ModuleNav } from '@native/components/ModuleNav';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { PickerSheet } from '@native/features/envision/compass/stories/parts';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useAccountPreferences, useAstrologyData } from './data';
import { ForecastReading, HoroscopeHero, SignPicker } from './Horoscopes';
import { CosmicChart, PlacementDetail } from './Chart';
import { BirthTimeFields, CheckRow, MenuField, PlaceFields, ChartTools } from './Tools';
import { AstrologyEntryDetail, AstrologyLibrary } from './Library';
import { CosmicCalendar, CosmicEventDetail } from './Calendar';
import { CosmicJournal, JournalDetail, JournalEditor, confirmDiscard, type JournalDraft } from './Journal';
import { Notice, Small, TextButton, ZodiacTile } from './parts';
import { ShareToStream, openStreamShare, streamComposerReady } from '@native/features/stream-share/ShareToStream';

const sections = [['forecast', 'Horoscopes', 'crescent'], ['chart', 'Birth Chart', 'wheel'], ['library', 'Astrology Library', 'openbook'], ['calendar', 'Cosmic Calendar', 'calendar'], ['journal', 'Cosmic Journal', 'quill']] as const;
type Section = typeof sections[number][0];
type Detail = { kind: 'library'; id: string; context?: string } | { kind: 'placement'; body: PlanetId } | { kind: 'event'; event: CosmicEvent } | { kind: 'journal'; id: string };
type Deletion = { operation: 'profile-delete' | 'chart-delete' | 'history-clear' | 'journal-delete'; id?: string; revision: number };
let density: 'comfortable' | 'compact' = 'comfortable';

/** The Cosmic Observatory (components/astrology/CosmicObservatory): Horoscopes, Birth Chart, Library, Calendar, Journal. */
export function ObservatoryScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const q = useLocalSearchParams<{ view?: string; period?: string; entry?: string }>();
  const [section, setSection] = useState<Section>(() => sections.find(([id]) => id === q.view)?.[0] ?? 'forecast');
  useEffect(() => { const s = sections.find(([id]) => id === q.view)?.[0]; if (s) setSection(s); }, [q.view]);
  const { store, records, loaded, busy, error, pending } = useAstrologyData(), { store: preferences, status } = useAccountPreferences();
  const profile = status.saved?.profile, timeZone = profile?.time_zone ?? 'UTC', today = todayInTimeZone(timeZone), savedSign = (profile?.zodiac_sign ?? null) as ZodiacSign | null;
  const [browse, setBrowse] = useState<ZodiacSign | null>(null), [browsePeriod, setBrowsePeriod] = useState<ForecastPeriod | null>(() => q.period === 'daily' || q.period === 'weekly' || q.period === 'monthly' ? q.period : null);
  const [detail, setDetail] = useState<Detail | null>(null), [editor, setEditor] = useState<JournalDraft | null>(null), [editorError, setEditorError] = useState(''), [deletion, setDeletion] = useState<Deletion | null>(null), [confirm, setConfirm] = useState(''), [localError, setError] = useState(''), [message, setMessage] = useState(''), [profileKey, setProfileKey] = useState(0), [profileOpen, setProfileOpen] = useState(q.view === 'profile'), [signPickerOpen, setSignPickerOpen] = useState(false), [, setTick] = useState(0);
  const effectiveSavedSign = (Object.hasOwn(status.draft, 'zodiac_sign') ? status.draft.zodiac_sign : savedSign) as ZodiacSign | null, sign = browse ?? effectiveSavedSign, chart = records.chart?.payload ?? null;
  const period = browsePeriod ?? ((profile?.default_forecast_period ?? 'daily') as ForecastPeriod), category = (profile?.default_forecast_category ?? 'overview') as ForecastCategory;
  const supported = observatoryForecasts.capabilities.periods;
  const selectView = (v: Section) => { setSection(v); setMessage(''); };
  const back = useTabBack(section, selectView);
  const clear = () => { setError(''); setMessage(''); };
  async function action(operation: string, record: Record<string, unknown>, revision = 0) { setError(''); try { return await store.execute(operation, record, revision); } catch (e) { setError(e instanceof Error ? e.message : 'Your change was not saved.'); return false; } }
  function track(kind: 'library-viewed' | 'chart-explored', reference_id: string) { if (!loaded || records.activity.some((r) => r.kind === kind && r.reference_id === reference_id && r.date === today)) return; store.noteActivity(kind, reference_id, today); }
  function openLibrary(id: string, context?: string) { if (!libraryEntry(id)) return; clear(); setEditor(null); setDetail({ kind: 'library', id, context }); track('library-viewed', id); }
  function openPlanet(body: PlanetId) { clear(); setDetail({ kind: 'placement', body }); if (records.chart) track('chart-explored', `${records.chart.id}/${body}`); }
  function reflect(reference: AstrologyReference | null = null) { clear(); setDetail(null); setEditorError(''); setEditor({ id: crypto.randomUUID(), revision: 0, date: today, time_zone: timeZone, title: '', text: '', reference }); }
  function requestDelete(operation: Deletion['operation'], id?: string, revision = records.profile?.revision ?? 0) { clear(); setProfileOpen(false); setDeletion({ operation, id, revision }); setConfirm(''); }
  function openReference(r: AstrologyReference) {
    if (r.type === 'library') return openLibrary(r.id);
    if (r.type === 'placement') { const body = planetIds.find((b) => r.id === `${records.chart?.id}/${b}`); if (body) return openPlanet(body); }
    if (r.type === 'event' && r.instant) return setDetail({ kind: 'event', event: { id: r.id, type: r.id.split('/')[0] as CosmicEvent['type'], title: r.title, instant: r.instant, basis: 'Saved astronomical event reference · Astronomy Engine 2.1.19', libraryId: r.id.startsWith('equinox') || r.id.startsWith('solstice') ? 'concept-transits' : 'concept-lunar-phases' } });
    if (r.type === 'forecast') {
      const parts = parseForecastReferenceId(r.id), range = parts && forecastReferenceRange(parts);
      if (parts && range && range.start <= today && today <= range.end) { setDetail(null); setBrowse(parts.sign); setBrowsePeriod(parts.period); selectView('forecast'); return; }
      setDetail(null); return setMessage(parts ? `That ${parts.period} forecast was for ${forecastPeriodLabel(parts)}. Forecast text isn’t kept after its period; your reflection is.` : 'That forecast is no longer available. Your reflection is preserved.');
    }
    setMessage('The original item is no longer available. Your saved reference and personal reflection are preserved.');
  }
  const openedEntry = useRef('');
  useEffect(() => { if (!loaded || !q.entry || openedEntry.current === q.entry) return; openedEntry.current = q.entry; if (records.journal.some((e) => e.id === q.entry)) setDetail({ kind: 'journal', id: q.entry }); }, [loaded, q.entry, records.journal]);
  const journal = detail?.kind === 'journal' ? records.journal.find((e) => e.id === detail.id) : null, placement = detail?.kind === 'placement' ? chart?.placements.find((p) => p.body === detail.body) : null, entry = detail?.kind === 'library' ? libraryEntry(detail.id) : null;
  async function retryChange() { const prior = store.getSnapshot().pending; try { await store.retry(); if (!store.getSnapshot().pending && prior?.operation === 'journal-save') { setEditor(null); setDetail({ kind: 'journal', id: String(prior.record.id) }); setMessage('Your reflection is saved.'); } } catch { setError('Retry could not finish. Your draft is kept.'); } }
  async function saveEditor() {
    if (!editor) return; setEditorError('');
    const ok = await action('journal-save', { id: editor.id, date: editor.date, time_zone: editor.time_zone, title: editor.title, text: editor.text, reference: editor.reference }, editor.revision);
    if (ok) { const id = editor.id; setEditor(null); setDetail({ kind: 'journal', id }); setMessage('Your reflection is saved.'); } else setEditorError(store.getSnapshot().error || 'Your reflection is kept here. Retry saving.');
  }
  const recordStatus = error ? <View style={{ gap: 6 }}><Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}><TextButton label={`Retry ${pending ? 'unconfirmed change' : 'loading'}`} disabled={busy} onPress={() => void retryChange()} /><TextButton label="Load latest saved records" disabled={busy} onPress={() => { const go = () => void store.reload(); if (pending) Alert.alert('Load the latest saved records?', 'The prior operation may already have saved; unfinished form text stays here.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Load latest', onPress: go }]); else go(); }} /></View></View>
    : <Small>{busy ? 'Saving private Observatory…' : loaded ? 'Private Observatory · saved records loaded' : 'Loading private Observatory…'}</Small>;
  const savedRevision = editor ? records.journal.find((e) => e.id === editor.id)?.revision ?? 0 : 0;
  const editorDirty = useRef(false);

  return <Screen onBack={back} title="The Cosmos" subtitle="Your little corner of the cosmos." back onRefresh={() => { void store.load(true); void preferences.load(true); }}
    actions={<Pressable accessibilityRole="button" accessibilityLabel={`My Cosmic Profile${effectiveSavedSign ? `: ${zodiacLabel(effectiveSavedSign)}` : ''}`} onPress={() => { clear(); setProfileOpen(true); }} hitSlop={6}>
      {/* Her call (Dec 10): Production's white profile pill becomes a white ring hugging the sign's circle; no label. */}
      <View style={{ width: 40, height: 40, borderRadius: 20, padding: 3, backgroundColor: '#ffffff', boxShadow: '0 2px 8px rgba(29,40,38,.16)' }}><View style={{ flex: 1, borderRadius: 17, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}><View style={{ transform: [{ scale: 1.25 }] }}><ZodiacTile sign={effectiveSavedSign} size="sm" /></View></View></View></Pressable>}
    nav={<ModuleNav ns="cosmic" value={section} onChange={selectView} tabs={sections.map(([id, label, icon]) => ({ id, label, icon }))} />}>
    {localError ? <Notice role="alert">{localError}</Notice> : null}{message ? <Notice>{message}</Notice> : null}

    {section === 'forecast' && <View style={{ gap: 14 }}>
      <HoroscopeHero sign={sign} savedSign={effectiveSavedSign} browsing={!!(sign && browse && browse !== effectiveSavedSign)} period={period} setPeriod={setBrowsePeriod} onExplore={() => sign && openLibrary(`sign-${sign}`)} pickerOpen={signPickerOpen} onTogglePicker={() => setSignPickerOpen((v) => !v)} onMakeDefault={() => sign && preferences.edit({ zodiac_sign: sign })} canMakeDefault={status.loaded && !status.pending && !status.error} />
      {signPickerOpen && <SignPicker sign={sign} onPick={setBrowse} />}
      {sign ? <ForecastReading key={`${sign}/${period}/${category}/${today}/${timeZone}`} sign={sign} date={today} timeZone={timeZone} period={period} category={category} onOpenJournal={(id) => { selectView('journal'); setDetail({ kind: 'journal', id }); }} />
        : <View style={{ padding: 22, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, backgroundColor: c.surfaceSubtle }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18, lineHeight: 26, color: c.muted, textAlign: 'center' }}>Choose any sign to begin. No birth details required.</Text></View>}
      <Small>Astrology is an interpretive tradition, not scientific prediction or professional guidance.</Small>
    </View>}
    {section === 'chart' && <CosmicChart chart={chart} onPlanet={openPlanet} onLibrary={openLibrary} onDelete={() => requestDelete('chart-delete')} onProfile={() => { clear(); setProfileOpen(true); }} tools={<ChartTools saved={records.profile?.payload ?? null} onLibrary={openLibrary} onReflect={reflect} />}
      share={records.chart && streamComposerReady() ? <View style={{ gap: 6 }}><ShareToStream kind="astrology" id={records.chart.id} category="astrology" label="Share my signs" variant="ghost" /><Text style={{ fontSize: 12.5, color: c.muted }}>Only the signs you tick. Never your birth details.</Text></View> : null} />}
    {section === 'library' && <AstrologyLibrary onOpen={openLibrary} activity={records.activity} />}
    {section === 'calendar' && <CosmicCalendar today={today} timeZone={timeZone} active={!!profile} onOpen={(event) => { clear(); setDetail({ kind: 'event', event }); }} onLibrary={openLibrary} onReflect={reflect} />}
    {section === 'journal' && (loaded ? <CosmicJournal entries={records.journal} onNew={() => reflect()} onOpen={(e) => { clear(); setDetail({ kind: 'journal', id: e.id }); }} /> : <Small>Your private journal is loading…</Small>)}
    <View style={{ paddingTop: 6 }}>{recordStatus}</View>

    <ProfileSheet key={profileKey} visible={profileOpen} onClose={() => setProfileOpen(false)} savedSign={savedSign} prefs={{ period: profile?.default_forecast_period ?? 'daily', category: profile?.default_forecast_category ?? 'overview', cosmic: profile?.cosmic_enabled ?? false }} prefsDisabled={!status.loaded || status.pending || !!status.error} prefsStatus={status.pending ? 'Saving…' : status.error ? status.error : status.loaded ? 'Saved' : 'Loading…'}
      onPref={(patch) => preferences.edit(patch as never)} supported={supported} loaded={loaded} recordsBusy={busy || !!pending}
      birth={records.profile?.payload ?? null} birthRevision={records.profile?.revision ?? 0}
      onSaveBirth={async (value, revision) => { const ok = await action('profile-save', { profile: value }, revision); if (ok) { setMessage('Birth details saved and chart recalculated.'); setTick((t) => t + 1); return store.getSnapshot().records.profile?.revision ?? null; } return null; }}
      onDeleteBirth={() => requestDelete('profile-delete')} onClearHistory={() => requestDelete('history-clear')} />

    <Sheet visible={!!detail && !editor} title={entry ? 'Astrology Library' : placement ? 'Your birth chart' : detail?.kind === 'event' ? detail.event.title : 'Your keepsake'} onClose={() => setDetail(null)}>
      <View style={{ gap: 14 }}>
        {message ? <Notice>{message}</Notice> : null}{localError ? <Notice role="alert">{localError}</Notice> : null}
        {entry ? <>{detail?.kind === 'library' && detail.context ? <Notice>{detail.context}</Notice> : null}
          <AstrologyEntryDetail entry={entry} onOpen={openLibrary} onReflect={(id) => reflect({ type: 'library', id, title: entry.title })} onCalendar={() => { setDetail(null); selectView('calendar'); }} />
          {entry.id === 'concept-ascendant' && chart?.ascendant && <><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 22, color: c.text }}>Your Rising sign · {chart.ascendant.possibleSigns.map(zodiacLabel).join(' / ')}</Text><Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{chart.accuracy === 'approximate' ? 'Provisional within your time interval.' : 'Calculated eastern horizon crossing.'} {chart.ascendant.longitude.toFixed(2)}°.</Text>{chart.ascendant.possibleSigns.map((v) => <AstrologyEntryDetail key={v} entry={libraryEntry(`sign-${v}`)!} onOpen={openLibrary} />)}</>}</>
          : placement && chart ? <><PlacementDetail placement={placement} chart={chart} onLibrary={openLibrary} /><MuseButton primary height={44} label="Reflect on this placement" disabled={!records.chart || busy || !!pending} onPress={() => reflect({ type: 'placement', id: `${records.chart!.id}/${placement.body}`, title: `${placement.body} · ${placement.possibleSigns.map(zodiacLabel).join(' / ')}` })} /></>
            : detail?.kind === 'event' ? <CosmicEventDetail event={detail.event} timeZone={timeZone} onLibrary={openLibrary} onSave={reflect} />
              : journal ? <JournalDetail entry={journal} onReference={openReference} onEdit={() => { setEditorError(''); setEditor({ ...journal }); setDetail(null); }} onDelete={() => requestDelete('journal-delete', journal.id, journal.revision)} />
                : <Text style={{ fontSize: 15, color: c.text }}>The saved item is no longer available. Your independent reflections are preserved.</Text>}
      </View>
    </Sheet>

    <Sheet visible={!!editor} title="Cosmic Journal" onClose={() => { if (busy) return; if (editorDirty.current) confirmDiscard(() => { editorDirty.current = false; setEditor(null); }); else setEditor(null); }}
      onDone={() => void saveEditor()} doneLabel={busy ? 'Saving…' : 'Save reflection'} doneDisabled={!editor || busy || savedRevision !== editor.revision || (!editor.text.trim() && !editor.reference)}>
      {editor && <View style={{ gap: 12 }}>{error ? recordStatus : null}<JournalEditor draft={editor} setDraft={(p) => { editorDirty.current = true; setEditor((d) => d ? { ...d, ...p } : d); }} savedRevision={savedRevision} error={editorError} /></View>}
    </Sheet>

    <Sheet visible={!!deletion} title="A deliberate goodbye" onClose={() => { if (!busy) setDeletion(null); }}>
      {deletion && <View style={{ gap: 14 }}>
        <Text style={{ fontSize: 15.5, lineHeight: 24, color: c.text }}>{deletion.operation === 'profile-delete' ? 'Delete your birth profile and its calculated chart? Independent journal reflections remain.' : deletion.operation === 'chart-delete' ? 'Delete the calculated chart? Your birth details and journal remain. Save your profile again whenever you want to recalculate.' : deletion.operation === 'history-clear' ? 'Clear recorded astrology exploration activity? Journal entries remain, and their journal counts continue to use those saved entries.' : 'Delete this journal reflection and its linked reference? This cannot be undone.'}</Text>
        <View style={{ gap: 5 }}><Text style={{ fontSize: 13.5, color: c.text }}>Type DELETE to confirm</Text><TextInput accessibilityLabel="Type DELETE to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: fonts.ui, height: 42, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 15, color: c.text }} /></View>
        {error ? recordStatus : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <MuseButton primary height={42} label="Confirm deletion" disabled={busy || !!pending || confirm !== 'DELETE'} onPress={() => void (async () => { const ok = await action(deletion.operation, deletion.operation === 'journal-delete' ? { id: deletion.id } : { confirmation: 'DELETE' }, deletion.revision); if (ok) { if (deletion.operation === 'profile-delete') setProfileKey((v) => v + 1); setDeletion(null); setDetail(null); setMessage('Deletion confirmed.'); } })()} style={{ flex: 1 }} />
          <MuseButton height={42} label="Cancel" disabled={busy} onPress={() => setDeletion(null)} style={{ flex: 1 }} />
        </View>
      </View>}
    </Sheet>
  </Screen>;
}

/** My Cosmic Profile: My Stars, Forecast Preferences, birth details, Privacy & Data and Appearance, as disclosures. */
function ProfileSheet({ visible, onClose, savedSign, prefs, prefsDisabled, prefsStatus, onPref, supported, loaded, recordsBusy, birth, birthRevision, onSaveBirth, onDeleteBirth, onClearHistory }: {
  visible: boolean; onClose: () => void; savedSign: ZodiacSign | null; prefs: { period: string; category: string; cosmic: boolean }; prefsDisabled: boolean; prefsStatus: string; onPref: (patch: Record<string, unknown>) => void; supported: typeof observatoryForecasts.capabilities.periods; loaded: boolean; recordsBusy: boolean;
  birth: BirthProfile | null; birthRevision: number; onSaveBirth: (p: BirthProfile, revision: number) => Promise<number | null>; onDeleteBirth: () => void; onClearHistory: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.c;
  const [open, setOpen] = useState<Record<string, boolean>>({ stars: true }), [menu, setMenu] = useState<'' | 'sign' | 'period' | 'category'>(''), [dens, setDens] = useState(density);
  const group = (id: string, title: string, children: React.ReactNode) => <View style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!open[id] }} onPress={() => setOpen((o) => ({ ...o, [id]: !o[id] }))} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{title}</Text><Text style={{ color: c.muted }}>{open[id] ? '▾' : '▸'}</Text></Pressable>
    {open[id] && <View style={{ gap: 12, padding: 16, paddingTop: 0 }}>{children}</View>}
  </View>;
  const categories = [...new Set(Object.values(supported).flat())].filter((v) => v !== 'overview');
  return <Sheet visible={visible} title="My Cosmic Profile" onClose={onClose}>
    <View style={{ gap: 10 }}>
      {group('stars', 'My Stars', <>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Quick setup</Text>
        <Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>Your sign preference is shared with The Daily Edit. Birth details are optional.</Text>
        <MenuField label="Default zodiac sign" value={savedSign ? zodiacLabel(savedSign) : 'No default sign'} onPress={() => !prefsDisabled && setMenu('sign')} />
        <Small>{prefsStatus}</Small>
      </>)}
      {group('prefs', 'Forecast Preferences', <>
        <MenuField label="Preferred forecast period" value={{ daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }[prefs.period] ?? 'Daily'} onPress={() => !prefsDisabled && setMenu('period')} />
        <MenuField label="Forecast category" value={forecastCategoryLabels[prefs.category as ForecastCategory] ?? 'Overview'} onPress={() => !prefsDisabled && setMenu('category')} />
        <Small>Daily, weekly and monthly overview forecasts are available when CosmyDay has published the current period. Other categories are unavailable.</Small>
        <CheckRow label="Show Cosmic Forecast on The Daily Edit" value={prefs.cosmic} onChange={(v) => !prefsDisabled && onPref({ cosmic_enabled: v })} />
        <Small>{prefsStatus}</Small>
      </>)}
      {loaded ? group('birth', 'Birth details & calculation accuracy', <><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Optional birth details</Text><BirthProfileForm initial={birth} revision={birthRevision} busy={recordsBusy} onSave={onSaveBirth} onDelete={onDeleteBirth} /></>) : <Small>Load your private records before entering birth details.</Small>}
      {group('privacy', 'Privacy & Data', <>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Your data, your controls</Text>
        <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>Deleting birth information removes its calculated chart. Independent journal reflections remain. Clearing exploration history removes activity counts, while journal entries remain separately editable.</Text>
        <MuseButton height={40} label="Clear astrology exploration history" disabled={!loaded || recordsBusy} onPress={onClearHistory} />
        <MuseButton height={40} label="Account export & deletion" onPress={() => { onClose(); router.push('/settings'); }} />
      </>)}
      {group('appearance', 'Appearance', <>
        <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>Muse Magic, themes and Crystal/Frosted appearance are shared with the rest of Muse. Choose the Observatory card spacing on this device.</Text>
        <View accessibilityLabel="Observatory visual density" style={{ flexDirection: 'row', gap: 8 }}>{(['comfortable', 'compact'] as const).map((d) => <MuseButton key={d} selected={dens === d} height={40} label={d === 'comfortable' ? 'Comfortable' : 'Compact'} onPress={() => { density = d; setDens(d); }} style={{ flex: 1 }} />)}</View>
        <MuseButton height={40} label="Open Appearance settings" onPress={() => { onClose(); router.push('/appearance'); }} />
      </>)}
    </View>
    <PickerSheet visible={menu === 'sign'} title="Default zodiac sign" options={[{ id: '', label: 'No default sign' }, ...zodiacSigns.map((s) => ({ id: s, label: zodiacLabel(s) }))]} onSelect={(v) => onPref({ zodiac_sign: v || null })} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'period'} title="Preferred forecast period" options={[{ id: 'daily', label: 'Daily' }, { id: 'weekly', label: 'Weekly' }, { id: 'monthly', label: 'Monthly' }]} onSelect={(v) => onPref({ default_forecast_period: v })} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'category'} title="Forecast category" options={[{ id: 'overview', label: 'Overview' }, ...categories.map((v) => ({ id: v, label: forecastCategoryLabels[v] }))]} onSelect={(v) => onPref({ default_forecast_category: v })} onClose={() => setMenu('')} />
  </Sheet>;
}

const blankBirth: BirthProfile = { date: '', time: '', accuracy: 'unknown', uncertaintyMinutes: 30, place: { id: 'manual', name: '', latitude: 0, longitude: 0, timeZone: '' }, zodiac: 'tropical', houseSystem: 'whole-sign' };
/** CosmicProfileForm: optional birth details, the birthplace (searched, confirmed) and calculate / delete. */
function BirthProfileForm({ initial, revision, busy, onSave, onDelete }: { initial: BirthProfile | null; revision: number; busy: boolean; onSave: (p: BirthProfile, revision: number) => Promise<number | null>; onDelete: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [draft, setDraft] = useState<BirthProfile>(() => structuredClone(initial ?? blankBirth)), [baseline, setBaseline] = useState(revision), [dirty, setDirty] = useState(false), [localError, setLocalError] = useState(''), [confirmed, setConfirmed] = useState(!!initial), [manual, setManual] = useState(false);
  const place = draft.place ?? blankBirth.place!;
  const change = (p: Partial<BirthProfile>) => { setDraft((d) => ({ ...d, ...p })); setDirty(true); };
  async function submit() {
    setLocalError('');
    if (!draft.date) { setLocalError('Choose a birth date.'); return; }
    if (draft.accuracy !== 'unknown' && !/^\d{2}:\d{2}$/.test(draft.time)) { setLocalError('Enter the local birth time as HH:MM (24-hour).'); return; }
    if (draft.place && !confirmed) { setLocalError('Confirm the birthplace coordinates and historical timezone before calculating.'); return; }
    try { const saved = await onSave(draft, baseline); if (saved !== null) { setBaseline(saved); setDirty(false); } } catch (e) { setLocalError(e instanceof Error ? e.message : 'The profile could not be saved.'); }
  }
  return <View style={{ gap: 12 }}>
    <Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>Birth details are optional for exploring astrology. They stay in your private Muse account; calculations run inside Muse. Nothing is imported from another module or sent to a horoscope provider.</Text>
    {localError ? <Text accessibilityRole="alert" style={{ fontSize: 14, color: c.text }}>{localError}</Text> : null}
    {revision !== baseline && <View accessibilityRole="alert" style={{ gap: 6 }}><Text style={{ fontSize: 14, color: c.text }}>The saved profile changed. Your draft is kept.</Text><TextButton label="Reload saved profile" onPress={() => { const go = () => { setDraft(structuredClone(initial ?? blankBirth)); setBaseline(revision); setConfirmed(!!initial); setDirty(false); }; if (dirty) Alert.alert('Replace this unfinished draft with the latest saved birth profile?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Replace', onPress: go }]); else go(); }} /></View>}
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text }}>Birth information</Text>
    <BirthTimeFields value={draft} patch={change} foldDisclosure />
    <Small>The Rising sign and houses depend on time and place. Unknown time shows only reliable signs or sign possibilities. Approximate inputs remain labeled provisional.</Small>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text }}>Birthplace</Text>
    <CheckRow label="Birthplace unknown — show only reliable signs and possibilities" value={!draft.place} onChange={(v) => { change({ place: v ? null : structuredClone(blankBirth.place) }); setConfirmed(false); }} />
    {!draft.place ? <Small>No location or timezone is assumed. Positions cover your birth date across global civil-time offsets; Rising and houses remain unavailable.</Small> : <>
      <PlaceFields place={place} manualOpen={manual} onPlace={(p, picked) => { change({ place: p }); setConfirmed(false); if (!picked && !manual) setManual(true); }} />
      {place.name ? <View style={{ gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{place.name}</Text><Small>{place.latitude}, {place.longitude} · {place.timeZone}</Small></View> : null}
      <TextButton label={manual ? 'Hide manual coordinates' : 'Place missing or timezone needs correction?'} onPress={() => setManual(!manual)} />
      <CheckRow label="I have checked this birthplace, coordinates and historical timezone." value={confirmed} onChange={setConfirmed} />
      <Small>GeoNames · CC BY 4.0. Local place search includes towns over 500 residents and administrative seats. Historical civil time, especially before 1970, may need correction from a reliable birth record.</Small>
    </>}
    <MuseButton primary height={44} label={busy ? 'Saving…' : initial ? 'Save & recalculate' : 'Calculate my chart'} disabled={busy || (!!draft.place && !confirmed)} onPress={() => void submit()} />
    {initial && <MuseButton height={42} label="Delete birth profile & chart" disabled={busy} onPress={onDelete} />}
    <View style={{ alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999, backgroundColor: mixColor(c.text, 0.06) }}><Text style={{ fontSize: 12.5, color: c.muted }}>{dirty ? 'Unsaved birth details' : initial ? 'Saved birth details' : 'No birth details saved'}</Text></View>
  </View>;
}
