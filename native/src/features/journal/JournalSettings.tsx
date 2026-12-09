import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import {GUIDE_EXAMPLES} from '@/lib/journal/guides';
import * as P from '@/lib/journal/persistence';
import type { JournalState } from '@/lib/journal/persistence';
import { entryTitle, isListed, memoryKindLabel, memoryKinds, memoryOverlap, normalizeMemory, tagKindLabel, tagKindSingular, tagLabel, type Companion, type Journal,type Guide, type Memory, type MemoryKind, type MemoryScope, type Preferences, type Tag, type TagKind } from '@/lib/journal/model';
import { companionPresets, covers, journalIcons, journalPresets, suggestedGlobalPreferences } from '@/lib/journal/presets';
import { formatUsd } from '@/lib/journal/pricing';
import type { AiStatus } from '@/lib/journal/ai-client';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { Button, Field, Segmented, tap } from '@native/components/Controls';
import {CssGradient} from '@native/components/CssGradient';
import { ChoiceMenu,MuseButton,mixColor } from '@native/components/MusePrimitives';
import { Divider } from '@native/components/Surfaces';
import { useProfile } from '@native/data/session';
import { useToday } from '@native/data/hooks';
import { supabase, webOrigin } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { Linking } from 'react-native';
import { currentProfile } from '@native/data/stores';
import { loadJournalCache, patchJournal, primaryJournal } from './data';
import { aiAction, aiStatus } from './ai';

// ── The web's useJournal actions (components/journal/useJournal.tsx), over the shared native journal cache ──
type Status = { saving: boolean; error: string };
let status: Status = { saving: false, error: '' };
const statusListeners = new Set<() => void>();
const setStatus = (s: Partial<Status>) => { status = { ...status, ...s }; statusListeners.forEach((l) => l()); };
export function useJournalStatus() {
  const [, force] = useState(0);
  useEffect(() => { const l = () => force((n) => n + 1); statusListeners.add(l); return () => { statusListeners.delete(l); }; }, []);
  return status;
}
async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
  setStatus({ saving: true, error: '' });
  try { const out = await work(); setStatus({ saving: false }); return out; }
  catch (e) { setStatus({ saving: false, error: e instanceof Error ? e.message : 'That didn’t save.' }); return undefined; }
}
const uid = () => currentProfile().id;
const c = () => supabase();
const rememberNotToSuggest = async (conversationId: string, body: string) => {
  const a = await P.loadAnalysis(c(), uid(), conversationId).catch(() => null);
  if (a) await P.dismissInAnalysis(c(), uid(), a, `memory:${normalizeMemory(body)}`).catch(() => undefined);
};
export const J = {
  savePrefs: (p: Preferences) => run(async () => { const saved = await P.savePreferences(c(), uid(), p); patchJournal((s) => ({ ...s, prefs: saved })); return saved; }),
  saveJournal: (j: Journal) => run(async () => { const saved = await P.saveJournal(c(), uid(), j); patchJournal((s) => ({ ...s, journals: s.journals.some((x) => x.id === saved.id) ? s.journals.map((x) => (x.id === saved.id ? saved : x)) : [...s.journals, saved] })); return saved; }),
  saveGuide: (g:Guide,isNew:boolean,newVersion=false) => run(async()=>{const saved=await P.saveGuide(c(),uid(),g,isNew,newVersion);patchJournal(s=>({...s,guides:[...s.guides.filter(x=>x.id!==saved.id),saved]}));return saved;}),
  deleteJournal: (id: string, moveTo: string | null, deleteEntries: boolean) => run(async () => { await P.deleteJournal(c(), id, moveTo, deleteEntries); await loadJournalCache(true); return true; }),
  saveCompanion: (x: Companion) => run(async () => { const saved = await P.saveCompanion(c(), uid(), x); patchJournal((s) => ({ ...s, companions: s.companions.some((y) => y.id === saved.id) ? s.companions.map((y) => (y.id === saved.id ? saved : y)) : [...s.companions, saved] })); return saved; }),
  deleteCompanion: (id: string) => run(async () => { await P.deleteCompanion(c(), uid(), id); patchJournal((s) => ({ ...s, companions: s.companions.filter((x) => x.id !== id), journals: s.journals.map((j) => (j.defaultCompanionId === id ? { ...j, defaultCompanionId: null } : j)) })); return true; }),
  addStarters: (s: JournalState, journals: string[], companions: string[]) => run(async () => { await P.addStarters(c(), uid(), journals, companions, { journals: s.journals, companions: s.companions }); await loadJournalCache(true); return true; }),
  setTagKind: (t: Tag, kind: TagKind) => run(async () => { const saved = await P.setTagKind(c(), uid(), t, kind); patchJournal((s) => ({ ...s, tags: s.tags.map((x) => (x.id === saved.id ? saved : x)) })); return saved; }),
  saveTag: (t: Tag) => run(async () => { const saved = await P.saveTag(c(), uid(), t); patchJournal((s) => ({ ...s, tags: s.tags.map((x) => (x.id === saved.id ? saved : x)) })); return saved; }),
  suppressTag: (id: string) => run(async () => { const saved = await P.suppressTag(c(), uid(), id); patchJournal((s) => ({ ...s, tags: s.tags.map((x) => (x.id === id ? saved : x)), entryTags: s.entryTags.filter((t) => t.tagId !== id), highlightTags: s.highlightTags.filter((t) => t.tagId !== id) })); return true; }),
  restoreTag: (id: string) => run(async () => { const saved = await P.restoreTag(c(), uid(), id); patchJournal((s) => ({ ...s, tags: s.tags.map((x) => (x.id === id ? saved : x)) })); return true; }),
  deleteTag: (id: string) => run(async () => { await P.deleteTag(c(), uid(), id); patchJournal((s) => ({ ...s, tags: s.tags.filter((t) => t.id !== id), entryTags: s.entryTags.filter((t) => t.tagId !== id), highlightTags: s.highlightTags.filter((t) => t.tagId !== id), corrections: s.corrections.filter((x) => x.toTagId !== id) })); return true; }),
  mergeTags: (from: string, into: string) => run(async () => { await P.mergeTags(c(), from, into); await loadJournalCache(true); return true; }),
  deleteCorrection: (id: string) => run(async () => { await P.deleteCorrection(c(), uid(), id); patchJournal((s) => ({ ...s, corrections: s.corrections.filter((x) => x.id !== id) })); return true; }),
  saveMemory: (s: JournalState, m: Memory) => run(async () => {
    const before = s.memories.find((x) => x.id === m.id);
    const saved = await P.saveMemory(c(), uid(), m);
    if (before && before.source === 'ai' && before.sourceConversationId && normalizeMemory(before.body) !== normalizeMemory(saved.body)) await rememberNotToSuggest(before.sourceConversationId, before.body);
    patchJournal((x) => ({ ...x, memories: [saved, ...x.memories.filter((y) => y.id !== saved.id)] })); return saved;
  }),
  deleteMemory: (id: string) => run(async () => { await P.deleteMemory(c(), uid(), id); patchJournal((s) => ({ ...s, memories: s.memories.filter((m) => m.id !== id) })); return true; }),
  dismissMemory: (m: Memory) => run(async () => { await P.deleteMemory(c(), uid(), m.id); if (m.sourceConversationId) await rememberNotToSuggest(m.sourceConversationId, m.body); patchJournal((s) => ({ ...s, memories: s.memories.filter((x) => x.id !== m.id) })); return true; }),
};

const scopeLabel: Record<MemoryScope, string> = { shared: 'Shares memory with your other journals', journal: 'Remembers only this journal', off: 'No memory' };
const shortScope = { shared: 'Shares memory', journal: 'Keeps memory to itself', off: 'No memory' } as const;
const allKinds: TagKind[] = ['custom', 'person', 'place', 'topic', 'mood', 'theme'];
const noun = (k: TagKind) => (k === 'custom' ? 'tag' : tagKindSingular[k].toLowerCase());
const formatShort = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
export const newId = () => crypto.randomUUID();

function Toggle({ value, onChange, label, detail }: { value: boolean; onChange: (v: boolean) => void; label: string; detail?: string }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
      <View style={{ flex: 1 }}><Text variant="body">{label}</Text>{detail ? <Text variant="meta" tone="muted">{detail}</Text> : null}</View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.c.selectedBorder }} accessibilityLabel={label} />
    </View>
  );
}
function Note({ children }: { children: React.ReactNode }) { return <Text variant="meta" tone="muted">{children}</Text>; }
function ErrorLine() { const s = useJournalStatus(); const { theme } = useTheme(); return s.error ? <Text variant="meta" color={theme.c.moodRed} accessibilityLiveRegion="assertive">{s.error}</Text> : null; }

type Tab = 'preferences' | 'tags' | 'memory' | 'privacy';
/** components/journal/JournalSettings.tsx: Preferences · Tags · Memory · Privacy & usage. */
export function JournalSettingsSheet({ visible, state, onClose }: { visible: boolean; state: JournalState | null; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('preferences');
  return (
    <Sheet visible={visible} title="Journal settings" onClose={onClose} doneLabel="Done" onDone={onClose}>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'preferences', label: 'Preferences' }, { value: 'tags', label: 'Tags' }, { value: 'memory', label: 'Memory' }, { value: 'privacy', label: 'Privacy' }]} />
      {!state ? <Note>Opening your journal…</Note> : tab === 'preferences' ? <PreferencesForm state={state} /> : tab === 'tags' ? <ManageTags state={state} /> : tab === 'memory' ? <MemoryStudio state={state} /> : <PrivacyAndUsage />}
    </Sheet>
  );
}

function PreferencesForm({ state }: { state: JournalState }) {
  const s = useJournalStatus();
  const [p, setP] = useState(state.prefs);
  const [saved, setSaved] = useState(false);
  const set = (x: Partial<Preferences>) => { setP({ ...p, ...x }); setSaved(false); };
  return (
    <View style={{ gap: 10 }}>
      <Field multiline label="How you’d like every companion to talk with you" value={p.globalInstructions} onChangeText={(v) => set({ globalInstructions: v })} placeholder={suggestedGlobalPreferences} style={{ minHeight: 170 }} />
      {!p.globalInstructions.trim() ? <Text variant="label" tone="link" onPress={() => set({ globalInstructions: suggestedGlobalPreferences })}>Start from these suggestions</Text> : null}
      <Note>These apply in every journal. A companion’s personality and a journal’s own instructions come after them, and the more specific one wins if they disagree. Muse’s privacy and safety rules always come first.</Note>
      <Toggle value={p.greetOnNew} onChange={(v) => set({ greetOnNew: v })} label="Start new entries with a greeting from my companion" />
      <Toggle value={p.analysisAuto} onChange={(v) => set({ analysisAuto: v })} label="Write a short analysis when I finish an entry" />
      <Toggle value={p.onThisDay} onChange={(v) => set({ onThisDay: v })} label="Offer “On this day” entries from earlier years on Today" />
      <Toggle value={p.showOnDaily} onChange={(v) => set({ showOnDaily: v })} label="Show a Journal card on the Daily Edit" />
      <View style={{ gap: 4 }}><Text variant="meta" tone="muted">Open Today in</Text>
        <ChoiceMenu label="Default journal" value={p.defaultJournalId ?? ''} options={[{ id: '', label: 'The first journal' }, ...state.journals.map((x) => ({ id: x.id, label: x.name }))]} onSelect={(id) => set({ defaultJournalId: id || null })} /></View>
      <ErrorLine />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'flex-end' }}>
        {saved ? <Text variant="meta" tone="muted" accessibilityLiveRegion="polite">Saved.</Text> : null}
        <Button compact label="Save preferences" disabled={s.saving} onPress={() => void J.savePrefs(p).then((out) => { if (out) { setP(out); setSaved(true); } })} />
      </View>
    </View>
  );
}

/** ManageTags: every tag by category with its use count, search, never-suggest list and remembered corrections. */
function ManageTags({ state }: { state: JournalState }) {
  const { theme } = useTheme();
  const ink = useInk();
  const [find, setFind] = useState('');
  const [open, setOpen] = useState<Tag | null>(null);
  const uses = useMemo(() => { const m = new Map<string, number>(); for (const t of state.entryTags) m.set(t.tagId, (m.get(t.tagId) ?? 0) + 1); return m; }, [state.entryTags]);
  const needle = find.trim().replace(/^#/, '').toLowerCase();
  const match = (t: Tag) => !needle || t.normalized.includes(needle) || t.aliases.some((a) => a.toLowerCase().includes(needle));
  const groups = allKinds.map((k) => ({ k, tags: state.tags.filter((t) => t.kind === k && !t.suppressed && match(t)).sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name)) })).filter((g) => g.tags.length);
  const hidden = state.tags.filter((t) => t.suppressed && match(t));
  const fixes = state.corrections.map((x) => ({ x, to: state.tags.find((t) => t.id === x.toTagId) })).filter((y) => y.to);
  return (
    <View style={{ gap: 10 }}>
      <Field placeholder="Find a tag, person or alias…" accessibilityLabel="Find a tag" value={find} onChangeText={setFind} clearButtonMode="while-editing" autoCapitalize="none" />
      {groups.length ? groups.map(({ k, tags }) => (
        <View key={k} style={{ gap: 2 }}>
          <Text variant="section">{tagKindLabel[k]} <Text variant="meta" tone="muted">{tags.length}</Text></Text>
          {tags.map((t) => (
            <Pressable key={t.id} accessibilityRole="button" onPress={() => { tap(); setOpen(t); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 4, borderRadius: 10, backgroundColor: pressed ? ink.fill : 'transparent' })}>
              <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: withAlpha(theme.c.primary, 0.14) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: theme.c.text }}>{tagLabel(t)}</Text></View>
              <Text numberOfLines={1} variant="meta" tone="muted" style={{ flex: 1 }}>{t.aliases.length ? `also ${t.aliases.join(', ')}` : ''}</Text>
              <Text variant="meta" tone="muted">{uses.get(t.id) ?? 0} {(uses.get(t.id) ?? 0) === 1 ? 'entry' : 'entries'}</Text>
              <Icon name="edit" size={14} color={theme.c.muted} />
            </Pressable>
          ))}
        </View>
      )) : <Note>{needle ? `No tag matches “${find.trim()}”.` : 'No tags yet.'}</Note>}
      {hidden.length ? (
        <View style={{ gap: 4 }}>
          <Text variant="section">Never suggested again <Text variant="meta" tone="muted">{hidden.length}</Text></Text>
          {hidden.map((t) => <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}><Text variant="label" style={{ flex: 1 }}>{tagLabel(t)} <Text variant="meta" tone="muted">{tagKindSingular[t.kind]}</Text></Text><Text variant="label" tone="link" onPress={() => void J.restoreTag(t.id)}>Allow again</Text></View>)}
        </View>
      ) : null}
      {fixes.length ? (
        <View style={{ gap: 4 }}>
          <Text variant="section">Corrections Muse remembers <Text variant="meta" tone="muted">{fixes.length}</Text></Text>
          <Note>From entries where you replaced a wrong tag. Future analyses treat them as hints, only when the context clearly means the same {fixes.every((f) => f.x.kind === 'person') ? 'person' : 'thing'}.</Note>
          {fixes.map(({ x, to }) => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}><Text variant="body" style={{ flex: 1 }}>“{x.fromName}” was <Text style={{ fontFamily: fonts.uiBold }}>{to!.name}</Text>{x.times > 1 ? ` · ${x.times}×` : ''}</Text><Pressable accessibilityLabel={`Forget the correction from ${x.fromName}`} hitSlop={8} onPress={() => void J.deleteCorrection(x.id)}><Icon name="close" size={14} color={theme.c.muted} /></Pressable></View>)}
        </View>
      ) : null}
      {open ? <TagDialog state={state} tag={state.tags.find((t) => t.id === open.id) ?? open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

/** TagDialog: rename, aliases, category, merge into another (with a plain account of what moves) or delete. */
export function TagDialog({ state, tag, onClose }: { state: JournalState; tag: Tag; onClose: () => void }) {
  const s = useJournalStatus();
  const ink = useInk();
  const [name, setName] = useState(tag.name);
  const [aliases, setAliases] = useState(tag.aliases.join(', '));
  const [kind, setKind] = useState<TagKind>(tag.kind);
  const [into, setInto] = useState('');
  const [keepAlias, setKeepAlias] = useState(true);
  const [removing, setRemoving] = useState(false);
  const [suppress, setSuppress] = useState(true);
  const same = state.tags.filter((t) => t.kind === tag.kind && t.id !== tag.id && !t.suppressed);
  const entriesOf = (id: string) => new Set(state.entryTags.filter((x) => x.tagId === id).map((x) => x.conversationId));
  const mine = entriesOf(tag.id);
  const target = into ? state.tags.find((t) => t.id === into) : null;
  const both = target ? [...mine].filter((x) => entriesOf(target.id).has(x)).length : 0;
  async function save() {
    let t: Tag | undefined = tag;
    if (kind !== tag.kind) t = await J.setTagKind(tag, kind);
    if (t) t = await J.saveTag({ ...t, name, aliases: aliases.split(',').map((a) => a.trim()).filter(Boolean) });
    if (t) onClose();
  }
  async function merge() {
    if (!target) return;
    if (await J.mergeTags(tag.id, target.id)) {
      if (!keepAlias) await J.saveTag({ ...target, aliases: target.aliases.filter((a) => a.toLowerCase() !== tag.normalized) });
      onClose();
    }
  }
  return (
    <Sheet visible title={`${tagKindSingular[tag.kind]}: ${tagLabel(tag)}`} onClose={onClose} doneLabel="Save" doneDisabled={!name.trim() || s.saving} onDone={() => void save()}>
      <Note>On {mine.size} {mine.size === 1 ? 'entry' : 'entries'}. Changes here relabel the tag everywhere; your entries’ words never change.</Note>
      <Field label="Name" value={name} maxLength={80} onChangeText={setName} />
      <Field label="Also known as (comma-separated)" value={aliases} onChangeText={setAliases} placeholder={tag.kind === 'person' ? 'Sunshine, a nickname, a dictation slip you’ve confirmed' : 'Other names for this'} />
      <Note>Aliases help search and future suggestions find the same {noun(tag.kind)}. Add only names you’re sure of; Muse never guesses that two similar names are one {noun(tag.kind)}.</Note>
      <View style={{ gap: 4 }}><Text variant="meta" tone="muted">Category</Text><ChoiceMenu label="Category" value={kind} options={allKinds.map((k) => ({ id: k, label: tagKindLabel[k] }))} onSelect={setKind} /></View>
      <ErrorLine />
      {same.length ? (
        <View style={{ gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: ink.line }}>
          <Text variant="section">Merge into another {noun(tag.kind)}</Text>
          <Note>For two tags that are the same {noun(tag.kind)}, like a dictation slip. The one you choose is kept.</Note>
          <ChoiceMenu label="Merge into" value={into} options={[{ id: '', label: 'Choose…' }, ...same.map((t) => ({ id: t.id, label: `${tagLabel(t)} · ${entriesOf(t.id).size}` }))]} onSelect={setInto} />
          {target ? (
            <View style={{ gap: 6 }}>
              <Text variant="body"><Text style={{ fontFamily: fonts.uiBold }}>Merge “{tag.name}” into {target.name}?</Text> {mine.size - both} {mine.size - both === 1 ? 'entry moves' : 'entries move'} to {target.name}{both ? `; ${both} already had both, so ${both === 1 ? 'it keeps' : 'they keep'} one` : ''}. Highlights and corrections tagged “{tag.name}” move too. No entry is deleted or rewritten.</Text>
              <Toggle value={keepAlias} onChange={setKeepAlias} label={`Keep “${tag.name}” as an alias of ${target.name}, so future suggestions of it go to ${target.name}`} />
              <View style={{ flexDirection: 'row', gap: 6 }}><Button compact kind="secondary" label="Cancel" onPress={() => setInto('')} /><Button compact label="Merge" onPress={() => void merge()} /></View>
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={{ gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: ink.line }}>
        {!removing ? <Button compact kind="ghost" label={`Delete this ${noun(tag.kind)}…`} onPress={() => setRemoving(true)} style={{ alignSelf: 'flex-start' }} /> : (
          <View style={{ gap: 6 }}>
            <Text variant="body"><Text style={{ fontFamily: fonts.uiBold }}>Delete “{tag.name}”?</Text> It comes off {mine.size} {mine.size === 1 ? 'entry' : 'entries'}. The entries, their words and full-text search stay exactly as they are.</Text>
            <Toggle value={suppress} onChange={setSuppress} label={`Never suggest “${tag.name}” again (you can undo this in Manage Tags)`} />
            <View style={{ flexDirection: 'row', gap: 6 }}><Button compact kind="secondary" label="Keep it" onPress={() => setRemoving(false)} /><Button compact label="Delete tag" onPress={() => void (suppress ? J.suppressTag(tag.id) : J.deleteTag(tag.id)).then((ok) => { if (ok) onClose(); })} /></View>
          </View>
        )}
      </View>
    </Sheet>
  );
}

/** MemoryCard: one memory, pending or known: its words, category, where it applies, where it came from, actions. */
export function MemoryCard({ state, m,onOpenSource }: { state: JournalState; m: Memory;onOpenSource?:(id:string)=>void }) {
  const { theme } = useTheme();
  const ink = useInk();
  const pending = m.status === 'suggested';
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(m.body);
  const [removing, setRemoving] = useState(false);
  const source = m.sourceConversationId ? state.conversations.find((x) => x.id === m.sourceConversationId) : null;
  const known = state.memories.filter((x) => x.status === 'confirmed' && x.id !== m.id);
  const same = pending ? known.find((x) => normalizeMemory(x.body) === normalizeMemory(m.body)) : undefined;
  const similar = pending && !same ? known.map((x) => ({ x, o: memoryOverlap(x.body, m.body) })).filter((r) => r.o >= 0.6).sort((a, b) => b.o - a.o)[0]?.x : undefined;
  const save = (p: Partial<Memory>) => J.saveMemory(state, { ...m, ...p });
  return (
    <CssGradient css={`linear-gradient(135deg,${withAlpha(pending?theme.c.warm:theme.c.primary,pending ? .07 : m.pinned ? .1 : 0)},transparent 60%),${mixColor(ink.text,.04,theme.c.surface)}`} style={{gap:8,paddingTop:12,paddingRight:14,paddingBottom:10,paddingLeft:16,borderTopLeftRadius:6,borderBottomLeftRadius:6,borderTopRightRadius:16,borderBottomRightRadius:16,borderWidth:1,borderStyle:pending?'dashed':'solid',borderColor:theme.c.border,overflow:'hidden'}}><View style={{position:'absolute',left:0,top:0,bottom:0,width:3,backgroundColor:pending?theme.c.warm:withAlpha(theme.c.primary,.55)}}/>
      {editing ? (
        <View style={{ gap: 6 }}>
          <Field multiline accessibilityLabel="Memory" value={text} maxLength={1000} autoFocus onChangeText={setText} />
          <View style={{ flexDirection: 'row', gap: 6 }}><Button compact kind="secondary" label="Cancel" onPress={() => { setText(m.body); setEditing(false); }} /><Button compact label="Save" disabled={!text.trim()} onPress={() => void save({ body: text.trim() }).then((ok) => ok && setEditing(false))} /></View>
        </View>
      ) : <View style={{flexDirection:'row',gap:6}}>{m.pinned?<Icon name="pin" size={13}/>:null}<Text style={{flex:1,fontFamily:fonts.reading,fontSize:16.64,lineHeight:24.96}}>{m.body}</Text></View>}
      <View style={{ flexDirection: 'row',flexWrap:'wrap', gap: 6 }}>
        <ChoiceMenu label="Category" value={m.kind} options={memoryKinds.map((k) => ({ id: k, label: memoryKindLabel[k] }))} onSelect={(id) => void save({ kind: id })} style={{maxWidth:'100%'}} />
        <ChoiceMenu label="Where it applies" value={m.journalId ?? ''} options={[{ id: '', label: 'Every shared journal' }, ...state.journals.map((x) => ({ id: x.id, label: `Only ${x.name}` }))]} onSelect={(id) => void save({ journalId: id || null })} style={{maxWidth:'100%'}} />
      </View>
      {source&&onOpenSource?<Pressable accessibilityRole="link" onPress={()=>onOpenSource(source.id)} style={{minHeight:44,justifyContent:'center'}}><Text variant="meta" tone="link" style={{textDecorationLine:'underline'}}>{m.source==='ai'?'Suggested from':'From'} “{entryTitle(source)}” · {formatShort(source.localDate)}</Text></Pressable>:<Note>{source ? `${m.source === 'ai' ? 'Suggested from' : 'From'} “${entryTitle(source)}” · ${formatShort(source.localDate)}` : m.source === 'ai' ? 'Suggested by AI' : 'Added by you'}</Note>}
      {same ? <Note>Muse already knows this, word for word.</Note> : null}
      {similar ? <Text variant="meta" tone="muted">Close to something Muse already knows: “{similar.body}”. <Text variant="meta" tone="link" onPress={() => void J.saveMemory(state, { ...similar, body: (editing ? text : m.body).trim() }).then((ok) => ok && J.deleteMemory(m.id))}>Replace it with this</Text></Text> : null}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {pending ? <>
          <MuseButton primary label="Remember" disabled={!!same} onPress={() => void save({ body: (editing ? text : m.body).trim(), status: 'confirmed' })} />
          {!editing ? <MuseButton label="Edit" onPress={() => setEditing(true)} /> : null}
          <MuseButton label="Dismiss" style={{backgroundColor:'transparent',borderColor:'transparent'}} onPress={() => void J.dismissMemory(m)} />
        </> : <>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: !!m.pinned }} accessibilityLabel={m.pinned ? 'Unpin' : 'Pin'} hitSlop={8} onPress={() => void save({ pinned: !m.pinned })}><Icon name="pin" size={16} color={m.pinned ? theme.c.selectedText : theme.c.muted} /></Pressable>
          {!editing ? <Text variant="label" tone="link" onPress={() => setEditing(true)}>Edit</Text> : null}
          {removing ? <Text variant="label">Forget this? <Text variant="label" tone="link" onPress={() => void J.deleteMemory(m.id)}>Forget</Text>  <Text variant="label" tone="link" onPress={() => setRemoving(false)}>Keep</Text></Text>
            : <Text variant="label" tone="link" onPress={() => setRemoving(true)}>Remove</Text>}
        </>}
      </View>
    </CssGradient>
  );
}

type Recall = { journalId: string; allowed: boolean; memories: string[]; recent: string[]; retrieved: { id: string; why: string[] }[]; entities: string[]; approxTokens: number };
/** Memory Studio: pending suggestions, what your companion knows (by category, pinned first), how memory works. */
function MemoryStudio({ state }: { state: JournalState }) {
  const [find, setFind] = useState('');
  const [kind, setKind] = useState<MemoryKind | ''>('');
  const [adding, setAdding] = useState('');
  const [addKind, setAddKind] = useState<MemoryKind>('fact');
  const [how, setHow] = useState(false);
  const needle = normalizeMemory(find);
  const match = (m: Memory) => (!needle || normalizeMemory(m.body).includes(needle)) && (!kind || m.kind === kind);
  const pending = state.memories.filter((m) => m.status === 'suggested' && match(m));
  const known = state.memories.filter((m) => m.status === 'confirmed');
  const groups = memoryKinds.map((k) => ({ k, items: known.filter((m) => m.kind === k && match(m)).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt.localeCompare(a.updatedAt)) })).filter((g) => g.items.length);
  return (
    <View style={{ gap: 10 }}>
      <Toggle value={state.prefs.memoryEnabled} onChange={(v) => void J.savePrefs({ ...state.prefs, memoryEnabled: v })} label="Let companions use my journal history and memories"
        detail={state.prefs.memoryEnabled ? 'On: conversations may draw on what’s below, recent entries and related older ones, within each journal’s setting.' : 'Off: no memories or past entries are used in any conversation. Nothing is deleted.'} />
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: how }} onPress={() => setHow(!how)}><Text variant="label" tone="link">{how ? '▾' : '▸'} How memory works</Text></Pressable>
      {how ? (
        <View style={{ gap: 4, paddingLeft: 8 }}>
          <Note><Text variant="meta" style={{ fontFamily: fonts.uiBold }}>Pending</Text> memories are only suggestions. Muse never uses one until you choose Remember.</Note>
          <Note><Text variant="meta" style={{ fontFamily: fonts.uiBold }}>Known</Text> memories are what you’ve approved or added. Your words are authoritative; new suggestions never change them.</Note>
          <Note><Text variant="meta" style={{ fontFamily: fonts.uiBold }}>Pinned</Text> memories come first when there’s room. Muse still sends only what fits, never everything.</Note>
          <Note><Text variant="meta" style={{ fontFamily: fonts.uiBold }}>Removing</Text> a memory means it’s no longer used anywhere. Dismissing a suggestion stops that entry proposing the same words again.</Note>
          <Note>Each journal decides what it shares: {state.journals.filter((x) => !x.archivedAt).map((x) => `${x.name} (${shortScope[x.memoryScope].toLowerCase()})`).join(', ')}. Change it in that journal’s settings.</Note>
        </View>
      ) : null}
      {state.memories.length > 6 ? (
        <View style={{ gap: 6 }}>
          <Field placeholder="Search what Muse knows…" accessibilityLabel="Search memories" value={find} onChangeText={setFind} clearButtonMode="while-editing" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{memoryKinds.filter((k) => state.memories.some((m) => m.kind === k)).map((k) => <Pill key={k} label={memoryKindLabel[k]} on={kind === k} onPress={() => setKind(kind === k ? '' : k)} />)}</View>
        </View>
      ) : null}
      <Text variant="section">What Muse wants to remember{pending.length ? `  ${pending.length}` : ''}</Text>
      {pending.length ? pending.map((m) => <MemoryCard key={m.id} state={state} m={m} />) : <Note>Nothing waiting. After an entry, any detail worth keeping shows up here for you to approve, edit or dismiss.</Note>}
      <Text variant="section">What your companion knows  <Text variant="meta" tone="muted">{known.length}</Text></Text>
      <Field accessibilityLabel="Add a memory" placeholder="Add something worth remembering, e.g. “Sun is my director”" value={adding} maxLength={1000} onChangeText={setAdding} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <ChoiceMenu label="Category" value={addKind} options={memoryKinds.map((k) => ({ id: k, label: memoryKindLabel[k] }))} onSelect={setAddKind} style={{ flex: 1 }} />
        <Button compact label="Add" disabled={!adding.trim()} onPress={() => void J.saveMemory(state, { id: newId(), body: adding.trim(), kind: addKind, pinned: false, status: 'confirmed', source: 'user', journalId: null, sourceConversationId: null, revision: 0, createdAt: '', updatedAt: '' }).then((ok) => ok && setAdding(''))} />
      </View>
      {groups.length ? groups.map(({ k, items }) => <View key={k} style={{ gap: 6 }}><Text variant="eyebrow" tone="muted">{memoryKindLabel[k]} {items.length}</Text>{items.map((m) => <MemoryCard key={m.id} state={state} m={m} />)}</View>)
        : <Note>{needle || kind ? 'No memory matches.' : 'Nothing yet. Approve a suggestion or add one yourself.'}</Note>}
      <RecallCheck state={state} />
      <ErrorLine />
    </View>
  );
}

function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  const ink = useInk();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }} style={{ height: 30, paddingHorizontal: 11, borderRadius: 99, justifyContent: 'center', borderWidth: 1, borderColor: on ? theme.c.selectedBorder : ink.line, backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.14) : ink.fill }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: on ? theme.c.selectedText : ink.text }}>{label}</Text></Pressable>;
}

/** "What would my companion recall?": the same selection a reply uses, read-only, no AI and no cost. */
function RecallCheck({ state }: { state: JournalState }) {
  const today = useToday();
  const journals = state.journals.filter((x) => !x.archivedAt);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [journalId, setJournalId] = useState(state.prefs.defaultJournalId ?? journals[0]?.id ?? '');
  const [out, setOut] = useState<Recall | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reason = (w: string) => (w === 'search' ? 'matching words' : `tagged ${w.slice(4)}`);
  async function check() {
    if (!text.trim()) return; setBusy(true); setError('');
    try { setOut(await aiAction<Recall>({ action: 'recall', text: text.trim(), journalId, localDate: today })); } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t work.'); } finally { setBusy(false); }
  }
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}><Text variant="label" tone="link">{open ? '▾' : '▸'} Check what your companion would recall</Text></Pressable>
      {open ? <>
        <Note>Type something you might say. Muse shows which memories and earlier entries it would bring into that conversation, and why. This doesn’t use AI and costs nothing.</Note>
        <Field accessibilityLabel="Something you might say" placeholder="e.g. “Guess who messaged me again? Jamie!”" value={text} maxLength={4000} onChangeText={setText} />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {journals.length > 1 ? <ChoiceMenu label="In journal" value={journalId} options={journals.map((x) => ({ id: x.id, label: x.name }))} onSelect={setJournalId} style={{ flex: 1 }} /> : <View style={{ flex: 1 }} />}
          <Button compact label={busy ? 'Checking…' : 'Check'} disabled={busy || !text.trim()} onPress={() => void check()} />
        </View>
        {error ? <Note>{error}</Note> : null}
        {out ? (!out.allowed ? <Note>Memory is off here, so nothing from your journal would be used.</Note> : (
          <View style={{ gap: 4 }}>
            <Note>{out.memories.length} known {out.memories.length === 1 ? 'memory' : 'memories'} · {out.recent.length} recent {out.recent.length === 1 ? 'entry' : 'entries'} (last 7 days) · about {out.approxTokens.toLocaleString()} tokens of context{out.entities.length ? ` · recognised ${out.entities.join(', ')}` : ''}</Note>
            {out.retrieved.length ? out.retrieved.map((r) => { const e = state.conversations.find((x) => x.id === r.id); return <Text key={r.id} variant="meta">{e ? `${entryTitle(e)} · ${formatShort(e.localDate)}` : 'An earlier entry'} — <Text variant="meta" tone="muted">{r.why.map(reason).join(' + ')}</Text></Text>; }) : <Note>No older entries would be brought in for this.</Note>}
          </View>
        )) : null}
      </> : null}
    </View>
  );
}

/** Privacy & usage: privacy, AI model and budget (editable), export and import. */
function PrivacyAndUsage() {
  const { theme } = useTheme();
  const ink = useInk();
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [monthly, setMonthly] = useState('10');
  const [warnAt, setWarnAt] = useState('7.5');
  const [daily, setDaily] = useState('2');
  const refresh = () => aiStatus().then((s) => { setAi(s); if (s.allowance) { setMonthly(String(s.allowance.monthlyLimit)); setWarnAt(String(s.allowance.warnAt)); setDaily(String(s.allowance.dailyLimit)); } });
  useEffect(() => { void refresh(); }, []);
  const a = ai?.allowance;
  async function saveBudget() { setError(''); try { await aiAction({ action: 'budget', monthly: Number(monthly), warnAt: Number(warnAt), daily: Number(daily) }); await refresh(); setEditing(false); } catch (e) { setError(e instanceof Error ? e.message : 'Not saved.'); } }
  const kinds: Record<string, string> = { reply: 'Replies', opening: 'Openings', analysis: 'Analyses', report: 'Weekly reflections', test: 'Studio tests' };
  return (
    <View style={{ gap: 8 }}>
      <Text variant="section">Your journal is private</Text>
      <Note>Entries, memories and photos belong to your account alone; other Muse accounts can’t see them. Entry photos are never sent to an AI. Photos you attach to a message go to your companion with that message only, never again on their own.</Note>
      <Text variant="section">AI</Text>
      {!ai ? <Note>Checking AI…</Note> : ai.enabled ? <>
        <Note>Replies come from OpenAI ({ai.provider === 'mock' ? 'local test stand-in' : ai.model}), called from Muse’s server. Each request sends the companion and journal instructions, your preferences, the current conversation and only the memories and entries chosen for it. OpenAI doesn’t train on API data by default and keeps abuse-monitoring logs for up to 30 days.</Note>
        {a ? (
          <View style={{ gap: 6, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: a.exhausted ? theme.c.moodRed : a.warning ? STATUS_WARN : ink.line, backgroundColor: ink.fill }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text variant="heading">{formatUsd(a.spentMonth)} of {formatUsd(a.monthlyLimit)} this month</Text><Text variant="meta" tone="muted">{a.requestsMonth} requests</Text></View>
            <View accessibilityRole="progressbar" accessibilityLabel="This month’s AI budget used" style={{ height: 6, borderRadius: 3, backgroundColor: withAlpha(theme.c.muted, 0.2), overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, (a.spentMonth / Math.max(0.01, a.monthlyLimit)) * 100)}%`, height: 6, backgroundColor: theme.c.primary }} />
              <View style={{ position: 'absolute', left: `${Math.min(100, (a.warnAt / Math.max(0.01, a.monthlyLimit)) * 100)}%`, top: 0, bottom: 0, width: 2, backgroundColor: STATUS_WARN }} />
            </View>
            {a.exhausted ? <Note>The budget is used up, so new AI requests are paused. Writing, History, search, tags and saved analyses all keep working.</Note> : a.warning ? <Note>You’ve passed the {formatUsd(a.warnAt)} warning.</Note> : null}
            <Text variant="meta">Today: {formatUsd(a.spentToday)} of {formatUsd(a.dailyLimit)}</Text>
            {Object.entries(a.byKind).filter(([, v]) => v.requests).map(([k, v]) => <Text key={k} variant="meta">{kinds[k] ?? k}: {v.requests} · {formatUsd(v.cost)}</Text>)}
          </View>
        ) : null}
        <Note>Costs are Muse’s estimate from token counts. Replies, openings, analyses, weekly reflections and Studio tests share this budget; each request reserves a generous estimate before it starts. These limits are Muse’s own (UTC day and month), not a billing cap at OpenAI, so set a budget alert in your OpenAI project too.</Note>
        {a ? (editing ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <View style={{ flex: 1 }}><Field label="Monthly budget ($)" keyboardType="decimal-pad" value={monthly} onChangeText={setMonthly} /></View>
              <View style={{ flex: 1 }}><Field label="Warn me at ($)" keyboardType="decimal-pad" value={warnAt} onChangeText={setWarnAt} /></View>
              <View style={{ flex: 1 }}><Field label="Daily guard ($)" keyboardType="decimal-pad" value={daily} onChangeText={setDaily} /></View>
            </View>
            <Note>Up to {formatUsd(a.ceiling)} a month. Changing this never buys credits; that only happens in your OpenAI account.</Note>
            {error ? <Text variant="meta" color={theme.c.moodRed}>{error}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 6 }}><Button compact kind="secondary" label="Cancel" onPress={() => setEditing(false)} /><Button compact label="Save budget" onPress={() => void saveBudget()} /></View>
          </View>
        ) : <Button compact kind="secondary" label="Change budget" onPress={() => setEditing(true)} style={{ alignSelf: 'flex-start' }} />) : null}
      </> : <Note>{ai.entitled ? 'AI is allowed for your account but not set up on this server yet.' : 'AI isn’t on for your account. Everything else in the journal works.'}</Note>}
      <Text variant="section">Export</Text>
      <Note>Everything you’ve written, with dates, journals, companions, titles, tags, summaries, bookmarks and memories. Export and import open Muse on the web, where the files are prepared and chosen.</Note>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Button compact kind="secondary" label="Readable (Markdown)" onPress={() => void Linking.openURL(`${webOrigin}/api/journal/export?format=md`)} />
        <Button compact label="Complete (JSON)" onPress={() => void Linking.openURL(`${webOrigin}/api/journal/export?format=json`)} />
      </View>
      <Text variant="section">Import journal history</Text>
      <Note>Bring in conversations from another journal, such as Rosebud, with their original dates and words. They join your History like any other entry.</Note>
      <Button compact kind="secondary" label="Import journal history…" onPress={() => void Linking.openURL(`${webOrigin}/journal?view=history`)} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}
const STATUS_WARN = '#ffa23d';

// ── Journals & companions (components/journal/JournalsView.tsx) ──
export const blankJournal = (position: number): Journal => ({ id: newId(), name: '', description: '', icon: 'journal', tone: 5, cover: 'dusk', defaultCompanionId: null, defaultGuideId: null, guided: false, instructions: '', morningInstructions: '', eveningInstructions: '', memoryScope: 'shared', presetKey: null, position, archivedAt: null, revision: 0, createdAt: '' });
export const blankCompanion = (position: number): Companion => ({ id: newId(), name: '', description: '', icon: 'sparkle', tone: 6, instructions: '', conversationPrefs: '', openingStyle: '', presetKey: null, preferredJournalId: null, version: 1, position, archivedAt: null, revision: 0, createdAt: '', updatedAt: '' });

/** Journals & companions: rows with their actions, starters you haven't added, archived journals. */
export function JournalManager({ visible, state, onClose, onStudio }: { visible: boolean; state: JournalState | null; onClose: () => void; onStudio: (id: string) => void }) {
  const ink = useInk();
  const [editing, setEditing] = useState<Journal | null>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [ideas, setIdeas] = useState(false);
  const [more, setMore] = useState(false);
  useEffect(() => { if (visible) void aiStatus().then(setAi); }, [visible]);
  if (!state) return null;
  const journals = state.journals.filter((x) => !x.archivedAt);
  const archived = state.journals.filter((x) => x.archivedAt);
  const companions = state.companions.filter((x) => !x.archivedAt);
  const primary = primaryJournal(state);
  const count = (id: string) => state.conversations.filter((x) => x.journalId === id && isListed(x)).length;
  const missingPresets = journalPresets.filter((p) => !state.journals.some((x) => x.presetKey === p.key));
  const missingCompanions = companionPresets.filter((p) => !state.companions.some((x) => x.presetKey === p.key));
  const journalMenu = (x: Journal) => Alert.alert(x.name, undefined, [
    ...(x.id !== primary?.id ? [{ text: 'Make this my main journal', onPress: () => void J.savePrefs({ ...state.prefs, defaultJournalId: x.id }) }] : []),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
  const companionMenu = (x: Companion) => Alert.alert(x.name, undefined, [
    ...(primary && x.id !== primary.defaultCompanionId ? [{ text: 'Make my default', onPress: () => void J.saveJournal({ ...primary, defaultCompanionId: x.id }) }] : []),
    { text: 'Duplicate', onPress: () => void J.saveCompanion({ ...x, id: newId(), name: `${x.name} copy`, presetKey: null, version: 1, position: state.companions.length, revision: 0, createdAt: '', updatedAt: '' }) },
    { text: 'Delete', style: 'destructive' as const, onPress: () => Alert.alert(`Delete ${x.name}?`, 'Entries keep the companion’s name.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void J.deleteCompanion(x.id) }]) },
    { text: 'Cancel', style: 'cancel' as const },
  ]);
  const row = (key: string, icon: string, tone: number, title: string, pill: string | null, line: string, action: React.ReactNode) => (
    <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
      <IconTile name={icon} size={34} tone={tone as never} />
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>{title}</Text>{pill ? <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 99, borderWidth: 1, borderColor: ink.line }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.5, color: ink.text }}>{pill}</Text></View> : null}</View>
        <Text variant="meta" tone="muted" numberOfLines={2}>{line}</Text>
      </View>
      {action}
    </View>
  );
  return (
    <Sheet visible={visible} title="Journals & companions" onClose={onClose} doneLabel="Done" onDone={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text variant="section" style={{ flex: 1 }}>Journals</Text><Button compact kind="secondary" icon="plus" label="New journal" onPress={() => setEditing(blankJournal(state.journals.length))} /></View>
      {journals.map((x, i) => <View key={x.id}>{i ? <Divider /> : null}{row(x.id, x.icon, x.tone, x.name, x.id === primary?.id ? 'Main' : null, `${count(x.id)} ${count(x.id) === 1 ? 'entry' : 'entries'} · ${scopeLabel[x.memoryScope]}${ai?.enabled && state.companions.find((y) => y.id === x.defaultCompanionId) ? ` · with ${state.companions.find((y) => y.id === x.defaultCompanionId)!.name}` : ''}`,
        <View style={{ flexDirection: 'row', gap: 2 }}><Button compact kind="ghost" label="Edit" onPress={() => setEditing(x)} /><Pressable accessibilityLabel={`${x.name} options`} hitSlop={6} onPress={() => journalMenu(x)} style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icon name="more" size={18} /></Pressable></View>)}</View>)}
      {missingPresets.length ? <>
        <Pressable onPress={() => setIdeas(!ideas)}><Text variant="label" tone="link">{ideas ? '▾' : '▸'} Ideas for another journal</Text></Pressable>
        {ideas ? missingPresets.map((p) => row(p.key, p.icon, p.tone, p.name, null, p.description, <Button compact kind="secondary" label="Add" onPress={() => void J.addStarters(state, [p.key], [])} />)) : null}
      </> : null}
      {archived.length ? <View style={{ gap: 4 }}><Text variant="eyebrow" tone="muted">Archived journals ({archived.length})</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{archived.map((x) => <Pill key={x.id} label={x.name} on={false} onPress={() => setEditing(x)} />)}</View></View> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}><Text variant="section" style={{ flex: 1 }}>Companions</Text><Button compact kind="secondary" icon="plus" label="New companion" onPress={() => onStudio('new')} /></View>
      {ai && !ai.enabled ? <Note>AI isn’t on for your account, so companions won’t reply yet. You can still shape them.</Note> : null}
      {companions.map((x, i) => <View key={x.id}>{i ? <Divider /> : null}{row(x.id, x.icon, x.tone, x.name, x.id === primary?.defaultCompanionId ? 'Default' : null, x.description || x.instructions.slice(0, 120),
        <View style={{ flexDirection: 'row', gap: 2 }}><Button compact kind="ghost" label="Customize" onPress={() => onStudio(x.id)} /><Pressable accessibilityLabel={`${x.name} options`} hitSlop={6} onPress={() => companionMenu(x)} style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icon name="more" size={18} /></Pressable></View>)}</View>)}
      {missingCompanions.length ? <>
        <Pressable onPress={() => setMore(!more)}><Text variant="label" tone="link">{more ? '▾' : '▸'} More starter companions</Text></Pressable>
        {more ? missingCompanions.map((p) => row(p.key, p.icon, p.tone, p.name, null, p.description, <Button compact kind="secondary" label="Add" onPress={() => void J.addStarters(state, [], [p.key])} />)) : null}
      </> : null}
      <ErrorLine />
      {editing ? <JournalEditor state={state} journal={editing} onClose={() => setEditing(null)} /> : null}
    </Sheet>
  );
}

/** JournalEditor: name, purpose, icon, colour, cover, default companion, memory scope, instructions, archive/delete. */
export function JournalEditor({ state, journal, onClose }: { state: JournalState; journal: Journal; onClose: () => void }) {
  const { theme } = useTheme();
  const s = useJournalStatus();
  const [d, setD] = useState(journal);
  const [deleting, setDeleting] = useState(false);
  const [moveTo, setMoveTo] = useState('');
  const [times, setTimes] = useState(false);
  const set = (p: Partial<Journal>) => setD((x) => ({ ...x, ...p }));
  const others = state.journals.filter((x) => x.id !== journal.id);
  const entries = state.conversations.filter((x) => x.journalId === journal.id).length;
  const originalGuide=state.guides.find(g=>g.id===journal.defaultGuideId)??null;
  const [guide,setGuide]=useState<Guide>(()=>originalGuide??{id:newId(),name:journal.name,description:'',icon:'',intro:'',mode:'steps',companion:false,questions:[{id:newId(),text:'',optional:false}],version:1,archivedAt:null,revision:1,createdAt:''});
  const setG=(p:Partial<Guide>)=>setGuide(g=>({...g,...p}));
  const save = async () => {
    let next=d;
    if(d.guided||guide.questions.some(q=>q.text.trim())){const before=state.guides.find(g=>g.id===guide.id),changed=!!before&&JSON.stringify([before.questions,before.intro,before.mode,before.companion])!==JSON.stringify([guide.questions.filter(q=>q.text.trim()),guide.intro,guide.mode,guide.companion]);const saved=await J.saveGuide({...guide,name:d.name},!before,changed);if(!saved)return;setGuide(saved);next={...d,defaultGuideId:saved.id};}
    if(await J.saveJournal(next))onClose();
  };
  const chart = (t: number) => (theme.c as Record<string, string>)[`chart${t}`] ?? theme.c.primary;
  return (
    <Sheet visible title={journal.revision ? `Edit ${journal.name}` : 'New journal'} onClose={onClose} doneLabel="Save" doneDisabled={!d.name.trim() || s.saving || d.guided&&!guide.questions.some(q=>q.text.trim())} onDone={() => void save()}>
      <Field label="Name" value={d.name} maxLength={80} onChangeText={(v) => set({ name: v })} placeholder="Spanish practice" autoFocus={!journal.revision} />
      <Field multiline label="What it’s for" value={d.description} maxLength={600} onChangeText={(v) => set({ description: v })} placeholder="Practising conversational Spanish about my day" />
      <View style={{ gap: 4 }}>
        <Text variant="meta" tone="muted">Icon</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{journalIcons.map((i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={i} accessibilityState={{ selected: d.icon === i }} onPress={() => set({ icon: i })} style={{ padding: 3, borderRadius: 12, borderWidth: 2, borderColor: d.icon === i ? theme.c.selectedBorder : 'transparent' }}><IconTile name={i} size={30} tone={d.tone} /></Pressable>)}</View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
        <View style={{ gap: 4, flex: 1 }}>
          <Text variant="meta" tone="muted">Colour</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{([1, 2, 3, 4, 5, 6, 7, 8] as const).map((t) => <Pressable key={t} accessibilityRole="button" accessibilityLabel={`Colour ${t}`} accessibilityState={{ selected: d.tone === t }} onPress={() => set({ tone: t })} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: chart(t), borderWidth: d.tone === t ? 3 : 1, borderColor: d.tone === t ? theme.c.text : 'rgba(0,0,0,.1)' }} />)}</View>
        </View>
        <View style={{ gap: 4, width: 130 }}><Text variant="meta" tone="muted">Cover</Text><ChoiceMenu label="Cover" value={d.cover} options={covers.map((x) => ({ id: x.id, label: x.label }))} onSelect={(id) => set({ cover: id })} /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <View style={{ flex: 1, gap: 4 }}><Text variant="meta" tone="muted">Default companion</Text><ChoiceMenu label="Default companion" value={d.defaultCompanionId ?? ''} options={[{ id: '', label: 'None' }, ...state.companions.map((x) => ({ id: x.id, label: x.name }))]} onSelect={(id) => set({ defaultCompanionId: id || null })} /></View>
        <View style={{ flex: 1, gap: 4 }}><Text variant="meta" tone="muted">Memory</Text><ChoiceMenu label="Memory" value={d.memoryScope} options={(['shared', 'journal', 'off'] as MemoryScope[]).map((m) => ({ id: m, label: scopeLabel[m] }))} onSelect={(id) => set({ memoryScope: id })} /></View>
      </View>
      <Note>“Remembers only this journal” keeps, say, a work journal from bringing in personal context, and keeps its entries out of your other journals’ conversations.</Note>
      <Field multiline label="Instructions for this journal (optional)" value={d.instructions} onChangeText={(v) => set({ instructions: v })} placeholder="Reply in Spanish, gently correct my grammar at the end of each reply." style={{ minHeight: 96 }} />
      <Pressable onPress={() => setTimes(!times)}><Text variant="label" tone="link">{times ? '▾' : '▸'} Morning and evening conversations</Text></Pressable>
      {times ? <>
        <Field multiline label="Morning intention, in this journal" value={d.morningInstructions} onChangeText={(v) => set({ morningInstructions: v })} placeholder="Ask what one thing would make today feel good." />
        <Field multiline label="Evening reflection, in this journal" value={d.eveningInstructions} onChangeText={(v) => set({ eveningInstructions: v })} placeholder="Ask about one conversation from today worth unpacking." />
      </> : null}
      <Toggle value={d.guided} onChange={v=>set({guided:v})} label="Use guided prompts" detail="New entries in this journal start with your questions, one at a time or all together. Your companion stays the same." />
      {d.guided?<View style={{gap:12}}>
        {!guide.questions.some(q=>q.text.trim())?<View style={{gap:6}}><Text variant="meta" tone="muted">Start from an example</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{GUIDE_EXAMPLES.map(example=><Pressable key={example.key} accessibilityRole="button" accessibilityLabel={example.key} onPress={()=>{const value=example.make();setG({questions:value.questions??[],intro:value.intro??'',mode:value.mode??'steps',companion:value.companion??false});}} style={{minHeight:44,justifyContent:'center'}}><View style={{minHeight:32,paddingVertical:3,paddingHorizontal:12,borderRadius:999,borderWidth:1,borderColor:withAlpha(theme.c.chart5,.45),justifyContent:'center'}}><Text style={{fontSize:13.76}}>{example.key}</Text></View></Pressable>)}</View></View>:null}
        {guide.questions.map((q,i)=><View key={q.id} style={{gap:6}}><Field multiline label={`Question ${i+1}`} value={q.text} maxLength={500} placeholder="Ask yourself something" onChangeText={text=>setG({questions:guide.questions.map(x=>x.id===q.id?{...x,text}:x)})}/><Toggle label={`Question ${i+1} optional`} value={q.optional} onChange={optional=>setG({questions:guide.questions.map(x=>x.id===q.id?{...x,optional}:x)})}/><View style={{flexDirection:'row',gap:4,flexWrap:'wrap'}}>{[-1,1].map(by=><Button key={by} compact kind="ghost" label={`Move question ${i+1} ${by<0?'up':'down'}`} disabled={i+by<0||i+by>=guide.questions.length} onPress={()=>{const list=[...guide.questions];[list[i],list[i+by]]=[list[i+by],list[i]];setG({questions:list});}}/>)}<Button compact kind="ghost" label={`Duplicate question ${i+1}`} disabled={guide.questions.length>=30} onPress={()=>setG({questions:[...guide.questions.slice(0,i+1),{...q,id:newId()},...guide.questions.slice(i+1)]})}/><Button compact kind="ghost" label={`Delete question ${i+1}`} disabled={guide.questions.length===1} onPress={()=>setG({questions:guide.questions.filter(x=>x.id!==q.id)})}/></View></View>)}
        <Button compact kind="secondary" label="Add a question" disabled={guide.questions.length>=30} onPress={()=>setG({questions:[...guide.questions,{id:newId(),text:'',optional:false}]})}/>
        <Text variant="meta" tone="muted">Show the questions</Text><Segmented value={guide.mode} options={[{value:'steps',label:'One at a time'},{value:'all',label:'All together'}]} onChange={mode=>setG({mode})}/>
        <Field multiline label="Opening note (optional)" value={guide.intro} maxLength={2000} onChangeText={intro=>setG({intro})}/>
        <Toggle value={guide.companion} onChange={companion=>setG({companion})} label="Let my companion talk about an answer when I ask (it never replies on its own)"/>
        <Note>Changes apply to new entries. Entries you’ve already written keep the questions they were written with.</Note>
      </View>:null}
      <ErrorLine />
      {journal.revision > 0 ? (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Button compact kind="secondary" label={d.archivedAt ? 'Unarchive' : 'Archive'} onPress={() => void J.saveJournal({ ...d, archivedAt: d.archivedAt ? null : new Date().toISOString() }).then((ok) => ok && onClose())} />
          <Button compact kind="ghost" label="Delete…" onPress={() => setDeleting(true)} />
        </View>
      ) : null}
      {deleting ? (entries ? (
        <View style={{ gap: 6 }}>
          <Text variant="body"><Text style={{ fontFamily: fonts.uiBold }}>{journal.name} has {entries} {entries === 1 ? 'entry' : 'entries'}.</Text> Move them to another journal, or delete them with it. Deleting can’t be undone.</Text>
          {others.length ? <ChoiceMenu label="Move entries to" value={moveTo} options={[{ id: '', label: 'Move entries to…' }, ...others.map((o) => ({ id: o.id, label: o.name }))]} onSelect={setMoveTo} /> : null}
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Button compact kind="secondary" label="Move entries, then delete" disabled={!moveTo} onPress={() => void J.deleteJournal(journal.id, moveTo, false).then((ok) => ok && onClose())} />
            <Button compact label="Delete with entries" onPress={() => Alert.alert(`Delete ${journal.name} and all ${entries} entries permanently?`, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void J.deleteJournal(journal.id, null, true).then((ok) => ok && onClose()) }])} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Text variant="body">Delete {journal.name}? It has no entries.</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}><Button compact kind="secondary" label="Keep it" onPress={() => setDeleting(false)} /><Button compact label="Delete" onPress={() => void J.deleteJournal(journal.id, null, false).then((ok) => ok && onClose())} /></View>
        </View>
      )) : null}
    </Sheet>
  );
}
void useProfile;
