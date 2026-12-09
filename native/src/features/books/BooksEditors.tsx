import React, { useEffect, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReadingGoal, ReadingSession } from '@/lib/whimsy/models';
import { saveWhimsyRecord, deleteWhimsyRecord } from '@/lib/whimsy/persistence';
import { challengeFor } from '@/lib/whimsy/reading-challenge';
import { activeDailyGoal, withTarget, DAILY_PRESETS } from '@/lib/whimsy/daily-goal';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, Segmented } from '@native/components/Controls';
import { supabase } from '@native/lib/supabase';
import { GradientText, MuseButton, rem } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

type Kind = 'year' | 'month' | 'daily';
const monthEnd = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y!, mo!, 0)).toISOString().slice(0, 10); };

/**
 * Reading goals, as the web's goal sheet: the year's book challenge (challengeFor), a month's book goal, and the daily
 * minutes goal (activeDailyGoal + withTarget, so the target history the web keeps is preserved). Same records and
 * revision checks via saveWhimsyRecord / deleteWhimsyRecord.
 */
export function GoalSheet({ visible, goals, today, initial = 'year', onClose, onSaved }: { visible: boolean; goals: ReadingGoal[]; today: string; initial?: Kind; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState<Kind>(initial);
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');
  const year = today.slice(0, 4), month = today.slice(0, 7);
  const existing: ReadingGoal | null = kind === 'year' ? challengeFor(goals, year) : kind === 'daily' ? activeDailyGoal(goals) : goals.find((g) => g.period === 'month' && g.unit === 'books' && g.start === `${month}-01`) ?? null;
  useEffect(() => { if (visible) { setKind(initial); setError(''); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setTarget(existing ? String(kind === 'daily' ? (existing as ReadingGoal).target : existing.target) : ''); }, [kind, existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  async function save() {
    const n = Number(target);
    if (!Number.isInteger(n) || n < 1 || n > 100000) { setError('Choose a whole number.'); return; }
    const base = kind === 'year' ? { period: 'year' as const, start: `${year}-01-01`, end: `${year}-12-31`, unit: 'books' as const }
      : kind === 'month' ? { period: 'month' as const, start: `${month}-01`, end: monthEnd(month), unit: 'books' as const }
      : { period: 'day' as const, start: existing?.start ?? today, end: existing?.end ?? today, unit: 'minutes' as const };
    const daily = kind === 'daily' ? withTarget(activeDailyGoal(goals), n, today) : { target: n };
    const record = { ...(existing ?? {}), id: existing?.id ?? crypto.randomUUID(), ...base, ...daily, recurs: true };
    try { await saveWhimsyRecord(supabase(), 'goals', { record: record as never, expectedRevision: existing?.revision ?? 0, commandId: crypto.randomUUID() }); onSaved(); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'The goal could not be saved.'); }
  }
  return (
    <MuseDrawer visible={visible} title="Reading goal" onClose={onClose}>
      <Segmented value={kind} onChange={setKind} options={[{ value: 'year', label: `${year} challenge` }, { value: 'month', label: 'This month' }, { value: 'daily', label: 'Daily' }]} />
      <Field label={kind === 'daily' ? 'Minutes a day' : 'Books'} keyboardType="number-pad" value={target} onChangeText={(t) => setTarget(t.replace(/\D/g, ''))} />
      {kind === 'daily' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{DAILY_PRESETS.map((p) => <Chip key={p} label={`${p} min`} selected={Number(target) === p} onPress={() => setTarget(String(p))} />)}</View> : null}
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Button label={existing ? 'Save goal' : 'Set goal'} onPress={save} />
      {existing ? <Button kind="danger" label="Remove goal" onPress={() => Alert.alert('Remove this goal?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void deleteWhimsyRecord(supabase(), 'goals', existing.id, existing.revision, crypto.randomUUID()).then(() => { onSaved(); onClose(); }).catch(() => setError('Not removed.')) }])} /> : null}
    </MuseDrawer>
  );
}

/** Edit or delete one saved reading session (the web's session editor fields: pages, page range, minutes, notes). */
export function SessionSheet({ session, onClose, onSaved }: { session: ReadingSession | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ pages: '', start: '', end: '', minutes: '', notes: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    if (!session) return; setError('');
    const secs = session.activeSegments.reduce((n, s) => n + Math.max(0, (Date.parse(s.end) - Date.parse(s.start)) / 1000), 0);
    setF({ pages: String(session.pages ?? 0), start: session.startingPage !== undefined ? String(session.startingPage) : '', end: session.endingPage !== undefined ? String(session.endingPage) : '', minutes: String(Math.round(secs / 60)), notes: session.notes ?? '' });
  }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!session) return null;
  async function save() {
    const minutes = Number(f.minutes), sp = f.start ? Number(f.start) : undefined, ep = f.end ? Number(f.end) : undefined;
    if (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440) { setError('Minutes must be between 0 and 1440.'); return; }
    if (sp !== undefined && ep !== undefined && ep < sp) { setError('The ending page comes before the starting page.'); return; }
    const first = session!.activeSegments[0];
    const segStart = first?.start ?? `${session!.date}T12:00:00.000Z`;
    const activeSegments = minutes > 0 ? [{ start: segStart, end: new Date(Date.parse(segStart) + minutes * 60000).toISOString() }] : [];
    const pages = sp !== undefined && ep !== undefined ? ep - sp : Number(f.pages) || 0;
    const { revision, ...rest } = session as ReadingSession & { revision: number };
    const record = { ...rest, pages, activeSegments, ...(sp !== undefined ? { startingPage: sp } : {}), ...(ep !== undefined ? { endingPage: ep } : {}), notes: f.notes.trim() || undefined };
    try { await saveWhimsyRecord(supabase(), 'sessions', { record: record as never, expectedRevision: revision, commandId: crypto.randomUUID() }); onSaved(); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'The session could not be saved.'); }
  }
  return (
    <MuseDrawer visible title="Reading session" onClose={onClose} onDone={save}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="From page" keyboardType="number-pad" value={f.start} onChangeText={(t) => setF({ ...f, start: t.replace(/\D/g, '') })} /></View>
        <View style={{ flex: 1 }}><Field label="To page" keyboardType="number-pad" value={f.end} onChangeText={(t) => setF({ ...f, end: t.replace(/\D/g, '') })} /></View>
        <View style={{ flex: 1 }}><Field label="Minutes" keyboardType="number-pad" value={f.minutes} onChangeText={(t) => setF({ ...f, minutes: t.replace(/\D/g, '') })} /></View>
      </View>
      {!f.start || !f.end ? <Field label="Pages" keyboardType="number-pad" value={f.pages} onChangeText={(t) => setF({ ...f, pages: t.replace(/\D/g, '') })} /> : null}
      <Field label="Notes" multiline value={f.notes} onChangeText={(notes) => setF({ ...f, notes })} maxLength={2000} />
      {error ? <Text variant="meta" tone="urgency">{error}</Text> : null}
      <Button label="Save session" onPress={save} />
      <Button kind="danger" label="Delete session" onPress={() => Alert.alert('Delete this session?', 'Its minutes and pages leave your history.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void deleteWhimsyRecord(supabase(), 'sessions', session.id, (session as ReadingSession & { revision: number }).revision, crypto.randomUUID()).then(() => { onSaved(); onClose(); }).catch(() => setError('Not deleted.')) }])} />
    </MuseDrawer>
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
    <MuseDrawer visible title="Daily reading goal" onClose={onClose}>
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
