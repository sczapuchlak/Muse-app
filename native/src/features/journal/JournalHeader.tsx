import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { saveJournal, savePreferences } from '@/lib/journal/persistence';
import { weekStart, weekStats, addDays, streak } from '@/lib/journal/stats';
import { entryTitle, tagLabel, type Conversation, type Preferences } from '@/lib/journal/model';
import { ModuleNav } from '@native/components/ModuleNav';
import type { MuseTone } from '@native/theme/mark';
import { Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Row, tap } from '@native/components/Controls';
import { Icon, IconTile } from '@native/components/Icon';
import { DateStepper } from '@native/components/Screen';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts, radius } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { monthDay } from '@native/data/hooks';
import { activeCompanions, activeJournals, defaultCompanionFor, patchJournal, primaryJournal, type Journal } from './data';
import type { JournalState } from '@/lib/journal/persistence';
import { JournalEditor, JournalManager, JournalSettingsSheet, blankJournal } from './JournalSettings';
import { CompanionStudio } from './CompanionStudio';
import type {JournalPhoto} from './media';
import { JournalBlankPage } from './BlankPage';
import { useActiveEntry } from './entryBridge';

export const journalTabs = [{ id: 'today', label: 'Journal' }, { id: 'history', label: 'History' }, { id: 'insights', label: 'Insights' }] as const;
export type JournalTab = (typeof journalTabs)[number]['id'];

/** A compact dropdown trigger: label + chevron, truncates, selected-state gradient edge from the theme. */
function Drop({ label, value, icon, tone, onPress, flex, compact }: { compact?: boolean; label: string; value: string; /** JournalToolbar Menu: the journal's / companion's MuseMark */ icon: string; tone: number; onPress: () => void; flex: number }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ ...(compact ? { width: 62 } : { flex, minWidth: 0 }), height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: theme.c.border, backgroundColor: withAlpha(theme.c.surface, 0.9), flexDirection: 'row', alignItems: 'center', paddingLeft: 7, paddingRight: 10, gap: 7, opacity: pressed ? 0.7 : 1 })}>
      <IconTile name={icon} tone={(((tone - 1) % 8) + 8) % 8 + 1 as MuseTone} size={24} />
      {compact ? null : <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="meta" tone="muted" style={{ fontSize: 9.5 }} numberOfLines={1}>{label}</Text>
        <Text variant="label" numberOfLines={1} ellipsizeMode="tail" style={{ fontFamily: fonts.uiSemibold, fontSize: 13 }}>{value}</Text>
      </View>}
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
export function JournalHeader({ state, tab, setTab, journalId, setJournalId,onNew }: { state: JournalState | null; tab: JournalTab; setTab: (t: JournalTab) => void; journalId: string; setJournalId: (id: string) => void;onNew?:(journal?:string)=>void }) {
  const profile = useProfile();
  const [sheet, setSheet] = useState<null | 'journal' | 'companion' | 'settings' | 'manager' | 'gear'>(null);
  const [editingJournal, setEditingJournal] = useState<Journal | null>(null);
  const [studio, setStudio] = useState<string | null>(null);
  const [error, setError] = useState('');
  const journal = state ? (state.journals.find((j) => j.id === journalId) ?? primaryJournal(state)) : null;
  const entry = useActiveEntry(), companion = entry ? entry.companion : state ? defaultCompanionFor(state, journal) : null;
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
    <View style={{ gap: 12 }}>
      <ModuleNav ns="journal" value={tab} onChange={setTab} tabs={journalTabs.map((t) => ({ ...t, icon: t.id === 'today' ? 'quill' : t.id === 'history' ? 'openbook' : 'bars' }))} />
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Drop label="Journal" value={journal?.name ?? '—'} icon={journal?.icon ?? 'journal'} tone={journal?.tone ?? 5} flex={1} onPress={() => setSheet('journal')} />
        <Drop label="Companion" value={companion?.name ?? 'None'} icon={companion?.icon ?? 'sparkle'} tone={companion?.tone ?? 6} flex={1} onPress={() => setSheet('companion')} />
        <Square icon="plus" label="New entry" onPress={() => onNew?onNew(journal?.id):router.push({ pathname: '/journal/[id]', params: { id: 'new', ...(journal ? { journal: journal.id } : {}) } })} />
        <Square icon="gear" label={entry?.details ? 'This entry and Journal settings' : 'Journal settings'} onPress={() => setSheet(entry?.details ? 'gear' : 'settings')} />
      </View>
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      {state ? <>
        <Sheet visible={sheet === 'journal'} title="Journal" onClose={() => setSheet(null)}>
          {activeJournals(state).map((j, i) => <View key={j.id}>{i ? <Divider /> : null}<Row title={j.name} leading={<IconTile name={j.icon || 'journal'} tone={((j.tone - 1) % 8 + 8) % 8 + 1 as MuseTone} size={24} />} detail={j.description || undefined} trailing={j.id === journal?.id ? <Icon name="check" size={18} /> : null} onPress={() => { setJournalId(j.id); setSheet(null); }} /></View>)}
          <Divider />
          <Row title="New journal" leading={<Icon name="plus" size={16} />} onPress={() => { setSheet(null); setEditingJournal(blankJournal(state.journals.length)); }} />
          {journal ? <Row title={`Rename or edit “${journal.name}”`} leading={<Icon name="edit" size={16} />} onPress={() => { setSheet(null); setEditingJournal(journal); }} /> : null}
          <Row title="Manage journals & companions" leading={<Icon name="notes" size={16} />} onPress={() => setSheet('manager')} />
        </Sheet>
        <Sheet visible={sheet === 'companion'} title="Companion" onClose={() => setSheet(null)}>
          <Text variant="meta" tone="muted">{entry ? 'Replies from now on use the companion you choose. Earlier replies keep their words.' : `The companion ${journal?.name ?? 'this journal'} starts new entries with.`}</Text>
          {activeCompanions(state).map((c, i) => <View key={c.id}>{i ? <Divider /> : null}<Row title={c.name} leading={<IconTile name={c.icon || 'sparkle'} tone={((c.tone - 1) % 8 + 8) % 8 + 1 as MuseTone} size={24} />} detail={c.description || undefined} trailing={c.id === companion?.id ? <Icon name="check" size={18} /> : null} onPress={() => { if (entry) { setSheet(null); entry.choose(c); } else void setDefaultCompanion(c.id); }} /></View>)}
          <Divider />
          {companion ? <Row title={`Customize & test ${companion.name}`} leading={<Icon name="edit" size={16} />} onPress={() => { setSheet(null); setStudio(companion.id); }} /> : null}
          <Row title="New companion" leading={<Icon name="plus" size={16} />} onPress={() => { setSheet(null); setStudio('new'); }} />
        </Sheet>
        <Sheet popover visible={sheet === 'gear'} title="This entry" onClose={() => setSheet(null)}>
          {entry?.redate ? <Row title="Change date & time" leading={<Icon name="calendar" size={16} />} onPress={() => { setSheet(null); entry.redate!(); }} /> : null}
          {entry?.details ? <Row title="Summary, tags & favorite" leading={<Icon name="notes" size={16} />} onPress={() => { setSheet(null); entry.details!(); }} /> : null}
          {entry?.discard ? <Row title="Discard this entry" leading={<Icon name="trash" size={16} />} onPress={() => { setSheet(null); entry.discard!(); }} /> : null}
          <Divider />
          <Row title="Journal settings" leading={<Icon name="gear" size={16} />} onPress={() => setSheet('settings')} />
        </Sheet>
        <JournalSettingsSheet visible={sheet === 'settings'} state={state} onClose={() => setSheet(null)} />
        <JournalManager visible={sheet === 'manager'} state={state} onClose={() => setSheet(null)} onStudio={(id) => { setSheet(null); setStudio(id); }} />
        {editingJournal ? <JournalEditor state={state} journal={editingJournal} onClose={() => setEditingJournal(null)} /> : null}
        {studio ? <CompanionStudio key={studio} state={state} companionId={studio} onClose={() => setStudio(null)} /> : null}
      </> : null}
    </View>
  );
}

/** The Journal tab: the web's blank page (BlankPage.tsx), then entries still open (today's first). */
export function JournalToday({ state, today, journalId, onHistory, height = 0,onWrite,onOpen }: { state: JournalState; today: string; journalId: string; onHistory: () => void; height?: number;onWrite?:(words:string,date?:string,journal?:string,photos?:JournalPhoto[])=>void;onOpen?:(id:string)=>void }) {
  const open = state.conversations.filter((c) => c.status !== 'completed' && c.origin === 'journal' && (!journalId || c.journalId === journalId)).sort((a, b) => b.localDate.localeCompare(a.localDate));
  return (
    <View style={{ gap: 10 }}>
      <JournalBlankPage state={state} today={today} journalId={journalId} onHistory={onHistory} minHeight={height} onWrite={onWrite} />
      {open.length ? (
        <Card>
          <Text variant="section">Still open</Text>
          {open.slice(0, 8).map((c: Conversation) => <Row key={c.id} title={c.localDate === today ? 'Continue today’s entry' : entryTitle(c)} detail={c.localDate === today ? (c.draft || entryTitle(c)) : monthDay(c.localDate)} onPress={() => onOpen?onOpen(c.id):router.push({ pathname: '/journal/[id]', params: { id: c.id } })} />)}
        </Card>
      ) : null}
    </View>
  );
}

/** The Insights tab: a week at a glance from the web's weekStats (entries, days, words, by day, top tags) + streak. */
export {JournalInsights} from './JournalInsights';
