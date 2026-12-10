import React, { useMemo, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { blankChapter, chapterStatus, matchesText, rangeLabel, sortChapters, statusLabels, type Chapter, type ChapterStatus } from '@/lib/inner-compass/stories';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { Segmented, tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { MenuButton } from '@native/features/books/Library';
import { BucketPhoto } from '../../BucketList';
import { CoverArt } from '../../CoverArt';
import { useTone } from '../../atlas/parts';
import { SearchPill, plural } from '../parts';
import { St, modulesOf, useStories } from './store';
import { SolidChip, Btn, CoverPanel, CoverWords, LabeledInput, Panel, Quiet, Scroll, Subhead, TileGrid, accentOf, usePhone } from './parts';

const filters: (ChapterStatus | 'all')[] = ['all', 'current', 'upcoming', 'completed', 'undated', 'archived'];
type Sort = 'recent' | 'oldest' | 'alpha';

/** My Chapters: the seasons of a life, as volumes on a shelf and spans on a timeline. Nothing here is measured. */
export function Chapters({ today, onOpen }: { today: string; onOpen: (id: string) => void }) {
  const s = useStories();
  const { theme } = useTheme();
  const [query, setQuery] = useState(''), [filter, setFilter] = useState<ChapterStatus | 'all'>('all'), [sort, setSort] = useState<Sort>('recent');
  const [creating, setCreating] = useState<'name' | 'word' | null>(null);
  const withStatus = useMemo(() => s.chapters.map((c) => ({ c, s: chapterStatus(c, today) })), [s.chapters, today]);
  const current = withStatus.filter((x) => x.s === 'current').map((x) => x.c);
  const featured = current.find((c) => c.isPrimary) ?? s.chapters.find((c) => c.isPrimary && !c.archivedAt) ?? current[0];
  const shelf = sortChapters(withStatus.filter((x) => (filter === 'all' ? x.s !== 'archived' : x.s === filter) && (!query.trim() || matchesText(query, x.c.title, x.c.subtitle, x.c.word, x.c.meaning))).map((x) => x.c), sort);
  if (!s.loaded) return <Quiet>Opening your chapters…</Quiet>;
  return <View style={{ gap: 14 }}>
    {s.error ? <Text style={{ color: theme.c.urgency, fontSize: 13.5 }}>{s.error}</Text> : null}
    {featured ? <FeaturedChapter c={featured} today={today} onOpen={onOpen} onNew={() => setCreating('name')} />
      : <Welcome onOpen={onOpen} onMore={setCreating} />}
    {s.chapters.length ? <Timeline chapters={s.chapters.filter((c) => !c.archivedAt)} today={today} onOpen={onOpen} /> : null}
    {s.chapters.length ? <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <Subhead>Every chapter</Subhead>
        <View style={{ flexDirection: 'row', gap: 6 }}><Btn label="Start with a word" onPress={() => setCreating('word')} /><Btn primary icon="plus" label="New chapter" onPress={() => setCreating('name')} /></View>
      </View>
      {/* .muse-compass-toolbar on a phone: the search across the row, the sort chip beneath it. */}
      <View style={{ gap: 8, alignItems: 'flex-start' }}>
        <View style={{ alignSelf: 'stretch', flexDirection: 'row' }}><SearchPill label="Search chapters" value={query} onChange={setQuery} placeholder="Search names, words, meanings" /></View>
        <MenuButton small height={34} label="Sort chapters" trigger={sort === 'recent' ? 'Most recent' : sort === 'oldest' ? 'Oldest first' : 'A–Z'} value={sort} options={[{ id: 'recent', label: 'Most recent' }, { id: 'oldest', label: 'Oldest first' }, { id: 'alpha', label: 'A–Z' }]} onSelect={setSort} />
      </View>
      <Scroll>{(() => { const count = (f: typeof filters[number]) => f === 'all' ? withStatus.filter((x) => x.s !== 'archived').length : withStatus.filter((x) => x.s === f).length;
        return filters.filter((f) => f === 'all' || count(f) > 0 || filter === f).map((f, i) => <SolidChip key={f} index={i} on={filter === f} onPress={() => setFilter(f)} label={f === 'all' ? 'All' : statusLabels[f]} count={count(f)} />); })()}</Scroll>
      {shelf.length ? <TileGrid items={shelf} min={150} gap={10} cols={3} itemKey={(c) => c.id} render={(c, _i, w) => <Volume c={c} today={today} width={w} onOpen={() => onOpen(c.id)} />} />
        : <Quiet>No chapters match.</Quiet>}
    </Panel> : null}
    <NewChapter how={creating} onClose={() => setCreating(null)} onCreated={(id) => { setCreating(null); onOpen(id); }} />
  </View>;
}

/** A Chapter on the shelf: a bound volume (spine shadow on the left), its status, title and word. */
function Volume({ c, today, onOpen, width }: { c: Chapter; today: string; onOpen: () => void; width?: number }) {
  const { theme } = useTheme();
  const st = chapterStatus(c, today);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${c.title}, ${statusLabels[st]}`} onPress={() => { tap(); onOpen(); }} style={({ pressed }) => ({ gap: 6, transform: [{ translateY: pressed ? -3 : 0 }, { rotate: pressed ? '-1deg' : '0deg' }] })}>
    <VolumeCover c={c} width={width} status={`${c.isPrimary ? 'Primary · ' : ''}${statusLabels[st]}`} />
    <Text numberOfLines={2} style={{ paddingLeft: 4, fontSize: width && width < 130 ? 11 : 12, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{rangeLabel(c.startsOn, c.endsOn)}</Text>
  </Pressable>;
}
export function VolumeCover({ c, status, numeral, width }: { c: Pick<Chapter, 'cover' | 'title' | 'word'>; status?: string; numeral?: string; width?: number }) {
  const ink = c.cover.preset === 'dawn' || c.cover.preset === 'bloom' ? (c.cover.image || c.cover.board ? '#fdf8ee' : c.cover.preset === 'dawn' ? '#3a1f2b' : '#3d1630') : '#fdf8ee';
  return <View style={{ width, aspectRatio: 3 / 4, borderTopLeftRadius: 6, borderBottomLeftRadius: 6, borderTopRightRadius: 14, borderBottomRightRadius: 14, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 12 } }}>
    <CoverArt cover={c.cover} style={{ flex: 1, borderTopLeftRadius: 6, borderBottomLeftRadius: 6, borderTopRightRadius: 14, borderBottomRightRadius: 14, padding: width && width < 110 ? 10 : 14, paddingLeft: width && width < 110 ? 13 : 18, justifyContent: 'flex-end' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: 'rgba(0,0,0,0.22)' }} /><View style={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.08)' }} />
      {status ? <View style={{ position: 'absolute', top: width && width < 110 ? 8 : 12, left: width && width < 110 ? 11 : 16, right: 6, alignItems: 'flex-start' }}><View style={{ maxWidth: '100%', paddingHorizontal: width && width < 110 ? 6 : 8, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.28)' }}><Text numberOfLines={2} style={{ fontFamily: fonts.uiBold, fontSize: width && width < 110 ? 7.5 : 9.5, letterSpacing: width && width < 110 ? 0.6 : 1.1, textTransform: 'uppercase', color: '#fff' }}>{status}</Text></View></View> : null}
      {numeral ? <Text style={{ position: 'absolute', top: 12, left: 15, fontFamily: fonts.uiBold, fontSize: 9, letterSpacing: 2.3, textTransform: 'uppercase', color: accentOf(c.cover) }}>{numeral}</Text> : null}
      {c.title ? <Text style={{ fontFamily: fonts.display, fontSize: width && width < 110 ? 13.5 : 19, lineHeight: width && width < 110 ? 15 : 21, color: ink, textShadowColor: 'rgba(0,0,0,0.3)', textShadowRadius: 10 }}>{c.title}</Text> : null}
      {c.word && c.word !== c.title ? <Text style={{ marginTop: 4, fontFamily: fonts.uiSemibold, fontSize: 10, letterSpacing: 3.2, textTransform: 'uppercase', color: accentOf(c.cover) }}>{c.word}</Text> : null}
    </CoverArt>
  </View>;
}

function FeaturedChapter({ c, today, onOpen, onNew }: { c: Chapter; today: string; onOpen: (id: string) => void; onNew: () => void }) {
  const s = useStories();
  const { theme } = useTheme();
  const phone = usePhone();
  const exps = s.chapterExperiences.filter((j) => j.a === c.id).map((j) => s.experiences.find((e) => e.id === j.b)).filter((e): e is NonNullable<typeof e> => !!e);
  const mods = modulesOf(s, 'chapter', c.id);
  const mantra = mods.flatMap((m) => (m.type === 'mantras' ? m.content.items ?? [] : [])).find((i) => typeof i.text === 'string' && i.text.trim());
  const status = chapterStatus(c, today);
  const cover = <CoverPanel cover={c.cover} minHeight={phone ? 230 : 300}>
    <CoverWords cover={c.cover} kicker={status === 'current' ? (c.isPrimary ? 'My current chapter' : 'A current chapter') : statusLabels[status]} title={c.title} subtitle={c.subtitle} word={c.word && c.word !== c.title ? c.word : undefined} range={rangeLabel(c.startsOn, c.endsOn)} />
  </CoverPanel>;
  const body = <View style={{ flex: phone ? undefined : 1, gap: 12, justifyContent: 'center', padding: phone ? 4 : 12 }}>
    {c.meaning ? <Text numberOfLines={5} style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 26, color: theme.c.text }}>{c.meaning}</Text> : <Quiet>A season, named. Add what belongs to it whenever you like.</Quiet>}
    {mantra ? <View style={{ paddingVertical: 6, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: theme.c.secondary }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 23, color: theme.c.text }}>“{mantra.text as string}”</Text></View> : null}
    {exps.length ? <View accessibilityLabel={`${plural(exps.length, 'experience')} in this chapter`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
      {exps.slice(0, 4).map((e, i) => <View key={e.id} style={{ width: 80, gap: 4 }}>
        <View style={{ width: 80, height: 60, borderRadius: 10, overflow: 'hidden', transform: [{ rotate: i % 2 ? '2deg' : '-2deg' }], shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 6 } }}>
          {e.photos[0] ? <BucketPhoto image={e.photos[0]} style={{ flex: 1 }} /> : <CoverArt cover={e.cover} style={{ flex: 1 }} />}
        </View>
        <Text numberOfLines={1} style={{ fontSize: 11.5, color: theme.c.muted }}>{e.title}</Text>
      </View>)}
      {exps.length > 4 ? <Quiet>+{exps.length - 4} more</Quiet> : null}
    </View> : null}
    <Text style={{ fontSize: 13, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{[exps.length ? plural(exps.length, 'experience') : '', mods.length ? plural(mods.length, 'piece') : ''].filter(Boolean).join(' · ') || 'Just begun'}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Btn primary label="Open this chapter" onPress={() => onOpen(c.id)} /><Btn icon="plus" label="New chapter" onPress={onNew} /></View>
  </View>;
  return <Panel pad={10}>{phone ? <>{cover}{body}</> : <View style={{ flexDirection: 'row', gap: 22, alignItems: 'stretch' }}><View style={{ flex: 1.15 }}>{cover}</View>{body}</View>}</Panel>;
}

/** The first page of the memoir: a name or a single word, then Begin. Dates and a subtitle are one tap away. */
function Welcome({ onOpen, onMore }: { onOpen: (id: string) => void; onMore: (how: 'name' | 'word') => void }) {
  const { theme } = useTheme();
  const s = useStories(), phone = usePhone();
  const [how, setHow] = useState<'name' | 'word'>('name'), [text, setText] = useState('');
  async function begin() { const t = text.trim(); if (!t) return; const c = await St.saveChapter({ ...blankChapter(), title: t, word: how === 'word' ? t : '' }); if (c) onOpen(c.id); }
  const copy = <View style={{ flex: phone ? undefined : 1.1, gap: 10 }}>
    <Text variant="eyebrow">My Chapters</Text>
    <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: theme.c.text }}>The seasons you’re living</Text>
    <Text style={{ fontSize: 14.5, lineHeight: 22, color: theme.c.muted }}>A Chapter is a meaningful period of life with a name, an atmosphere and the moments that belong to it. Begin it at the start of a season, or name one you’ve already lived.</Text>
    <View style={{ gap: 10, marginTop: 4, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
      <Segmented value={how} onChange={setHow} options={[{ value: 'name', label: 'A name' }, { value: 'word', label: 'A guiding word' }]} />
      <View style={{ flexDirection: 'row', flexWrap: phone ? 'wrap' : 'nowrap', gap: 8 }}>
        <ItalicPlaceholderInput accessibilityLabel={how === 'name' ? 'Chapter name' : 'Guiding word'} maxLength={how === 'word' ? 60 : 160} value={text} onChangeText={setText} onSubmitEditing={() => void begin()} returnKeyType="go"
          placeholder={how === 'name' ? 'The Summer of Saying Yes' : 'COURAGE'} placeholderTextColor={mixColor(theme.c.muted, 0.65)} autoCapitalize={how === 'word' ? 'characters' : 'sentences'}
          style={{ flexGrow: 1, flexBasis: 200, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, ...(how === 'word' ? { fontFamily: fonts.uiSemibold, fontSize: 16, letterSpacing: 4.8, textTransform: 'uppercase' } : { fontFamily: fonts.ui, fontSize: 17.6 }) }} />
        <View style={{ flexGrow: 1 }}><MuseButton primary height={44} disabled={!text.trim() || s.saving} onPress={() => void begin()} accessibilityLabel="Begin"><Icon name="sparkle" size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.5, color: theme.c.onAccent }}>Begin</Text></MuseButton></View>
      </View>
      <Text style={{ fontSize: 13, lineHeight: 19, color: theme.c.muted }}>{how === 'word' ? 'One word can be the whole beginning; it stands as the name until you choose another.' : 'Title the season. Everything else can come later.'} <Text accessibilityRole="button" onPress={() => onMore(how)} style={{ fontFamily: fonts.uiSemibold, color: theme.c.link }}>Add dates and a subtitle</Text></Text>
    </View>
  </View>;
  const wash = `radial-gradient(70% 90% at 92% 10%, ${mixColor(theme.c.chart7, 0.18)}, transparent 60%), radial-gradient(60% 80% at 0% 100%, ${mixColor(theme.c.chart2, 0.12)}, transparent 60%)`;
  return <Panel wash={wash} pad={phone ? 16 : 26} gap={phone ? 8 : 16}>{phone ? <><VolumesArt phone />{copy}</> : <View style={{ flexDirection: 'row', gap: 28, alignItems: 'center' }}>{copy}<View style={{ flex: 0.9 }}><VolumesArt /></View></View>}</Panel>;
}

/** Three unwritten volumes, fanned like the start of a memoir. Decorative: the real covers are on the shelf. */
function VolumesArt({ phone }: { phone?: boolean }) {
  const { theme } = useTheme();
  const w = phone ? 92 : 140, h = phone ? 170 : 260;
  const vols: { preset: 'nocturne' | 'aurora' | 'dawn'; numeral: string; x: number; y: number; r: string }[] = [{ preset: 'dawn', numeral: 'I', x: -0.62, y: 0, r: '-11deg' }, { preset: 'aurora', numeral: 'II', x: -0.04, y: -0.06, r: '-2deg' }, { preset: 'nocturne', numeral: 'III', x: 0.54, y: 0, r: '9deg' }];
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: h, width: '100%', maxWidth: phone ? 320 : undefined, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
    <Svg viewBox="0 0 300 220" width="100%" height={h * 0.8} style={{ position: 'absolute', top: h * 0.06 }}><Path d="M20 170 C 90 40, 210 40, 280 150" fill="none" stroke={mixColor(theme.c.text, 0.22)} strokeWidth={0.8} strokeDasharray="2 4" />
      <Circle cx={20} cy={170} r={2.2} fill={theme.c.secondary} /><Circle cx={150} cy={72} r={1.6} fill={theme.c.secondary} /><Circle cx={280} cy={150} r={2.4} fill={theme.c.secondary} /></Svg>
    {vols.map((v, i) => <View key={v.preset} style={{ position: 'absolute', zIndex: i === 2 ? 2 : 1, transform: [{ translateX: v.x * w }, { translateY: v.y * w * 1.33 }, { rotate: v.r }] }}>
      <VolumeCover width={w} c={{ cover: { preset: v.preset }, title: i === 2 ? 'Yet to be written' : '', word: '' }} numeral={`Chapter ${v.numeral}`} />
    </View>)}
  </View>;
}

/**
 * The life narrative: dated Chapters as spans across the years, stacked into lanes so overlapping seasons sit one
 * above the other. Undated Chapters live on the shelf only. Decorative layout over real dates, never a measure.
 */
function Timeline({ chapters, today, onOpen }: { chapters: Chapter[]; today: string; onOpen: (id: string) => void }) {
  const { theme } = useTheme();
  const tone = useTone();
  const [w, setW] = useState(0);
  const dated = chapters.filter((c) => c.startsOn || c.endsOn).map((c) => ({ c, start: c.startsOn ?? c.endsOn!, end: c.endsOn ?? (c.closedAt ? c.closedAt.slice(0, 10) : today > (c.startsOn ?? today) ? today : c.startsOn!) }))
    .sort((a, b) => a.start.localeCompare(b.start));
  if (!dated.length) return null;
  const t = (d: string) => Date.parse(`${d}T12:00:00Z`);
  const min = Math.min(...dated.map((x) => t(x.start))), max = Math.max(...dated.map((x) => t(x.end)), t(today)), span = Math.max(max - min, 86400000 * 60);
  const lanes: string[] = [], placed = dated.map((x) => { let lane = lanes.findIndex((end) => end < x.start); if (lane < 0) { lane = lanes.length; lanes.push(x.end); } else lanes[lane] = x.end; return { ...x, lane }; });
  const years: number[] = []; for (let y = new Date(min).getUTCFullYear(); y <= new Date(max).getUTCFullYear(); y++) years.push(y);
  const pct = (d: string) => ((t(d) - min) / span) * 100;
  const px = (p: number) => (p / 100) * w;
  return <Panel gap={10}>
    <Subhead>A life in chapters</Subhead>
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ marginHorizontal: 6, height: Math.max(1, lanes.length) * 34 + 26, borderTopWidth: 1, borderTopColor: theme.c.border }}>
      {w ? <>
        {years.map((y) => { const p = ((Date.UTC(y, 0, 1) - min) / span) * 100; return p >= 0 && p <= 100 ? <View key={y} style={{ position: 'absolute', left: px(p) - 20, width: 40, alignItems: 'center' }}>
          <View style={{ width: 1, height: 6, marginTop: -7, backgroundColor: theme.c.border }} /><Text style={{ marginTop: 3, fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 0.6, color: theme.c.muted }}>{y}</Text></View> : null; })}
        <View accessibilityLabel="Today" style={{ position: 'absolute', top: -4, bottom: 0, left: px(pct(today)) - 1, width: 2, borderRadius: 2, overflow: 'hidden' }}><View style={{ flex: 1, backgroundColor: theme.c.secondary, opacity: 0.6 }} /></View>
        {placed.map(({ c, start, end, lane }) => {
          const ink = c.cover.accent ?? tone((c.id.charCodeAt(0) % 8) + 1);
          const width = Math.min(w, Math.max(120, px(pct(end) - pct(start))));
          const left = pct(start) > 72 ? Math.max(0, w - Math.max(0, px(100 - pct(end))) - width) : Math.min(px(pct(start)), w - width);
          return <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.title}, ${rangeLabel(c.startsOn, c.endsOn)}`} onPress={() => { tap(); onOpen(c.id); }}
            style={{ position: 'absolute', left, top: lane * 34 + 22, width, height: 26, borderRadius: 999, overflow: 'hidden', borderWidth: c.isPrimary ? 2 : 0, borderColor: mixColor(ink, 0.5, '#ffffff'), shadowColor: ink, shadowOpacity: 0.5, shadowRadius: 7, shadowOffset: { width: 0, height: 5 } }}>
            <CoverArtLine ink={ink} />
            <Text numberOfLines={1} style={{ paddingHorizontal: 10, fontFamily: fonts.uiSemibold, fontSize: 11.5, lineHeight: c.isPrimary ? 22 : 26, color: '#fff', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 4 }}>{c.title}</Text>
          </Pressable>;
        })}
      </> : null}
    </View>
  </Panel>;
}
function CoverArtLine({ ink }: { ink: string }) {
  return <CssGradient css={`linear-gradient(90deg, ${mixColor(ink, 0.85)}, ${mixColor(ink, 0.45)})`} style={{ position: 'absolute', inset: 0 }} />;
}

/** Two equal ways in: a name, or a single word that stands as the name until another is chosen. */
export function NewChapter({ how: initial, onClose, onCreated, seed }: { how: 'name' | 'word' | null; onClose: () => void; onCreated: (id: string) => void; seed?: Partial<Chapter> }) {
  const s = useStories();
  const { theme } = useTheme();
  const [how, setHow] = useState<'name' | 'word'>('name'), [text, setText] = useState(''), [more, setMore] = useState(false);
  const [subtitle, setSubtitle] = useState(''), [starts, setStarts] = useState(''), [ends, setEnds] = useState(''), [meaning, setMeaning] = useState('');
  const [was, setWas] = useState(initial);
  if (was !== initial) { setWas(initial); if (initial) { setHow(initial); setText(''); setMore(initial === 'name' && false); setSubtitle(''); setStarts(''); setEnds(''); setMeaning(''); } }
  async function create() {
    const t = text.trim(); if (!t) return;
    const c = await St.saveChapter({ ...blankChapter(), ...seed, title: t, word: how === 'word' ? t : seed?.word ?? '', subtitle, meaning, startsOn: starts || null, endsOn: ends || null });
    if (c) onCreated(c.id);
  }
  return <Sheet visible={!!initial} title="Begin a chapter" onClose={onClose} doneLabel="Begin chapter" doneDisabled={!text.trim() || s.saving} onDone={() => void create()}>
    <Segmented value={how} onChange={setHow} options={[{ value: 'name', label: 'A name' }, { value: 'word', label: 'A guiding word' }]} />
    <LabeledInput big label={how === 'name' ? 'Chapter name' : 'Guiding word'} autoFocus max={how === 'word' ? 60 : 160} value={text} onChange={setText} placeholder={how === 'name' ? 'The Season of Becoming' : 'Wonder'} />
    {how === 'word' ? <Quiet>The word becomes the chapter’s name until you choose another.</Quiet> : null}
    {!more ? <Pressable accessibilityRole="button" onPress={() => setMore(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30, alignSelf: 'flex-start' }}><Icon name="plus" size={14} color={theme.c.link} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.link }}>Subtitle, dates, meaning</Text></Pressable> : <>
      <LabeledInput label="Subtitle" optional value={subtitle} onChange={setSubtitle} max={200} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><DateField label="Begins · optional" optional value={starts || undefined} onChange={(d) => setStarts(d ?? '')} /></View>
        <View style={{ flex: 1 }}><DateField label="Ends · leave open" optional value={ends || undefined} onChange={(d) => setEnds(d && (!starts || d >= starts) ? d : '')} /></View>
      </View>
      <LabeledInput label="What this chapter means to me" optional multiline rows={3} max={4000} value={meaning} onChange={setMeaning} />
    </>}
    <Quiet>A chapter can be undated, open-ended, or one you’re remembering from long ago.</Quiet>
  </Sheet>;
}
