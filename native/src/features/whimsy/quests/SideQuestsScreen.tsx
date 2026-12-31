import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, Alert, AccessibilityInfo, Animated, Easing, Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { todayInTimeZone, weekDates } from '@/lib/dates';
import { pickLine } from '@/lib/celebration-copy';
import { canRevealQuest, chosenSlots, currentDraw, drawSix, questById, questLibrary, questVibes, questWeekCountdown, recentQuestIds, reference, rerollQuest, sealQuestWeek, selectQuest, type DrawExperience, type QuestPreference } from '@/lib/whimsy/side-quests';
import type { QuestCompletion, QuestWeek } from '@/lib/whimsy/models';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Screen, Sheet } from '@native/components/Screen';
import { ModuleNav } from '@native/components/ModuleNav';
import { CssGradient } from '@native/components/CssGradient';
import { ChoiceMenu, MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { useCelebrate } from '@native/components/NativeCelebrations';
import { currentProfile } from '@native/data/stores';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { Mark, chart } from '@native/features/whimsy/observatory/parts';
import { JournalStat } from '@native/features/whimsy/JournalKit';
import { funTabs } from '@native/features/whimsy/fortunes/FortunesScreen';
import { TextButton } from '@native/features/whimsy/fortunes/parts';
import { Envelope, QuestDeckArt } from './QuestArt';
import { addCompletion, removeCompletion, savePreference, saveWeek as persistWeek, useSideQuests, uuid } from './store';
import { ShareToStream } from '@native/features/stream-share/ShareToStream';

const questMarks: Record<string, { icon: string; tone: number }> = { Adventurous: { icon: 'compass', tone: 1 }, 'Chaos Goblin': { icon: 'bolt', tone: 2 }, Cozy: { icon: 'crescent', tone: 4 }, Creative: { icon: 'palette', tone: 5 }, Social: { icon: 'smile', tone: 3 } };
const questMark = (category: string) => questMarks[category] ?? { icon: 'compass', tone: 1 };
const experienceLabel: Record<DrawExperience, string> = { surprise: 'Surprise Me', balance: 'A Little Balance', vibe: 'Choose Your Vibe' };
const weekLabel = (weekStart: string) => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${weekStart}T12:00:00Z`));
const ordinal = ['one', 'two', 'three', 'four', 'five', 'six'];
function openMenu(title: string, actions: { label: string; run: () => void }[]) {
  if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ title, options: [...actions.map((a) => a.label), 'Cancel'], cancelButtonIndex: actions.length }, (i) => actions[i]?.run());
  else Alert.alert(title, undefined, [...actions.map((a) => ({ text: a.label, onPress: a.run })), { text: 'Cancel', style: 'cancel' as const }]);
}

/** The Weekly Draw (components/whimsy/WeeklySideQuests): hidden from navigation, as on the web, but its link still opens. */
export function SideQuestsScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const celebrateMoment = useCelebrate();
  const timeZone = currentProfile().timeZone ?? 'UTC';
  const s = useSideQuests();
  const { records, preference, preferenceLoaded } = s;
  const [today, setToday] = useState(() => todayInTimeZone(timeZone));
  const [localWeek, setLocalWeek] = useState<QuestWeek | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [retryWork, setRetryWork] = useState<(() => Promise<void>) | null>(null);
  const [charge, setCharge] = useState(0), [celebrate, setCelebrate] = useState(''), [allCelebrated, setAllCelebrated] = useState(false);
  const [confirmExperience, setConfirmExperience] = useState<QuestPreference | null>(null), [details, setDetails] = useState<string | null>(null), [swap, setSwap] = useState<{ from: string; to: string } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null), started = useRef(0), charging = useRef(false), committing = useRef(false);
  const weekStart = weekDates(today)[0];
  const serverWeek = records?.questWeeks.find((w) => w.weekStart === weekStart);
  const week = localWeek?.weekStart === weekStart && localWeek.revision >= (serverWeek?.revision ?? 0) ? localWeek : serverWeek;
  const completions = records?.questCompletions ?? [];
  const completedForWeek = completions.filter((x) => x.weekId === week?.id && week?.selectedIds.includes(x.quest.contentId));
  useEffect(() => { const t = setInterval(() => setToday(todayInTimeZone(timeZone)), 30000); return () => clearInterval(t); }, [timeZone]);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  const announce = (m: string) => AccessibilityInfo.announceForAccessibility(m);

  async function reloadLatest() { setError(''); setRetryWork(null); setLocalWeek(null); await s.loadPreference(); await s.retry(); }
  function failure(e: unknown, work: () => Promise<void>) { setError(e instanceof Error ? e.message : 'Your change was not saved. Retry or reload.'); setRetryWork(() => work); void s.retry(); }
  async function applyPreference(next: QuestPreference, redraw: boolean) {
    const commandId = uuid(), expected = preference.revision;
    const work = async () => { setBusy(true); setError(''); try { const saved = await savePreference(next, expected, commandId); s.setPreference(saved); setRetryWork(null); if (redraw) await freshDraw(next); } catch (e) { failure(e, work); } finally { setBusy(false); } };
    await work();
  }
  async function saveWeek(next: QuestWeek, commandId = uuid(), onSaved?: () => void) {
    const expected = week?.revision ?? 0;
    const work = async () => { setBusy(true); setError(''); try { const saved = await persistWeek(next, expected, commandId); setLocalWeek(saved); onSaved?.(); setRetryWork(null); } catch (e) { failure(e, work); } finally { setBusy(false); } };
    await work();
  }
  function freshDraw(nextPreference: QuestPreference) {
    const recent = recentQuestIds(records?.questWeeks ?? [], weekStart); for (const r of week?.draws ?? []) recent.add(r.contentId);
    let drawn; try { drawn = drawSix(nextPreference, recent); } catch (e) { setError(e instanceof Error ? e.message : 'Not enough quests are available for this draw.'); return Promise.resolve(); }
    const now = new Date().toISOString();
    const next: QuestWeek = week ? { ...week, draws: [...week.draws, ...drawn], activeIds: drawn.map((r) => r.contentId), revealedIds: [], chosenSlots: [], selectedIds: [] }
      : { id: uuid(), userId: currentProfile().id, revision: 0, createdAt: now, updatedAt: now, weekStart, timeZone, draws: drawn, activeIds: drawn.map((r) => r.contentId), revealedIds: [], chosenSlots: [], selectedIds: [], swaps: [] };
    return saveWeek(next);
  }
  function changeExperience(next: QuestPreference) { if (busy || !preferenceLoaded) return; if (week?.committedAt) { void applyPreference(next, false); return; } if (week?.selectedIds.length) { setConfirmExperience(next); return; } void applyPreference(next, !!week); }
  function reveal(id: string) { if (!week || week.committedAt || week.revealedIds?.includes(id)) return; const index = currentDraw(week).findIndex((r) => r.contentId === id); if (index < 0 || !canRevealQuest(week, index)) return; void saveWeek({ ...week, chosenSlots: [...new Set([...chosenSlots(week), index])], revealedIds: [...(week.revealedIds ?? []), id] }); }
  function choose(id: string) { if (!week) return; const next = selectQuest(week, id); if (next !== week) void saveWeek(next); }
  function reroll(id: string) { if (!week) return; try { void saveWeek(rerollQuest(week, id, preference, recentQuestIds(records?.questWeeks ?? [], weekStart))); } catch (e) { setError(e instanceof Error ? e.message : 'Reroll unavailable.'); } }
  function commit() { if (!week || busy || committing.current) return; committing.current = true; setCharge(0); announce('Fate sealed. Saving your three quests.'); void saveWeek(sealQuestWeek(week, new Date().toISOString())).finally(() => { committing.current = false; }); }
  function stopCharge() { if (timer.current) clearInterval(timer.current); timer.current = null; charging.current = false; started.current = 0; setCharge(0); }
  function startCharge() { if (!week || week.selectedIds.length !== 3 || busy || charging.current) return; charging.current = true; started.current = Date.now(); announce('Hold for three seconds to seal your fate.'); timer.current = setInterval(() => { const next = Math.min(1, (Date.now() - started.current) / 3000); setCharge(next); if (next >= 1) { stopCharge(); commit(); } }, 40); }
  async function complete(id: string) {
    if (!week || busy) return; const quest = questById(id); if (!quest) return;
    const existing = completions.find((x) => x.weekId === week.id && x.quest.contentId === id);
    const commandId = uuid(), completionId = uuid(), now = new Date().toISOString();
    const work = async () => {
      setBusy(true); setError('');
      try {
        if (existing) await removeCompletion(existing, commandId);
        else {
          await addCompletion({ id: completionId, date: todayInTimeZone(timeZone), timeZone, weekId: week.id, quest: reference(quest), category: quest.category as QuestCompletion['category'], completedAt: now }, commandId);
          announce(`${quest.title} complete. A little star for you.`); setCelebrate(quest.id);
          if (completedForWeek.length === 2) { setAllCelebrated(true); celebrateMoment({ kind: 'constellation', stars: 3, message: pickLine('quest'), detail: 'All three quests, complete.', key: `quests:${week.id}` }); }
          setTimeout(() => { setCelebrate(''); setAllCelebrated(false); }, 750);
        }
        setRetryWork(null);
      } catch (e) { failure(e, work); } finally { setBusy(false); }
    };
    await work();
  }
  const swapCandidates = () => { const excluded = new Set([...(week?.selectedIds ?? []), ...(week?.draws.map((r) => r.contentId) ?? [])]); return questLibrary.filter((q) => !excluded.has(q.id) && q.state === 'published'); };
  function confirmSwap() { if (!week || !swap || busy) return; const nextQuest = questById(swap.to); if (!nextQuest) return; const next: QuestWeek = { ...week, draws: [...week.draws, reference(nextQuest)], selectedIds: week.selectedIds.map((id) => id === swap.from ? swap.to : id), swaps: [...week.swaps, { from: swap.from, to: reference(nextQuest), at: new Date().toISOString() }] }; setSwap(null); void saveWeek(next); }
  const history = (records?.questWeeks ?? []).filter((w) => w.weekStart < weekStart && w.committedAt).sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  const detailQuest = details ? questById(details) : undefined;
  const weekTag = <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
    <Text variant="eyebrow">Week of {weekLabel(weekStart)}</Text>
    <Text variant="eyebrow" style={{ color: c.secondary }}>✦ {questWeekCountdown(weekStart, today)}</Text>
  </View>;
  const hero = (title: string, body: string, stats: { label: string; value: string; small?: string }[], opened: number, chosen: number) => <View style={{ gap: 12 }}>
    <View style={{ alignItems: 'center', minHeight: 150 }}><QuestDeckArt opened={opened} chosen={chosen} /></View>
    {weekTag}
    <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 32, lineHeight: 35, color: c.text }}>{title}</Text>
    <Text style={{ fontSize: 14.5, lineHeight: 22, color: c.muted }}>{body}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{stats.map((x) => <JournalStat key={x.label} {...x} />)}</View>
  </View>;
  const archive = (children: React.ReactNode) => <View style={{ gap: 18, padding: 18, ...theme.lift, borderRadius: 24, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><CardSky aura={false} />
    <CssGradient css={`radial-gradient(circle at 85% 12%, ${mixColor(chart(theme, 3), 0.16)}, transparent 55%)`} style={{ position: 'absolute', inset: 0 }} />
    <CssGradient css={`radial-gradient(circle at 0% 60%, ${mixColor(chart(theme, 6), 0.1)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
    {children}
  </View>;

  return <Screen title="The Weekly Draw" subtitle="Six possibilities. Three adventures. One week." back onRefresh={() => void reloadLatest()}
    toolbar={<ModuleNav ns="fun" value={'side-quests' as never} onChange={(id) => { if (id !== 'side-quests') router.push({ pathname: '/fortunes', params: { view: id } }); }} tabs={funTabs()} />}>
    {!week?.committedAt ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <ChoiceMenu label="Draw Experience" value={preference.experience} options={(Object.keys(experienceLabel) as DrawExperience[]).map((id) => ({ id, label: experienceLabel[id] }))} onSelect={(id) => changeExperience({ ...preference, experience: id })} />
      {preference.experience === 'vibe' ? <ChoiceMenu label="Choose your vibe" value={preference.vibe} options={questVibes.map((v) => ({ id: v, label: v }))} onSelect={(v) => changeExperience({ ...preference, vibe: v })} /> : null}
    </View> : null}
    {!s.loaded ? <Text style={{ fontSize: 14, color: c.muted }}>Loading your private quest history…</Text> : null}
    {s.error || s.preferenceError ? <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}><Text style={{ flex: 1, fontSize: 14, color: c.text }}>{s.error || s.preferenceError}</Text><TextButton label="Retry" onPress={() => void reloadLatest()} /></View> : null}

    {s.loaded && !s.error && preferenceLoaded && !week ? <View style={{ alignItems: 'center', gap: 12, padding: 20, ...theme.lift, borderRadius: 26, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><CardSky aura={false} />
      <CssGradient css={`radial-gradient(80% 100% at 0% 50%, ${mixColor(c.secondary, 0.18)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
      <QuestDeckArt />
      {weekTag}
      <Text style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 31, textAlign: 'center', color: c.text }}>Ready to see what this week might hold?</Text>
      <Text style={{ fontSize: 14.5, lineHeight: 21, textAlign: 'center', color: c.muted }}>Six sealed invitations. Open the ones that tempt you and keep three adventures for the week.</Text>
      <MuseButton primary height={46} disabled={busy || !preferenceLoaded} onPress={() => void freshDraw(preference)} style={{ paddingHorizontal: 20, borderRadius: 999 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><MuseStar size={16} color="aqua" /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.onAccent }}>Draw six invitations</Text></View></MuseButton>
    </View> : null}

    {week && !week.committedAt ? archive(<>
      {hero('Choose your adventures', 'Six sealed invitations. Open the ones that tempt you and keep three adventures for the week.', [{ label: 'Chosen', value: String(week.selectedIds.length), small: ' of 3' }, { label: 'Opened', value: String(week.revealedIds?.length ?? 0), small: ' of 6' }, { label: 'Still sealed', value: String(6 - (week.revealedIds?.length ?? 0)) }], week.revealedIds?.length ?? 0, week.selectedIds.length)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {currentDraw(week).map((ref, index) => {
          const quest = questById(ref.contentId);
          if (!quest) return <Text key={ref.contentId} accessibilityRole="alert" style={{ color: c.text }}>Quest content unavailable.</Text>;
          const revealed = week.revealedIds?.includes(ref.contentId) ?? false, selected = week.selectedIds.includes(ref.contentId);
          return <QuestCard key={ref.contentId} index={index} quest={quest} revealed={revealed} selected={selected} canReveal={canRevealQuest(week, index)} busy={busy} full={week.selectedIds.length >= 3}
            onReveal={() => reveal(ref.contentId)} onChoose={() => choose(ref.contentId)} onReroll={() => reroll(ref.contentId)} />;
        })}
      </View>
      {week.selectedIds.length === 3 ? <SealPanel titles={week.selectedIds.map((id) => questById(id)?.title ?? '')} charge={charge} busy={busy} onStart={startCharge} onStop={stopCharge} /> : null}
    </>) : null}

    {week?.committedAt ? archive(<>
      {hero('Your fate is sealed.', 'The universe has spoken. She’s being a little dramatic about it.', [{ label: 'Complete', value: String(completedForWeek.length), small: ' of 3' }, { label: 'To go', value: String(3 - completedForWeek.length) }], 3, 3)}
      <Trail week={week} completions={completions} done={completedForWeek.length} />
      <View style={{ gap: 14 }}>
        {week.selectedIds.map((id, index) => {
          const quest = questById(id);
          if (!quest) return <Text key={id} accessibilityRole="alert" style={{ color: c.text }}>Quest content unavailable.</Text>;
          const done = completions.some((x) => x.weekId === week.id && x.quest.contentId === id), completion = completions.find((x) => x.weekId === week.id && x.quest.contentId === id);
          return <Collectible key={id} index={index} quest={quest} done={done} completionId={completion && !completion.id.startsWith('local-') ? completion.id : ''} celebrate={celebrate === id} busy={busy} onComplete={() => void complete(id)}
            onMore={() => openMenu(quest.title, [{ label: 'Details', run: () => setDetails(id) }, { label: 'Swap quest…', run: () => setSwap({ from: id, to: swapCandidates()[0]?.id ?? '' }) }])} />;
        })}
      </View>
      {completedForWeek.length === 3 ? <AllDone celebrate={allCelebrated} /> : null}
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>3 quests unlocked · Unfinished quests stay part of your history without penalty.</Text>
    </>) : null}

    {history.length ? <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 17.5, color: c.text }}>Earlier adventures</Text>
      {history.map((past) => <PastWeek key={past.id} week={past} completions={completions} />)}
    </View> : null}

    {error ? <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      <Text style={{ flexBasis: '100%', fontSize: 14, color: c.text }}>{error}</Text>
      {retryWork ? <MuseButton height={38} label="Retry save" disabled={busy} onPress={() => void retryWork()} style={{ paddingHorizontal: 13 }} /> : null}
      <TextButton label="Reload latest" onPress={() => void reloadLatest()} />
    </View> : null}

    <Sheet visible={!!confirmExperience} title="Refresh your draw?" onClose={() => setConfirmExperience(null)}>
      <View style={{ gap: 14 }}>
        <Text style={{ fontSize: 15, lineHeight: 22, color: c.text }}>Your current selections will be cleared and six new possibilities drawn. This week has not been sealed yet.</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <MuseButton height={42} label="Keep these quests" onPress={() => setConfirmExperience(null)} style={{ paddingHorizontal: 14 }} />
          <MuseButton primary height={42} label="Draw again" onPress={() => { if (confirmExperience) void applyPreference(confirmExperience, true); setConfirmExperience(null); }} style={{ paddingHorizontal: 14 }} />
        </View>
      </View>
    </Sheet>
    <Sheet visible={!!detailQuest} title={detailQuest?.title ?? ''} onClose={() => setDetails(null)}>
      {detailQuest ? <View style={{ gap: 12 }}>
        <Text style={{ fontSize: 15.5, lineHeight: 23, color: c.text }}>{detailQuest.body}</Text>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{detailQuest.category} · About {detailQuest.metadata.minutes} minutes</Text>
        <MuseButton height={42} label="Close" onPress={() => setDetails(null)} style={{ alignSelf: 'flex-start', paddingHorizontal: 16 }} />
      </View> : null}
    </Sheet>
    <Sheet visible={!!swap && !!week} title="Swap this quest?" onClose={() => setSwap(null)}>
      {swap ? <View style={{ gap: 14 }}>
        <Text style={{ fontSize: 15, lineHeight: 22, color: c.text }}>Your current quest and any completion history remain recorded. Pick a different possibility for this week.</Text>
        <ChoiceMenu label="Replacement quest" value={swap.to} options={swapCandidates().map((q) => ({ id: q.id, label: q.title }))} onSelect={(to) => setSwap({ ...swap, to })} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <MuseButton height={42} label="Cancel" onPress={() => setSwap(null)} style={{ paddingHorizontal: 14 }} />
          <MuseButton primary height={42} label="Confirm swap" disabled={!swap.to || busy} onPress={confirmSwap} style={{ paddingHorizontal: 14 }} />
        </View>
      </View> : null}
    </Sheet>
  </Screen>;
}

/** .muse-quest-card: sealed, an envelope with its sigil and a wax-sealed button; opened, the quest in its own ink. */
function QuestCard({ index, quest, revealed, selected, canReveal, busy, full, onReveal, onChoose, onReroll }: { index: number; quest: NonNullable<ReturnType<typeof questById>>; revealed: boolean; selected: boolean; canReveal: boolean; busy: boolean; full: boolean; onReveal: () => void; onChoose: () => void; onReroll: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, mark = questMark(quest.category), ink = chart(theme, mark.tone);
  const flip = useRef(new Animated.Value(1)).current, was = useRef(revealed);
  useEffect(() => { if (revealed && !was.current) { flip.setValue(0); Animated.timing(flip, { toValue: 1, duration: 320, easing: Easing.out(Easing.ease), useNativeDriver: true }).start(); } was.current = revealed; }, [revealed, flip]);
  return <View style={{ flexBasis: '46%', flexGrow: 1, minHeight: 230, borderRadius: 22, borderWidth: selected ? 2 : 1, borderColor: selected ? ink : revealed ? mixColor(ink, 0.35, c.border) : mixColor(c.selectedBorder, 0.3, c.border), backgroundColor: c.surfaceRaised, overflow: 'hidden',
    transform: [{ translateY: selected ? -6 : 0 }], shadowColor: selected ? ink : '#000', shadowOpacity: selected ? 0.7 : 0.08, shadowRadius: selected ? 14 : 10, shadowOffset: { width: 0, height: selected ? 0 : 6 } }}>
    {revealed ? <>
      <CssGradient css={`radial-gradient(110% 80% at 100% 0%, ${mixColor(ink, 0.18)}, transparent 62%)`} style={{ position: 'absolute', inset: 0 }} />
      <CssGradient css={`linear-gradient(90deg, ${ink}, ${mixColor(ink, 0.3)})`} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 3 }} />
      <Animated.View style={{ flex: 1, gap: 9, padding: 14, opacity: flip.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ perspective: 600 }, { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) }, { scale: flip.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Mark icon={mark.icon} tone={mark.tone} size="sm" />
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted }}>{quest.category}</Text>
          <View style={{ marginLeft: 'auto', paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, backgroundColor: c.surfaceControl }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: c.muted }}>{String(quest.metadata.minutes)} min</Text></View>
        </View>
        {selected ? <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, backgroundColor: mixColor(ink, 0.85, '#000000') }}><Icon name="check" size={12} color="#ffffff" /><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, color: '#ffffff' }}>Chosen</Text></View> : null}
        <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 24, color: c.text }}>{quest.title}</Text>
        <Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>{quest.body}</Text>
        <View style={{ marginTop: 'auto', paddingTop: 10, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: c.border, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <MuseButton height={38} selected={selected} disabled={busy || (!selected && full)} onPress={onChoose} style={{ paddingHorizontal: 11 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.5, color: selected ? c.selectedText : c.text }}>{selected ? 'Selected' : 'Choose this'}</Text>{selected ? <MuseStar size={14} /> : null}</View>
          </MuseButton>
          <TextButton label="Reroll" disabled={busy} onPress={onReroll} />
        </View>
      </Animated.View>
    </> : <>
      <CssGradient css={`radial-gradient(90% 70% at 50% 0%, ${mixColor(c.secondary, 0.22)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
      <CssGradient css={`radial-gradient(70% 60% at 50% 110%, ${mixColor(c.primary, 0.18)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
      <View pointerEvents="none" style={{ position: 'absolute', inset: 9, borderRadius: 15, borderWidth: 1, borderColor: mixColor(c.secondary, 0.4) }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 9, paddingVertical: 14, paddingHorizontal: 10 }}>
        <Envelope seed={index} />
        <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 23, textAlign: 'center', color: c.text }}>Possibility {ordinal[index] ?? index + 1}</Text>
        <Text style={{ fontSize: 12.5, lineHeight: 17, textAlign: 'center', color: c.muted }}>{canReveal ? 'An invitation, sealed until you open it.' : 'Three is plenty. Keep this one a mystery.'}</Text>
        <Pressable accessibilityRole="button" disabled={busy || !canReveal} onPress={onReveal}
          style={({ pressed }) => ({ maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingLeft: 4, paddingRight: 10, borderRadius: 999, borderWidth: 1, borderColor: pressed ? c.selectedBorder : mixColor(c.primary, 0.55, c.border), backgroundColor: c.surfaceControl, opacity: busy || !canReveal ? 0.55 : 1 })}>
          <View style={{ width: 30, height: 30, borderRadius: 15, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 3 } }}>
            <CssGradient css={`radial-gradient(circle at 35% 30%, ${mixColor(c.primary, 0.55, '#ffffff')}, ${c.primary} 50%, ${mixColor(c.primary, 0.55, '#000000')})`} style={{ position: 'absolute', inset: 0 }} />
            <MuseStar size={16} color="aqua" />
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.text }}>Break the seal</Text>
        </Pressable>
      </View>
    </>}
  </View>;
}

/** .muse-quest-seal: the three chosen titles and a round hold-to-seal button whose ring fills over three seconds. */
function SealPanel({ titles, charge, busy, onStart, onStop }: { titles: string[]; charge: number; busy: boolean; onStart: () => void; onStop: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, R = 70, C = 2 * Math.PI * R;
  return <View style={{ alignItems: 'center', gap: 14, padding: 18, borderRadius: 24, borderWidth: 1, borderColor: mixColor(c.primary, 0.4, c.border), backgroundColor: c.surface, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(70% 120% at 100% 50%, ${mixColor(c.primary, 0.14 + charge * 0.2)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ alignSelf: 'stretch', gap: 8 }}>
      <Text variant="eyebrow" style={{ textAlign: 'center' }}>Your three adventures</Text>
      {titles.map((t, i) => <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.primary, 0.22, c.surfaceControl) }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, color: c.text }}>{i + 1}</Text></View>
        <Text style={{ flexShrink: 1, fontFamily: fonts.editorial, fontSize: 17, lineHeight: 22, color: c.text }}>{t}</Text>
      </View>)}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Seal my fate" accessibilityHint="Press and hold for three seconds" disabled={busy} onPressIn={onStart} onPressOut={onStop}
      style={{ width: 148, height: 148, borderRadius: 74, alignItems: 'center', justifyContent: 'center', shadowColor: c.primary, shadowOpacity: 0.45, shadowRadius: 10 + charge * 30 }}>
      <Svg width={148} height={148} style={{ position: 'absolute' }}>
        <Defs><LinearGradient id="qseal" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={c.secondary} /><Stop offset="1" stopColor={c.primary} /></LinearGradient></Defs>
        <Circle cx={74} cy={74} r={R} stroke={mixColor(c.text, 0.14)} strokeWidth={8} fill="none" />
        {charge > 0 ? <Circle cx={74} cy={74} r={R} stroke="url(#qseal)" strokeWidth={8} fill="none" strokeDasharray={`${charge * C} ${C}`} transform="rotate(-90 74 74)" /> : null}
      </Svg>
      <View style={{ position: 'absolute', inset: 8, borderRadius: 70, borderWidth: 1, borderColor: mixColor(c.primary, 0.35), overflow: 'hidden' }}>
        <CssGradient css={`radial-gradient(circle at 50% 30%, ${mixColor(c.primary, 0.18, c.surface)}, ${c.surface})`} style={{ position: 'absolute', inset: 0 }} />
      </View>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <MuseStar size={22} />
        <Text style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 20, color: c.text }}>Seal my fate</Text>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 12, color: c.muted, fontVariant: ['tabular-nums'] }}>{Math.round(charge * 100)}%</Text>
      </View>
    </Pressable>
    <Text style={{ fontSize: 12.8, lineHeight: 18, textAlign: 'center', color: c.muted }}>Press and hold for three seconds. Let go early to change your mind.</Text>
  </View>;
}

/** .muse-quest-trail: three waypoints and a treasure chest. A conquered stop becomes a check and lights the path. */
function Trail({ week, completions, done }: { week: QuestWeek; completions: QuestCompletion[]; done: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const stop = (key: string, icon: string, tone: number, complete: boolean, small: string, strong: string, em: string, last: boolean) => {
    const ink = chart(theme, tone);
    return <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ borderRadius: 14, opacity: complete ? 1 : 0.75, transform: [{ rotate: complete ? '-6deg' : '0deg' }], shadowColor: ink, shadowOpacity: complete ? 0.8 : 0, shadowRadius: 11 }}><Mark icon={icon} tone={tone} size="lg" /></View>
        {!last ? <View style={{ position: 'absolute', top: 52, height: 16, width: 0, borderLeftWidth: complete ? 3 : 2, borderStyle: complete ? 'solid' : 'dashed', borderLeftColor: complete ? ink : mixColor(c.text, 0.22) }} /> : null}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: mixColor(ink, 0.7, c.text) }}>{small}</Text>
        <Text numberOfLines={2} style={{ fontFamily: fonts.editorial, fontSize: 15.5, lineHeight: 19, color: c.text }}>{strong}</Text>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 12.8, color: complete ? mixColor(ink, 0.75, c.text) : c.muted }}>{em}</Text>
      </View>
    </View>;
  };
  return <View accessibilityLabel={`${done} of 3 quests complete`} style={{ gap: 16, padding: 18, ...theme.lift, borderRadius: 24, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><CardSky aura={false} />
    <CssGradient css={`radial-gradient(70% 120% at 0% 0%, ${mixColor(c.secondary, 0.12)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
    <CssGradient css={`radial-gradient(60% 120% at 100% 100%, ${mixColor(chart(theme, 7), 0.14)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
    {week.selectedIds.map((id, i) => { const complete = completions.some((x) => x.weekId === week.id && x.quest.contentId === id), quest = questById(id), mark = questMark(quest?.category ?? ''); return stop(id, complete ? 'checkmark' : mark.icon, mark.tone, complete, `Stop ${i + 1}`, quest?.title ?? 'A quest', complete ? 'Conquered' : 'Awaiting adventure', false); })}
    {stop('treasure', 'gift', 7, done === 3, 'Journey’s end', done === 3 ? 'Treasure found!' : `${3 - done} to go`, done === 3 ? 'A week of small legends' : 'A little reward awaits', true)}
  </View>;
}

/** .muse-quest-collectible: a sealed quest as a collectible card in its own ink, with a "Conquered" ribbon once done. */
function Collectible({ index, quest, done, completionId, celebrate, busy, onComplete, onMore }: { index: number; quest: NonNullable<ReturnType<typeof questById>>; done: boolean; completionId: string; celebrate: boolean; busy: boolean; onComplete: () => void; onMore: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, mark = questMark(quest.category), ink = chart(theme, mark.tone);
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (celebrate) { pop.setValue(0); Animated.sequence([Animated.timing(pop, { toValue: 1, duration: 260, useNativeDriver: true }), Animated.timing(pop, { toValue: 0, duration: 420, useNativeDriver: true })]).start(); } }, [celebrate, pop]);
  return <Animated.View style={{ gap: 10, padding: 18, borderRadius: 24, borderWidth: 1, borderColor: done ? 'rgba(242,193,78,.6)' : mixColor(ink, 0.55, c.border), backgroundColor: c.surface, overflow: 'hidden', shadowColor: ink, shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 16 }, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }] }}>
    <CssGradient css={`radial-gradient(110% 70% at 100% 0%, ${mixColor(ink, 0.22)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
    <CssGradient css={`radial-gradient(80% 60% at 0% 100%, ${mixColor(ink, 0.1)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    {done ? <View pointerEvents="none" style={{ position: 'absolute', top: 18, right: -34, width: 140, paddingVertical: 4, alignItems: 'center', transform: [{ rotate: '35deg' }], overflow: 'hidden', zIndex: 2, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 6 }}>
      <CssGradient css="linear-gradient(90deg, #fff1c2, #f2c14e, #d99a2b)" style={{ position: 'absolute', inset: 0 }} />
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: '#3a2600' }}>Conquered</Text>
    </View> : null}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 35 }}>
      <View style={{ borderRadius: 14, shadowColor: ink, shadowOpacity: 0.7, shadowRadius: 13 }}><Mark icon={mark.icon} tone={mark.tone} size="lg" /></View>
      {!done ? <Text style={{ marginLeft: 'auto', fontFamily: fonts.uiBold, fontSize: 11.5, color: c.muted, fontVariant: ['tabular-nums'] }}>{String(index + 1).padStart(2, '0')} / 03</Text> : <View style={{ marginLeft: 'auto' }} />}
      <MuseStar size={13} color="aqua" />
    </View>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: mixColor(ink, 0.75, c.text) }}>{quest.category} · {String(quest.metadata.minutes)} min</Text>
    <Text style={{ fontFamily: fonts.display, fontSize: 25, lineHeight: 28, letterSpacing: -0.2, color: c.text }}>{quest.title}</Text>
    <Text style={{ fontSize: 14.5, lineHeight: 22, color: c.text }}>{quest.body}</Text>
    <View style={{ gap: 8, paddingTop: 8 }}>
      {done ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="check" size={14} color={c.success} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 12, color: c.success }}>Quest complete</Text></View>
        : <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 13, color: c.muted }}><Text style={{ color: ink }}>✦ </Text>Awaiting adventure</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${done ? 'Undo completion for' : 'Complete quest'} ${quest.title}`} accessibilityState={{ selected: done }} disabled={busy} onPress={onComplete}
          style={({ pressed }) => ({ flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderColor: done ? c.selectedBorder : 'transparent', backgroundColor: done ? mixColor(c.primary, 0.12, c.surfaceControl) : undefined, opacity: pressed ? 0.85 : busy ? 0.6 : 1, shadowColor: ink, shadowOpacity: done ? 0 : 0.6, shadowRadius: 11, shadowOffset: { width: 0, height: 10 } })}>
          {!done ? <CssGradient css={`linear-gradient(115deg, ${ink}, ${mixColor(ink, 0.55, c.pop)})`} style={{ position: 'absolute', inset: 0 }} /> : null}
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: done ? c.selectedText : '#10131a' }}>{done ? 'Undo completion' : 'Complete Quest'}</Text>
        </Pressable>
        {done && completionId ? <ShareToStream kind="side-quest" id={completionId} category="side-quests" label="Share" variant="text" /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={`More for ${quest.title}`} hitSlop={6} onPress={onMore} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}><Icon name="more" size={17} color={c.text} /></Pressable>
      </View>
    </View>
  </Animated.View>;
}

function AllDone({ celebrate }: { celebrate: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (celebrate) { pop.setValue(0); Animated.timing(pop, { toValue: 1, duration: 700, easing: Easing.out(Easing.ease), useNativeDriver: true }).start(); } }, [celebrate, pop]);
  return <View style={{ gap: 6, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.selectedBorder, backgroundColor: mixColor(c.primary, 0.1, c.surface) }}>
    <Animated.View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, transform: [{ scale: pop.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.25, 1] }) }] }}><MuseStar size={18} color="aqua" /><MuseStar size={26} /><MuseStar size={18} color="pink" /></Animated.View>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>The stars are impressed. ✦</Text>
    <Text style={{ fontSize: 14, lineHeight: 20, color: c.muted }}>Three adventures completed. The universe has absolutely nothing to complain about this week.</Text>
  </View>;
}

/** Earlier adventures: one disclosure per sealed week. */
function PastWeek({ week, completions }: { week: QuestWeek; completions: QuestCompletion[] }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [open, setOpen] = useState(false);
  const doneOf = (id: string) => completions.some((x) => x.weekId === week.id && x.quest.contentId === id);
  return <View style={{ borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, paddingVertical: 10, paddingHorizontal: 14, gap: 8 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ transform: [{ rotate: open ? '0deg' : '-90deg' }] }}><Icon name="chevron" size={14} color={c.muted} /></View>
      <Text style={{ flex: 1, fontSize: 14.5, color: c.text }}>Week of {weekLabel(week.weekStart)} · {week.selectedIds.filter(doneOf).length} / 3 complete</Text>
    </Pressable>
    {open ? <View style={{ gap: 4, paddingLeft: 22 }}>
      {week.selectedIds.map((id) => <Text key={id} style={{ fontSize: 14, lineHeight: 20, color: c.text }}>• {questById(id)?.title ?? 'Quest unavailable'} {doneOf(id) ? '✓' : '· Unfinished'}</Text>)}
      {week.swaps.length ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{week.swaps.map((x) => `Swapped ${questById(x.from)?.title ?? 'a quest'} for ${questById(x.to.contentId)?.title ?? 'another quest'}`).join(' · ')}</Text> : null}
    </View> : null}
  </View>;
}
