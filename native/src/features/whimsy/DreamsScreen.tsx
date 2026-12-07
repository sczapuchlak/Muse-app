import React, { useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { DreamEntry } from '@/lib/whimsy/models';
import { saveWhimsyRecord, deleteWhimsyRecord } from '@/lib/whimsy/persistence';
import { Screen, Sheet } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Empty, Loading } from '@native/components/Feedback';
import { useToday, longDate } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';
import { layout } from '@native/theme/tokens';
import { useBooks, loadBooks } from '@native/features/books/BooksScreen';

type Draft = { id: string; date: string; title: string; text: string; interpretation: string; people: string; places: string; themes: string; lucid: boolean };
const csv = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);

/** Dreams: the web's Dreamscapes records (Whimsy 'dreams'), written with the same record shape as its saveDream. */
export function DreamsScreen() {
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const today = useToday();
  const { records, loading } = useBooks();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [prior, setPrior] = useState<DreamEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [commandId, setCommandId] = useState('');
  const dreams = [...(records?.dreams ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.loggedAt.localeCompare(a.loggedAt));
  const open = (d: DreamEntry | null) => {
    setPrior(d); setError(''); setCommandId(crypto.randomUUID());
    setDraft(d ? { id: d.id, date: d.date, title: d.title ?? '', text: d.text, interpretation: d.interpretation, people: (d.people ?? []).join(', '), places: (d.places ?? []).join(', '), themes: (d.themes ?? []).join(', '), lucid: !!d.lucid }
      : { id: crypto.randomUUID(), date: today, title: '', text: '', interpretation: '', people: '', places: '', themes: '', lucid: false });
  };
  async function save() {
    if (!draft || busy) return;
    if (!draft.text.trim()) { setError('Add a few words about the dream before saving.'); return; }
    setBusy(true); setError('');
    const classes = new Set(prior?.classifications ?? []); if (draft.lucid) classes.add('Lucid'); else classes.delete('Lucid');
    const record = { id: draft.id, date: draft.date, timeZone: prior?.timeZone ?? profile.timeZone, loggedAt: prior?.loggedAt ?? new Date().toISOString(), title: draft.title.trim(), text: draft.text.trim(),
      symbolIds: prior?.symbolIds ?? [], emotions: prior?.emotions ?? [], interpretation: draft.interpretation, classifications: [...classes], overallFeeling: prior?.overallFeeling, intensity: prior?.intensity,
      people: csv(draft.people), places: csv(draft.places), themes: csv(draft.themes), tags: prior?.tags ?? [], notes: prior?.notes ?? '', lucid: draft.lucid, recurringKey: prior?.recurringKey ?? '' };
    try { await saveWhimsyRecord(supabase(), 'dreams', { record: record as never, expectedRevision: prior?.revision ?? 0, commandId }); await loadBooks(true); setDraft(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'The dream could not be saved.'); }
    finally { setBusy(false); }
  }
  return (
    <Screen title="Dreams" back scroll={false} actions={<IconButton icon="plus" filled label="Record a dream" onPress={() => open(null)} />}>
      <FlatList data={dreams} keyExtractor={(d) => d.id} contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + 40, gap: 8 }}
        ListHeaderComponent={!records && loading ? <Loading /> : undefined}
        ListEmptyComponent={records ? <Empty icon="dreams" title="No dreams recorded" detail="Remember the worlds you visited in your sleep." action={{ label: 'Record a dream', onPress: () => open(null) }} /> : undefined}
        renderItem={({ item }) => (
          <Card pad={12} edge="hairline" onPress={() => open(item)} accessibilityLabel={item.title || 'Dream'}>
            <View style={{ gap: 3 }}>
              <Text variant="eyebrow" tone="muted">{longDate(item.date)}{item.lucid ? ' · lucid' : ''}</Text>
              <Text variant="heading">{item.title || 'Untitled dream'}</Text>
              <Text variant="meta" tone="muted" numberOfLines={3}>{item.text}</Text>
            </View>
          </Card>
        )} />
      <Sheet visible={!!draft} title={prior ? 'Dream' : 'New dream'} onClose={() => setDraft(null)} onDone={save} doneDisabled={busy}>
        {draft ? <>
          <DateField label="Night of" value={draft.date} onChange={(d) => d && setDraft({ ...draft, date: d })} />
          <Field label="Title" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} maxLength={160} />
          <Field label="The dream" multiline value={draft.text} onChangeText={(text) => setDraft({ ...draft, text })} style={{ minHeight: 140 }} autoFocus={!prior} />
          <Field label="People" value={draft.people} onChangeText={(people) => setDraft({ ...draft, people })} placeholder="Comma separated" />
          <Field label="Places" value={draft.places} onChangeText={(places) => setDraft({ ...draft, places })} placeholder="Comma separated" />
          <Field label="Themes" value={draft.themes} onChangeText={(themes) => setDraft({ ...draft, themes })} placeholder="Comma separated" />
          <Chip label={draft.lucid ? '✓ Lucid' : 'Lucid'} selected={draft.lucid} onPress={() => setDraft({ ...draft, lucid: !draft.lucid })} />
          <Field label="What I think it means" multiline value={draft.interpretation} onChangeText={(interpretation) => setDraft({ ...draft, interpretation })} />
          {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
          {prior ? <Button kind="danger" icon="trash" label="Delete dream" onPress={() => Alert.alert('Delete this dream?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteWhimsyRecord(supabase(), 'dreams', prior.id, prior.revision, crypto.randomUUID()).then(() => loadBooks(true)).then(() => setDraft(null)).catch(() => setError('Not deleted.')); } }])} /> : null}
          <Text variant="meta" tone="muted">Symbols, feelings and the dream encyclopedia: Muse Web.</Text>
        </> : null}
      </Sheet>
    </Screen>
  );
}
