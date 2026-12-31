import { CardSky } from '@native/components/CardSky';
import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Polyline, Stop } from 'react-native-svg';
import { dateLabel, weekDates } from '@/lib/dates';
import { flexible, rhythmLabel, ritualCell, ritualOpportunity, ritualStreak, weekDailyGoals, weeklyDays, weeklyValue, type RitualDefinition, type RitualGroupDefinition } from '@/lib/rituals';
import { relativePeriod, shiftPeriod, type TrackerPeriod } from '@/lib/ritual-tracker';
import { connectionLabel } from '@/lib/ritual-connections';
import { Screen } from '@native/components/Screen';
import { MuseSheet, panelBleed } from '@native/components/MuseSheet';
import { ModuleNav } from '@native/components/ModuleNav';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { ErrorState, Loading } from '@native/components/Feedback';
import { MUSE_STAR_PATH, MuseButton, MuseStar, TOUCH, mixColor, rem, webRadius } from '@native/components/MusePrimitives';
import { stores, useModule, refresh } from '@native/data/stores';
import { useSelectedDate } from '@native/data/hooks';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts, layout } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { openModule } from '@native/navigation/openModule';
import { chartOf } from '@native/features/today/DailyCard';
import { accentColor } from '@native/theme/accent';
import { RitualEntryEditor, RitualWeekCell } from './RitualCell';
import { RitualEditor } from './RitualsScreen';
import { RitualTracker } from './RitualTracker';
import { DraggableList, moved } from '@native/components/DraggableList';
import { RitualGroupManager, RitualLifecycle } from './RitualManagement';
import { OverflowMenu } from '@native/components/OverflowMenu';
import { useRitualView } from './useRitualView';

type RView = ReturnType<ReturnType<typeof stores.rituals>['getSnapshot']>;
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
function headline(done: number, total: number, current: boolean) {
  if (!total) return current ? 'A fresh week, ready for you' : 'A quiet week';
  const f = done / total;
  return f >= 0.85 ? 'A radiant week' : f >= 0.6 ? 'A strong, balanced week' : f >= 0.35 ? 'A steady, growing week' : f > 0 ? 'A gentle start' : current ? 'A fresh week, ready for you' : 'A quiet week';
}

/** Two equal sections, matching Muse's Rituals/Routines reference bar. */
export function RitualsNav({ current }: { current: 'rituals' | 'routines' }) {
  return <ModuleNav ns="rituals" value={current} onChange={id => openModule(id === 'routines' ? '/routines' : '/rituals')} tabs={[{ id: 'rituals', label: 'Rituals', icon: 'rituals' }, { id: 'routines', label: 'Routines', icon: 'timer' }]} />;
}

/**
 * components/rituals/Rituals.tsx (Rituals V2, week view) on a phone: ‹ This week ⌄ › with ⋯ and +, the week at a glance
 * (seven-star constellation, kind headline, the seven days as the day picker, the week's score), then each group as a
 * card with its gradient side strip, meter and rows (name · streak / rhythm · weekly progress, the selected day's cell).
 */
export function RitualsWeekScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const sel = useSelectedDate();
  const {view,store,sources,issues,waiting} = useRitualView();
  const state = view.state;
  const [archived, setArchived] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [editing, setEditing] = useState<RitualDefinition | 'new' | null>(null);
  const [entry, setEntry] = useState<RitualDefinition | null>(null);
  const [period,setPeriod] = useState<TrackerPeriod>('week');
  const [habitId,setHabitId] = useState('');
  const [groupManager,setGroupManager] = useState(false);
  const [newGroup,setNewGroup] = useState<string|undefined>();
  const date = sel.date, today = sel.today, week = weekDates(date);
  const round = (dir: -1 | 1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${dir < 0 ? 'Previous' : 'Next'} ${period}`} onPress={() => { tap(); sel.set(shiftPeriod(period, date, dir)); }}
      style={({ pressed }) => ({ width: 40, height: TOUCH, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.washSecondary : c.surfaceSubtle })}>
      <View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={16} color={c.text} /></View>
    </Pressable>
  );
  return (
    <Screen loose title="Rituals" refreshing={false} onRefresh={() => refresh(store)} contentGap={12}>
      {/* One short panel (web MuseCanvas top): tabs, the week and its actions, the week at a glance. The groups follow it, loose. */}
      <MuseSheet top>
      <RitualsNav current="rituals" />
      {/* .muse-rituals-toolbar (phone): ‹ period › then ⋯ and + */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {round(-1)}
        {/* MuseChoiceMenu "Period": This week / This month / This year, each returning to now */}
        <View style={{ flex: 1 }}>
          <OverflowMenu label="Period" width={220} actions={([['week', 'This week'], ['month', 'This month'], ['year', 'This year']] as const).map(([id, label]) => ({ id, label, onSelect: () => { setPeriod(id); sel.goToday(); } }))} trigger={(open, isOpen) => (
            <MuseButton accessibilityLabel={`Period: ${relativePeriod(period, date, today)}`} selected={isOpen} align="space-between" onPress={open}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}><Icon name="calendar" size={14} color={isOpen ? c.selectedText : c.text} /><Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: isOpen ? c.selectedText : c.text }}>{relativePeriod(period, date, today)}</Text></View>
              <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}><Icon name="chevron" size={14} color={c.muted} /></View>
            </MuseButton>
          )} />
        </View>
        {round(1)}
        <OverflowMenu label="Rituals" actions={[{ id: 'archived', label: archived ? 'Back to tracking' : 'View archived', onSelect: () => setArchived((a) => !a) }, { id: 'reorder', label: reordering ? 'Finish reordering' : 'Reorder rituals', onSelect: () => setReordering(!reordering) }, { id: 'groups', label: 'Manage groups', onSelect: () => setGroupManager(true) }]} />
        <MuseButton accessibilityLabel="Add ritual" primary style={{ width: TOUCH }} onPress={() => {setNewGroup(undefined);setEditing('new');}}><Icon name="plus" size={16} color={c.onAccent} /></MuseButton>
      </View>
      {view.loaded && period === 'week' ? <WeekGlance view={view} week={week} date={date} today={today} archived={archived} onDate={sel.set} /> : null}
      </MuseSheet>
      {issues.length ? <Text variant="meta" tone="muted">{[...new Set(issues)].join(' · ')}</Text> : null}
      {waiting ? <Text variant="meta" tone="muted">Some connected trackers are unavailable. Their days stay unknown.</Text> : null}
      {!view.loaded && !view.error ? <Loading label="Opening your rituals…" /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} /> : null}
      {view.loaded ? (
        <>
          {period === 'week' ? <>
          {state.groups.map((g) => <GroupCard key={g.id} group={g} reordering={reordering} view={view} week={week} date={date} today={today} archived={archived} store={store} onEdit={setEditing} onEntry={setEntry} onAdd={() => {setNewGroup(g.id);setEditing('new');}} onToggle={() => store.dispatch({ type: 'group/toggle', id: g.id })} />)}
          </> : <View style={{ marginHorizontal: panelBleed, gap: layout.sectionGap }}><RitualTracker state={state} period={period} date={date} today={today} rituals={state.rituals.filter(r => archived ? r.status === 'archived' : r.status !== 'archived')} habitId={habitId} onHabit={setHabitId} onDate={sel.set} onMonth={d=>{sel.set(d);setPeriod('month');}} onEntry={(r,d)=>{sel.set(d);setEntry(r);}} onEdit={setEditing} /></View>}
          {/* Rituals.tsx .muse-ritual-legend + .muse-ritual-semantics: the classic week only. 10px squares (radius 3) in the
              planning-task border; Complete wears the selected (rainbow) background, Upcoming is dotted at .6. */}
          {period === 'week' ? <View style={{ gap: 12, marginTop: 8 }}>
            <View accessibilityLabel="Week status legend" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 12 }}>
              {([['Complete', 'complete'], ['Partial progress', 'partial'], ['× Explicitly missed'], ['○ Not logged / unknown'], ['Upcoming', 'upcoming'], ['— Not scheduled']] as [string, string?][]).map(([t, k]) => (
                <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {k ? <View style={{ width: 10, height: 10, borderRadius: 3, overflow: 'hidden', borderWidth: 1, borderStyle: k === 'upcoming' ? 'dotted' : 'solid', borderColor: k === 'complete' ? c.selectedBorder : c.planningTaskBorder, opacity: k === 'upcoming' ? 0.6 : 1 }}>
                    {k === 'complete' && theme.selected ? <LinearGradient {...theme.selected} style={{ position: 'absolute', inset: 0 }} /> : null}
                  </View> : null}
                  <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.67), color: c.muted }}>{t}</Text>
                </View>))}
            </View>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), lineHeight: rem(0.72) * 1.5, color: c.muted }}>Partial progress is its own state. Past blanks stay unknown until you log them. Weekly targets accumulate across available days; unscheduled days never count against a streak.</Text>
          </View> : null}
        </>
      ) : null}
      <RitualGroupManager visible={groupManager} view={view} store={store} onClose={()=>setGroupManager(false)}/>
      <RitualEditor sources={sources} defaultGroup={newGroup} value={editing} view={view} store={store} today={today} onClose={() => setEditing(null)} />
      <RitualEntryEditor ritual={entry} date={date} today={today} onClose={() => setEntry(null)} />
    </Screen>
  );
}

const SKY: [number, number, number][] = [[8, 70, 18], [24, 42, 24], [42, 62, 16], [56, 22, 32], [72, 48, 18], [88, 16, 23], [92, 76, 16]];
function WeekGlance({ view, week, date, today, archived, onDate }: { view: RView; week: string[]; date: string; today: string; archived: boolean; onDate: (d: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const a = chartOf(theme, 3), b = chartOf(theme, 1), cc = chartOf(theme, 2);
  const rituals = view.state.rituals.filter((r) => (archived ? r.status === 'archived' : r.status !== 'archived'));
  const goals = weekDailyGoals(view.state, rituals, week, today), current = week.includes(today);
  const f = goals.total ? goals.done / goals.total : 0, pct = Math.round(f * 100), lit = Math.round(f * SKY.length);
  const W = 58, H = 46;
  return (
    <View accessibilityLabel="The week at a glance" style={{ paddingTop: 10, borderTopWidth: 1, borderTopColor: c.divider, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: W, height: H }} importantForAccessibility="no-hide-descendants">
          <Svg width={W} height={H} viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute' }}>
            <Polyline points={SKY.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke={mixColor(c.text, 0.18)} strokeWidth={1.4} strokeDasharray="3 4" />
            {lit > 1 ? <Polyline points={SKY.slice(0, lit).map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke={mixColor(a, 0.7)} strokeWidth={1.6} /> : null}
          </Svg>
          {SKY.map(([x, y, s], i) => { const on = i < lit; const col = !on ? mixColor(c.text, 0.3) : i % 3 === 2 ? b : i % 3 === 0 && i ? cc : a; const sz = s * 0.72; return (
            <View key={i} style={{ position: 'absolute', left: (x / 100) * W - sz * 0.3, top: (y / 100) * H - sz / 2, ...(!on ? null : Platform.OS === 'web' ? { filter: `drop-shadow(0 0 5px ${mixColor(col, 0.75)})` } as object : { shadowColor: col, shadowOpacity: 0.75, shadowRadius: 5 }) }}>
              <Svg width={sz * 0.6} height={sz} viewBox="0 0 24 40"><Path d={MUSE_STAR_PATH} fill={col} /></Svg>
            </View>); })}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.66), letterSpacing: rem(0.66) * 0.16, textTransform: 'uppercase', color: c.muted }}>The week at a glance</Text>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.18), lineHeight: rem(1.18) * 1.15, color: c.text }}>{headline(goals.done, goals.total, current)}</Text>
        </View>
        {/* The score shares the summary's line, so the panel stays short and the groups start sooner. */}
        <View style={{ alignItems: 'flex-end', gap: 1, paddingLeft: 10 }}>
          <Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.5), lineHeight: rem(1.5), color: c.text, fontVariant: ['tabular-nums'] }}>{pct}%</Text>
          <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{goals.done} / {goals.total} rituals</Text>
          <View accessibilityRole="progressbar" accessibilityLabel="This week's daily rituals" accessibilityValue={{ min: 0, max: goals.total || 1, now: goals.done }} style={{ width: '100%', height: 6, marginTop: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.12) }}>
            <LinearGradient colors={[b, a]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct}%`, height: '100%' }} />
          </View>
        </View>
      </View>
      {/* The seven days are the day picker. RitualsWeek.css joins neighbouring nodes with a thread drawn BEHIND them
          (::before, z-index -1): a 2px chart-1 → chart-3 gradient when both days have progress, otherwise a 1.5px
          dashed line. The threads are their own layer under the row, laid out with the same columns, so a thread
          never crosses a circle. */}
      <View accessibilityLabel="Days of this week" style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: c.divider }}>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, top: 6, flexDirection: 'row' }}>
          {goals.days.map((d, i) => {
            const prev = goals.days[i - 1], lineDone = !!prev && prev.done > 0 && d.done > 0;
            return (
              <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: 3, paddingTop: 6, paddingBottom: 8, borderWidth: 1, borderColor: 'transparent', opacity: 1 }}>
                <DayHead date={d.date} today={false} hidden />
                <View style={{ width: '100%', height: 26, marginTop: 5 }}>
                  {i > 0 ? (
                    <Svg pointerEvents="none" width="100%" height={2} style={{ position: 'absolute', top: 12, right: '50%' }} viewBox="0 0 100 2" preserveAspectRatio="none">
                      <Defs><SvgGradient id={`rgl${i}`} gradientUnits="userSpaceOnUse" x1="0" y1="1" x2="100" y2="1"><Stop offset="0" stopColor={b} /><Stop offset="1" stopColor={a} /></SvgGradient></Defs>
                      <Path d="M0 1H100" fill="none" stroke={lineDone ? `url(#rgl${i})` : mixColor(c.text, 0.28)} strokeWidth={lineDone ? 2 : 1.5} strokeDasharray={lineDone ? undefined : '3 4'} />
                    </Svg>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row' }}>
        {goals.days.map((d) => {
          const kind = d.future ? 'future' : !d.total ? 'rest' : d.done === d.total ? 'perfect' : d.done ? 'some' : 'none';
          const selected = d.date === date, isToday = d.date === today;
          const node = kind === 'future' && !isToday ? 14 : kind === 'rest' ? 10 : 26;
          const label = `${dateLabel(d.date)}: ${d.future ? 'upcoming' : !d.total ? 'no scheduled daily rituals' : `${d.done} of ${d.total} daily rituals complete${kind === 'perfect' ? ', every one' : ''}`}`;
          // Today (unless perfect) carries the small Muse star inside its node, whatever its progress.
          const star = isToday && kind !== 'perfect' ? <View style={{ zIndex: 1 }}><MuseStar size={13} color="aqua" /></View> : null;
          return (
            <View key={d.date} style={{ flex: 1, alignItems: 'center' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={() => { tap(); onDate(d.date); }}
                style={{ alignItems: 'center', gap: 3, width: '100%', paddingTop: 6, paddingBottom: 8, borderRadius: 16, borderWidth: 1, borderColor: selected ? mixColor(c.primary, 0.55) : 'transparent', backgroundColor: selected ? mixColor(c.primary, 0.14) : 'transparent' }}>
                <DayHead date={d.date} today={isToday} />
                <View style={{ width: '100%', height: 26, marginTop: 5, alignItems: 'center', justifyContent: 'center' }}>
                  {kind === 'perfect' ? (
                    <LinearGradient colors={[a, b]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 14px -2px ${mixColor(a, 0.8)}` }}><Icon name="check" size={13} color={c.onAccent} strokeWidth={2.4} /></LinearGradient>
                  ) : kind === 'some' ? (
                    // conic progress in chart-3 over the remaining track (foreground 18%), with the page-coloured centre.
                    <View style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}>
                      <Svg width={26} height={26} viewBox="0 0 26 26" style={{ position: 'absolute' }}><Path d={arc(1)} fill={mixColor(c.text, 0.18)} /><Path d={arc(d.done / d.total)} fill={a} /><Path d="M13 4a9 9 0 1 1 0 18a9 9 0 1 1 0-18Z" fill={c.background} /></Svg>
                      {star}
                    </View>
                  ) : (
                    <View style={{ width: node, height: node, borderRadius: node / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: kind === 'rest' ? mixColor(c.text, 0.22) : kind === 'future' && !isToday ? mixColor(c.text, 0.06, c.background) : c.background, borderWidth: kind === 'rest' ? 0 : kind === 'future' && !isToday ? 1.5 : 2, borderColor: mixColor(c.text, kind === 'future' ? 0.3 : 0.4) }}>
                      {star}
                    </View>
                  )}
                </View>
              </Pressable>
            </View>
          );
        })}
        </View>
      </View>
    </View>
  );
}
/** .muse-rglance-dow + date: identical metrics in the thread layer (hidden) and the day buttons. */
function DayHead({ date, today, hidden }: { date: string; today: boolean; hidden?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const ink = today ? mixColor(c.primary, 0.7, c.text) : undefined;
  return <>
    <Text style={{ opacity: hidden ? 0 : 1, fontFamily: fonts.uiSemibold, fontSize: rem(0.66), letterSpacing: rem(0.66) * 0.1, textTransform: 'uppercase', color: ink ?? c.muted }}>{fmt(date, { weekday: 'short' })}</Text>
    <Text style={{ opacity: hidden ? 0 : 1, fontFamily: fonts.uiSemibold, fontSize: rem(0.95), color: ink ?? c.text }}>{Number(date.slice(8))}</Text>
  </>;
}

/** A filled pie slice from 12 o'clock, for the conic progress node. */
function arc(f: number) {
  if (f >= 1) return 'M13 0a13 13 0 1 1 0 26a13 13 0 1 1 0-26Z';
  const t = f * Math.PI * 2, x = 13 + 13 * Math.sin(t), y = 13 - 13 * Math.cos(t);
  return `M13 13L13 0A13 13 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`;
}

function groupColors(theme: ReturnType<typeof useTheme>['theme'], g: RitualGroupDefinition): [string, string] {
  const c = theme.c;
  const custom = g.gradient && typeof g.gradient !== 'string' ? g.gradient : null;
  if (custom) { const cs = custom.colors.filter(Boolean) as string[]; return [cs[0] ?? c.primary, cs[cs.length - 1] ?? c.secondary]; }
  const preset = typeof g.gradient === 'string' ? g.gradient : g.accent === 'secondary' ? 'secondary-pop' : 'primary-secondary';
  return preset === 'secondary-pop' ? [c.secondary, c.pop] : preset === 'pop-primary' ? [c.pop, c.primary] : [c.primary, c.secondary];
}

/** RitualGroup (.muse-rg) at phone width: rows show name and rhythm with only the selected day's cell. */
function GroupCard({ group, reordering, view, week, date, today, archived, store, onEdit, onEntry, onAdd, onToggle }: { group: RitualGroupDefinition; reordering: boolean; view: RView; week: string[]; date: string; today: string; archived: boolean; store: ReturnType<typeof stores.rituals>; onEdit: (r: RitualDefinition) => void; onEntry: (r: RitualDefinition) => void; onAdd: () => void; onToggle: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const state = view.state;
  const [start, end] = groupColors(theme, group);
  const custom = group.gradient && typeof group.gradient !== 'string' ? (group.gradient.colors.filter(Boolean) as string[]) : null;
  const side = (custom && custom.length >= 2 ? custom : [start, end]) as [string, string, ...string[]];
  // The completion orbs use the group's accent (Rituals.css --organization-accent), not its gradient.
  const accent = accentColor(theme, group.accent);
  const rituals = state.rituals.filter((r) => r.groupId === group.id && (archived ? r.status === 'archived' : r.status !== 'archived'));
  const goals = weekDailyGoals(state, rituals, week, today), pct = goals.total ? Math.round((goals.done / goals.total) * 100) : 0;
  const tone = (({ primary: 1, secondary: 5, pop: 2, warm: 4, info: 6 } as Record<string, MuseTone>)[group.accent] ?? 1);
  const renderRitual = (r: RitualDefinition) => {
              const streak = ritualStreak(state, r, today), flex = flexible(r), weekly = r.type === 'weekly-target' || flex;
              const value = flex ? weeklyDays(state, r, date) : weekly ? weeklyValue(state, r, date) : 0, target = flex ? r.timesPerWeek! : r.goal;
              const due = week.some((d) => ritualOpportunity(state, r, d));
              return (
                <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingVertical: 6, borderTopWidth: 1, borderTopColor: mixColor(c.text, 0.07) }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${r.name}`} onPress={() => onEdit(r)} style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', minHeight: 30 }}>
                        {r.emoji ? <Text style={{ fontSize: rem(1.05), marginRight: 8 }}>{r.emoji}</Text> : null}
                        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: rem(0.92), color: c.text }}>{r.name}</Text>
                      </Pressable>
                      {r.connection ? <View accessibilityLabel={`Connected to ${connectionLabel(r.connection).split(' · ')[1]}; edit it there`} style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(start, 0.18) }}><Icon name="link" size={12} color={mixColor(start, 0.7, c.text)} /></View> : null}
                      {r.status && r.status !== 'active' ? <Text style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, backgroundColor: c.surfaceSubtle, fontFamily: fonts.ui, fontSize: rem(0.64), color: c.muted }}>{r.status === 'paused' ? 'Paused' : 'Archived'}</Text> : null}
                      {streak.count > 0 ? (
                        <View accessibilityLabel={`${streak.count} ${streak.unit} in rhythm, through today`} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Svg width={9} height={12} viewBox="0 0 100 100" preserveAspectRatio="none"><Defs><SvgGradient id={`fl${r.id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.pop} /><Stop offset="0.7" stopColor="#ff9a3d" /><Stop offset="1" stopColor="#ffcf5a" /></SvgGradient></Defs><Path d="M50 0L72 30L92 55L85 85L50 100L15 85L8 55L30 32Z" fill={`url(#fl${r.id})`} /></Svg>
                          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.7), color: c.muted, fontVariant: ['tabular-nums'] }}>{streak.count}</Text>
                        </View>
                      ) : null}
                      <RitualLifecycle ritual={r} view={view} store={store} today={today} />
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2 }}>
                      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), lineHeight: rem(0.8) * 1.3, color: c.muted }}>{r.connection?.followGoal ? `Your water goal · ${rhythmLabel(r)}` : r.type === 'checkbox' ? rhythmLabel(r) : `${r.goal} ${r.unit}${r.type === 'weekly-target' ? ' / week' : ' · ' + rhythmLabel(r)}`}</Text>
                      {weekly && due ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: value >= target ? c.success : c.muted, fontVariant: ['tabular-nums'] }}>{value} / {target} {flex ? 'days ' : ''}this week{value >= target ? ' ✓' : ''}</Text>
                          <View style={{ width: 44, height: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.12) }}><LinearGradient colors={[start, end]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.min(100, (value / target) * 100)}%`, height: '100%' }} /></View>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <View style={{ width: 48, alignItems: 'center' }}><RitualWeekCell row ritual={r} date={date} today={today} accent={accent} size={34} view={view} onEdit={onEntry} /></View>
                </View>
              );
  };
  return (
    <LinearGradient colors={[mixColor(start, 0.85), mixColor(end, 0.45), mixColor(start, 0.28)]} locations={[0, 0.45, 1]} start={{ x: 0, y: 0.3 }} end={{ x: 1, y: 0.7 }} style={{ marginHorizontal: panelBleed, borderRadius: webRadius.card, padding: 1 }}>
      <View accessibilityLabel={group.name} style={{ borderRadius: webRadius.card - 1, overflow: 'hidden', backgroundColor: c.planningContainer, paddingTop: 12, paddingRight: 14, paddingBottom: 10, paddingLeft: 20 }}><CardSky />
        {/* RitualsWeek.css .muse-rg::before: a 7px side border in the group's chosen gradient, top to bottom through
            every chosen colour, glowing in its first colour. */}
        <LinearGradient colors={side} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 7, boxShadow: `0 0 16px ${mixColor(start, 0.6)}` }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, minHeight: 44 }}>
          {/* .muse-rg .muse-rg-mark: the mark wears the group's own gradient (--mark-a/--mark-b = ritual gradient). */}
          <IconTile name={group.icon} size={34} tone={tone} pair={[start, end]} />
          <Text accessibilityRole="header" style={{ flex: 1, fontFamily: fonts.editorial, fontSize: rem(1.25), lineHeight: rem(1.25) * 1.2, color: c.text }}>{group.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {!archived ? <MuseButton accessibilityLabel={`Add a ritual to ${group.name}`} style={{ width: 34, height: 34, minHeight: 34 }} onPress={onAdd}><Icon name="plus" size={15} color={c.text} /></MuseButton> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={`${group.collapsed ? 'Expand' : 'Collapse'} ${group.name}`} accessibilityState={{ expanded: !group.collapsed }} onPress={() => { tap(); onToggle(); }} style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 34, height: 34, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.selectedBorder, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
                <View style={{ transform: [{ rotate: group.collapsed ? '-90deg' : '0deg' }] }}><Icon name="chevron" size={16} color={c.selectedText} /></View>
              </View>
            </Pressable>
          </View>
          <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {goals.total > 0 ? (
              <View accessibilityLabel={`${goals.done} of ${goals.total} scheduled daily goals complete this week, ${pct}%`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontFamily: fonts.editorial, fontSize: rem(0.9), color: c.muted }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(1.2), color: c.text }}>{goals.done}</Text>/{goals.total}</Text>
                <View style={{ flex: 1, height: 6, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.12) }}><LinearGradient colors={[start, end]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct}%`, height: '100%' }} /></View>
                <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted, fontVariant: ['tabular-nums'] }}>{pct}%</Text>
              </View>
            ) : null}
          </View>
        </View>
        {!group.collapsed ? (
          <View style={{ marginTop: 6 }}>
            {reordering ? <DraggableList items={rituals} keyOf={r => r.id} onMove={(from,to)=>{const next=moved(rituals,from,to),moving=rituals[from];if(moving)stores.rituals().dispatch({type:'ritual/move',id:moving.id,groupId:group.id,before:next[to+1]?.id??null});}} render={renderRitual} /> : rituals.map(renderRitual)}
            {!rituals.length ? <Text style={{ paddingVertical: 10, fontFamily: fonts.displayRegular, fontSize: rem(0.92), color: c.muted }}>{archived ? 'No archived rituals in this group.' : 'A little room for a new rhythm. Use Add ritual to start.'}</Text> : null}
          </View>
        ) : null}
      </View>
    </LinearGradient>
  );
}
