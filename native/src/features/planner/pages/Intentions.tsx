import { CardSky } from '@native/components/CardSky';
import { isHidden } from '@/lib/module-visibility';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Defs, LinearGradient as SvgLG, Stop, Text as SvgText } from 'react-native-svg';
import { createTask } from '@/lib/planner';
import { projectEvents } from '@/lib/planner-occurrences';
import { rhythmLabel } from '@/lib/rituals';
import { shiftDate, weekDates } from '@/lib/dates';
import { intentionName, intentionTense, intentionTitle, type IntentionPeriod, type IntentionRange } from '@/lib/intentions/periods';
import { aspirationHref, growthHref } from '@/lib/envision';
import { canAddItem, chosenIds, featuredIntentionLayouts, intentionDetail, intentionHeadline, intentionLayouts, kindOf, listPrompts, MAX_SECTIONS, moveSection, newSection, pageHasContent, promptSection, refStatus, removeSection, sectionKinds, seedIntentionLayout, switchIntentionLayout, writingPrompts,
  type IntentionLayoutId, type IntentionSection, type LinkItem, type Ref, type SectionContent, type SectionKindKey, type SectionType } from '@/lib/intentions/model';
import { missingTable, type IntentionPage } from '@/lib/intentions/persistence';
import { categoryInfo, choiceLabel, type Category } from '@/lib/inner-compass/categories';
import { periodLabel } from '@/lib/vision-boards/model';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { ChoiceMenu, MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { stores, useModule } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useAtlas } from '@native/features/envision/atlas/store';
import { useBucketEntries } from '@native/features/envision/BucketList';
import { useVisionBoards } from '@native/features/envision/vision/store';
import { CardPreview } from '@native/features/envision/vision/VisionBoards';
import { useCompass } from '@native/features/envision/compass/store';
import { PickerChip, go } from '@native/features/envision/compass/stories/parts';
import { AddItem, AddTrigger, Confirm, EmptyPage, IconBtn, Library, Line, Pill, Quiet, Writing, sectionPalette, useRGrad } from './kit';
import { BarButton, EntryBar, GrowthHero, GrowthHistory, LayoutList, LayoutTiles, PairLink, PeriodNav, useLayoutChoice, usePeriod, type HistoryRow, type PeriodPageProps } from './growth';
import { intentionStore, reviewStore } from './records';
import { PromptLibrary } from './PromptLibrary';

const uid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
const periodKey = 'muse.intentions.period';
const shortDate = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

/**
 * Life Atlas → Intentions (components/planner/intentions/Intentions.tsx): the "before" to Reflections' "after". One page per
 * week, month, quarter or year. It opens on the period's own card: one tap starts the chosen layout, or reopens what was
 * set. Everything is optional, and a page nobody wrote on is never saved.
 */
export function Intentions({ date, today, onDate, requestedPeriod, entry, onEntry }: PeriodPageProps) {
  const s = usePeriod({ storageKey: periodKey, fallback: 'month', date, today, onDate, requestedPeriod });
  return <View style={{ gap: 15 }}>
    <PeriodNav state={s} today={today} label="Intention" />
    <ChapterLoader key={`${s.range.period}/${s.range.start}`} range={s.range} today={today} entry={entry} onEntry={(to) => onEntry(to === 'here' ? { period: s.period, date: s.anchor } : to)} />
  </View>;
}

const historyRow = (p: IntentionPage): HistoryRow => ({ id: p.id, period: p.period, start: p.start, line: intentionHeadline(p.sections) || 'Your intentions' });
/** The question each period opens with. */
const asks = (r: IntentionRange) => (r.period === 'week' ? 'What would make this week feel right?' : r.period === 'month' ? `What do you want ${intentionName(r)} to feel like?` : r.period === 'quarter' ? `Where is ${intentionName(r)} taking you?` : `What are you imagining for ${intentionName(r)}?`);
const invites: Record<IntentionPeriod, string> = { week: 'Choose what matters, what comes first, and one thing to look forward to.', month: 'Set your focus, choose your priorities, and create the energy for what’s next.', quarter: 'Name the season, choose where your energy goes, and what you can let go of.', year: 'Pick a word, picture it going beautifully, and choose the dreams worth chasing.' };

/** One period's page. Every change shows at once and saves shortly after, in order, against the last saved revision. */
function ChapterLoader({ range, today, entry, onEntry }: { range: IntentionRange; today: string; entry?: string | null; onEntry: (to: { period: IntentionPeriod; date: string } | 'here' | null) => void }) {
  const choice = useLayoutChoice('intentions', range.period, featuredIntentionLayouts(range.period).concat(intentionLayouts));
  const { theme } = useTheme();
  const [held, setPage] = useState<IntentionPage | null | undefined>(undefined), [error, setError] = useState(''), [status, setStatus] = useState('');
  const saved = useRef<IntentionPage | null>(null), pending = useRef<IntentionPage | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), queue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => { let live = true;
    intentionStore.read(range.period, range.start).then((p) => { if (live) { saved.current = p; setPage(p); } })
      .catch((e) => { if (live) { setPage(null); setError(missingTable(e) ? 'Intentions isn’t available on this server yet. Your tasks and reflections are unaffected.' : e instanceof Error ? e.message : 'Intentions couldn’t load.'); } });
    return () => { live = false; }; }, [range.period, range.start]);
  const persist = useCallback((next: IntentionPage) => { queue.current = queue.current.then(async () => { setStatus('Saving…');
    try { const out = await intentionStore.save({ ...next, revision: saved.current?.revision ?? 0 }); saved.current = out; setPage((c) => c && c.id === out.id ? { ...c, revision: out.revision } : c); setStatus('Saved'); }
    catch (e) { setStatus(''); setError(e instanceof Error ? e.message : 'That didn’t save. Your words are still here.'); } }); }, []);
  const change = useCallback((fn: (p: IntentionPage) => IntentionPage, delay = 700) => {
    setPage((cur) => { if (!cur) return cur; const next = fn(cur); if (timer.current) clearTimeout(timer.current);
      if (!saved.current && !pageHasContent(next.sections)) { timer.current = null; pending.current = null; return next; }
      pending.current = next;
      timer.current = setTimeout(() => { timer.current = null; pending.current = null; persist(next); }, delay);
      return next; });
  }, [persist]);
  const saveNow = useCallback(() => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } if (pending.current) { const next = pending.current; pending.current = null; persist(next); } }, [persist]);
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); if (pending.current) persist(pending.current); } }, [persist]);
  // A page left before anything was put on it was never a page.
  const page = held && !entry && held.revision === 0 && !pageHasContent(held.sections) ? null : held;
  /** A new page is only a page once something is on it: nothing is saved here, the first words save it. */
  const begin = useCallback((layout: IntentionLayoutId) => { setPage({ id: uid(), period: range.period, start: range.start, end: range.end, sections: seedIntentionLayout(layout, uid), revision: 0 }); setStatus(''); }, [range.period, range.start, range.end]);
  const autoStart = entry === 'new' && page === null && !error;
  useEffect(() => { if (autoStart) begin(choice.id as IntentionLayoutId); }, [autoStart, begin, choice.id]);
  // Back (the screen's) closes the page: what was just typed goes now, before the history below reads it.
  useLayoutEffect(() => { if (!entry) saveNow(); }, [entry, saveNow]);
  const loadHistory = useCallback(async () => { await queue.current; return (await intentionStore.list()).filter((p) => pageHasContent(p.sections)).map(historyRow); }, []);
  async function clear() {
    if (!page) return;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; pending.current = null; }
    try { await queue.current; if (saved.current) await intentionStore.remove(page); saved.current = null; setPage(null); setStatus(''); onEntry(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'That page couldn’t be cleared.'); }
  }
  const tense = intentionTense(range, today), name = intentionTitle(range), written = !!page && pageHasContent(page.sections);
  const alert = error ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Text style={{ flexShrink: 1, fontSize: 13.5, color: theme.c.text }}>{error}</Text><Pill label="Dismiss" onPress={() => setError('')} /></View> : null;
  if (page === undefined || autoStart) return <>{alert}<Quiet>Opening this chapter…</Quiet></>;
  if (page && entry) return <>{alert}<Chapter page={page} range={range} tense={tense} status={status} change={change} saveNow={saveNow} onClear={() => void clear()} /></>;
  return <>{alert}
    <GrowthHero kind="intentions" eyebrow={tense === 'current' ? `This ${range.period}’s intention` : `${name} · Intention`} title={written ? intentionHeadline(page.sections, 90) : asks(range)}
      text={written ? intentionDetail(page.sections) || 'Set, and here whenever you want to come back to it.' : invites[range.period]}
      action={!page ? 'Set My Intention' : written ? (tense === 'past' ? 'View Intention' : 'View or Edit Intention') : 'Continue Writing'} icon={written ? 'openbook' : 'seedling'}
      note={tense === 'past' && !page ? 'This has passed. You can still write down what you meant it to be.' : undefined}
      onAction={() => { if (!page) begin(choice.id as IntentionLayoutId); onEntry('here'); }} />
    {!page && <LayoutTiles featured={featuredIntentionLayouts(range.period)} all={intentionLayouts} choice={choice} />}
    <GrowthHistory kind="intentions" load={loadHistory} exclude={`${range.period}/${range.start}`} onOpen={(r) => onEntry({ period: r.period, date: r.start })} />
    <ReflectionsLink range={range} />
  </>;
}

/** The same period in Reflections, under the same dates. Neither page needs the other to exist. */
function ReflectionsLink({ range }: { range: IntentionRange }) {
  const [exists, setExists] = useState<boolean | null>(null), name = intentionName(range);
  useEffect(() => { let live = true; reviewStore.read(range.period, range.start).then((r) => { if (live) setExists(!!r); }).catch(() => { if (live) setExists(null); }); return () => { live = false; }; }, [range.period, range.start]);
  return <PairLink word="After" label={exists ? `Read your ${name} reflection` : `Reflect on ${name}`} onPress={() => go(growthHref('reflections', range.period, range.start, exists ? 'open' : undefined))} />;
}

// ---------- The page ----------
type Change = (fn: (p: IntentionPage) => IntentionPage, delay?: number) => void;
type Lookups = ReturnType<typeof useLookups>;
type Choice = { id: string; title: string; category: Category; stance?: string };
/** Live records, read where they live. Nothing is copied into the page except a name snapshot per reference. */
function useLookups(range: IntentionRange) {
  const [planner, store] = useModule(stores.planner), [rituals] = useModule(stores.rituals);
  const atlas = useAtlas(), bucket = useBucketEntries(), vision = useVisionBoards(), compass = useCompass();
  const ps = planner.state;
  const events = useMemo(() => projectEvents(ps.events, ps.eventExceptions, range.start, range.end).filter((e) => e.status !== 'canceled'), [ps.events, ps.eventExceptions, range.start, range.end]);
  const all: Choice[] = useMemo(() => compass.discoveries.filter((d) => d.category === 'values' || d.category === 'character').map((d) => ({ id: d.id, title: d.title, category: d.category, stance: choiceLabel(d.category, 'stance', d.details.stance), archived: !!d.archivedAt })).filter((d) => !d.archived), [compass.discoveries]);
  return {
    aspirations: atlas.aspirations.filter((a) => a.status !== 'archived'), aspiration: (id: string) => atlas.aspirations.find((a) => a.id === id),
    rituals: rituals.state.rituals.filter((r) => r.status !== 'archived'), ritual: (id: string) => rituals.state.rituals.find((r) => r.id === id),
    dreams: bucket.entries.filter((e) => !e.archivedAt), dream: (id: string) => bucket.entries.find((e) => e.id === id),
    boards: vision.boards, board: (id: string) => vision.boards.find((b) => b.id === id),
    discoveries: all, discovery: (id: string) => compass.discoveries.find((d) => d.id === id),
    tasks: ps.tasks, task: (id: string) => ps.tasks.find((t) => t.id === id),
    events, event: (id: string) => ps.events.find((e) => e.id === id),
    workspaces: ps.workspaces, dispatch: store.dispatch, canEdit: planner.loaded && !planner.conflict,
  };
}
function liveLabel(r: Ref, L: Lookups): { label: string } | undefined {
  if (r.kind === 'aspiration') { const a = L.aspiration(r.id); return a && { label: a.title }; }
  if (r.kind === 'ritual') { const x = L.ritual(r.id); return x && { label: x.name }; }
  if (r.kind === 'bucket') { const d = L.dream(r.id); return d && { label: d.title }; }
  if (r.kind === 'board') { const b = L.board(r.id); return b && { label: b.title }; }
  if (r.kind === 'discovery') { const d = L.discovery(r.id); return d && { label: d.title }; }
  if (r.kind === 'task') { const t = L.task(r.id); return t && { label: t.title }; }
  const e = L.event(r.id); return e && { label: e.title };
}
const refHref = (r: Ref, range: IntentionRange) => r.kind === 'aspiration' ? aspirationHref(r.id) : r.kind === 'bucket' ? '/envision?view=bucket' : r.kind === 'board' ? `/envision?view=vision-boards&board=${r.id}` : r.kind === 'discovery' ? `/envision?view=inner-compass&d=${r.id}` : r.kind === 'ritual' ? '/rituals'
  : r.kind === 'event' ? `/planner?view=agenda&date=${r.date ?? range.start}` : '/planner';

function Chapter({ page, range, tense, status, change, saveNow, onClear }: { page: IntentionPage; range: IntentionRange; tense: string; status: string; change: Change; saveNow: () => void; onClear: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, L = useLookups(range), { width } = useWindowDimensions();
  // Read first, edit intentionally: a page with words opens as reading; Edit opens it, Save saves and returns to reading.
  const [editing, setEditing] = useState(() => !pageHasContent(page.sections));
  const [arranging, setArranging] = useState(false), [confirm, setConfirm] = useState<string | 'page' | null>(null), [adding, setAdding] = useState(false), [prompts, setPrompts] = useState(false), [layouts, setLayouts] = useState(false), sky = (theme.sky ?? theme).c;
  const usedQuestions = useMemo(() => new Set(page.sections.flatMap((x) => { const q = (x.content as { question?: string }).question; return q ? [q] : []; })), [page.sections]);
  const setSections = (fn: (s: IntentionSection[]) => IntentionSection[], delay?: number) => change((p) => ({ ...p, sections: fn(p.sections) }), delay);
  const update = (id: string, fn: (s: IntentionSection) => IntentionSection, delay?: number) => setSections((list) => list.map((s) => s.id === id ? fn(s) : s), delay);
  const visible = page.sections.filter((s) => arranging || !s.hidden), hiddenCount = page.sections.filter((s) => s.hidden).length;
  const cols = width >= 900 ? (range.period === 'month' || range.period === 'quarter' ? 3 : 2) : 1;
  const span = (s: IntentionSection) => cols === 1 ? 1 : spanOf(range.period, s, cols);
  const done = () => { setArranging(false); setAdding(false); setConfirm(null); setLayouts(false); };
  return <View style={{ gap: 13 }}>
    <EntryBar status={status}>
      {editing ? <BarButton label="Prompts" disabled={page.sections.length >= MAX_SECTIONS} onPress={() => setPrompts(true)} /> : null}
      {editing ? <BarButton label={arranging ? 'Done' : 'Arrange'} selected={arranging} onPress={() => { const on = !arranging; done(); setArranging(on); }} /> : null}
      <BarButton primary label={editing ? 'Save' : '✎ Edit'} onPress={() => { if (editing) { saveNow(); done(); } setEditing(!editing); }} />
    </EntryBar>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 9, borderBottomWidth: 1, borderColor: c.border }}>
      <Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 14.5, color: sky.text }}>{intentionTitle(range)}{tense === 'future' ? ' · Planned ahead' : ''}</Text>
      {editing && !arranging ? <Pill label="Change layout" onPress={() => setLayouts(!layouts)} /> : null}
    </View>
    {layouts ? <View style={{ gap: 8, padding: 12, ...theme.lift, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}><CardSky radius={18} /><Text style={{ fontSize: 13.5, lineHeight: 19, color: c.text }}><Text style={{ fontFamily: fonts.uiBold }}>Change the layout</Text> Everything you’ve written comes with you; empty sections are replaced.</Text><LayoutList layouts={intentionLayouts} onPick={(id) => { setSections((list) => switchIntentionLayout(list, id as IntentionLayoutId, uid).sections, 0); setLayouts(false); }} /></View> : null}
    <Grid cols={cols} items={visible} span={span} render={(s, i) => <SectionFrame key={s.id} section={s} index={i} period={range.period} arranging={arranging} first={i === 0} last={i === visible.length - 1}
      onTitle={(title) => update(s.id, (x) => ({ ...x, title }))}
      onCollapse={() => update(s.id, (x) => ({ ...x, collapsed: !x.collapsed }), 0)}
      onMove={(by) => setSections((list) => moveSection(list, s.id, by), 0)}
      onHide={() => update(s.id, (x) => ({ ...x, hidden: !x.hidden || undefined }), 0)}
      onRemove={() => { const r = removeSection(page.sections, s.id); if (r.needsConfirmation) setConfirm(s.id); else setSections(() => r.sections, 0); }}
      confirming={confirm === s.id} onConfirm={(yes) => { if (yes) setSections((list) => removeSection(list, s.id, true).sections, 0); setConfirm(null); }}>
      <SectionBody section={s} range={range} L={L} reading={!editing} onChange={(content, delay) => update(s.id, (x) => ({ ...x, content } as IntentionSection), delay)} />
    </SectionFrame>} />
    {visible.length === 0 && <EmptyPage text="A blank page, ready when you are." action={arranging ? undefined : { label: 'Add a section', onPress: () => { setEditing(true); setArranging(true); setAdding(true); } }} />}
    {!arranging && hiddenCount > 0 && <Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>{hiddenCount} hidden {hiddenCount === 1 ? 'section keeps its' : 'sections keep their'} words. <Text style={{ color: c.text, textDecorationLine: 'underline' }} onPress={() => { setEditing(true); setArranging(true); }}>Arrange sections</Text> to show {hiddenCount === 1 ? 'it' : 'them'}.</Text>}
    {arranging && <View style={{ gap: 12 }}>
      {page.sections.length < MAX_SECTIONS && (adding
        ? <Library items={sectionKinds.filter((k) => k.type !== 'compass' || !isHidden('inner-compass')).map((k) => ({ key: k.key, emoji: k.emoji, title: k.title, hint: k.hint }))} onPick={(key) => { setSections((list) => [...list, newSection(key as SectionKindKey, uid())], 0); setAdding(false); }} />
        : <AddTrigger label="Add a section" onPress={() => setAdding(true)} />)}
      {confirm === 'page' ? <Confirm title={`Clear the whole ${range.period}’s page?`} actions={[{ label: 'Clear page', destructive: true, onPress: () => { setConfirm(null); setArranging(false); onClear(); } }, { label: 'Keep it', onPress: () => setConfirm(null) }]}>
        {`${pageHasContent(page.sections) ? 'Everything written here is deleted.' : 'It has nothing written yet.'} Your aspirations, rituals, dreams, tasks and events stay exactly as they are.`}
      </Confirm> : <Text onPress={() => setConfirm('page')} style={{ fontSize: 13.5, color: c.muted, textDecorationLine: 'underline' }}>Clear this page…</Text>}
    </View>}
    {prompts && <PromptLibrary period={range.period} usedQuestions={usedQuestions} onClose={() => setPrompts(false)} onAdd={(p) => setSections((list) => list.length >= MAX_SECTIONS ? list : [...list, promptSection(p, uid())], 0)} />}
  </View>;
}
/** The period layouts (#119 Option A): which sections take the full row or two of three columns on a wide screen. */
function spanOf(period: IntentionPeriod, s: IntentionSection, cols: number): number {
  const k = kindOf(s).key, prompt = !!(s.content as { question?: string }).question;
  if (period === 'week') return s.type === 'theme' || (s.type === 'writing' && !prompt) ? cols : 1;
  if (period === 'month') return s.type === 'theme' || k === 'promise' ? cols : s.type === 'priorities' || k === 'intention' || s.type === 'list' ? 2 : 1;
  if (period === 'quarter') return s.type === 'theme' || s.type === 'aspirations' || (s.type === 'writing' && !prompt) || s.type === 'priorities' ? cols : 1;
  return s.type === 'theme' || (s.type === 'writing' && !prompt) || s.type === 'list' ? cols : 1;
}
/** A solid grid: rows packed in order, each row's cards stretched to equal height (no gaps). */
function Grid({ cols, items, span, render }: { cols: number; items: IntentionSection[]; span: (s: IntentionSection) => number; render: (s: IntentionSection, i: number) => React.ReactNode }) {
  const [w, setW] = useState(0), gap = 14;
  if (cols === 1) return <View style={{ gap: 12 }}>{items.map((s, i) => render(s, i))}</View>;
  const rows: { s: IntentionSection; i: number; n: number }[][] = [];
  let row: { s: IntentionSection; i: number; n: number }[] = [], used = 0;
  items.forEach((s, i) => { const n = Math.min(cols, span(s)); if (used + n > cols) { rows.push(row); row = []; used = 0; } row.push({ s, i, n }); used += n; });
  if (row.length) rows.push(row);
  const unit = (w - gap * (cols - 1)) / cols;
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap }}>
    {w > 0 && rows.map((r, ri) => { const left = cols - r.reduce((a, x) => a + x.n, 0); return <View key={ri} style={{ flexDirection: 'row', gap, alignItems: 'stretch' }}>
      {r.map((x, k) => { const n = x.n + (k === r.length - 1 ? left : 0); return <View key={x.s.id} style={{ width: unit * n + gap * (n - 1) }}>{render(x.s, x.i)}</View>; })}
    </View>; })}
  </View>;
}

function SectionFrame({ section: s, index, period, arranging, first, last, onTitle, onCollapse, onMove, onHide, onRemove, confirming, onConfirm, children }: {
  section: IntentionSection; index: number; period: IntentionPeriod; arranging: boolean; first: boolean; last: boolean; onTitle: (t: string) => void; onCollapse: () => void; onMove: (by: -1 | 1) => void; onHide: () => void; onRemove: () => void;
  confirming: boolean; onConfirm: (yes: boolean) => void; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, k = kindOf(s), sec = sectionPalette[index % 6], question = (s.content as { question?: string }).question;
  const banner = s.type === 'theme' && (period === 'month' || period === 'year'), bare = s.type === 'theme' && period === 'month';
  return <View accessibilityLabel={s.title} style={{ flexGrow: 1, gap: 10, padding: period === 'week' ? 12 : 14, paddingVertical: banner && period === 'year' ? 26 : undefined, borderRadius: 22, borderWidth: bare ? 0 : 1, borderTopWidth: bare ? 3 : period === 'year' && banner ? 4 : 3, borderColor: c.border, borderTopColor: sec, borderStyle: s.hidden ? 'dashed' : 'solid', backgroundColor: bare ? 'transparent' : c.surfaceSubtle, opacity: s.hidden ? 0.55 : 1 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: banner ? 'center' : 'flex-start' }}>
      <IconTile name={k.glyph} glyph={14} size={26} tone={k.tone as 1} />
      {arranging ? <Line label="Section title" value={s.title} onChange={onTitle} max={60} reading={false} style={{ fontFamily: fonts.editorialNumeric, fontSize: 17 }} />
        : <Text style={bare ? { fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: c.muted } : { flex: 1, fontFamily: fonts.uiBold, fontSize: 15.5, color: mixColor(sec, 0.7, c.text) }}>{s.title}</Text>}
      {arranging ? <View style={{ flexDirection: 'row', gap: 4 }}>
        <IconBtn label={`Move ${s.title} earlier`} glyph="↑" disabled={first} onPress={() => onMove(-1)} />
        <IconBtn label={`Move ${s.title} later`} glyph="↓" disabled={last} onPress={() => onMove(1)} />
        <IconBtn label={s.hidden ? `Show ${s.title}` : `Hide ${s.title} (keeps its words)`} icon={s.hidden ? 'eye-off' : 'eye'} pressed={!!s.hidden} onPress={onHide} />
        <IconBtn label={`Remove ${s.title}`} icon="trash" onPress={onRemove} />
      </View> : <Pressable accessibilityRole="button" accessibilityLabel={s.collapsed ? `Expand ${s.title}` : `Collapse ${s.title}`} hitSlop={6} onPress={() => { tap(); onCollapse(); }} style={{ width: 30, height: 30, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: s.collapsed ? '-90deg' : '0deg' }] }}><Icon name="chevron" size={15} color={c.text} /></Pressable>}
    </View>
    {confirming && <Confirm title={`Delete “${s.title}” and what’s written in it?`} actions={[{ label: 'Delete section and its content', destructive: true, onPress: () => onConfirm(true) }, { label: 'Hide instead', onPress: () => { onConfirm(false); onHide(); } }, { label: 'Cancel', onPress: () => onConfirm(false) }]}>Hiding keeps the words instead. Linked records stay where they are.</Confirm>}
    {(arranging || !s.collapsed) && <View style={{ gap: 10 }}>
      {question ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 15, lineHeight: 21, color: c.muted }}>{question}</Text> : null}
      {children}
    </View>}
  </View>;
}

// ---------- Section bodies ----------
type BodyProps = { section: IntentionSection; range: IntentionRange; L: Lookups; reading: boolean; onChange: (c: SectionContent[SectionType], delay?: number) => void };
const RemoveX = ({ onPress, label, reading }: { onPress: () => void; label: string; reading: boolean }) => reading ? null : <IconBtn label={label} glyph="×" onPress={onPress} />;

function SectionBody(props: BodyProps) {
  const { section: s, onChange, reading, range } = props;
  const { theme } = useTheme();
  const g = useRGrad();
  switch (s.type) {
    case 'theme': { const c = s.content as SectionContent['theme'];
      const center = range.period === 'month' || range.period === 'year', big = range.period === 'year';
      const wordStyle = { fontFamily: fonts.display, fontSize: big ? 40 : 30, lineHeight: big ? 46 : 36, textAlign: center ? 'center' as const : 'left' as const };
      return <View style={{ gap: 4 }}>
        {reading && big && c.word ? <View style={{ alignItems: 'center' }}><GradientWord text={c.word} size={40} colors={[g[0], g[1]]} /></View>
          : <Line label={`${s.title}: a word or phrase`} placeholder={range.period === 'year' ? 'One word for the year…' : 'A word or theme…'} max={60} value={c.word} reading={reading} onChange={(v) => onChange({ ...c, word: v })} style={[wordStyle, { color: big ? mixColor(g[0], 0.85, theme.c.text) : theme.c.text, borderBottomWidth: reading ? 0 : 1 }]} />}
        <Writing label={`${s.title}: what it means to you`} placeholder="What it means to you…" max={2000} rows={2} value={c.text} reading={reading} center={center} onChange={(v) => onChange({ ...c, text: v })} />
      </View>; }
    case 'writing': { const c = s.content as SectionContent['writing'];
      return <Writing label={s.title} placeholder={writingPrompts[c.prompt] || 'Write anything…'} max={8000} rows={c.prompt === 'promise' ? 2 : 4} value={c.text} reading={reading} italic={c.prompt === 'promise'} center={c.prompt === 'promise'} size={c.prompt === 'promise' ? 18 : range.period === 'year' ? 18 : range.period === 'week' ? 16 : 16.5} onChange={(v) => onChange({ ...c, text: v })} />; }
    case 'list': return <TextList {...props} />;
    case 'priorities': return <Priorities {...props} />;
    case 'forward': return <Forward {...props} />;
    default: return <Linked {...props} />;
  }
}
/** The year's word, set large in the page's gradient (background-clip:text). */
function GradientWord({ text, size, colors }: { text: string; size: number; colors: [string, string] }) {
  const [w, setW] = useState(0);
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch', alignItems: 'center' }}>
    {w > 0 ? <GT text={text} size={size} colors={colors} width={w} /> : <View style={{ height: size * 1.25 }} />}
  </View>;
}
function GT({ text, size, colors, width }: { text: string; size: number; colors: [string, string]; width: number }) {
  const id = React.useId().replace(/[^a-z0-9]/gi, ''), fit = Math.min(size, (width / Math.max(1, text.length)) / 0.52), h = Math.ceil(fit * 1.3);
  return <Svg width={width} height={h}><Defs><SvgLG id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={colors[0]} /><Stop offset="1" stopColor={colors[1]} /></SvgLG></Defs>
    <SvgText x={width / 2} y={fit * 1.02} textAnchor="middle" fontFamily={fonts.display} fontSize={fit} fill={`url(#${id})`}>{text}</SvgText></Svg>;
}

function TextList({ section: s, reading, onChange }: BodyProps) {
  const c = s.content as SectionContent['list'], set = (items: typeof c.items, delay?: number) => onChange({ ...c, items }, delay);
  const { theme } = useTheme();
  const shown = reading ? c.items.filter((x) => x.text.trim()) : c.items;
  return <View style={{ gap: 6 }}>
    {listPrompts[c.prompt] && !reading ? <Quiet>{listPrompts[c.prompt]}</Quiet> : null}
    {shown.map((it) => <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {reading ? <Text style={{ fontSize: 15, color: mixColor(theme.c.primary, 0.8, theme.c.text) }}>•</Text> : null}
      <Line label={`${s.title} item`} max={300} value={it.text} placeholder="Write it down…" reading={reading} onChange={(v) => set(c.items.map((x) => x.id === it.id ? { ...x, text: v } : x))} style={reading ? { flex: 1 } : undefined} />
      <RemoveX reading={reading} label={`Remove ${it.text || 'item'}`} onPress={() => set(c.items.filter((x) => x.id !== it.id), 0)} />
    </View>)}
    {!reading && canAddItem('list', c.items.length) ? <AddItem label="Add" onPress={() => set([...c.items, { id: uid(), text: '' }], 0)} /> : null}
  </View>;
}

function RefChip({ r, L, range }: { r: Ref; L: Lookups; range: IntentionRange }) {
  const { theme } = useTheme();
  const c = theme.c, st = refStatus(r, liveLabel(r, L)), tint = r.kind === 'aspiration' ? c.primary : c.secondary;
  return <Pressable accessibilityRole={st.missing ? undefined : 'link'} disabled={st.missing} onPress={() => go(refHref(r, range))}
    style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', alignSelf: 'flex-start', gap: 6, maxWidth: '100%', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderStyle: st.missing ? 'dashed' : 'solid', borderColor: st.missing ? c.border : mixColor(tint, 0.4, c.border), backgroundColor: st.missing ? 'transparent' : mixColor(tint, 0.1, c.surfaceSubtle) }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: st.missing ? c.muted : c.text }}>{st.label}</Text>
    {r.date ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.5, color: c.muted }}>{shortDate(r.date)}</Text> : null}
    {st.note ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.5, color: c.muted }}>{st.note}</Text> : null}
  </Pressable>;
}

/** Top priorities: freeform, optionally pointing at an Aspiration or a Task. "Make a task" is explicit and once-only. */
function Priorities({ section: s, range, L, reading, onChange }: BodyProps) {
  const { theme } = useTheme();
  const c = s.content as SectionContent['priorities'], set = (items: typeof c.items, delay?: number) => onChange({ ...c, items }, delay);
  const making = useRef(new Set<string>()), g = useRGrad();
  const options = [...L.aspirations.map((a) => ({ id: `aspiration:${a.id}`, label: `🌱 ${a.title}` })), ...L.tasks.filter((t) => !t.complete).slice(0, 200).map((t) => ({ id: `task:${t.id}`, label: `☐ ${t.title}` }))];
  function link(itemId: string, choice: string) {
    const kind = choice.slice(0, choice.indexOf(':')), id = choice.slice(choice.indexOf(':') + 1);
    const label = kind === 'aspiration' ? L.aspiration(id)?.title : L.task(id)?.title;
    if (!label) return;
    set(c.items.map((x) => x.id === itemId ? { ...x, text: x.text || label, ref: { kind: kind as 'aspiration' | 'task', id, label } } : x), 0);
  }
  function makeTask(itemId: string) {
    const item = c.items.find((x) => x.id === itemId);
    if (!item || !item.text.trim() || item.taskId || item.ref?.kind === 'task' || making.current.has(itemId) || !L.canEdit || !L.workspaces.length) return;
    making.current.add(itemId);
    const id = uid();
    L.dispatch({ type: 'task/add', task: createTask(item.text, L.workspaces[0]!.id, id, new Date().toISOString()) });
    set(c.items.map((x) => x.id === itemId ? { ...x, taskId: id } : x), 0);
  }
  const shown = reading ? c.items.filter((x) => x.text.trim() || x.ref) : c.items;
  return <View style={{ gap: 10 }}>
    {shown.map((it, i) => { const task = it.taskId ? L.task(it.taskId) : undefined;
      return <View key={it.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ width: 30, height: 30, marginTop: 3, borderRadius: 15, padding: 1.5, overflow: 'hidden' }}>
          <CssGradient css={`linear-gradient(135deg, ${g[0]}, ${g[1]})`} style={{ position: 'absolute', inset: 0 }} />
          <View style={{ flex: 1, borderRadius: 14, backgroundColor: theme.c.surfaceSubtle, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 13, color: theme.c.text }}>{i + 1}</Text></View>
        </View>
        <View style={{ flex: 1, gap: 6, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Line label={`Priority ${i + 1}`} max={200} value={it.text} placeholder="An area of focus…" reading={reading} onChange={(v) => set(c.items.map((x) => x.id === it.id ? { ...x, text: v } : x))} style={reading ? { flex: 1, fontFamily: fonts.uiSemibold } : undefined} />
            <RemoveX reading={reading} label={`Remove priority ${i + 1}`} onPress={() => set(c.items.filter((x) => x.id !== it.id), 0)} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            {it.ref ? <><RefChip r={it.ref} L={L} range={range} />{!reading && <Text onPress={() => set(c.items.map((x) => x.id === it.id ? { ...x, ref: undefined } : x), 0)} style={{ fontSize: 13, color: theme.c.muted, textDecorationLine: 'underline' }}>Unlink</Text>}</>
              : !reading && options.length > 0 ? <PickerChip label="Link…" title="Link to an aspiration or task" options={options} onSelect={(choice) => link(it.id, choice)} /> : null}
            {it.taskId ? (task ? <Pressable onPress={() => go('/planner')} style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: mixColor(theme.c.secondary, 0.4, theme.c.border), backgroundColor: mixColor(theme.c.secondary, 0.1, theme.c.surfaceSubtle) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.text }}>{task.complete ? '✓ ' : ''}Task in your Task List</Text></Pressable>
              : <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border }}><Text style={{ fontSize: 13, color: theme.c.muted }}>The task made from this was deleted</Text></View>)
              : !reading && it.ref?.kind !== 'task' ? <Pill label="＋ Make it a task" disabled={!it.text.trim() || !L.canEdit || !L.workspaces.length} onPress={() => makeTask(it.id)} /> : null}
          </View>
        </View>
      </View>; })}
    {!reading && (canAddItem('priorities', c.items.length) ? <AddItem label="Add a priority" onPress={() => set([...c.items, { id: uid(), text: '' }], 0)} /> : <Quiet>Five is plenty. Focus is the point.</Quiet>)}
  </View>;
}

/** Looking forward to: freeform, optionally pointing at an Agenda event in this period. Events are never copied. */
function Forward({ section: s, range, L, reading, onChange }: BodyProps) {
  const c = s.content as SectionContent['forward'], set = (items: typeof c.items, delay?: number) => onChange({ ...c, items }, delay);
  const chosen = new Set(c.items.map((x) => x.event && `${x.event.id}|${x.event.date}`));
  const options = L.events.map((e) => ({ id: `${e.seriesId ?? e.id}|${e.occurrenceDate ?? e.date}`, label: `${shortDate(e.occurrenceDate ?? e.date)} · ${e.title}` })).filter((o) => !chosen.has(o.id));
  function addEvent(choice: string) {
    const [id, date] = choice.split('|'), e = L.events.find((x) => (x.seriesId ?? x.id) === id && (x.occurrenceDate ?? x.date) === date);
    if (!e || !id) return;
    set([...c.items, { id: uid(), text: '', event: { kind: 'event', id, label: e.title, date } }], 0);
  }
  const shown = reading ? c.items.filter((x) => x.text.trim() || x.event) : c.items;
  return <View style={{ gap: 6 }}>
    {shown.map((it) => <View key={it.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      {it.event && <RefChip r={it.event} L={L} range={range} />}
      <Line label={it.event ? `Note about ${it.event.label}` : 'Something to look forward to'} max={200} value={it.text} placeholder={it.event ? 'Why it’s exciting…' : 'Something to look forward to…'} reading={reading} onChange={(v) => set(c.items.map((x) => x.id === it.id ? { ...x, text: v } : x))} style={{ minWidth: 160 }} />
      <RemoveX reading={reading} label={`Remove ${it.event?.label ?? (it.text || 'item')}`} onPress={() => set(c.items.filter((x) => x.id !== it.id), 0)} />
    </View>)}
    {!reading && canAddItem('forward', c.items.length) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <AddItem label="Add" onPress={() => set([...c.items, { id: uid(), text: '' }], 0)} />
      {options.length > 0 && <PickerChip label="From Agenda…" title="Add from your Agenda" icon="calendar" options={options} onSelect={addEvent} />}
    </View>}
  </View>;
}

/** Aspirations, Rituals, Bucket List dreams, Visions or Inner Compass values chosen for this period: references with a live summary. */
function Linked({ section: s, range, L, reading, onChange }: BodyProps) {
  const { theme } = useTheme();
  const c = s.content as SectionContent['aspirations'], set = (items: LinkItem[], delay?: number) => onChange({ items }, delay);
  const kind = s.type === 'aspirations' ? 'aspiration' : s.type === 'rituals' ? 'ritual' : s.type === 'boards' ? 'board' : s.type === 'compass' ? 'discovery' : 'bucket';
  const taken = chosenIds(s as IntentionSection<'aspirations'>);
  const pool = kind === 'aspiration' ? L.aspirations.map((a) => ({ id: a.id, label: a.title })) : kind === 'ritual' ? L.rituals.map((r) => ({ id: r.id, label: r.name })) : kind === 'board' ? L.boards.map((b) => ({ id: b.id, label: b.title })) : kind === 'discovery' ? L.discoveries.map((d) => ({ id: d.id, label: d.title })) : L.dreams.map((d) => ({ id: d.id, label: d.title }));
  const options = pool.filter((o) => !taken.has(o.id));
  const noun = kind === 'aspiration' ? 'aspiration' : kind === 'ritual' ? 'ritual' : kind === 'board' ? 'board' : kind === 'discovery' ? 'value or quality' : 'dream';
  const article = kind === 'aspiration' ? 'an' : 'a';
  const home = kind === 'aspiration' ? { href: '/envision?view=aspirations', label: 'Level 10 Life' } : kind === 'ritual' ? { href: '/rituals', label: 'Rituals' } : kind === 'board' ? { href: '/envision?view=vision-boards', label: 'Vision Boards in Envision' } : kind === 'discovery' ? { href: '/envision?view=inner-compass&space=collections&cat=values', label: 'your Inner Compass' } : { href: '/envision?view=bucket', label: 'your Bucket List' };
  function summary(id: string): string | undefined {
    if (kind === 'aspiration') { const a = L.aspiration(id); if (!a) return; const done = a.milestones.filter((m) => !!m.completedOn).length;
      return [a.status === 'completed' ? 'Completed' : a.status === 'paused' ? 'Paused' : undefined, a.milestones.length ? `${done} of ${a.milestones.length} milestones` : undefined, a.targetDate ? `target ${shortDate(a.targetDate)}` : undefined].filter(Boolean).join(' · ') || undefined; }
    if (kind === 'ritual') { const r = L.ritual(id); return r ? rhythmLabel(r) : undefined; }
    if (kind === 'discovery') { const d = L.discoveries.find((x) => x.id === id); return d ? [categoryInfo[d.category].title.replace('My ', ''), d.stance].filter(Boolean).join(' · ') : undefined; }
    if (kind === 'board') { const b = L.board(id); return b ? [periodLabel(b.period, b.periodStart), `${b.elements.length} ${b.elements.length === 1 ? 'piece' : 'pieces'}`].filter(Boolean).join(' · ') : undefined; }
    const d = L.dream(id); if (!d) return;
    return d.status === 'completed' ? `Done${d.completedOn ? ` ${d.completedOn.slice(0, 4)}` : ''}` : [d.status === 'planned' ? 'Planned' : d.status === 'in_progress' ? 'In progress' : 'Dreaming', d.targetYear ? `for ${d.targetYear}` : undefined].filter(Boolean).join(' · ');
  }
  return <View style={{ gap: 6 }}>
    {c.items.map((it) => { const info = summary(it.ref.id), board = kind === 'board' ? L.board(it.ref.id) : undefined;
      return <View key={it.id} style={{ gap: 5, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, backgroundColor: mixColor(theme.c.surfaceControl, 0.6) }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <RefChip r={it.ref} L={L} range={range} />
          {info ? <Text style={{ fontSize: 12, color: theme.c.muted }}>{info}</Text> : null}
          <View style={{ marginLeft: 'auto' }}><RemoveX reading={reading} label={`Remove ${it.ref.label}`} onPress={() => set(c.items.filter((x) => x.id !== it.id), 0)} /></View>
        </View>
        {board ? <Pressable accessibilityRole="link" accessibilityLabel={`Open the board ${board.title}`} onPress={() => go(refHref(it.ref, range))}><CardPreview board={board} /></Pressable> : null}
        <Line label={`Note about ${it.ref.label}`} max={300} value={it.note} reading={reading} placeholder={kind === 'ritual' ? 'Why it matters this time…' : kind === 'discovery' ? 'This period, honoring it looks like…' : kind === 'board' ? 'What this board means for this period…' : 'This period, I’ll…'} onChange={(v) => set(c.items.map((x) => x.id === it.id ? { ...x, note: v } : x))} />
      </View>; })}
    {!reading && canAddItem(s.type, c.items.length) && (options.length > 0
      ? <PickerChip label={`＋ Choose ${article} ${noun}`} title={`Choose ${article} ${noun}`} icon="plus" options={options} onSelect={(id) => { const o = options.find((x) => x.id === id); if (o) set([...c.items, { id: uid(), ref: { kind, id, label: o.label }, note: '' }], 0); }} />
      : <Text style={{ fontSize: 13.5, color: theme.c.muted }}>{pool.length ? `Every ${noun} is already here.` : <>No {noun}s yet. <Text style={{ color: theme.c.text, textDecorationLine: 'underline' }} onPress={() => go(home.href)}>Add one in {home.label}</Text>.</>}</Text>)}
    {reading && !c.items.length ? <Quiet>Nothing chosen for this period.</Quiet> : null}
  </View>;
}
