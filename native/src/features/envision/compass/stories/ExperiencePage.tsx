import React, { useEffect, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { projectEvents } from '@/lib/planner-occurrences';
import { canonicalTag, cleanTags, knownTags, myMaterials, type EventRef, type Experience } from '@/lib/inner-compass/stories';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { DateField } from '@native/components/DateField';
import { Segmented } from '@native/components/Controls';
import { MuseButton } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { stores, useModule } from '@native/data/stores';
import { BucketPhoto } from '../../BucketList';
import { CoverArt } from '../../CoverArt';
import { useCompass } from '../store';
import { AreaPicker, TagInput } from '../parts';
import { ReflectionComposer, ReflectionList, TextLink } from '../Reflections';
import { St, areasOf, useStories } from './store';
import { ModuleBoard } from './ModuleBoard';
import { Gallery, ImagesInput, PhotoOwner } from './Fields';
import { BackPill, Belong, Btn, CoverPicker, Label, LabeledInput, MoreButton, Panel, PickerChip, Quiet, SaveAsDiscovery, Scroll, Subhead, Tag, XButton, go, shortDate, usePhone, useRefSources } from './parts';
import { useAddPhotos } from '@native/features/private-images/useAddPhotos';

const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** One Experience: the single authoritative record, wherever it appears. Simple by default, rich when you want it. */
export function ExperiencePage({ e, today, onBack, onOpenChapter, onOpenCollection }: { e: Experience; today: string; onBack: () => void; onOpenChapter: (id: string) => void; onOpenCollection: (id: string) => void }) {
  const s = useStories(), compass = useCompass();
  const { theme } = useTheme();
  const phone = usePhone();
  const [dialog, setDialog] = useState<'details' | 'cover' | null>(null);
  const [reflecting, setReflecting] = useState(false), [order, setOrder] = useState<'newest' | 'oldest'>('oldest'), [saving, setSaving] = useState<string | null>(null);
  const refs = useRefSources(today), sources = { ...refs, mine: myMaterials(s.modules) };
  const chapters = s.chapterExperiences.filter((j) => j.b === e.id).map((j) => s.chapters.find((c) => c.id === j.a)).filter((c): c is NonNullable<typeof c> => !!c);
  const collections = s.collectionExperiences.filter((j) => j.b === e.id).map((j) => s.collections.find((c) => c.id === j.a)).filter((c): c is NonNullable<typeof c> => !!c);
  const areas = compass.areas.filter((a) => areasOf({ experienceId: e.id }).includes(a.id));
  const reflections = compass.reflections.filter((r) => r.experienceId === e.id);
  const discoveries = compass.discoveries.filter((d) => d.source?.kind === 'experience' && d.source.id === e.id);
  const hero = e.cover.image ?? e.photos[0];
  const remove = () => Alert.alert('Delete this experience?', `“${e.title}” and its modules and photos will be deleted, and it will leave ${chapters.length + collections.length ? 'the chapters and collections it belongs to' : 'My Experiences'}. Those chapters and collections stay. Reflections keep their words.`,
    [{ text: 'Keep it', style: 'cancel' }, { text: 'Delete experience', style: 'destructive', onPress: async () => { if (await St.removeExperience(e)) onBack(); } }]);
  const art = <View style={{ minHeight: phone ? 200 : 260, flex: phone ? undefined : 1, borderRadius: 18, overflow: 'hidden' }}>
    {hero ? <BucketPhoto image={hero} full style={{ position: 'absolute', inset: 0 }} /> : <CoverArt cover={e.cover} style={{ position: 'absolute', inset: 0 }} />}
  </View>;
  const copy = <View style={{ flex: phone ? undefined : 1.1, gap: 10, justifyContent: 'center', padding: phone ? 4 : 12 }}>
    <Text variant="eyebrow">Experience{e.happenedOn ? ` · ${shortDate(e.happenedOn)}` : ''}</Text>
    <Text style={{ fontFamily: fonts.display, fontSize: 29, lineHeight: 31, letterSpacing: -0.4, color: theme.c.text }}>{e.title}</Text>
    {e.location || e.people || e.theme ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 }}>
      {([['Theme', e.theme], ['Where', e.location], ['With', e.people]] as const).filter(([, v]) => v).map(([k, v]) => <View key={k} style={{ gap: 2 }}><Label>{k}</Label><Text style={{ fontSize: 14.5, color: theme.c.text }}>{v}</Text></View>)}
    </View> : null}
    {e.description ? <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 27, color: theme.c.text }}>{e.description}</Text> : null}
    {e.tags.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 2 }}>{e.tags.map((t) => <Tag key={t} t={t} />)}</View> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <Btn primary icon="edit" label="Details" onPress={() => setDialog('details')} />
      {e.photos.length === 0 ? <AddPhotos e={e} /> : null}
      <Btn icon="appearance" label="Cover" onPress={() => setDialog('cover')} />
      <MoreButton label="Experience options" size={38} actions={() => [
        { label: e.archivedAt ? 'Restore from the archive' : 'Archive', run: () => void St.saveExperience({ ...e, archivedAt: e.archivedAt ? null : new Date().toISOString() }) },
        { label: 'Delete…', destructive: true, run: remove },
      ]} />
    </View>
  </View>;
  return <PhotoOwner.Provider value={e.id}><View style={{ gap: 14 }}>
    <BackPill label="All experiences" onPress={onBack} />
    <Panel pad={10}>{phone ? <>{art}{copy}</> : <View style={{ flexDirection: 'row', gap: 22, alignItems: 'stretch' }}>{art}{copy}</View>}</Panel>

    <View accessibilityLabel="Where this experience appears" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {chapters.map((c) => <Belong key={c.id} kind="Chapter" label={c.title} onPress={() => onOpenChapter(c.id)} />)}
      {collections.map((c) => <Belong key={c.id} kind="Collection" label={c.name} onPress={() => onOpenCollection(c.id)} />)}
      {areas.map((a) => <Belong key={a.id} kind="Level 10 Life" label={a.label} dot={a.color} onPress={() => go('/envision?view=aspirations')} />)}
      {e.event ? <Belong kind="Agenda" label={`${e.event.title} · ${shortDate(e.event.date)}`} onPress={() => go(`/planner?view=agenda&date=${e.event!.date}`)} /> : null}
      {discoveries.map((d) => <Belong key={d.id} kind="Discovery" label={d.title} onPress={() => go(`/envision?view=inner-compass&d=${d.id}`)} />)}
      {!chapters.length && !collections.length && !areas.length && !e.event ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><Quiet>Standing on its own.</Quiet><TextLink label="Add it to a chapter or collection" onPress={() => setDialog('details')} /></View> : null}
    </View>

    {e.photos.length ? <ExperiencePhotos e={e} /> : null}

    <ModuleBoard owner="experience" ownerId={e.id} ownerLabel={e.title} sources={sources} addLabel="Add to experience" onSaveDiscovery={setSaving} linked={() => null} />

    <Panel gap={10}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <Subhead>Reflections over time</Subhead>
        {reflections.length > 1 ? <Segmented value={order} onChange={setOrder} options={[{ value: 'oldest', label: 'Oldest first' }, { value: 'newest', label: 'Newest first' }]} /> : null}
      </View>
      <Quiet>Come back whenever it means something new. Earlier reflections stay exactly as written.</Quiet>
      {reflecting ? <ReflectionComposer today={today} about={{ experienceId: e.id, experienceTitle: e.title }} onDone={() => setReflecting(false)} />
        : <View style={{ alignSelf: 'flex-start' }}><Btn icon="notes" label={reflections.length ? 'Add a later reflection' : 'Reflect on this'} onPress={() => setReflecting(true)} /></View>}
      <ReflectionList today={today} items={reflections} order={order} onSaveDiscovery={setSaving} />
    </Panel>

    <ExperienceDetails e={e} today={today} visible={dialog === 'details'} onClose={() => setDialog(null)} />
    <CoverPicker visible={dialog === 'cover'} cover={e.cover} title={e.title} ownerId={e.id} onClose={() => setDialog(null)} onSave={(cover) => St.saveExperience({ ...e, cover })} />
    <SaveAsDiscovery text={saving} origin={{ kind: 'experience', id: e.id, label: e.title }} onClose={() => setSaving(null)} />
  </View></PhotoOwner.Provider>;
}
/** The Experience's photos: a gallery to look at; Manage photos removes and captions them (saves a moment after typing). */
function ExperiencePhotos({ e }: { e: Experience }) {
  const [managing, setManaging] = useState(false), [draft, setDraft] = useState(e.photos);
  const changed = JSON.stringify(draft) !== JSON.stringify(e.photos);
  useEffect(() => { if (!managing || !changed) return; const t = setTimeout(() => void St.saveExperience({ ...e, photos: draft }), 700); return () => clearTimeout(t); }, [managing, changed, draft, e]);
  return <Panel gap={10}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Subhead>Photos</Subhead>
      <TextLink label={managing ? 'Done' : 'Manage photos'} onPress={() => { if (managing && changed) void St.saveExperience({ ...e, photos: draft }); else setDraft(e.photos); setManaging(!managing); }} /></View>
    {managing ? <ImagesInput images={draft} max={24} label="Add photos" captions onChange={setDraft} /> : <Gallery images={e.photos} />}
  </Panel>;
}

/** The first photos: a quiet button in the header until there are some, then a gallery of its own (web AddPhotos). */
function AddPhotos({ e }: { e: Experience }) {
  const { busy, pick } = useAddPhotos(e.id);
  return <Btn icon="plus" label={busy ? 'Adding…' : 'Photos'} disabled={busy} onPress={() => void pick(24).then((photos) => { if (photos.length) void St.saveExperience({ ...e, photos }); })} />;
}

function ExperienceDetails({ e, today, visible, onClose }: { e: Experience; today: string; visible: boolean; onClose: () => void }) {
  const s = useStories(), compass = useCompass();
  const { theme } = useTheme();
  const [view] = useModule(stores.planner);
  const [d, setD] = useState(e), [areas, setAreas] = useState<string[]>([]);
  const chaptersBefore = s.chapterExperiences.filter((j) => j.b === e.id).map((j) => j.a), collectionsBefore = s.collectionExperiences.filter((j) => j.b === e.id).map((j) => j.a);
  const [chapters, setChapters] = useState(chaptersBefore), [collections, setCollections] = useState(collectionsBefore);
  useEffect(() => { if (visible) { setD(e); setAreas(areasOf({ experienceId: e.id })); setChapters(chaptersBefore); setCollections(collectionsBefore); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const known = knownTags(s.experiences).map((t) => t.tag);
  const suggestions = known.filter((t) => !d.tags.some((x) => x.toLowerCase() === t.toLowerCase())).slice(0, 10);
  const events = useMemo(() => projectEvents(view.state.events, view.state.eventExceptions, addDays(today, -180), addDays(today, 60)).filter((x) => x.status !== 'canceled')
    .sort((a, b) => (b.occurrenceDate ?? b.date).localeCompare(a.occurrenceDate ?? a.date)).slice(0, 300), [view.state.events, view.state.eventExceptions, today]);
  async function save() {
    if (!d.title.trim()) return;
    const saved = await St.saveExperience({ ...d, tags: cleanTags(d.tags.map((t) => canonicalTag(t, known))) }); if (!saved) return;
    await St.setAreasFor({ experienceId: e.id }, areas);
    for (const c of chapters.filter((x) => !chaptersBefore.includes(x))) await St.linkChapter(c, e.id);
    for (const c of chaptersBefore.filter((x) => !chapters.includes(x))) await St.unlinkChapter(c, e.id);
    for (const c of collections.filter((x) => !collectionsBefore.includes(x))) await St.linkCollection(c, e.id);
    for (const c of collectionsBefore.filter((x) => !collections.includes(x))) await St.unlinkCollection(c, e.id);
    onClose();
  }
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  return <Sheet visible={visible} title="Experience details" onClose={onClose} onDone={() => void save()} doneDisabled={!d.title.trim() || s.saving}>
    <LabeledInput big label="Title" max={200} value={d.title} onChange={(title) => setD({ ...d, title })} />
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
      <View style={{ flex: 1 }}><DateField label="Date · optional" optional value={d.happenedOn ?? undefined} onChange={(v) => setD({ ...d, happenedOn: v ?? null })} /></View>
      <View style={{ flex: 1 }}><LabeledInput label="Theme" optional max={80} value={d.theme} onChange={(theme2) => setD({ ...d, theme: theme2 })} placeholder="Prosperity" /></View>
    </View>
    <LabeledInput label="What happened, or what it meant" optional multiline rows={4} max={8000} value={d.description} onChange={(description) => setD({ ...d, description })} />
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}><LabeledInput label="Where" optional max={200} value={d.location} onChange={(location) => setD({ ...d, location })} /></View>
      <View style={{ flex: 1 }}><LabeledInput label="With" optional max={500} value={d.people} onChange={(people) => setD({ ...d, people })} /></View>
    </View>
    <TagInput tags={d.tags} onChange={(tags) => setD({ ...d, tags })} />
    {suggestions.length ? <Scroll>{suggestions.map((t) => <MuseButton key={t} label={`#${t}`} height={30} onPress={() => setD({ ...d, tags: cleanTags([...d.tags, t]) })} />)}</Scroll> : null}
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 14, color: theme.c.text }}>From your Agenda<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></Text>
      {d.event ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ fontSize: 14, color: theme.c.text }}>{d.event.title} · {shortDate(d.event.date)}</Text><XButton label="Remove the Agenda link" onPress={() => setD({ ...d, event: null })} /></View>
        : events.length ? <View style={{ alignSelf: 'flex-start' }}><PickerChip label="Link an event…" icon="calendar" title="Link an Agenda event" options={events.map((x) => ({ id: `${x.seriesId ?? x.id}|${x.occurrenceDate ?? x.date}`, label: `${shortDate(x.occurrenceDate ?? x.date)} · ${x.title}` }))}
          onSelect={(id) => { const [sid, date] = id.split('|'), ev = events.find((x) => (x.seriesId ?? x.id) === sid && (x.occurrenceDate ?? x.date) === date); if (ev) setD({ ...d, event: { id: sid, date, title: ev.title } as EventRef, happenedOn: d.happenedOn ?? date }); }} /></View>
        : <Quiet>No Agenda events nearby. A recurring gathering’s occurrences appear here; nothing is created for future dates.</Quiet>}
    </View>
    {s.chapters.length ? <View style={{ gap: 6 }}><Text style={{ fontSize: 14, color: theme.c.text }}>Chapters<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></Text>
      <Scroll>{s.chapters.filter((c) => !c.archivedAt || chapters.includes(c.id)).map((c) => <MuseButton key={c.id} label={c.title} height={34} selected={chapters.includes(c.id)} onPress={() => setChapters(toggle(chapters, c.id))} />)}</Scroll></View> : null}
    {s.collections.length ? <View style={{ gap: 6 }}><Text style={{ fontSize: 14, color: theme.c.text }}>Collections<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></Text>
      <Scroll>{s.collections.map((c) => <MuseButton key={c.id} label={c.name} height={34} selected={collections.includes(c.id)} onPress={() => setCollections(toggle(collections, c.id))} />)}</Scroll></View> : null}
    <AreaPicker areas={compass.areas} value={areas} onChange={setAreas} />
  </Sheet>;
}
