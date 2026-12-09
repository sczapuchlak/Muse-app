import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Json } from '@/lib/database.types';
import { parsePaint } from '@/lib/planner-customization';
import { todayInTimeZone } from '@/lib/dates';
import { act, isComplete, isEmptyRun, parseRun, pausedSeconds, results, startRoutine, startTimer, type Action, type Run, type StepResult } from '@/lib/routines/engine';
import { cleanConfig, cleanPomodoro, cleanTimer, defaultPomodoro, defaultPresets, LIMITS, type Routine, type RoutineLink, type RoutineSettings, type Step, type StepTemplate, type StepType, type TimerMode, type Pomodoro } from '@/lib/routines/model';
import { addMark, type RitualMark, type Session, type SessionLink } from '@/lib/routines/stats';
import { supabase } from '@native/lib/supabase';
import { stores } from '@native/data/stores';
import { PREVIEW } from '@native/data/preview';

/**
 * Routines data on iPhone. A port of lib/routines/store.ts (which is bound to the browser: cookie client, localStorage,
 * BroadcastChannel) with the same tables, RPCs and rules: the server row is the truth for the running session, a copy
 * on this device covers being offline, a revision keeps two devices from writing over each other, a session's id is its
 * run's id so it can only be saved once, and Ritual marks are written by the Rituals store, never twice.
 * Keep the two in step when either changes.
 */
type Data = { loaded: boolean; loading: boolean; available: boolean; error: string; routines: Routine[]; templates: StepTemplate[]; sessions: Session[]; settings: RoutineSettings };
type Live = { run: Run | null; revision: number; ready: boolean; unsynced: boolean; saving: boolean; notice: string; open: boolean };
type Finish = { session: Session; revision: number; run: Run };
type Mirror = { run: Run | null; revision: number; dirty: boolean; finish?: Finish | null };
export type Snap = Data & Live & { userId: string; timeZone: string; finishing: Session | null };
const blank = (userId = '', timeZone = 'UTC'): Snap => ({ loaded: false, loading: false, available: true, error: '', routines: [], templates: [], sessions: [], settings: { presets: defaultPresets, pomodoro: defaultPomodoro }, run: null, revision: 0, ready: false, unsynced: false, saving: false, notice: '', open: false, userId, timeZone, finishing: null });
let snap = blank(), pushing: Promise<void> | null = null, dirty = false, retry: ReturnType<typeof setTimeout> | undefined, generation = 0;
const listeners = new Set<() => void>();
const db = () => supabase();
const emit = (p: Partial<Snap>) => { snap = { ...snap, ...p }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const code = (e: unknown) => String((e as { code?: string })?.code ?? ''), conflict = (e: unknown) => code(e) === 'PT409' || (e as { status?: number })?.status === 409;
const missing = (e: unknown) => ['PGRST205', 'PGRST202', '42P01', '42883'].includes(code(e));
const json = (v: unknown) => v as Json;
export const getRoutines = () => snap;
// Monotonic within a run like the web's museNow(); wall clock is what's saved.
export const now = () => Date.now();

// ── device copy of the running session ──
const key = () => `muse.routines.run.${snap.userId}`;
async function readMirror(): Promise<Mirror | null> { try { const m = JSON.parse((await AsyncStorage.getItem(key())) ?? 'null') as Mirror | null; return m && typeof m === 'object' ? { ...m, run: m.run ? parseRun(m.run) : null } : null; } catch { return null; } }
function writeMirror(m: Mirror | null) { const k = key(); void (m && (m.run || m.finish) ? AsyncStorage.setItem(k, JSON.stringify(m)) : AsyncStorage.removeItem(k)).catch(() => undefined); }
const mirror = (finish: Finish | null = null) => writeMirror({ run: snap.run, revision: snap.revision, dirty, finish });

/** Once per signed-in app: restores the running session and re-syncs whenever Muse comes back to the front. */
export function connectRoutines(userId: string, timeZone: string) {
  if (snap.userId !== userId) { generation++; clearTimeout(retry); dirty = false; emit(blank(userId, timeZone)); } else emit({ timeZone });
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { void syncRun(); if (snap.loaded) void loadRoutines(true); } });
  void syncRun();
  return () => sub.remove();
}
export async function syncRun() {
  if (PREVIEW) { emit({ ready: true }); return; }
  if (!snap.userId || pushing) return; const mine = generation, m = await readMirror();
  if (m?.finish) { emit({ finishing: m.finish.session, ready: true, run: null, unsynced: true }); return void sendFinish(m.finish); }
  if (!snap.ready && m?.run) { dirty = m.dirty; emit({ run: m.run, revision: m.revision, unsynced: m.dirty }); }
  const { data, error } = await db().from('routine_runs').select('payload,revision').maybeSingle();
  if (mine !== generation || pushing) return;
  if (error) { if (missing(error)) { emit({ available: false, ready: true, run: null }); return; } emit({ ready: true, unsynced: dirty }); return; }
  const server = data ? parseRun(data.payload) : null, revision = data?.revision ?? 0;
  if (dirty && snap.run && ((data && server?.id === snap.run.id && revision === snap.revision) || (!data && snap.revision === 0))) { emit({ ready: true }); return void push(); }
  const lost = dirty && !!snap.run && server?.id !== snap.run.id;
  dirty = false; emit({ run: server, revision, ready: true, unsynced: false, ...(lost ? { notice: 'This session was changed on another device. Showing the latest.' } : {}), ...(server ? {} : { open: false }) }); mirror();
}
async function push() {
  if (PREVIEW) { dirty = false; emit({ unsynced: false, saving: false }); return; }
  if (pushing) return pushing; const mine = generation;
  pushing = (async () => {
    emit({ saving: true });
    while (dirty && mine === generation) {
      const sent = snap.run; dirty = false;
      const { data, error } = await db().rpc('save_routine_run', { p_payload: json(sent), p_expected: snap.revision });
      if (mine !== generation) return;
      if (error) {
        if (conflict(error)) { dirty = false; pushing = null; emit({ saving: false, notice: 'This session was changed on another device. Showing the latest.', unsynced: false }); writeMirror(null); return void syncRun(); }
        dirty = true; emit({ saving: false, unsynced: true }); mirror(); clearTimeout(retry); retry = setTimeout(() => { void push(); }, 8000); return;
      }
      emit({ revision: data ?? 0, unsynced: dirty }); mirror();
    }
    emit({ saving: false });
  })().finally(() => { pushing = null; });
  return pushing;
}
function setRun(run: Run) { dirty = true; emit({ run, unsynced: true, notice: '' }); mirror(); void push(); }
export const dispatchRun = (a: Action) => { if (snap.run) { const next = act(snap.run, a, now()); if (next !== snap.run) setRun(next); } };
export const openRun = (open = true) => emit({ open });
export const dismissNotice = () => emit({ notice: '' });
const opening = () => { const t = now(); return { id: crypto.randomUUID(), now: t, timeZone: snap.timeZone, date: todayInTimeZone(snap.timeZone, new Date(t)) }; };
/** Only one session runs at a time; starting never silently replaces one. */
const launch = (run: Run) => { if (snap.run || snap.finishing) { emit({ open: true }); return false; } emit({ revision: 0, open: true }); setRun(run); return true; };
export const beginRoutine = (r: Routine) => launch(startRoutine(r, opening()));
export const beginTimer = (t: { name: string; mode: TimerMode; seconds?: number; pomodoro?: Pomodoro; routine?: Routine | null; links?: RoutineLink[] }) =>
  launch(startTimer({ name: t.name, mode: t.mode, seconds: t.seconds, pomodoro: t.pomodoro, routineId: t.routine?.id, emoji: t.routine?.emoji, paint: t.routine?.paint, links: t.links ?? t.routine?.links, autoAdvance: t.routine?.autoAdvance }, opening()));
export async function discardRun() {
  if (PREVIEW) { dirty = false; writeMirror(null); emit({ run: null, open: false, unsynced: false }); return; }
  const revision = snap.revision; clearTimeout(retry); await pushing; dirty = false; writeMirror(null); emit({ run: null, open: false, unsynced: false, notice: '' });
  const { error } = await db().rpc('save_routine_run', { p_payload: null as unknown as Json, p_expected: snap.revision || revision });
  emit({ revision: 0 }); if (error) void syncRun();
}
export const runIsEmpty = (run: Run) => isEmptyRun(run, now());
export function sessionOf(run: Run, marks: RitualMark[], notes: string): Session {
  const t = now(), rs = results(run, run.endedAt ?? t), kept = run.links.filter((l): l is RoutineLink & { kind: 'goal' | 'aspiration' } => l.kind !== 'ritual');
  return { id: run.id, routineId: run.routineId, name: run.name, emoji: run.emoji, paint: run.paint, mode: run.mode, date: run.date, timeZone: run.timeZone, startedAt: new Date(run.startedAt).toISOString(), endedAt: new Date(Math.max(run.startedAt, run.endedAt ?? t)).toISOString(), pausedSeconds: Math.min(2592000, pausedSeconds(run, run.endedAt ?? t)), status: isComplete(rs) ? 'complete' : 'partial', results: rs, links: [...kept, ...marks], notes: notes.trim().slice(0, LIMITS.notes) || null };
}
export async function finishRun(session: Session) {
  if (PREVIEW) { if (snap.run?.id !== session.id) return false; dirty = false; writeMirror(null); emit({ run: null, open: false, sessions: [session, ...snap.sessions.filter(s => s.id !== session.id)] }); await settleMarks(session); return true; }
  if (snap.finishing || snap.run?.id !== session.id) return false;
  await pushing; const f = { session, revision: snap.revision, run: snap.run }; clearTimeout(retry);
  emit({ finishing: session }); mirror(f); return sendFinish(f);
}
let sending: Promise<boolean> | null = null;
function sendFinish(f: Finish): Promise<boolean> {
  return sending ??= (async () => {
    const mine = generation;
    let direct = false;
    if (f.revision === 0) { const first = await db().rpc('save_routine_run', { p_payload: json(f.run), p_expected: 0 }); if (first.error) { if (!conflict(first.error)) { emit({ unsynced: true, ready: true }); later(f); return false; } direct = true; } else f.revision = first.data ?? 1; }
    let created = false, error: unknown = null;
    if (direct) { const x = f.session, r = await db().from('routine_sessions').upsert({ id: x.id, routine_id: x.routineId, name: x.name, emoji: x.emoji, paint: json(x.paint), mode: x.mode, local_date: x.date, captured_time_zone: x.timeZone, started_at: x.startedAt, ended_at: x.endedAt, paused_seconds: x.pausedSeconds, status: x.status, results: json(x.results), links: json(x.links), notes: x.notes }, { onConflict: 'id', ignoreDuplicates: true }).select('id'); error = r.error; created = !!r.data?.length; }
    else { const r = await db().rpc('finish_routine_run', { p_session: json(f.session) }); error = r.error; created = r.data === true; }
    if (mine !== generation) return false;
    if (error && !conflict(error)) { emit({ unsynced: true, ready: true, notice: 'Not synced yet. Your session is safe on this iPhone and will save when you’re back online.' }); later(f); return false; }
    dirty = false; writeMirror(null);
    emit({ run: null, revision: 0, finishing: null, unsynced: false, open: false, ready: true, notice: error ? 'That session had already been ended on another device.' : '', ...(error ? {} : { sessions: [f.session, ...snap.sessions.filter((s) => s.id !== f.session.id)] }) });
    if (!error && created) void settleMarks(f.session);
    if (error || direct) void syncRun();
    return !error;
  })().finally(() => { sending = null; });
}
const later = (f: Finish) => { clearTimeout(retry); retry = setTimeout(() => { if (snap.finishing?.id === f.session.id) void sendFinish(f); }, 8000); };

/** Same as components/routines/RoutineDock.tsx: links saved first, then the Rituals store records the entries. */
async function settleMarks(s: Session) {
  if (!s.links.some((l) => l.kind === 'ritual' && l.state === 'pending')) return;
  const rituals = stores.rituals();
  await rituals.load();
  const state = rituals.getSnapshot().state;
  const links: SessionLink[] = [], writes: { id: string; value: number }[] = [];
  for (const l of s.links) { if (l.kind !== 'ritual' || l.state !== 'pending') { links.push(l); continue; } const r = addMark(l, s.date, state); if (typeof r === 'string') links.push({ ...l, state: r }); else { writes.push({ id: l.id, value: r.value }); links.push({ ...l, state: 'applied' }); } }
  try { await saveLinks(s.id, links); } catch { return; }
  for (const w of writes) rituals.dispatch({ type: 'entry/set', ritualId: w.id, date: s.date, value: w.value, today: todayInTimeZone(snap.timeZone), now: new Date().toISOString() });
}
export async function saveLinks(id: string, links: SessionLink[]) { const { error } = PREVIEW ? { error: null } : await db().from('routine_sessions').update({ links: json(links) }).eq('id', id); if (error) throw error; emit({ sessions: snap.sessions.map((s) => s.id === id ? { ...s, links } : s) }); }

// ── library and history ──
const obj = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
const types = ['check', 'countdown', 'stopwatch', 'note', 'rest'] as const;
const typeOf = (v: string): StepType => types.find((t) => t === v) ?? 'check';
const stepFromRow = (r: { id: string; type: string; name: string; config: Json }): Step => ({ id: r.id, type: typeOf(r.type), name: r.name, config: cleanConfig(typeOf(r.type), r.config) });
const linksFrom = (v: Json): RoutineLink[] => (Array.isArray(v) ? v : []).map(obj).filter((l) => ['ritual', 'goal', 'aspiration'].includes(String(l.kind)) && l.id).map((l) => ({ kind: l.kind as RoutineLink['kind'], id: String(l.id), name: String(l.name ?? '') }));
type SessionRow = { id: string; routine_id: string | null; name: string; emoji: string | null; paint: Json | null; mode: string; local_date: string; captured_time_zone: string; started_at: string; ended_at: string; paused_seconds: number; status: string; results: Json; links: Json; notes: string | null };
const sessionFromRow = (r: SessionRow): Session => ({ id: r.id, routineId: r.routine_id, name: r.name, emoji: r.emoji, paint: parsePaint(r.paint) ?? null, mode: r.mode as Session['mode'], date: r.local_date, timeZone: r.captured_time_zone, startedAt: r.started_at, endedAt: r.ended_at, pausedSeconds: r.paused_seconds, status: r.status === 'complete' ? 'complete' : 'partial', results: (Array.isArray(r.results) ? r.results : []) as unknown as StepResult[], links: (Array.isArray(r.links) ? r.links : []) as unknown as SessionLink[], notes: r.notes });
async function pages<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> { const out: T[] = []; for (let from = 0; ; from += 1000) { const { data, error } = await read(from, from + 999); if (error) throw error; out.push(...(data ?? [])); if ((data?.length ?? 0) < 1000) return out; } }
export async function loadRoutines(force = false) {
  if (snap.loading || (snap.loaded && !force)) return; const mine = generation; emit({ loading: true });
  try {
    const [routines, steps, templates, sessions, settings] = await Promise.all([
      pages((a, b) => db().from('routines').select('*').order('position').order('created_at').order('id').range(a, b)), pages((a, b) => db().from('routine_steps').select('id,routine_id,position,type,name,config').order('position').order('id').range(a, b)),
      pages((a, b) => db().from('routine_step_templates').select('id,type,name,config').order('name').order('id').range(a, b)), pages((a, b) => db().from('routine_sessions').select('*').order('started_at', { ascending: false }).order('id').range(a, b)),
      db().from('routine_settings').select('presets,pomodoro').maybeSingle()]);
    if (settings.error) throw settings.error; if (mine !== generation) return;
    emit({ loaded: true, loading: false, available: true, error: '', templates: templates.map(stepFromRow), sessions: (sessions as SessionRow[]).map(sessionFromRow), settings: settings.data ? { presets: settings.data.presets, pomodoro: cleanPomodoro(settings.data.pomodoro) } : snap.settings,
      routines: routines.map((r): Routine => ({ id: r.id, kind: r.kind === 'activity' ? 'activity' : 'sequence', name: r.name, emoji: r.emoji, description: r.description, paint: parsePaint(r.paint) ?? null, timer: cleanTimer(r.timer), links: linksFrom(r.links), autoAdvance: r.auto_advance, position: r.position, archivedAt: r.archived_at, createdAt: r.created_at, updatedAt: r.updated_at, steps: steps.filter((s) => s.routine_id === r.id).map(stepFromRow) })) });
  } catch (e) { if (mine === generation) emit({ loading: false, available: !missing(e), error: missing(e) ? 'Routines isn’t available on this server yet. Your rituals are unaffected.' : 'Your routines couldn’t load. Check your connection and try again.' }); }
}
export function useRoutines(): Snap { return useSyncExternalStore(subscribe, () => snap); }
export function useRoutineLibrary(): Snap { const s = useRoutines(); useEffect(() => { if (s.userId && !snap.loaded) void loadRoutines(); }, [s.userId]); return s; }

const failed = async (message: string) => { emit({ error: message }); await loadRoutines(true); emit({ error: message }); };
export async function saveRoutine(r: Routine): Promise<boolean> {
  const saved = { ...r, name: r.name.trim().slice(0, LIMITS.name), steps: r.steps.map((s) => ({ ...s, name: s.name.trim().slice(0, LIMITS.step), config: cleanConfig(s.type, s.config) })), updatedAt: new Date().toISOString() };
  emit({ error: '' });
  const { error } = PREVIEW ? { error: null } : await db().rpc('save_routine', { p_routine: json(saved), p_steps: json(saved.steps) });
  if (error) { emit({ error: 'That didn’t save. Your changes are still here; try again.' }); return false; }
  emit({ routines: snap.routines.some((x) => x.id === r.id) ? snap.routines.map((x) => x.id === r.id ? saved : x) : [...snap.routines, saved] }); return true;
}
export async function archiveRoutine(id: string, archived: boolean) { const at = archived ? new Date().toISOString() : null; emit({ routines: snap.routines.map((r) => r.id === id ? { ...r, archivedAt: at } : r) }); const { error } = PREVIEW ? { error: null } : await db().from('routines').update({ archived_at: at, updated_at: new Date().toISOString() }).eq('id', id); if (error) await failed('That didn’t save. Showing what’s saved.'); }
/** Deletes the routine and its steps. Its sessions stay: they carry their own name and steps. */
export async function deleteRoutine(id: string) { const { error } = PREVIEW ? { error: null } : await db().from('routines').delete().eq('id', id); if (error) return failed('That routine wasn’t deleted. Try again.'); emit({ routines: snap.routines.filter((r) => r.id !== id) }); }
export async function orderRoutines(ids: string[]) { emit({ routines: snap.routines.map((r) => ids.includes(r.id) ? { ...r, position: ids.indexOf(r.id) } : r).sort((a, b) => a.position - b.position) }); const out = PREVIEW ? [] : await Promise.all(ids.map((id, i) => db().from('routines').update({ position: i }).eq('id', id))); if (out.some((r) => r.error)) await failed('The new order didn’t save. Showing what’s saved.'); }
export async function updateSession(id: string, patch: { results?: StepResult[]; notes?: string | null; date?: string; status?: Session['status']; name?: string; routineId?: string }): Promise<boolean> {
  const { error } = PREVIEW ? { error: null } : await db().from('routine_sessions').update({ ...(patch.results ? { results: json(patch.results) } : {}), ...(patch.notes !== undefined ? { notes: patch.notes } : {}), ...(patch.date ? { local_date: patch.date } : {}), ...(patch.status ? { status: patch.status } : {}), ...(patch.name ? { name: patch.name } : {}), ...(patch.routineId ? { routine_id: patch.routineId } : {}), updated_at: new Date().toISOString() }).eq('id', id);
  if (error) { emit({ error: 'That correction didn’t save. Try again.' }); return false; }
  emit({ error: '', sessions: snap.sessions.map((s) => s.id === id ? { ...s, ...patch } : s) }); return true;
}
export async function deleteSession(id: string): Promise<boolean> { const { error } = PREVIEW ? { error: null } : await db().from('routine_sessions').delete().eq('id', id); if (error) { emit({ error: 'That session wasn’t removed. Try again.' }); return false; } emit({ sessions: snap.sessions.filter((s) => s.id !== id) }); return true; }

/** Native clients of the existing template/settings owners; failed writes retain the editor. */
export async function saveTemplate(t: StepTemplate): Promise<boolean> {
  const saved = { ...t, name: t.name.trim().slice(0, LIMITS.step), config: cleanConfig(t.type, t.config) };
  if (!saved.name) return false;
  const { error } = PREVIEW ? { error: null } : await db().from('routine_step_templates').upsert({ ...saved, config: json(saved.config), updated_at: new Date().toISOString() });
  if (error) { emit({ error: 'That step wasn’t saved. Try again.' }); return false; }
  emit({ error: '', templates: [...snap.templates.filter(x => x.id !== saved.id), saved].sort((a,b) => a.name.localeCompare(b.name)) }); return true;
}
export async function deleteTemplate(id: string) {
  const { error } = PREVIEW ? { error: null } : await db().from('routine_step_templates').delete().eq('id', id);
  if (error) { emit({ error: 'That step wasn’t removed. Try again.' }); return false; }
  emit({ templates: snap.templates.filter(x => x.id !== id) }); return true;
}
export async function saveSettings(value: RoutineSettings) {
  const settings = { presets: [...new Set(value.presets.filter(n => Number.isFinite(n) && n >= 1 && n <= 1440).map(Math.round))].slice(0, LIMITS.presets), pomodoro: cleanPomodoro(value.pomodoro) };
  const { error } = PREVIEW ? { error: null } : await db().from('routine_settings').upsert({ user_id: snap.userId, presets: settings.presets, pomodoro: json(settings.pomodoro), updated_at: new Date().toISOString() });
  if (error) { emit({ error: 'Your timer settings didn’t save. Try again.' }); return false; }
  emit({ settings, error: '' }); return true;
}
