import React, { useEffect, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Alert, View } from 'react-native';
import { blankChapter, blankExperience, chapterStatus, closingPrompts, myMaterials, rangeLabel, statusLabels, type Chapter, type ClosingAnswers } from '@/lib/inner-compass/stories';
import { copyContent, itemHeadline, type Ref } from '@/lib/inner-compass/modules';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { DateField } from '@native/components/DateField';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useCompass } from '../store';
import { AreaPicker, plural } from '../parts';
import { ReflectionComposer, ReflectionList, TextLink } from '../Reflections';
import { St, areasOf, modulesOf, useStories } from './store';
import { ModuleBoard } from './ModuleBoard';
import { Chip, PhotoOwner } from './Fields';
import { BackPill, Belong, Btn, Check, CoverPanel, CoverPicker, CoverWords, ExperienceTile, Label, LabeledInput, MoreButton, PickerChip, Quiet, SaveAsDiscovery, TileGrid, go, shortDate, usePhone, useRefSources } from './parts';

/** One Chapter: its cover and words, the modules the person chose, and the gentle rituals of closing and carrying forward. */
export function ChapterPage({ c, today, onBack, onOpenChapter, onOpenExperience }: { c: Chapter; today: string; onBack: () => void; onOpenChapter: (id: string) => void; onOpenExperience: (id: string) => void }) {
  const s = useStories(), compass = useCompass();
  const { theme } = useTheme();
  const phone = usePhone();
  const [dialog, setDialog] = useState<'details' | 'cover' | 'close' | 'carry' | null>(null);
  const [saving, setSaving] = useState<string | null>(null), [reflecting, setReflecting] = useState(false), [quick, setQuick] = useState('');
  const status = chapterStatus(c, today);
  const refs = useRefSources(today);
  const sources = { ...refs, mine: myMaterials(s.modules) };
  const areas = compass.areas.filter((a) => areasOf({ chapterId: c.id }).includes(a.id));
  const linked = s.chapterExperiences.filter((j) => j.a === c.id).sort((a, b) => a.position - b.position).map((j) => s.experiences.find((e) => e.id === j.b)).filter((e): e is NonNullable<typeof e> => !!e);
  const reflections = compass.reflections.filter((r) => r.chapterId === c.id);
  const remove = () => Alert.alert('Delete this chapter?', `“${c.title}” and its modules will be deleted. Its ${plural(linked.length, 'linked experience')} stay in My Experiences, and reflections keep their words. Archiving keeps everything instead.`,
    [{ text: 'Keep it', style: 'cancel' }, { text: 'Delete chapter', style: 'destructive', onPress: async () => { if (await St.removeChapter(c)) onBack(); } }]);
  const actions = () => [
    { label: 'Edit details', run: () => setDialog('details') },
    { label: c.isPrimary ? 'No longer my primary chapter' : 'Make my primary chapter', run: () => void St.makePrimary(c.isPrimary ? null : c) },
    { label: c.showOnDaily ? 'Hide from the Daily Edit' : 'Show on the Daily Edit', run: () => void St.saveChapter({ ...c, showOnDaily: !c.showOnDaily }) },
    status === 'completed' && c.closedAt ? { label: 'Reopen this chapter', run: () => void St.saveChapter({ ...c, closedAt: null }) } : { label: 'Close this chapter…', run: () => setDialog('close') },
    { label: 'Carry forward into a new chapter…', run: () => setDialog('carry') },
    { label: c.archivedAt ? 'Restore from the archive' : 'Archive', run: () => void St.saveChapter({ ...c, archivedAt: c.archivedAt ? null : new Date().toISOString(), isPrimary: c.archivedAt ? c.isPrimary : false }) },
    { label: 'Delete…', destructive: true, run: remove },
  ];
  const tools = <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
    <Btn icon="appearance" label="Cover" height={34} onPress={() => setDialog('cover')} /><Btn icon="edit" label="Details" height={34} onPress={() => setDialog('details')} /><MoreButton label="Chapter options" actions={actions} />
  </View>;
  const unlinkedExps = s.experiences.filter((e) => !linked.some((x) => x.id === e.id) && !e.archivedAt);
  return <PhotoOwner.Provider value={c.id}><View style={{ gap: 14 }}>
    <BackPill label="All chapters" onPress={onBack} />
    <View>
      <CoverPanel cover={c.cover} minHeight={phone ? 230 : 300} radius={22}>
        <CoverWords cover={c.cover} kicker={`${c.isPrimary ? 'Primary · ' : ''}${statusLabels[status]} chapter`} title={c.title} subtitle={c.subtitle} word={c.word && c.word !== c.title ? c.word : undefined} range={rangeLabel(c.startsOn, c.endsOn)} />
      </CoverPanel>
      {phone ? <View style={{ marginTop: 8 }}>{tools}</View> : <View style={{ position: 'absolute', top: 12, right: 12 }}>{tools}</View>}
    </View>
    {c.isPrimary || c.showOnDaily || areas.length || c.carriedFromTitle ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {c.isPrimary ? <Chip label="Primary chapter" ink={theme.c.secondary} /> : null}
      {c.showOnDaily ? <Chip label="On the Daily Edit" /> : null}
      {areas.map((a) => <Belong key={a.id} kind="Level 10 Life" label={a.label} dot={a.color} onPress={() => go(`/envision?view=aspirations&area=${a.id}`)} />)}
      {c.carriedFrom ? <TextLink label={`Carried forward from ${c.carriedFromTitle}`} onPress={() => onOpenChapter(c.carriedFrom!)} /> : c.carriedFromTitle ? <Quiet>Carried forward from {c.carriedFromTitle}</Quiet> : null}
    </View> : null}
    {c.meaning ? <Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, lineHeight: 28, color: theme.c.text }}>{c.meaning}</Text> : null}
    {c.closedAt ? <Closing c={c} onCarry={() => setDialog('carry')} /> : null}

    <ModuleBoard owner="chapter" ownerId={c.id} ownerLabel={c.title} sources={sources} addLabel="Add to chapter" onSaveDiscovery={setSaving}
      linked={(type) => (type === 'experiences' ? <View style={{ gap: 10 }}>
        {linked.length ? <TileGrid items={linked} itemKey={(e) => e.id} render={(e) => <>
          <ExperienceTile e={e} onOpen={() => onOpenExperience(e.id)} />
          <View style={{ alignSelf: 'flex-end' }}><TextLink label="Unlink" size={12} onPress={() => void St.unlinkChapter(c.id, e.id)} /></View>
        </>} /> : <Quiet>Moments from this season. Each stays its own record, wherever else it appears.</Quiet>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <View style={{ flexGrow: 1, flexBasis: 240, flexDirection: 'row', gap: 6 }}>
            <ItalicPlaceholderInput accessibilityLabel="New experience" maxLength={200} value={quick} onChangeText={setQuick} placeholder="A new experience…" placeholderTextColor={mixColor(theme.c.muted, 0.65)}
              onSubmitEditing={async () => { if (!quick.trim()) return; const e = await St.createExperience({ ...blankExperience(), title: quick.trim(), happenedOn: today }, { chapterId: c.id }); if (e) setQuick(''); }}
              style={{ fontFamily: fonts.ui, flex: 1, minHeight: 38, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 15 }} />
            <MuseButton label="Add" height={38} disabled={!quick.trim()} onPress={async () => { const e = await St.createExperience({ ...blankExperience(), title: quick.trim(), happenedOn: today }, { chapterId: c.id }); if (e) setQuick(''); }} />
          </View>
          {unlinkedExps.length ? <PickerChip label="＋ Link an existing experience" title="Link an experience" options={unlinkedExps.map((e) => ({ id: e.id, label: e.happenedOn ? `${e.title} · ${e.happenedOn}` : e.title }))} onSelect={(id) => void St.linkChapter(c.id, id)} /> : null}
        </View>
      </View> : type === 'reflections' ? <View style={{ gap: 10 }}>
        {reflecting ? <ReflectionComposer today={today} about={{ chapterId: c.id, chapterTitle: c.title }} onDone={() => setReflecting(false)} />
          : <View style={{ alignSelf: 'flex-start' }}><Btn icon="notes" label="Write a reflection" onPress={() => setReflecting(true)} /></View>}
        <ReflectionList today={today} items={reflections} onSaveDiscovery={setSaving} />
        {!reflections.length && !reflecting ? <Quiet>What am I noticing? What feels different from when I began? No schedule, no streaks.</Quiet> : null}
      </View> : null)} />

    <CoverPicker visible={dialog === 'cover'} cover={c.cover} title={c.title} ownerId={c.id} onClose={() => setDialog(null)} onSave={(cover) => St.saveChapter({ ...c, cover })} />
    <ChapterDetails c={c} visible={dialog === 'details'} onClose={() => setDialog(null)} />
    <CloseChapter c={c} today={today} visible={dialog === 'close'} onClose={() => setDialog(null)} onCarry={() => setDialog('carry')} />
    <CarryForward c={c} today={today} visible={dialog === 'carry'} onClose={() => setDialog(null)} onCreated={(id) => { setDialog(null); onOpenChapter(id); }} />
    <SaveAsDiscovery text={saving} origin={{ kind: 'chapter', id: c.id, label: c.title }} onClose={() => setSaving(null)} />
  </View></PhotoOwner.Provider>;
}

/** .muse-stories-closing: the closing reflections, read after a Chapter is closed. */
function Closing({ c, onCarry }: { c: Chapter; onCarry: () => void }) {
  const { theme } = useTheme();
  return <View style={{ gap: 10, padding: 14, borderRadius: 22, borderWidth: 1, borderColor: theme.c.border, backgroundColor: mixColor(theme.c.chart7, 0.06, theme.c.surface) }}>
    <Text variant="eyebrow">Closed {shortDate(c.closedAt!)}</Text>
    {closingPrompts.filter((p) => c.closing[p.key]).map((p) => <View key={p.key} style={{ gap: 2 }}><Label>{p.text}</Label><Text style={{ fontFamily: fonts.editorial, fontSize: 15, lineHeight: 24, color: theme.c.text }}>{c.closing[p.key]}</Text></View>)}
    {!Object.keys(c.closing).length ? <Quiet>Closed without words, which is a fine way to close.</Quiet> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}><Btn label="Carry something forward" onPress={onCarry} /><TextLink label="Reopen" onPress={() => void St.saveChapter({ ...c, closedAt: null })} /></View>
  </View>;
}

function ChapterDetails({ c, visible, onClose }: { c: Chapter; visible: boolean; onClose: () => void }) {
  const s = useStories(), compass = useCompass();
  const [d, setD] = useState(c), [areas, setAreas] = useState<string[]>([]);
  useEffect(() => { if (visible) { setD(c); setAreas(areasOf({ chapterId: c.id })); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  async function save() { if (!d.title.trim()) return; const saved = await St.saveChapter(d); if (!saved) return; await St.setAreasFor({ chapterId: c.id }, areas); if (d.isPrimary !== c.isPrimary) await St.makePrimary(d.isPrimary ? saved : null); onClose(); }
  return <Sheet visible={visible} title="Chapter details" onClose={onClose} onDone={() => void save()} doneDisabled={!d.title.trim() || s.saving}>
    <LabeledInput big label="Name" max={160} value={d.title} onChange={(title) => setD({ ...d, title })} />
    <LabeledInput label="Subtitle" optional max={200} value={d.subtitle} onChange={(subtitle) => setD({ ...d, subtitle })} />
    <LabeledInput label="Guiding word" optional max={60} value={d.word} onChange={(word) => setD({ ...d, word })} />
    <LabeledInput label="What this chapter means to me" optional multiline rows={4} max={4000} value={d.meaning} onChange={(meaning) => setD({ ...d, meaning })} />
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}><DateField label="Begins" optional value={d.startsOn ?? undefined} onChange={(v) => setD({ ...d, startsOn: v ?? null })} /></View>
      <View style={{ flex: 1 }}><DateField label="Ends · empty means open-ended" optional value={d.endsOn ?? undefined} onChange={(v) => setD({ ...d, endsOn: v && (!d.startsOn || v >= d.startsOn) ? v : null })} /></View>
    </View>
    <AreaPicker areas={compass.areas} value={areas} onChange={setAreas} />
    <Check label="My primary chapter (only one at a time)" value={d.isPrimary} onChange={(isPrimary) => setD({ ...d, isPrimary })} />
    <Check label="Show it on the Daily Edit, with its word and featured mantras" value={d.showOnDaily} onChange={(showOnDaily) => setD({ ...d, showOnDaily })} />
  </Sheet>;
}

/** Closing is optional and gentle: every prompt can be skipped, and the Chapter can be reopened any time. */
function CloseChapter({ c, today, visible, onClose, onCarry }: { c: Chapter; today: string; visible: boolean; onClose: () => void; onCarry: () => void }) {
  const s = useStories();
  const { theme } = useTheme();
  const [answers, setAnswers] = useState<ClosingAnswers>(c.closing), [setEnd, setSetEnd] = useState(!c.endsOn), [done, setDone] = useState(false);
  useEffect(() => { if (visible) { setAnswers(c.closing); setSetEnd(!c.endsOn); setDone(false); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  async function close() { const saved = await St.saveChapter({ ...c, closing: answers, closedAt: new Date().toISOString(), endsOn: c.endsOn ?? (setEnd ? (c.startsOn && c.startsOn > today ? c.startsOn : today) : null), isPrimary: false }); if (saved) setDone(true); }
  return <Sheet visible={visible} title={`Closing “${c.title}”`} onClose={onClose} doneLabel={done ? 'Done' : 'Close chapter'} doneDisabled={!done && s.saving} onDone={() => (done ? onClose() : void close())}>
    {done ? <>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 25, color: theme.c.text }}>Closed and kept, exactly as it was. You can reopen it whenever you like.</Text>
      <View style={{ alignSelf: 'flex-start' }}><Btn label="Carry something forward" onPress={onCarry} /></View>
    </> : <>
      <Quiet>Answer any, all or none. Everything in the chapter stays exactly as it is.</Quiet>
      {closingPrompts.map((p) => <LabeledInput key={p.key} label={p.text} multiline rows={2} max={6000} value={answers[p.key] ?? ''} onChange={(v) => setAnswers({ ...answers, [p.key]: v || undefined })} />)}
      {!c.endsOn ? <Check label="Mark today as its last day" value={setEnd} onChange={setSetEnd} /> : null}
    </>}
  </Sheet>;
}

/** Carry Forward: choose words, mantras, intentions and discoveries to begin a new Chapter with, keeping where each came from. */
function CarryForward({ c, today, visible, onClose, onCreated }: { c: Chapter; today: string; visible: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const s = useStories();
  const mods = modulesOf(s, 'chapter', c.id).filter((m) => ['words', 'mantras', 'intentions', 'discoveries'].includes(m.type));
  const choices = mods.flatMap((m) => (m.type === 'discoveries' ? (m.content.refs ?? []).map((r) => ({ key: `${m.id}:${r.id}`, m, label: r.label, ref: r as Ref | undefined, itemId: undefined as string | undefined }))
    : (m.content.items ?? []).filter((i) => itemHeadline(m.type, i)).map((i) => ({ key: `${m.id}:${i.id}`, m, label: itemHeadline(m.type, i), ref: undefined, itemId: i.id }))));
  const [picked, setPicked] = useState<Set<string>>(new Set()), [name, setName] = useState('');
  useEffect(() => { if (visible) { setPicked(new Set()); setName(''); } }, [visible]);
  const kind = (t: string) => (t === 'words' ? 'Guiding word' : t === 'mantras' ? 'Mantra' : t === 'intentions' ? 'Intention' : 'Discovery');
  async function go2() {
    const t = name.trim(); if (!t) return;
    const next = await St.saveChapter({ ...blankChapter(), title: t, startsOn: today, carriedFrom: c.id, carriedFromTitle: c.title });
    if (!next) return;
    let pos = 0;
    for (const m of mods) {
      const chosen = choices.filter((x) => x.m.id === m.id && picked.has(x.key)); if (!chosen.length) continue;
      const content = m.type === 'discoveries' ? { refs: chosen.map((x) => x.ref!) } : copyContent(m.type, { items: (m.content.items ?? []).filter((i) => chosen.some((x) => x.itemId === i.id)) }, { id: c.id, label: c.title });
      await St.saveModule({ id: crypto.randomUUID(), owner: { kind: 'chapter', id: next.id }, type: m.type, position: pos++, title: m.title, collapsed: false, content, revision: 0, updatedAt: '' });
    }
    onCreated(next.id);
  }
  return <Sheet visible={visible} title="Carry forward" onClose={onClose} doneLabel="Begin" doneDisabled={!name.trim() || s.saving} onDone={() => void go2()}>
    <Quiet>Begin a new chapter with a few things from “{c.title}”. They’re copied with a note of where they came from; this chapter keeps its own.</Quiet>
    <LabeledInput big label="New chapter name" autoFocus max={160} value={name} onChange={setName} placeholder="The Next Season" />
    {choices.length ? <View style={{ gap: 2 }}><Label>Bring along</Label>{choices.map((x) => <Check key={x.key} label={`${kind(x.m.type)} · ${x.label}`} value={picked.has(x.key)} onChange={(on) => setPicked((p) => { const n = new Set(p); if (on) n.add(x.key); else n.delete(x.key); return n; })} />)}</View>
      : <Quiet>This chapter has no guiding words, mantras, intentions or discoveries yet. You can still begin the next one.</Quiet>}
  </Sheet>;
}
