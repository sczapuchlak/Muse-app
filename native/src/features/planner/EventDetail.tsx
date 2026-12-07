import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ruleLabel } from '@/lib/recurrence';
import { clockLabel } from '@/lib/data/planner';
import type { DayEvent, EventStatus } from '@/lib/models';
import { Screen } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Field, Segmented } from '@native/components/Controls';
import { DateField, TimeField } from '@native/components/DateField';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule } from '@native/data/stores';

/**
 * Event details. One-off events are fully editable (event/save, event/delete). Repeating events show their
 * series; per-occurrence edits ("this one / following / all") stay on the web until the scope picker is ported.
 */
export function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [view, store] = useModule(stores.planner);
  const event = view.state.events.find((e) => e.id === id);
  const [draft, setDraft] = useState<DayEvent | null>(null);
  if (!view.loaded) return <Screen title="Event" back>{view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} /> : <Loading />}</Screen>;
  if (!event) return <Screen title="Event" back><Empty icon="calendar" title="This event is gone" /></Screen>;
  const e = draft ?? event;
  const repeating = !!event.rule;
  const set = (patch: Partial<DayEvent>) => setDraft({ ...e, ...patch });
  const setTime = (start: string | undefined, end = e.endTime) => set(start
    ? { allDay: undefined, dateTime: `${e.date}T${start}`, time: clockLabel(start), endTime: end && end > start ? end : undefined }
    : { allDay: true, dateTime: `${e.date}T00:00`, time: 'All day', endTime: undefined });
  const start = e.allDay ? undefined : e.dateTime.slice(11, 16);
  const valid = !!e.title.trim() && e.title.length <= 160;
  return (
    <Screen title="Event" back actions={<SaveStatus view={view} />}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      <Card>
        <View style={{ gap: 10 }}>
          <Field label="Title" value={e.title} onChangeText={(title) => set({ title })} maxLength={160} editable={!repeating} />
          {repeating && event.rule ? <Text variant="meta" tone="muted">Repeats {ruleLabel(event.rule, event.date).toLowerCase()}. Edit repeating events on Muse Web for now.</Text> : null}
          <DateField label="Date" value={e.date} onChange={(d) => { if (d) set({ date: d, dateTime: `${d}${e.dateTime.slice(10)}`, endDate: e.endDate && e.endDate > d ? e.endDate : undefined }); }} />
          <TimeField label="Starts (empty = all day)" value={start} onChange={(t) => setTime(t)} />
          {start ? <TimeField label="Ends" value={e.endTime} onChange={(t) => setTime(start, t)} /> : null}
          <Field label="Location" value={e.location ?? ''} onChangeText={(location) => set({ location: location || undefined })} maxLength={200} />
          <Field label="Notes" multiline value={e.detail ?? ''} onChangeText={(detail) => set({ detail: detail || undefined })} maxLength={5000} />
          <Segmented<EventStatus> value={e.status ?? 'confirmed'} onChange={(status) => set({ status })} options={[{ value: 'confirmed', label: 'Confirmed' }, { value: 'tentative', label: 'Tentative' }, { value: 'canceled', label: 'Canceled' }]} />
        </View>
      </Card>
      {!repeating ? <Button label="Save" disabled={!draft || !valid} onPress={() => { store.dispatch({ type: 'event/save', event: e }); setDraft(null); router.back(); }} /> : null}
      {!repeating ? <Button kind="danger" icon="trash" label="Delete event" onPress={() => Alert.alert('Delete this event?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { store.dispatch({ type: 'event/delete', id: event.id }); router.back(); } }])} /> : null}
    </Screen>
  );
}
