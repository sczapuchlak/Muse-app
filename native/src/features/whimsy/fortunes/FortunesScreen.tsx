import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, Share, Switch, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { todayInTimeZone } from '@/lib/dates';
import type { FortuneAssignment, SavedDiscovery } from '@/lib/whimsy/models';
import { chooseFortune, curiosityBatchSize, curiosityCategoryAccents, curiosityPage, fortuneById, fortuneCategories, fortuneKinds, fortuneLabels, highStakesQuestion, safeSourceUrl, type FortuneContent, type FortuneKind } from '@/lib/whimsy/fortunes';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Screen, Sheet } from '@native/components/Screen';
import { useTabBack } from '@native/components/useTabBack';
import { ModuleNav } from '@native/components/ModuleNav';
import { CssGradient } from '@native/components/CssGradient';
import { ChoiceMenu, MuseButton, mixColor } from '@native/components/MusePrimitives';
import { SearchPill } from '@native/features/envision/compass/parts';
import { currentProfile } from '@native/data/stores';
import { skyTheme, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { Mark, chart } from '@native/features/whimsy/observatory/parts';
import { FortuneObject } from './FortuneObject';
import { Keepsake } from './Keepsake';
import { BigHeading, ColorLabel, GhostButton, SaveButton, Stage, StageButton, Table, TextButton, looks, stageInk } from './parts';
import { keepDiscovery, openDraw, removeDiscovery, setFortuneWidget, useFortunes, uuid } from './store';

type Section = FortuneKind | 'collection';
type FunTab = Section | 'side-quests';
/** WhimsyFoundation's fortuneFunTabs: Side Quests and each Fortunes & Nonsense experience in one bar. */
export const funTabs = (count?: number) => [{ id: 'side-quests', label: 'Weekly Side Quests', icon: 'rituals' }, { id: 'cookie', label: 'Fortune Cookie', icon: 'meals' }, { id: 'oracle', label: 'The Oracle', icon: 'sparkle' }, { id: 'prophecy', label: 'Tiny Prophecies', icon: 'notes' }, { id: 'curiosity', label: 'Curiosities', icon: 'archive' }, { id: 'collection', label: count !== undefined ? `Your Collection ${count}` : 'Your Collection', icon: 'favorite' }] as { id: FunTab; label: string; icon: string }[];
const actions: Record<FortuneKind, string> = { cookie: 'Crack Open Your Fortune', oracle: 'Ask the Oracle', prophecy: 'Unseal Your Prophecy', curiosity: 'Discover a Curiosity' };
const another: Record<FortuneKind, string> = { cookie: 'Another Cookie', oracle: 'Ask Again', prophecy: 'Another Prophecy', curiosity: 'Another Curiosity' };
const warning = 'The Oracle is for entertainment, not health, safety, legal, or financial decisions. A qualified person can help with consequential choices.';
type OpenAttempt = { record: Omit<FortuneAssignment, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>; commandId: string; daily: boolean };
type SaveAttempt = { record: Omit<SavedDiscovery, 'userId' | 'createdAt' | 'updatedAt' | 'revision'>; commandId: string };

/** Fortunes & Nonsense (components/whimsy/FortunesExperience): hidden from navigation, as on the web, but its link still opens. */
export function FortunesScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const q = useLocalSearchParams<{ view?: string }>();
  const { width: screenW } = useWindowDimensions();
  const { records, loaded, error: loadError, retry } = useFortunes();
  const timeZone = currentProfile().timeZone ?? 'UTC', today = todayInTimeZone(timeZone);
  const requested = q.view;
  const [section, setSection] = useState<Section>(requested === 'oracle' || requested === 'prophecy' || requested === 'curiosity' || requested === 'collection' ? requested : 'cookie');
  const [active, setActive] = useState<FortuneAssignment | null>(null), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [question, setQuestion] = useState('');
  const [pendingOpen, setPendingOpen] = useState<OpenAttempt | null>(null), [pendingSave, setPendingSave] = useState<SaveAttempt | null>(null);
  const [collectionSearch, setCollectionSearch] = useState(''), [collectionKind, setCollectionKind] = useState(''), [collectionCategory, setCollectionCategory] = useState(''), [collectionSort, setCollectionSort] = useState<'newest' | 'oldest'>('newest');
  const [curiositySearch, setCuriositySearch] = useState(''), [curiosityCategory, setCuriosityCategory] = useState(''), [curiosityLimit, setCuriosityLimit] = useState(curiosityBatchSize);
  const [animating, setAnimating] = useState(false), [charge, setCharge] = useState(0), [display, setDisplay] = useState(false), [widgetCommand, setWidgetCommand] = useState<{ enabled: boolean; id: string } | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null), holdTimer = useRef<ReturnType<typeof setInterval> | null>(null), holdTriggered = useRef(false);
  useEffect(() => { if (requested === 'cookie' || requested === 'oracle' || requested === 'prophecy' || requested === 'curiosity' || requested === 'collection') setSection(requested); }, [requested]);
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current); if (holdTimer.current) clearInterval(holdTimer.current); }, []);
  useEffect(() => { if (!animating) return; const t = setTimeout(() => setAnimating(false), 800); return () => clearTimeout(t); }, [animating]);
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(''), 4500); return () => clearTimeout(t); }, [message]);

  const curiosities = curiosityPage(curiositySearch, curiosityCategory, curiosityLimit);
  const assigned = records?.fortunes.find((f) => f.date === today && f.kind === 'cookie' && (!f.slot || f.slot === 'daily'));
  const saved = records?.saved.find((s) => s.assignmentId === active?.id);
  const historical: FortuneContent | null = saved?.snapshot && active ? { id: active.content.contentId, version: active.content.version, experience: 'fortunes', category: active.kind === 'curiosity' ? 'curiosity' : saved.category ?? '', state: 'published', title: saved.snapshot.title, body: saved.snapshot.body, metadata: { kind: active.kind, category: saved.category ?? '' }, tags: [], sources: safeSourceUrl(saved.snapshot.sourceUrl) ? [{ url: safeSourceUrl(saved.snapshot.sourceUrl)!, name: 'Original source', license: 'Historical link', verifiedAt: saved.savedAt }] : [] } : null;
  const current = active && section === active.kind ? (fortuneById(active.content.contentId) ?? historical) : null;
  const kindOf = (item: SavedDiscovery) => records?.fortunes.find((f) => f.id === item.assignmentId)?.kind;
  const collection = (records?.saved ?? []).filter((item) => { const a = records?.fortunes.find((f) => f.id === item.assignmentId); const content = fortuneById(a?.content.contentId ?? ''); const kind = a?.kind ?? ''; const category = item.category || content?.metadata.category || ''; return (!collectionKind || kind === collectionKind) && (!collectionCategory || category === collectionCategory) && (!collectionSearch || [item.snapshot?.title, item.snapshot?.body, item.note, item.question, category].join(' ').toLowerCase().includes(collectionSearch.toLowerCase())); }).sort((a, b) => collectionSort === 'newest' ? b.savedAt.localeCompare(a.savedAt) : a.savedAt.localeCompare(b.savedAt));
  const categories = [...new Set((records?.saved ?? []).map((item) => item.category || fortuneById(records?.fortunes.find((f) => f.id === item.assignmentId)?.content.contentId ?? '')?.metadata.category).filter((v): v is string => !!v))];
  const widget = records?.widgets.find((w) => w.experience === 'fortunes');
  const showError = (e: unknown) => setError(e instanceof Error ? e.message : 'That action could not be saved. Please retry.');

  async function open(kind: FortuneKind, daily = false, chosen?: FortuneContent) {
    if (busy) return; setError(''); setMessage('');
    if (daily && assigned) { setActive(assigned); setSection('cookie'); setAnimating(false); return; }
    let attempt = pendingOpen?.record.kind === kind && pendingOpen.daily === daily ? pendingOpen : null;
    if (!attempt) {
      const existing = new Set((records?.fortunes ?? []).filter((f) => f.kind === kind).slice(-8).map((f) => f.content.contentId));
      let content: FortuneContent; try { content = chosen ?? chooseFortune(kind, [...existing]); } catch (e) { showError(e); return; }
      attempt = { record: { id: uuid(), date: today, timeZone, kind, content: { contentId: content.id, version: content.version }, shownAt: new Date().toISOString(), ...(daily ? {} : { slot: uuid() }), category: content.metadata.category }, commandId: uuid(), daily };
    }
    setPendingOpen(attempt); setBusy(true);
    try { const result = await openDraw(attempt.record, attempt.commandId, daily, records?.fortunes ?? []); setActive(result); setSection(kind); setPendingOpen(null); setAnimating(true); }
    catch (e) { showError(e); } finally { setBusy(false); }
  }
  async function save() {
    if (!active || !current || busy) return;
    const source = current.sources[0]?.url;
    const attempt = pendingSave?.record.assignmentId === active.id ? pendingSave : { record: { id: uuid(), date: active.date, timeZone: active.timeZone, assignmentId: active.id, savedAt: new Date().toISOString(), category: current.metadata.category, ...(active.kind === 'oracle' && question.trim() ? { question: question.trim() } : {}), note: '', snapshot: { title: current.title, body: current.body, ...(source ? { sourceUrl: source } : {}) } }, commandId: uuid() };
    setPendingSave(attempt); setBusy(true); setError('');
    try { await keepDiscovery(attempt.record, 0, attempt.commandId); setPendingSave(null); setMessage('Saved to your collection.'); } catch (e) { showError(e); } finally { setBusy(false); }
  }
  async function remove(item: SavedDiscovery) { if (busy) return; setBusy(true); setError(''); try { await removeDiscovery(item); setMessage('Removed from your collection.'); } catch (e) { showError(e); } finally { setBusy(false); } }
  async function updateNote(item: SavedDiscovery, note: string) { if (busy) return false; setBusy(true); setError(''); try { await keepDiscovery({ ...item, note: note.trim() }, item.revision, uuid()); setMessage('Your note is saved.'); return true; } catch (e) { showError(e); return false; } finally { setBusy(false); } }
  async function updateWidget(enabled: boolean) {
    if (busy) return; const attempt = widgetCommand?.enabled === enabled ? widgetCommand : { enabled, id: uuid() }; setWidgetCommand(attempt); setBusy(true); setError('');
    try { await setFortuneWidget(enabled, widget, attempt.id); setWidgetCommand(null); setMessage(enabled ? 'Daily Fortune will appear in Daily Edit.' : 'Daily Fortune is hidden from Daily Edit.'); } catch (e) { showError(e); } finally { setBusy(false); }
  }
  /** Copy and Share both open the share sheet, which carries Copy (there is no clipboard module in the app). */
  async function share(text: string) { try { await Share.share({ title: 'A little Muse surprise', message: text }); } catch (e) { showError(e); } }
  function holdStart() {
    if (hold.current || holdTriggered.current || busy || !loaded) return;
    const start = Date.now(); setCharge(0.01);
    holdTimer.current = setInterval(() => setCharge(Math.min(1, (Date.now() - start) / 800)), 16);
    hold.current = setTimeout(() => { hold.current = null; holdTriggered.current = true; if (holdTimer.current) clearInterval(holdTimer.current); holdTimer.current = null; setCharge(1); void open('oracle').finally(() => setCharge(0)); }, 800);
  }
  function holdEnd() { if (hold.current) clearTimeout(hold.current); hold.current = null; if (holdTimer.current) clearInterval(holdTimer.current); holdTimer.current = null; if (!holdTriggered.current) setCharge(0); holdTriggered.current = false; }
  function select(value: FunTab) {
    if (value === 'side-quests') { router.push('/side-quests'); return; }
    holdEnd(); setSection(value); router.setParams({ view: value }); setActive(null); setError(''); setMessage(''); setPendingOpen(null);
  }

  const back = useTabBack(section, select);
  const artWidth = Math.min(current ? 236 : 283, screenW - 72);
  const stage = section !== 'collection' ? section : null;
  return <Screen onBack={back} title="Fortunes & Nonsense" subtitle="Wisdom is optional. Drama is guaranteed." back onRefresh={() => void retry()}
    toolbar={<ModuleNav ns="fun" value={section as FunTab} onChange={select} tabs={funTabs(records?.saved.length ?? 0)} />}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 15, color: skyTheme(theme).c.muted }}>A cabinet of little surprises</Text>
      <MuseButton height={38} accessibilityLabel="Fortunes display settings" onPress={() => setDisplay(true)} style={{ paddingHorizontal: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="settings" size={16} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.5, color: c.text }}>Daily Edit</Text></View></MuseButton>
    </View>
    {loadError ? <Notice text={loadError} onRetry={() => void retry()} /> : null}
    {error ? <Notice text={error} onRetry={() => { if (pendingOpen) void open(pendingOpen.record.kind, pendingOpen.daily); else if (pendingSave) void save(); else void retry(); }} /> : null}

    {stage ? <Stage kind={stage}>
      <BigHeading {...looks[stage]} kicker={fortuneLabels[stage]} />
      {stage === 'oracle' ? <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.text }}>Your question <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>optional</Text></Text>
        <TextInput accessibilityLabel="Your question" value={question} maxLength={500} onChangeText={setQuestion} placeholder="What would you like to ask?" placeholderTextColor={c.muted}
          style={{ fontFamily: fonts.ui, minHeight: 42, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontSize: 15 }} />
      </View> : null}
      {stage === 'curiosity' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <View style={{ flexBasis: '100%' }}><SearchPill label="Search curiosities" value={curiositySearch} onChange={(v) => { setCuriositySearch(v); setCuriosityLimit(curiosityBatchSize); }} placeholder="A fact, category, or tag" /></View>
        <ChoiceMenu label="Category" value={curiosityCategory} options={[{ id: '', label: 'All categories' }, ...fortuneCategories('curiosity').map((x) => ({ id: x, label: x }))]} onSelect={(v) => { setCuriosityCategory(v); setCuriosityLimit(curiosityBatchSize); }} />
      </View> : null}
      <Table kind={stage}>
        <FortuneObject key={`${stage}-${active?.id ?? 'sealed'}`} kind={stage} revealed={!!current} animating={animating} charge={charge} disabled={busy || !loaded} width={artWidth}
          label={current ? `Draw another ${fortuneLabels[stage]}` : actions[stage]} onOpen={() => void open(stage)} />
      </Table>
      {current ? <Reveal key={active?.id} kind={stage} content={current} animating={animating} question={question}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
          <StageButton kind={stage} label={another[stage]} disabled={busy} onPress={() => void open(stage)} />
          <SaveButton saved={!!saved} disabled={busy} onPress={() => void save()} />
          <GhostButton label="Copy" parchment={stage === 'cookie'} disabled={busy} onPress={() => void share(current.body)} />
          <GhostButton label="Share" parchment={stage === 'cookie'} disabled={busy} onPress={() => void share(current.body)} />
          {stage === 'oracle' ? <TextButton label="New question" disabled={busy} onPress={() => { setQuestion(''); setActive(null); }} /> : null}
        </View>
      </Reveal> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
        <StageButton kind={stage} label={busy ? 'Opening…' : actions[stage]} disabled={busy || !loaded} onPress={() => void open(stage)} />
        {stage === 'oracle' ? <Pressable accessibilityRole="button" accessibilityLabel="Consult the Oracle: press and hold briefly, or use Ask the Oracle" disabled={busy || !loaded} onPressIn={holdStart} onPressOut={holdEnd}
          style={({ pressed }) => ({ minHeight: 42, paddingHorizontal: 15, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.surfaceSubtle : c.surfaceControl, justifyContent: 'center' })}>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: 14, color: c.text }}>Press and hold briefly</Text></Pressable> : null}
        {stage === 'oracle' && charge > 0 ? <View accessibilityLabel="Oracle consultation progress" style={{ width: 110, height: 5, borderRadius: 3, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}><View style={{ width: `${charge * 100}%`, height: 5, backgroundColor: c.secondary }} /></View> : null}
        {stage === 'cookie' ? <GhostButton label={assigned ? 'Revisit today’s fortune' : 'Open today’s fortune'} disabled={busy || !loaded} onPress={() => void open('cookie', true)} /> : null}
      </View>}
      {animating ? <View style={{ alignItems: 'center' }}><TextButton label="Skip animation" onPress={() => setAnimating(false)} /></View> : null}
      {stage === 'curiosity' ? <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {curiosities.items.map((item) => <Drawer key={item.id} item={item} on={current?.id === item.id} disabled={busy || !loaded} onPress={() => void open('curiosity', false, item)} />)}
          {!curiosities.total ? <Text style={{ fontSize: 14, color: c.muted }}>No curiosities match this search.</Text> : null}
        </View>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 10 }}>
          <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.9, textTransform: 'uppercase', color: c.muted }}>Showing {curiosities.items.length} of {curiosities.total} curiosities</Text>
          {curiosities.items.length < curiosities.total ? <MuseButton height={42} onPress={() => setCuriosityLimit((n) => n + curiosityBatchSize)} style={{ paddingHorizontal: 16, borderColor: c.selectedBorder }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 14, color: c.text }}>Discover More Curiosities</Text><Icon name="sparkle" size={16} color={c.text} /></View></MuseButton> : null}
        </View>
      </> : null}
    </Stage> : null}

    {section === 'collection' ? <View style={{ gap: 14, padding: 18, borderRadius: 26, borderWidth: 1, borderColor: c.border, borderTopColor: c.edge, backgroundColor: c.surface, overflow: 'hidden' }}>
      <CssGradient css={`radial-gradient(70% 60% at 0% 0%, ${mixColor(chart(theme, 5), 0.16)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
      <CssGradient css={`radial-gradient(60% 60% at 100% 100%, ${mixColor(chart(theme, 4), 0.12)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
      <BigHeading icon="keepsake" tone={4} title="Your Curiosity Collection" description="Little artifacts you chose to keep: fortunes, verdicts, prophecies and curiosities." ruled={false} />
      {records?.saved.length ? <View accessibilityLabel="What you have kept" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {fortuneKinds.map((kind) => { const n = records.saved.filter((s) => kindOf(s) === kind).length; const on = collectionKind === kind; return n ? <Pressable key={kind} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setCollectionKind(on ? '' : kind)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? mixColor(c.primary, 0.12, c.surfaceControl) : c.surfaceControl, opacity: pressed ? 0.8 : 1 })}>
          <Mark icon={looks[kind].icon} tone={looks[kind].tone} size="sm" /><Text style={{ fontFamily: fonts.editorialNumeric, fontSize: 16, color: c.text }}>{n}</Text><Text style={{ fontSize: 13, color: c.text }}>{fortuneLabels[kind]}</Text>
        </Pressable> : null; })}
      </View> : null}
      <View style={{ gap: 8 }}>
        <SearchPill label="Search saved discoveries" value={collectionSearch} onChange={setCollectionSearch} placeholder="Search saved discoveries…" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <ChoiceMenu label="Experience" value={collectionKind} options={[{ id: '', label: 'All' }, ...fortuneKinds.map((k) => ({ id: k, label: fortuneLabels[k] }))]} onSelect={setCollectionKind} />
          <ChoiceMenu label="Category" value={collectionCategory} options={[{ id: '', label: 'All categories' }, ...categories.map((x) => ({ id: x, label: x }))]} onSelect={setCollectionCategory} />
          <ChoiceMenu label="Sort" value={collectionSort} options={[{ id: 'newest', label: 'Newest first' }, { id: 'oldest', label: 'Oldest first' }]} onSelect={(v) => setCollectionSort(v as 'newest' | 'oldest')} />
        </View>
      </View>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.9, textTransform: 'uppercase', color: c.muted }}>{collection.length} {collection.length === 1 ? 'discovery' : 'discoveries'}</Text>
      {!collection.length ? (records?.saved.length
        ? <View style={{ padding: 18, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, gap: 4 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 17, textAlign: 'center', color: c.text }}>Nothing matches these filters</Text><Text style={{ fontSize: 14, textAlign: 'center', color: c.muted }}>Try another kind, category or search.</Text></View>
        : <View style={{ alignItems: 'center', gap: 10, padding: 22 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}><Mark icon="cookie" tone={4} size="lg" /><Mark icon="crystal" tone={1} size="lg" /><Mark icon="letter" tone={6} size="lg" /></View>
          <Text style={{ fontFamily: fonts.display, fontSize: 21, textAlign: 'center', color: c.text }}>An empty cabinet, for now.</Text>
          <Text style={{ fontSize: 14, lineHeight: 20, textAlign: 'center', color: c.muted }}>Crack a cookie, ask the Oracle or open a drawer. When something makes you grin, keep it and it will live here.</Text>
        </View>) : null}
      <View style={{ gap: 12 }}>
        {collection.map((item) => { const source = records?.fortunes.find((f) => f.id === item.assignmentId), content = fortuneById(source?.content.contentId ?? ''); return <Keepsake key={item.id} item={item} kind={source?.kind} content={content} busy={busy}
          onReopen={source ? () => { setSection(source.kind); setActive(source); } : undefined}
          onRemove={() => void remove(item)}
          onSaveNote={(note) => updateNote(item, note)} />; })}
      </View>
    </View> : null}

    {message ? <View accessibilityLiveRegion="polite" style={{ alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.secondary, 0.4, c.border), backgroundColor: mixColor(c.secondary, 0.1, c.surface) }}><Text style={{ fontSize: 13.5, color: c.text }}>{message}</Text></View> : null}

    <Sheet visible={display} title="Fortunes display" onClose={() => setDisplay(false)}>
      <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 14.5, color: c.muted }}>Keep a little of Fortunes in your daily view.</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Show on Daily Edit</Text>
          <Switch value={!!widget?.enabled} disabled={!loaded || busy} onValueChange={(v) => void updateWidget(v)} trackColor={{ true: c.selectedBorder }} /></View>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: c.muted }}>{busy && widgetCommand ? 'Saving preference…' : !loaded ? 'Available once your preferences load.' : widget?.enabled ? 'Shown in Daily Edit.' : 'Hidden from Daily Edit.'}</Text>
      </View>
    </Sheet>
  </Screen>;
}

function Notice({ text, onRetry }: { text: string; onRetry: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
    <Text style={{ flex: 1, fontSize: 14, color: c.text }}>{text}</Text><TextButton label="Retry" onPress={onRetry} />
  </View>;
}

/** .muse-fortune-reveal: the result card, in the experience's own finish, arriving with its own motion. */
function Reveal({ kind, content, animating, question, children }: { kind: FortuneKind; content: FortuneContent; animating: boolean; question: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, ink = stageInk(theme, kind), accent = curiosityCategoryAccents[content.metadata.category];
  const t = useRef(new Animated.Value(animating ? 0 : 1)).current;
  useEffect(() => { if (animating) Animated.timing(t, { toValue: 1, duration: kind === 'prophecy' ? 700 : kind === 'oracle' ? 550 : 600, easing: Easing.out(Easing.ease), useNativeDriver: true }).start(); }, []);
  const motion = kind === 'oracle' ? { opacity: t } : kind === 'prophecy' ? { opacity: t, transform: [{ scaleY: t.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }) }], transformOrigin: 'top' } : { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }] };
  const parchment = kind === 'cookie';
  const r = kind === 'prophecy' ? { borderTopLeftRadius: 5, borderTopRightRadius: 20, borderBottomRightRadius: 5, borderBottomLeftRadius: 20 } : { borderRadius: 20 };
  const fg = parchment ? '#493421' : c.text;
  const source = kind === 'curiosity' ? safeSourceUrl(content.sources[0]?.url) : null;
  return <Animated.View style={[{ alignItems: 'center', gap: 12, padding: 18, borderWidth: 1, borderTopColor: parchment ? '#c8a86a' : c.secondary, borderColor: parchment ? '#c8a86a' : mixColor(ink, 0.55, c.border), backgroundColor: parchment ? undefined : c.surfaceRaised, overflow: 'hidden', shadowColor: parchment ? '#000' : ink, shadowOpacity: parchment ? 0.2 : 0.5, shadowRadius: parchment ? 14 : 22, shadowOffset: { width: 0, height: parchment ? 12 : 20 } }, r, motion as never]}>
    {parchment ? <CssGradient css="linear-gradient(120deg, #fff8e9, #f0dfb9)" style={{ position: 'absolute', inset: 0 }} /> : kind === 'oracle' ? <CssGradient css={`radial-gradient(ellipse at 50% 0%, ${mixColor(c.secondary, 0.12)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
      : <CssGradient css={`radial-gradient(90% 80% at 50% 0%, ${mixColor(ink, 0.14)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />}
    <ColorLabel color={accent}>{content.metadata.category}</ColorLabel>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 28, textAlign: 'center', color: fg }}>{content.title}</Text>
    <Text selectable style={{ fontFamily: fonts.editorial, fontSize: 17.5, lineHeight: 27, textAlign: 'center', color: fg }}>{content.body}</Text>
    {source ? <TextButton label={`Source: ${content.sources[0].name} ↗`} color={c.text} onPress={() => void Linking.openURL(source)} /> : null}
    {kind === 'oracle' && question.trim() && highStakesQuestion(question) ? <Text style={{ fontSize: 13.5, lineHeight: 19, textAlign: 'center', color: c.muted }}>{warning}</Text> : null}
    {children}
  </Animated.View>;
}

/** .muse-fortune-drawer: a cabinet drawer with a coloured label edge and a brass pull. */
function Drawer({ item, on, disabled, onPress }: { item: FortuneContent; on: boolean; disabled: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, accent = curiosityCategoryAccents[item.metadata.category] ?? chart(theme, 2);
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${item.title}, open drawer`} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, minHeight: 118, gap: 6, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 34, borderRadius: 16, borderWidth: on ? 2 : 1, borderLeftWidth: 4, borderColor: on ? accent : c.border, borderLeftColor: accent, backgroundColor: c.surfaceSubtle, overflow: 'hidden', transform: [{ translateY: pressed ? -3 : 0 }], shadowColor: accent, shadowOpacity: pressed ? 0.5 : 0, shadowRadius: 13 })}>
    <CssGradient css={`linear-gradient(180deg, ${mixColor(accent, 0.1)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    <ColorLabel color={accent}>{item.metadata.category}</ColorLabel>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 17, lineHeight: 21, color: c.text }}>{item.title}</Text>
    <View style={{ position: 'absolute', left: '50%', bottom: 12, width: 34, height: 8, marginLeft: -17, borderRadius: 999, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 2, shadowOffset: { width: 0, height: 2 } }}>
      <CssGradient css={`linear-gradient(180deg, ${mixColor(accent, 0.6, '#ffffff')}, ${mixColor(accent, 0.7, '#000000')})`} style={{ position: 'absolute', inset: 0 }} />
    </View>
  </Pressable>;
}
