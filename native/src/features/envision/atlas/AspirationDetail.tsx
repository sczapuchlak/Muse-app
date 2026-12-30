import { openEnvision } from '../openEnvision';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { pickLine } from '@/lib/celebration-copy';
import { dateLabel } from '@/lib/dates';
import type { PlannedTask } from '@/lib/models';
import type { RitualState } from '@/lib/rituals';
import type { Book } from '@/lib/whimsy/models';
import type { Tables } from '@/lib/database.types';
import { loadBoards } from '@/lib/vision-boards/persistence';
import { statusLabels, type Aspiration, type Completion, type Milestone } from '@/lib/aspirations/models';
import { canRenew, habitConsistency, milestoneProgress, nextPeriod, progressHistory, renewalChain, renewedAspiration, type Progress } from '@/lib/aspirations/progress';
import { activePriorities, primaryAreaOf, relatedOf, secondaryAreasOf, targetYears, type Priority } from '@/lib/aspirations/atlas';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Button, Field, tap } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useCelebrate } from '@native/components/NativeCelebrations';
import { MenuButton } from '@native/features/books/Library';
import { FutureLogToggle } from '@native/features/futurelog/refs';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { BucketPhoto } from '../BucketList';
import { A, Atlas, useAtlas } from './store';
import { ProgressRing, periodLabel, progressText } from './parts';
import { ShareToStream } from '@native/features/stream-share/ShareToStream';
import type { BoardImage } from '@/lib/constellation-board';
import { useAddPhotos } from '@native/features/private-images/useAddPhotos';
import { removePrivateImages } from '@native/features/private-images/pickPrivateImages';

function H({ children, extra }: { children: React.ReactNode; extra?: string }) {
  const { theme } = useTheme();
  return <Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: theme.c.text }}>{children}{extra ? <Text variant="meta" tone="muted"> · {extra}</Text> : null}</Text>;
}
function Link({ label, onPress, disabled, danger }: { label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" disabled={disabled} hitSlop={6} onPress={onPress} style={{ minHeight: 32, justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: danger ? theme.c.urgency : theme.c.link }}>{label}</Text></Pressable>;
}
/** A <details> disclosure: a quiet summary row that opens in place. */
function Details({ summary, initiallyOpen, onOpen, children }: { summary: string; initiallyOpen?: boolean; onOpen?: () => void; children: React.ReactNode }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(!!initiallyOpen);
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: theme.c.divider, paddingTop: 6, gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { const n = !open; setOpen(n); if (n) onOpen?.(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34 }}>
        <View style={{ transform: [{ rotate: open ? '0deg' : '-90deg' }] }}><Icon name="chevron" size={13} color={theme.c.muted} /></View>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: theme.c.text }}>{summary}</Text>
      </Pressable>
      {open ? children : null}
    </View>
  );
}
function Inline({ value, onChange, placeholder, button, onSubmit, disabled, label, keyboard }: { value: string; onChange: (v: string) => void; placeholder: string; button: string; onSubmit: () => void; disabled?: boolean; label: string; keyboard?: 'decimal-pad' }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={theme.c.muted} onSubmitEditing={onSubmit} keyboardType={keyboard}
        style={{ fontFamily: fonts.ui, flex: 1, minHeight: 40, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 14 }} />
      <MuseButton label={button} height={40} disabled={disabled} onPress={onSubmit} />
    </View>
  );
}

/**
 * One aspiration, opened (AspirationDetail.tsx): cover, where it sits in the Atlas, progress, milestones, journal,
 * supporting habits, linked tasks, books and inspiration, the journey and finishing.
 */
export function AspirationDetail({ a, progress, ritualState, tasks, books, today, years, onAchieve, onKeepsake, onEdit, onClose, onOpen }: {
  a: Aspiration; progress: Progress; ritualState: RitualState; tasks: PlannedTask[]; books: Book[]; today: string; years: number[];
  onAchieve: () => void; onKeepsake: () => void; onEdit: () => void; onClose: () => void; onOpen: (id: string) => void;
}) {
  const s = useAtlas();
  const { theme } = useTheme();
  const celebrate = useCelebrate();
  const router = useRouter();
  const busy = s.saving;
  const [value, setValue] = useState(''), [note, setNote] = useState(''), [on, setOn] = useState(today), [newMilestone, setNewMilestone] = useState('');
  const [editingMilestone, setEditingMilestone] = useState<string | null>(null), [habitPick, setHabitPick] = useState(''), [taskSearch, setTaskSearch] = useState('');
  const [events, setEvents] = useState<Tables<'aspiration_events'>[]>([]);
  useEffect(() => { let live = true; if (PREVIEW) return; void supabase().from('aspiration_events').select('*').eq('aspiration_id', a.id).order('occurred_at', { ascending: false }).then(({ data }) => { if (live && data) setEvents(data); }); return () => { live = false; }; }, [a.id, a.revision]);
  const journal = s.updates.filter((u) => u.aspirationId === a.id).sort((x, y) => y.recordedOn.localeCompare(x.recordedOn) || y.createdAt.localeCompare(x.createdAt));
  const history = progressHistory(a, s.updates), m = milestoneProgress(a), openEnded = a.planningStyle === 'practice' || a.planningStyle === 'exploration', valued = !openEnded && (a.progressKind === 'numeric' || a.progressKind === 'manual');
  const save = (patch: Partial<Aspiration>) => A.save({ ...a, ...patch });
  const areaLabel = s.areas.find((x) => x.id === primaryAreaOf(a.id, s.links))?.label;
  const periods = renewalChain(a, s.aspirations);
  const renewLabel = canRenew(a, s.aspirations) ? periodLabel({ ...a, ...(() => { const p = nextPeriod(a)!; return { startDate: p.start, targetDate: p.target }; })() }) : null;
  async function renew() { const next = renewedAspiration(a, crypto.randomUUID(), new Date().toISOString()); const saved = await A.save({ ...next, celebrated: [] }); if (saved) { const area = primaryAreaOf(a.id, s.links); if (area) await Atlas.setArea(saved.id, area, Number(today.slice(0, 4))); onOpen(saved.id); } }
  async function record() {
    const v = value === '' ? null : Number(value); if (v === null && !note.trim()) return;
    if (v !== null && (!Number.isFinite(v) || v < 0 || (a.progressKind === 'manual' && v > 100))) return;
    if (await A.addUpdate({ id: crypto.randomUUID(), aspirationId: a.id, recordedOn: on, value: v, note: note.trim() || null, milestoneId: null })) { setValue(''); setNote(''); }
  }
  async function toggleMilestone(ms: Milestone) {
    const done = !ms.completedOn, next = a.milestones.map((x) => (x.id === ms.id ? { ...x, completedOn: done ? today : undefined } : x));
    const saved = await save({ milestones: next });
    if (saved && done) { celebrate({ kind: 'starburst', stars: 5, message: pickLine('aspirationMilestone'), detail: ms.title, key: `aspiration:${a.id}:m:${ms.id}` }); void A.addUpdate({ id: crypto.randomUUID(), aspirationId: a.id, recordedOn: today, value: null, note: null, milestoneId: ms.id }); }
  }
  const move = (i: number, d: -1 | 1) => { const next = [...a.milestones], j = i + d; if (j < 0 || j >= next.length) return; [next[i], next[j]] = [next[j]!, next[i]!]; void save({ milestones: next }); };
  const linkedTasks = a.taskIds.map((id) => tasks.find((t) => t.id === id)).filter((t): t is PlannedTask => !!t);
  const candidates = taskSearch.trim().length >= 2 ? tasks.filter((t) => !a.taskIds.includes(t.id) && t.title.toLowerCase().includes(taskSearch.trim().toLowerCase())).slice(0, 8) : [];
  const habits = a.ritualIds.map((id) => habitConsistency(ritualState, id, today)).filter((h): h is NonNullable<typeof h> => !!h);
  const open = a.status !== 'completed' && a.status !== 'archived' && a.status !== 'discontinued';
  const confirmDelete = () => Alert.alert('Delete this aspiration and its journal?', 'Linked habits, tasks and books are kept.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void A.remove(a).then((ok) => { if (ok) onClose(); }) }]);
  const spMax = a.progressKind === 'manual' ? 100 : Math.max(a.target ?? 0, ...history.map((h) => h.value));
  return (
    <Sheet visible title={`${a.icon ? `${a.icon} ` : ''}${a.title}`} onClose={onClose} doneLabel="Done" onDone={onClose}>
      {a.cover ? <BucketPhoto image={a.cover} full style={{ width: '100%', aspectRatio: 16 / 7, borderRadius: 16 }} /> : null}
      <AspirationPhoto a={a} field="cover" add="Add a cover" change="Change cover" remove="Remove cover" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999, backgroundColor: withAlpha(a.status === 'completed' ? theme.c.warm : theme.c.primary, 0.16) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: theme.c.text }}>{statusLabels[a.status]}</Text></View>
        <Text variant="meta" tone="muted" style={{ flexShrink: 1 }}>{areaLabel ?? `Uncategorized · ${a.category}`}{a.targetDate ? ` · by ${dateLabel(a.targetDate)}` : a.targetPeriod ? ` · target ${a.targetPeriod}` : a.timeframe === 'someday' ? ' · someday' : a.timeframe === 'ongoing' ? ' · ongoing' : ' · no deadline'}{a.completedOn ? ` · finished ${dateLabel(a.completedOn)}` : ''}</Text>
      </View>
      {periods.length > 1 ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}><Text variant="eyebrow" tone="muted">Periods</Text>{periods.map((p) => <MuseButton key={p.id} label={`${periodLabel(p)}${p.completedOn ? ' ✓' : ''}`} selected={p.id === a.id} disabled={p.id === a.id} height={32} onPress={() => onOpen(p.id)} />)}</View> : null}
      <AtlasDetailPanel a={a} today={today} years={years} onOpen={onOpen} />
      {a.motivation ? <View style={{ gap: 4 }}><H>Why this matters</H><View style={{ borderLeftWidth: 3, borderLeftColor: theme.c.primary, paddingLeft: 11 }}><Text variant="quote">{a.motivation}</Text></View></View> : null}
      {a.mantra ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18, color: theme.c.text, textAlign: 'center' }}>“{a.mantra}”</Text> : null}
      {a.description ? <Text variant="body" tone="muted">{a.description}</Text> : null}
      {!openEnded ? (
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <ProgressRing percent={progress.percent} accent={a.accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: theme.c.text }}>{progressText(a, progress)}</Text>
            <Text variant="meta" tone="muted">{progress.automatic ? `Counted automatically from ${progress.source}` : 'Updated by you'}{progress.note ? ` · ${progress.note}` : ''}</Text>
            {a.connection?.kind === 'reading-challenge' ? <Link label="Edit the challenge in Reading Atlas" onPress={() => router.push('/books?tab=atlas' as never)} /> : null}
          </View>
        </View>
      ) : null}
      {!openEnded && history.length > 1 ? (
        <View accessibilityLabel="Progress over time" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 44 }}>
          {history.slice(-12).map((p, i) => <View key={i} accessibilityLabel={`${dateLabel(p.date)}: ${p.value}`} style={{ flex: 1, height: `${spMax ? Math.max(4, (p.value / spMax) * 100) : 4}%`, borderRadius: 3, backgroundColor: mixColor(theme.c.primary, 0.55 + (i / 24)) }} />)}
        </View>
      ) : null}
      {valued && open ? (
        <View style={{ gap: 8 }}>
          <H>Record progress</H>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Field label={a.progressKind === 'manual' ? 'Percent done' : `Where you are${a.unit ? ` (${a.unit})` : ''}`} keyboardType="decimal-pad" value={value} onChangeText={setValue} /></View>
            <View style={{ flex: 1 }}><DateField label="On" value={on} onChange={(d) => setOn(d && d <= today ? d : today)} /></View>
          </View>
          <Field label="Note · optional" maxLength={1000} value={note} placeholder="What changed?" onChangeText={setNote} />
          <MuseButton label="Add to the journal" height={40} disabled={busy || (value === '' && !note.trim())} onPress={() => void record()} />
        </View>
      ) : null}
      {!valued && open ? <View style={{ gap: 6 }}><H>Add a note</H><Inline label="Note" value={note} onChange={setNote} placeholder="A small win, a snag, a thought" button="Add" disabled={busy || !note.trim()} onSubmit={() => void record()} /></View> : null}

      <AspirationLists aspirationId={a.id} />
      <RelatedBooks aspirationId={a.id} books={books} />
      <RelatedInspiration aspirationId={a.id} />
      <View style={{ gap: 6 }}>
        <H extra={m.total ? `${m.done} of ${m.total}` : undefined}>Milestones</H>
        {a.milestones.length ? a.milestones.map((ms, i) => (
          <View key={ms.id} style={{ gap: 6, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: theme.c.divider }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!ms.completedOn }} disabled={busy} onPress={() => { tap(); void toggleMilestone(ms); }} style={{ flexDirection: 'row', gap: 9, flex: 1, minHeight: 32 }}>
                <View style={{ width: 18, height: 18, marginTop: 2, borderRadius: 5, borderWidth: 1.5, borderColor: ms.completedOn ? theme.c.primary : theme.c.muted, backgroundColor: ms.completedOn ? theme.c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{ms.completedOn ? <Icon name="check" size={12} color="#fff" /> : null}</View>
                <Text variant="body" style={{ flex: 1, color: ms.completedOn ? theme.c.muted : theme.c.text, textDecorationLine: ms.completedOn ? 'line-through' : 'none' }}>{ms.title}
                  {ms.completedOn ? <Text variant="meta" tone="muted"> · {dateLabel(ms.completedOn)}</Text> : ms.targetDate ? <Text variant="meta" tone="muted"> · by {dateLabel(ms.targetDate)}</Text> : null}
                  {ms.weight && ms.weight !== 1 ? <Text variant="meta" tone="muted"> · counts ×{ms.weight}</Text> : null}</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <FutureLogToggle compact source={{ kind: 'milestone', id: `${a.id}:${ms.id}` }} title={ms.title} date={ms.targetDate ?? null} />
                <Link label="Edit" disabled={busy} onPress={() => setEditingMilestone(editingMilestone === ms.id ? null : ms.id)} />
                <Link label="↑" disabled={busy || i === 0} onPress={() => move(i, -1)} />
                <Link label="↓" disabled={busy || i === a.milestones.length - 1} onPress={() => move(i, 1)} />
                <Link label="×" disabled={busy} onPress={() => void save({ milestones: a.milestones.filter((x) => x.id !== ms.id) })} />
              </View>
            </View>
            {editingMilestone !== ms.id && (ms.description || ms.notes || ms.taskId) ? <View style={{ paddingLeft: 27, gap: 2 }}>
              {ms.description ? <Text variant="body">{ms.description}</Text> : null}{ms.notes ? <Text variant="meta" tone="muted">{ms.notes}</Text> : null}
              {ms.taskId ? (() => { const t = tasks.find((x) => x.id === ms.taskId); return <Text variant="meta" tone="muted">Task: {t ? `${t.complete ? '✓ ' : ''}${t.title}` : 'no longer in the Planner'}</Text>; })() : null}
            </View> : null}
            {editingMilestone === ms.id ? <MilestoneForm milestone={ms} tasks={linkedTasks} busy={busy} onCancel={() => setEditingMilestone(null)} onSave={(next) => void save({ milestones: a.milestones.map((x) => (x.id === ms.id ? next : x)) }).then((x) => { if (x) setEditingMilestone(null); })} /> : null}
          </View>
        )) : <Text variant="meta" tone="muted">{a.progressKind === 'milestones' ? 'Break it into a few steps. Progress follows them.' : 'Optional: a few steps along the way.'}</Text>}
        {open ? <Inline label="New milestone" value={newMilestone} onChange={setNewMilestone} placeholder="Add a milestone" button="Add" disabled={busy || !newMilestone.trim()} onSubmit={() => { if (newMilestone.trim()) void save({ milestones: [...a.milestones, { id: crypto.randomUUID(), title: newMilestone.trim().slice(0, 120) }] }).then((x) => { if (x) setNewMilestone(''); }); }} /> : null}
      </View>

      <Details summary={`Related rituals${habits.length ? ` (${habits.length})` : ''}`} initiallyOpen={habits.length > 0}>
        <H>Supporting habits</H>
        <Text variant="meta" tone="muted">Habits show their own consistency here. They don’t move this aspiration’s progress.</Text>
        {habits.map((h) => (
          <View key={h.ritual.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: theme.c.text }}>{h.ritual.name}</Text><Text variant="meta" tone="muted">{h.opportunities ? `Met ${h.complete} of ${h.opportunities} ${h.unit} in the last 30 days` : 'No scheduled days in the last 30'}{h.streak.count ? ` · ${h.streak.count} in a row` : ''}</Text></View>
            <Link label="Unlink" disabled={busy} onPress={() => void save({ ritualIds: a.ritualIds.filter((id) => id !== h.ritual.id) })} />
          </View>
        ))}
        {ritualState.rituals.some((r) => !a.ritualIds.includes(r.id) && r.status !== 'archived') ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <MenuButton label="Link a habit" trigger={ritualState.rituals.find((r) => r.id === habitPick)?.name ?? 'Link a habit…'} value={habitPick} style={{ flex: 1 }} options={ritualState.rituals.filter((r) => !a.ritualIds.includes(r.id) && r.status !== 'archived').map((r) => ({ id: r.id, label: r.name }))} onSelect={setHabitPick} />
            <MuseButton label="Link" height={38} disabled={busy || !habitPick} onPress={() => void save({ ritualIds: [...a.ritualIds, habitPick] }).then((x) => { if (x) setHabitPick(''); })} />
          </View>
        ) : null}
      </Details>
      <Details summary={`Related Planner tasks${a.taskIds.length ? ` (${a.taskIds.length})` : ''}`} initiallyOpen={a.taskIds.length > 0}>
        <H extra={linkedTasks.length ? `${linkedTasks.filter((t) => t.complete).length} of ${linkedTasks.length} done` : undefined}>Planner tasks</H>
        {linkedTasks.map((t) => (
          <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: t.complete ? theme.c.muted : theme.c.text }}>{t.complete ? '✓ ' : ''}{t.title}</Text><Text variant="meta" tone="muted">{t.complete ? 'Done' : t.plannedDate ? `Planned ${dateLabel(t.plannedDate)}` : 'Not scheduled'}</Text></View>
            <Link label="Unlink" disabled={busy} onPress={() => void save({ taskIds: a.taskIds.filter((id) => id !== t.id) })} />
          </View>
        ))}
        {a.taskIds.length > linkedTasks.length ? <Text variant="meta" tone="muted">{a.taskIds.length - linkedTasks.length} linked task{a.taskIds.length - linkedTasks.length === 1 ? ' is' : 's are'} no longer in the Planner.</Text> : null}
        <Field accessibilityLabel="Find a Planner task" value={taskSearch} placeholder="Link a Planner task…" onChangeText={setTaskSearch} />
        {candidates.map((t) => <Link key={t.id} label={t.title} disabled={busy} onPress={() => void save({ taskIds: [...a.taskIds, t.id] }).then((x) => { if (x) setTaskSearch(''); })} />)}
        <Text variant="meta" tone="muted">Linking never changes or moves the task; unlinking never deletes it.</Text>
      </Details>

      {journal.length ? <View style={{ gap: 4 }}><H>Journal</H>{journal.map((u) => { const ms = u.milestoneId ? a.milestones.find((x) => x.id === u.milestoneId) : null; return (
        <View key={u.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 3 }}>
          <Text variant="meta" tone="muted" style={{ width: 92 }}>{dateLabel(u.recordedOn).replace(/^\w+, /, '')}</Text>
          <Text variant="body" style={{ flex: 1 }}>{ms ? `Milestone: ${ms.title}` : u.milestoneId ? 'Milestone completed' : ''}{u.value !== null ? `${a.progressKind === 'manual' ? `${u.value}%` : `${u.value}${a.unit ? ` ${a.unit}` : ''}`}` : ''}{u.note ? `${u.value !== null || ms ? ' · ' : ''}${u.note}` : ''}</Text>
          <Link label="×" disabled={busy} onPress={() => void A.removeUpdate(u.id)} />
        </View>
      ); })}</View> : null}
      {events.length ? <Details summary="The journey">{events.map((e) => (
        <View key={e.id} style={{ flexDirection: 'row', gap: 8 }}><Text variant="meta" tone="muted" style={{ width: 92 }}>{dateLabel(e.occurred_at.slice(0, 10)).replace(/^\w+, /, '')}</Text>
          <Text variant="body" style={{ flex: 1 }}>{e.kind === 'created' ? 'Aspiration created' : e.kind === 'status' ? `Status changed from ${e.before_value} to ${e.after_value}` : e.kind === 'target_period' ? `Target period ${e.after_value ? `changed to ${e.after_value}` : 'cleared'}` : `Target date ${e.after_value ? `changed to ${dateLabel(e.after_value)}` : 'cleared'}`}</Text></View>
      ))}</Details> : null}

      {a.status === 'completed' ? (
        <View style={{ flexDirection: 'row', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: mixColor(theme.c.warm, 0.45, theme.c.border), backgroundColor: mixColor(theme.c.warm, 0.1) }}>
          {a.keepsake ? <BucketPhoto image={a.keepsake} style={{ width: 84, height: 84, borderRadius: 12 }} /> : null}
          <View style={{ flex: 1, gap: 6 }}>
            <H>Looking back</H>
            {a.completion?.meaningful ? <View><Text variant="meta" tone="muted">What made it meaningful</Text><Text variant="body">{a.completion.meaningful}</Text></View> : null}
            {a.completion?.learned ? <View><Text variant="meta" tone="muted">What I learned about myself</Text><Text variant="body">{a.completion.learned}</Text></View> : null}
            {a.completion?.feels ? <View><Text variant="meta" tone="muted">How it feels</Text><Text variant="body">{a.completion.feels}</Text></View> : null}
            {a.reflection ? <Text variant="body">{a.reflection}</Text> : null}
            <Link label={a.completion || a.keepsake ? 'Edit your keepsake' : 'Add words or a photo to remember it by'} onPress={onKeepsake} />
          </View>
        </View>
      ) : null}
      {s.error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.error}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center', paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.c.divider }}>
        {open ? <Button compact label="Mark achieved" disabled={busy} onPress={onAchieve} /> : null}
        {renewLabel ? <MuseButton label={`Renew for ${renewLabel}`} height={38} disabled={busy} onPress={() => void renew()} /> : null}
        <MuseButton label="Edit" height={38} onPress={onEdit} />
        <FutureLogToggle source={{ kind: 'aspiration', id: a.id }} title={a.title} date={a.targetDate} />
        {a.status !== 'archived' ? <ShareToStream kind="aspiration" id={a.id} category="celebrating" variant="text" /> : null}
        {a.status === 'active' ? <Link label="Pause" disabled={busy} onPress={() => void save({ status: 'paused' })} /> : null}
        {a.status === 'paused' || a.status === 'planned' ? <Link label={a.status === 'paused' ? 'Resume' : 'Start'} disabled={busy} onPress={() => void save({ status: 'active' })} /> : null}
        {a.status === 'completed' ? <Link label="Reopen" disabled={busy} onPress={() => void save({ status: 'active', completedOn: null })} /> : null}
        {open ? <Link label="No longer pursuing" disabled={busy} onPress={() => void save({ status: 'discontinued' })} /> : null}
        {a.status === 'discontinued' ? <Link label="Pursue again" disabled={busy} onPress={() => void save({ status: 'active' })} /> : null}
        {a.status !== 'archived' ? <Link label="Archive" disabled={busy} onPress={() => void save({ status: 'archived' })} /> : <Link label="Restore" disabled={busy} onPress={() => void save({ status: a.completedOn ? 'completed' : 'active' })} />}
        <Link label="Delete…" danger onPress={confirmDelete} />
      </View>
    </Sheet>
  );
}

/** Where an aspiration sits in the Life Atlas: its Life Area(s), the years it was chosen for, related aspirations, numbers. */
function AtlasDetailPanel({ a, today, years, onOpen }: { a: Aspiration; today: string; years: number[]; onOpen: (id: string) => void }) {
  const s = useAtlas();
  const { theme } = useTheme();
  const primary = primaryAreaOf(a.id, s.links), secondary = secondaryAreasOf(a.id, s.links);
  const label = (id: string) => s.areas.find((x) => x.id === id)?.label ?? 'An earlier area';
  const mine = s.priorities.filter((p) => p.aspiration_id === a.id).sort((x, y) => x.year - y.year), active = activePriorities(mine), removed = mine.filter((p) => p.removed_at);
  const related = relatedOf(a.id, s.related).map((id) => s.aspirations.find((x) => x.id === id)).filter((x): x is Aspiration => !!x);
  const thisYear = Number(today.slice(0, 4)), due = targetYears(a), working = s.saving || s.busy;
  const [earlier, setEarlier] = useState(false);
  const block = (title: string, children: React.ReactNode) => <View style={{ gap: 6 }}><Text variant="eyebrow" tone="muted">{title}</Text>{children}</View>;
  return (
    <View style={{ gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
      {block('Life Area', <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <MenuButton label="Life Area" icon="envision" height={34} trigger={primary ? label(primary) : 'Choose a Life Area'} value={primary ?? ''} options={[...s.areas.filter((x) => !x.archived || x.id === primary).map((x) => ({ id: x.id, label: x.label })), ...(primary ? [{ id: '', label: 'No Life Area' }] : [])]} onSelect={(id) => void Atlas.setArea(a.id, id || null, thisYear)} />
        {secondary.map((id) => <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 10, paddingRight: 4, minHeight: 30, borderRadius: 999, borderWidth: 1, borderColor: theme.c.border }}><Text variant="meta">Also {label(id)}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Stop linking ${a.title} to ${label(id)}`} disabled={working} hitSlop={6} onPress={() => void Atlas.unlinkArea(a.id, id)}><Icon name="close" size={12} color={theme.c.muted} /></Pressable></View>)}
        {primary ? <MenuButton label="Also nurtures" icon="plus" height={34} trigger="Also nurtures…" value={'' as string} options={s.areas.filter((x) => !x.archived && x.id !== primary && !secondary.includes(x.id)).map((x) => ({ id: x.id, label: x.label }))} onSelect={(id) => void Atlas.addSecondary(a.id, id)} /> : null}
      </View>)}
      {block('Years', <>
        <Text variant="meta" tone="muted">Choosing a year is separate from a target date{due.length ? ` (this one is due in ${due.join(', ')})` : ''}. Past years keep their own record.</Text>
        {active.map((p) => <YearRow key={p.id} p={p} a={a} areaLabel={label} busy={working} />)}
        <MenuButton label="Add to a year" icon="calendar" height={34} trigger={active.length ? 'Another year…' : 'Choose a year'} value={'' as string} options={years.filter((y) => !active.some((p) => p.year === y)).map((y) => ({ id: String(y), label: String(y) }))} onSelect={(id) => void Atlas.chooseForYear(a, Number(id), primary)} style={{ alignSelf: 'flex-start' }} />
        {removed.length ? <><Link label={`${earlier ? '▾' : '▸'} Earlier plans (${removed.length})`} onPress={() => setEarlier(!earlier)} />{earlier ? removed.map((p) => <Text key={p.id} variant="meta" tone="muted">{p.year} · {p.aspiration_name}{p.area_name ? ` · ${p.area_name}` : ''} · taken out {p.removed_at?.slice(0, 10)}</Text>) : null}</> : null}
      </>)}
      {block('Related aspirations', <>
        {related.map((r) => <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Link label={r.title} onPress={() => onOpen(r.id)} /><Pressable accessibilityRole="button" accessibilityLabel={`Unrelate ${r.title}`} disabled={working} hitSlop={8} onPress={() => void Atlas.unrelate(a.id, r.id)}><Icon name="close" size={12} color={theme.c.muted} /></Pressable></View>)}
        <MenuButton label="Relate an aspiration" icon="link" height={34} trigger="Relate an aspiration…" value={'' as string} options={s.aspirations.filter((x) => x.id !== a.id && !related.includes(x) && x.status !== 'archived').map((x) => ({ id: x.id, label: x.title }))} onSelect={(id) => void Atlas.relate(a.id, id)} style={{ alignSelf: 'flex-start' }} />
        <Text variant="meta" tone="muted">A light connection, like “Learn to sew” and “Make my first cosplay”. Each keeps its own progress.</Text>
      </>)}
      {a.progressKind !== 'binary' && a.planningStyle !== 'practice' && a.planningStyle !== 'exploration' ? (
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: a.showProgress !== false, disabled: working }} disabled={working} onPress={() => void A.save({ ...a, showProgress: a.showProgress === false })} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View style={{ width: 20, height: 20, borderRadius: 5, marginTop: 1, borderWidth: 1.5, borderColor: a.showProgress !== false ? theme.c.primary : theme.c.muted, backgroundColor: a.showProgress !== false ? theme.c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{a.showProgress !== false ? <Icon name="check" size={13} color="#fff" /> : null}</View>
          <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: theme.c.text }}>Show numbers</Text><Text variant="meta" tone="muted">Turn off if a percentage doesn’t fit how this one grows. Milestones and notes stay.</Text></View>
        </Pressable>
      ) : null}
    </View>
  );
}
function YearRow({ p, a, areaLabel, busy }: { p: Priority; a: Aspiration; areaLabel: (id: string) => string; busy: boolean }) {
  const { theme } = useTheme();
  const [note, setNote] = useState(p.note), [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{p.year}</Text>
        {p.aspiration_name !== a.title || (p.area_name && p.area_id !== null && areaLabel(p.area_id) !== p.area_name) ? <Text variant="meta" tone="muted">{p.aspiration_name !== a.title ? `Planned as “${p.aspiration_name}”` : ''}{p.area_name && p.area_id !== null && areaLabel(p.area_id) !== p.area_name ? ` · planned under ${p.area_name}` : ''}</Text> : null}
        <Link label={p.note ? 'Year note' : 'Add a year note'} onPress={() => setOpen(!open)} />
        <Link label={`Take out of ${p.year}`} disabled={busy} onPress={() => void Atlas.unchooseForYear(a.id, p.year)} />
      </View>
      {!open && p.note ? <Text variant="body" tone="muted">{p.note}</Text> : null}
      {open ? <View style={{ gap: 6 }}><Field accessibilityLabel={`Note for ${p.year}`} multiline maxLength={2000} value={note} onChangeText={setNote} /><MuseButton label="Save note" height={36} disabled={busy} onPress={() => void Atlas.notePriority(p, note).then((x) => { if (x) setOpen(false); })} /></View> : null}
    </View>
  );
}

/** Lists that support this aspiration (ListsSurfaces → AspirationLists): "Supporting spaces". */
function AspirationLists({ aspirationId }: { aspirationId: string }) {
  const router = useRouter();
  const [lists, setLists] = useState<{ id: string; title: string; icon: string | null }[]>([]);
  useEffect(() => {
    let live = true; if (PREVIEW) return;
    void supabase().from('lists').select('id,title,icon').eq('aspiration_id', aspirationId).eq('is_template', false).then(({ data, error }) => { if (live && !error && data) setLists(data as { id: string; title: string; icon: string | null }[]); });
    return () => { live = false; };
  }, [aspirationId]);
  if (!lists.length) return null;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 }}><Text variant="meta" tone="muted">Supporting spaces:</Text>{lists.map((l) => <Link key={l.id} label={`${l.icon ? `${l.icon} ` : ''}${l.title}`} onPress={() => router.push(`/notes?view=lists&list=${l.id}` as never)} />)}</View>;
}

function RelatedBooks({ aspirationId, books }: { aspirationId: string; books: Book[] }) {
  const { theme } = useTheme();
  const router = useRouter();
  const [links, setLinks] = useState<Tables<'aspiration_books'>[]>([]), [loaded, setLoaded] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function load() { if (loaded || PREVIEW) { setLoaded(true); return; } const r = await supabase().from('aspiration_books').select('*').eq('aspiration_id', aspirationId).order('created_at'); if (r.error) setError(r.error.message); else { setLinks(r.data); setLoaded(true); setError(''); } }
  async function add(id: string) { const book = books.find((b) => b.id === id); if (!book) return; setBusy(true); const r = await supabase().from('aspiration_books').insert({ aspiration_id: aspirationId, book_id: id, book_name: book.title }).select('*').single(); if (r.error) setError(r.error.message); else { setLinks((l) => [...l, r.data]); setError(''); } setBusy(false); }
  async function remove(id: string) { setBusy(true); const r = await supabase().from('aspiration_books').delete().eq('id', id); if (r.error) setError(r.error.message); else { setLinks((l) => l.filter((x) => x.id !== id)); setError(''); } setBusy(false); }
  return (
    <Details summary={`Related books${links.length ? ` (${links.length})` : ''}`} onOpen={() => void load()}>
      {error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{error}</Text> : null}
      {loaded ? <>
        {links.map((l) => { const book = books.find((b) => b.id === l.book_id); return (
          <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>{book ? <Link label={l.book_name} onPress={() => router.push(`/books/${book.id}` as never)} /> : <Text variant="body">{l.book_name} · no longer available</Text>}{book && book.title !== l.book_name ? <Text variant="meta" tone="muted">Now: {book.title}</Text> : null}</View>
            <Link label="Unlink" disabled={busy} onPress={() => void remove(l.id)} />
          </View>
        ); })}
        <MenuButton label="Link a book" trigger="Link a book" value={'' as string} options={books.filter((b) => !links.some((l) => l.book_id === b.id)).map((b) => ({ id: b.id, label: b.title }))} onSelect={(id) => void add(id)} style={{ alignSelf: 'flex-start' }} />
        <Text variant="meta" tone="muted">Books stay in your library; linking never changes reading progress.</Text>
      </> : null}
    </Details>
  );
}

/** Load other modules only when requested; these records remain with their owners. */
function RelatedInspiration({ aspirationId }: { aspirationId: string }) {
  const { theme } = useTheme();
  const router = useRouter();
  const [loaded, setLoaded] = useState(false), [error, setError] = useState('');
  const [dreams, setDreams] = useState<{ id: string; title: string }[]>([]), [boards, setBoards] = useState<{ id: string; title: string }[]>([]);
  async function load() {
    if (loaded) return; if (PREVIEW) { setLoaded(true); return; }
    try {
      const [d, b] = await Promise.all([supabase().from('bucket_entries').select('id,title').eq('aspiration_id', aspirationId), loadBoards(supabase())]);
      if (d.error) throw d.error;
      setDreams(d.data); setBoards(b.filter((board) => board.elements.some((el) => el.link?.kind === 'aspiration' && el.link.id === aspirationId)).map(({ id, title }) => ({ id, title }))); setLoaded(true); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Related inspiration could not be loaded.'); }
  }
  return (
    <Details summary="Related inspiration" onOpen={() => void load()}>
      {error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{error}</Text> : null}
      {loaded ? <>
        {!dreams.length && !boards.length ? <Text variant="meta" tone="muted">No Bucket List dreams or Vision Board pieces are linked yet.</Text> : null}
        {dreams.map((d) => <Link key={d.id} label={`Bucket List · ${d.title}`} onPress={() => openEnvision('/envision?view=bucket')} />)}
        {boards.map((b) => <Link key={b.id} label={`Vision Board · ${b.title}`} onPress={() => openEnvision(`/envision?view=vision-boards&board=${b.id}`)} />)}
      </> : null}
      <Text variant="meta" tone="muted">Link a dream or a board piece from its own editor.</Text>
    </Details>
  );
}

/** Details for one milestone: target date, description, notes, weight and a linked task. */
function MilestoneForm({ milestone, tasks, busy, onSave, onCancel }: { milestone: Milestone; tasks: PlannedTask[]; busy: boolean; onSave: (m: Milestone) => void; onCancel: () => void }) {
  const { theme } = useTheme();
  const [m, setM] = useState<Milestone>(milestone); const set = (p: Partial<Milestone>) => setM((x) => ({ ...x, ...p }));
  const weightOk = m.weight === undefined || (m.weight > 0 && m.weight <= 100);
  const submit = () => {
    if (!m.title.trim() || !weightOk) return;
    onSave({ id: m.id, title: m.title.trim().slice(0, 120), ...(m.completedOn ? { completedOn: m.completedOn } : {}), ...(m.targetDate ? { targetDate: m.targetDate } : {}), ...(m.description?.trim() ? { description: m.description.trim().slice(0, 500) } : {}), ...(m.notes?.trim() ? { notes: m.notes.trim().slice(0, 1000) } : {}), ...(m.weight && m.weight !== 1 ? { weight: m.weight } : {}), ...(m.taskId ? { taskId: m.taskId } : {}) });
  };
  return (
    <View style={{ gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border }}>
      <Field label="Milestone" maxLength={120} value={m.title} onChangeText={(title) => set({ title })} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}><DateField label="Target date" optional value={m.targetDate} onChange={(d) => set({ targetDate: d })} /></View>
        <View style={{ flex: 1 }}><Field label="Counts as · steps" keyboardType="decimal-pad" value={m.weight === undefined ? '1' : String(m.weight)} onChangeText={(v) => set({ weight: v === '' ? undefined : Number(v) })} /></View>
      </View>
      <Field label="Description · optional" maxLength={500} value={m.description ?? ''} onChangeText={(description) => set({ description })} />
      <Field label="Notes · optional" multiline maxLength={1000} value={m.notes ?? ''} onChangeText={(notes) => set({ notes })} />
      <Text variant="label">Linked task <Text variant="meta" tone="muted">· from this aspiration’s Planner tasks</Text></Text>
      <MenuButton label="Linked task" trigger={tasks.find((t) => t.id === m.taskId)?.title ?? 'None'} value={m.taskId ?? ''} options={[{ id: '', label: 'None' }, ...tasks.map((t) => ({ id: t.id, label: t.title }))]} onSelect={(id) => set({ taskId: id || undefined })} style={{ alignSelf: 'flex-start' }} />
      {!weightOk ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>A milestone counts as between 0.5 and 100 steps.</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><MuseButton label="Save milestone" height={38} disabled={busy || !m.title.trim() || !weightOk} onPress={submit} /><Link label="Cancel" onPress={onCancel} /></View>
    </View>
  );
}

const prompts: { key: keyof Completion; label: string }[] = [
  { key: 'meaningful', label: 'What made this moment meaningful?' },
  { key: 'learned', label: 'What did you learn about yourself?' },
  { key: 'feels', label: 'How does it feel to have done this?' },
];
/**
 * Web changeCover / keepsake: upload under the aspiration's id, save the record, then remove the old image from storage
 * (a failed cleanup is reported, never undone).
 */
function AspirationPhoto({ a, field, add, change, remove }: { a: Aspiration; field: 'cover' | 'keepsake'; add: string; change: string; remove: string }) {
  const s = useAtlas();
  const { theme } = useTheme();
  const photos = useAddPhotos(a.id), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const current = a[field];
  async function set(next: BoardImage | null) {
    setBusy(true); setError('');
    const saved = await A.save({ ...a, [field]: next });
    if (!saved) setError(field === 'cover' ? 'The cover was not saved. Please retry.' : 'The keepsake was not saved. Please retry.');
    else if (current && current.path !== next?.path) await removePrivateImages([current]).catch(() => setError('Saved, but the previous image could not be removed from storage.'));
    setBusy(false);
  }
  const off = s.saving || busy || photos.busy;
  return <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
      <Link label={photos.busy ? 'Adding…' : current ? change : add} disabled={off} onPress={() => void photos.pick(1).then(([img]) => { if (img) void set(img); })} />
      {current ? <Link label={remove} disabled={off} onPress={() => void set(null)} /> : null}
    </View>
    {busy && field === 'keepsake' ? <Text variant="meta" tone="muted">Saving your keepsake…</Text> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{error}</Text> : null}
  </View>;
}

/** After an aspiration is achieved (already saved): optional words, the real date if it happened earlier, and a keepsake. */
export function CompletionSheet({ a, today, onClose }: { a: Aspiration; today: string; onClose: () => void }) {
  const s = useAtlas();
  const { theme } = useTheme();
  const [words, setWords] = useState<Completion>(a.completion ?? {}), [on, setOn] = useState(a.completedOn ?? today);
  return (
    <Sheet visible title="Achieved" onClose={onClose} doneLabel="Keep these words" doneDisabled={s.saving} onDone={() => void A.save({ ...a, completion: words, completedOn: on && on <= today ? on : a.completedOn }).then((x) => { if (x) onClose(); })}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Icon name="sparkle" size={34} prismatic />
        <Text variant="eyebrow" tone="muted">Achieved</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: theme.c.text, textAlign: 'center' }}>{a.title}</Text>
        <Text variant="body" tone="muted" center>You did this. It stays in your Atlas as part of your story. If you’d like, keep a few words with it.</Text>
      </View>
      {prompts.map((p) => <Field key={p.key} label={p.label} multiline maxLength={2000} value={words[p.key] ?? ''} onChangeText={(v) => setWords((w) => ({ ...w, [p.key]: v }))} />)}
      <DateField label="Achieved on" value={on} onChange={(d) => setOn(d && d <= today ? d : today)} />
      <Text variant="label">A keepsake <Text variant="meta" tone="muted">· optional photo</Text></Text>
      {a.keepsake ? <BucketPhoto image={a.keepsake} style={{ width: 84, height: 84, borderRadius: 12 }} /> : null}
      <AspirationPhoto a={a} field="keepsake" add="Add a photo" change="Change photo" remove="Remove" />
      {s.error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.error}</Text> : null}
      <Link label="Maybe later" onPress={onClose} />
    </Sheet>
  );
}
