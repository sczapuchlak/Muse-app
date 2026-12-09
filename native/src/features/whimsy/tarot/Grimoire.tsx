import React, { Fragment, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { shuffleTarotDeck, tarotById, tarotCards, tarotDeck, tarotSections, type TarotCard, type TarotOrientation } from '@/lib/whimsy/tarot';
import { grimoireById, grimoireChapters, grimoireSearchText, type GrimoireChapterId, type GrimoireEntry } from '@/lib/whimsy/grimoire';
import { parseGrimoireReflection } from '@/lib/whimsy/grimoire-reflection';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { Screen } from '@native/components/Screen';
import { Chip } from '@native/components/Controls';
import { MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { SolidChip } from '@native/features/mindspace/MindspaceArchive';
import { DreamSearch } from '@native/features/whimsy/dreams/parts';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardArt } from './CardArt';
import { saveMeaning, uuid, useTarot } from './store';

type From = 'grimoire' | 'reading' | 'journal' | 'study';
/** grimoireEntryHref, natively: the entry page carries where it came from so its return link lands back there. */
export function openGrimoireEntry(id: string, o: { from?: From; orientation?: TarotOrientation; q?: string; section?: string; reading?: string } = {}) {
  const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) p.set(k, v);
  router.push(`/tarot/${id}${p.toString() ? `?${p}` : ''}` as never);
}

/** The Grimoire tab (TarotExperience "grimoire"): search, Study Mode, section chips and the 78-card library. */
export function GrimoireTab({ initialSection = 'All', initialQuery = '', initialStudy = false }: { initialSection?: string; initialQuery?: string; initialStudy?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, { width } = useWindowDimensions();
  const [section, setSection] = useState(initialSection), [search, setSearch] = useState(initialQuery), [study, setStudy] = useState(initialStudy), [studyCard, setStudyCard] = useState(() => shuffleTarotDeck(false)[0]!.cardId);
  const text = useMemo(() => new Map(tarotCards.map((card) => { const g = grimoireById(card.id); return [card.id, `${card.name} ${card.keywords.join(' ')} ${card.upright} ${card.reversed} ${card.symbolism} ${g ? grimoireSearchText(g) : ''}`.toLowerCase()]; })), []);
  const cards = tarotCards.filter((card) => (section === 'All' || card.section === section) && text.get(card.id)!.includes(search.toLowerCase()));
  // Two columns that fill the measured row, so both outer gutters match the page's (Production: repeat(2,1fr), gap 12).
  const [row, setRow] = useState(width - 24);
  const col = (row - 12) / 2;
  return <View style={{ gap: 14 }}>
    {/* Stacked, not a wrapping row: percentage flex-basis in a wrapped row squeezed the chips and search on iOS. */}
    <View style={{ gap: 10 }}>
      {study ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1.2, color: c.muted }}>STUDY THE DECK · 78 CARDS</Text>
        : <DreamSearch label="Search all 78 cards" value={search} onChange={setSearch} placeholder="Search 78 cards by title, keyword, or meaning…" count={search || section !== 'All' ? cards.length : undefined} noun={['card', 'cards']} />}
      {/* Her call (Dec 9): Study Mode is a small icon button leading the section chips, all on one row. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MuseButton height={36} selected={study} accessibilityLabel={study ? 'Exit Study Mode' : 'Study Mode'} onPress={() => { if (!study) setStudyCard(shuffleTarotDeck(false)[0]!.cardId); setStudy(!study); }} style={{ width: 36, borderRadius: 999, paddingHorizontal: 0 }}>
          <Icon name={study ? 'close' : 'focus'} size={17} color={study ? c.selectedText : c.text} />
        </MuseButton>
        {!study && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6, paddingRight: 24 }}>
          {['All', ...tarotSections].map((s, i) => <View key={s} style={{ flexShrink: 0 }}><SolidChip index={i} label={s} on={section === s} onPress={() => setSection(s)} /></View>)}</ScrollView>}
      </View>
    </View>
    {study ? <Study cards={tarotCards} initialCardId={studyCard} /> : <>
      <View onLayout={(e) => setRow(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {cards.map((card) => <LibraryCard key={card.id} card={card} width={col} onPress={() => openGrimoireEntry(card.id, { from: 'grimoire', q: search, section })} />)}
      </View>
      {!cards.length && <Text style={{ fontSize: 14.5, color: c.muted }}>No cards match that search.</Text>}
    </>}
  </View>;
}

/** .muse-tarot-library-card: the card in a framed well, a ✦ badge, its section, name and keywords. */
function LibraryCard({ card, width, onPress }: { card: TarotCard; width: number; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, art = width - 20; // 9px padding + the 1px border each side
  return <Pressable accessibilityRole="link" accessibilityLabel={`${card.name}, ${card.section}`} onPress={onPress}
    style={({ pressed }) => ({ width, padding: 9, gap: 9, alignItems: 'center', borderRadius: 13, borderWidth: 1, borderColor: pressed ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, overflow: 'hidden' })}>
    <View style={{ borderRadius: 6, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}><CardArt card={card} width={art - 2} radius={0} /></View>
    <View style={{ position: 'absolute', top: 13, right: 13, width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, opacity: 0.82 }}><Text style={{ fontSize: 11, color: c.text }}>✦</Text></View>
    <Text style={{ fontSize: 10.88, lineHeight: 16.32, letterSpacing: 1.3, textTransform: 'uppercase', color: c.muted }}>{card.section}</Text>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 20.8, textAlign: 'center', color: c.text }}>{card.name}</Text>
    <Text style={{ fontSize: 11.68, lineHeight: 16.35, textAlign: 'center', color: c.muted }}>{card.keywords.join(' · ')}</Text>
  </Pressable>;
}

/** TarotStudy: look first, then reveal the meaning. Local state only, nothing is saved. */
function Study({ cards, initialCardId }: { cards: TarotCard[]; initialCardId: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [selected, setSelected] = useState(initialCardId), [revealed, setRevealed] = useState(false), [orientation, setOrientation] = useState<TarotOrientation>('upright');
  const card = cards.find((x) => x.id === selected) ?? cards[0]!, index = cards.findIndex((x) => x.id === card.id);
  const select = (next: TarotCard) => { setSelected(next.id); setRevealed(false); setOrientation('upright'); };
  const move = (d: number) => select(cards[(index + d + cards.length) % cards.length]!);
  const another = () => { const next = shuffleTarotDeck(false).find((x) => x.cardId !== card.id); if (next) select(cards.find((x) => x.id === next.cardId)!); };
  const h4 = (t: string) => <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase', color: c.secondary, marginBottom: 5 }}>{t}</Text>;
  return <View style={{ gap: 18, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(circle at 10% 20%, ${mixColor(c.secondary, 0.08)}, transparent 55%)`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ alignItems: 'center', gap: 14 }}>
      <View style={{ shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 15, shadowOffset: { width: 0, height: 12 } }}><CardArt card={card} width={200} radius={6} /></View>
      <View accessibilityLabel="Study card navigation" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 240 }}>
        <MuseButton height={40} accessibilityLabel="Previous study card" onPress={() => move(-1)} style={{ width: 40, paddingHorizontal: 0 }}><View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={16} color={c.text} /></View></MuseButton>
        <Text style={{ fontSize: 13, color: c.muted, fontVariant: ['tabular-nums'] }}>{index + 1} / {cards.length}</Text>
        <MuseButton height={40} accessibilityLabel="Next study card" onPress={() => move(1)} style={{ width: 40, paddingHorizontal: 0 }}><View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={16} color={c.text} /></View></MuseButton>
      </View>
    </View>
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted }}>{card.section} · {card.element}</Text>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 28, lineHeight: 33, color: c.text }}>{card.name}</Text>
      <Text style={{ fontSize: 14.5, lineHeight: 23, color: c.muted }}>Before you read the meaning, notice a color, a figure, or a detail that catches your attention.</Text>
    </View>
    <View accessibilityLiveRegion="polite" style={{ gap: 16 }}>
      {revealed ? <>
        <View accessibilityLabel="Meaning orientation" style={{ flexDirection: 'row', alignSelf: 'flex-start', gap: 4, padding: 4, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}>
          {(['upright', 'reversed'] as const).map((v) => <MuseButton key={v} height={34} selected={orientation === v} label={v === 'upright' ? 'Upright' : 'Reversed'} onPress={() => setOrientation(v)} style={{ paddingHorizontal: 14 }} />)}
        </View>
        <View accessibilityLabel="Keywords" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{card.keywords.map((w) => <View key={w} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, borderWidth: 1, borderColor: c.border }}><Text style={{ fontSize: 12, color: c.muted }}>{w}</Text></View>)}</View>
        <View>{h4(orientation === 'upright' ? 'Upright interpretation' : 'Reversed interpretation')}<Text style={{ fontSize: 15, lineHeight: 24.5, color: c.text }}>{orientation === 'upright' ? card.upright : card.reversed}</Text></View>
        <View>{h4('Symbolism in the artwork')}<Text style={{ fontSize: 15, lineHeight: 24.5, color: c.text }}>{card.symbolism}</Text></View>
        <View>{h4('A question for your journal')}<Text style={{ fontSize: 15, lineHeight: 24.5, color: c.text }}>{card.question}</Text></View>
      </> : <View style={{ borderLeftWidth: 2, borderColor: c.selectedBorder ?? c.primary, paddingLeft: 16, paddingVertical: 4, gap: 9 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1.2, color: c.muted }}>YOUR FIRST IMPRESSION</Text>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 19, lineHeight: 30, color: c.muted }}>What story might this image be telling? There is room for your own associations before the traditional interpretation.</Text>
      </View>}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <MuseButton height={40} label={revealed ? 'Hide meaning' : 'Reveal meaning'} onPress={() => setRevealed(!revealed)} style={{ paddingHorizontal: 14 }} />
      <MuseButton height={40} label="Another card" onPress={another} style={{ paddingHorizontal: 14 }} />
      <MuseButton height={40} label="Explore this card →" onPress={() => openGrimoireEntry(card.id, { from: 'study', orientation })} style={{ paddingHorizontal: 14 }} />
    </View>
  </View>;
}

// ---------- The illustrated Grimoire entry (encyclopedia/TarotGrimoireEntry) ----------

const sourceFields = new Set(['id', 'name', 'arcana', 'suit', 'rank', 'number', 'subtitle', 'editorialStatus', 'candidateVersion', 'chapters', 'relatedCardIds', 'sources']);
function keywords(entry: GrimoireEntry, orientation: TarotOrientation): string[] {
  const raw = entry.raw, legacy = raw.keywords, chapter = entry.chapters.meanings;
  const list = raw[`${orientation}Keywords`] ?? (legacy && typeof legacy === 'object' && !Array.isArray(legacy) ? (legacy as Record<string, unknown>)[orientation] : undefined) ?? (chapter && typeof chapter === 'object' && !Array.isArray(chapter) ? (chapter as Record<string, unknown>)[`${orientation}Keywords`] : undefined);
  const authored = Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string' && !!x.trim()) : [];
  return authored.length ? authored : entry.editorialOverlay?.[`${orientation}Keywords`] ?? [];
}
function meaningParts(value: string) { const u = /^### Upright\b/m.exec(value), r = /^### Reversed\b/m.exec(value); if (!u || !r || u.index >= r.index) return null; return { preamble: value.slice(0, u.index), upright: value.slice(u.index, r.index), reversed: value.slice(r.index) }; }
const fieldLabel = (v: string) => v.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (l) => l.toUpperCase());

export function GrimoireEntryScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const q = useLocalSearchParams<{ cardId: string; from?: string; q?: string; section?: string; reading?: string; orientation?: string; chapter?: string; mode?: string }>();
  const entry = grimoireById(String(q.cardId)), card = tarotById(String(q.cardId));
  const [chapter, setChapter] = useState<GrimoireChapterId>(grimoireChapters.find((x) => x.id === q.chapter)?.id ?? 'story');
  const [full, setFull] = useState(q.mode === 'full'), [orientation, setOrientation] = useState<TarotOrientation>(q.orientation === 'reversed' ? 'reversed' : 'upright');
  if (!entry || !card) return <Screen title="Grimoire" back><Text style={{ color: c.muted }}>This card is not in the Grimoire.</Text></Screen>;
  const from = q.from, back = from === 'reading' ? 'Back to your reading' : from === 'journal' ? 'Back to Reading Journal' : from === 'study' ? 'Back to Study Mode' : 'Back to Grimoire';
  const index = tarotCards.findIndex((x) => x.id === entry.id), previous = tarotCards[index - 1], next = tarotCards[index + 1];
  const number = entry.raw.number ?? card.number, suit = typeof entry.raw.suit === 'string' ? entry.raw.suit : undefined, rank = typeof entry.raw.rank === 'string' ? entry.raw.rank : undefined;
  const authored = Array.isArray(entry.raw.relatedCardIds) ? entry.raw.relatedCardIds.filter((id): id is string => typeof id === 'string' && !!tarotById(id)) : [];
  const related = [...new Set([...authored, ...(entry.editorialOverlay?.relatedCards.map((x) => x.id) ?? [])])];
  const sources = (Array.isArray(entry.raw.sources) ? entry.raw.sources : []) as { title?: string; url: string; supports?: string; type?: string }[];
  const go = (id: string) => router.replace(`/tarot/${id}?from=grimoire` as never);
  const goChapter = (id: GrimoireChapterId) => { setChapter(id); setFull(false); };
  const up = keywords(entry, 'upright'), rev = keywords(entry, 'reversed');
  return <Screen title="Whimsy" back>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }} accessibilityLabel="Breadcrumb">
      {['Whimsy', 'Tarot Sanctuary', 'Grimoire'].map((l, i) => <Fragment key={l}><Pressable accessibilityRole="link" onPress={() => i === 0 ? router.push('/more' as never) : router.navigate(`/tarot${i === 2 ? '?view=grimoire' : ''}` as never)}><Text style={{ fontSize: 12.5, color: c.muted, textDecorationLine: 'underline' }}>{l}</Text></Pressable><Text style={{ fontSize: 12.5, color: c.muted }}>›</Text></Fragment>)}
      <Text style={{ fontSize: 12.5, color: c.text }}>{entry.name}</Text>
    </View>
    <MuseButton height={38} label={`${back} →`} onPress={() => router.canGoBack() ? router.back() : router.navigate('/tarot' as never)} style={{ alignSelf: 'flex-start', paddingHorizontal: 13 }} />

    <View style={{ borderRadius: 22, borderWidth: 1, borderColor: c.border, overflow: 'hidden', padding: 18, gap: 16 }}>
      <CssGradient css={`linear-gradient(125deg, ${mixColor(c.primary, 0.05, c.surfaceSubtle)}, ${c.surfaceSubtle} 60%)`} style={{ position: 'absolute', inset: 0 }} />
      <Text style={{ position: 'absolute', top: 12, left: 14, fontSize: 19, color: c.primary, opacity: 0.65 }}>✧</Text>
      <Text style={{ position: 'absolute', right: 18, top: 14, fontSize: 14, color: c.secondary }}>✦</Text>
      <Text style={{ position: 'absolute', right: 15, bottom: 11, fontSize: 19, color: c.primary, opacity: 0.65 }}>✧</Text>
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <View style={{ width: 128, padding: 5, borderRadius: 9, borderWidth: 1, borderColor: c.selectedBorder ?? c.primary, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, shadowColor: c.text, shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 8 } }}>
          <CardArt card={card} orientation={orientation} width={116} radius={4} /></View>
        <View style={{ flex: 1, gap: 7 }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10, letterSpacing: 1.3, textTransform: 'uppercase', color: c.muted }}>The illustrated Grimoire <Text style={{ color: c.primary }}>✧</Text> Rider–Waite–Smith</Text>
          <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 34, lineHeight: 36, color: c.text }}>{entry.name} <MuseStar size={17} /></Text>
          {entry.subtitle ? <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 22, color: c.muted }}>{entry.subtitle}</Text> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {[entry.section, number !== undefined && number !== null ? `Card ${String(number)}` : '', suit && suit.toLowerCase() !== entry.section.toLowerCase() ? suit : '', rank ?? '', '1909 deck'].filter(Boolean).map((m) => <View key={m} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><Text style={{ fontSize: 11.5, color: c.text }}>{m}</Text></View>)}
      </View>
      {up.length > 0 && <Text style={{ fontSize: 13, lineHeight: 20, color: c.muted }}><Text style={{ fontFamily: fonts.uiBold, color: c.text }}>Upright  </Text>{up.slice(0, 5).join(' · ')}</Text>}
      {rev.length > 0 && <Text style={{ marginTop: -10, fontSize: 13, lineHeight: 20, color: c.muted }}><Text style={{ fontFamily: fonts.uiBold, color: c.text }}>Reversed  </Text>{rev.slice(0, 5).join(' · ')}</Text>}
      <Pressable accessibilityRole="button" onPress={() => goChapter('reflection')}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.primary }}>Write a reflection →</Text></Pressable>
    </View>

    <View accessibilityLabel="Explore this card" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, padding: 7, borderRadius: 13, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      {grimoireChapters.map((x) => { const on = !full && chapter === x.id;
        return <MuseButton key={x.id} height={38} selected={on} onPress={() => goChapter(x.id)} style={{ flexGrow: 1, flexBasis: '30%', paddingHorizontal: 8 }}><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: on ? fonts.uiBold : fonts.uiMedium, fontSize: 12.5, color: c.text }}>{x.label}</Text></MuseButton>; })}
      <MuseButton height={38} selected={full} label={full ? 'Chapter view' : 'Read Full Entry'} onPress={() => setFull(!full)} style={{ flexBasis: '100%', paddingHorizontal: 8 }} textStyle={{ fontSize: 12.5 }} />
    </View>
    {!full && chapter === 'meanings' && <View accessibilityLabel="Card orientation" style={{ flexDirection: 'row', gap: 6 }}>
      {(['upright', 'reversed'] as const).map((v) => <MuseButton key={v} height={38} selected={orientation === v} label={v === 'upright' ? 'Upright' : 'Reversed'} onPress={() => setOrientation(v)} style={{ paddingHorizontal: 14 }} />)}</View>}

    {(full ? grimoireChapters : grimoireChapters.filter((x) => x.id === chapter)).map((x) => <ChapterCard key={x.id} eyebrow={x.id === 'hiddenKnowledge' ? 'From the archive' : 'Explore this card'} title={x.label}>
      <ChapterBody entry={entry} id={x.id} orientation={orientation} full={full} />
      {x.id === 'reflection' && <PersonalMeaning cardId={entry.id} />}
    </ChapterCard>)}

    {related.length > 0 && <ChapterCard eyebrow="On the nearby shelf" title="Related cards">
      <View style={{ gap: 10 }}>{related.map((id) => { const r = tarotById(id); return r ? <Pressable key={id} accessibilityRole="link" onPress={() => go(id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: pressed ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceSubtle })}>
        <CardArt card={r} width={38} radius={3} /><View style={{ gap: 4 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text }}>{r.name}</Text><Text style={{ fontSize: 11.5, color: c.muted }}>{r.section}</Text></View></Pressable> : null; })}</View>
    </ChapterCard>}

    {sources.length > 0 && <Archives sources={sources} />}
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', paddingBottom: 12 }} accessibilityLabel="Adjacent cards">
      {previous ? <MuseButton height={42} label={`← ${previous.name}`} onPress={() => go(previous.id)} style={{ paddingHorizontal: 12 }} /> : <View />}
      {next ? <MuseButton height={42} label={`${next.name} →`} onPress={() => go(next.id)} style={{ paddingHorizontal: 12 }} /> : null}
    </View>
  </Screen>;
}
void sourceFields;

function ChapterCard({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 12, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 1.5, textTransform: 'uppercase', color: c.muted }}>{eyebrow} <Text style={{ color: c.primary }}>✦</Text></Text>
    <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 28, lineHeight: 33, color: c.text }}>{title}</Text>
    {children}
  </View>;
}
const ChapterContext = React.createContext<GrimoireChapterId | null>(null);
function ChapterBody({ entry, id, orientation, full }: { entry: GrimoireEntry; id: GrimoireChapterId; orientation: TarotOrientation; full: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, value = entry.chapters[id];
  if (id === 'reflection') {
    const s = parseGrimoireReflection(value);
    if (s) return <View style={{ gap: 14 }}>
      {([['Upright questions', s.upright], ['Reversed questions', s.reversed]] as const).map(([t, list]) => <View key={t} style={{ gap: 10, padding: 16, borderRadius: 13, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>{t}</Text>
        {list.map((q, i) => <View key={i} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 15, color: c.primary }}>{i + 1}.</Text><Text style={{ flex: 1, fontSize: 15, lineHeight: 23, color: c.text }}>{q}</Text></View>)}
      </View>)}
      <View style={{ gap: 9, paddingVertical: 16, paddingHorizontal: 18, borderLeftWidth: 3, borderColor: c.selectedBorder ?? c.primary, borderTopRightRadius: 12, borderBottomRightRadius: 12, backgroundColor: c.surfaceSubtle }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 1.1, textTransform: 'uppercase', color: c.muted }}>A page for reflection <Text style={{ color: c.primary }}>✦</Text></Text>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 20, color: c.text }}>{s.ritualTitle}</Text>
        <EditorialText text={s.ritual} />
      </View>
      {s.misconception ? <View style={{ gap: 7, paddingHorizontal: 4 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: c.text }}>A misconception worth unlearning</Text><EditorialText text={s.misconception} /></View> : null}
      {s.closing ? <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderColor: c.border }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, lineHeight: 27, color: c.muted }}>{plain(s.closing)}</Text></View> : null}
    </View>;
  }
  let body: React.ReactNode;
  if (id === 'meanings') {
    if (typeof value === 'string') { const parts = meaningParts(value); body = parts ? <>{parts.preamble.trim() ? <EditorialText text={parts.preamble} /> : null}<EditorialText text={full ? parts.upright + parts.reversed : parts[orientation]} /></> : <EditorialText text={value} />; }
    else { const st = value as Record<string, unknown>;
      body = <View style={{ gap: 14 }}>{typeof st.subtitle === 'string' && <Text style={{ fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>{st.subtitle}</Text>}
        {(full ? ['upright', 'reversed'] as const : [orientation]).map((k) => <View key={k} style={{ gap: 8 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>{k === 'upright' ? 'Upright' : 'Reversed'}</Text>
          {keywords(entry, k).length > 0 && <Text style={{ fontSize: 13, color: c.muted }}>{keywords(entry, k).join(' · ')}</Text>}<EditorialValue value={st[k]} /></View>)}</View>; }
  } else body = <EditorialValue value={value} />;
  return <ChapterContext.Provider value={id}>{body}</ChapterContext.Provider>;
}

/** "Write your own interpretation": the personal meaning record (Whimsy "meanings"), kept with the card. */
function PersonalMeaning({ cardId }: { cardId: string }) {
  const { theme } = useTheme();
  const c = theme.c, { meanings, loaded, retry } = useTarot(), personal = meanings.find((x) => x.cardId === cardId && x.deckId === tarotDeck.id);
  const [open, setOpen] = useState(false), [meaning, setMeaning] = useState<string | null>(null), [notes, setNotes] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false);
  const m = meaning ?? personal?.meaning ?? '', n = notes ?? personal?.notes ?? '';
  async function save() {
    if (busy || !loaded) return; setBusy(true); setError(''); setSaved(false);
    try { await saveMeaning({ id: personal?.id ?? uuid(), deckId: tarotDeck.id, cardId, cardVersion: 1, meaning: m, notes: n } as never, personal?.revision ?? 0); await retry(); setMeaning(null); setNotes(null); setSaved(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Your interpretation could not be saved. Your text remains here.'); }
    finally { setBusy(false); }
  }
  const area = (label: string, v: string, set: (s: string) => void) => <View style={{ gap: 6 }}><Text style={{ fontSize: 13.5, color: c.text }}>{label}</Text>
    <TextInput accessibilityLabel={label} multiline value={v} maxLength={10000} onChangeText={(t) => { set(t); setSaved(false); }} style={{ fontFamily: fonts.ui, minHeight: 85, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 15, color: c.text, textAlignVertical: 'top' }} /></View>;
  return <View style={{ marginTop: 10, paddingVertical: 12, paddingHorizontal: 15, borderRadius: 13, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, gap: 12 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, color: c.text }}>{personal?.meaning || personal?.notes ? 'Revisit your interpretation' : 'Write your own interpretation'} <Text style={{ color: c.primary }}>✦</Text></Text></Pressable>
    {open && <View style={{ gap: 12 }}>
      <Text style={{ fontSize: 14, color: c.muted }}>Keep your associations and private notes with this card.</Text>
      {area('My interpretation', m, setMeaning)}{area('Personal notes', n, setNotes)}
      <MuseButton primary height={40} label={busy ? 'Saving…' : 'Save my interpretation'} disabled={busy || !loaded || (m === (personal?.meaning ?? '') && n === (personal?.notes ?? ''))} onPress={() => void save()} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} />
      {saved && <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.muted }}>Your interpretation was saved.</Text>}
      {error ? <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text> : null}
    </View>}
  </View>;
}

function Archives({ sources }: { sources: { title?: string; url: string; supports?: string; type?: string }[] }) {
  const { theme } = useTheme();
  const c = theme.c, [open, setOpen] = useState(false);
  const host = (u: string) => { try { return new URL(u).hostname; } catch { return u; } };
  return <View style={{ gap: 10, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 22, color: c.text }}>From the Archives <Text style={{ color: c.primary }}>✧</Text></Text></Pressable>
    {open && sources.map((s, i) => <View key={`${s.url}-${i}`} style={{ gap: 2 }}>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(s.url)}><Text style={{ fontSize: 14.5, color: c.primary, textDecorationLine: 'underline' }}>{s.title ?? host(s.url)}</Text></Pressable>
      {s.supports ? <Text style={{ fontSize: 12, color: c.muted }}>{s.supports}</Text> : null}{s.type ? <Text style={{ fontSize: 12, color: c.muted }}>{s.type}</Text> : null}
    </View>)}
  </View>;
}

// ---------- EditorialText: source-authored Markdown-like text, presented without changing it ----------

const plain = (t: string) => t.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').trim();
function Inline({ text, style }: { text: string; style?: object }) {
  return <Text style={style}>{text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean).map((p, i) => p.startsWith('**') && p.endsWith('**') ? <Text key={i} style={{ fontFamily: fonts.uiBold }}>{p.slice(2, -2)}</Text>
    : p.startsWith('*') && p.endsWith('*') ? <Text key={i} style={{ fontStyle: 'italic' }}>{p.slice(1, -1)}</Text> : <Fragment key={i}>{p}</Fragment>)}</Text>;
}
const glyphFor = (title: string) => { const t = title.toLowerCase();
  return /work|study|career|craft/.test(t) ? 'briefcase' : /relationship|belonging|love|famil/.test(t) ? 'heart' : /money|resource|body/.test(t) ? 'coins' : /practice|reading/.test(t) ? 'spread' : /archive|histor/.test(t) ? 'scroll' : /detail|notice|symbol|look/.test(t) ? 'eye' : /lesson/.test(t) ? 'lightbulb' : /upright/.test(t) ? 'card' : /reversed/.test(t) ? 'reversed' : /question/.test(t) ? 'quote' : /ritual|journal/.test(t) ? 'quill' : /misconception/.test(t) ? 'key' : /last word/.test(t) ? 'crescent' : 'sparkle'; };

function Paragraph({ lines, first }: { lines: string[]; first?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, chapter = React.useContext(ChapterContext);
  const label = /^\*\*([^*]{2,40}):\*\*\s*(.*)$/.exec(lines[0] ?? '');
  if (label) return <View style={{ gap: 3, paddingLeft: 12, borderLeftWidth: 2, borderColor: mixColor(c.primary, 0.5, c.border) }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: c.secondary }}>{label[1]}</Text><Inline text={[label[2], ...lines.slice(1)].join(' ')} style={{ fontSize: 15, lineHeight: 25, color: c.text }} /></View>;
  const text = lines.join('\n'), base = { fontSize: 15, lineHeight: 25.5, color: c.text };
  if (chapter === 'symbolism') return <View style={{ borderLeftWidth: 2, borderColor: c.selectedBorder ?? c.primary, paddingVertical: 9, paddingLeft: 15, backgroundColor: mixColor(c.primary, 0.04) }}><Inline text={text} style={base} /></View>;
  if (chapter === 'inYourLife') return <View style={{ paddingBottom: 10, borderBottomWidth: 1, borderColor: c.border }}><Inline text={text} style={base} /></View>;
  if (chapter === 'story' && first) { const m = /^(\W*)(\w)([\s\S]*)$/.exec(text);
    if (m) return <Text style={base}>{m[1]}<Text style={{ fontFamily: fonts.editorialItalic, fontSize: 40, lineHeight: 40, color: c.primary }}>{m[2]}</Text><Inline text={m[3]!} style={base} /></Text>; }
  return <Inline text={text} style={base} />;
}
type Block = { heading: number; lines: string[] };
export function EditorialText({ text }: { text: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const blocks: Block[] = []; let lines: string[] = [];
  const flush = () => { if (lines.length) { blocks.push({ heading: 0, lines }); lines = []; } };
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) { const h = /^(#{2,4})\s+(.+)$/.exec(line); if (h) { flush(); blocks.push({ heading: h[1]!.length, lines: [h[2]!] }); } else if (!line.trim()) flush(); else lines.push(line); }
  flush();
  const lead: Block[] = [], sections: { title: string; body: Block[] }[] = []; let title = '';
  for (const b of blocks) { if (b.heading === 2 && !title && !sections.length && !lead.length) title = b.lines[0]!; else if (b.heading) sections.push({ title: b.lines[0]!, body: [] }); else (sections.length ? sections[sections.length - 1]!.body : lead).push(b); }
  const tones = ['chart1', 'chart3', 'chart5', 'chart7'];
  return <View style={{ gap: 14 }}>
    {title ? <Inline text={title} style={{ fontFamily: fonts.editorial, fontSize: 20, color: c.text }} /> : null}
    {lead.length > 0 && <View style={{ gap: 12 }}>{lead.map((b, i) => i === 0 && sections.length ? <Inline key={i} text={b.lines.join('\n')} style={{ fontFamily: fonts.editorial, fontSize: 18, lineHeight: 28.5, color: c.text }} /> : <Paragraph key={i} lines={b.lines} first={i === 0} />)}</View>}
    {sections.map((s, i) => { const [name, detail] = s.title.split(' · '), tone = (c as unknown as Record<string, string>)[tones[i % 4]!] ?? c.primary;
      return <View key={i} style={{ gap: 10, padding: 15, borderRadius: 16, borderWidth: 1, borderTopWidth: 2, borderColor: c.border, borderTopColor: tone, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}>
        <CssGradient css={`radial-gradient(circle at 100% 0%, ${mixColor(tone, 0.09)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><IconTile name={glyphFor(name!)} size={28} glyph={14} tone={(((i * 2) % 8) + 1) as 1} />
          <View style={{ flex: 1, gap: 2 }}><Inline text={name!} style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }} />{detail ? <Text style={{ fontSize: 12, color: c.muted }}>{detail.split(/,\s*/).join(' · ')}</Text> : null}</View></View>
        {s.body.map((b, k) => <Paragraph key={k} lines={b.lines} />)}
      </View>; })}
  </View>;
}
function EditorialValue({ value }: { value: unknown }): React.ReactElement | null {
  const { theme } = useTheme();
  const c = theme.c;
  if (typeof value === 'string') return <EditorialText text={value} />;
  if (Array.isArray(value)) return <View style={{ gap: 8 }}>{value.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ color: c.primary }}>•</Text><View style={{ flex: 1 }}><EditorialValue value={x} /></View></View>)}</View>;
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>, fields = Object.entries(o).filter(([, x]) => x !== null && x !== undefined && x !== '' && (!Array.isArray(x) || x.length));
    const fieldList = (skip: string[]) => <View style={{ gap: 12 }}>{fields.filter(([k]) => !skip.includes(k)).map(([k, x]) => <View key={k} style={{ gap: 6 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text }}>{fieldLabel(k)}</Text><EditorialValue value={x} /></View>)}</View>;
    if ('body' in o) return <View style={{ gap: 12 }}>{typeof o.subtitle === 'string' && <Text style={{ fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>{o.subtitle}</Text>}{typeof o.body === 'string' && <EditorialText text={o.body} />}{fieldList(['title', 'subtitle', 'body'])}</View>;
    return fieldList(['title']);
  }
  return null;
}
