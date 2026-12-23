import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, AppState, Pressable, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { ReadingTimer } from '@/lib/whimsy/books';
import { bookPosition, closeRunningSegment, effectiveTimerSegments, sittingClock, resolveReadingProgress, localReadingInstant, goalProgress, goalWindow } from '@/lib/whimsy/books';
import type { ReadingGoal } from '@/lib/whimsy/models';
import { readingByDay } from '@/lib/whimsy/integrations';
import { readReadingTimer, startBookReadingTimer, saveReadingTimer, discardReadingTimer } from '@/lib/whimsy/reading-timer';
import { saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { shelfMove, openReadId, newCycleId } from '@/lib/whimsy/reading-cycles';
import { unconfirmedLongStretch, correctStretch } from '@/lib/whimsy/reading-stats';
import { fullBookRecord } from '@/lib/books/finish';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, Segmented } from '@native/components/Controls';
import { MuseModal } from '@native/components/MuseModal';
import { DateField, TimeField } from '@native/components/DateField';
import { useCelebrate } from '@native/components/NativeCelebrations';
import { MuseButton, mixColor, rem } from '@native/components/MusePrimitives';
import { LinearGradient } from 'expo-linear-gradient';
import { withAlpha as withA } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { useTheme } from '@native/theme/ThemeProvider';
import { supabase } from '@native/lib/supabase';
import { currentProfile } from '@native/data/stores';
import { Cover, loadBooks } from './shared';
import { promptFinish } from './FinishPrompt';

/**
 * The Books reading timer, ported from components/whimsy/Bookshelf.tsx (timerAction, saveFinished, discardTimer) with
 * lib/whimsy/reading-timer.ts. The server row is the truth; every write carries the timer's revision and a command id
 * kept for retries, so a lost response never writes twice. Starting a To Be Read / finished / DNF book moves it to
 * Currently Reading in the same transaction (start_book_reading_timer); discarding restores the previous status.
 */
type View_ = { timer: ReadingTimer | null; loaded: boolean; busy: boolean; error: string };
let state: View_ = { timer: null, loaded: false, busy: false, error: '' };
const listeners = new Set<() => void>();
const emit = (p: Partial<View_>) => { if ('timer' in p) timerRead++; state = { ...state, ...p }; listeners.forEach((l) => l()); };
const db = () => supabase();
let pending: { key: string; id: string } | null = null;
const commandFor = (key: string) => (pending?.key === key ? pending.id : (pending = { key, id: crypto.randomUUID() }).id);

let timerOwner = '', timerEpoch = 0, timerRead = 0;
export function resetReadingTimer(owner: string) {
  if (timerOwner === owner) return;
  timerOwner=owner; timerEpoch++; timerRead++; pending=null;
  emit({timer:null,loaded:false,busy:false,error:''});
}
export async function loadTimer() {
  const owner=currentProfile().id; resetReadingTimer(owner);
  const epoch=timerEpoch, read=++timerRead;
  try { const timer=await readReadingTimer(db()); if(epoch===timerEpoch && read===timerRead && currentProfile().id===owner) emit({timer,loaded:true,error:''}); }
  catch { if(epoch===timerEpoch && read===timerRead) emit({loaded:true,error:'The reading timer could not load.'}); }
}
export function useReadingTimer() {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
  useEffect(() => { void loadTimer(); const s = AppState.addEventListener('change', (x) => { if (x === 'active') void loadTimer(); }); return () => s.remove(); }, []);
  return v;
}
const base = (t: ReadingTimer) => ({ bookId: t.bookId, date: t.date, timeZone: t.timeZone, startedAt: t.startedAt, startingPage: t.startingPage, sessionId: t.sessionId, sessionCommandId: t.sessionCommandId, segments: t.segments, finishDraft: t.finishDraft,
  ...(t.confirmedSince?.length ? { confirmedSince: t.confirmedSince } : {}), ...(t.correctedSegments ? { correctedSegments: t.correctedSegments } : {}), ...(t.cycleId ? { cycleId: t.cycleId } : {}), ...(t.autoStatus ? { autoStatus: t.autoStatus } : {}), ...(t.targetMinutes ? { targetMinutes: t.targetMinutes } : {}) });
async function run<T>(work: () => Promise<T>) {
  if (state.busy) return; emit({ busy: true, error: '' });
  try { const r = await work(); pending = null; return r; } catch (e) { emit({ error: e instanceof Error ? e.message : 'The reading timer did not save.' }); await loadTimer(); }
  finally { emit({ busy: false }); }
}
async function write(next: Parameters<typeof saveReadingTimer>[1], key: string) {
  const t = state.timer; const saved = await saveReadingTimer(db(), next, t?.revision ?? 0, commandFor(key)); emit({ timer: (saved as ReadingTimer | null) ?? (await readReadingTimer(db())) });
}

export async function startTimer(book: Book, sessions: ReadingSession[], today: string, timeZone: string, onBooks: () => void, targetMinutes?: number) {
  return run(async () => {
    if (state.timer) throw Error('Finish or cancel the current session before starting another.');
    const now = new Date().toISOString();
    const automatic = book.status === 'planned' || book.status === 'finished' || book.status === 'dnf';
    const fields = automatic ? shelfMove(book, 'reading', today) : null;
    let cycleId = fields?.cycleId ?? book.cycleId;
    if (!cycleId && !automatic) { // the web's ensureOpenRead
      const open = openReadId(book);
      if (open) cycleId = open; else { cycleId = newCycleId(book); await saveWhimsyRecord(db(), 'books', { record: fullBookRecord(book, { cycleId }) as never, expectedRevision: book.revision, commandId: commandFor(`cycle:${book.id}:${book.revision}`) }); pending = null; }
    }
    const autoStatus = automatic ? { previous: book.status as 'planned' | 'finished' | 'dnf', bookRevision: book.revision + 1, startedOn: book.startedOn, finishedOn: book.finishedOn, cycleId: book.cycleId } : undefined;
    const start = { bookId: book.id, cycleId, autoStatus, phase: 'running' as const, date: today, timeZone, startedAt: now, startingPage: book.status === 'finished' ? 0 : bookPosition(book, sessions), sessionId: crypto.randomUUID(), sessionCommandId: crypto.randomUUID(), segments: [], runningSince: now, ...(targetMinutes ? { targetMinutes } : {}) };
    if (fields) { const r = await startBookReadingTimer(db(), fullBookRecord(book, fields) as never, book.revision, start as never, commandFor(`start:${book.id}:${book.revision}`)); emit({ timer: r.timer }); onBooks(); }
    else await write(start as never, `start:${book.id}`);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  });
}
export const pauseTimer = () => run(async () => { const t = state.timer!; if (t.phase !== 'running') throw Error('Timer is not running.'); const now = new Date().toISOString(); await write({ ...base(t), segments: t.runningSince ? [...t.segments, ...closeRunningSegment(t.runningSince, now)] : t.segments, phase: 'paused' } as never, `pause:${t.sessionId}:${t.revision}`); });
export const resumeTimer = () => run(async () => { const t = state.timer!; if (t.phase !== 'paused' && t.phase !== 'finishing') throw Error('Pause the session before resuming.'); await write({ ...base(t), phase: 'running', runningSince: new Date().toISOString() } as never, `resume:${t.sessionId}:${t.revision}`); });
/** Ends the sitting (phase finishing); the reader then records where they got to. */
export const closeTimer = () => run(async () => { const t = state.timer!; const now = new Date().toISOString(); const segments = t.phase === 'running' && t.runningSince ? [...t.segments, ...closeRunningSegment(t.runningSince, now)] : t.segments; await write({ ...base(t), segments, phase: 'finishing' } as never, `finish:${t.sessionId}:${t.revision}`); });
/** An overlong unbroken stretch is confirmed (kept) or trimmed before it can be saved (the web's recovery step). */
export const keepStretch = (start: string) => run(async () => { const t = state.timer!; await write({ ...base(t), phase: t.phase, ...(t.runningSince ? { runningSince: t.runningSince } : {}), confirmedSince: [...(t.confirmedSince ?? []), start] } as never, `keep:${t.sessionId}:${t.revision}`); });
export const trimStretch = (stretch: ReturnType<typeof unconfirmedLongStretch>, minutes: number) => run(async () => { const t = state.timer!; if (!stretch) return; const end = new Date(Date.parse(stretch.start) + minutes * 60000).toISOString(); await write({ ...base(t), phase: t.phase === 'running' ? 'paused' : t.phase, correctedSegments: correctStretch(effectiveTimerSegments(t), stretch, end) } as never, `trim:${t.sessionId}:${t.revision}`); });
export type StretchResolution = { kind: 'keep' } | { kind: 'end'; end: string } | { kind: 'discard' };
/**
 * Bookshelf.tsx resolveStretch: applies the reader's answer about one long stretch; earlier recorded reading is never
 * removed. When the question came from Pause or End sitting, that action follows on the timer the server confirmed.
 */
export const resolveStretch = (stretch: NonNullable<ReturnType<typeof unconfirmedLongStretch>>, resolution: StretchResolution, reason: 'pause' | 'finish' | 'check') => run(async () => {
  const t = state.timer!; const b = { ...base(t), confirmedSince: [...new Set([...(t.confirmedSince ?? []), stretch.start])] }, key = `stretch:${t.sessionId}:${t.revision}:${resolution.kind}`;
  if (stretch.open) {
    if (resolution.kind === 'keep') await write({ ...b, phase: 'running', runningSince: t.runningSince } as never, key);
    else await write({ ...b, phase: 'paused', segments: resolution.kind === 'end' ? [...t.segments, ...closeRunningSegment(stretch.start, resolution.end)] : t.segments } as never, key);
  } else {
    const corrected = resolution.kind === 'keep' ? t.correctedSegments : correctStretch(effectiveTimerSegments(t), stretch, resolution.kind === 'end' ? resolution.end : null);
    await write({ ...b, phase: t.phase, ...(t.phase === 'running' ? { runningSince: t.runningSince } : {}), ...(corrected ? { correctedSegments: corrected } : {}) } as never, key);
  }
  pending = null;
  const u = state.timer;
  if (u && (reason === 'pause' || reason === 'finish') && ['running', 'paused'].includes(u.phase)) {
    const now = new Date().toISOString(), segments = u.phase === 'running' && u.runningSince ? [...u.segments, ...closeRunningSegment(u.runningSince, now)] : u.segments;
    if (reason === 'pause' && u.phase === 'running') { await write({ ...base(u), segments, phase: 'paused' } as never, `pause:${u.sessionId}:${u.revision}`); pending = null; }
    if (reason === 'finish') {
      const next = unconfirmedLongStretch({ ...u, segments, phase: 'paused' } as ReadingTimer, Date.now());
      if (next) { if (u.phase === 'running') { await write({ ...base(u), segments, phase: 'paused' } as never, `pause:${u.sessionId}:${u.revision}`); pending = null; } return { next }; }
      await write({ ...base(u), segments, phase: 'finishing' } as never, `finish:${u.sessionId}:${u.revision}`); pending = null;
    }
  }
  return { message: resolution.kind === 'keep' ? 'Kept the whole stretch.' : resolution.kind === 'end' ? 'Stretch corrected.' : 'That stretch was removed; earlier reading is kept.' };
});

/** Saves the sitting as a reading session (its own command id), then clears the timer only if nothing else changed it. */
export const saveSitting = (book: Book, sessions: ReadingSession[], mode: 'position' | 'pages', value: number, notes: string, onBooks: () => void) => run(async () => {
  let t = state.timer!; if (!['finishing', 'saving'].includes(t.phase)) throw Error('End the sitting first.');
  const startingPage = t.startingPage ?? bookPosition(book, sessions);
  const progress = t.phase === 'saving' && t.finishDraft ? t.finishDraft : { ...resolveReadingProgress(startingPage, mode, value, book.totalPages), startingPage, notes: notes.trim() };
  if (t.phase !== 'saving') { await write({ ...base(t), phase: 'saving', finishDraft: progress } as never, `saving:${t.sessionId}:${t.revision}`); pending = null; t = state.timer!; }
  const segs = effectiveTimerSegments(t);
  await saveWhimsyRecord(db(), 'sessions', { record: { id: t.sessionId, bookId: t.bookId, date: t.date, timeZone: t.timeZone, pages: progress.pages, startingPage: progress.startingPage, endingPage: progress.endingPage, notes: progress.notes, activeSegments: segs, positionRecordedAt: segs.at(-1)?.end ?? t.startedAt, manual: false, ...(t.cycleId ? { cycleId: t.cycleId } : {}) } as never, expectedRevision: 0, commandId: t.sessionCommandId });
  const latest = await readReadingTimer(db());
  if (latest?.sessionId === t.sessionId) { if (latest.revision !== t.revision) throw Error('The unfinished session changed elsewhere. Reload before clearing it.'); await saveReadingTimer(db(), null, t.revision, crypto.randomUUID()); emit({ timer: null }); } else emit({ timer: latest });
  onBooks();
  // Reaching the last page opens Finish Book (rating, feelings, notes), as on the web (Bookshelf.tsx saveFinished).
  if (!('reread' in progress && progress.reread) && book.status !== 'finished' && book.totalPages && progress.endingPage !== undefined && progress.endingPage >= book.totalPages) { await loadBooks(true); promptFinish(book.id, 'last-page'); }
});
export const discardTimer = (onBooks: () => void) => run(async () => { const t = state.timer!; const r = await discardReadingTimer(db(), t.revision, commandFor(`discard:${t.sessionId}:${t.revision}`)); emit({ timer: await readReadingTimer(db()) }); onBooks(); return r; });

/** The running-session card (the web's ReadingSessionCard, desk variant): cover, clock, target, pause/resume, end. */
export function ReadingTimerCard({ books, sessions, onBooks }: { books: Book[]; sessions: ReadingSession[]; onBooks: () => void }) {
  const { theme } = useTheme();
  const v = useReadingTimer();
  const [tick, setTick] = useState(Date.now());
  const [mode, setMode] = useState<'position' | 'pages'>('position');
  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');
  const [recovery, setRecovery] = useState<{ reason: 'pause' | 'finish'; stretch: NonNullable<ReturnType<typeof unconfirmedLongStretch>> } | null>(null);
  const [note, setNote] = useState('');
  const celebrate = useCelebrate();
  // The save sheet opens when a sitting ends and can always be closed: the sitting stays "Ready to save" on the card.
  // Only the card on the screen in front presents it (the Dashboard stays mounted under a pushed book page).
  const focused = useIsFocused();
  const [checkInClosed, setCheckInClosed] = useState<string | null>(null);
  useEffect(() => { if (v.timer?.phase !== 'running') return; const id = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(id); }, [v.timer?.phase]);
  const t = v.timer;
  const book = t ? books.find((b) => b.id === t.bookId) : undefined;
  const clock = t ? sittingClock(t, tick) : { label: '', elapsed: 0, overtime: false };
  const stretch = t ? unconfirmedLongStretch(t, tick) : null;
  const ending = t?.phase === 'finishing' || t?.phase === 'saving';
  // An overlong unbroken stretch asks before Pause/End (Bookshelf.tsx timerAction → TimerRecovery).
  const askStretch = (reason: 'pause' | 'finish', then: () => void) => { if (stretch && (reason === 'finish' || stretch.open)) setRecovery({ reason, stretch }); else then(); };
  // Timed sittings: the target moment celebrates once per sitting (persisted, like the web's localStorage key).
  useEffect(() => {
    if (!t?.targetMinutes || !['running', 'paused'].includes(t.phase) || recovery || stretch || clock.elapsed < t.targetMinutes * 60) return;
    const key = `muse.reading.target.${t.sessionId}`; if (celebrated.has(key)) return; celebrated.add(key);
    void AsyncStorage.getItem(key).then((seen) => { if (seen === 'reached') return; void AsyncStorage.setItem(key, 'reached'); celebrate({ kind: 'starburst', stars: 4, key, message: 'Your reading target is here. Keep going if the chapter calls.', detail: 'Your timer is now counting overtime.' }); void gentleReadingHaptic(); }).catch(() => undefined);
  }, [t?.sessionId, t?.targetMinutes, t?.phase, clock.elapsed >= (t?.targetMinutes ?? Infinity) * 60, !!recovery, !!stretch]);
  if (!t) return v.error ? <Text variant="meta" tone="urgency">{v.error}</Text> : null;
  const checkInOpen = ending && !!book && focused && checkInClosed !== `${t.sessionId}:${t.phase}`;
  const closeCheckIn = () => setCheckInClosed(`${t.sessionId}:${t.phase}`);
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        {book ? <Cover book={book} size={42} /> : null}
        <View style={{ flex: 1 }}>
          <Text variant="eyebrow" tone="muted">{ending ? 'Ready to save' : t.phase === 'paused' ? 'Paused' : 'Reading now'}</Text>
          <Text variant="heading" numberOfLines={1}>{book?.title ?? 'Your book'}</Text>
          <Text variant="numeric" color={clock.overtime ? theme.c.cardAccent : undefined} style={{ fontVariant: ['tabular-nums'] }}>{clock.label}</Text>
        </View>
      </View>
      {!ending ? (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
          <Button compact style={{ flex: 1 }} label={t.phase === 'running' ? 'Pause' : 'Resume'} icon={t.phase === 'running' ? 'pause' : 'play'} busy={v.busy} onPress={() => (t.phase === 'running' ? askStretch('pause', () => void pauseTimer()) : void resumeTimer())} />
          <Button compact kind="secondary" style={{ flex: 1 }} label="End sitting" onPress={() => askStretch('finish', () => void closeTimer())} />
          <Button compact kind="ghost" label="Discard" onPress={() => Alert.alert('Discard this session?', 'Nothing from this sitting is saved; a status change it made is restored.', [{ text: 'Keep it', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => void discardTimer(onBooks) }])} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
          <Button compact style={{ flex: 1 }} label="Save session" icon="bookmark" busy={v.busy} onPress={() => setCheckInClosed(null)} />
          {t.phase !== 'saving' ? <Button compact kind="secondary" style={{ flex: 1 }} label="Keep reading" icon="play" onPress={() => void resumeTimer()} /> : null}
          {t.phase !== 'saving' ? <Button compact kind="ghost" label="Discard" onPress={() => Alert.alert('Discard this session?', 'Nothing from this sitting is saved; a status change it made is restored.', [{ text: 'Keep it', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => void discardTimer(onBooks) }])} /> : null}
        </View>
      )}
      {v.error ? <Text variant="meta" tone="urgency">{v.error}</Text> : null}
      {note ? <Text variant="meta" tone="muted">{note}</Text> : null}
      {recovery ? <TimerRecovery key={`${recovery.stretch.start}:${recovery.stretch.open}`} stretch={recovery.stretch} timeZone={t.timeZone} bookTitle={book?.title ?? 'this book'} busy={v.busy} onClose={() => setRecovery(null)} onResolve={(r) => { const reason = recovery.reason; void resolveStretch(recovery.stretch, r, reason).then((out) => { if (!out) return; if ('next' in out && out.next) setRecovery({ reason: 'finish', stretch: out.next }); else { setRecovery(null); if ('message' in out && out.message) setNote(out.message); } }); }} /> : null}
      <MuseModal visible={checkInOpen} title="A little more of the story explored" onClose={closeCheckIn} onDone={() => book && void saveSitting(book, sessions, mode, Number(value || 0), notes, onBooks)} doneLabel="Save" doneDisabled={v.busy || (!value && t.phase !== 'saving')}>
        <Text variant="meta" tone="muted">{clock.label} · started on page {t.startingPage ?? 0}</Text>
        {t.phase !== 'saving' ? <>
          <Segmented value={mode} onChange={setMode} options={[{ value: 'position', label: 'I’m on page' }, { value: 'pages', label: 'Pages read' }]} />
          <Field keyboardType="number-pad" value={value} onChangeText={(x) => setValue(x.replace(/\D/g, ''))} placeholder={mode === 'position' ? String(t.startingPage ?? 0) : '0'} autoFocus />
          {book?.totalPages ? <Chip label={`I finished it (p. ${book.totalPages})`} onPress={() => { setMode('position'); setValue(String(book.totalPages)); }} /> : null}
          <Field label="A note, if you like" multiline value={notes} onChangeText={setNotes} maxLength={2000} />
        </> : <Text variant="body">Saving your session… tap Save to try again if it stalled.</Text>}
        <Button label="Save session" busy={v.busy} onPress={() => book && void saveSitting(book, sessions, mode, Number(value || 0), notes, onBooks)} />
        <Button kind="ghost" label="Keep reading" onPress={() => void resumeTimer()} disabled={t.phase === 'saving'} />
      </MuseModal>
    </Card>
  );
}

const celebrated = new Set<string>();
// lib/whimsy/reading-haptics: off unless chosen; the same key as the web, kept on this device.
const HAPTICS_KEY = 'muse.reading.haptics';
let hapticsOn: boolean | null = null;
const hapticsListeners = new Set<() => void>();
void AsyncStorage.getItem(HAPTICS_KEY).then((v) => { hapticsOn = v === 'on'; hapticsListeners.forEach((l) => l()); }).catch(() => undefined);
export function useReadingHaptics(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore((l) => { hapticsListeners.add(l); return () => hapticsListeners.delete(l); }, () => !!hapticsOn);
  return [on, (next) => { hapticsOn = next; hapticsListeners.forEach((l) => l()); void AsyncStorage.setItem(HAPTICS_KEY, next ? 'on' : 'off').catch(() => undefined); }];
}
async function gentleReadingHaptic() { if (!hapticsOn || AppState.currentState !== 'active') return; await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined); }

const hoursLabel = (seconds: number) => { const m = Math.round(seconds / 60), h = Math.floor(m / 60), r = m % 60; return h ? `${h} hour${h === 1 ? '' : 's'}${r ? ` ${r} minute${r === 1 ? '' : 's'}` : ''}` : `${r} minute${r === 1 ? '' : 's'}`; };
const localParts = (iso: string, zone: string) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };
const stretchClock = (iso: string, zone: string) => new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

/**
 * components/whimsy/TimerRecovery.tsx: asks before an uninterrupted stretch longer than the threshold is saved as
 * reading. Keeping it is a first-class answer; it can be corrected by when you stopped or how long you read, or that
 * stretch alone discarded. Nothing is discarded without a choice.
 */
function TimerRecovery({ stretch, timeZone, bookTitle, busy, onResolve, onClose }: { stretch: NonNullable<ReturnType<typeof unconfirmedLongStretch>>; timeZone: string; bookTitle: string; busy: boolean; onResolve: (r: StretchResolution) => void; onClose: () => void }) {
  const startMs = Date.parse(stretch.start), endMs = Date.parse(stretch.end);
  const [minutes, setMinutes] = useState(''), [stopAt, setStopAt] = useState(() => localParts(new Date(Math.min(endMs, startMs + 60 * 60000)).toISOString(), timeZone)), [mode, setMode] = useState<'end' | 'minutes'>('end'), [error, setError] = useState('');
  function correctedEnd() {
    if (mode === 'minutes') { const m = Number(minutes); if (!Number.isFinite(m) || m <= 0) throw Error('Enter how many minutes you read.'); const end = startMs + m * 60000; if (end > endMs) throw Error(`That is longer than the ${hoursLabel(stretch.seconds)} the timer ran.`); return new Date(end).toISOString(); }
    const end = Date.parse(localReadingInstant(stopAt.date, stopAt.time, timeZone)); if (end <= startMs) throw Error('Choose a time after the stretch began.'); if (end > endMs) throw Error('Choose a time before the timer stopped.'); return new Date(end).toISOString();
  }
  return (
    <MuseModal visible title="Were you reading the whole time?" onClose={onClose}>
      <Text variant="body">Your timer for <Text style={{ fontFamily: fonts.uiSemibold }}>{bookTitle}</Text> has been {stretch.open ? 'running' : 'recorded'} for <Text style={{ fontFamily: fonts.uiSemibold }}>{hoursLabel(stretch.seconds)}</Text> without a pause, since {stretchClock(stretch.start, timeZone)}.</Text>
      <Text variant="meta" tone="muted">Long reads are welcome. If the timer kept going after you stopped, correct this stretch; earlier reading in this session stays as it is.</Text>
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Button label={`Yes, keep ${hoursLabel(stretch.seconds)}`} busy={busy} onPress={() => onResolve({ kind: 'keep' })} />
      <Text variant="eyebrow" tone="muted">Correct this stretch</Text>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'end', label: 'I stopped at' }, { value: 'minutes', label: 'I read for' }]} />
      {mode === 'end' ? <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><DateField label="Date" value={stopAt.date} onChange={(d) => d && setStopAt({ ...stopAt, date: d })} /></View><View style={{ flex: 1 }}><TimeField label="Time" value={stopAt.time} onChange={(x) => x && setStopAt({ ...stopAt, time: x })} /></View></View>
        : <Field label="Minutes of reading in this stretch" keyboardType="number-pad" value={minutes} onChangeText={(x) => setMinutes(x.replace(/\D/g, ''))} />}
      <Button kind="secondary" label="Save correction" busy={busy} onPress={() => { try { setError(''); onResolve({ kind: 'end', end: correctedEnd() }); } catch (e) { setError(e instanceof Error ? e.message : 'Check the time.'); } }} />
      <Button kind="ghost" label="Discard this stretch only" disabled={busy} onPress={() => onResolve({ kind: 'discard' })} />
    </MuseModal>
  );
}

const presets = [5, 15, 30, 45, 60, 90];
/**
 * components/whimsy/BookSittingChoice.tsx (panel variant, phone rules in BookPage.css): Open or Timed sitting; timed
 * offers 5–90 minute presets or a custom 1–720; today's reading against the daily minutes goal; the target's estimated
 * end; and the gentle haptic preference. (The web's soft chime needs an audio module native Muse doesn't have yet.)
 */
export function SittingChoice({ books, sessions, goals, today, busy, heading, onStart }: { books: Book[]; sessions: ReadingSession[]; goals: ReadingGoal[]; today: string; busy: boolean; heading?: string; onStart: (targetMinutes?: number) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [mode, setMode] = useState<'timed' | 'open'>('open'), [duration, setDuration] = useState(15), [custom, setCustom] = useState(''), [now, setNow] = useState(Date.now());
  const [haptics, setHaptics] = useReadingHaptics();
  useEffect(() => { if (mode !== 'timed') return; const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, [mode]);
  const target = duration === 0 ? Number(custom) : duration, valid = Number.isInteger(target) && target >= 1 && target <= 720;
  const todayMinutes = (readingByDay(sessions).find((d) => d.date === today)?.seconds ?? 0) / 60;
  const daily = goals.filter((g) => g.period === 'day' && g.unit === 'minutes' && goalWindow(g, today).start <= today && goalWindow(g, today).end >= today).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const done = daily ? goalProgress(daily, books, sessions, today) : 0, remaining = daily ? Math.max(0, Math.ceil(daily.target - done)) : 0;
  const estimate = mode === 'timed' && valid ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(now + target * 60000)) : null;
  const tile = (selected: boolean) => ({ minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: selected ? c.selectedBorder : c.border, backgroundColor: selected ? c.washPrimary : c.surfaceControl, alignItems: 'center' as const, justifyContent: 'center' as const, flexBasis: '22%' as const, flexGrow: 1 });
  return (
    <LinearGradient accessibilityLabel="Choose a reading sitting" colors={[withA(mixColor(c.primary, 0.3, '#ffffff'), 0.4), 'rgba(255,255,255,.32)']} start={{ x: 0.07, y: 0.24 }} end={{ x: 0.93, y: 0.76 }} style={{ gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.border, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.85)' }}>
      {heading ? <Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.28), lineHeight: rem(1.28) * 1.2, color: c.text }}>{heading}</Text> : null}
      {/* .muse-book-sitting-modes: a pill with the chosen mode outlined in the selected ink over the edge gradient */}
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
        {([['open', 'Open sitting'], ['timed', 'Timed sitting']] as const).map(([m, label]) => {
          const on = mode === m;
          const text = <Text numberOfLines={1} style={{ fontFamily: on ? fonts.uiSemibold : fonts.ui, fontSize: 13.12, color: on ? c.selectedText : c.cardMuted }}>{label}</Text>;
          return (
            <Pressable key={m} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { setMode(m); setNow(Date.now()); }} style={{ flex: 1, minHeight: 38 }}>
              {on ? <LinearGradient colors={[withA(c.edge1, 0.22), withA(c.edge2, 0.24), withA(c.edge3, 0.2)]} locations={[0, 0.55, 1]} start={{ x: 0.05, y: 0.29 }} end={{ x: 0.95, y: 0.71 }} style={{ flex: 1, minHeight: 38, borderRadius: 999, borderWidth: 1, borderColor: c.selectedBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>{text}</LinearGradient>
                : <View style={{ flex: 1, minHeight: 38, borderRadius: 999, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>{text}</View>}
            </Pressable>
          );
        })}
      </View>
      {mode === 'timed' ? (
        <View accessibilityLabel="Target reading duration" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {presets.map((m) => <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: duration === m }} accessibilityLabel={`${m} minutes`} onPress={() => { setDuration(m); setNow(Date.now()); }} style={tile(duration === m)}><Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.1), lineHeight: rem(1.1) * 1.2, color: c.text }}>{m}</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.7), color: c.muted }}>min</Text></Pressable>)}
          <View style={[tile(duration === 0), { flexBasis: '47%', paddingHorizontal: 8 }]}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.7), color: c.muted }}>Custom</Text><TextInput accessibilityLabel="Custom duration in minutes" keyboardType="number-pad" placeholder="min" placeholderTextColor={c.muted} value={custom} onFocus={() => setDuration(0)} onChangeText={(x) => { setDuration(0); setCustom(x.replace(/\D/g, '').slice(0, 3)); setNow(Date.now()); }} style={{ width: '100%', textAlign: 'center', fontFamily: fonts.editorial, fontSize: rem(1.1), color: c.text, paddingVertical: 2 }} /></View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, rowGap: 2, paddingTop: 13, borderTopWidth: 1, borderColor: c.border }}>
        <Text style={{ fontFamily: fonts.editorialBold, fontSize: rem(0.86), lineHeight: rem(0.86) * 1.5, color: c.cardInk }}>{Math.floor(todayMinutes)} min read{daily ? ` · ${daily.target} min goal` : ''}</Text>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), lineHeight: rem(0.76) * 1.5, color: c.cardMuted }}>{daily ? remaining === 0 ? 'Daily goal reached ✦' : mode === 'timed' && valid && target >= remaining ? 'This sitting could complete your daily goal.' : `${remaining} min to your daily goal.` : 'No daily goal set. Every page still counts.'}</Text>
      </View>
      {estimate ? <Text variant="eyebrow" tone="muted">{target} min target · around {estimate}</Text> : null}
      <MuseButton primary height={50} disabled={busy || (mode === 'timed' && !valid)} label={busy ? 'Starting…' : `Begin ${mode === 'timed' ? `${valid ? target : ''} min` : 'reading'}`} onPress={() => onStart(mode === 'timed' ? target : undefined)} style={{ borderRadius: 999, boxShadow: `0 10px 24px ${withA(c.primary, 0.28)}` }} textStyle={{ fontFamily: fonts.ui, fontSize: 16 }} />
      {mode === 'timed' ? <Pressable accessibilityRole="switch" accessibilityState={{ checked: haptics }} onPress={() => setHaptics(!haptics)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}><View style={{ width: 18, height: 18, borderRadius: 5, borderWidth: 1, borderColor: haptics ? c.success : c.border, backgroundColor: haptics ? c.success : c.surfaceControl, alignItems: 'center', justifyContent: 'center' }}>{haptics ? <Text style={{ color: c.onAccent, fontSize: 12, lineHeight: 14 }}>✓</Text> : null}</View><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.text }}>Gentle haptic when you reach your target</Text></Pressable> : null}
    </LinearGradient>
  );
}
