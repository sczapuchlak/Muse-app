import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import * as P from '@/lib/journal/persistence';
import type { JournalState } from '@/lib/journal/persistence';
import { companionIcons, companionPreset } from '@/lib/journal/presets';
import { formatUsd } from '@/lib/journal/pricing';
import type { AiStatus } from '@/lib/journal/ai-client';
import type { Companion, CompanionVersion } from '@/lib/journal/model';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { IconTile } from '@native/components/Icon';
import { Button, Field, Segmented } from '@native/components/Controls';
import { ChoiceMenu } from '@native/components/MusePrimitives';
import { useToday } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { putConversation, loadJournalCache } from './data';
import { aiAction, aiStatus, aiStream, AiError } from './ai';
import { J, blankCompanion, newId, useJournalStatus } from './JournalSettings';

type Words = Pick<Companion, 'name' | 'description' | 'icon' | 'tone' | 'instructions' | 'conversationPrefs' | 'openingStyle'>;
const words = (c: Words): Words => ({ name: c.name, description: c.description, icon: c.icon, tone: c.tone, instructions: c.instructions, conversationPrefs: c.conversationPrefs, openingStyle: c.openingStyle });
const same = (a: Words, b: Words) => JSON.stringify(words(a)) === JSON.stringify(words(b));
const storeKey = (id: string) => `muse.journal.studio.${id}`;
type Msg = { id: string; role: 'user' | 'assistant'; body: string };
type Side = { words: Words; label: string; text: string; error?: string };
type Compare = { message: string; a: Side; b: Side; busy: boolean };

/**
 * components/journal/CompanionStudio.tsx: edit a companion's personality (Instructions) and talk to it (Test
 * conversation) with the same model, rules and instruction layers as real journaling. Unsaved words are kept on the
 * device until saved or discarded. Tests never become entries unless you choose "Keep as journal entry".
 */
export function CompanionStudio({ state, companionId, onClose }: { state: JournalState; companionId: string; onClose: () => void }) {
  const { theme } = useTheme();
  const profile = useProfile();
  const s = useJournalStatus();
  const saved = useMemo(() => (companionId === 'new' ? null : state.companions.find((c) => c.id === companionId) ?? null), [companionId, state.companions]);
  const [base, setBase] = useState<Companion>(() => saved ?? blankCompanion(state.companions.length));
  const [d, setD] = useState<Words>(() => words(base));
  const [recovered, setRecovered] = useState<{ words: Words; at: string } | null>(null);
  const [pane, setPane] = useState<'edit' | 'test'>('edit');
  const [versions, setVersions] = useState<CompanionVersion[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState(false);
  const dirty = !same(d, base);
  const storeId = saved?.id ?? 'new';
  useEffect(() => { void AsyncStorage.getItem(storeKey(storeId)).then((raw) => { if (!raw) return; const r = JSON.parse(raw) as { words: Words; at: string }; if (!same(r.words, base)) setRecovered(r); }).catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (saved) void P.companionVersions(supabase(), profile.id, saved.id).then(setVersions).catch(() => undefined); }, [saved, profile.id, saved?.version]);
  useEffect(() => { void (dirty ? AsyncStorage.setItem(storeKey(storeId), JSON.stringify({ words: d, at: new Date().toISOString() })) : AsyncStorage.removeItem(storeKey(storeId))).catch(() => undefined); }, [d, dirty, storeId]);
  const set = (p: Partial<Words>) => setD((x) => ({ ...x, ...p }));
  async function save() {
    setError('');
    const out = await J.saveCompanion({ ...base, ...d, name: d.name.trim() || 'My companion' });
    if (out) { setBase(out); setD(words(out)); void AsyncStorage.multiRemove([storeKey(storeId), storeKey(out.id)]).catch(() => undefined); setNotice(`Saved as version ${out.version}. New conversations use it; past ones keep the words they had.`); }
    else setError('Not saved.');
  }
  function close() {
    if (!dirty) { onClose(); return; }
    Alert.alert('Leave without saving?', 'Your unsaved changes stay on this device and come back when you reopen the studio.', [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', onPress: onClose }]);
  }
  const preset = companionPreset(base.presetKey);
  const previous = versions.find((v) => v.version === base.version - 1);
  const chart = (t: number) => (theme.c as Record<string, string>)[`chart${t}`] ?? theme.c.primary;
  return (
    <Sheet visible title="Companion Studio" onClose={close} doneLabel={saved ? 'Save' : 'Create'} doneDisabled={(!dirty && !!saved) || s.saving || !d.instructions.trim()} onDone={() => void save()}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <IconTile name={d.icon} size={52} tone={d.tone} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="eyebrow" tone="muted">Companion studio{saved ? ` · version ${base.version}` : ''}{dirty ? ' · unsaved changes' : ''}</Text>
          <Text variant="display" numberOfLines={2}>{d.name || 'A new companion'}</Text>
        </View>
      </View>
      <Text variant="meta" tone="muted">A little studio for shaping how your companion talks with you. Try it, change it, compare, and keep the one you enjoy.</Text>
      {recovered ? (
        <View style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: withAlpha(theme.c.primary, 0.12) }}>
          <Text variant="meta">You have unsaved changes from {new Date(recovered.at).toLocaleString()}.</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}><Button compact label="Bring them back" onPress={() => { setD(recovered.words); setRecovered(null); }} /><Button compact kind="ghost" label="Discard" onPress={() => { setRecovered(null); void AsyncStorage.removeItem(storeKey(storeId)); }} /></View>
        </View>
      ) : null}
      {notice ? <Text variant="meta" tone="muted" accessibilityLiveRegion="polite">{notice}</Text> : null}
      {error || s.error ? <Text variant="meta" color={theme.c.moodRed}>{error || s.error}</Text> : null}
      {dirty ? <Button compact kind="ghost" label="Discard changes" onPress={() => Alert.alert('Discard your unsaved changes?', undefined, [{ text: 'Keep', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => setD(words(base)) }])} style={{ alignSelf: 'flex-start' }} /> : null}
      <Segmented value={pane} onChange={setPane} options={[{ value: 'edit', label: 'Instructions' }, { value: 'test', label: 'Test conversation' }]} />
      {pane === 'edit' ? (
        <View style={{ gap: 10 }}>
          <Field label="Name" value={d.name} maxLength={80} onChangeText={(v) => set({ name: v })} placeholder="The Night Owl" />
          <Field label="Description" value={d.description} maxLength={600} onChangeText={(v) => set({ description: v })} placeholder="Wry, curious, never in a hurry" />
          <View style={{ gap: 4 }}>
            <Text variant="meta" tone="muted">Icon</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{companionIcons.map((i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={i} accessibilityState={{ selected: d.icon === i }} onPress={() => set({ icon: i })} style={{ padding: 3, borderRadius: 12, borderWidth: 2, borderColor: d.icon === i ? theme.c.selectedBorder : 'transparent' }}><IconTile name={i} size={30} tone={d.tone} /></Pressable>)}</View>
          </View>
          <View style={{ gap: 4 }}>
            <Text variant="meta" tone="muted">Colour</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>{([1, 2, 3, 4, 5, 6, 7, 8] as const).map((t) => <Pressable key={t} accessibilityRole="button" accessibilityLabel={`Colour ${t}`} accessibilityState={{ selected: d.tone === t }} onPress={() => set({ tone: t })} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: chart(t), borderWidth: d.tone === t ? 3 : 1, borderColor: d.tone === t ? theme.c.text : 'rgba(0,0,0,.1)' }} />)}</View>
          </View>
          <Field multiline label="Personality" value={d.instructions} onChangeText={(v) => set({ instructions: v })} maxLength={40000} placeholder="Paste or write the personality in your own words: tone, how direct to be, humour, questions versus advice, what to avoid…" style={{ minHeight: 240 }} />
          <Text variant="meta" tone="muted">{d.instructions.length.toLocaleString()} characters. Write as much as you like (up to 40,000).</Text>
          <Field multiline label="Conversation preferences" value={d.conversationPrefs} onChangeText={(v) => set({ conversationPrefs: v })} placeholder="Short replies. One question at a time. Push back when I’m being unfair to myself." />
          <Field multiline label="How it opens a conversation" value={d.openingStyle} onChangeText={(v) => set({ openingStyle: v })} placeholder="Pick up something from yesterday if it’s natural; otherwise ask what’s on my mind." />
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {preset ? <Button compact kind="ghost" label="Restore original instructions" onPress={() => set({ name: preset.name, description: preset.description, instructions: preset.instructions, conversationPrefs: preset.conversationPrefs, openingStyle: preset.openingStyle })} /> : null}
            {previous ? <Button compact kind="ghost" label={`Restore previous version (${previous.version})`} onPress={() => set({ name: previous.name, description: previous.description, instructions: previous.instructions, conversationPrefs: previous.conversationPrefs, openingStyle: previous.openingStyle })} /> : null}
          </View>
          {versions.length > 1 ? <>
            <Pressable onPress={() => setHistory(!history)}><Text variant="label" tone="link">{history ? '▾' : '▸'} Version history ({versions.length})</Text></Pressable>
            {history ? <>
              {versions.map((v) => (
                <View key={v.id} style={{ gap: 3, paddingVertical: 6, borderTopWidth: 1, borderTopColor: theme.c.border }}>
                  <Text variant="label"><Text style={{ fontFamily: fonts.uiBold }}>Version {v.version}</Text> · {new Date(v.savedAt).toLocaleString()}{v.version === base.version ? ' · current' : ''}</Text>
                  <Text variant="meta" tone="muted">{v.instructions.slice(0, 180)}{v.instructions.length > 180 ? '…' : ''}</Text>
                  {v.version !== base.version ? <Text variant="label" tone="link" onPress={() => set({ name: v.name, description: v.description, instructions: v.instructions, conversationPrefs: v.conversationPrefs, openingStyle: v.openingStyle })}>Use these words</Text> : null}
                </View>
              ))}
              <Text variant="meta" tone="muted">Using older words loads them into the editor; Save makes them a new version. Nothing is ever deleted from this history.</Text>
            </> : null}
          </> : null}
        </View>
      ) : <Playground state={state} draft={d} saved={saved ? words(base) : null} companion={saved} onKeep={(w) => { setD(w); setPane('edit'); }} />}
    </Sheet>
  );
}

function Playground({ state, draft, saved, companion, onKeep }: { state: JournalState; draft: Words; saved: Words | null; companion: Companion | null; onKeep: (w: Words) => void }) {
  const { theme } = useTheme();
  const ink = useInk();
  const today = useToday();
  const profile = useProfile();
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [journalId, setJournalId] = useState<string>(companion?.preferredJournalId ?? state.journals.find((x) => x.defaultCompanionId === companion?.id)?.id ?? '');
  const [useContext, setUseContext] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [stream, setStream] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [compare, setCompare] = useState<Compare | null>(null);
  const [kept, setKept] = useState<string | null>(null);
  const session = useRef(newId());
  const busy = stream !== null || !!compare?.busy;
  const refreshAi = () => void aiStatus().then(setAi);
  useEffect(refreshAi, []);
  const body = (w: Words, history: { role: 'user' | 'assistant'; body: string }[]) => ({ action: 'test', requestKey: newId(), companion: { name: w.name, instructions: w.instructions, conversationPrefs: w.conversationPrefs, openingStyle: w.openingStyle }, journalId: journalId || null, useContext: useContext && !!journalId, messages: history, localDate: today });
  async function send() {
    const msg = text.trim(); if (!msg || busy) return;
    const history = [...messages.map((m) => ({ role: m.role, body: m.body })), { role: 'user' as const, body: msg }];
    setMessages((l) => [...l, { id: newId(), role: 'user', body: msg }]); setText(''); setError(''); setStream('');
    try { const out = await aiStream<{ text: string }>(body(draft, history), (x) => setStream((y) => (y ?? '') + x)); setMessages((l) => [...l, { id: newId(), role: 'assistant', body: out.text }]); }
    catch (e) { setError(e instanceof AiError ? e.message : 'No reply this time. Your instructions are untouched.'); setText(msg); setMessages((l) => l.slice(0, -1)); }
    finally { setStream(null); refreshAi(); }
  }
  async function runCompare(message: string, a: Words, b: Words) {
    const history = [...messages.map((m) => ({ role: m.role, body: m.body })), { role: 'user' as const, body: message }];
    setCompare({ message, a: { words: a, label: saved && same(a, saved) ? 'Version A — Current personality' : 'Version A', text: '' }, b: { words: b, label: 'Version B — Revised personality', text: '' }, busy: true }); setError('');
    const one = async (side: 'a' | 'b', w: Words) => {
      try { const out = await aiStream<{ text: string }>(body(w, history), (x) => setCompare((c) => (c ? { ...c, [side]: { ...c[side], text: c[side].text + x } } : c))); setCompare((c) => (c ? { ...c, [side]: { ...c[side], text: out.text } } : c)); }
      catch (e) { setCompare((c) => (c ? { ...c, [side]: { ...c[side], error: e instanceof Error ? e.message : 'No reply.' } } : c)); }
    };
    await one('a', a); await one('b', b);
    setCompare((c) => (c ? { ...c, busy: false } : c)); refreshAi();
  }
  function keep() {
    const target = journalId || state.journals[0]?.id; if (!target || !messages.length) return;
    const name = state.journals.find((x) => x.id === target)?.name ?? 'your journal';
    const doKeep = async () => {
      try {
        const c = await P.keepTest(supabase(), { key: session.current, journalId: target, companionId: companion?.id ?? null, companionName: draft.name || 'Companion', messages: messages.map((m) => ({ role: m.role, body: m.body })), localDate: today, timeZone: profile.timeZone });
        putConversation(c); setKept(c.id);
        if (ai?.enabled && state.prefs.analysisAuto) void aiAction({ action: 'analysis', conversationId: c.id }).catch(() => undefined).finally(() => void loadJournalCache(true));
      } catch (e) { setError(e instanceof Error ? e.message : 'Not kept.'); }
    };
    Alert.alert('Keep this test as a journal entry?', `It’s copied once into ${name} as a finished entry. The test itself stays separate.`, [{ text: 'Not now', style: 'cancel' }, { text: 'Keep as entry', onPress: () => void doKeep() }]);
  }
  const reset = () => { setMessages([]); setCompare(null); setError(''); setKept(null); session.current = newId(); };
  const canCompare = !!saved && !same(draft, saved);
  const usage = ai?.allowance;
  const bubble = (m: Msg, live?: boolean) => (
    <View key={m.id} accessibilityLiveRegion={live ? 'polite' : undefined} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18, borderBottomRightRadius: m.role === 'user' ? 6 : 18, borderBottomLeftRadius: m.role === 'user' ? 18 : 6,
      backgroundColor: m.role === 'user' ? withAlpha(theme.c.primary, theme.dark ? 0.22 : 0.14) : theme.c.surface, borderWidth: m.role === 'user' ? 0 : 0.5, borderColor: theme.c.border }}>
      <Text variant={m.role === 'user' ? 'body' : 'reading'} color={m.role === 'user' ? theme.c.text : theme.c.cardInk} selectable style={{ fontSize: 15.5, lineHeight: 22 }}>{m.body}</Text>
    </View>
  );
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text variant="section" style={{ flex: 1 }}>Test conversation</Text>{usage ? <Text variant="meta" tone="muted">Today {formatUsd(usage.spentToday)} of {formatUsd(usage.dailyLimit)}</Text> : null}</View>
      {!ai ? <Text variant="meta" tone="muted">Checking AI…</Text> : !ai.enabled ? <Text variant="meta" tone="muted">{ai.entitled ? 'Journal AI isn’t set up yet, so the studio can’t reply. Your instructions still save.' : 'AI isn’t turned on for your account, so the studio can’t reply. You can still write and save instructions.'}</Text> : <>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <ChoiceMenu label="Test in journal" value={journalId} options={[{ id: '', label: 'No journal' }, ...state.journals.map((x) => ({ id: x.id, label: x.name }))]} onSelect={(id) => { setJournalId(id); if (!id) setUseContext(false); }} style={{ flex: 1 }} />
          <Text variant="meta" tone="muted">Journal context</Text>
          <Switch value={useContext} disabled={!journalId} onValueChange={setUseContext} trackColor={{ true: theme.c.selectedBorder }} accessibilityLabel="Test with my journal context" />
        </View>
        <Text variant="meta" tone="muted">{useContext ? 'This test can read the same memories and recent entries a real conversation in that journal would.' : 'This test doesn’t see any of your journal entries or memories.'} Test chats aren’t saved, don’t count as journaling, and don’t create memories or tags.</Text>
        <View style={{ gap: 8, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: ink.line, minHeight: 120 }}>
          {messages.length || stream !== null ? messages.map((m) => bubble(m)) : <Text variant="meta" tone="muted">Say something you might really say, like “Ugh, today was a lot.”</Text>}
          {stream !== null ? (stream ? bubble({ id: 's', role: 'assistant', body: stream }, true) : <Text variant="quote" tone="muted">{draft.name || 'Companion'} is thinking…</Text>) : null}
        </View>
        {error ? <Text variant="meta" color={theme.c.moodRed}>{error}</Text> : null}
        <Field multiline accessibilityLabel="Test message" value={text} onChangeText={setText} placeholder="Write a test message" />
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button compact kind="ghost" label="Reset test" disabled={busy || (!messages.length && !compare)} onPress={reset} />
          <Button compact kind="ghost" label="Compare responses" disabled={busy || !canCompare || !(text.trim() || messages.some((m) => m.role === 'user'))}
            onPress={() => { const msg = text.trim() || [...messages].reverse().find((m) => m.role === 'user')!.body; if (!text.trim()) setMessages((l) => l.slice(0, l.map((m) => m.role).lastIndexOf('user'))); void runCompare(msg, saved!, draft); setText(''); }} />
          {messages.length > 1 ? <Button compact kind="ghost" label="Keep as journal entry" disabled={busy} onPress={keep} /> : null}
          <View style={{ flex: 1 }} />
          <Button compact label={stream !== null ? 'Replying…' : 'Send'} disabled={busy || !text.trim()} onPress={() => void send()} />
        </View>
        {kept ? <Text variant="meta" tone="muted">Kept. <Text variant="meta" tone="link" onPress={() => router.push({ pathname: '/journal/[id]', params: { id: kept } })}>Open the entry</Text>.</Text> : null}
        {compare ? (
          <View style={{ gap: 8 }} accessibilityLiveRegion="polite">
            <Text variant="meta" tone="muted">Both versions answered “{compare.message.slice(0, 120)}{compare.message.length > 120 ? '…' : ''}” with the same conversation and settings. Replies vary even with identical words, so treat this as a feel, not a score.</Text>
            {(['a', 'b'] as const).map((side) => (
              <View key={side} style={{ gap: 6, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: side === 'b' ? theme.c.selectedBorder : ink.line }}>
                <Text variant="eyebrow" tone="muted">{compare[side].label}</Text>
                {compare[side].error ? <Text variant="meta" color={theme.c.moodRed}>{compare[side].error}</Text> : compare[side].text ? <Text variant="reading" style={{ fontSize: 15, lineHeight: 22 }}>{compare[side].text}</Text> : <Text variant="quote" tone="muted">{side === 'a' ? 'Version A' : 'Version B'} is thinking…</Text>}
                <Button compact kind="secondary" label={`Keep version ${side.toUpperCase()}`} disabled={compare.busy} onPress={() => { onKeep(compare[side].words); setCompare(null); }} style={{ alignSelf: 'flex-start' }} />
              </View>
            ))}
            <Button compact kind="ghost" label="Reset comparison" disabled={compare.busy} onPress={() => setCompare(null)} style={{ alignSelf: 'flex-start' }} />
            <Text variant="meta" tone="muted">Keeping a version puts its words in the editor. Press Save to make it the one you journal with.</Text>
          </View>
        ) : null}
      </>}
    </View>
  );
}
