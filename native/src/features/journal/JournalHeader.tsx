import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { saveJournal, savePreferences } from '@/lib/journal/persistence';
import { onThisDay, weekStart, weekStats, addDays, streak } from '@/lib/journal/stats';
import { entryTitle, tagLabel, type Conversation, type Preferences } from '@/lib/journal/model';
import { SubTabs } from '@native/components/SubTabs';
import { Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Row, tap } from '@native/components/Controls';
import { Icon } from '@native/components/Icon';
import { DateStepper } from '@native/components/Screen';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts, radius } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { longDate, monthDay } from '@native/data/hooks';
import { activeCompanions, activeJournals, defaultCompanionFor, patchJournal, primaryJournal, type Journal } from './data';
import type { JournalState } from '@/lib/journal/persistence';

export const journalTabs = [{ id: 'today', label: 'Journal' }, { id: 'history', label: 'History' }, { id: 'insights', label: 'Insights' }] as const;
export type JournalTab = (typeof journalTabs)[number]['id'];

/** A compact dropdown trigger: label + chevron, truncates, selected-state gradient edge from the theme. */
function Drop({ label, value, onPress, flex }: { label: string; value: string; onPress: () => void; flex: number }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ flex, minWidth: 0, height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: theme.c.border, backgroundColor: withAlpha(theme.c.surface, 0.9), flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 4, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="meta" tone="muted" style={{ fontSize: 9.5 }} numberOfLines={1}>{label}</Text>
        <Text variant="label" numberOfLines={1} ellipsizeMode="tail" style={{ fontFamily: fonts.uiSemibold, fontSize: 13 }}>{value}</Text>
      </View>
      <Icon name="chevron" size={14} />
    </Pressable>
  );
}
function Square({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: theme.c.border, backgroundColor: withAlpha(theme.c.surface, 0.9), alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Icon name={icon} size={19} prismatic strokeWidth={1.9} />
    </Pressable>
  );
}

/**
 * The Journal header (web components/journal/Journal.tsx + JournalToolbar): Journal | History | Insights, then one
 * full-width controls row — journal, companion (flexible, truncates), New entry, Settings — as Stephanie specified.
 */
export function JournalHeader({ state, tab, setTab, journalId, setJournalId }: { state: JournalState | null; tab: JournalTab; setTab: (t: JournalTab) => void; journalId: string; setJournalId: (id: string) => void }) {
  const profile = useProfile();
  const [sheet, setSheet] = useState<null | 'journal' | 'companion' | 'settings'>(null);
  const [error, setError] = useState('');
  const journal = state ? (state.journals.find((j) => j.id === journalId) ?? primaryJournal(state)) : null;
  const companion = state ? defaultCompanionFor(state, journal) : null;
  async function setDefaultCompanion(id: string) {
    if (!journal) return; setSheet(null);
    try { const saved = await saveJournal(supabase(), profile.id, { ...journal, defaultCompanionId: id }); patchJournal((s) => ({ ...s, journals: s.journals.map((x) => (x.id === saved.id ? saved : x)) })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Not saved.'); }
  }
  async function savePrefs(p: Preferences) {
    try { const saved = await savePreferences(supabase(), profile.id, p); patchJournal((s) => ({ ...s, prefs: saved })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Not saved.'); }
  }
  return (
    <View style={{ gap: 8 }}>
      <SubTabs value={tab} tabs={journalTabs} onChange={(t) => setTab(t as JournalTab)} />
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Drop label="Journal" value={journal?.name ?? '—'} flex={1} onPress={() => setSheet('journal')} />
        <Drop label="Companion" value={companion?.name ?? 'None'} flex={1.5} onPress={() => setSheet('companion')} />
        <Square icon="plus" label="New entry" onPress={() => router.push({ pathname: '/journal/[id]', params: { id: 'new', ...(journal ? { journal: journal.id } : {}) } })} />
        <Square icon="gear" label="Journal settings" onPress={() => setSheet('settings')} />
      </View>
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      {state ? <>
        <Sheet visible={sheet === 'journal'} title="Journal" onClose={() => setSheet(null)}>
          {activeJournals(state).map((j, i) => <View key={j.id}>{i ? <Divider /> : null}<Row title={`${j.icon ? `${j.icon} ` : ''}${j.name}`} detail={j.description || undefined} trailing={j.id === journal?.id ? <Icon name="check" size={18} /> : null} onPress={() => { setJournalId(j.id); setSheet(null); }} /></View>)}
        </Sheet>
        <Sheet visible={sheet === 'companion'} title="Companion" onClose={() => setSheet(null)}>
          <Text variant="meta" tone="muted">The companion {journal?.name ?? 'this journal'} starts new entries with.</Text>
          {activeCompanions(state).map((c, i) => <View key={c.id}>{i ? <Divider /> : null}<Row title={c.name} detail={c.description || undefined} trailing={c.id === companion?.id ? <Icon name="check" size={18} /> : null} onPress={() => void setDefaultCompanion(c.id)} /></View>)}
        </Sheet>
        <Sheet visible={sheet === 'settings'} title="Journal settings" onClose={() => setSheet(null)}>
          {([['greetOnNew', 'Start new entries with a greeting from my companion'], ['analysisAuto', 'Summarize and tag entries when I finish them'], ['memoryEnabled', 'Let my companion remember earlier entries'], ['onThisDay', 'Show “On this day”'], ['showOnDaily', 'Show Journal on Daily Edit']] as const).map(([k, label]) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
              <Text variant="body" style={{ flex: 1 }}>{label}</Text>
              <Switch value={!!state.prefs[k]} onValueChange={(v) => void savePrefs({ ...state.prefs, [k]: v })} />
            </View>
          ))}
          <Text variant="meta" tone="muted">Companions, guides, memories and AI budget are managed on Muse Web for now.</Text>
        </Sheet>
      </> : null}
    </View>
  );
}

/** The Journal tab: today's entry (continue or begin), drafts in progress, and On this day. */
export function JournalToday({ state, today, journalId }: { state: JournalState; today: string; journalId: string }) {
  const open = state.conversations.filter((c) => c.status !== 'completed' && c.origin === 'journal' && (!journalId || c.journalId === journalId)).sort((a, b) => b.localDate.localeCompare(a.localDate));
  const todays = open.find((c) => c.localDate === today);
  const otd = state.prefs.onThisDay ? onThisDay(state.conversations, today) : [];
  return (
    <View style={{ gap: 10 }}>
      <Card onPress={() => router.push({ pathname: '/journal/[id]', params: todays ? { id: todays.id } : { id: 'new', ...(journalId ? { journal: journalId } : {}) } })}>
        <Text variant="eyebrow" tone="muted">{longDate(today)}</Text>
        <Text variant="title">{todays ? 'Continue today’s entry' : 'What’s on your mind?'}</Text>
        <Text variant="meta" tone="muted" numberOfLines={2}>{todays ? (todays.draft || entryTitle(todays)) : 'Tap to begin. Your companion is listening.'}</Text>
      </Card>
      {open.filter((c) => c !== todays).length ? (
        <Card>
          <Text variant="section">Still open</Text>
          {open.filter((c) => c !== todays).slice(0, 8).map((c: Conversation) => <Row key={c.id} title={entryTitle(c)} detail={monthDay(c.localDate)} onPress={() => router.push({ pathname: '/journal/[id]', params: { id: c.id } })} />)}
        </Card>
      ) : null}
      {otd.length ? (
        <Card>
          <Text variant="section">On this day</Text>
          {otd.slice(0, 5).map((c) => { return <Row key={c.id} title={entryTitle(c)} detail={`${c.localDate.slice(0, 4)} · ${c.summary?.slice(0, 80) ?? ''}`} onPress={() => router.push({ pathname: '/journal/[id]', params: { id: c.id } })} />; })}
        </Card>
      ) : null}
    </View>
  );
}

/** The Insights tab: a week at a glance from the web's weekStats (entries, days, words, by day, top tags) + streak. */
export function JournalInsights({ state, today }: { state: JournalState; today: string }) {
  const { theme } = useTheme();
  const [start, setStart] = useState(weekStart(today));
  const w = useMemo(() => weekStats(start, state.conversations, state.entryTags, state.tags), [start, state]);
  const days = useMemo(() => new Set(state.conversations.filter((c) => c.userWords > 0).map((c) => c.localDate)), [state]);
  const max = Math.max(1, ...w.byDay.map((d) => d.words));
  const tags = Object.values(w.tags).flat().sort((a, b) => b.entries - a.entries).slice(0, 10);
  return (
    <View style={{ gap: 10 }}>
      <DateStepper label={`Week of ${monthDay(start)}`} isToday={start === weekStart(today)} onPrev={() => setStart(addDays(start, -7))} onNext={() => setStart(addDays(start, 7))} onToday={() => setStart(weekStart(today))} />
      <Card>
        <View style={{ flexDirection: 'row' }}>
          {[['Entries', w.entries], ['Days', w.days], ['Words', w.words], ['Streak', streak(days, today)]].map(([l, v]) => <View key={l as string} style={{ flex: 1, alignItems: 'center' }}><Text variant="numeric">{String(v)}</Text><Text variant="meta" tone="muted">{l as string}</Text></View>)}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 56, marginTop: 10 }}>
          {w.byDay.map((d) => <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: 2 }}><View style={{ width: '70%', height: Math.max(3, (d.words / max) * 40), borderRadius: 3, backgroundColor: d.words ? theme.c.cardIcon2 : withAlpha(theme.c.cardMuted, 0.15) }} /><Text variant="meta" tone="muted" style={{ fontSize: 10 }}>{new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`))}</Text></View>)}
        </View>
      </Card>
      {tags.length ? <Card><Text variant="section">This week’s tags</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>{tags.map((t) => <Text key={t.id} variant="label" tone="accent">{tagLabel({ kind: 'custom', name: t.name })} · {t.entries}</Text>)}</View></Card> : null}
      <Text variant="meta" tone="muted" center>Weekly reflections, monthly and yearly reviews: Muse Web for now.</Text>
    </View>
  );
}
