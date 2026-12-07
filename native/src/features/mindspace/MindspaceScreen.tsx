import { NoteTags } from './NoteTags';
import { NoteDocument as DocumentEditor } from './NoteDocument';
import { ChoiceMenu, MuseButton } from '@native/components/MusePrimitives';
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { visibleNotes, initialNotesFilter, resolvedNote, displayNoteTitle, tagsForNote, newNote, type NotesFilter, type Note, type NoteDocument } from '@/lib/notes';
import { captureNoteContent, checklistPreview, toggleChecklist, noteAccents } from '@/lib/mindspace';
import { Screen, Section } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Check, Chip, Field, IconButton, Button } from '@native/components/Controls';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores, useModule, refresh } from '@native/data/stores';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { withAlpha } from '@native/theme/ink';
import { layout, radius } from '@native/theme/tokens';

type NStore = ReturnType<typeof stores.notes>;

/** Mindspace notes: the same NotesStore and reducer as the web (lib/notes.ts), tiles in two columns. */
export function MindspaceScreen() {
  const insets = useSafeAreaInsets();
  const [view, store] = useModule(stores.notes);
  const [tagsOpen,setTagsOpen]=useState(false);
  const [filter, setFilter] = useState<NotesFilter>(initialNotesFilter);
  const notes = useMemo(() => visibleNotes(view.state, filter).map((n) => resolvedNote(view.state, n)), [view.state, filter]);
  const pinnedTags = view.state.tags.filter((t) => t.pinned||t.id===filter.tagId);
  function create() {
    const note = newNote(crypto.randomUUID(), new Date().toISOString());
    if(!view.loaded||view.error)return;
    store.dispatch({ type: 'note/create', note:{...note,pinned:filter.view==='pinned'}, ...(filter.view === 'tag' && filter.tagId ? { tagId: filter.tagId } : {}) });
    router.push({ pathname: '/mindspace/[id]', params: { id: note.id, fresh: '1' } });
  }
  const header = (
    <View style={{ gap: 10, paddingBottom: 10 }}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {!view.loaded && !view.error ? <Loading label="Opening Mindspace…" /> : null}
      <View style={{flexDirection:'row',gap:8}}><ChoiceMenu label="Sort notes" value={filter.sort} options={[{id:'edited',label:'Last edited'},{id:'created',label:'Created'},{id:'title',label:'Title'},{id:'pinned',label:'Pinned first'}]} onSelect={sort=>setFilter({...filter,sort})} style={{flex:1}}/><MuseButton label="Tags" onPress={()=>setTagsOpen(true)}/></View>
      <Field accessibilityLabel="Search notes" placeholder="Search notes" value={filter.query} onChangeText={(query) => setFilter({ ...filter, query })} clearButtonMode="while-editing" />
      <View style={{flexDirection:'row',gap:6}}><Chip label="Search all notes" selected={filter.searchAll} onPress={()=>setFilter({...filter,searchAll:!filter.searchAll})}/><Chip label="Include archived" selected={filter.includeArchived} onPress={()=>setFilter({...filter,includeArchived:!filter.includeArchived})}/></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {([['all', 'All'], ['pinned', 'Pinned'], ['archive', 'Archive'], ['trash', 'Trash']] as const).map(([v, label]) => <Chip key={v} label={label} selected={filter.view === v} onPress={() => setFilter({ ...filter, view: v, tagId: undefined })} />)}
        {pinnedTags.map((t) => <Chip key={t.id} label={`#${t.path}`} selected={filter.view === 'tag' && filter.tagId === t.id} onPress={() => setFilter({ ...filter, view: 'tag', tagId: t.id })} />)}
      </View>
    </View>
  );
  return (
    <Screen title="Mindspace" back scroll={false} toolbar={<ModuleTabs tabs={moduleTabs.mindspace} current="notes" />} actions={<><SaveStatus view={view} /><IconButton icon="plus" filled label="New note" onPress={create} /></>}>
      {tagsOpen?<NoteTags onClose={()=>setTagsOpen(false)}/>:null}
      <FlatList
        data={view.loaded ? notes : []}
        keyExtractor={(n) => n.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 10 }}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListHeaderComponent={header}
        renderItem={({ item }) => <NoteTile note={item} tags={tagsForNote(view.state, item.id).map((t) => t.path)} />}
        ListEmptyComponent={view.loaded ? <Empty icon="notes" title={filter.query ? 'No notes match' : 'Somewhere for the thoughts you want to keep'} action={{ label: 'New note', onPress: create }} /> : undefined}
        contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingBottom: insets.bottom + 96 }}
        refreshing={!!view.saving && false} onRefresh={() => refresh(store)}
        keyboardDismissMode="on-drag" initialNumToRender={12} removeClippedSubviews
      />
    </Screen>
  );
}

const NoteTile = React.memo(function NoteTile({ note, tags }: { note: Note; tags: string[] }) {
  const { theme } = useTheme();
  const tint = note.accent ? accentColor(theme, note.accent, true) : null;
  const checks = checklistPreview(note.document);
  return (
    <View style={{ flex: 1 }}>
      <Card pad={12} onPress={() => router.push({ pathname: '/mindspace/[id]', params: { id: note.id } })} accessibilityLabel={displayNoteTitle(note)}>
        <View style={{ gap: 6, minHeight: 90 }}>
          {tint ? <View style={{ height: 4, width: 28, borderRadius: 2, backgroundColor: tint }} /> : null}
          <Text variant="heading" numberOfLines={2}>{note.pinned ? '📌 ' : ''}{displayNoteTitle(note)}</Text>
          {checks.length ? <Text variant="meta" tone="muted">{checks.filter((c) => c.checked).length}/{checks.length} done</Text> : null}
          <Text variant="meta" tone="muted" numberOfLines={5}>{note.plainText.replace(/\n+/g, ' ').slice(0, 220)}</Text>
          {tags.length ? <Text variant="meta" tone="accent" numberOfLines={1}>{tags.map((t) => `#${t}`).join(' ')}</Text> : null}
        </View>
      </Card>
    </View>
  );
});

/** Plain paragraphs only: the phone can edit these as text without losing any formatting. */
function isPlain(doc: NoteDocument): boolean {
  return (doc.content ?? []).every((n) => n.type === 'paragraph' && (n.content ?? []).every((c) => c.type === 'text' && !(c.marks?.length)));
}

export function NoteScreen() {
  const [tagsOpen,setTagsOpen]=useState(false);
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const [view, store] = useModule(stores.notes);
  const { theme } = useTheme();
  const raw = view.state.notes.find((n) => n.id === id);
  const [title, setTitle] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  if (!view.loaded) return <Screen title="Note" back><Loading /></Screen>;
  if (!raw) return <Screen title="Note" back><Empty icon="notes" title="This note is gone" /></Screen>;
  const note = resolvedNote(view.state, raw);
  const plain = isPlain(note.document);
  const now = () => new Date().toISOString();
  // NotesStore commits drafts itself when it saves; flushing just saves now instead of after the debounce.
  const commit = () => store.flush();
  const checks = checklistPreview(note.document);
  return (
    <Screen title={displayNoteTitle(note)} back actions={<><SaveStatus view={view} />
      <IconButton icon="pin" label={note.pinned ? 'Unpin' : 'Pin'} onPress={() => store.dispatch({ type: 'note/pin', id: note.id })} />
      <IconButton icon="archive" label={note.status === 'archived' ? 'Unarchive' : 'Archive'} onPress={() => store.dispatch({ type: 'note/status', id: note.id, status: note.status === 'archived' ? 'restore' : 'archived' })} /></>}>
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      <Card>
        <View style={{ gap: 10 }}>
          <Field placeholder="Title" value={title ?? note.title} onChangeText={(t) => { setTitle(t); store.dispatch({ type: 'note/draft', id: note.id, patch: { title: t }, now: now() }); }} onBlur={() => { setTitle(null); commit(); }} style={{ fontSize: 18 }} maxLength={200} />
          <DocumentEditor document={note.document} editable={view.loaded&&!view.error&&note.status!=='trashed'} onChange={(document,plainText)=>store.dispatch({type:'note/draft',id:note.id,patch:{document,plainText},now:now()})}/>
        </View>
      </Card>
      <View style={{flexDirection:'row',gap:8}}><MuseButton label="Note tags" onPress={()=>setTagsOpen(true)}/><MuseButton label="Duplicate note" disabled={!!view.error} onPress={()=>{const newId=crypto.randomUUID();store.dispatch({type:'note/duplicate',id:note.id,newId,now:now()});router.replace({pathname:'/mindspace/[id]',params:{id:newId}});}}/></View>{tagsOpen?<NoteTags noteId={note.id} onClose={()=>setTagsOpen(false)}/>:null}
      <Section title="Color">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable accessibilityLabel="No color" onPress={() => store.dispatch({ type: 'note/accent', id: note.id, accent: undefined })} style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: !note.accent ? theme.c.focus : withAlpha(theme.c.muted, 0.4) }} />
          {noteAccents.map((a) => <Pressable key={a} accessibilityLabel={a} onPress={() => store.dispatch({ type: 'note/accent', id: note.id, accent: a })} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: accentColor(theme, a), borderWidth: note.accent === a ? 3 : 0, borderColor: theme.c.focus }} />)}
        </View>
      </Section>
      <Button kind="danger" icon="trash" label={note.status === 'trashed' ? 'Delete forever' : 'Move to Trash'} onPress={() => {
        if (note.status !== 'trashed') { store.dispatch({ type: 'note/status', id: note.id, status: 'trashed' }); router.back(); return; }
        Alert.alert('Delete this note forever?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { store.dispatch({ type: 'note/delete', id: note.id }); router.back(); } }]);
      }} />
      {note.status === 'trashed' ? <Button kind="secondary" label="Restore" onPress={() => store.dispatch({ type: 'note/status', id: note.id, status: 'restore' })} /> : null}
      <View style={{ height: radius.sm }} />
    </Screen>
  );
}
