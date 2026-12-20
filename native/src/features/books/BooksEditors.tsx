import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { goalIdeas, type GoalIdea } from '@/lib/whimsy/reading-goals';
import { readPlanEntries, planCount, shiftPeriod, periodLabel, type PlanEntry } from '@/lib/books/reading-plans';
import { Icon } from '@native/components/Icon';
import { withAlpha } from '@native/theme/ink';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReadingGoal, ReadingSession } from '@/lib/whimsy/models';
import { saveWhimsyRecord, deleteWhimsyRecord } from '@/lib/whimsy/persistence';
import { challengeFor } from '@/lib/whimsy/reading-challenge';
import { activeDailyGoal, withTarget, DAILY_PRESETS } from '@/lib/whimsy/daily-goal';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { MuseModal } from '@native/components/MuseModal';
import { DateField, TimeField } from '@native/components/DateField';
import { localReadingInstant } from '@/lib/whimsy/books';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, Segmented } from '@native/components/Controls';
import { supabase } from '@native/lib/supabase';
import { GradientText, MuseButton, rem } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

type Kind = 'year' | 'month' | 'daily';
const monthEnd = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y!, mo!, 0)).toISOString().slice(0, 10); };

type Draft = { timeframe: Kind; period: string; target: number; every: boolean };
const LIMITS: Record<Kind, [number, number]> = { year: [1, 1000], month: [1, 100], daily: [1, 720] };
const UNIT: Record<Kind, [string, string]> = { year: ['book', 'books'], month: ['book', 'books'], daily: ['minute', 'minutes'] };
const monthName = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${m}-01T12:00:00Z`));
/**
 * components/whimsy/goals/NewGoalSheet.tsx as a compact bottom panel: start from an idea or build your own (Year, Month,
 * Every day), then one number. Saves exactly as Bookshelf.saveGoalDraft does: the year's Reading Challenge, a month goal
 * (just that month, or every month from it, retiring the month's pinned goal), or the daily minutes target with history.
 * `initial` 'ideas' opens on the ideas; a timeframe opens its form (editing when that goal already exists).
 */
export function GoalSheet({ visible, goals, today, initial = 'ideas', onClose, onSaved }: { visible: boolean; goals: ReadingGoal[]; today: string; initial?: Kind | 'ideas'; onClose: () => void; onSaved: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const year = today.slice(0, 4), month = today.slice(0, 7);
  const [entries, setEntries] = useState<PlanEntry[]>([]);
  useEffect(() => { if (visible) void readPlanEntries(supabase()).then(setEntries).catch(() => undefined); }, [visible]);
  const plannedNow = planCount(entries, 'month', month);
  const existingFor = (k: Kind): ReadingGoal | null => k === 'year' ? challengeFor(goals, year) : k === 'daily' ? activeDailyGoal(goals) : goals.find((g) => g.period === 'month' && g.unit === 'books' && g.start.slice(0, 7) === month) ?? null;
  const start = (timeframe: Kind, idea?: GoalIdea): Draft => ({ timeframe, period: timeframe === 'year' ? year : timeframe === 'month' ? month : today, target: idea?.target ?? (timeframe === 'year' ? 24 : timeframe === 'month' ? Math.max(plannedNow, 2) : 20), every: idea?.every ?? false });
  const [draft, setDraft] = useState<Draft | null>(null), [editing, setEditing] = useState<ReadingGoal | null>(null);
  const [problem, setProblem] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setProblem('');
    if (initial === 'ideas') { setDraft(null); setEditing(null); return; }
    const ex = existingFor(initial); setEditing(ex);
    setDraft({ ...start(initial), ...(ex ? { target: ex.target, every: initial === 'month' ? !!ex.recurs : false } : null) });
  }, [visible, initial]); // eslint-disable-line react-hooks/exhaustive-deps
  const fail = (e: unknown, fallback: string) => { const m = (e as { message?: unknown } | null)?.message; setProblem(typeof m === 'string' && m ? m : fallback); };
  async function save() {
    if (!draft || busy) return;
    const [lo, hi] = LIMITS[draft.timeframe];
    if (!Number.isInteger(draft.target) || draft.target < lo || draft.target > hi) { setProblem(`Choose a whole number from ${lo} to ${hi}.`); return; }
    setBusy(true); setProblem('');
    try {
      if (draft.timeframe === 'year') {
        const ex = editing ?? goals.find((g) => g.period === 'year' && g.unit === 'books' && !g.recurs && g.start.slice(0, 4) === draft.period) ?? null;
        const record = ex ? { id: ex.id, period: ex.period, start: ex.start, end: ex.end, unit: ex.unit, target: draft.target, recurs: false } : { id: crypto.randomUUID(), period: 'year' as const, start: `${draft.period}-01-01`, end: `${draft.period}-12-31`, unit: 'books' as const, target: draft.target, recurs: false };
        await saveWhimsyRecord(supabase(), 'goals', { record: record as never, expectedRevision: ex?.revision ?? 0, commandId: crypto.randomUUID() });
      } else if (draft.timeframe === 'month') {
        const m = draft.period, books = (g: ReadingGoal) => g.period === 'month' && g.unit === 'books' && g.start.slice(0, 7) === m;
        const pinned = goals.find((g) => books(g) && !g.recurs), repeating = goals.find((g) => books(g) && g.recurs), ex = draft.every ? repeating : pinned;
        const record = { id: ex?.id ?? crypto.randomUUID(), period: 'month' as const, start: `${m}-01`, end: monthEnd(m), unit: 'books' as const, target: draft.target, recurs: draft.every };
        await saveWhimsyRecord(supabase(), 'goals', { record: record as never, expectedRevision: ex?.revision ?? 0, commandId: crypto.randomUUID() });
        if (draft.every && pinned) await deleteWhimsyRecord(supabase(), 'goals', pinned.id, pinned.revision, crypto.randomUUID());
      } else {
        const ex = activeDailyGoal(goals);
        const record = { id: ex?.id ?? crypto.randomUUID(), period: 'day' as const, start: ex?.start ?? today, end: ex?.end ?? today, unit: 'minutes' as const, recurs: true, ...withTarget(ex, draft.target, today) };
        await saveWhimsyRecord(supabase(), 'goals', { record: record as never, expectedRevision: ex?.revision ?? 0, commandId: crypto.randomUUID() });
      }
      onSaved(); onClose();
    } catch (e) { fail(e, 'The goal could not be saved.'); } finally { setBusy(false); }
  }
  async function remove() {
    if (!editing || busy) return; setBusy(true);
    try { await deleteWhimsyRecord(supabase(), 'goals', editing.id, editing.revision, crypto.randomUUID()); onSaved(); onClose(); }
    catch (e) { fail(e, 'The goal could not be removed.'); } finally { setBusy(false); }
  }
  const edge = (label: string, on: boolean, onPress: () => void, wide?: boolean) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: wide ? 40 : 36, minWidth: wide ? 96 : undefined, paddingHorizontal: wide ? 18 : 14, borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: on ? 'transparent' : withAlpha(c.text, 0.22), backgroundColor: c.surfaceControl }}>
      {on ? <LinearGradient colors={[c.pop, c.primary, c.secondary]} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={{ position: 'absolute', inset: 0 }} /> : null}
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: on ? c.onAccent : c.text }}>{label}</Text>
    </Pressable>);
  const round = (label: string, glyph: React.ReactNode, onPress: () => void, disabled?: boolean) => <Pressable accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceControl, borderWidth: 1, borderColor: c.border, opacity: disabled ? 0.4 : 1 }}>{glyph}</Pressable>;
  const tf = (t: Kind) => (t === 'year' ? 'Year' : t === 'month' ? 'Month' : 'Every day');
  const ideas = goalIdeas(today, plannedNow);
  return (
    <MuseDrawer compact visible={visible} title={editing ? 'Edit goal' : 'New goal'} onClose={onClose}>
      {!draft ? (
        <>
          <View><Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.4), color: c.text }}>Start from an idea</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.88), color: c.muted, marginTop: 2 }}>You can edit these</Text></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 4 }}>
            {ideas.map((idea) => (
              <Pressable key={idea.id} onPress={() => setDraft(start(idea.timeframe, idea))} style={{ width: 160, minHeight: 92, gap: 4, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
                <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.98), lineHeight: rem(0.98) * 1.2, color: c.text }}>{idea.title}</Text>
                <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted }}>{idea.detail}</Text>
              </Pressable>))}
          </ScrollView>
          <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.muted }}>Or…</Text>
          <View><Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.4), color: c.text }}>Build your own goal</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.88), color: c.muted, marginTop: 2 }}>What timeframe?</Text></View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['year', 'month', 'daily'] as Kind[]).map((t) => edge(tf(t), false, () => setDraft(start(t)), true))}</View>
        </>
      ) : (
        <View style={{ gap: 14, alignItems: 'center' }}>
          {!editing ? <View style={{ alignSelf: 'stretch' }}><Segmented value={draft.timeframe} options={(['year', 'month', 'daily'] as Kind[]).map((t) => ({ value: t, label: tf(t) }))} onChange={(t: Kind) => { setDraft({ ...start(t), target: draft.timeframe === t ? draft.target : start(t).target }); setProblem(''); }} /></View> : null}
          {draft.timeframe !== 'daily' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              {round(`Previous ${draft.timeframe}`, <Text style={{ fontSize: 18, color: c.text }}>‹</Text>, () => setDraft({ ...draft, period: shiftPeriod(draft.timeframe as 'year' | 'month', draft.period, -1) }), !!editing || (draft.timeframe === 'year' ? draft.period <= year : draft.period <= month))}
              <View style={{ minWidth: 110, alignItems: 'center' }}><GradientText colors={[c.pop, c.primary, c.secondary]} fontFamily={fonts.editorial} fontSize={rem(1.3)}>{draft.timeframe === 'year' ? draft.period : periodLabel('month', draft.period)}</GradientText></View>
              {round(`Next ${draft.timeframe}`, <Text style={{ fontSize: 18, color: c.text }}>›</Text>, () => setDraft({ ...draft, period: shiftPeriod(draft.timeframe as 'year' | 'month', draft.period, 1) }), !!editing)}
            </View>) : null}
          <View style={{ alignItems: 'center', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              {round('Fewer', <Icon name="minus" size={16} />, () => { setDraft({ ...draft, target: Math.max(LIMITS[draft.timeframe][0], (Number.isNaN(draft.target) ? 0 : draft.target) - (draft.timeframe === 'daily' ? 5 : 1)) }); setProblem(''); })}
              <TextInput accessibilityLabel="Target" keyboardType="number-pad" value={Number.isNaN(draft.target) ? '' : String(draft.target)} onChangeText={(t) => { const d = t.replace(/\D/g, ''); setDraft({ ...draft, target: d === '' ? Number.NaN : Number(d) }); setProblem(''); }}
                style={{ width: 96, paddingVertical: 2, borderBottomWidth: 2, borderColor: withAlpha(c.primary, 0.6), fontFamily: fonts.editorial, fontSize: 48, lineHeight: 54, textAlign: 'center', color: c.text }} />
              {round('More', <Icon name="plus" size={16} />, () => { setDraft({ ...draft, target: Math.min(LIMITS[draft.timeframe][1], (Number.isNaN(draft.target) ? 0 : draft.target) + (draft.timeframe === 'daily' ? 5 : 1)) }); setProblem(''); })}
            </View>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.92), color: c.muted }}>{draft.target === 1 ? UNIT[draft.timeframe][0] : UNIT[draft.timeframe][1]}{draft.timeframe === 'daily' ? ' a day' : draft.timeframe === 'year' ? ` in ${draft.period}` : draft.every ? ' every month' : ` in ${monthName(draft.period)}`}</Text>
          </View>
          {draft.timeframe === 'month' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>{edge(`Just ${monthName(draft.period)}`, !draft.every, () => setDraft({ ...draft, every: false }))}{edge(`Every month from ${monthName(draft.period)}`, draft.every, () => setDraft({ ...draft, every: true }))}</View> : null}
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), lineHeight: rem(0.82) * 1.45, color: c.muted, textAlign: 'center', maxWidth: 320 }}>{draft.timeframe === 'year' ? 'Every finished read counts, rereads included, in the year you finish it.' : draft.timeframe === 'month' ? 'Every read you finish that month counts. A month without a goal uses its Reading Plan as the goal.' : 'Time comes from your saved reading sessions. Past days keep the goal they had.'}</Text>
          {problem ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.urgency }}>{problem}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
            <MuseButton label={busy ? 'Saving…' : editing ? 'Save goal' : 'Start this goal'} primary disabled={busy} style={{ paddingHorizontal: 18 }} onPress={() => void save()} />
            {initial === 'ideas' ? <MuseButton label="Back to ideas" style={{ paddingHorizontal: 18 }} onPress={() => { setDraft(null); setProblem(''); }} /> : null}
            {editing ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void remove()} style={{ paddingHorizontal: 6, minHeight: 44, justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: c.primary }}>Remove goal</Text></Pressable> : null}
          </View>
        </View>
      )}
    </MuseDrawer>
  );
}

/** Edit or delete one saved reading session (the web's session editor fields: pages, page range, minutes, notes). */
export function SessionSheet({ session, onClose, onSaved }: { session: ReadingSession | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ pages: '', start: '', end: '', minutes: '', notes: '', date: '', time: '' });
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  // The sitting's local start time in its own time zone (Bookshelf.tsx saveManualSession: oldTime).
  const clockOf = (s: ReadingSession) => s.activeSegments[0] ? new Intl.DateTimeFormat('en-GB', { timeZone: s.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(s.activeSegments[0].start)) : '12:00';
  const secondsOf = (s: ReadingSession) => s.activeSegments.reduce((n, g) => n + Math.max(0, (Date.parse(g.end) - Date.parse(g.start)) / 1000), 0);
  useEffect(() => {
    if (!session) return; setError('');
    setF({ pages: String(session.pages ?? 0), start: session.startingPage !== undefined ? String(session.startingPage) : '', end: session.endingPage !== undefined ? String(session.endingPage) : '', minutes: String(Math.round(secondsOf(session) / 60)), notes: session.notes ?? '', date: session.date, time: clockOf(session) });
  }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!session) return null;
  async function save() {
    if (busy) return;
    const minutes = Number(f.minutes), sp = f.start ? Number(f.start) : undefined, ep = f.end ? Number(f.end) : undefined;
    if (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440) { setError('Minutes must be between 0 and 1440.'); return; }
    if (sp !== undefined && ep !== undefined && ep < sp) { setError('The ending page comes before the starting page.'); return; }
    const old = session!;
    // Day, start time and minutes unchanged: keep the timer's own segments. Otherwise one stretch from the new start.
    const timingUnchanged = old.date === f.date && clockOf(old) === f.time && Math.round(secondsOf(old) / 60) === minutes;
    let activeSegments = old.activeSegments;
    try {
      if (!timingUnchanged) { if (minutes > 0) { const start = localReadingInstant(f.date, f.time || '12:00', old.timeZone); activeSegments = [{ start, end: new Date(Date.parse(start) + minutes * 60000).toISOString() }]; } else activeSegments = []; }
    } catch (e) { setError(e instanceof Error ? e.message : 'Enter a valid day and time.'); return; }
    const pages = sp !== undefined && ep !== undefined ? ep - sp : Number(f.pages) || 0;
    const { revision, ...rest } = old as ReadingSession & { revision: number };
    const record = { ...rest, date: f.date, pages, activeSegments, ...(sp !== undefined ? { startingPage: sp } : {}), ...(ep !== undefined ? { endingPage: ep } : {}), notes: f.notes.trim() || undefined };
    setBusy(true); setError('');
    try { await saveWhimsyRecord(supabase(), 'sessions', { record: record as never, expectedRevision: revision, commandId: crypto.randomUUID() }); onSaved(); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'The session could not be saved.'); }
    finally { setBusy(false); }
  }
  return (
    <MuseModal visible title="Edit session" onClose={onClose}>
      <View style={{ gap: 12 }}>
        <DateField label="Day" value={f.date} onChange={(d) => d && setF({ ...f, date: d })} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}><TimeField label="Start time" required value={f.time || '12:00'} onChange={(t) => setF({ ...f, time: t ?? '12:00' })} /></View>
          <View style={{ flex: 1 }}><Field label="Active minutes" keyboardType="number-pad" value={f.minutes} onChangeText={(t) => setF({ ...f, minutes: t.replace(/\D/g, '') })} /></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="From page" keyboardType="number-pad" value={f.start} onChangeText={(t) => setF({ ...f, start: t.replace(/\D/g, '') })} /></View>
          <View style={{ flex: 1 }}><Field label="To page" keyboardType="number-pad" value={f.end} onChangeText={(t) => setF({ ...f, end: t.replace(/\D/g, '') })} /></View>
        </View>
        {!f.start || !f.end ? <Field label="Pages" keyboardType="number-pad" value={f.pages} onChangeText={(t) => setF({ ...f, pages: t.replace(/\D/g, '') })} /> : null}
        <Field label="Notes" multiline value={f.notes} onChangeText={(notes) => setF({ ...f, notes })} maxLength={2000} />
        {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
        <Button label={busy ? 'Saving…' : 'Save session'} disabled={busy} onPress={save} />
        <Button kind="danger" label="Delete session" onPress={() => Alert.alert('Delete this session?', 'Its minutes and pages leave your history.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void deleteWhimsyRecord(supabase(), 'sessions', session.id, (session as ReadingSession & { revision: number }).revision, crypto.randomUUID()).then(() => { onSaved(); onClose(); }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'The session could not be deleted.')) }])} />
      </View>
    </MuseModal>
  );
}

/**
 * DailyGoalModal (components/whimsy/DailyGoalCard.tsx): Daily reading goal — six preset tiles or any whole number of
 * minutes, saved with withTarget so past days keep the target they were judged on; Remove daily goal when one exists.
 */
export function DailyGoalSheet({ goals, today, onClose, onSaved }: { goals: ReadingGoal[]; today: string; onClose: () => void; onSaved: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const existing = activeDailyGoal(goals), current = existing ? existing.target : null;
  const [value, setValue] = useState<number | null>(current ?? 20);
  const [custom, setCustom] = useState(current && !(DAILY_PRESETS as readonly number[]).includes(current) ? String(current) : '');
  const [problem, setProblem] = useState(''), [busy, setBusy] = useState(false);
  const customNumber = custom.trim() === '' ? null : Number(custom);
  async function save() {
    const n = customNumber ?? value;
    if (!n || !Number.isFinite(n) || n < 1 || n > 720 || !Number.isInteger(n)) { setProblem('Choose a whole number of minutes from 1 to 720.'); return; }
    if (busy) return; setBusy(true); setProblem('');
    try {
      const record = { id: existing?.id ?? crypto.randomUUID(), period: 'day' as const, start: existing?.start ?? today, end: existing?.end ?? today, unit: 'minutes' as const, recurs: true, ...withTarget(existing, n, today) };
      await saveWhimsyRecord(supabase(), 'goals', { record: record as never, expectedRevision: existing?.revision ?? 0, commandId: crypto.randomUUID() });
      onSaved(); onClose();
    } catch (e) { const m = (e as { message?: unknown } | null)?.message; setProblem(typeof m === 'string' && m ? m : 'The goal could not be saved.'); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!existing || busy) return; setBusy(true);
    try { await deleteWhimsyRecord(supabase(), 'goals', existing.id, existing.revision, crypto.randomUUID()); onSaved(); onClose(); }
    catch (e) { const m = (e as { message?: unknown } | null)?.message; setProblem(typeof m === 'string' && m ? m : 'The goal could not be removed.'); }
    finally { setBusy(false); }
  }
  return (
    <MuseDrawer compact visible title="Daily reading goal" onClose={onClose}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.86), lineHeight: rem(0.86) * 1.45, color: c.muted }}>How many minutes would feel good most days? Time comes from your saved sessions. Past days keep the goal they had.</Text>
      <View accessibilityLabel="Minutes per day" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {DAILY_PRESETS.map((n) => { const on = customNumber === null && value === n; return (
          <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${n} minutes`} onPress={() => { setValue(n); setCustom(''); setProblem(''); }}
            style={({ pressed }) => ({ flexBasis: '31%', flexGrow: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: pressed ? c.washSecondary : c.surfaceSubtle })}>
            {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
            <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.4), lineHeight: rem(1.4), color: on ? c.selectedText : c.text, fontVariant: ['tabular-nums'] }}>{n}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.68), color: c.muted }}>min</Text>
          </Pressable>); })}
      </View>
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.text }}>Or a custom number</Text>
        <TextInput accessibilityLabel="Or a custom number" keyboardType="number-pad" value={custom} placeholder="e.g. 25" placeholderTextColor={c.muted} maxLength={3} onChangeText={(t) => { setCustom(t.replace(/\D/g, '')); setProblem(''); }}
          style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16 }} />
      </View>
      {problem ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.urgency }}>{problem}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <MuseButton label={busy ? 'Saving…' : current ? 'Save goal' : 'Start this goal'} primary disabled={busy} style={{ paddingHorizontal: 18 }} onPress={() => void save()} />
        <MuseButton label="Cancel" style={{ paddingHorizontal: 18 }} onPress={onClose} />
        {existing ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void remove()} style={{ paddingHorizontal: 6, minHeight: 44, justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: c.primary }}>Remove daily goal</Text></Pressable> : null}
      </View>
    </MuseDrawer>
  );
}

/** .muse-dv3-today-count b: today's minutes in the editorial gradient numeral. */
export function GradientCount({ n, size = 1.4 }: { n: number; size?: number }) {
  const { theme: { c } } = useTheme();
  return <GradientText colors={[c.pop, c.primary, c.secondary]} fontFamily={fonts.editorialSemibold} fontSize={rem(size)} height={rem(size) * 1.15}>{String(n)}</GradientText>;
}
