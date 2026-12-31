import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { pickLine } from '@/lib/celebration-copy';
import { challengeFor, challengeProgress } from '@/lib/whimsy/reading-challenge';
import type { Aspiration, Milestone } from '@/lib/aspirations/models';
import { aspirationProgress, isOpen, milestoneProgress, newThresholds, nextMilestone, reorder, type Progress } from '@/lib/aspirations/progress';
import {
  areaTone, areaVoice, atlasCounts, inLens, isEstablished, knownYears, lensKey, matchesSearch, matchesStatus, planningYear, primaryAreaOf, quarterIn, relatedOf, roman,
  secondaryAreasOf, trackingPatch, whenLabel, yearsOf, type Lens, type StatusFilter, type YearPlan, type AtlasCounts,
} from '@/lib/aspirations/atlas';
import { dateLabel } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Card } from '@native/components/Surfaces';
import { IconTile, Icon } from '@native/components/Icon';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { Button, tap, success } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { useCelebrate } from '@native/components/NativeCelebrations';
import { MenuButton } from '@native/features/books/Library';
import { useBooks } from '@native/features/books/shared';
import { useRitualView } from '@native/features/rituals/useRitualView';
import { useModule, stores } from '@native/data/stores';
import { sheetGround, useTheme } from '@native/theme/ThemeProvider';
import { LinearGradient } from 'expo-linear-gradient';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { BucketPhoto } from '../BucketList';
import { CoverArt, coverInk } from '../CoverArt';
import { A, Atlas, hasStories, useAtlas, type AreaStories } from './store';
import { AtlasConstellation, Carousel, StatusStar, progressText, useTone, type StarState } from './parts';
import { AspirationDetail, CompletionSheet } from './AspirationDetail';
import { AspirationEditor, blankAspiration } from './AspirationEditor';
import { DesignMyYear } from './DesignMyYear';
import { Level10Insights } from './Level10Insights';
import { openEnvision } from '../openEnvision';
import { GlassPopover } from '@native/components/GlassPopover';
import { growthHref } from '@/lib/envision';

/** The year you chose, kept while the app is open. A fresh start opens on the calendar year (her Dec 30 ask). */
let keptLens: Lens | null = null;
const longDate = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

/**
 * Life Atlas (components/envision/aspirations/Aspirations.tsx): the one home for aspirations. A year (or All, or
 * Undated) is a lens over the same records; the ten Life Areas hold the actual aspirations, each expandable in place;
 * Design My Year is a guided editor for the same Atlas. Connected progress is read from its owner, never copied.
 */
export function LifeAtlas({ today, openInsights, openAspiration, openYear, onOpenStory,focusAreaId,onFocusArea }: { today: string; /** A link to one aspiration, or to a year (from a Space). */ openAspiration?: string; openYear?: number; /** Level 10 Insights open on this year (coming back to it). */ openInsights?: number | null; focusAreaId?:string;onFocusArea?:(y:number)=>void; onOpenStory?: (kind: 'chapter' | 'experience', id: string | null) => void }) {
  const s = useAtlas();
  const { view: ritualView, sources } = useRitualView();
  const ritualState = ritualView.state;
  const [planner] = useModule(stores.planner);
  const tasks = planner.state.tasks;
  const reading = useBooks();
  const celebrate = useCelebrate();
  const { theme } = useTheme();
  const ink = useInk();
  const router = useRouter();
  const [lens, setLensState] = useState<Lens | null>(null), [search, setSearch] = useState(''), [statusFilter, setStatusFilter] = useState<StatusFilter>('all'), [quarter, setQuarter] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null), [openId, setOpenId] = useState<string | null>(null), [editing, setEditing] = useState<Aspiration | null>(null), [newArea, setNewArea] = useState<string | null>(null);
  const [ritualYear, setRitualYear] = useState<number | null>(null), [keepsakeId, setKeepsakeId] = useState<string | null>(null), [openedEmpty, setOpenedEmpty] = useState<string[]>([]), [built, setBuilt] = useState(false);
  const [notice, setNotice] = useState('');
  const books = reading.records?.books, goals = reading.records?.goals;
  const ctx = useMemo(() => ({ updates: s.updates, sources, books, readingGoals: goals, today }), [s.updates, sources, books, goals, today]);
  const progressMap = useMemo(() => new Map<string, Progress>(s.aspirations.map((a) => [a.id, aspirationProgress(a, ctx)])), [s.aspirations, ctx]);
  const progressOf = useCallback((a: Aspiration) => progressMap.get(a.id) ?? aspirationProgress(a, ctx), [progressMap, ctx]);

  const [insightsYear, setInsightsYear] = useState<number | null>(openInsights ?? null);
  useEffect(() => { if (lens || !s.atlasLoaded||focusAreaId) return; setLensState(keptLens ?? { kind: 'year', year: Number(today.slice(0, 4)) }); }, [lens, today, s.atlasLoaded,focusAreaId]);
  const setLens = (l: Lens) => { setLensState(l); setQuarter(null); keptLens = l; };
  useEffect(() => { if (openYear) setLens({ kind: 'year', year: openYear }); }, [openYear]);
  useEffect(() => { if (openAspiration) setOpenId(openAspiration); }, [openAspiration]);

  const focusedArea=useRef(''),activatedArea=useRef('');
  useEffect(()=>{if(!focusAreaId){activatedArea.current='';focusedArea.current='';return;}if(!s.atlasLoaded||activatedArea.current===focusAreaId)return;focusedArea.current='';activatedArea.current=focusAreaId;const area=s.areas.find(a=>a.id===focusAreaId&&!a.archived);if(!area){setNotice('This Life Area is no longer available.');return;}setLensState({kind:'all'});setSearch('');setStatusFilter('all');setQuarter(null);setOpenedEmpty(ids=>ids.includes(focusAreaId)?ids:[...ids,focusAreaId]);},[focusAreaId,s.atlasLoaded,s.areas]);
  const areaLayout=(id:string,y:number)=>{if(id===focusAreaId&&focusedArea.current!==id){focusedArea.current=id;onFocusArea?.(y);}};
  // Quarter thresholds celebrate once per aspiration, on any device (stored on the aspiration).
  const celebratedNow = useRef(new Set<string>());
  useEffect(() => {
    if (!s.loaded || s.saving) return;
    for (const a of s.aspirations) {
      if (!isOpen(a) || a.planningStyle === 'practice' || a.planningStyle === 'exploration' || a.showProgress === false) continue;
      const p = progressOf(a); if (!p.available) continue;
      const fresh = newThresholds(a, p.percent);
      if (!fresh.length || celebratedNow.current.has(a.id)) continue;
      celebratedNow.current.add(a.id);
      const top = Number(fresh.at(-1)!.slice(1));
      celebrate({ kind: top === 100 ? 'constellation' : 'starburst', stars: top === 100 ? 10 : 4, message: pickLine(top === 100 ? 'aspiration' : 'aspirationProgress'), detail: `${a.title} · ${top}%`, key: `aspiration:${a.id}:p${top}` });
      void A.save({ ...a, celebrated: [...new Set([...a.celebrated, ...fresh])] }); break;
    }
  }, [s.aspirations, s.loaded, s.saving, progressOf, celebrate]);

  const year = Number(today.slice(0, 4)), planYear = planningYear(today);
  const areas = s.areas, activeAreas = areas.filter((a) => !a.archived);
  const designed = s.plans.filter((p) => p.ritual_completed_at).map((p) => p.year);
  const years = [...new Set([...knownYears(s.aspirations, s.priorities, s.plans, today), ...(designed.length ? [Math.max(...designed) + 1] : [])])].sort((a, b) => a - b);
  const ritualYears = [...new Set([...years, Math.max(...years) + 1])].filter((y) => y >= year - 1).sort((a, b) => a - b);
  const established = built || isEstablished(s.plans, s.links, s.priorities);

  // ---------- Writes ----------
  async function createInArea(title: string, areaId: string | null, inYear: number | null) {
    const base = blankAspiration(today);
    const saved = await A.save({ ...base, title, ...trackingPatch('later', base) }); if (!saved) return null;
    if (areaId && !(await Atlas.setArea(saved.id, areaId, year))) setNotice('Saved, but its Life Area didn’t attach. It’s waiting at the top of your Atlas.');
    if (inYear && !(await Atlas.chooseForYear(saved, inYear, areaId))) setNotice(`Saved, but it wasn’t added to ${inYear}. Choose the year from its details.`);
    return saved;
  }
  async function createFromEditor(a: Aspiration) {
    const p = aspirationProgress(a, ctx); const saved = await A.save({ ...a, celebrated: newThresholds({ ...a, celebrated: [] }, p.percent) }); if (!saved) return;
    if (newArea) await Atlas.setArea(saved.id, newArea, year);
    if (lens?.kind === 'year') await Atlas.chooseForYear(saved, lens.year, newArea);
    setNewArea(null); setEditing(null); setExpanded(saved.id);
  }
  async function toggleMilestone(a: Aspiration, ms: Milestone) {
    const done = !ms.completedOn, next = a.milestones.map((x) => (x.id === ms.id ? { ...x, completedOn: done ? today : undefined } : x));
    const saved = await A.save({ ...a, milestones: next });
    if (saved && done) { celebrate({ kind: 'starburst', stars: 5, message: pickLine('aspirationMilestone'), detail: ms.title, key: `aspiration:${a.id}:m:${ms.id}` }); void A.addUpdate({ id: crypto.randomUUID(), aspirationId: a.id, recordedOn: today, value: null, note: null, milestoneId: ms.id }); }
  }
  async function achieve(a: Aspiration) {
    const saved = await A.save({ ...a, status: 'completed', completedOn: today }); if (!saved) return;
    success(); celebrate({ kind: 'constellation', stars: 12, message: pickLine('aspiration'), detail: a.title, key: `aspiration:${a.id}:complete` });
    setOpenId(null); setKeepsakeId(a.id);
  }
  async function moveTo(list: Aspiration[], id: string, index: number) { for (const changed of reorder(list, id, index)) { if (!(await A.save(changed))) break; } }
  async function buildMyself() { if (await Atlas.updatePlan(planYear, { established_at: new Date().toISOString() })) { setBuilt(true); setLens({ kind: 'year', year: planYear }); } }

  const open = s.aspirations.find((a) => a.id === openId) ?? null, keepsake = s.aspirations.find((a) => a.id === keepsakeId) ?? null;
  const overlays = <>
    {ritualYear ? <DesignMyYear key={ritualYear} year={ritualYear} years={ritualYears} onYear={setRitualYear} today={today}
      onClose={() => setRitualYear(null)} onRevealed={() => { const y = ritualYear; setRitualYear(null); setBuilt(true); setLens({ kind: 'year', year: y }); }} /> : null}
    {editing ? <AspirationEditor initial={editing} today={today} busy={s.saving} error={s.error} areas={areas} primaryArea={newArea} onPrimaryAreaChange={setNewArea}
      onClose={() => { setNewArea(null); setEditing(null); }} onSave={(a) => void (a.revision === 0 ? createFromEditor(a) : A.save(a).then((x) => { if (x) setEditing(null); }))} /> : null}
    {open && !editing ? <AspirationDetail a={open} progress={progressOf(open)} ritualState={ritualState} tasks={tasks} books={books ?? []} today={today} years={ritualYears}
      onAchieve={() => void achieve(open)} onKeepsake={() => { setKeepsakeId(open.id); setOpenId(null); }} onEdit={() => setEditing(open)} onClose={() => setOpenId(null)} onOpen={setOpenId} /> : null}
    {insightsYear ? <Level10Insights initialYear={insightsYear} today={today} areas={areas} onClose={() => setInsightsYear(null)} /> : null}
    {keepsake ? <CompletionSheet a={keepsake} today={today} onClose={() => setKeepsakeId(null)} /> : null}
  </>;

  if (!s.loaded || !s.atlasLoaded || !lens) return (
    <View style={{ gap: 8 }}>
      {s.error || s.atlasError ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.error || s.atlasError}</Text> : null}
      <View accessibilityRole="progressbar" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
        <Icon name="sparkle" size={14} color={theme.c.primary} /><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 16, color: ink.muted }}>Opening Level 10 Life…</Text>
      </View>
    </View>
  );

  // ---------- What the lens shows ----------
  const visible = s.aspirations.filter((a) => inLens(a, lens, s.priorities) && matchesStatus(a, statusFilter) && matchesSearch(a, search) && (!quarter || (lens.kind === 'year' && quarterIn(a, lens.year) === quarter)));
  const filtering = !!search.trim() || statusFilter !== 'all' || !!quarter;
  const byOrder = (x: Aspiration, y: Aspiration) => Number(x.status === 'completed') - Number(y.status === 'completed') || x.position - y.position || x.createdAt.localeCompare(y.createdAt);
  const titleOf = (id: string) => s.aspirations.find((x) => x.id === id)?.title;
  const rowItem = (a: Aspiration, list: Aspiration[], i: number): RowItem => {
    const linkedTasks = a.taskIds.map((id) => tasks.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t);
    const latest = s.updates.filter((u) => u.aspirationId === a.id && u.note).sort((x, y) => y.recordedOn.localeCompare(x.recordedOn) || y.createdAt.localeCompare(x.createdAt))[0]?.note ?? undefined;
    const arranging = !filtering && list.length > 1;
    return { a, progress: progressOf(a),
      context: { secondary: secondaryAreasOf(a.id, s.links).map((id) => areas.find((x) => x.id === id)?.label).filter((x): x is string => !!x), years: yearsOf(a.id, s.priorities),
        related: relatedOf(a.id, s.related).map((id) => ({ id, title: titleOf(id) ?? '' })).filter((r) => r.title), rituals: a.ritualIds.map((id) => ritualState.rituals.find((r) => r.id === id)?.name).filter((x): x is string => !!x),
        tasks: { done: linkedTasks.filter((t) => t.complete).length, total: linkedTasks.length }, latestNote: latest, source: a.connection?.kind === 'reading-challenge' },
      actions: { toggleMilestone: (ms) => void toggleMilestone(a, ms), addMilestone: async (t) => !!(await A.save({ ...a, ...(a.progressKind === 'binary' && a.planningStyle !== 'achievement' ? { progressKind: 'milestones' as const } : {}), milestones: [...a.milestones, { id: crypto.randomUUID(), title: t.slice(0, 120) }] })),
        addNote: async (note) => !!(await A.addUpdate({ id: crypto.randomUUID(), aspirationId: a.id, recordedOn: today, value: null, note, milestoneId: null })),
        record: async (value) => !!(await A.addUpdate({ id: crypto.randomUUID(), aspirationId: a.id, recordedOn: today, value, note: null, milestoneId: null })),
        achieve: () => void achieve(a), open: () => setOpenId(a.id), openRelated: (id) => setOpenId(id), openSource: () => router.push('/books?tab=atlas' as never) },
      arrange: arranging ? { first: i === 0, last: i === list.length - 1, busy: s.saving, onEarlier: () => void moveTo(list, a.id, i - 1), onLater: () => void moveTo(list, a.id, i + 1) } : undefined };
  };
  const known = (id: string | null) => !!id && areas.some((x) => x.id === id);
  const sections = areas.map((area) => ({ area, list: visible.filter((a) => primaryAreaOf(a.id, s.links) === area.id).sort(byOrder) })).filter((x) => x.list.length || (!x.area.archived && !filtering && (openedEmpty.includes(x.area.id) || hasStories(s.stories[x.area.id]))));
  const awaiting = visible.filter((a) => !known(primaryAreaOf(a.id, s.links))).sort(byOrder);
  const emptyAreas = activeAreas.filter((area) => !sections.some((x) => x.area.id === area.id));
  const inLensAll = s.aspirations.filter((a) => inLens(a, lens, s.priorities) && a.status !== 'archived');
  const stars: StarState[] = activeAreas.map((area) => { const list = inLensAll.filter((a) => primaryAreaOf(a.id, s.links) === area.id); return { id: area.id, label: area.label, count: list.length, achieved: list.filter((a) => a.status === 'completed').length, tone: areaTone(area.position) }; });
  const achieved = inLensAll.filter((a) => a.status === 'completed').sort((x, y) => (y.completedOn ?? '').localeCompare(x.completedOn ?? ''));
  const lensYear = lens.kind === 'year' ? lens.year : null, plan = s.plans.find((p) => p.year === (lensYear ?? planYear));
  const heroYear = lensYear && (lensYear >= planYear || plan?.ritual_started_at) ? lensYear : planYear, heroPlan = s.plans.find((p) => p.year === heroYear);
  const ritual: RitualCall = { kind: heroPlan?.ritual_completed_at ? 'revisit' : heroPlan?.ritual_started_at ? 'resume' : 'design', label: heroPlan?.ritual_completed_at ? `Revisit My ${heroYear}` : heroPlan?.ritual_started_at ? `Resume designing ${heroYear}` : `Design My ${heroYear}`, onPress: () => setRitualYear(heroYear) };
  const challenge = goals && lensYear ? challengeFor(goals, String(lensYear)) : null;
  const challengeLinked = !!lensYear && s.aspirations.some((a) => a.connection?.kind === 'reading-challenge' && a.connection.year === String(lensYear));
  const challengeView = challenge && books && !challengeLinked && lensYear ? challengeProgress(challenge, books, String(lensYear), today) : null;
  const otherCount = s.aspirations.filter((a) => a.status !== 'archived').length - inLensAll.length;
  const busy = s.saving || s.busy;
  const toggle = (id: string) => setExpanded((e) => (e === id ? null : id));

  return (
    <View style={{ gap: 10 }}>
      {(s.error || s.atlasError) && !editing && !open && !ritualYear ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.error || s.atlasError}</Text> : null}
      {notice ? <Notice text={notice} onDismiss={() => setNotice('')} /> : null}
      {!established&&!focusAreaId ? <AtlasWelcome year={planYear} stars={stars} existing={s.aspirations.length} draft={!!s.plans.find((p) => p.year === planYear)?.ritual_started_at} onDesign={() => setRitualYear(planYear)} onBuild={() => void buildMyself()} /> : <>
        <AtlasHero lens={lens} plan={lensYear ? plan : undefined} counts={atlasCounts(inLensAll)} stars={stars} ritual={ritual} onAdd={() => setEditing(blankAspiration(today))} />
        <AtlasToolbar year={year} lens={lens} years={years} onLens={setLens} search={search} onSearch={setSearch} status={statusFilter} onStatus={setStatusFilter} quarter={quarter} onQuarter={setQuarter}
          onInsights={() => setInsightsYear(Math.min(lensYear ?? year, year))} />
        {challengeView ? (
          <View style={{ gap: 8, padding: 12, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, backgroundColor: theme.c.surface }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <IconTile name="openbook" tone={3} />
              <View style={{ flex: 1 }}>
                <Text variant="eyebrow" tone="muted">From Books · updates automatically</Text>
                <Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: ink.text }}>{lensYear} Reading Challenge</Text>
                <Text variant="meta" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{challengeView.done} of {challengeView.target} books{challengeView.reached ? ' · complete' : ''}</Text>
              </View>
            </View>
            <MuseButton label="Make it an aspiration" height={38} onPress={() => setEditing({ ...blankAspiration(today), title: `Read ${challengeView.target} books in ${lensYear}`, icon: '📚', progressKind: 'connected', connection: { kind: 'reading-challenge', year: String(lensYear) }, targetDate: `${lensYear}-12-31` })} />
          </View>
        ) : null}
        {awaiting.length ? <AtlasArea id="awaiting" kind="awaiting" glyph="map" tone={7} numeral="✦" label="Waiting for a Life Area" whisper="Choose where each of these belongs. You decide; nothing is sorted for you."
          items={awaiting.map((a, i) => ({ ...rowItem(a, awaiting, i), arrange: undefined, aside: <MenuButton label={`Life Area for ${a.title}`} trigger="Choose area" icon="envision" value={'' as string} height={32} options={activeAreas.map((x) => ({ id: x.id, label: x.label }))} onSelect={(id) => void Atlas.setArea(a.id, id, year)} /> }))}
          expanded={expanded} onToggle={toggle} busy={busy} today={today} /> : null}
        {sections.map(({ area, list }) => { const voice = areaVoice(area.label); return (
          <AtlasArea key={area.id} id={area.id} onAreaLayout={areaLayout} glyph={voice.glyph} tone={areaTone(area.position)} numeral={roman(area.position)} label={area.label + (area.archived ? ' (archived)' : '')} whisper={voice.whisper}
            vision={lensYear ? s.visions.find((v) => v.year === lensYear && v.area_id === area.id)?.vision || undefined : undefined} items={list.map((a, i) => rowItem(a, list, i))} expanded={expanded} onToggle={toggle}
            onAdd={area.archived ? undefined : async (title) => !!(await createInArea(title, area.id, lensYear))} busy={busy} today={today} emptyNote="An open page" stories={s.stories[area.id]} onOpenStory={onOpenStory} />
        ); })}
        {!visible.length ? (
          <View style={{ gap: 4, padding: 18, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, alignItems: 'center' }}>
            {filtering ? <Text variant="meta" tone="muted" center>Nothing matches. <Text variant="meta" style={{ color: theme.c.link }} onPress={() => { setSearch(''); setStatusFilter('all'); setQuarter(null); }}>Clear the filters</Text></Text> : <>
              <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 21, color: ink.text, textAlign: 'center' }}>{lens.kind === 'year' ? `${lens.year} is an open book.` : lens.kind === 'undated' ? 'Every aspiration has a year.' : 'Your Atlas is ready for its first aspiration.'}</Text>
              <Text variant="meta" tone="muted" center>{lens.kind === 'year' ? 'Design your year with the guided ritual, or write straight into any Life Area below.' : 'Choose any Life Area below to begin.'}{otherCount > 0 ? <> {otherCount} more live in other years: <Text variant="meta" style={{ color: theme.c.link }} onPress={() => setLens({ kind: 'all' })}>see them all</Text>.</> : null}</Text>
            </>}
          </View>
        ) : null}
        {!filtering && emptyAreas.length ? (
          <Shelf title="Open pages" detail={lens.kind === 'year' ? `Life Areas with nothing in ${lens.year} yet. That’s allowed.` : 'Life Areas with nothing here yet.'}>
            <Carousel items={emptyAreas} itemKey={(a) => a.id} minWidth={200} render={(area) => { const voice = areaVoice(area.label); return (
              <Pressable accessibilityRole="button" accessibilityLabel={`${area.label}. Add an aspiration`} onPress={() => { tap(); setOpenedEmpty((o) => [...o, area.id]); }}
                style={({ pressed }) => ({ flex: 1, flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 70, padding: 11, borderRadius: 16, borderWidth: 1, borderStyle: pressed ? 'solid' : 'dashed', borderColor: pressed ? theme.c.selectedBorder : theme.c.border, backgroundColor: pressed ? theme.c.surfaceSubtle : 'transparent' })}>
                <IconTile name={voice.glyph} tone={areaTone(area.position) as MuseTone} />
                <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 15, color: ink.text }}>{area.label}</Text><Text style={{ fontSize: 11.5, lineHeight: 15, color: ink.muted }} numberOfLines={2}>{voice.whisper}</Text></View>
                <PlusDisc tone={areaTone(area.position)} />
              </Pressable>
            ); }} />
          </Shelf>
        ) : null}
        {achieved.length && statusFilter !== 'archived' ? (
          <Shelf title={lens.kind === 'year' ? `Achieved in your ${lens.year}` : 'Achieved'} detail="Kept here for good: the record of what you did.">
            {achieved.length <= 2 ? <View style={{ flexDirection: 'row', gap: 8 }}>{achieved.map((a) => <View key={a.id} style={{ flex: 1 }}><Trophy a={a} onPress={() => setOpenId(a.id)} /></View>)}</View>
              : <Carousel items={achieved} itemKey={(a) => a.id} minWidth={180} render={(a) => <Trophy a={a} onPress={() => setOpenId(a.id)} />} />}
          </Shelf>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 5, alignItems: 'flex-start' }}>
          <View style={{ paddingTop: 2 }}><Icon name="info" size={13} color={ink.muted} /></View>
          <Text variant="meta" tone="muted" style={{ flex: 1 }}>Life Areas are shared with <Text variant="meta" style={{ color: theme.c.link }} onPress={() => openEnvision(growthHref('reflections'))}>Reflections</Text>. Your Level 10 ratings there stay separate from what you achieve here.</Text>
        </View>
      </>}
      {overlays}
    </View>
  );
}

function Notice({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  const { theme } = useTheme();
  return <View accessibilityLiveRegion="polite" style={{ padding: 10, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}><Text variant="meta">{text} <Text variant="meta" style={{ color: theme.c.link }} onPress={onDismiss}>Dismiss</Text></Text></View>;
}
function PlusDisc({ tone }: { tone: number }) {
  const t = useTone();
  return <CssGradient css={`linear-gradient(135deg, ${t(tone)}, ${t((tone % 8) + 1)})`} radius={13} style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontFamily: fonts.uiSemibold, fontSize: 16, lineHeight: 20 }}>+</Text></CssGradient>;
}
/** .muse-lifeatlas-shelf: a glass card with an italic editorial head. */
function Shelf({ title, detail, children }: { title: string; detail: string; children: React.ReactNode }) {
  const ink = useInk();
  return (
    <Card pad={12}>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 19, color: ink.text }}>{title}</Text>
          <Text variant="meta" tone="muted">{detail}</Text>
        </View>
        {children}
      </View>
    </Card>
  );
}
function Trophy({ a, onPress }: { a: Aspiration; onPress: () => void }) {
  const { theme } = useTheme();
  const warm = theme.c.warm;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${a.title}, achieved`} onPress={onPress} style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: mixColor(warm, 0.5, theme.c.border), minHeight: 118 }}>
      <CssGradient css={`radial-gradient(120% 90% at 100% 0%, ${mixColor(warm, 0.22)}, transparent 60%), ${theme.c.surfaceRaised}`} style={{ flex: 1 }}><View style={{ flex: 1, padding: 12, gap: 5 }}>
        <StatusStar status="completed" mark={warm} />
        <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 20, color: theme.c.text }} numberOfLines={2}>{a.title}</Text>
        <Text style={{ fontSize: 11.5, color: theme.c.muted }}>{a.completedOn ? longDate(a.completedOn) : 'Achieved'}</Text>
        {a.completion?.meaningful ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 13, color: theme.c.muted }} numberOfLines={2}>“{a.completion.meaningful}”</Text> : null}
      </View></CssGradient>
    </Pressable>
  );
}

// ── Hero, toolbar, welcome (AtlasHero.tsx) ────────────────────────────────────────────────────────────────────
type RitualCall = { label: string; onPress: () => void; kind: 'design' | 'resume' | 'revisit' };
/** The hero's surface: two theme-ink washes over the glass, and a faint starfield that fades in from the left. */
/** The section's heading sits on the page's container, not in a box of its own (web MuseCanvas.css); a window over the page keeps its card. */
function HeroSurface({ children, washes, radius = 26 }: { children: React.ReactNode; washes: string; radius?: number }) {
  const { theme } = useTheme();
  if (theme.page) return <View>{children}</View>;
  return (
    <View style={{ borderRadius: radius, borderWidth: 1, borderColor: theme.c.border, borderTopColor: theme.c.edge, overflow: 'hidden' }}>
      <CssGradient css={`${washes}, ${theme.c.surface}`} style={{ position: 'absolute', inset: 0 }} />
      {children}
    </View>
  );
}
function AtlasHero({ lens, plan, counts, stars, ritual, onAdd }: { lens: Lens; plan?: YearPlan; counts: AtlasCounts; stars: StarState[]; ritual: RitualCall | null; onAdd: () => void }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const fg = theme.c.text;
  const ring = (theme.page ?? theme).border, strip = theme.navigation;
  const feelings = plan?.feelings?.filter(Boolean) ?? [];
  const router = useRouter();
  return (
    <HeroSurface washes={`radial-gradient(120% 90% at 92% 8%, ${mixColor(theme.c.chart2, 0.22)}, transparent 60%), radial-gradient(90% 80% at 0% 100%, ${mixColor(theme.c.chart6, 0.16)}, transparent 62%)`}>
      <View style={{ paddingHorizontal: 5, paddingTop: 4, paddingBottom: 8, gap: 8 }}>
        <Text variant="eyebrow" tone="muted">The Art of Becoming</Text>
        {lens.kind === 'year' ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 9 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.8, color: fg }}>Your</Text>
            <HeroNumber year={lens.year} />
          </View>
        ) : <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.7, color: fg }}>{lens.kind === 'all' ? 'Every aspiration' : 'Undated, for someday'}</Text>}
        {lens.kind === 'year' && plan?.theme ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18, lineHeight: 23, color: fg }}><Text style={{ color: theme.c.primary, fontSize: 21 }}>“</Text>{plan.theme}<Text style={{ color: theme.c.primary, fontSize: 21 }}>”</Text></Text> : null}
        {lens.kind === 'year' && (feelings.length || plan?.focus) ? (
          <View style={{ gap: 6 }}>
            {feelings.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{feelings.map((f) => (
              <CssGradient key={f} css={`linear-gradient(110deg, ${theme.c.primary}, ${theme.c.secondary}, ${theme.c.pop})`} radius={999}>
                <View style={{ margin: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 3, backgroundColor: theme.c.surfaceRaised }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 14, color: fg }}>{f}</Text></View>
              </CssGradient>
            ))}</View> : null}
            {plan?.focus ? <Text variant="body"><Text variant="eyebrow" tone="muted">Nurturing </Text>{plan.focus}</Text> : null}
          </View>
        ) : null}
        {lens.kind === 'year' && !plan?.theme && !feelings.length ? <Text variant="body" tone="muted">Ten areas of life, and the aspirations you’re growing in each.</Text> : null}
        {lens.kind !== 'year' ? <Text variant="body" tone="muted">{lens.kind === 'all' ? 'Every aspiration you’ve held, across every year, in its Life Area.' : 'Aspirations without a year yet: kept safe until their time comes.'}</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 2 }}>
          {ritual ? <Button compact icon="sparkle" label={ritual.label} onPress={ritual.onPress} /> : null}
          <MuseButton height={38} onPress={onAdd} accessibilityLabel="Add an aspiration"><View style={{ flexDirection: 'row', gap: 5, alignItems: 'center', paddingHorizontal: 4 }}><Icon name="plus" size={15} color={fg} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: fg }}>Aspiration</Text></View></MuseButton>
          {plan?.vision_board_id && plan.vision_board_name ? (
            <Pressable accessibilityRole="link" onPress={() => openEnvision(`/envision?view=vision-boards&board=${plan.vision_board_id}`)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
              <Icon name="envision" size={14} color={fg} /><Text style={{ fontSize: 12.5, color: fg }}>{plan.vision_board_name}</Text>
            </Pressable>
          ) : null}
        </View>
        <AtlasConstellation stars={stars} labelled web width={width - 24 - 10} />
        {/* .muse-lifeatlas-counts: one strip in the selected section's gradient, with the theme's gradient round it */}
        <LinearGradient colors={ring.colors} locations={ring.locations} start={ring.start} end={ring.end} style={{ borderRadius: 20, padding: 1.5 }}>
          <View style={{ flexDirection: 'row', borderRadius: 18.5, overflow: 'hidden', backgroundColor: sheetGround(theme) }}>
            {strip ? <LinearGradient colors={strip.colors} locations={strip.locations} start={strip.start} end={strip.end} style={{ position: 'absolute', inset: 0 }} /> : null}
            {([['Aspirations', String(counts.total), ''], ['Achieved', String(counts.achieved), ''], ['Milestones', String(counts.milestonesDone), `/${counts.milestones}`]] as const).map(([label, n, small], i) => (
              <View key={label} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 8 }}>
                {i ? <View style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: 1, backgroundColor: mixColor(theme.c.navText, 0.28) }} /> : null}
                <Text style={{ fontSize: 12.8, color: theme.c.navText }}>{label}</Text>
                <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 20, lineHeight: 23, color: theme.c.navText, fontVariant: ['tabular-nums'] }}>{n}<Text style={{ fontFamily: fonts.ui, fontSize: 12.8, color: theme.c.navText }}>{small}</Text></Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </View>
    </HeroSurface>
  );
}
/** The year in the hero title wears the primary → secondary → pop gradient (.muse-lifeatlas-hero-title .type-numeric). */
function HeroNumber({ year }: { year: number }) {
  const { theme } = useTheme();
  const [w, setW] = useState(0);
  const text = String(year);
  const stops: [number, string][] = [[0, theme.c.primary], [0.55, mixColor(theme.c.secondary, 0.85, theme.c.text)], [1, theme.c.pop]];
  return (
    <View>
      <Text accessibilityLabel={text} onTextLayout={(e) => setW(Math.ceil(e.nativeEvent.lines[0]?.width ?? 0) + 4)} style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.8, opacity: w ? 0 : 1 }}>{text}</Text>
      {w ? (
        <Svg width={w} height={44} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs><SvgLinearGradient id="atlasyear" x1="0" y1="0.32" x2="1" y2="0.68">{stops.map(([o, c]) => <Stop key={o} offset={o} stopColor={c} />)}</SvgLinearGradient></Defs>
          <SvgText x={0} y={35} fill="url(#atlasyear)" fontFamily={fonts.display} fontSize={40} letterSpacing={-0.8}>{text}</SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

const statusOptions: { id: StatusFilter; label: string }[] = [{ id: 'all', label: 'Everything' }, { id: 'open', label: 'In progress' }, { id: 'achieved', label: 'Achieved' }, { id: 'resting', label: 'Resting or set aside' }, { id: 'archived', label: 'Archived' }];
const lensLabel = (l: Lens) => (l.kind === 'year' ? String(l.year) : l.kind === 'all' ? 'All years' : 'Undated');
/** One compact row (her Dec 30 ask): search, Level 10 Insights, and an icon that opens every filter, the year first. */
function AtlasToolbar({ year, onInsights, lens, years, onLens, search, onSearch, status, onStatus, quarter, onQuarter }: { /** The calendar year, which is where the Atlas opens. */ year: number; onInsights: () => void; lens: Lens; years: number[]; onLens: (l: Lens) => void; search: string; onSearch: (s: string) => void; status: StatusFilter; onStatus: (s: StatusFilter) => void; quarter: number | null; onQuarter: (q: number | null) => void }) {
  const { theme } = useTheme(), c = theme.c, ink = useInk();
  const [open, setOpen] = useState(false), [part, setPart] = useState<'year' | 'status' | 'quarter'>('year');
  const statusLabel = statusOptions.find((o) => o.id === status)!.label, active = status !== 'all' || !!quarter || lensKey(lens) !== String(year);
  const summary = [lensLabel(lens), statusLabel, quarter ? `due in Q${quarter}` : ''].filter(Boolean).join(', ');
  const control = (on: boolean) => ({ height: 40, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 6, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: c.surfaceControl });
  const groups: { id: typeof part; label: string; value: string; options: { id: string; label: string; on: boolean; pick: () => void }[] }[] = [
    { id: 'year', label: 'Year', value: lensLabel(lens), options: [...years.map((y): Lens => ({ kind: 'year', year: y })), { kind: 'all' } as Lens, { kind: 'undated' } as Lens].map((l) => ({ id: lensKey(l), label: lensLabel(l), on: lensKey(l) === lensKey(lens), pick: () => onLens(l) })) },
    { id: 'status', label: 'Status', value: statusLabel, options: statusOptions.map((o) => ({ id: o.id, label: o.label, on: o.id === status, pick: () => onStatus(o.id) })) },
    ...(lens.kind === 'year' ? [{ id: 'quarter' as const, label: 'Due', value: quarter ? `Q${quarter}` : 'Any quarter', options: [0, 1, 2, 3, 4].map((q) => ({ id: String(q), label: q ? `Q${q}` : 'Any quarter', on: (quarter ?? 0) === q, pick: () => onQuarter(q || null) })) }] : []),
  ];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ ...control(false), flex: 1, minWidth: 0, justifyContent: 'flex-start', gap: 7, paddingHorizontal: 12 }}>
        <Icon name="search" size={15} color={ink.muted} />
        <TextInput accessibilityLabel="Search aspirations" value={search} placeholder="Search" placeholderTextColor={ink.muted} onChangeText={onSearch} style={{ fontFamily: fonts.ui, flex: 1, minWidth: 0, height: 38, paddingVertical: 0, fontSize: 14, color: ink.text }} clearButtonMode="while-editing" />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Level 10 Insights" hitSlop={{ top: 4, bottom: 4 }} onPress={() => { tap(); onInsights(); }} style={({ pressed }) => ({ ...control(pressed), paddingHorizontal: 12 })}>
        <Icon name="chart" size={15} color={c.chart4} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: ink.text }}>Level 10</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Filter aspirations. Showing ${summary}`} accessibilityState={{ expanded: open }} hitSlop={4} onPress={() => { tap(); setPart('year'); setOpen(true); }} style={({ pressed }) => ({ ...control(pressed || open || active), width: 40 })}>
        <Icon name="filter" size={16} color={ink.text} />
        {active ? <View style={{ position: 'absolute', top: 1, right: 1, width: 9, height: 9, borderRadius: 5, backgroundColor: c.primary, borderWidth: 1.5, borderColor: c.surfaceRaised }} /> : null}
      </Pressable>
      <GlassPopover visible={open} title="Show in your Atlas" expected={400} onClose={() => setOpen(false)}>
        {groups.map((g) => { const on = part === g.id; return <View key={g.id} style={{ borderRadius: 14, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${g.label}: ${g.value}`} accessibilityState={{ expanded: on }} onPress={() => { tap(); setPart(g.id); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12 }}>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.text }}>{g.label}</Text><Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontFamily: fonts.ui, fontSize: 13.5, color: c.muted, fontVariant: ['tabular-nums'] }}>{g.value}</Text>
            <View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}><Icon name="chevron" size={13} color={c.muted} /></View></Pressable>
          {on ? <View accessibilityRole="radiogroup" accessibilityLabel={g.label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 10, paddingBottom: 10 }}>{g.options.map((o) => <Pressable key={o.id} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: o.on }} onPress={() => { tap(); setOpen(false); if (!o.on) o.pick(); }}
            style={({ pressed }) => ({ flexGrow: 1, minWidth: '30%', minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: o.on ? c.selectedBorder : c.border, backgroundColor: pressed || o.on ? c.washSecondary : 'transparent' })}>
            <Text style={{ fontFamily: o.on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.5, color: o.on ? c.selectedText : c.text, fontVariant: ['tabular-nums'] }}>{o.label}</Text></Pressable>)}</View> : null}
        </View>; })}
        {active ? <Text accessibilityRole="button" onPress={() => { setOpen(false); onLens({ kind: 'year', year }); onStatus('all'); onQuarter(null); }} style={{ paddingVertical: 8, textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.link }}>Back to {year}, everything</Text> : null}
      </GlassPopover>
    </View>
  );
}

/** First visit: an invitation, not ten empty boxes. */
function AtlasWelcome({ year, stars, existing, draft, onDesign, onBuild }: { year: number; stars: StarState[]; existing: number; draft: boolean; onDesign: () => void; onBuild: () => void }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const fg = theme.c.text;
  return (
    <HeroSurface radius={28} washes={`radial-gradient(80% 90% at 20% 30%, ${mixColor(theme.c.chart2, 0.26)}, transparent 65%), radial-gradient(70% 80% at 85% 90%, ${mixColor(theme.c.chart5, 0.2)}, transparent 65%)`}>
      <View style={{ paddingHorizontal: 5, paddingTop: 4, paddingBottom: 8, gap: 10 }}>
        <AtlasConstellation stars={stars.map((x, i) => ({ ...x, count: i % 3 === 0 ? 2 : 1, achieved: 0 }))} width={width - 24 - 10} />
        <Text variant="eyebrow" tone="muted">Level 10 Life · The Art of Becoming</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.5, color: fg }}>This is your space to imagine a life.</Text>
        <Text variant="body" tone="muted">Ten areas of life, and whatever you hope to experience, learn, nurture or become in each. You don’t need to have it figured out.</Text>
        {([['Imagine boldly.', 'Start with one aspiration or fifty.'], ['Skip freely.', 'Not every area needs something this year.'], ['Return whenever.', 'Nothing is locked, and your Atlas changes as you do.']] as const).map(([b, t]) => (
          <View key={b} style={{ flexDirection: 'row', gap: 8 }}><Icon name="sparkle" size={12} color={theme.c.primary} /><Text variant="body" style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiBold }}>{b}</Text> {t}</Text></View>
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button compact icon="sparkle" label={draft ? `Resume designing ${year}` : `Design My ${year}`} onPress={onDesign} />
          <MuseButton label="Build My Atlas Myself" height={40} onPress={onBuild} />
        </View>
        {existing > 0 ? <Text variant="meta" tone="muted">Your {existing} existing aspiration{existing === 1 ? ' is' : 's are'} safe, and waiting in your Atlas.</Text> : null}
      </View>
    </HeroSurface>
  );
}

// ── A Life Area (AtlasArea.tsx) ──────────────────────────────────────────────────────────────────────────────
type RowContext = { secondary: string[]; years: number[]; related: { id: string; title: string }[]; rituals: string[]; tasks: { done: number; total: number }; latestNote?: string; source?: boolean };
type RowActions = { toggleMilestone: (m: Milestone) => void; addMilestone: (title: string) => Promise<boolean>; addNote: (note: string) => Promise<boolean>; record: (value: number) => Promise<boolean>; achieve: () => void; open: () => void; openRelated: (id: string) => void; openSource: () => void };
type Arrange = { first: boolean; last: boolean; busy: boolean; onEarlier: () => void; onLater: () => void };
type RowItem = { a: Aspiration; progress: Progress; context: RowContext; actions: RowActions; arrange?: Arrange; aside?: React.ReactNode };
const pageSize = 6;
const showsNumbers = (a: Aspiration) => a.showProgress !== false && a.planningStyle !== 'practice' && a.planningStyle !== 'exploration' && a.progressKind !== 'binary';

function AtlasArea({ id,onAreaLayout,glyph, tone, numeral, label, whisper, vision, items, expanded, onToggle, onAdd, busy, today, emptyNote, kind = 'area', stories, onOpenStory }: {
  id: string;onAreaLayout?:(id:string,y:number)=>void; glyph: string; tone: number; numeral: string; label: string; whisper: string; vision?: string; items: RowItem[]; expanded: string | null; onToggle: (id: string) => void;
  onAdd?: (title: string) => Promise<boolean>; busy: boolean; today: string; emptyNote?: string; kind?: 'area' | 'awaiting'; stories?: AreaStories; onOpenStory?: (kind: 'chapter' | 'experience', id: string | null) => void;
}) {
  const { theme } = useTheme();
  const toneOf = useTone();
  const markA = toneOf(tone);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / pageSize)), current = Math.min(page, pages - 1), shown = items.slice(current * pageSize, current * pageSize + pageSize);
  const done = items.filter((i) => i.a.status === 'completed').length;
  return (
    <View nativeID={`atlas-area-${id}`} onLayout={event=>onAreaLayout?.(id,event.nativeEvent.layout.y)} style={{ borderRadius: 20, borderWidth: 1, borderStyle: kind === 'awaiting' ? 'dashed' : 'solid', borderColor: theme.c.border, borderTopColor: kind === 'awaiting' ? theme.c.border : theme.c.edge, overflow: 'hidden', shadowColor: theme.dark ? '#000' : '#4d4482', shadowOpacity: theme.dark ? 0.3 : 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}>
      <CssGradient css={`${kind === 'area' ? `radial-gradient(60% 140% at 0% 0%, ${mixColor(markA, 0.13)}, transparent 70%), ` : ''}${theme.c.surface}`} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ padding: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 9, borderBottomWidth: 1, borderBottomColor: mixColor(markA, 0.28, theme.c.border) }}>
          <IconTile name={glyph} tone={tone as MuseTone} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
              <Text style={{ fontFamily: fonts.displayRegular, fontSize: 15, letterSpacing: 0.9, color: mixColor(markA, 0.75, theme.c.text) }}>{numeral}</Text>
              <Text style={{ fontFamily: fonts.editorial, fontSize: 20, lineHeight: 24, letterSpacing: -0.2, color: theme.c.text, flexShrink: 1 }} numberOfLines={1}>{label}</Text>
            </View>
            <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 13.5, lineHeight: 18, color: theme.c.muted }} numberOfLines={2}>{vision ? `“${vision}”` : whisper}</Text>
          </View>
          <Text variant="meta" tone="muted" style={{ fontVariant: ['tabular-nums'], alignSelf: 'flex-start', marginTop: 2 }}>{items.length ? `${items.length}${done ? ` · ${done}★` : ''}` : emptyNote}</Text>
        </View>
        <View style={{ gap: 7 }}>
          {shown.map((item) => <AspirationRow key={item.a.id} item={item} mark={markA} markB={toneOf((tone % 8) + 1)} expanded={expanded === item.a.id} onToggle={() => onToggle(item.a.id)} busy={busy} today={today} />)}
          {onAdd ? <QuickAdd label={label} onAdd={onAdd} busy={busy} mark={markA} tone={tone} /> : null}
        </View>
        {pages > 1 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
            <Text variant="meta" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{current * pageSize + 1}–{Math.min(items.length, current * pageSize + pageSize)} of {items.length}</Text>
            <MuseButton accessibilityLabel={`Previous ${label} aspirations`} disabled={current === 0} height={34} style={{ width: 38, paddingHorizontal: 0 }} onPress={() => setPage(current - 1)}><View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={15} color={theme.c.text} /></View></MuseButton>
            <MuseButton accessibilityLabel={`Next ${label} aspirations`} disabled={current >= pages - 1} height={34} style={{ width: 38, paddingHorizontal: 0 }} onPress={() => setPage(current + 1)}><View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={15} color={theme.c.text} /></View></MuseButton>
          </View>
        ) : null}
        {stories ? <AreaStoriesStrip stories={stories} label={label} onOpen={onOpenStory} /> : null}
      </View>
    </View>
  );
}

/** #214: the Chapters and Experiences linked to this Life Area, as rows of small covers that open the original. */
function AreaStoriesStrip({ stories, label, onOpen }: { stories: AreaStories; label: string; onOpen?: (kind: 'chapter' | 'experience', id: string | null) => void }) {
  const { theme } = useTheme();
  if (!stories.chapters.length && !stories.experiences.length) return null;
  const tile = (key: string, title: string, sub: string, art: React.ReactNode, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="link" accessibilityLabel={`${title}, ${sub}`} onPress={onPress} style={{ width: 132, flexDirection: 'row', gap: 7, alignItems: 'center', padding: 5, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
      <View style={{ width: 34, height: 34, borderRadius: 8, overflow: 'hidden' }}>{art}</View>
      <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: theme.c.text }} numberOfLines={1}>{title}</Text><Text style={{ fontSize: 10.5, color: theme.c.muted, fontVariant: ['tabular-nums'] }} numberOfLines={1}>{sub}</Text></View>
    </Pressable>
  );
  const row = (name: string, children: React.ReactNode) => <View style={{ gap: 5 }}><Text variant="eyebrow" tone="muted">{name}</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{children}</View></View>;
  return (
    <View style={{ gap: 8, paddingTop: 4 }}>
      {stories.chapters.length ? row('My Chapters', <>{stories.chapters.slice(0, 6).map((c) => tile(c.id, c.title, `${c.closed ? 'Closed · ' : ''}${c.range}`, <CoverArt cover={c.cover} style={{ flex: 1 }} />, () => onOpen?.('chapter', c.id)))}
        {stories.chapters.length > 6 ? <Text variant="meta" style={{ color: theme.c.link }} onPress={() => onOpen?.('chapter', null)}>+{stories.chapters.length - 6} more</Text> : null}</>) : null}
      {stories.experiences.length ? row('My Experiences', <>{stories.experiences.slice(0, 6).map((e) => tile(e.id, e.title, e.date ? dateLabel(e.date).replace(/^\w+, /, '') : '', e.photo ? <BucketPhoto image={e.photo} style={{ flex: 1 }} /> : <CoverArt cover={e.cover} style={{ flex: 1 }} />, () => onOpen?.('experience', e.id)))}
        {stories.experiences.length > 6 ? <Text variant="meta" style={{ color: theme.c.link }} onPress={() => onOpen?.('experience', null)}>+{stories.experiences.length - 6} more</Text> : null}</>) : null}
      {void label}
    </View>
  );
}

const statusWord: Record<Aspiration['status'], string> = { planned: 'Planned', active: 'In progress', paused: 'Resting', completed: 'Achieved', archived: 'Archived', discontinued: 'Set aside' };
function Preview({ a, progress, mark, markB }: { a: Aspiration; progress: Progress; mark: string; markB: string }) {
  const { theme } = useTheme();
  if (!showsNumbers(a) || !progress.available) return null;
  if (a.progressKind === 'milestones') {
    const m = milestoneProgress(a); if (!m.total) return null;
    return (
      <View style={{ alignItems: 'flex-end', gap: 4, minWidth: 50 }}>
        <View style={{ flexDirection: 'row', gap: 3 }}>{a.milestones.slice(0, 8).map((ms) => <View key={ms.id} style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1.4, borderColor: ms.completedOn ? mark : mixColor(mark, 0.7, theme.c.text), backgroundColor: ms.completedOn ? mark : 'transparent' }} />)}</View>
        <Text style={{ fontSize: 11, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{m.done}/{m.total}</Text>
      </View>
    );
  }
  return (
    <View style={{ alignItems: 'flex-end', gap: 4, minWidth: 50 }}>
      <View style={{ width: 56, height: 5, borderRadius: 999, overflow: 'hidden', backgroundColor: withAlpha(theme.c.text, 0.12) }}><CssGradient css={`linear-gradient(90deg, ${mark}, ${markB})`} style={{ height: '100%', width: `${Math.max(3, progress.percent ?? 0)}%`, borderRadius: 999 }} /></View>
      <Text style={{ fontSize: 11, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{a.progressKind === 'manual' ? `${Math.round(progress.percent ?? 0)}%` : `${progress.current ?? 0}${progress.target ? `/${progress.target}` : ''}`}</Text>
    </View>
  );
}

function AspirationRow({ item, mark, markB, expanded, onToggle, busy, today }: { item: RowItem; mark: string; markB: string; expanded: boolean; onToggle: () => void; busy: boolean; today: string }) {
  const { theme } = useTheme();
  const { a, progress, aside } = item;
  const warm = theme.c.warm, done = a.status === 'completed';
  const next = nextMilestone(a), when = whenLabel(a), late = a.targetDate && a.targetDate < today && isOpen(a);
  const meta = [done && a.completedOn ? `Achieved ${dateLabel(a.completedOn)}` : a.status !== 'active' ? statusWord[a.status] : '', late ? 'Past its date' : when, next && !done ? `Next: ${next.title}` : ''].filter(Boolean);
  const rest = a.status === 'paused' || a.status === 'discontinued';
  return (
    <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 58, borderRadius: 16, borderWidth: 1, overflow: 'hidden',
        borderColor: expanded ? mixColor(mark, 0.7, theme.c.border) : done ? mixColor(warm, 0.45, theme.c.border) : theme.c.border,
        shadowColor: mark, shadowOpacity: expanded ? 0.35 : 0, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }}>
        <CssGradient css={`${done ? `linear-gradient(135deg, ${mixColor(warm, 0.1)}, transparent 55%), ` : ''}${mixColor(theme.c.surfaceRaised, 0.7)}`} style={{ position: 'absolute', inset: 0 }} />
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${a.title}${meta.length ? `. ${meta.join(', ')}` : ''}`} onPress={() => { tap(); onToggle(); }}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 11, paddingVertical: 9 }}>
          <StatusStar status={a.status} mark={mark} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 20, color: rest ? theme.c.muted : theme.c.text }} numberOfLines={2}>{a.icon ? `${a.icon} ` : ''}{a.title}</Text>
            {meta.length ? <Text style={{ fontSize: 12, color: theme.c.muted }} numberOfLines={1}>{meta.join(' · ')}</Text> : null}
          </View>
          <Preview a={a} progress={progress} mark={mark} markB={markB} />
          <View style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}><Icon name="chevron" size={14} color={theme.c.muted} /></View>
        </Pressable>
        {aside ? <View style={{ paddingRight: 8 }}>{aside}</View> : null}
      </View>
      {expanded ? <RowBody item={item} mark={mark} busy={busy} /> : null}
    </View>
  );
}

function InlineForm({ placeholder, button, onSubmit, busy, keyboard, multiline, label }: { placeholder: string; button: string; onSubmit: (v: string) => Promise<boolean>; busy: boolean; keyboard?: 'decimal-pad'; multiline?: boolean; label: string }) {
  const { theme } = useTheme();
  const [v, setV] = useState('');
  const submit = () => { if (!v.trim()) return; void onSubmit(v.trim()).then((ok) => { if (ok) setV(''); }); };
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      <TextInput accessibilityLabel={label} value={v} onChangeText={setV} placeholder={placeholder} placeholderTextColor={theme.c.muted} keyboardType={keyboard} multiline={multiline} onSubmitEditing={submit}
        style={{ fontFamily: fonts.ui, flex: 1, minHeight: 38, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 14 }} />
      <MuseButton label={button} height={38} disabled={busy || !v.trim()} onPress={submit} />
    </View>
  );
}

function RowBody({ item, mark, busy }: { item: RowItem; mark: string; busy: boolean }) {
  const { theme } = useTheme();
  const { a, progress, context, actions, arrange } = item;
  const open = isOpen(a), m = milestoneProgress(a), next = nextMilestone(a), numbers = showsNumbers(a);
  const label = (t: string, extra?: string) => <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 1.5, textTransform: 'uppercase', color: mixColor(mark, 0.7, theme.c.text) }}>{t}{extra ? <Text style={{ fontFamily: fonts.ui, letterSpacing: 0, textTransform: 'none', color: theme.c.muted }}>{extra}</Text> : null}</Text>;
  return (
    <View style={{ borderRadius: 18, borderWidth: 1, borderColor: mixColor(mark, 0.45, theme.c.border), overflow: 'hidden' }}>
      <CssGradient css={`linear-gradient(160deg, ${mixColor(mark, 0.09)}, transparent 50%), ${theme.c.surfaceRaised}`} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ padding: 12, gap: 11 }}>
        {a.motivation || a.description ? (
          <View style={{ gap: 5 }}>
            {a.motivation ? <View style={{ borderLeftWidth: 3, borderLeftColor: mark, paddingLeft: 11 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 22, color: theme.c.text }}>{a.motivation}</Text></View> : null}
            {a.description ? <Text variant="body" tone="muted">{a.description}</Text> : null}
          </View>
        ) : null}
        {a.status === 'completed' ? (
          <View style={{ flexDirection: 'row', gap: 12, padding: 11, borderRadius: 14, borderWidth: 1, borderColor: mixColor(theme.c.warm, 0.45, theme.c.border), backgroundColor: mixColor(theme.c.warm, 0.1) }}>
            {a.keepsake ? <BucketPhoto image={a.keepsake} style={{ width: 76, height: 76, borderRadius: 12 }} /> : null}
            <View style={{ flex: 1, gap: 3 }}>
              <Text variant="eyebrow" tone="muted">Achieved{a.completedOn ? ` · ${dateLabel(a.completedOn)}` : ''}</Text>
              {[a.completion?.meaningful, a.completion?.learned, a.completion?.feels, !a.completion ? a.reflection : null].filter(Boolean).map((q, i) => <Text key={i} style={{ fontFamily: fonts.editorialItalic, fontSize: 14, color: theme.c.text }}>“{q}”</Text>)}
            </View>
          </View>
        ) : null}
        <View style={{ gap: 7 }}>
          {a.progressKind !== 'milestones' ? (
            <View style={{ gap: 4 }}>
              {label(progress.automatic ? `From ${progress.source}` : a.progressKind === 'binary' ? 'One finish line' : 'Progress')}
              <Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: theme.c.text }}>{a.progressKind === 'binary' ? (a.status === 'completed' ? 'Done, and wonderfully so.' : 'You’ll know when you’ve done it.') : numbers ? progressText(a, progress) : 'Not measured. Notes and milestones tell this story.'}</Text>
              {progress.automatic ? <Text variant="meta" tone="muted">Updates automatically{context.source ? <> · <Text variant="meta" style={{ color: theme.c.link }} onPress={actions.openSource}>Open {progress.source}</Text></> : null}</Text> : null}
              {open && (a.progressKind === 'numeric' || a.progressKind === 'manual') ? <InlineForm label={a.progressKind === 'manual' ? 'Percent done' : `Where you are${a.unit ? ` in ${a.unit}` : ''}`} placeholder={a.progressKind === 'manual' ? '% done' : `Now at…${a.unit ? ` (${a.unit})` : ''}`} button="Record" keyboard="decimal-pad" busy={busy}
                onSubmit={async (t) => { const v = Number(t); if (!Number.isFinite(v) || v < 0 || (a.progressKind === 'manual' && v > 100)) return false; return actions.record(v); }} /> : null}
            </View>
          ) : null}
          {a.milestones.length || open ? label(a.progressKind === 'milestones' ? 'Milestones' : 'Steps along the way', m.total && numbers && a.progressKind === 'milestones' ? ` · ${m.done} of ${m.total}` : undefined) : null}
          {a.milestones.length ? a.milestones.map((ms) => (
            <Pressable key={ms.id} accessibilityRole="checkbox" accessibilityState={{ checked: !!ms.completedOn, disabled: busy }} disabled={busy} onPress={() => { tap(); actions.toggleMilestone(ms); }} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', minHeight: 34, paddingVertical: 5, paddingHorizontal: 2 }}>
              <View style={{ width: 18, height: 18, marginTop: 1, borderRadius: 5, borderWidth: 1.5, borderColor: ms.completedOn ? mark : theme.c.muted, backgroundColor: ms.completedOn ? mark : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{ms.completedOn ? <Icon name="check" size={12} color="#fff" strokeWidth={2.6} /> : null}</View>
              <Text variant="body" style={{ flex: 1, color: ms.completedOn ? theme.c.muted : theme.c.text, textDecorationLine: ms.completedOn ? 'line-through' : 'none', textDecorationColor: mixColor(mark, 0.6) }}>{ms.title}{ms.completedOn ? <Text style={{ fontSize: 12, color: theme.c.muted }}> · {dateLabel(ms.completedOn)}</Text> : ms.targetDate ? <Text style={{ fontSize: 12, color: theme.c.muted }}> · by {dateLabel(ms.targetDate)}</Text> : null}</Text>
            </Pressable>
          )) : open ? <Text variant="meta" tone="muted">{a.progressKind === 'milestones' ? 'No steps yet. Add the first one whenever you know it.' : 'Optional: a few meaningful steps, whenever you know them.'}</Text> : null}
          {open ? <InlineForm label={`Add a milestone to ${a.title}`} placeholder="Add a milestone" button="Add" busy={busy} onSubmit={actions.addMilestone} /> : null}
          {next && a.progressKind !== 'milestones' ? <Text variant="meta" tone="muted">Next step: {next.title}</Text> : null}
        </View>
        <View style={{ gap: 7 }}>
          {context.years.length || context.secondary.length || context.related.length || context.rituals.length || context.tasks.total ? (
            <View style={{ gap: 5 }}>
              {context.years.length ? <Conn icon="calendar" text={`Chosen for ${context.years.join(', ')}`} /> : null}
              {context.secondary.length ? <Conn icon="sparkle" text={`Also nurtures ${context.secondary.join(', ')}`} /> : null}
              {context.rituals.length ? <Conn icon="rituals" text={`Supported by ${context.rituals.join(', ')}`} /> : null}
              {context.tasks.total ? <Conn icon="check" text={`${context.tasks.done} of ${context.tasks.total} Planner tasks done`} /> : null}
              {context.related.map((r) => <Conn key={r.id} icon="link" text={r.title} link onPress={() => actions.openRelated(r.id)} />)}
            </View>
          ) : null}
          {context.latestNote ? <View style={{ gap: 3, padding: 10, borderRadius: 12, backgroundColor: theme.c.surfaceSubtle }}>{label('Latest note')}<Text variant="body">{context.latestNote}</Text></View> : null}
          {open ? <InlineForm label={`Add a note to ${a.title}`} placeholder="A small win, a snag, a thought" button="Note" busy={busy} onSubmit={actions.addNote} /> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.c.border }}>
          {open ? <Button compact icon="sparkle" label="Mark achieved" disabled={busy} onPress={actions.achieve} /> : null}
          <MuseButton label="Open details" height={38} onPress={actions.open} />
          {arrange ? <View style={{ flexDirection: 'row', gap: 12, marginLeft: 'auto' }}>
            <Text accessibilityRole="button" accessibilityLabel={`Move ${a.title} earlier`} onPress={arrange.first || arrange.busy ? undefined : arrange.onEarlier} style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: arrange.first ? theme.c.muted : theme.c.link }}>← Earlier</Text>
            <Text accessibilityRole="button" accessibilityLabel={`Move ${a.title} later`} onPress={arrange.last || arrange.busy ? undefined : arrange.onLater} style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: arrange.last ? theme.c.muted : theme.c.link }}>Later →</Text>
          </View> : null}
        </View>
      </View>
    </View>
  );
}
function Conn({ icon, text, link, onPress }: { icon: string; text: string; link?: boolean; onPress?: () => void }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Icon name={icon} size={13} color={theme.c.muted} /><Text style={{ fontSize: 13.5, color: link ? theme.c.link : theme.c.muted, flex: 1 }} onPress={onPress}>{text}</Text></View>;
}

/** The ghost slot that closes a Life Area: type a name, press Return, it's in. */
function QuickAdd({ label, onAdd, busy, mark, tone }: { label: string; onAdd: (title: string) => Promise<boolean>; busy: boolean; mark: string; tone: number }) {
  const { theme } = useTheme();
  const [title, setTitle] = useState('');
  const submit = () => { const t = title.trim(); if (t) void onAdd(t).then((ok) => { if (ok) setTitle(''); }); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingLeft: 12, paddingRight: 8, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: mixColor(mark, 0.4, theme.c.border) }}>
      <PlusDisc tone={tone} />
      <TextInput accessibilityLabel={`Add an aspiration to ${label}`} maxLength={120} value={title} placeholder={`Add to ${label}…`} placeholderTextColor={theme.c.muted} onChangeText={setTitle} onSubmitEditing={submit} returnKeyType="done" style={{ fontFamily: fonts.ui, flex: 1, minHeight: 38, fontSize: 15, color: theme.c.text }} />
      {title.trim() ? <MuseButton label="Add" height={34} disabled={busy} onPress={submit} /> : null}
    </View>
  );
}
