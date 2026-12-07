import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createConversation } from '@/lib/journal/persistence';
import type { Conversation } from '@/lib/journal/model';
import { Screen } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field } from '@native/components/Controls';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { Icon } from '@native/components/Icon';
import { useToday, monthDay } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';
import { layout, space } from '@native/theme/tokens';
import { useJournal, loadJournalCache, putConversation } from './data';

/** The Journal archive: newest first, searchable on the device, one tap to start writing. */
export function JournalScreen() {
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const today = useToday();
  const { state, loading, error } = useJournal();
  const [query, setQuery] = useState('');
  const [journalId, setJournalId] = useState('');
  const [favorites, setFavorites] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (state?.conversations ?? []).filter((c) => c.origin !== 'playground' && (!journalId || c.journalId === journalId) && (!favorites || c.favorite) && (!q || `${c.title} ${c.summary}`.toLowerCase().includes(q)));
  }, [state, query, journalId, favorites]);
  const open = state?.conversations.find((c) => c.status !== 'completed' && c.localDate === today && c.origin === 'journal');

  async function start() {
    if (!state || starting) return;
    const journal = state.journals.find((j) => j.id === state.prefs.defaultJournalId) ?? state.journals[0];
    if (!journal) { setStartError('Set up a journal on Muse Web first.'); return; }
    setStarting(true); setStartError('');
    try {
      const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: profile.timeZone }).format(new Date()));
      const c = await createConversation(supabase(), profile.id, { id: crypto.randomUUID(), journalId: journal.id, companion: state.companions.find((x) => x.id === journal.defaultCompanionId) ?? null, mode: h < 12 ? 'morning' : h >= 18 ? 'evening' : 'open', localDate: today, timeZone: profile.timeZone, status: 'active' });
      putConversation(c);
      router.push({ pathname: '/journal/[id]', params: { id: c.id } });
    } catch (e) { setStartError(e instanceof Error ? e.message : 'The entry could not start.'); }
    finally { setStarting(false); }
  }

  const header = (
    <View style={{ gap: space.sm, paddingBottom: space.sm }}>
      {open ? <Card onPress={() => router.push({ pathname: '/journal/[id]', params: { id: open.id } })}><Text variant="heading">Continue today’s entry</Text><Text variant="meta" tone="muted" numberOfLines={1}>{open.draft || open.title || 'Pick up where you left off.'}</Text></Card>
        : <Button icon="edit" label="Write today’s entry" onPress={start} busy={starting} />}
      {startError ? <Text variant="meta" tone="urgency">{startError}</Text> : null}
      <Field placeholder="Search titles and summaries" value={query} onChangeText={setQuery} clearButtonMode="while-editing" autoCorrect={false} />
      {state && state.journals.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip label="All" selected={!journalId} onPress={() => setJournalId('')} />
          {state.journals.map((j) => <Chip key={j.id} label={j.name} selected={journalId === j.id} onPress={() => setJournalId(j.id)} />)}
          <Chip label="★ Favorites" selected={favorites} onPress={() => setFavorites(!favorites)} />
        </View>
      ) : null}
      {error ? <ErrorState message={error} onRetry={() => void loadJournalCache(true)} /> : null}
      {!state && loading ? <Loading label="Opening your journal…" /> : null}
    </View>
  );
  return (
    <Screen title="Journal" scroll={false}>
      <FlatList
        data={list}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <EntryRow c={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={state ? <Empty icon="journal" title={query ? 'No entries match' : 'Your journal is waiting'} /> : undefined}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + 96 }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        initialNumToRender={12} windowSize={9} removeClippedSubviews
        refreshing={loading && !!state} onRefresh={() => void loadJournalCache(true)}
      />
    </Screen>
  );
}

const EntryRow = React.memo(function EntryRow({ c }: { c: Conversation }) {
  return (
    <Card pad={12} edge="hairline" onPress={() => router.push({ pathname: '/journal/[id]', params: { id: c.id } })} accessibilityLabel={`${c.title || 'Untitled entry'}, ${monthDay(c.localDate)}`}>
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
          {c.summary ? <Text variant="meta" tone="muted" numberOfLines={2}>{c.summary}</Text> : <Text variant="meta" tone="muted">{c.userWords} words{c.status !== 'completed' ? ' · not finished' : ''}</Text>}
        </View>
      </View>
    </Card>
  );
});
