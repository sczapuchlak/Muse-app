import React, { useEffect, useMemo, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { blankCollection, blankExperience, knownTags, matchesText, sortExperiences, type Collection, type Experience } from '@/lib/inner-compass/stories';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { tap } from '@native/components/Controls';
import { ChoiceMenu, MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { MenuButton } from '@native/features/books/Library';
import { BucketPhoto } from '../../BucketList';
import { CoverArt } from '../../CoverArt';
import { useCompass } from '../store';
import { Kicker, SearchPill, plural } from '../parts';
import { TextLink } from '../Reflections';
import { St, useStories } from './store';
import { BackPill, Btn, CoverPanel, CoverPicker, CoverWords, ExperienceTile, LabeledInput, Panel, PickerChip, PickerSheet, Quiet, Subhead, TileGrid, usePhone } from './parts';

type Sort = 'recent' | 'oldest' | 'alpha' | 'added';
const sorts: { id: Sort; label: string }[] = [{ id: 'recent', label: 'Most recent' }, { id: 'oldest', label: 'Oldest first' }, { id: 'added', label: 'Recently added' }, { id: 'alpha', label: 'A–Z' }];

/** My Experiences: one hero with a quick capture, then the archive (collections, search, filters, every keepsake). */
export function Experiences({ today, collectionId, initialArea = null, onOpen, onCollection }: { today: string; collectionId: string | null; initialArea?: string | null; onOpen: (id: string) => void; onCollection: (id: string | null) => void }) {
  const s = useStories(), compass = useCompass();
  const { theme } = useTheme();
  const phone = usePhone();
  const [query, setQuery] = useState(''), [tag, setTag] = useState<string | null>(null), [chapter, setChapter] = useState<string | null>(null), [area, setArea] = useState<string | null>(initialArea);
  const [sort, setSort] = useState<Sort>('recent'), [archived, setArchived] = useState(false), [title, setTitle] = useState(''), [date, setDate] = useState(today), [added, setAdded] = useState<Experience | null>(null);
  const [newCollection, setNewCollection] = useState(false), [filtering, setFiltering] = useState(false);
  const collection = collectionId ? s.collections.find((c) => c.id === collectionId) : undefined;
  const tags = useMemo(() => knownTags(s.experiences), [s.experiences]);
  const list = useMemo(() => {
    let l = s.experiences.filter((e) => (archived ? !!e.archivedAt : !e.archivedAt));
    if (collection) l = l.filter((e) => s.collectionExperiences.some((j) => j.a === collection.id && j.b === e.id));
    if (tag) l = l.filter((e) => e.tags.some((t) => t.toLowerCase() === tag.toLowerCase()));
    if (chapter) l = l.filter((e) => s.chapterExperiences.some((j) => j.a === chapter && j.b === e.id));
    if (area) l = l.filter((e) => s.areas.some((a) => a.experienceId === e.id && a.areaId === area));
    if (query.trim()) l = l.filter((e) => matchesText(query, e.title, e.description, e.location, e.people, e.theme, ...e.tags));
    if (collection?.sort === 'manual') { const pos = new Map(s.collectionExperiences.filter((j) => j.a === collection.id).map((j) => [j.b, j.position])); return [...l].sort((a, b) => (pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0)); }
    return sortExperiences(l, sort);
  }, [s.experiences, s.collectionExperiences, s.chapterExperiences, s.areas, collection, tag, chapter, area, query, sort, archived]);
  const filterCount = [tag, chapter, area].filter(Boolean).length;
  async function quickAdd() { const t = title.trim(); if (!t) return; const e = await St.createExperience({ ...blankExperience(), title: t, happenedOn: date || null }, collection ? { collectionId: collection.id } : {}); if (e) { setAdded(e); setTitle(''); } }
  if (!s.loaded) return <Quiet>Opening your story…</Quiet>;
  if (collectionId && !collection) return <Quiet>That collection is no longer here. <Text accessibilityRole="button" onPress={() => onCollection(null)} style={{ color: theme.c.link, fontFamily: fonts.uiSemibold }}>All experiences</Text></Quiet>;

  const capture = <View style={{ gap: 8, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
    <ItalicPlaceholderInput accessibilityLabel="What happened?" maxLength={200} value={title} onChangeText={setTitle} onSubmitEditing={() => void quickAdd()} returnKeyType="done" placeholder={collection ? `Add to ${collection.name}…` : 'What happened? A title is enough.'} placeholderTextColor={mixColor(theme.c.muted, 0.65)}
      style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontFamily: fonts.ui, fontSize: 16.3 }} />
    {/* .muse-stories-capture: the date beside Keep it (44px), its label read aloud only. */}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1, minHeight: 45, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl }}><DateField hideLabel label="When" value={date || undefined} onChange={(d) => setDate(d ?? '')} /></View>
      <MuseButton primary height={44} disabled={!title.trim() || s.saving} onPress={() => void quickAdd()} accessibilityLabel="Keep it"><Icon name="sparkle" size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: theme.c.onAccent }}>Keep it</Text></MuseButton>
    </View>
    {added ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, lineHeight: 19, color: theme.c.muted }}>Kept “{added.title}”. <Text accessibilityRole="button" onPress={() => onOpen(added.id)} style={{ color: theme.c.link, fontFamily: fonts.uiSemibold }}>Add words, materials and more</Text></Text> : null}
  </View>;
  const recent = sortExperiences(s.experiences.filter((e) => !e.archivedAt), 'recent').slice(0, 3);
  const heroWash = `radial-gradient(70% 100% at 100% 0%, ${mixColor(theme.c.chart3, 0.16)}, transparent 60%), radial-gradient(60% 80% at 0% 100%, ${mixColor(theme.c.chart5, 0.1)}, transparent 60%)`;
  const heroCopy = <View style={{ flex: phone ? undefined : 1.2, gap: 10 }}>
    <Kicker>My Experiences</Kicker>
    <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: theme.c.text }}>The moments that shape my story</Text>
    <Text style={{ fontSize: 14.5, lineHeight: 22, color: theme.c.muted }}>A conversation, a workshop, a gathering, a first time, an ordinary afternoon worth keeping. Each is one record, wherever it appears.</Text>
    {capture}
  </View>;
  const filterOptions = [...tags.map((t) => ({ id: `t:${t.tag}`, label: `${tag === t.tag ? '✓ ' : ''}#${t.tag} · ${t.count}` })), ...s.chapters.filter((c) => !c.archivedAt).map((c) => ({ id: `c:${c.id}`, label: `${chapter === c.id ? '✓ ' : ''}Chapter · ${c.title}` })), ...compass.areas.map((a) => ({ id: `a:${a.id}`, label: `${area === a.id ? '✓ ' : ''}Life Atlas · ${a.label}` })),
    ...(filterCount ? [{ id: 'clear', label: 'Clear filters' }] : [])];
  return <View style={{ gap: 14 }}>
    {collection ? <CollectionHeader c={collection} count={list.length} onBack={() => onCollection(null)}>{capture}</CollectionHeader>
      : <Panel wash={heroWash} pad={phone ? 16 : 26} gap={phone ? 6 : 16}>{phone ? <><Keepsakes recent={recent} phone />{heroCopy}</> : <View style={{ flexDirection: 'row', gap: 28, alignItems: 'center' }}>{heroCopy}<View style={{ flex: 0.8 }}><Keepsakes recent={recent} /></View></View>}</Panel>}

    <Panel gap={14}>
      {!collection ? <View style={{ gap: 10, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: theme.c.border }}>
        <View style={{ gap: 2 }}><Subhead>Collections</Subhead>{s.collections.length ? <Quiet>Groups of experiences around an interest. Not chapters; they run across many.</Quiet> : null}</View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
          {s.collections.map((c) => { const n = s.collectionExperiences.filter((j) => j.a === c.id).length; return <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.name}, ${plural(n, 'experience')}`} onPress={() => { tap(); onCollection(c.id); }} style={({ pressed }) => ({ width: 170, gap: 6, transform: [{ translateY: pressed ? -2 : 0 }] })}>
            <CoverArt cover={c.cover} radius={14} style={{ aspectRatio: 16 / 9, justifyContent: 'flex-end', padding: 12, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 8 } }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 17, lineHeight: 19, color: c.cover.preset === 'dawn' ? '#3a1f2b' : c.cover.preset === 'bloom' && !c.cover.image ? '#3d1630' : '#fdf8ee' }}>{c.name}</Text>
            </CoverArt>
            <Text style={{ paddingLeft: 4, fontSize: 12, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{plural(n, 'experience')}</Text>
          </Pressable>; })}
          <Pressable accessibilityRole="button" accessibilityLabel="New collection" onPress={() => { tap(); setNewCollection(true); }}
            style={{ width: s.collections.length ? 170 : 260, aspectRatio: s.collections.length ? 16 / 9 : undefined, minHeight: 88, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 10, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
            <Icon name="plus" size={16} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: theme.c.text }}>New collection</Text>
            {!s.collections.length ? <Text style={{ textAlign: 'center', fontSize: 11.5, lineHeight: 15, color: theme.c.muted }}>Coven Chronicles, Creative Adventures, My Year of Firsts…</Text> : null}
          </Pressable>
        </ScrollView>
      </View> : null}

      <Subhead count={list.length}>{collection ? 'In this collection' : 'Every experience'}</Subhead>
      {/* .muse-compass-toolbar on a phone: search across the row, then the Filter and Sort chips (MuseChoiceMenu variant="chip"). */}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row' }}><SearchPill label="Search experiences" value={query} onChange={setQuery} placeholder="Search titles, places, people, tags" count={query ? list.length : undefined} /></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <MuseButton selected={filterCount > 0} onPress={() => setFiltering(true)} accessibilityLabel="Filter experiences" style={{ borderRadius: 999, backgroundColor: theme.c.surfaceControl }}>
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.68, color: filterCount ? theme.c.selectedText : theme.c.text }}>{filterCount ? `Filter · ${filterCount}` : 'Filter'}</Text><Icon name="chevron" size={14} color={theme.c.muted} />
          </MuseButton>
          {collection?.sort !== 'manual' ? <ChoiceMenu chip label="Sort experiences" value={sort} options={sorts} onSelect={setSort} /> : null}
          {s.experiences.some((e) => e.archivedAt) || archived ? <MuseButton height={38} selected={archived} onPress={() => setArchived((a) => !a)} accessibilityLabel={archived ? 'Back to current' : 'Archived'}><Icon name="archive" size={14} color={archived ? theme.c.selectedText : theme.c.text} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: archived ? theme.c.selectedText : theme.c.text }}>{archived ? 'Back to current' : 'Archived'}</Text></MuseButton> : null}
        </View>
      </View>
      <PickerSheet visible={filtering} title="Filter experiences" options={filterOptions} onClose={() => setFiltering(false)} empty="Tags, chapters and Life Atlas areas appear here as you use them."
        onSelect={(id) => { if (id === 'clear') { setTag(null); setChapter(null); setArea(null); return; } const [k, v] = [id.slice(0, 1), id.slice(2)]; if (k === 't') setTag((x) => (x === v ? null : v)); else if (k === 'c') setChapter((x) => (x === v ? null : v)); else setArea((x) => (x === v ? null : v)); }} />

      {list.length ? <TileGrid items={list} itemKey={(e) => e.id} render={(e, i) => <>
        <ExperienceTile e={e} onOpen={() => onOpen(e.id)} />
        {collection?.sort === 'manual' ? <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 4 }}>
          <OrderButton label={`Move ${e.title} earlier`} glyph="↑" disabled={i === 0} onPress={() => { const ids = list.map((x) => x.id); [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; void St.orderCollection(collection.id, ids); }} />
          <OrderButton label={`Move ${e.title} later`} glyph="↓" disabled={i === list.length - 1} onPress={() => { const ids = list.map((x) => x.id); [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; void St.orderCollection(collection.id, ids); }} />
        </View> : null}
      </>} /> : <View style={{ flexDirection: 'row', alignItems: phone ? 'flex-start' : 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 16, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
        <Svg width={64} height={48} viewBox="0 0 64 48"><Rect x={8} y={8} width={26} height={32} rx={3} fill={theme.c.surface} stroke={mixColor(theme.c.secondary, 0.55, theme.c.border)} /><Rect x={22} y={4} width={26} height={32} rx={3} fill={theme.c.surface} stroke={mixColor(theme.c.secondary, 0.55, theme.c.border)} />
          <Path d="M41 16C41.6 21.4 42.6 22.4 48 23C42.6 23.6 41.6 24.6 41 30C40.4 24.6 39.4 23.6 34 23C39.4 22.4 40.4 21.4 41 16Z" fill={theme.c.secondary} /></Svg>
        <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 22, color: theme.c.text }}>{query || filterCount ? 'Nothing matches' : collection ? 'An empty collection, ready' : 'Your first experience can be a single line'}</Text>
          <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }}>{query || filterCount ? 'Try another word, or clear the filters.' : 'Type it above and press Keep it. Photos, words, materials or a reflection can come whenever you like.'}</Text></View>
      </View>}
      {collection ? <AddExisting collection={collection} /> : null}
    </Panel>
    <NewCollection visible={newCollection} onClose={() => setNewCollection(false)} onCreated={(id) => { setNewCollection(false); onCollection(id); }} />
  </View>;
}
function OrderButton({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tap(); onPress(); }} style={{ width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, opacity: disabled ? 0.35 : 1 }}><Text style={{ color: theme.c.text }}>{glyph}</Text></Pressable>;
}

/** The latest keepsakes as a small stack of prints: their photos or atmospheres (Keepsakes). Decorative. */
function Keepsakes({ recent, phone }: { recent: Experience[]; phone?: boolean }) {
  const { theme } = useTheme();
  const w = phone ? 92 : 138;
  const spots = phone ? [{ top: '8%', left: '4%', r: '-7deg' }, { top: '2%', left: '36%', r: '4deg' }, { top: '12%', left: '66%', r: '-2deg' }] : [{ top: '4%', left: '4%', r: '-7deg' }, { top: '18%', left: '36%', r: '4deg' }, { top: '42%', left: '10%', r: '-2deg' }];
  const prints = recent.length ? recent : [null, null, null];
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: phone ? 150 : 230, width: '100%', maxWidth: phone ? 320 : 380, alignSelf: 'center' }}>
    {prints.map((e, i) => <View key={e?.id ?? i} style={{ position: 'absolute', top: spots[i].top as `${number}%`, left: spots[i].left as `${number}%`, zIndex: i === 1 ? 2 : i === 2 ? 1 : 0, width: w, gap: 6, padding: phone ? 6 : 8, paddingBottom: phone ? 8 : 10, borderRadius: 4, backgroundColor: '#fbf8f2', transform: [{ rotate: spots[i].r }], shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 12 } }}>
      <View style={{ position: 'absolute', top: -8, left: w * 0.27, width: w * 0.46, height: 16, transform: [{ rotate: '-3deg' }], backgroundColor: mixColor(theme.c.secondary, 0.45, '#ffffff'), opacity: 0.85 }} />
      <View style={{ aspectRatio: 1, overflow: 'hidden', backgroundColor: '#e9e3d8' }}>
        {e ? ((e.cover.image ?? e.photos[0]) ? <BucketPhoto image={(e.cover.image ?? e.photos[0])!} style={{ flex: 1 }} /> : <CoverArt cover={e.cover} style={{ flex: 1 }} />) : <CoverArt cover={{ preset: (['bloom', 'atlas', 'dawn'] as const)[i] }} style={{ flex: 1 }} />}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: fonts.editorialItalic, fontSize: phone ? 11 : 13, color: '#3a3040' }}>{e ? e.title : ['A first time', 'A long conversation', 'An ordinary afternoon'][i]}</Text>
    </View>)}
  </View>;
}

function CollectionHeader({ c, count, onBack, children }: { c: Collection; count: number; onBack: () => void; children?: React.ReactNode }) {
  const { theme } = useTheme();
  const [edit, setEdit] = useState<'details' | 'cover' | null>(null), [d, setD] = useState(c);
  useEffect(() => { if (edit === 'details') setD(c); }, [edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const remove = () => Alert.alert('Delete this collection?', `“${c.name}” will be removed. Its ${plural(count, 'experience')} stay in My Experiences, untouched.`, [{ text: 'Keep it', style: 'cancel' }, { text: 'Delete collection', style: 'destructive', onPress: async () => { if (await St.removeCollection(c.id)) onBack(); } }]);
  return <Panel>
    <BackPill label="All experiences" onPress={onBack} />
    <CoverPanel cover={c.cover} minHeight={170} radius={16}><CoverWords size="md" cover={c.cover} kicker={`Collection · ${plural(count, 'experience')}`} title={c.name} subtitle={c.description || undefined} /></CoverPanel>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <Btn icon="edit" label="Details" onPress={() => setEdit('details')} /><Btn icon="appearance" label="Cover" onPress={() => setEdit('cover')} />
      <TextLink icon="trash" label="Delete collection…" danger onPress={remove} />
    </View>
    {children}
    <CoverPicker visible={edit === 'cover'} cover={c.cover} title={c.name} ownerId={c.id} onClose={() => setEdit(null)} onSave={(cover) => St.saveCollection({ ...c, cover })} />
    <Sheet visible={edit === 'details'} title="Collection" onClose={() => setEdit(null)} doneDisabled={!d.name.trim()} onDone={async () => { if (d.name.trim() && (await St.saveCollection(d))) setEdit(null); }}>
      <LabeledInput big label="Name" max={120} value={d.name} onChange={(name) => setD({ ...d, name })} />
      <LabeledInput label="Description" optional multiline rows={3} max={2000} value={d.description} onChange={(description) => setD({ ...d, description })} />
      <Text style={{ fontSize: 14, color: theme.c.text }}>Order</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}><MuseButton label="By date" height={34} selected={d.sort === 'chronological'} onPress={() => setD({ ...d, sort: 'chronological' })} /><MuseButton label="My own order" height={34} selected={d.sort === 'manual'} onPress={() => setD({ ...d, sort: 'manual' })} /></View>
    </Sheet>
  </Panel>;
}

function AddExisting({ collection }: { collection: Collection }) {
  const s = useStories();
  const members = new Set(s.collectionExperiences.filter((j) => j.a === collection.id).map((j) => j.b));
  const options = s.experiences.filter((e) => !members.has(e.id) && !e.archivedAt);
  return options.length ? <View style={{ alignItems: 'center' }}><PickerChip label="＋ Add an existing experience" title={`Add to ${collection.name}`} options={options.map((e) => ({ id: e.id, label: e.happenedOn ? `${e.title} · ${e.happenedOn}` : e.title }))} onSelect={(id) => void St.linkCollection(collection.id, id)} /></View> : null;
}

function NewCollection({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState(''), [description, setDescription] = useState('');
  useEffect(() => { if (visible) { setName(''); setDescription(''); } }, [visible]);
  return <Sheet visible={visible} title="New collection" onClose={onClose} doneLabel="Create" doneDisabled={!name.trim()} onDone={async () => { if (!name.trim()) return; const c = await St.saveCollection({ ...blankCollection(), name: name.trim(), description }); if (c) onCreated(c.id); }}>
    <LabeledInput big label="Name" autoFocus max={120} value={name} onChange={setName} placeholder="Creative Adventures" />
    <LabeledInput label="Description" optional multiline rows={2} max={2000} value={description} onChange={setDescription} />
    <Quiet>A collection groups experiences around an interest or a gathering. It has no dates and never closes.</Quiet>
  </Sheet>;
}
