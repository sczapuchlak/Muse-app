import { RitualEditor } from './RitualEditor';
import { useRitualView } from './useRitualView';
import { openModule } from '@native/navigation/openModule';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { weekDates, shiftDate } from '@/lib/dates';
import {
  ritualCell, ritualStreak, rhythmLabel, weekSummary, isScheduled, entryFor, weekdayOptions, ritualTypeLabels,
  type RitualDefinition, type RitualRecurrence, type RitualType,
} from '@/lib/rituals';
import { Screen, Section, Sheet, DateStepper } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Check, Chip, Field, IconButton, Progress, Segmented, Stepper } from '@native/components/Controls';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { IconTile } from '@native/components/Icon';
import { stores, useModule, refresh } from '@native/data/stores';
import { useSelectedDate, relativeDay, shortDate } from '@native/data/hooks';
import { RitualLine } from '@native/features/today/TodayScreen';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';

type RStore = ReturnType<typeof stores.rituals>;
type RView = ReturnType<RStore['getSnapshot']>;
const activeOn = (r: RitualDefinition) => (r.status ?? 'active') === 'active';

/** Rituals: the week at a glance per group, one tap to log, details for history and settings. */
export function RitualsScreen() {
  const sel = useSelectedDate();
  const [view, store] = useModule(stores.rituals);
  const [editing, setEditing] = useState<RitualDefinition | 'new' | null>(null);
  const week = weekDates(sel.date);
  const summary = view.loaded ? weekSummary(view.state, week, sel.today) : null;
  const active = view.state.rituals.filter(activeOn);
  const resting = view.state.rituals.filter((r) => !activeOn(r));
  return (
    <Screen
      title="Rituals" back
      actions={<><SaveStatus view={view} /><IconButton icon="timer" label="Routines and timers" onPress={() => openModule('/routines')} /><IconButton icon="plus" filled label="New ritual" onPress={() => setEditing('new')} /></>}
      toolbar={<View style={{ gap: 6 }}><ModuleTabs tabs={moduleTabs.rituals} current="rituals" /><DateStepper sky label={relativeDay(sel.date, sel.today)} isToday={sel.isToday} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday} /></View>}
      refreshing={false} onRefresh={() => refresh(store)}
    >
      {!view.loaded && !view.error ? <Loading label="Gathering your rituals…" /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {summary ? <WeekStrip week={week} today={sel.today} selected={sel.date} view={view} onPick={sel.set} /> : null}
      {view.loaded && !view.state.rituals.length ? <Card><Empty icon="flame" title="No rituals yet" detail="Small rhythms that make a day your own." action={{ label: 'Create a ritual', onPress: () => setEditing('new') }} /></Card> : null}
      {view.state.groups.map((g) => {
        const list = active.filter((r) => r.groupId === g.id);
        if (!list.length) return null;
        return <GroupCard key={g.id} name={g.name} icon={g.icon} list={list} view={view} store={store} date={sel.date} today={sel.today} week={week} />;
      })}
      {active.filter((r) => !view.state.groups.some((g) => g.id === r.groupId)).length ? (
        <GroupCard name="Other" icon="flame" list={active.filter((r) => !view.state.groups.some((g) => g.id === r.groupId))} view={view} store={store} date={sel.date} today={sel.today} week={week} />
      ) : null}
      {resting.length ? (
        <Section title="Paused & archived">
          <Card pad={10}>{resting.map((r, i) => <View key={r.id}>{i ? <Divider /> : null}<Pressable onPress={() => router.push({ pathname: '/rituals/[id]', params: { id: r.id } })} style={{ paddingVertical: 10 }}><Text variant="body">{r.emoji ? `${r.emoji} ` : ''}{r.name}</Text><Text variant="meta" tone="muted">{r.status === 'archived' ? 'Archived' : 'Paused'}</Text></Pressable></View>)}</Card>
        </Section>
      ) : null}
      <RitualEditor value={editing} view={view} store={store} today={sel.today} onClose={() => setEditing(null)} />
    </Screen>
  );
}

function WeekStrip({ week, today, selected, view, onPick }: { week: string[]; today: string; selected: string; view: RView; onPick: (d: string) => void }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {week.map((d) => {
        const list = view.state.rituals.filter((r) => r.type !== 'weekly-target' && isScheduled(r, d));
        const done = list.filter((r) => ritualCell(view.state, r, d, today).status === 'complete').length;
        const on = d === selected;
        return (
          <Pressable key={d} onPress={() => onPick(d)} accessibilityRole="button" accessibilityLabel={`${shortDate(d)}: ${done} of ${list.length}`}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 10, gap: 4, backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.16) : 'transparent', borderWidth: on ? 1 : 0, borderColor: theme.c.selectedBorder }}>
            <Text variant="meta" tone="muted">{shortDate(d).slice(0, 2)}</Text>
            <Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{d.slice(8)}</Text>
            <View style={{ width: '70%' }}><Progress value={list.length && d <= today ? done / list.length : 0} height={4} /></View>
          </Pressable>
        );
      })}
    </View>
  );
}

function GroupCard({ name, icon, list, view, store, date, today, week }: { name: string; icon: string; list: RitualDefinition[]; view: RView; store: RStore; date: string; today: string; week: string[] }) {
  return (
    <Card>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconTile name={icon} size={26} tone={2} />
          <Text variant="section" style={{ flex: 1 }}>{name}</Text>
        </View>
        {list.map((r, i) => (
          <View key={r.id}>
            {i ? <Divider inset={34} /> : null}
            <RitualLine ritual={r} date={date} today={today} view={view} store={store} />
            <Dots ritual={r} view={view} week={week} today={today} />
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Seven small dots: this week's history for one ritual. */
function Dots({ ritual, view, week, today }: { ritual: RitualDefinition; view: RView; week: string[]; today: string }) {
  const { theme } = useTheme();
  const ink = useInk();
  const color = (s: string) => s === 'complete' || s === 'logged' ? theme.c.cardIcon2 : s === 'partial' ? withAlpha(theme.c.cardIcon2, 0.45) : s === 'missed' ? withAlpha(theme.c.moodRed, 0.6) : 'transparent';
  return (
    <View style={{ flexDirection: 'row', gap: 5, marginLeft: 34, marginBottom: 6 }} accessibilityElementsHidden>
      {week.map((d) => { const s = ritualCell(view.state, ritual, d, today).status; return <View key={d} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color(s), borderWidth: s === 'unscheduled' ? 0 : 1, borderColor: ink.line, opacity: s === 'unscheduled' ? 0.25 : 1 }} />; })}
    </View>
  );
}

/** One ritual: log any day, see the streak and the last five weeks, pause/archive/delete, edit. */
export function RitualDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sel = useSelectedDate();
  const {view,store,sources} = useRitualView();
  const [editing, setEditing] = useState(false);
  const ritual = view.state.rituals.find((r) => r.id === id);
  const { theme } = useTheme();
  if (!view.loaded) return <Screen title="Ritual" back>{view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} /> : <Loading />}</Screen>;
  if (!ritual) return <Screen title="Ritual" back><Empty icon="flame" title="This ritual is gone" /></Screen>;
  const cell = ritualCell(view.state, ritual, sel.date, sel.today);
  const streak = ritualStreak(view.state, ritual, sel.today);
  const entry = entryFor(view.state, ritual.id, sel.date);
  const now = () => new Date().toISOString();
  const lifecycle = (operation: 'pause' | 'resume' | 'archive' | 'restore' | 'delete') => store.dispatch({ type: 'ritual/lifecycle', id: ritual.id, operation, today: sel.today });
  const weeks = Array.from({ length: 5 }, (_, i) => weekDates(shiftDate(sel.today, -7 * (4 - i))));
  const future = sel.date > sel.today;
  return (
    <Screen title={`${ritual.emoji ? `${ritual.emoji} ` : ''}${ritual.name}`} eyebrow={`${ritualTypeLabels[ritual.type]} · ${rhythmLabel(ritual)}`} back
      actions={<><SaveStatus view={view} /><IconButton icon="edit" label="Edit ritual" onPress={() => setEditing(true)} /></>}
      toolbar={<DateStepper sky label={relativeDay(sel.date, sel.today)} isToday={sel.isToday} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday} />}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      <Card>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {ritual.type === 'checkbox' ? <Check size={30} checked={cell.status === 'complete'} label={ritual.name} onPress={() => { if (!future) store.dispatch({ type: 'entry/cycle', ritualId: ritual.id, date: sel.date, today: sel.today, now: now() }); }} /> : null}
            <View style={{ flex: 1 }}>
              <Text variant="heading">{statusLabel(cell.status)}</Text>
              <Text variant="meta" tone="muted">{ritual.connection?.metric === 'health' && !future ? 'Filled from Apple Health. Checking it off yourself wins for this day.' : ritual.connection ? 'Connected to another part of Muse — logged there.' : future ? 'This day hasn’t happened yet.' : ritual.type === 'checkbox' ? 'Tap to cycle done → missed → clear.' : `Goal ${ritual.goal} ${ritual.unit}`}</Text>
            </View>
          </View>
          {(ritual.type === 'numeric' || ritual.type === 'duration' || ritual.type === 'weekly-target') && (!ritual.connection || ritual.connection.metric === 'health') && !future ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Stepper label={ritual.name} unit={ritual.unit} value={cell.value ?? 0} step={ritual.type === 'duration' ? 5 : 1} onChange={(v) => store.dispatch({ type: 'entry/set', ritualId: ritual.id, date: sel.date, value: v, today: sel.today, now: now() })} />
              {entry ? <Chip label="Clear" onPress={() => store.dispatch({ type: 'entry/set', ritualId: ritual.id, date: sel.date, value: null, today: sel.today, now: now() })} /> : null}
            </View>
          ) : null}
          {ritual.type === 'category' && !future ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(ritual.categories ?? []).map((c) => <Chip key={c.id} label={c.label} selected={entry?.category === c.id} onPress={() => store.dispatch({ type: 'entry/category', ritualId: ritual.id, date: sel.date, category: entry?.category === c.id ? null : c.id, today: sel.today, now: now() })} />)}
            </View>
          ) : null}
        </View>
      </Card>
      <Card>
        <Section title="History" detail={`${streak.count} ${streak.unit} streak`}>
          {weeks.map((w) => (
            <View key={w[0]} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Text variant="meta" tone="muted" style={{ width: 52 }}>{shortDate(w[0]!).slice(5)}</Text>
              {w.map((d) => {
                const s = ritualCell(view.state, ritual, d, sel.today).status;
                const bg = s === 'complete' || s === 'logged' ? theme.c.cardIcon2 : s === 'partial' ? withAlpha(theme.c.cardIcon2, 0.4) : s === 'missed' ? withAlpha(theme.c.moodRed, 0.5) : 'transparent';
                return <Pressable key={d} onPress={() => sel.set(d)} accessibilityLabel={`${shortDate(d)}: ${statusLabel(s)}`} style={{ flex: 1, aspectRatio: 1, maxHeight: 30, borderRadius: 7, backgroundColor: bg, borderWidth: d === sel.date ? 2 : 1, borderColor: d === sel.date ? theme.c.focus : withAlpha(theme.c.cardMuted, 0.25), opacity: s === 'unscheduled' || s === 'upcoming' ? 0.35 : 1 }} />;
              })}
            </View>
          ))}
        </Section>
      </Card>
      <View style={{ gap: 8 }}>
        {(ritual.status ?? 'active') === 'active' ? <Button kind="secondary" label="Pause" onPress={() => lifecycle('pause')} /> : null}
        {ritual.status === 'paused' ? <Button kind="secondary" label="Resume" onPress={() => lifecycle('resume')} /> : null}
        {ritual.status === 'archived' ? <Button kind="secondary" label="Restore" onPress={() => lifecycle('restore')} /> : <Button kind="secondary" label="Archive" onPress={() => lifecycle('archive')} />}
        <Button kind="danger" icon="trash" label="Delete ritual and its history" onPress={() => Alert.alert('Delete this ritual?', 'Its whole history is deleted too. Archive keeps it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { lifecycle('delete'); router.back(); } }])} />
      </View>
      <RitualEditor sources={sources} value={editing ? ritual : null} view={view} store={store} today={sel.today} onClose={() => setEditing(false)} />
    </Screen>
  );
}
const statusLabel = (s: string) => ({ complete: 'Done', partial: 'In progress', missed: 'Missed', unknown: 'Not recorded', upcoming: 'Upcoming', open: 'Not yet', available: 'Available', logged: 'Logged', unscheduled: 'Not scheduled' } as Record<string, string>)[s] ?? s;

export { RitualEditor } from './RitualEditor';
