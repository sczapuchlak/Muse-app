import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addMessage, completeConversation, createConversation, deleteConversation, loadMessages, refreshConversation, saveDraft, updateMeta } from '@/lib/journal/persistence';
import { entryTitle, tagKinds, tagKindSingular, tagLabel, type Conversation, type Message, type Mode, type TagKind } from '@/lib/journal/model';
import type { AiStatus } from '@/lib/journal/ai-client';
import { Atmosphere, Divider } from '@native/components/Surfaces';
import { Sheet, Section } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Row, tap } from '@native/components/Controls';
import { Icon } from '@native/components/Icon';
import { Empty, Loading } from '@native/components/Feedback';
import { useProfile } from '@native/data/session';
import { useToday, longDate } from '@native/data/hooks';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts, layout, radius } from '@native/theme/tokens';
import { useJournal, putConversation, dropConversation, loadJournalCache, activeCompanions, activeJournals, defaultCompanionFor, primaryJournal, tagsFor, tagEntry, untagEntry, switchCompanion, type Companion } from './data';
import { aiStatus, aiStream, aiAction, AiError } from './ai';

type Pending = { kind: 'opening' } | { kind: 'reply'; messageId: string };
const short = (c: { name: string } | null | undefined) => c?.name.replace(/^The /, '') ?? 'your companion';

/**
 * The Journal conversation on iPhone. The AI is Muse Web's own (/api/journal/ai, unchanged): the same opening,
 * replies, companion, memory, analysis and tagging. Only the presentation is native: compact bubbles, a composer
 * pinned above the keyboard, and bottom sheets for the companion and the entry's details.
 * Route: /journal/<id> for an entry, /journal/new?journal=<id> for a fresh page (created on first send, or by
 * the companion's greeting when "start new entries with a greeting" is on — the web's rule).
 */
export type EntryParams={id:string;journal?:string;text?:string;date?:string};
export function EntryScreen({initial,embedded=false,onClose}:{initial?:EntryParams;embedded?:boolean;onClose?:()=>void}={}) {
  const routeParams=useLocalSearchParams<EntryParams>();
  const params=initial??routeParams;
  const goBack=()=>onClose?onClose():router.back();
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const today = useToday();
  const { theme } = useTheme();
  const { state } = useJournal();
  const [convId, setConvId] = useState<string | null>(params.id === 'new' ? null : params.id);
  const conv = state?.conversations.find((x) => x.id === convId) ?? null;
  const journal = state ? (state.journals.find((j) => j.id === (conv?.journalId ?? params.journal)) ?? primaryJournal(state)) : null;
  const [nextCompanionId, setNextCompanionId] = useState<string | null>(null);
  const companion: Companion | null = !state ? null : conv ? state.companions.find((c) => c.id === conv.companionId) ?? null : activeCompanions(state).find((c) => c.id === nextCompanionId) ?? defaultCompanionFor(state, journal);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(params.id === 'new');
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [stream, setStream] = useState<string | null>(null);
  const [text, setText] = useState(params.text??'');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ text: string; retry?: Pending } | null>(null);
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState<null | 'companion' | 'details'>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const creating = useRef<Promise<Conversation | null> | null>(null);
  const greeted = useRef(false);
  const aiOn = !!ai?.enabled && !!companion;
  const open = !conv || conv.status !== 'completed';

  useEffect(() => { void aiStatus().then(setAi);return()=>clearTimeout(draftTimer.current); }, []);
  useEffect(() => {
    if (!convId) return; let alive = true;
    loadMessages(supabase(), profile.id, convId).then((r) => { if (alive) { setMessages(list=>[...r.messages,...list.filter(m=>m.conversationId===convId&&!r.messages.some(x=>x.id===m.id))]); setLoaded(true); } }).catch(() => { if (alive) { setError({ text: 'This entry could not load.' }); setLoaded(true); } });
    return () => { alive = false; };
  }, [convId, profile.id]);
  useEffect(() => { if (conv?.draft && !text) setText(conv.draft); }, [conv?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // A fresh page with "greet me" on: the companion opens it, exactly like the web's New entry.
  useEffect(() => {
    if (params.id !== 'new' || greeted.current || !state || !ai || !journal) return;
    greeted.current = true;
    // Words written on the blank page (Journal tab): save them and ask for a reply, as the web's Send does there.
    if (params.text) { setText(params.text); void send(params.text); return; }
    if (!state.prefs.greetOnNew || !aiOn) return;
    if (ai.allowance?.exhausted) { setNote('No greeting this time: the AI budget is used up. Start writing whenever you’re ready.'); return; }
    void (async () => { const c = await ensureEntry('active'); if (c) void ask(c.id, { kind: 'opening' }); })();
  }, [state, ai, journal]); // eslint-disable-line react-hooks/exhaustive-deps

  function ensureEntry(status: 'active' | 'draft'): Promise<Conversation | null> {
    if (conv) return Promise.resolve(conv);
    if (!creating.current) creating.current = (async () => {
      if (!journal) { setError({ text: 'Set up a journal on Muse Web first.' }); return null; }
      const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: profile.timeZone }).format(new Date()));
      const mode: Mode = h < 12 ? 'morning' : h >= 18 ? 'evening' : 'open';
      const localDate = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= today ? params.date : today;
      try {
        const c = await createConversation(supabase(), profile.id, { id: crypto.randomUUID(), journalId: journal.id, companion: ai?.enabled ? companion : null, mode, localDate, timeZone: profile.timeZone, status });
        putConversation(c); setConvId(c.id); return c;
      } catch (e) { setError({ text: e instanceof Error ? e.message : 'The entry could not start.' }); creating.current = null; return null; }
    })();
    return creating.current;
  }
  async function ask(id: string, pending: Pending) {
    setError(null); setStream(''); setNote('');
    try {
      const done = await aiStream<{ message: Record<string, string> }>(pending.kind === 'opening' ? { action: 'opening', conversationId: id, localDate: today, hour: new Date().getHours() } : { action: 'reply', conversationId: id, messageId: pending.messageId, localDate: today },
        (d) => setStream((s) => (s ?? '') + d));
      const m = done.message;
      setMessages((list) => [...list, { id: m.id!, conversationId: id, role: 'assistant', body: m.body ?? '', localDate: today, replyTo: m.reply_to ?? null, companionVersionId: m.companion_version_id ?? null, model: null, correctedAt: null, createdAt: m.created_at ?? new Date().toISOString() }]);
      const fresh = await refreshConversation(supabase(), profile.id, id); if (fresh) putConversation(fresh);
    } catch (e) {
      const code = e instanceof AiError ? e.code : 'failed';
      if (pending.kind === 'opening' && code !== 'duplicate') {
        // Never leave an empty entry behind (the web's rule): fall back to a blank page.
        const empty = await loadMessages(supabase(), profile.id, id).then((r) => !r.messages.length).catch(() => false);
        if (empty) { await deleteConversation(supabase(), profile.id, id).catch(() => undefined); dropConversation(id); setConvId(null); creating.current = null; }
        setNote(code === 'limit-daily' || code === 'limit-monthly' ? 'No greeting this time: the AI budget is used up. Start writing whenever you’re ready.' : 'Your companion couldn’t greet you just now. Start writing whenever you’re ready.');
        return;
      }
      setError({ text: e instanceof Error ? e.message : 'The reply couldn’t be finished.', retry: ['duplicate', 'not-entitled', 'limit-daily', 'limit-monthly', 'finished'].includes(code) ? undefined : pending });
      if (code === 'duplicate') setMessages((await loadMessages(supabase(), profile.id, id)).messages);
    } finally { setStream(null); void aiStatus().then(setAi); }
  }
  function typing(t: string) {
    setText(t);
    clearTimeout(draftTimer.current);
    if (conv) draftTimer.current = setTimeout(() => { void saveDraft(supabase(), profile.id, conv.id, t).catch(() => undefined); }, 700);
  }
  async function send(given?: string):Promise<boolean> {
    const words = (given ?? text).trim();
    if (!words || sending || stream !== null) return false;
    setSending(true); setError(null); tap();
    try {
      const c = await ensureEntry('active'); if (!c) return false;
      const m = await addMessage(supabase(), profile.id, { id: crypto.randomUUID(), conversationId: c.id, body: words, localDate: c.localDate });
      setMessages((list) => [...list, m]); setText(''); clearTimeout(draftTimer.current);
      void saveDraft(supabase(), profile.id, c.id, '').catch(() => undefined);
      setSending(false);
      const fresh=await refreshConversation(supabase(),profile.id,c.id).catch(()=>null);if(fresh)putConversation(fresh);
      if (aiOn && c.companionId) await ask(c.id, { kind: 'reply', messageId: m.id });
      return true;
    } catch { setError({ text: 'Not saved. Your words are still here; try again.' });return false; }
    finally { setSending(false); }
  }
  async function finish() {
    if (!conv) return;
    if (text.trim() && !await send()) return;
    // The web's rule: analyse when AI is on, auto-analysis is on and the entry isn't memory-off.
    const analyse = !!ai?.enabled && !!state?.prefs.analysisAuto && !conv.memoryOff;
    try {
      putConversation(await completeConversation(supabase(), profile.id, conv, analyse));
      if (analyse) void aiAction({ action: 'analysis', conversationId: conv.id }).catch(() => undefined).finally(() => void loadJournalCache(true));
    } catch (e) { setError({ text: e instanceof Error ? e.message : 'The entry could not finish.' }); }
  }
  async function chooseCompanion(c: Companion) {
    setSheet(null);
    if (conv) { try { await switchCompanion(conv, c); } catch (e) { setError({ text: e instanceof Error ? e.message : 'Not saved.' }); } }
    else setNextCompanionId(c.id);
  }

  if (!state) return <View style={{ flex: 1 }}><Atmosphere /><Loading /></View>;
  if (params.id !== 'new' && !conv && loaded) return <View style={{ flex: 1, paddingTop: insets.top }}><Atmosphere /><Empty icon="journal" title="This entry is gone" action={{ label: 'Back', onPress: goBack }} /></View>;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const unanswered = aiOn && stream === null && !!lastUser && messages[messages.length - 1]?.id === lastUser.id && open;
  return (
    <View style={{ flex: 1,paddingBottom:embedded?88:0 }}>
      {!embedded?<Atmosphere />:null}
      <View style={{ paddingTop: embedded?2:insets.top + 2, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 2, borderBottomWidth: 0.5, borderColor: theme.c.divider }}>
        <View style={{ transform: [{ rotate: '90deg' }] }}><IconButton icon="chevron" label="Back" color={theme.c.navText} onPress={goBack} /></View>
        <View style={{ flex: 1, paddingVertical: 4 }}>
          <Text variant="heading" numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 18 }}>{conv ? entryTitle(conv) : 'New entry'}</Text>
          <Text variant="meta" tone="muted" numberOfLines={1}>{longDate(conv?.localDate ?? today)}{journal && activeJournals(state).length > 1 ? ` · ${journal.name}` : ''}</Text>
        </View>
        {companion ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Companion: ${companion.name}. Change`} onPress={() => open && setSheet('companion')} hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: radius.pill, backgroundColor: withAlpha(theme.c.primary, 0.12), maxWidth: 140 }}>
            <Icon name="sparkle" size={11} color={theme.c.navText} />
            <Text variant="meta" color={theme.c.navText} numberOfLines={1}>{short(companion)}</Text>
          </Pressable>
        ) : null}
        {conv ? <IconButton icon="info" label="Entry details" onPress={() => setSheet('details')} /> : null}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingVertical: 12, gap: 10 }}
          keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          {conv?.summary && !open ? <View style={{ padding: 12, borderRadius: radius.md, backgroundColor: withAlpha(theme.c.secondary, 0.08), gap: 4 }}><Text variant="eyebrow" tone="muted">Summary</Text><Text variant="quote">{conv.summary}</Text></View> : null}
          {!loaded ? <Loading /> : null}
          {messages.map((m) => <Bubble key={m.id} mine={m.role === 'user'} body={m.body} />)}
          {stream !== null ? <Bubble mine={false} body={stream || '…'} live /> : null}
          {loaded && !messages.length && stream === null ? <Text variant="quote" tone="muted" center style={{ marginTop: 30 }}>{aiOn ? `${short(companion)} is listening.` : 'This page is just for you.'}</Text> : null}
          {note ? <Text variant="meta" tone="muted" center>{note}</Text> : null}
          {error ? (
            <View style={{ gap: 6, alignItems: 'center' }}>
              <Text variant="meta" tone="urgency" center>{error.text}</Text>
              {error.retry && conv ? <Button compact kind="secondary" label="Try again" onPress={() => void ask(conv.id, error.retry!)} /> : null}
            </View>
          ) : null}
          {unanswered && !error ? <Button compact kind="ghost" label={`Ask ${short(companion)} to reply`} onPress={() => conv && lastUser && void ask(conv.id, { kind: 'reply', messageId: lastUser.id })} /> : null}
        </ScrollView>
        {open ? (
          <View style={{ paddingHorizontal: 10, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8), borderTopWidth: 0.5, borderColor: theme.c.divider, backgroundColor: theme.c.surfaceRaised, gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <TextInput value={text} onChangeText={typing} placeholder={messages.length ? 'Keep going…' : 'Write freely…'} placeholderTextColor={withAlpha(theme.c.cardMuted, 0.8)} multiline
                selectionColor={theme.c.focus} accessibilityLabel="Your words"
                style={{ flex: 1, maxHeight: 160, minHeight: 40, fontFamily: fonts.ui, fontSize: 16, lineHeight: 22, color: theme.c.cardInk, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 9, borderRadius: 20, backgroundColor: withAlpha(theme.c.cardInk, 0.06) }} />
              <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!text.trim() || sending || stream !== null} onPress={() => void send()}
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: text.trim() ? theme.c.action : withAlpha(theme.c.cardMuted, 0.2) }}>
                <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="arrow" size={20} color={text.trim() ? theme.c.onAccent : theme.c.cardMuted} strokeWidth={2.2} /></View>
              </Pressable>
            </View>
            {conv ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="meta" color={theme.c.cardMuted}>{stream !== null ? `${short(companion)} is writing…` : sending ? 'Saving…' : 'Saved as you go'}</Text>
                <Button compact kind="ghost" label="Finish entry" onPress={finish} disabled={sending||stream !== null} />
              </View>
            ) : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
      <Sheet visible={sheet === 'companion'} title="Companion" onClose={() => setSheet(null)}>
        {activeCompanions(state).map((c, i) => (
          <View key={c.id}>{i ? <Divider /> : null}
            <Row title={c.name} detail={c.description || undefined} trailing={c.id === companion?.id ? <Icon name="check" size={18} /> : null} onPress={() => void chooseCompanion(c)} />
          </View>
        ))}
        <Text variant="meta" tone="muted">A different companion answers from now on; earlier replies keep their voice.</Text>
      </Sheet>
      {conv ? <DetailsSheet visible={sheet === 'details'} conv={conv} onClose={() => setSheet(null)} onError={(t) => setError({ text: t })} /> : null}
    </View>
  );
}

function Bubble({ mine, body, live }: { mine: boolean; body: string; live?: boolean }) {
  const { theme } = useTheme();
  return (
    <View accessibilityLiveRegion={live ? 'polite' : undefined}
      style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18, borderBottomRightRadius: mine ? 6 : 18, borderBottomLeftRadius: mine ? 18 : 6,
        backgroundColor: mine ? withAlpha(theme.c.primary, theme.dark ? 0.22 : 0.14) : theme.c.surface, borderWidth: mine ? 0 : 0.5, borderColor: theme.c.border }}>
      <Text variant={mine ? 'body' : 'reading'} color={mine ? theme.c.text : theme.c.cardInk} selectable style={{ fontSize: 16, lineHeight: 23 }}>{body}</Text>
    </View>
  );
}

/** Summary, tags (add/remove by kind with the web's tag rules), favorite, delete. */
function DetailsSheet({ visible, conv, onClose, onError }: { visible: boolean; conv: Conversation; onClose: () => void; onError: (t: string) => void }) {
  const profile = useProfile();
  const { state } = useJournal();
  const [kind, setKind] = useState<TagKind>('custom');
  const [name, setName] = useState('');
  if (!state) return null;
  const tags = tagsFor(state, conv.id);
  const run = (p: Promise<unknown>) => void p.catch((e) => onError(e instanceof Error ? e.message : 'Not saved.'));
  const add = () => { if (name.trim()) { run(tagEntry(conv.id, kind, name)); setName(''); } };
  return (
    <Sheet visible={visible} title="Entry details" onClose={onClose}>
      {conv.summary ? <Section title="Summary"><Text variant="quote">{conv.summary}</Text></Section> : <Text variant="meta" tone="muted">{conv.analysisStatus === 'pending' ? 'The summary is on its way.' : 'A summary appears after the entry is finished and analysed.'}</Text>}
      <Section title="Tags">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {tags.map((t) => <Chip key={t.id} label={`${tagLabel(t)}${t.source === 'ai' ? ' ✦' : ''}  ×`} onPress={() => run(untagEntry(conv.id, t))} />)}
          {!tags.length ? <Text variant="meta" tone="muted">No tags yet.</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tagKinds.map((k) => <Chip key={k} label={tagKindSingular[k]} selected={kind === k} onPress={() => setKind(k)} />)}</View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Field placeholder={kind === 'custom' ? '#tag' : `Add a ${tagKindSingular[kind].toLowerCase()}`} value={name} onChangeText={setName} maxLength={80} returnKeyType="done" onSubmitEditing={add} /></View>
          <IconButton icon="plus" filled label="Add tag" onPress={add} />
        </View>
        <Text variant="meta" tone="muted">✦ found by your companion’s analysis. Removing one keeps it from coming back.</Text>
      </Section>
      <Button kind="secondary" icon="favorite" label={conv.favorite ? 'Remove from favorites' : 'Add to favorites'} onPress={() => run(updateMeta(supabase(), profile.id, { ...conv, favorite: !conv.favorite }).then(putConversation))} />
      <Button kind="danger" icon="trash" label="Delete entry" onPress={() => Alert.alert('Delete this entry?', 'Its words, tags and highlights are deleted.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => run(deleteConversation(supabase(), profile.id, conv.id).then(() => { dropConversation(conv.id); onClose(); router.back(); })) }])} />
    </Sheet>
  );
}
