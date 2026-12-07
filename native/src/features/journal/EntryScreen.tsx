import React, { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { addMessage, completeConversation, deleteConversation, loadMessages, refreshConversation, saveDraft, updateMeta } from '@/lib/journal/persistence';
import type { Message } from '@/lib/journal/model';
import { Screen, Section } from '@native/components/Screen';
import { Card, AuraLine } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Field, IconButton } from '@native/components/Controls';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { useProfile } from '@native/data/session';
import { useToday, longDate } from '@native/data/hooks';
import { supabase } from '@native/lib/supabase';
import { useJournal, putConversation, dropConversation } from './data';

/**
 * One journal entry. Finished entries read as artifacts ("read first, edit intentionally"). Open entries
 * take your words: each message is saved with a device id (a retry never duplicates) and the draft saves
 * as you type. Companion replies and AI analysis run through Muse Web's server for now.
 */
export function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile();
  const today = useToday();
  const { state } = useJournal();
  const c = state?.conversations.find((x) => x.id === id);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    loadMessages(supabase(), profile.id, id).then((r) => { if (alive) setMessages(r.messages); }).catch(() => { if (alive) setError('This entry could not load.'); });
    return () => { alive = false; clearTimeout(draftTimer.current); };
  }, [id, profile.id]);

  if (!state) return <Screen title="Entry" back><Loading /></Screen>;
  if (!c) return <Screen title="Entry" back><Empty icon="journal" title="This entry is gone" /></Screen>;
  const open = c.status !== 'completed';
  const body = text ?? c.draft;

  function typing(t: string) {
    setText(t);
    clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => { void saveDraft(supabase(), profile.id, c!.id, t).catch(() => undefined); }, 700);
  }
  async function send() {
    const words = (text ?? c!.draft).trim();
    if (!words || busy) return;
    setBusy(true); setError('');
    try {
      const m = await addMessage(supabase(), profile.id, { id: crypto.randomUUID(), conversationId: c!.id, body: words, localDate: c!.localDate });
      setMessages((list) => [...(list ?? []), m]);
      clearTimeout(draftTimer.current);
      await saveDraft(supabase(), profile.id, c!.id, '');
      setText('');
      const fresh = await refreshConversation(supabase(), profile.id, c!.id);
      if (fresh) putConversation(fresh);
    } catch { setError('Not saved. Your words are still here; try again.'); }
    finally { setBusy(false); }
  }
  async function finish() {
    if ((text ?? c!.draft).trim()) await send();
    try { putConversation(await completeConversation(supabase(), profile.id, c!, false)); }
    catch (e) { setError(e instanceof Error ? e.message : 'The entry could not finish.'); }
  }
  async function toggleFavorite() {
    try { putConversation(await updateMeta(supabase(), profile.id, { ...c!, favorite: !c!.favorite })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Not saved.'); }
  }

  return (
    <Screen title={c.title || (open ? 'Today’s entry' : 'Untitled entry')} eyebrow={longDate(c.localDate)} back
      actions={<><IconButton icon="favorite" label={c.favorite ? 'Remove from favorites' : 'Add to favorites'} onPress={toggleFavorite} />
        <IconButton icon="trash" label="Delete entry" onPress={() => Alert.alert('Delete this entry?', 'Its words, tags and highlights are deleted.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteConversation(supabase(), profile.id, c.id).then(() => { dropConversation(c.id); router.back(); }).catch(() => setError('The entry could not be deleted.')); } }])} /></>}>
      {error ? <ErrorState message={error} /> : null}
      {c.summary ? (
        <Card><View style={{ gap: 6 }}><Text variant="eyebrow" tone="muted">Summary</Text><Text variant="quote">{c.summary}</Text></View></Card>
      ) : null}
      {messages === null ? <Loading /> : (
        <View style={{ gap: 14 }}>
          {messages.map((m) => (
            <View key={m.id} style={{ gap: 4, paddingLeft: m.role === 'assistant' ? 12 : 0 }}>
              {m.role === 'assistant' ? <Text variant="eyebrow" tone="muted">{c.companionName || 'Companion'}</Text> : null}
              <Text variant={m.role === 'assistant' ? 'quote' : 'reading'} tone={m.role === 'assistant' ? 'muted' : 'text'} selectable>{m.body}</Text>
            </View>
          ))}
          {!messages.length && !open ? <Text variant="meta" tone="muted">No words in this entry.</Text> : null}
        </View>
      )}
      {open ? (
        <Card>
          <Section title={messages?.length ? 'Keep going' : c.mode === 'morning' ? 'Good morning' : c.mode === 'evening' ? 'How was today?' : 'What’s on your mind?'}>
            <Field multiline value={body} onChangeText={typing} placeholder="Write freely…" style={{ minHeight: 140, fontSize: 16, lineHeight: 23 }} autoFocus={!messages?.length} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button compact kind="secondary" label="Save words" onPress={send} busy={busy} disabled={!body.trim()} style={{ flex: 1 }} />
              <Button compact label="Finish entry" onPress={finish} style={{ flex: 1 }} />
            </View>
            <Text variant="meta" tone="muted">Companion replies, titles and summaries come from Muse Web for now.{c.localDate !== today ? ` This entry belongs to ${longDate(c.localDate)}.` : ''}</Text>
          </Section>
        </Card>
      ) : <View style={{ alignItems: 'center', paddingTop: 8 }}><AuraLine width={40} /></View>}
    </Screen>
  );
}
