import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, AppState, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { itemFromRow, listFromRow, sectionFromRow, isDone, progress, type ListItem, type ListSection, type MuseList } from '@/lib/lists/model';
import { blockFromRow, type ListBlock } from '@/lib/lists/blocks';
import { periodFor, type ListEvent } from '@/lib/lists/schedule';
import { shiftDate } from '@/lib/dates';
import { Screen, Section } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Check, Field, IconButton, Progress, Row } from '@native/components/Controls';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { IconTile } from '@native/components/Icon';
import type { MuseTone } from '@native/theme/mark';
import { useToday } from '@native/data/hooks';
import { currentProfile } from '@native/data/stores';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { supabase } from '@native/lib/supabase';

/**
 * Spaces (Mindspace lists). A port of the reads and item writes in components/lists/ListsStore.ts (browser-bound):
 * the same tables, row shapes and completion rules — one-off items store completion on the item; scheduled items
 * record a completion event for the current period only. Keep in step with that file.
 */
type Snap = { loaded: boolean; error: string; lists: MuseList[]; sections: ListSection[]; items: ListItem[]; events: ListEvent[]; blocks: ListBlock[] };
let snap: Snap = { loaded: false, error: '', lists: [], sections: [], items: [], events: [], blocks: [] };
let owner = '';
const listeners = new Set<() => void>();
const emit = (p: Partial<Snap>) => { snap = { ...snap, ...p }; listeners.forEach((l) => l()); };
const db = () => supabase();
const missingTable = (e: { code?: string } | null) => !!e && ['PGRST205', '42P01'].includes(String(e.code));
const eventFromRow = (r: Record<string, unknown>): ListEvent => ({ id: String(r.id), itemId: String(r.item_id), listId: String(r.list_id), kind: r.kind as ListEvent['kind'],
  periodStart: String(r.period_start), periodEnd: String(r.period_end), movedTo: (r.moved_to as string) ?? undefined, occurredOn: (r.occurred_on as string) ?? undefined,
  recordedAt: String(r.recorded_at), source: (r.source as ListEvent['source']) ?? 'list' });
const itemRow = (i: ListItem) => ({ id: i.id, list_id: i.listId, section_id: i.sectionId, title: i.title.trim(), notes: i.notes, position: i.position, priority: i.priority, due_date: i.dueDate,
  completed_at: i.completedAt, completed_on: i.completedOn, schedule: i.schedule, field_values: i.fieldValues, link_kind: i.linkKind, link_id: i.linkId, ...(i.blockId !== undefined ? { block_id: i.blockId } : {}) });

export async function loadSpaces() {
  const id = currentProfile().id; if (owner !== id) { owner = id; snap = { loaded: false, error: '', lists: [], sections: [], items: [], events: [], blocks: [] }; }
  const since = shiftDate(new Date().toISOString().slice(0, 10), -800);
  const [l, s, i, e, b] = await Promise.all([
    db().from('lists').select('*').order('position'), db().from('list_sections').select('*').order('position'),
    db().from('list_items').select('*').order('position'), db().from('list_item_events').select('*').gte('period_end', since).order('period_start', { ascending: false }).limit(5000),
    db().from('list_blocks').select('*').order('position')]);
  const err = l.error ?? s.error ?? i.error ?? e.error ?? (missingTable(b.error) ? null : b.error);
  if (err) { emit({ loaded: true, error: 'Your spaces couldn’t load. Check your connection and try again.' }); return; }
  emit({ loaded: true, error: '', lists: (l.data ?? []).map(listFromRow), sections: (s.data ?? []).map(sectionFromRow), items: (i.data ?? []).map(itemFromRow), events: (e.data ?? []).map(eventFromRow), blocks: (b.data ?? []).map(blockFromRow) });
}
async function write(run: () => PromiseLike<{ error: unknown }>) { const { error } = await run(); if (error) { emit({ error: 'That change didn’t save. Your spaces were refreshed from what’s saved.' }); await loadSpaces(); } }
const now = () => new Date().toISOString();
async function addItem(listId: string, sectionId: string | null, title: string) {
  const sibs = snap.items.filter((i) => i.listId === listId && i.sectionId === sectionId), stamp = now();
  const it: ListItem = { id: crypto.randomUUID(), listId, sectionId, title: title.trim().slice(0, 300), notes: null, position: sibs.length, priority: null, dueDate: null, completedAt: null, completedOn: null, schedule: null, fieldValues: {}, linkKind: null, linkId: null, createdAt: stamp, updatedAt: stamp };
  emit({ items: [...snap.items, it] }); await write(() => db().from('list_items').insert(itemRow(it)));
}
async function updateItem(id: string, patch: Partial<ListItem>) { emit({ items: snap.items.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: now() } : i)) }); await write(() => db().from('list_items').update(itemRow(snap.items.find((i) => i.id === id)!)).eq('id', id)); }
async function deleteItem(id: string) { emit({ items: snap.items.filter((i) => i.id !== id), events: snap.events.filter((e) => e.itemId !== id) }); await write(() => db().from('list_items').delete().eq('id', id)); }
async function putEvent(e: Omit<ListEvent, 'id' | 'recordedAt'>) {
  const full: ListEvent = { ...e, id: crypto.randomUUID(), recordedAt: now() };
  emit({ events: [full, ...snap.events.filter((x) => !(x.itemId === e.itemId && x.periodStart === e.periodStart && x.kind === e.kind))] });
  await write(() => db().from('list_item_events').upsert({ id: full.id, list_id: full.listId, item_id: full.itemId, kind: full.kind, period_start: full.periodStart, period_end: full.periodEnd, moved_to: full.movedTo ?? null, occurred_on: full.occurredOn ?? null, source: full.source }, { onConflict: 'item_id,period_start,kind' }));
}
async function dropEvent(itemId: string, periodStart: string, kind: ListEvent['kind']) {
  emit({ events: snap.events.filter((x) => !(x.itemId === itemId && x.periodStart === periodStart && x.kind === kind)) });
  await write(() => db().from('list_item_events').delete().eq('item_id', itemId).eq('period_start', periodStart).eq('kind', kind));
}
async function toggleItem(item: ListItem, today: string) {
  if (!item.schedule) { const done = !item.completedAt; return updateItem(item.id, { completedAt: done ? now() : null, completedOn: done ? today : null }); }
  const p = periodFor(item.schedule, today); if (!p) return;
  const own = snap.events.filter((e) => e.itemId === item.id && e.periodStart === p.start);
  if (own.some((e) => e.kind === 'completed')) return dropEvent(item.id, p.start, 'completed');
  if (own.some((e) => e.kind === 'skipped')) await dropEvent(item.id, p.start, 'skipped');
  return putEvent({ itemId: item.id, listId: item.listId, kind: 'completed', periodStart: p.start, periodEnd: p.end, occurredOn: today, source: 'list' });
}
function useSpaces() {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => snap);
  useEffect(() => { void loadSpaces(); const sub = AppState.addEventListener('change', (x) => { if (x === 'active') void loadSpaces(); }); return () => sub.remove(); }, []);
  return s;
}

export function SpacesScreen() {
  const s = useSpaces();
  const today = useToday();
  const lists = s.lists.filter((l) => !l.archivedAt && !l.isTemplate).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.position - b.position);
  return (
    <Screen title="Mindspace" back toolbar={<ModuleTabs tabs={moduleTabs.mindspace} current="spaces" />} onRefresh={() => void loadSpaces()}>
      {s.error ? <ErrorState message={s.error} onRetry={() => void loadSpaces()} /> : null}
      {!s.loaded ? <Loading /> : null}
      {lists.map((l, i) => {
        const items = s.items.filter((x) => x.listId === l.id);
        const p = progress(items, s.events, today);
        return (
          <Card key={l.id} onPress={() => router.push({ pathname: '/mindspace/space/[id]', params: { id: l.id } })} accessibilityLabel={l.title}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <IconTile name="notes" size={30} tone={((i % 8) + 1) as MuseTone} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="heading">{l.pinned ? '📌 ' : ''}{l.icon ? `${l.icon} ` : ''}{l.title}</Text>
                {items.length ? <><Progress value={p.total ? p.done / p.total : 0} height={4} /><Text variant="meta" tone="muted">{p.done} of {p.total}</Text></> : <Text variant="meta" tone="muted">{l.description ?? 'Empty space'}</Text>}
              </View>
            </View>
          </Card>
        );
      })}
      {s.loaded && !lists.length ? <Card><Empty icon="notes" title="No spaces yet" detail="Create spaces on Muse Web; check them off here." /></Card> : null}
    </Screen>
  );
}

export function SpaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useSpaces();
  const today = useToday();
  const [adding, setAdding] = useState<Record<string, string>>({});
  const list = s.lists.find((l) => l.id === id);
  if (!s.loaded) return <Screen title="Space" back><Loading /></Screen>;
  if (!list) return <Screen title="Space" back><Empty icon="notes" title="This space is gone" /></Screen>;
  const sections: (ListSection | null)[] = [null, ...s.sections.filter((x) => x.listId === list.id).sort((a, b) => a.position - b.position)];
  const notes = s.blocks.filter((b) => b.listId === list.id && b.kind === 'note');
  return (
    <Screen title={`${list.icon ? `${list.icon} ` : ''}${list.title}`} eyebrow={list.description ?? undefined} back onRefresh={() => void loadSpaces()}>
      {s.error ? <ErrorState message={s.error} /> : null}
      {sections.map((sec) => {
        const key = sec?.id ?? 'top';
        const items = s.items.filter((x) => x.listId === list.id && x.sectionId === (sec?.id ?? null)).sort((a, b) => a.position - b.position);
        const sectionNotes = notes.filter((b) => b.sectionId === (sec?.id ?? null));
        if (!sec && !items.length && !sectionNotes.length) return null;
        return (
          <Card key={key}>
            <Section title={sec ? `${sec.icon ? `${sec.icon} ` : ''}${sec.title}` : 'Items'} detail={sec?.description ?? undefined}>
              {sectionNotes.map((b) => { const t = String((b.data as { text?: string }).text ?? ''); return t ? <Text key={b.id} variant="reading">{t}</Text> : null; })}
              {items.map((it, i) => (
                <View key={it.id}>{i ? <Divider inset={34} /> : null}
                  <Row title={it.title} detail={[it.schedule ? 'Repeats' : null, it.dueDate ? `Due ${it.dueDate.slice(5)}` : null, it.notes].filter(Boolean).join(' · ') || undefined} strike={isDone(it, s.events, today)}
                    leading={<Check checked={isDone(it, s.events, today)} label={it.title} onPress={() => void toggleItem(it, today)} />}
                    onLongPress={() => Alert.alert(it.title, undefined, [{ text: 'Delete', style: 'destructive', onPress: () => void deleteItem(it.id) }, { text: 'Cancel', style: 'cancel' }])} />
                </View>
              ))}
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <View style={{ flex: 1 }}><Field placeholder="Add an item…" value={adding[key] ?? ''} onChangeText={(t) => setAdding({ ...adding, [key]: t })} returnKeyType="done" blurOnSubmit={false} maxLength={300}
                  onSubmitEditing={() => { const t = adding[key]?.trim(); if (t) { void addItem(list.id, sec?.id ?? null, t); setAdding({ ...adding, [key]: '' }); } }} /></View>
                <IconButton icon="plus" filled label="Add item" onPress={() => { const t = adding[key]?.trim(); if (t) { void addItem(list.id, sec?.id ?? null, t); setAdding({ ...adding, [key]: '' }); } }} />
              </View>
            </Section>
          </Card>
        );
      })}
      <Text variant="meta" tone="muted" center>Press and hold an item to delete it. Layout, cards, photos and schedules: Muse Web.</Text>
    </Screen>
  );
}
