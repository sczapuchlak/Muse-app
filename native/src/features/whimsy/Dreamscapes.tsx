import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { emotionCatalog } from '@/lib/emotions';
import { dateLabel, shiftDate, todayInTimeZone, validDate } from '@/lib/dates';
import type { DreamEntry } from '@/lib/whimsy/models';
import { saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { dreamCategories, dreamClassifications, dreamDisplayTitle, symbolDreamCounts } from '@/lib/whimsy/dreams';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Screen, Sheet } from '@native/components/Screen';
import { useTabBack } from '@native/components/useTabBack';
import { ModuleNav } from '@native/components/ModuleNav';
import { DateField } from '@native/components/DateField';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { SearchPill } from '@native/features/envision/compass/parts';
import { PickerSheet } from '@native/features/envision/compass/stories/parts';
import { currentProfile } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { patchWhimsy } from '@native/features/books/shared';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { DreamDiary, SeriesTag } from './dreams/Diary';
import { DreamDecoder, Story } from './dreams/Decoder';
import { DreamLibrary, openSymbol } from './dreams/Library';
import { DreamAtlas } from './dreams/Atlas';
import { Artifact, DreamChip, DreamTypeBadge, PillToggle, dreamTypes, emotionName, symbolGlyph } from './dreams/parts';
import { addSeries, addSymbol, deleteDream, deleteSeries, reloadDreamExtras, saveDream, setDreamSeries, useDreams } from './dreams/store';
import { ShareToStream } from '@native/features/stream-share/ShareToStream';

type Tab = 'diary' | 'decoder' | 'encyclopedia' | 'atlas';
type Draft = { id: string; date: string; title: string; text: string; symbolIds: string[]; emotions: string[]; interpretation: string; classifications: string[]; overallFeeling: string; intensity: number; people: string; places: string; themes: string; tags: string; notes: string; seriesId: string };
const csv = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 30);
const join = (v?: string[]) => v?.join(', ') ?? '';
const uuid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
const emptyDraft = (date: string): Draft => ({ id: uuid(), date, title: '', text: '', symbolIds: [], emotions: [], interpretation: '', classifications: [], overallFeeling: '', intensity: 3, people: '', places: '', themes: '', tags: '', notes: '', seriesId: '' });
const draftFrom = (e: DreamEntry, seriesId: string): Draft => ({ id: e.id, date: e.date, title: e.title ?? '', text: e.text, symbolIds: e.symbolIds, emotions: e.emotions, interpretation: e.interpretation, classifications: e.classifications ?? (e.lucid ? ['Lucid'] : []), overallFeeling: e.overallFeeling ?? '', intensity: e.intensity ?? 3, people: join(e.people), places: join(e.places), themes: join(e.themes), tags: join(e.tags), notes: e.notes ?? '', seriesId });

/** Dreamscapes (components/whimsy/Dreamscapes): Dream Diary, Dream Decoder, Symbol Encyclopedia and Dream Atlas. */
export function DreamsScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const q = useLocalSearchParams<{ view?: string; dream?: string; q?: string; category?: string }>();
  const d = useDreams(), timeZone = currentProfile().timeZone ?? 'UTC', today = todayInTimeZone(timeZone), defaultDate = shiftDate(today, -1);
  const [tab, setTab] = useState<Tab>(q.view === 'decoder' || q.view === 'encyclopedia' || q.view === 'atlas' ? q.view : 'diary'), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null), [commandId, setCommandId] = useState('');
  const [selectedDream, setSelectedDream] = useState(q.view === 'decoder' ? q.dream ?? '' : ''), [reflection, setReflection] = useState(''), [reflectionCommand, setReflectionCommand] = useState(''), [openDream, setOpenDream] = useState(q.view === 'diary' ? q.dream ?? '' : '');
  const [pickerOpen, setPickerOpen] = useState(false), [symbolSearch, setSymbolSearch] = useState(q.q ?? ''), [symbolCategory, setSymbolCategory] = useState(q.category ?? '');
  const [symbolEditor, setSymbolEditor] = useState(false), [newSymbol, setNewSymbol] = useState(''), [newSymbolId, setNewSymbolId] = useState(''), [seriesEditor, setSeriesEditor] = useState(false), [newSeries, setNewSeries] = useState(''), [newSeriesId, setNewSeriesId] = useState(''), [display, setDisplay] = useState(false);
  useEffect(() => { if (q.view === 'decoder' || q.view === 'encyclopedia' || q.view === 'atlas' || q.view === 'diary') setTab(q.view); if (q.view === 'decoder' && q.dream) { setSelectedDream(q.dream); setReflection(d.dreams.find((x) => x.id === q.dream)?.interpretation ?? ''); } }, [q.view, q.dream]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(''), 4500); return () => clearTimeout(t); }, [message]);
  const all = d.dreams, symbolCounts = useMemo(() => symbolDreamCounts(all), [all]), selected = all.find((x) => x.id === selectedDream), detail = all.find((x) => x.id === openDream);
  const seriesName = (id: string) => d.extras.series.find((s) => s.id === d.seriesOf(id))?.name ?? '';
  const widget = d.records?.widgets.find((w) => w.experience === 'dreamscapes');

  const beginEdit = (e?: DreamEntry) => { setDraft(e ? draftFrom(e, d.seriesOf(e.id)) : emptyDraft(defaultDate)); setCommandId(''); setError(''); setMessage(''); };
  // A dream opened from the Decoder's own page: Back returns there first. From the Diary, Back returns to the Diary.
  const [picked, setPicked] = useState(false), sectionBack = useTabBack(tab, setTab);
  const back = () => {
    if (tab !== 'decoder' || !selected || !picked) return sectionBack();
    const leave = () => { setSelectedDream(''); setPicked(false); };
    if (reflection.trim() === (selected.interpretation ?? '').trim()) leave();
    else Alert.alert('Leave without saving?', 'Your reflection on this dream isn’t saved yet.', [{ text: 'Keep writing', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: leave }]);
    return true;
  };
  const decode = (e: DreamEntry) => { setPicked(tab === 'decoder'); setSelectedDream(e.id); setReflection(e.interpretation); setTab('decoder'); };
  async function run(action: () => Promise<unknown>, success: string) { setBusy(true); setError(''); try { await action(); await reloadDreamExtras(); if (!PREVIEW) await d.retry(); setMessage(success); return true; } catch (e) { setError(e instanceof Error ? e.message : 'That change could not be saved.'); return false; } finally { setBusy(false); } }
  async function save() {
    if (!draft || busy) return;
    if (!draft.text.trim()) { setError('Add a few words about the dream before saving.'); return; }
    if (!validDate(draft.date)) { setError('Choose a valid dream date.'); return; }
    const prior = all.find((x) => x.id === draft.id), id = commandId || uuid(); setCommandId(id); setBusy(true); setError('');
    try {
      await saveDream({ id: draft.id, date: draft.date, timeZone, loggedAt: prior?.loggedAt ?? new Date().toISOString(), title: draft.title.trim(), text: draft.text.trim(), symbolIds: draft.symbolIds, emotions: draft.emotions, interpretation: draft.interpretation, classifications: draft.classifications, overallFeeling: draft.overallFeeling, intensity: draft.intensity, people: csv(draft.people), places: csv(draft.places), themes: csv(draft.themes), tags: csv(draft.tags), notes: draft.notes, lucid: draft.classifications.includes('Lucid'), recurringKey: prior?.recurringKey ?? '' } as never, prior?.revision ?? 0, id);
      await setDreamSeries(draft.id, draft.seriesId); if (!PREVIEW) await d.retry(); await reloadDreamExtras(); setDraft(null); setCommandId(''); setMessage('Dream saved to your private diary.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Dream could not be saved. Your draft is still here.'); }
    finally { setBusy(false); }
  }
  async function saveReflection() {
    if (!selected || busy) return; const id = reflectionCommand || uuid(); setReflectionCommand(id); setBusy(true); setError('');
    try { await saveDream({ ...selected, interpretation: reflection.trim() } as never, selected.revision, id); if (!PREVIEW) await d.retry(); setReflectionCommand(''); setMessage('Reflection saved to this dream.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Reflection could not be saved. Your text is still here.'); }
    finally { setBusy(false); }
  }
  const remove = (e: DreamEntry) => Alert.alert('Delete this dream?', 'This permanently removes the dream and its series link. Your other dreams and symbols stay intact.', [{ text: 'Keep dream', style: 'cancel' }, { text: 'Delete dream', style: 'destructive', onPress: () => void run(() => deleteDream(e, uuid()), 'Dream deleted.') }]);
  async function updateWidget(enabled: boolean) {
    if (busy) return; setBusy(true); setError('');
    try {
      const record = { id: widget?.id ?? uuid(), experience: 'dreamscapes', enabled };
      if (PREVIEW) patchWhimsy((r) => ({ ...r, widgets: [...r.widgets.filter((w) => w.experience !== 'dreamscapes'), { ...record, userId: 'preview', revision: (widget?.revision ?? 0) + 1, createdAt: '', updatedAt: '' } as never] }));
      else { await saveWhimsyRecord(supabase(), 'widgets', { expectedRevision: widget?.revision ?? 0, commandId: uuid(), record: record as never }); await d.retry(); }
      setMessage(enabled ? 'Dreamscapes appears in Daily Edit.' : 'Dreamscapes is hidden from Daily Edit.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Widget preference was not saved.'); }
    finally { setBusy(false); }
  }
  const inline = (label: string, value: string, set: (v: string) => void, placeholder: string, max: number, submit: string, onSubmit: () => void, cancel: () => void) => <View style={{ gap: 8 }}>
    <Text style={{ fontSize: 13.5, color: c.text }}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={set} maxLength={max} placeholder={placeholder} placeholderTextColor={c.muted} style={{ fontFamily: fonts.ui, minHeight: 40, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 15, color: c.text }} />
    <View style={{ flexDirection: 'row', gap: 8 }}><MuseButton height={38} label={submit} disabled={busy || !value.trim() || !d.extrasReady} onPress={onSubmit} style={{ paddingHorizontal: 13 }} /><MuseButton height={38} label="Cancel" onPress={cancel} style={{ paddingHorizontal: 13 }} /></View>
  </View>;

  return <Screen onBack={back} title="Dreamscapes" subtitle="Capture a dream, explore its symbols." back onRefresh={() => void d.retry()}
    actions={<MuseButton height={40} accessibilityLabel="Dreamscapes display settings" onPress={() => setDisplay(true)} style={{ width: 40, paddingHorizontal: 0 }}><Icon name="settings" size={17} color={c.text} /></MuseButton>}
    nav={<ModuleNav ns="dreams" value={tab} onChange={setTab} tabs={[{ id: 'diary', label: 'Dream Diary', icon: 'journal' }, { id: 'decoder', label: 'Dream Decoder', icon: 'key' }, { id: 'encyclopedia', label: 'Symbol Encyclopedia', icon: 'book' }, { id: 'atlas', label: 'Dream Atlas', icon: 'map' }]} />}>
    {(d.recordsError || d.extrasError || (error && !draft)) ? <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      <Text style={{ flex: 1, fontSize: 14, color: c.text }}>{d.recordsError || error || d.extrasError}</Text><Pressable accessibilityRole="button" onPress={() => { void d.retry(); void reloadDreamExtras(); }}><Text style={{ fontSize: 14, color: c.primary }}>Reload</Text></Pressable></View> : null}
    {(busy || !d.loaded || !d.extrasReady) ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{busy ? 'Saving…' : 'Loading private Dreamscapes records…'}</Text> : null}
    {message ? <View accessibilityLiveRegion="polite" style={{ alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.secondary, 0.4, c.border), backgroundColor: mixColor(c.secondary, 0.1, c.surface) }}><Text style={{ fontSize: 13.5, color: c.text }}>{message}</Text></View> : null}

    {tab === 'diary' && <DreamDiary dreams={all} symbols={d.symbols} today={today} seriesName={seriesName} onSymbol={(id, dream) => openSymbol(id, 'journal', { dream })} onCapture={() => beginEdit()} onOpen={(e) => setOpenDream(e.id)} onEdit={beginEdit} onDelete={remove} onDecode={decode} />}
    {tab === 'decoder' && <DreamDecoder dream={selected} dreams={all} symbols={d.symbols} meanings={d.extras.meanings} symbolCounts={symbolCounts} onSymbol={(id, dream) => openSymbol(id, 'decoder', { dream })} onChoose={() => setPickerOpen(true)} onEdit={(e) => { setTab('diary'); beginEdit(e); }} onOpen={(e) => setOpenDream(e.id)} onDecode={decode} onDelete={remove} seriesName={seriesName} reflection={reflection} setReflection={(v) => { setReflection(v); setReflectionCommand(''); }} onSaveReflection={() => void saveReflection()} busy={busy} />}
    {tab === 'encyclopedia' && <DreamLibrary symbols={d.symbols} categories={[...dreamCategories, ...(d.custom.length ? ['Your symbols'] : [])]} dreamCounts={symbolCounts} search={symbolSearch} setSearch={setSymbolSearch} category={symbolCategory} setCategory={setSymbolCategory}
      addSymbol={!symbolEditor ? <MuseButton height={44} label="+ Add your symbol" onPress={() => setSymbolEditor(true)} style={{ alignSelf: 'flex-start', paddingHorizontal: 12, borderRadius: 10 }} />
        : inline('Add your own symbol', newSymbol, (v) => { setNewSymbol(v); setNewSymbolId(''); }, 'A symbol only you know', 100, 'Add symbol', () => { const id = newSymbolId || uuid(); setNewSymbolId(id); void run(async () => { await addSymbol(id, newSymbol); setNewSymbol(''); setNewSymbolId(''); }, 'Your symbol is saved.').then((ok) => { if (ok) setSymbolEditor(false); }); }, () => setSymbolEditor(false))} />}
    {tab === 'atlas' && <DreamAtlas dreams={all} series={d.extras.series} seriesOf={d.seriesOf} symbolName={d.symbolName} onSymbol={(id) => openSymbol(id, 'atlas')} today={today} onOpen={(e) => setOpenDream(e.id)}
      onRemoveSeries={(s) => Alert.alert(`Delete “${s.name}” series?`, 'Its dreams will remain in your diary.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete series', style: 'destructive', onPress: () => void run(() => deleteSeries(s.id), 'Series removed; dreams remain.') }])}
      newSeries={!seriesEditor ? <MuseButton height={44} label="+ New recurring series" onPress={() => setSeriesEditor(true)} style={{ alignSelf: 'flex-start', paddingHorizontal: 12, borderRadius: 10 }} />
        : inline('New recurring series', newSeries, (v) => { setNewSeries(v); setNewSeriesId(''); }, 'A recurring place or story', 120, 'Create series', () => { const id = newSeriesId || uuid(); setNewSeriesId(id); void run(async () => { await addSeries(id, newSeries); setNewSeries(''); setNewSeriesId(''); }, 'Dream series created.').then((ok) => { if (ok) setSeriesEditor(false); }); }, () => setSeriesEditor(false))} />}

    <Sheet visible={display} title="Dreamscapes display" onClose={() => setDisplay(false)}>
      <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 14.5, color: c.muted }}>Keep a little of Dreamscapes in your daily view.</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Show on Daily Edit</Text>
          <Switch value={!!widget?.enabled} disabled={!d.loaded || busy} onValueChange={(v) => void updateWidget(v)} trackColor={{ true: c.selectedBorder }} /></View>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: c.muted }}>{busy ? 'Saving preference…' : !d.loaded ? 'Available once your preferences load.' : widget?.enabled ? 'Shown in Daily Edit.' : 'Hidden from Daily Edit.'}</Text>
      </View>
    </Sheet>
    <DreamPicker visible={pickerOpen} dreams={all} symbolName={d.symbolName} onClose={() => setPickerOpen(false)} onPick={(e) => { setPicked(true); setSelectedDream(e.id); setReflection(e.interpretation); setPickerOpen(false); }} />
    {detail && <Sheet visible title={dreamDisplayTitle(detail)} onClose={() => setOpenDream('')}>
      <View style={{ gap: 14 }}>
        <ShareToStream kind="dream" id={detail.id} category="dreaming" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><Text style={{ fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{dateLabel(detail.date)}, {detail.date.slice(0, 4)}</Text>{dreamTypes(detail).map((t) => <DreamTypeBadge key={t} type={t} />)}{seriesName(detail.id) ? <SeriesTag name={seriesName(detail.id)} /> : null}</View>
        <Story text={detail.text} />
        {(detail.emotions.length > 0 || detail.intensity != null) && <Section title="Atmosphere"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>{detail.emotions.map((id) => <DreamChip key={id} label={emotionName(id)} />)}
          {detail.intensity != null && <Text style={{ fontSize: 12.5, color: c.muted }}>Intensity {detail.intensity} of 5</Text>}{detail.overallFeeling ? <Text style={{ fontSize: 12.5, color: c.muted }}>Woke feeling {detail.overallFeeling.toLowerCase()}</Text> : null}</View></Section>}
        {detail.symbolIds.length > 0 && <Section title="Symbols"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{detail.symbolIds.map((id) => <Artifact key={id} glyph={symbolGlyph(d.symbols.find((s) => s.id === id))} label={d.symbolName(id)} onPress={() => { setOpenDream(''); openSymbol(id, 'journal', { dream: detail.id }); }} />)}</View></Section>}
        {([['People', detail.people], ['Places', detail.places], ['Themes', detail.themes], ['Tags', detail.tags]] as const).filter(([, v]) => v?.length).map(([k, v]) => <Text key={k} style={{ fontSize: 13, color: c.muted }}>{k}: {v!.join(', ')}</Text>)}
        {detail.interpretation ? <Section title="Your reflection"><Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{detail.interpretation}</Text></Section> : null}
        {detail.notes ? <Section title="Private note"><Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{detail.notes}</Text></Section> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <MuseButton primary height={40} label="Explore in Decoder" onPress={() => { setOpenDream(''); decode(detail); }} style={{ paddingHorizontal: 14 }} />
          <MuseButton height={40} label="Edit dream" onPress={() => { setOpenDream(''); beginEdit(detail); }} style={{ paddingHorizontal: 14 }} />
        </View>
      </View>
    </Sheet>}
    {draft && <Editor draft={draft} setDraft={(p) => { setDraft((v) => v ? { ...v, ...p } : v); setCommandId(''); }} isEdit={all.some((x) => x.id === draft.id)} symbols={d.symbols} series={d.extras.series} error={error} busy={busy} ready={d.loaded && d.extrasReady} onSave={() => void save()} onClose={() => setDraft(null)} />}
  </Screen>;
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ gap: 6 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: theme.c.muted }}>{title}</Text>{children}</View>;
}

/** "Choose a dream to explore": search, four filters, twelve at a time. */
function DreamPicker({ visible, dreams, symbolName, onClose, onPick }: { visible: boolean; dreams: DreamEntry[]; symbolName: (id: string) => string; onClose: () => void; onPick: (d: DreamEntry) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [search, setSearch] = useState(''), [date, setDate] = useState(''), [cls, setCls] = useState(''), [emotion, setEmotion] = useState(''), [symbol, setSymbol] = useState(''), [pageNo, setPageNo] = useState(0), [menu, setMenu] = useState<'' | 'type' | 'emotion' | 'symbol'>('');
  const list = [...dreams].filter((x) => (!date || x.date === date) && (!cls || x.classifications?.includes(cls)) && (!emotion || x.emotions.includes(emotion)) && (!symbol || x.symbolIds.includes(symbol)) && `${x.title ?? ''} ${x.text} ${x.symbolIds.map(symbolName).join(' ')} ${x.emotions.map(emotionName).join(' ')} ${x.date}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date) || b.loggedAt.localeCompare(a.loggedAt));
  const pages = Math.max(1, Math.ceil(list.length / 12)), used = new Set(dreams.flatMap((x) => x.symbolIds));
  const filterBtn = (label: string, on: boolean, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress} style={{ flexBasis: '48%', flexGrow: 1, height: 40, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceSubtle }}><Text numberOfLines={1} style={{ fontSize: 13.5, color: c.text }}>{label}</Text></Pressable>;
  return <Sheet visible={visible} title="Choose a dream to explore" onClose={onClose}>
    <View style={{ gap: 12 }}>
      <SearchPill label="Search your dreams" value={search} onChange={(v) => { setSearch(v); setPageNo(0); }} placeholder="Title, story, symbol, emotion, or date" />
      <DateField label="Date" value={date || undefined} optional emptyLabel="Any date" onChange={(v) => { setDate(v ?? ''); setPageNo(0); }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{filterBtn(cls || 'All types', !!cls, () => setMenu('type'))}{filterBtn(emotion ? emotionName(emotion) : 'All emotions', !!emotion, () => setMenu('emotion'))}{filterBtn(symbol ? symbolName(symbol) : 'All symbols', !!symbol, () => setMenu('symbol'))}</View>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{list.length} matching dreams · most recent first</Text>
      {list.slice(pageNo * 12, pageNo * 12 + 12).map((e) => <Pressable key={e.id} accessibilityRole="button" onPress={() => onPick(e)} style={({ pressed }) => ({ gap: 5, padding: 13, borderRadius: 12, borderWidth: 1, borderColor: pressed ? c.primary : c.border, backgroundColor: c.surfaceSubtle })}>
        <Text style={{ fontSize: 12, color: c.muted }}>{dateLabel(e.date)} · {e.classifications?.join(', ') || 'Dream'}</Text>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{e.title || 'A dream remembered'}</Text>
        <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, color: c.muted }}>{e.text.slice(0, 110)}</Text>
        <Text numberOfLines={2} style={{ fontSize: 12.5, color: c.muted }}>{e.emotions.slice(0, 2).map(emotionName).join(' · ')}{e.symbolIds.length ? ` · ${e.symbolIds.slice(0, 2).map(symbolName).join(' · ')}` : ''}</Text>
      </Pressable>)}
      {!list.length && <Text style={{ color: c.muted }}>No dreams match this search.</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <MuseButton height={38} label="Previous" disabled={pageNo === 0} onPress={() => setPageNo(pageNo - 1)} style={{ paddingHorizontal: 12 }} />
        <Text style={{ fontSize: 13, color: c.muted }}>Page {pageNo + 1} of {pages}</Text>
        <MuseButton height={38} label="Next" disabled={(pageNo + 1) * 12 >= list.length} onPress={() => setPageNo(pageNo + 1)} style={{ paddingHorizontal: 12 }} />
      </View>
    </View>
    <PickerSheet visible={menu === 'type'} title="Dream type" options={[{ id: '', label: 'All types' }, ...dreamClassifications.map((x) => ({ id: x, label: x }))]} onSelect={(v) => { setCls(v); setPageNo(0); }} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'emotion'} title="Emotion" options={[{ id: '', label: 'All emotions' }, ...emotionCatalog.map((x) => ({ id: x.id, label: x.name }))]} onSelect={(v) => { setEmotion(v); setPageNo(0); }} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'symbol'} title="Symbol" options={[{ id: '', label: 'All symbols' }, ...[...used].map((id) => ({ id, label: symbolName(id) }))]} onSelect={(v) => { setSymbol(v); setPageNo(0); }} onClose={() => setMenu('')} />
  </Sheet>;
}

/** The dream editor: only the story is required; details, symbols and reflection fold away. */
function Editor({ draft, setDraft, isEdit, symbols, series, error, busy, ready, onSave, onClose }: { draft: Draft; setDraft: (p: Partial<Draft>) => void; isEdit: boolean; symbols: ReturnType<typeof useDreams>['symbols']; series: { id: string; name: string }[]; error: string; busy: boolean; ready: boolean; onSave: () => void; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [details, setDetails] = useState(false), [emotionSearch, setEmotionSearch] = useState(''), [symbolSearch, setSymbolSearch] = useState(''), [seriesMenu, setSeriesMenu] = useState(false);
  const toggle = (list: string[], v: string) => list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  const field = (label: string, value: string, set: (v: string) => void, o: { placeholder?: string; max?: number; multi?: boolean; hint?: string } = {}) => <View style={{ gap: 5 }}>
    <Text style={{ fontSize: 13.5, color: c.text }}>{label}{o.hint ? <Text style={{ fontSize: 11.5, color: c.muted }}>  {o.hint}</Text> : null}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={set} maxLength={o.max} multiline={o.multi} placeholder={o.placeholder} placeholderTextColor={c.muted} style={{ fontFamily: fonts.ui, minHeight: o.multi ? 80 : 40, paddingHorizontal: 11, paddingVertical: o.multi ? 9 : 0, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 15, color: c.text, textAlignVertical: o.multi ? 'top' : 'center' }} /></View>;
  const sq = symbolSearch.trim().toLowerCase(), pool = sq ? symbols.filter((s) => [s.name, ...s.aliases].join(' ').toLowerCase().includes(sq)) : symbols.filter((s) => s.provider !== 'heartyearning' || draft.symbolIds.includes(s.id)), shown = pool.slice(0, 40);
  const label = (t: string) => <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
  return <Sheet visible title={isEdit ? 'Edit dream' : 'Capture a dream'} onClose={onClose} onDone={onSave} doneLabel={busy ? 'Saving…' : 'Save dream'} doneDisabled={busy || !draft.text.trim() || !ready}>
    <View style={{ gap: 14 }}>
      <Text style={{ fontSize: 14.5, color: c.muted }}>Only the dream story is required. Everything else can wait.</Text>
      <DateField label="Dream date" value={draft.date} onChange={(v) => v && setDraft({ date: v })} />
      {field('Title', draft.title, (v) => setDraft({ title: v }), { placeholder: 'Give it a name, or leave this blank', max: 200, hint: 'optional' })}
      <View style={{ gap: 5 }}><Text style={{ fontSize: 13.5, color: c.text }}>What do you remember?</Text>
        <TextInput accessibilityLabel="What do you remember?" multiline value={draft.text} maxLength={50000} onChangeText={(v) => setDraft({ text: v })} placeholder="A fragment is enough…" placeholderTextColor={c.muted}
          style={{ minHeight: 150, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontFamily: fonts.editorial, fontSize: 16.5, lineHeight: 25, color: c.text, textAlignVertical: 'top' }} /></View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={() => setDetails(!details)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ transform: [{ rotate: details ? '0deg' : '-90deg' }] }}><Icon name="chevron" size={14} color={c.text} /></View><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>Details, symbols and reflection</Text></Pressable>
      {details && <View style={{ gap: 14 }}>
        <View style={{ gap: 6 }}>{label('Dream types')}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{dreamClassifications.map((t) => <PillToggle key={t} on={draft.classifications.includes(t)} onPress={() => setDraft({ classifications: toggle(draft.classifications, t) })}>{t}</PillToggle>)}</View></View>
        {field('Overall feeling', draft.overallFeeling, (v) => setDraft({ overallFeeling: v }), { placeholder: 'How did it feel?', max: 100 })}
        <View style={{ gap: 6 }}><Text style={{ fontSize: 13.5, color: c.text }}>Intensity: {draft.intensity}</Text>
          <View accessibilityLabel="Intensity" style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Intensity ${n}`} accessibilityState={{ selected: draft.intensity === n }} onPress={() => setDraft({ intensity: n })}
            style={{ flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: draft.intensity === n ? c.selectedBorder ?? c.primary : c.border, backgroundColor: n <= draft.intensity ? mixColor(c.secondary, 0.08 + n * 0.04, c.surfaceSubtle) : c.surfaceSubtle }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>{n}</Text></Pressable>)}</View></View>
        <View style={{ gap: 6 }}>{label('Emotions')}
          <SearchPill label="Find an emotion" value={emotionSearch} onChange={setEmotionSearch} placeholder="Find a feeling" />
          {draft.emotions.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>{draft.emotions.map((id) => <DreamChip key={id} label={emotionName(id)} />)}</View>}
          <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{emotionCatalog.filter((e) => e.name.toLowerCase().includes(emotionSearch.toLowerCase())).map((e) => <PillToggle key={e.id} on={draft.emotions.includes(e.id)} onPress={() => setDraft({ emotions: toggle(draft.emotions, e.id) })}>{`${e.emoji} ${e.name}`}</PillToggle>)}</View></ScrollView>
        </View>
        <View style={{ gap: 6 }}>{label('Symbols')}
          <SearchPill label="Find dream symbol" value={symbolSearch} onChange={setSymbolSearch} placeholder="Find a symbol" />
          {draft.symbolIds.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>{draft.symbolIds.map((id) => <DreamChip key={id} label={symbols.find((s) => s.id === id)?.name ?? 'Unavailable symbol'} />)}</View>}
          <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{shown.map((s) => <PillToggle key={s.id} on={draft.symbolIds.includes(s.id)} onPress={() => setDraft({ symbolIds: toggle(draft.symbolIds, s.id) })}>{s.name}</PillToggle>)}</View></ScrollView>
          <Text style={{ fontSize: 12, color: c.muted }}>{sq ? (pool.length > shown.length ? `${pool.length - shown.length} more match · keep typing to narrow` : pool.length ? '' : 'No symbols match.') : `Search to find any of ${symbols.length} symbols.`}</Text>
        </View>
        {(['people', 'places', 'themes', 'tags'] as const).map((k) => <React.Fragment key={k}>{field(k[0]!.toUpperCase() + k.slice(1), draft[k], (v) => setDraft({ [k]: v } as Partial<Draft>), { max: 1000, hint: 'comma separated, optional' })}</React.Fragment>)}
        {field('Your interpretation', draft.interpretation, (v) => setDraft({ interpretation: v }), { max: 10000, multi: true })}
        {field('Private notes', draft.notes, (v) => setDraft({ notes: v }), { max: 10000, multi: true })}
        <View style={{ gap: 5 }}><Text style={{ fontSize: 13.5, color: c.text }}>Recurring series</Text>
          <Pressable accessibilityRole="button" onPress={() => setSeriesMenu(true)} style={{ height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}>
            <Text style={{ fontSize: 15, color: c.text }}>{series.find((s) => s.id === draft.seriesId)?.name ?? 'No series'}</Text><Icon name="chevron" size={14} color={c.muted} /></Pressable></View>
      </View>}
      {error ? <Text accessibilityRole="alert" style={{ fontSize: 14, color: c.text }}>{error}</Text> : null}
    </View>
    <PickerSheet visible={seriesMenu} title="Recurring series" options={[{ id: '', label: 'No series' }, ...series.map((s) => ({ id: s.id, label: s.name }))]} onSelect={(id) => setDraft({ seriesId: id })} onClose={() => setSeriesMenu(false)} />
  </Sheet>;
}
