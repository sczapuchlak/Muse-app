import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { loadJournal, type JournalState } from '@/lib/journal/persistence';
import type { Conversation } from '@/lib/journal/model';
import { supabase } from '@native/lib/supabase';
import { currentProfile } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';
import { previewJournal } from './preview-data';

/**
 * Journal metadata cache for the phone (messages load per entry). Same reads as the web's Journal
 * (lib/journal/persistence.ts); every write goes through that module too, so nothing is duplicated.
 */
type View = { state: JournalState | null; loading: boolean; error: string };
let view: View = { state: null, loading: false, error: '' };
let owner = '';
let loadedAt = 0;
const listeners = new Set<() => void>();
const publish = (next: Partial<View>) => { view = { ...view, ...next }; for (const l of listeners) l(); };

export async function loadJournalCache(force = false) {
  const { id } = currentProfile();
  if (owner !== id) { owner = id; view = { state: null, loading: false, error: '' }; }
  if (view.loading || (view.state && !force)) return;
  publish({ loading: true, error: '' });
  try { publish({ state: await loadJournal(supabase(), id), loading: false }); loadedAt = Date.now(); }
  catch { publish({ loading: false, error: 'Your journal could not load. Check your connection and try again.' }); }
}
/** Keep one entry current after a write, without reloading the whole archive. */
export function putConversation(c: Conversation) {
  if (!view.state) return;
  const list = view.state.conversations.some((x) => x.id === c.id) ? view.state.conversations.map((x) => (x.id === c.id ? c : x)) : [c, ...view.state.conversations];
  publish({ state: { ...view.state, conversations: list } });
}
export function dropConversation(id: string) {
  if (view.state) publish({ state: { ...view.state, conversations: view.state.conversations.filter((x) => x.id !== id) } });
}
export function useJournal() {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => view);
  useEffect(() => {
    void loadJournalCache();
    // Back from the background: refresh only when the archive is a few minutes old. The loaded journal stays on
    // screen meanwhile; a pull or a save refreshes it anyway, so opening Journal never waits on the whole archive.
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active' && Date.now() - loadedAt > 5 * 60_000) void loadJournalCache(true); });
    return () => sub.remove();
  }, []);
  return v;
}

// ── Same selectors as components/journal/useJournal.tsx (that file is browser-only; keep these in step) ──
import { cleanTagName, findTag, normalizeTag, type Companion, type Journal, type Tag, type TagKind } from '@/lib/journal/model';
import * as P from '@/lib/journal/persistence';
export const activeJournals = (s: JournalState) => s.journals.filter((j) => !j.archivedAt);
export const activeCompanions = (s: JournalState) => s.companions.filter((c) => !c.archivedAt);
export const primaryJournal = (s: JournalState) => activeJournals(s).find((j) => j.id === s.prefs.defaultJournalId) ?? activeJournals(s)[0] ?? null;
/** Which companion a journal uses by default: its own, else the primary journal's, else the first. */
export const defaultCompanionFor = (s: JournalState, journal: { defaultCompanionId: string | null } | null) => {
  const list = activeCompanions(s), primary = primaryJournal(s);
  return list.find((c) => c.id === journal?.defaultCompanionId) ?? list.find((c) => c.id === primary?.defaultCompanionId) ?? list[0] ?? null;
};
export const tagsFor = (s: JournalState, conversationId: string) => s.entryTags.filter((t) => t.conversationId === conversationId).flatMap((l) => { const t = s.tags.find((x) => x.id === l.tagId); return t ? [{ ...t, source: l.source }] : []; });
const patchState = (fn: (s: JournalState) => JournalState) => { if (view.state) publish({ state: fn(view.state) }); };

/** Same steps as useJournal's tagEntry: find or create the tag, restore it if it was removed, then link it. */
export async function tagEntry(conversationId: string, kind: TagKind, name: string) {
  const s = view.state; if (!s) return;
  const userId = currentProfile().id, client = supabase();
  const clean = cleanTagName(kind === 'custom' ? name.replace(/^#+/, '') : name); if (!clean) return;
  let tag: Tag | null = findTag(s.tags, kind, clean);
  if (!tag) { tag = await P.createTag(client, userId, kind, clean); const made = tag; patchState((x) => ({ ...x, tags: [...x.tags.filter((t) => t.id !== made.id), made].sort((a, b) => a.name.localeCompare(b.name)) })); }
  if (tag.suppressed) { tag = await P.restoreTag(client, userId, tag.id); const back = tag; patchState((x) => ({ ...x, tags: x.tags.map((t) => (t.id === back.id ? back : t)) })); }
  await P.tagEntry(client, userId, conversationId, tag.id); const id = tag.id;
  patchState((x) => ({ ...x, entryTags: [...x.entryTags.filter((t) => !(t.conversationId === conversationId && t.tagId === id)), { conversationId, tagId: id, source: 'user' }] }));
}
/** Same as useJournal's untagEntry: a rejected AI suggestion is remembered so re-analysis doesn't add it back. */
export async function untagEntry(conversationId: string, tag: Tag) {
  const userId = currentProfile().id, client = supabase();
  await P.untagEntry(client, userId, conversationId, tag.id);
  const a = await P.loadAnalysis(client, userId, conversationId); if (a) await P.dismissInAnalysis(client, userId, a, `tag:${tag.kind}:${normalizeTag(tag.name)}`);
  patchState((x) => ({ ...x, entryTags: x.entryTags.filter((t) => !(t.conversationId === conversationId && t.tagId === tag.id)) }));
}
export async function switchCompanion(c: Conversation, companion: Companion) { const saved = await P.switchCompanion(supabase(), currentProfile().id, c, companion); putConversation(saved); return saved; }
export type { Companion, Journal };
/** Patch the cached journal state after a write (prefs, journals). */
export const patchJournal = (fn: (s: JournalState) => JournalState) => patchState(fn);

/** Replace one entry tag without renaming it elsewhere; retain the rejected name and correction for later analysis. */
export async function replaceEntryTag(conversationId:string,wrong:Tag,rightName:string){
 const clean=cleanTagName(rightName.replace(/^#+/,''));if(!clean||normalizeTag(clean)===wrong.normalized)return;
 // Link the replacement first; a failed save never removes the old connection.
 await tagEntry(conversationId,wrong.kind,clean);const right=view.state?findTag(view.state.tags,wrong.kind,clean):null;if(!right)return;
 await untagEntry(conversationId,wrong);const fix=await P.recordCorrection(supabase(),currentProfile().id,wrong.kind,wrong.name,right.id);
 patchState(s=>({...s,corrections:[fix,...s.corrections.filter(c=>c.id!==fix.id)]}));
}
