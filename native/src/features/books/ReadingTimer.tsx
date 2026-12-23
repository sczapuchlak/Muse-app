import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, AppState, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import type { ReadingTimer } from '@/lib/whimsy/books';
import { bookPosition, closeRunningSegment, effectiveTimerSegments, sittingClock, resolveReadingProgress } from '@/lib/whimsy/books';
import { readReadingTimer, startBookReadingTimer, saveReadingTimer, discardReadingTimer } from '@/lib/whimsy/reading-timer';
import { saveWhimsyRecord } from '@/lib/whimsy/persistence';
import { shelfMove, openReadId, newCycleId } from '@/lib/whimsy/reading-cycles';
import { unconfirmedLongStretch, correctStretch } from '@/lib/whimsy/reading-stats';
import { fullBookRecord } from '@/lib/books/finish';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, Segmented } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { useTheme } from '@native/theme/ThemeProvider';
import { supabase } from '@native/lib/supabase';
import { Cover } from './shared';

/**
 * The Books reading timer, ported from components/whimsy/Bookshelf.tsx (timerAction, saveFinished, discardTimer) with
 * lib/whimsy/reading-timer.ts. The server row is the truth; every write carries the timer's revision and a command id
 * kept for retries, so a lost response never writes twice. Starting a To Be Read / finished / DNF book moves it to
 * Currently Reading in the same transaction (start_book_reading_timer); discarding restores the previous status.
 */
type View_ = { timer: ReadingTimer | null; loaded: boolean; busy: boolean; error: string };
let state: View_ = { timer: null, loaded: false, busy: false, error: '' };
const listeners = new Set<() => void>();
const emit = (p: Partial<View_>) => { state = { ...state, ...p }; listeners.forEach((l) => l()); };
const db = () => supabase();
let pending: { key: string; id: string } | null = null;
const commandFor = (key: string) => (pending?.key === key ? pending.id : (pending = { key, id: crypto.randomUUID() }).id);

export async function loadTimer() { try { emit({ timer: await readReadingTimer(db()), loaded: true, error: '' }); } catch { emit({ loaded: true, error: 'The reading timer could not load.' }); } }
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
  // The save sheet opens when a sitting ends and can always be closed: the sitting stays "Ready to save" on the card.
  // Only the card on the screen in front presents it (the Dashboard stays mounted under a pushed book page).
  const focused = useIsFocused();
  const [checkInClosed, setCheckInClosed] = useState<string | null>(null);
  useEffect(() => { if (v.timer?.phase !== 'running') return; const id = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(id); }, [v.timer?.phase]);
  const t = v.timer; if (!t) return v.error ? <Text variant="meta" tone="urgency">{v.error}</Text> : null;
  const book = books.find((b) => b.id === t.bookId);
  const clock = sittingClock(t, tick);
  const stretch = unconfirmedLongStretch(t, tick);
  const ending = t.phase === 'finishing' || t.phase === 'saving';
  const checkInOpen = ending && !!book && focused && checkInClosed !== `${t.sessionId}:${t.phase}`;
  const closeCheckIn = () => setCheckInClosed(`${t.sessionId}:${t.phase}`);
  const askStretch = (then: () => void) => stretch ? Alert.alert('Were you reading the whole time?', `This sitting ran ${Math.round(stretch.seconds / 60)} minutes without a pause.`, [
    { text: 'Yes, keep it', onPress: () => void keepStretch(stretch.start).then(then) },
    { text: 'I stopped after 30 min', onPress: () => void trimStretch(stretch, 30).then(then) },
    { text: 'Cancel', style: 'cancel' }]) : then();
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
          <Button compact style={{ flex: 1 }} label={t.phase === 'running' ? 'Pause' : 'Resume'} icon={t.phase === 'running' ? 'pause' : 'play'} busy={v.busy} onPress={() => (t.phase === 'running' ? (stretch?.open ? askStretch(() => void pauseTimer()) : void pauseTimer()) : void resumeTimer())} />
          <Button compact kind="secondary" style={{ flex: 1 }} label="End sitting" onPress={() => askStretch(() => void closeTimer())} />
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
      <Sheet visible={checkInOpen} title="A little more of the story explored" onClose={closeCheckIn} onDone={() => book && void saveSitting(book, sessions, mode, Number(value || 0), notes, onBooks)} doneLabel="Save" doneDisabled={v.busy || (!value && t.phase !== 'saving')}>
        <Text variant="meta" tone="muted">{clock.label} · started on page {t.startingPage ?? 0}</Text>
        {t.phase !== 'saving' ? <>
          <Segmented value={mode} onChange={setMode} options={[{ value: 'position', label: 'I’m on page' }, { value: 'pages', label: 'Pages read' }]} />
          <Field keyboardType="number-pad" value={value} onChangeText={(x) => setValue(x.replace(/\D/g, ''))} placeholder={mode === 'position' ? String(t.startingPage ?? 0) : '0'} autoFocus />
          {book?.totalPages ? <Chip label={`I finished it (p. ${book.totalPages})`} onPress={() => { setMode('position'); setValue(String(book.totalPages)); }} /> : null}
          <Field label="A note, if you like" multiline value={notes} onChangeText={setNotes} maxLength={2000} />
        </> : <Text variant="body">Saving your session… tap Save to try again if it stalled.</Text>}
        <Button label="Save session" busy={v.busy} onPress={() => book && void saveSitting(book, sessions, mode, Number(value || 0), notes, onBooks)} />
        <Button kind="ghost" label="Keep reading" onPress={() => void resumeTimer()} disabled={t.phase === 'saving'} />
      </Sheet>
    </Card>
  );
}
