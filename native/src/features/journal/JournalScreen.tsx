import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { searchJournal } from '@/lib/journal/persistence';
import { tagLabel, type Conversation } from '@/lib/journal/model';
import { shiftDate } from '@/lib/dates';
import { DateField } from '@native/components/DateField';
import { Sheet, Section } from '@native/components/Screen';
import { Screen } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field } from '@native/components/Controls';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { Icon } from '@native/components/Icon';
import { useToday, monthDay } from '@native/data/hooks';
import { supabase } from '@native/lib/supabase';
import { layout, space } from '@native/theme/tokens';
import { useJournal, loadJournalCache } from './data';
import {EntryScreen,type EntryParams} from './EntryScreen';
import { JournalHeader, JournalToday, JournalInsights, type JournalTab } from './JournalHeader';
import { ScrollView } from 'react-native';

/** The Journal archive: newest first, searchable on the device, one tap to start writing. */
export function JournalScreen() {
  const insets = useSafeAreaInsets();
  const today = useToday();
  const { state, loading, error } = useJournal();
  const [query, setQuery] = useState('');
  const [journalId, setJournalId] = useState('');
  const [favorites, setFavorites] = useState(false);
  const [range, setRange] = useState<'all' | 'week' | 'month' | 'year' | 'custom'>('all');
  const [from, setFrom] = useState<string | undefined>();
  const [to, setTo] = useState<string | undefined>();
  const [tagId, setTagId] = useState('');
  const [filters, setFilters] = useState(false);
  const [tab, setTab] = useState<JournalTab>('today');
  const [workspace,setWorkspace]=useState<(EntryParams&{key:number})|null>(null);
  const openWorkspace=(p:EntryParams)=>{setWorkspace({...p,key:Date.now()});setTab('today');};
  const [pageH, setPageH] = useState(0);
  const [hits, setHits] = useState<Map<string, string> | null>(null);
  // Full-text search across your words (the web's search_journal), debounced; titles/summaries match on the device too.
  useEffect(() => {
    const q = query.trim(); if (q.length < 3) { setHits(null); return; }
    const t = setTimeout(() => { void searchJournal(supabase(), q).then((r) => setHits(new Map(r.map((x) => [x.conversationId, x.snippet])))).catch(() => setHits(null)); }, 350);
    return () => clearTimeout(t);
  }, [query]);
  const window_ = range === 'week' ? shiftDate(today, -6) : range === 'month' ? `${today.slice(0, 7)}-01` : range === 'year' ? `${today.slice(0, 4)}-01-01` : range === 'custom' ? from : undefined;
  const until = range === 'custom' ? to : undefined;
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tagged = tagId && state ? new Set(state.entryTags.filter((t) => t.tagId === tagId).map((t) => t.conversationId)) : null;
    return (state?.conversations ?? []).filter((c) => c.origin !== 'playground' && (!journalId || c.journalId === journalId) && (!favorites || c.favorite)
      && (!window_ || c.localDate >= window_) && (!until || c.localDate <= until) && (!tagged || tagged.has(c.id))
      && (!q || `${c.title} ${c.summary}`.toLowerCase().includes(q) || !!hits?.has(c.id)));
  }, [state, query, journalId, favorites, window_, until, tagId, hits]);
  const open = state?.conversations.find((c) => c.status !== 'completed' && c.localDate === today && c.origin === 'journal');
  const active = [journalId, favorites, range !== 'all', tagId].filter(Boolean).length;
  const usedTags = state ? state.tags.filter((t) => !t.suppressed && state.entryTags.some((e) => e.tagId === t.id)) : [];

  const header = (
    <View style={{ gap: space.sm, paddingBottom: space.sm }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Field placeholder="Search your journal" value={query} onChangeText={setQuery} clearButtonMode="while-editing" autoCorrect={false} /></View>
        <Chip icon="filter" label={active ? `Filters · ${active}` : 'Filters'} selected={!!active} onPress={() => setFilters(true)} />
      </View>
      {error ? <ErrorState message={error} onRetry={() => void loadJournalCache(true)} /> : null}
      {!state && loading ? <Loading label="Opening your journal…" /> : null}
    </View>
  );
  const sheet = (
    <Sheet visible={filters} title="Filters" onClose={() => setFilters(false)} onDone={() => setFilters(false)} doneLabel="Done">
      <Section title="When">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {([['all', 'Any time'], ['week', 'Last 7 days'], ['month', 'This month'], ['year', 'This year'], ['custom', 'Dates…']] as const).map(([v, l]) => <Chip key={v} label={l} selected={range === v} onPress={() => setRange(v)} />)}
        </View>
        {range === 'custom' ? <><DateField label="From" value={from} optional onChange={setFrom} /><DateField label="To" value={to} optional onChange={setTo} /></> : null}
      </Section>
      {state && state.journals.length > 1 ? (
        <Section title="Journal">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip label="All" selected={!journalId} onPress={() => setJournalId('')} />
            {state.journals.filter((j) => !j.archivedAt).map((j) => <Chip key={j.id} label={j.name} selected={journalId === j.id} onPress={() => setJournalId(j.id)} />)}
          </View>
        </Section>
      ) : null}
      <Chip label="★ Favorites only" selected={favorites} onPress={() => setFavorites(!favorites)} />
      {usedTags.length ? (
        <Section title="Tag">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip label="Any" selected={!tagId} onPress={() => setTagId('')} />
            {usedTags.slice(0, 80).map((t) => <Chip key={t.id} label={tagLabel(t)} selected={tagId === t.id} onPress={() => setTagId(t.id)} />)}
          </View>
        </Section>
      ) : null}
      {active ? <Button kind="ghost" label="Clear filters" onPress={() => { setJournalId(''); setFavorites(false); setRange('all'); setTagId(''); }} /> : null}
    </Sheet>
  );
  return (
    <Screen title="Journal" scroll={false} toolbar={<JournalHeader state={state} tab={tab} setTab={setTab} journalId={journalId} setJournalId={setJournalId} onNew={journal=>openWorkspace({id:'new',journal})} />}>
      {tab==='today'&&workspace?<EntryScreen key={workspace.key} initial={workspace} embedded onClose={()=>setWorkspace(null)}/>:tab !== 'history' ? (
        <ScrollView onLayout={(e) => setPageH(e.nativeEvent.layout.height)} contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + 96 }}>
          {error ? <ErrorState message={error} onRetry={() => void loadJournalCache(true)} /> : null}
          {!state ? <Loading label="Opening your journal…" /> : tab === 'today' ? <JournalToday state={state} today={today} journalId={journalId} onHistory={() => setTab('history')} height={Math.max(0, pageH - insets.bottom - 96 - 4)} onWrite={(text,date,journal)=>openWorkspace({id:'new',text,date,journal})} onOpen={id=>openWorkspace({id})} /> : <JournalInsights state={state} today={today} />}
        </ScrollView>
      ) : (
      <FlatList
        data={list}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <EntryRow c={item} snippet={hits?.get(item.id)} onOpen={()=>openWorkspace({id:item.id})} />}
        ListHeaderComponent={header}
        ListEmptyComponent={state ? <Empty icon="journal" title={query ? 'No entries match' : 'Your journal is waiting'} /> : undefined}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + 96 }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        initialNumToRender={12} windowSize={9} removeClippedSubviews
        refreshing={loading && !!state} onRefresh={() => void loadJournalCache(true)}
      />
      )}
      {sheet}
    </Screen>
  );
}

const EntryRow = React.memo(function EntryRow({ c, snippet,onOpen }: { c: Conversation; snippet?: string;onOpen:()=>void }) {
  return (
    <Card pad={12} edge="hairline" onPress={onOpen} accessibilityLabel={`${c.title || 'Untitled entry'}, ${monthDay(c.localDate)}`}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 40, alignItems: 'center' }}>
          <Text variant="eyebrow" tone="muted">{monthDay(c.localDate).split(' ')[0]}</Text>
          <Text variant="title" style={{ fontSize: 22, lineHeight: 26 }}>{c.localDate.slice(8).replace(/^0/, '')}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text variant="heading" numberOfLines={1} style={{ flex: 1 }}>{c.title || (c.status === 'completed' ? 'Untitled entry' : 'In progress')}</Text>
            {c.favorite ? <Icon name="favorite" size={13} /> : null}
          </View>
          {snippet ? <Text variant="meta" tone="muted" numberOfLines={2}>…{snippet.replace(/<\/?b>/g, '')}…</Text> : c.summary ? <Text variant="meta" tone="muted" numberOfLines={2}>{c.summary}</Text> : <Text variant="meta" tone="muted">{c.userWords} words{c.status !== 'completed' ? ' · not finished' : ''}</Text>}
        </View>
      </View>
    </Card>
  );
});
