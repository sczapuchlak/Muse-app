import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { todayInTimeZone } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Screen } from '@native/components/Screen';
import { useTabBack } from '@native/components/useTabBack';
import { ModuleNav } from '@native/components/ModuleNav';
import { currentProfile } from '@native/data/stores';
import { useTheme } from '@native/theme/ThemeProvider';
import { ReadingTable } from './Table';
import { GrimoireTab } from './Grimoire';
import { ReadingJournal } from './Journal';
import { reloadExtras, useTarot } from './store';

type Tab = 'table' | 'grimoire' | 'journal';
/**
 * Tarot (components/whimsy/TarotExperience): The Reading Table, The Grimoire and The Reading Journal, under the
 * page title and subtitle the web gives it. `?view=`, `?section=`, `?q=`, `?study=1` and `?reading=` land where the
 * web's links land.
 */
export function TarotScreen() {
  const { theme } = useTheme();
  const c = theme.c, q = useLocalSearchParams<{ view?: string; section?: string; q?: string; study?: string; reading?: string }>();
  const [tab, setTab] = useState<Tab>(q.view === 'grimoire' ? 'grimoire' : q.view === 'journal' ? 'journal' : 'table');
  useEffect(() => { if (q.view === 'grimoire' || q.view === 'journal' || q.view === 'table') setTab(q.view); }, [q.view]);
  const t = useTarot(), [busy, setBusy] = useState(false), [error, setError] = useState(''), [, setSaved] = useState('');
  const timeZone = currentProfile().timeZone ?? 'UTC', today = todayInTimeZone(timeZone);
  const back = useTabBack(tab, setTab);
  return <Screen onBack={back} title="Tarot" subtitle="The cards have thoughts." back onRefresh={() => void t.retry()}
    nav={<ModuleNav ns="tarot" value={tab} onChange={setTab} tabs={[{ id: 'table', label: 'The Reading Table', icon: 'spread' }, { id: 'grimoire', label: 'The Grimoire', icon: 'scroll' }, { id: 'journal', label: 'The Reading Journal', icon: 'journal' }]} />}>
    {!t.loaded || !t.extrasReady ? <Text accessibilityRole="text" style={{ color: c.muted }}>Loading your private Tarot experience…</Text> : null}
    {t.recordsError ? <Status text={t.recordsError} action="Retry" onPress={() => void t.retry()} /> : null}
    {t.extrasError ? <Status text={t.extrasError} action="Retry" onPress={() => void reloadExtras()} /> : null}
    {error ? <Status text={error} action="Reload" onPress={() => { void reloadExtras(); void t.retry(); }} /> : null}
    {tab === 'table' && t.loaded && t.extrasReady && <ReadingTable extras={t.extras} date={today} timeZone={timeZone} busy={busy} setBusy={setBusy} onError={setError} onSaved={(id) => { setSaved(id); setTab('journal'); }} />}
    {tab === 'grimoire' && <GrimoireTab initialSection={q.section ?? 'All'} initialQuery={q.q ?? ''} initialStudy={q.study === '1'} />}
    {tab === 'journal' && t.loaded && <ReadingJournal readings={t.readings} extras={t.extras} today={today} initialReading={q.reading} onBegin={() => setTab('table')} busy={busy} setBusy={setBusy} onError={setError} retry={t.retry} />}
  </Screen>;
}
function Status({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <View accessibilityRole="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
    <Text style={{ flex: 1, fontSize: 14, color: theme.c.text }}>{text}</Text><Pressable accessibilityRole="button" onPress={onPress}><Text style={{ fontSize: 14, color: theme.c.primary }}>{action}</Text></Pressable></View>;
}
