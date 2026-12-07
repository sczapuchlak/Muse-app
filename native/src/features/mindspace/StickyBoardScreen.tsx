import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { boardCards, defaultBoardFilter, newBoardCard, hashtag, reminderStatus, type BoardCard, type BoardFilter } from '@/lib/constellation-board';
import { noteAccents } from '@/lib/mindspace';
import { Screen, Sheet } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Check, Chip, Field, IconButton } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule, refresh } from '@native/data/stores';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { useProfile } from '@native/data/session';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { layout } from '@native/theme/tokens';

type BStore = ReturnType<typeof stores.board>;

/** Mindspace's Sticky Board (constellations): the web's ConstellationsStore and boardReducer, as two columns of cards. */
export function StickyBoardScreen() {
  const [view, store] = useModule(stores.board);
  const [filter, setFilter] = useState<BoardFilter>(defaultBoardFilter);
  const [editing, setEditing] = useState<BoardCard | null>(null);
  const cards = useMemo(() => boardCards(view.state, filter), [view.state, filter]);
  const columns = [cards.filter((_, i) => i % 2 === 0), cards.filter((_, i) => i % 2 === 1)];
  const create = () => { const c = newBoardCard(crypto.randomUUID(), new Date().toISOString()); store.dispatch({ type: 'card/save', card: c }); setEditing(c); };
  return (
    <Screen title="Mindspace" back toolbar={<ModuleTabs tabs={moduleTabs.mindspace} current="board" />} actions={<><SaveStatus view={view} /><IconButton icon="plus" filled label="New card" onPress={create} /></>} onRefresh={() => refresh(store)}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {!view.loaded && !view.error ? <Loading /> : null}
      <Field placeholder="Search the board" value={filter.query} onChangeText={(query) => setFilter({ ...filter, query })} clearButtonMode="while-editing" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip label="Pinned" selected={filter.pinned} onPress={() => setFilter({ ...filter, pinned: !filter.pinned })} />
        <Chip label="Reminders" selected={filter.reminders} onPress={() => setFilter({ ...filter, reminders: !filter.reminders })} />
        {view.state.tags.map((t) => { const on = filter.tagIds.includes(t.id); return <Chip key={t.id} label={`#${t.name}`} selected={on} onPress={() => setFilter({ ...filter, tagIds: on ? filter.tagIds.filter((x) => x !== t.id) : [...filter.tagIds, t.id] })} />; })}
      </ScrollView>
      {view.loaded && !cards.length ? <Card><Empty icon="pin" title="A clear board" detail="Little notes, lists and reminders." action={{ label: 'New card', onPress: create }} /></Card> : null}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        {columns.map((col, ci) => <View key={ci} style={{ flex: 1, gap: 10 }}>{col.map((c) => <BoardTile key={c.id} card={c} store={store} onOpen={() => setEditing(c)} />)}</View>)}
      </View>
      <CardSheet card={editing ? view.state.cards.find((c) => c.id === editing.id) ?? null : null} store={store} onClose={() => { setEditing(null); store.flush(); }} />
    </Screen>
  );
}

function BoardTile({ card, store, onOpen }: { card: BoardCard; store: BStore; onOpen: () => void }) {
  const { theme } = useTheme();
  const tint = card.accent ? accentColor(theme, card.accent, true) : null;
  const due = reminderStatus(card.reminder, new Date());
  return (
    <Card pad={12} onPress={onOpen} accessibilityLabel={card.title || card.text.slice(0, 40) || 'Card'}>
      <View style={{ gap: 6 }}>
        {tint ? <View style={{ height: 4, width: 28, borderRadius: 2, backgroundColor: tint }} /> : null}
        {card.title ? <Text variant="heading" numberOfLines={2}>{card.pinned ? '📌 ' : ''}{card.title}</Text> : null}
        {card.text ? <Text variant="meta" tone="muted" numberOfLines={6}>{card.text}</Text> : null}
        {card.items.slice(0, 6).map((it) => (
          <View key={it.id} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Check size={16} checked={it.complete} label={it.text} onPress={() => store.dispatch({ type: 'card/update', id: card.id, patch: { items: card.items.map((x) => (x.id === it.id ? { ...x, complete: !x.complete } : x)), updatedAt: new Date().toISOString() } })} />
            <Text variant="meta" numberOfLines={1} style={{ flex: 1, textDecorationLine: it.complete ? 'line-through' : 'none' }}>{it.text}</Text>
          </View>
        ))}
        {card.images.length ? <Text variant="meta" tone="muted">{card.images.length} photo{card.images.length === 1 ? '' : 's'}</Text> : null}
        {card.reminder ? <Text variant="meta" tone={due === 'due' || due === 'today' ? 'urgency' : 'muted'}>⏰ {card.reminder.date}{card.reminder.time ? ` ${card.reminder.time}` : ''}</Text> : null}
      </View>
    </Card>
  );
}

function CardSheet({ card, store, onClose }: { card: BoardCard | null; store: BStore; onClose: () => void }) {
  const profile = useProfile();
  const { theme } = useTheme();
  const [item, setItem] = useState('');
  const [tag, setTag] = useState('');
  const [view] = useModule(stores.board);
  if (!card) return null;
  const now = () => new Date().toISOString();
  const patch = (p: Partial<BoardCard>) => store.dispatch({ type: 'card/update', id: card.id, patch: { ...p, updatedAt: now() } });
  const addTag = () => {
    const name = hashtag(tag); if (!name) return;
    const existing = view.state.tags.find((t) => t.name === name);
    const id = existing?.id ?? crypto.randomUUID();
    if (!existing) store.dispatch({ type: 'tag/save', tag: { id, name } });
    if (!card.tagIds.includes(id)) patch({ tagIds: [...card.tagIds, id] });
    setTag('');
  };
  return (
    <Sheet visible title="Card" onClose={onClose} onDone={onClose} doneLabel="Done">
      <Field placeholder="Title" value={card.title} onChangeText={(title) => patch({ title })} maxLength={200} style={{ fontSize: 18 }} />
      <Field multiline placeholder="A note…" value={card.text} onChangeText={(text) => patch({ text })} maxLength={10000} />
      <View style={{ gap: 6 }}>
        {card.items.map((it) => (
          <View key={it.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Check size={20} checked={it.complete} label={it.text} onPress={() => patch({ items: card.items.map((x) => (x.id === it.id ? { ...x, complete: !x.complete } : x)) })} />
            <View style={{ flex: 1 }}><Field value={it.text} onChangeText={(text) => patch({ items: card.items.map((x) => (x.id === it.id ? { ...x, text } : x)) })} style={{ minHeight: 36 }} /></View>
            <IconButton icon="close" size={13} label="Remove item" onPress={() => patch({ items: card.items.filter((x) => x.id !== it.id) })} />
          </View>
        ))}
        <Field placeholder="Add a checklist item…" value={item} onChangeText={setItem} returnKeyType="done" blurOnSubmit={false} onSubmitEditing={() => { if (item.trim()) { patch({ items: [...card.items, { id: crypto.randomUUID(), text: item.trim(), complete: false }] }); setItem(''); } }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {card.tagIds.map((id) => { const t = view.state.tags.find((x) => x.id === id); return t ? <Chip key={id} label={`#${t.name}  ×`} onPress={() => patch({ tagIds: card.tagIds.filter((x) => x !== id) })} /> : null; })}
      </View>
      <Field placeholder="#tag" value={tag} onChangeText={setTag} returnKeyType="done" onSubmitEditing={addTag} autoCapitalize="none" />
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Pressable accessibilityLabel="No color" onPress={() => patch({ accent: undefined })} style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: !card.accent ? theme.c.focus : theme.c.border }} />
        {noteAccents.map((a) => <Pressable key={a} accessibilityLabel={a} onPress={() => patch({ accent: a })} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: accentColor(theme, a), borderWidth: card.accent === a ? 3 : 0, borderColor: theme.c.focus }} />)}
        <View style={{ flex: 1 }} />
        <Chip label={card.pinned ? '📌 Pinned' : 'Pin'} selected={card.pinned} onPress={() => patch({ pinned: !card.pinned })} />
      </View>
      <DateField label="Reminder" value={card.reminder?.date} optional emptyLabel="No reminder" onChange={(d) => patch({ reminder: d ? { date: d, timeZone: profile.timeZone, ...(card.reminder?.time ? { time: card.reminder.time } : {}) } : undefined })} />
      {card.images.length ? <Text variant="meta" tone="muted">Photos on this card are managed on Muse Web.</Text> : null}
      <Button kind="danger" icon="trash" label="Delete card" onPress={() => Alert.alert('Delete this card?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { store.dispatch({ type: 'card/delete', id: card.id }); onClose(); } }])} />
      <View style={{ height: layout.rowGap }} />
    </Sheet>
  );
}

