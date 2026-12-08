import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { aspirationCategories, progressKindLabels, timeframeLabels, type Aspiration, type AspirationConnection, type PlanningStyle, type ProgressKind, type Timeframe } from '@/lib/aspirations/models';
import { timeframeDates } from '@/lib/aspirations/progress';
import { metricInfo, type ProgressMetric } from '@/lib/progress/engine';
import type { LifeArea } from '@/lib/reflections/model';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Field, tap } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { MenuButton } from '@native/features/books/Library';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';

/** components/envision/aspirations/AspirationEditor.tsx: what can be counted automatically, read from its owner. */
export const connectable: { id: string; label: string; connection: (year: string) => AspirationConnection }[] = [
  { id: 'reading-challenge', label: 'My Reading Challenge (Bookshelf)', connection: (year) => ({ kind: 'reading-challenge', year }) },
  ...(['books-finished', 'reading-minutes', 'reading-pages', 'tasks-completed', 'workouts', 'workout-minutes', 'water'] as ProgressMetric[]).map((metric) => ({ id: metric, label: `${metricInfo[metric].label} (${metricInfo[metric].owner})`, connection: (): AspirationConnection => ({ kind: 'metric', metric }) })),
];
export const connectionId = (c: AspirationConnection | null) => (c?.kind === 'reading-challenge' ? 'reading-challenge' : c?.kind === 'metric' ? c.metric : '');

export function blankAspiration(today: string): Aspiration {
  return { id: crypto.randomUUID(), title: '', description: null, motivation: null, category: 'Personal', icon: null, accent: null, startDate: today, targetDate: null, timeframe: 'none', status: 'active',
    progressKind: 'milestones', target: null, unit: null, connection: null, milestones: [], ritualIds: [], taskIds: [], reflection: null, completedOn: null, celebrated: [], position: Date.now() % 1000000, renewedFrom: null, revision: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}

function Radio({ on, onPress, title, detail }: { on: boolean; onPress: () => void; title: string; detail?: string }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tap(); onPress(); }}
      style={{ flexDirection: 'row', gap: 9, alignItems: 'center', padding: detail ? 9 : 7, paddingHorizontal: 10, borderRadius: 12, borderWidth: on ? 1.5 : 1, borderColor: on ? theme.c.selectedBorder : theme.c.border, backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.08) : 'transparent', flexGrow: detail ? 0 : 1 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: on ? theme.c.selectedBorder : theme.c.muted, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.c.selectedBorder }} /> : null}</View>
      <View style={{ flexShrink: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: theme.c.text }}>{title}</Text>{detail ? <Text variant="meta" tone="muted">{detail}</Text> : null}</View>
    </Pressable>
  );
}
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>{React.Children.map(children, (c) => (c ? <View style={{ flex: 1 }}>{c}</View> : null))}</View>;
function Choice({ label, children }: { label: string; children: React.ReactNode }) { return <View style={{ gap: 4 }}><Text variant="label">{label}</Text>{children}</View>; }

/**
 * Create or edit an aspiration. Only a title is required; the rest is progressive. A Reading Challenge connection
 * stores no target here: the challenge itself (in Bookshelf) stays the one authority.
 */
export function AspirationEditor({ initial, today, busy, error, onSave, onClose, areas = [], primaryArea = null, onPrimaryAreaChange }: { initial: Aspiration; today: string; busy: boolean; error: string; onSave: (a: Aspiration) => void; onClose: () => void; areas?: LifeArea[]; primaryArea?: string | null; onPrimaryAreaChange?: (id: string | null) => void }) {
  const { theme } = useTheme();
  const [a, setA] = useState<Aspiration>(initial), [more, setMore] = useState(initial.revision > 0), [milestoneText, setMilestoneText] = useState('');
  const [targetYear, setTargetYear] = useState(initial.targetPeriod?.length === 4 ? initial.targetPeriod : '');
  const [fromYear, setFromYear] = useState(initial.targetPeriod?.includes('/') ? initial.targetPeriod.slice(0, 4) : ''), [toYear, setToYear] = useState(initial.targetPeriod?.includes('/') ? initial.targetPeriod.slice(5) : '');
  const set = (patch: Partial<Aspiration>) => setA((x) => ({ ...x, ...patch }));
  const isNew = initial.revision === 0, custom = !aspirationCategories.includes(a.category as typeof aspirationCategories[number]);
  const reading = a.connection?.kind === 'reading-challenge';
  const yr = /^(?!0000)\d{4}$/;
  const problem = !a.title.trim() ? 'Give it a name.' : targetYear && !yr.test(targetYear) ? 'Enter a four-digit target year.' : (fromYear || toYear) && (!yr.test(fromYear) || !yr.test(toYear) || fromYear > toYear) ? 'Enter a valid range of years.' : a.progressKind === 'numeric' && !(a.target && a.target > 0) ? 'Set a target number.'
    : a.progressKind === 'connected' && !a.connection ? 'Choose what to count.' : a.progressKind === 'connected' && !reading && !(a.target && a.target > 0) ? 'Set a target for the count.'
    : a.targetDate && a.targetDate < a.startDate ? 'The target date is before the start.' : '';
  function submit() {
    if (problem) return;
    const lines = milestoneText.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 30);
    onSave({ ...a, target: reading || a.progressKind === 'milestones' || a.progressKind === 'binary' || a.progressKind === 'manual' ? null : a.target, milestones: [...a.milestones, ...lines.map((title) => ({ id: crypto.randomUUID(), title }))] });
  }
  const num = (v: number | null) => (v === null || v === undefined ? '' : String(v));
  const accents = ['primary', 'secondary', 'pop', 'warm', 'info'] as const;
  const accentColor = { primary: theme.c.primary, secondary: theme.c.secondary, pop: theme.c.pop, warm: theme.c.warm, info: theme.c.info };
  const styleLabels: Record<PlanningStyle, string> = { achievement: 'Achievement', target: 'Measurable target', practice: 'Ongoing practice', exploration: 'Exploration' };
  return (
    <Sheet visible title={isNew ? 'A new aspiration' : 'Edit aspiration'} onClose={onClose} doneLabel={isNew ? 'Add aspiration' : 'Save'} onDone={submit} doneDisabled={busy || !!problem}>
      <Field label="What are you working toward?" maxLength={120} value={a.title} placeholder="Learn to sew a skirt" autoFocus={isNew} onChangeText={(title) => set({ title })} />
      {isNew ? <Choice label="Life area"><MenuButton label="Life area" trigger={areas.find((x) => x.id === primaryArea)?.label ?? 'Choose later'} value={primaryArea ?? ''} options={[{ id: '', label: 'Choose later' }, ...areas.filter((x) => !x.archived).map((x) => ({ id: x.id, label: x.label }))]} onSelect={(id) => onPrimaryAreaChange?.(id || null)} /></Choice> : null}
      <Text accessibilityRole="button" onPress={() => setMore(!more)} style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: theme.c.link, paddingVertical: 4 }}>{more ? 'Fewer options' : 'Add details (optional)'}</Text>
      {more ? <>
        <Text variant="label">When</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(Object.keys(timeframeLabels) as Timeframe[]).filter((t) => t !== 'custom').map((t) => (
          <Radio key={t} on={a.timeframe === t} title={timeframeLabels[t]} onPress={() => { const d = timeframeDates(t, today); setTargetYear(''); setFromYear(''); setToYear(''); set({ timeframe: t, targetDate: d.target, targetPeriod: null }); }} />
        ))}</View>
        <Text variant="label">How will you know you’re getting there?</Text>
        <View style={{ gap: 6 }}>{(Object.keys(progressKindLabels) as ProgressKind[]).map((k) => <Radio key={k} on={a.progressKind === k} title={progressKindLabels[k].label} detail={progressKindLabels[k].detail} onPress={() => set({ progressKind: k, ...(k !== 'connected' ? { connection: null } : {}) })} />)}</View>
        {a.progressKind === 'numeric' ? <Row><Field label="Target" keyboardType="decimal-pad" value={num(a.target)} onChangeText={(v) => set({ target: v ? Number(v) : null })} /><Field label="Unit" maxLength={24} value={a.unit ?? ''} placeholder="dollars, projects…" onChangeText={(unit) => set({ unit })} /></Row> : null}
        {a.progressKind === 'connected' ? <>
          <Choice label="Count from"><MenuButton label="Count from" trigger={connectable.find((c) => c.id === connectionId(a.connection))?.label ?? 'Choose…'} value={connectionId(a.connection)} options={connectable.map((c) => ({ id: c.id, label: c.label }))} onSelect={(id) => { const c = connectable.find((x) => x.id === id); set({ connection: c ? c.connection((a.targetDate ?? today).slice(0, 4)) : null }); }} /></Choice>
          {reading ? <Text variant="meta" tone="muted">Progress and the target come from your {a.connection?.kind === 'reading-challenge' ? a.connection.year : ''} Reading Challenge, so editing it in Bookshelf updates it here too.</Text>
            : a.connection ? <><Field label="Target" keyboardType="decimal-pad" value={num(a.target)} onChangeText={(v) => set({ target: v ? Number(v) : null })} /><Text variant="meta" tone="muted">Counted automatically from your start date{a.targetDate ? ' to your target date' : ''}. Nothing is copied.</Text></> : null}
        </> : null}
        {a.progressKind === 'milestones' && isNew ? <Field label="First milestones · one per line, optional" multiline value={milestoneText} placeholder={'Pick a pattern\nCut the fabric\nSew the waistband'} onChangeText={setMilestoneText} /> : null}
        <Choice label="Planning style"><MenuButton label="Planning style" trigger={a.planningStyle ? styleLabels[a.planningStyle] : 'Choose later'} value={a.planningStyle ?? ''} options={[{ id: '', label: 'Choose later' }, ...(Object.keys(styleLabels) as PlanningStyle[]).map((id) => ({ id, label: styleLabels[id] }))]} onSelect={(id) => set({ planningStyle: (id || null) as PlanningStyle | null })} /></Choice>
        <Row>
          <Choice label="Legacy category"><MenuButton label="Category" trigger={custom ? 'Your own…' : a.category} value={custom ? '__custom' : a.category} options={[...aspirationCategories.map((c) => ({ id: c as string, label: c as string })), { id: '__custom', label: 'Your own…' }]} onSelect={(id) => set({ category: id === '__custom' ? '' : id })} /></Choice>
          <Field label="Emoji" maxLength={8} value={a.icon ?? ''} placeholder="🧵" onChangeText={(icon) => set({ icon })} />
        </Row>
        {custom ? <Field label="Your category" maxLength={40} value={a.category} onChangeText={(category) => set({ category })} /> : null}
        <Field label="Why this matters · optional" multiline maxLength={1000} value={a.motivation ?? ''} onChangeText={(motivation) => set({ motivation })} />
        <Field label="Personal mantra · optional" maxLength={500} value={a.mantra ?? ''} onChangeText={(mantra) => set({ mantra })} />
        <Field label="Notes · optional" multiline maxLength={2000} value={a.description ?? ''} onChangeText={(description) => set({ description })} />
        <Row>
          <DateField label="Starts" value={a.startDate} onChange={(d) => set({ startDate: d ?? today })} />
          <DateField label="Target date" optional value={a.targetDate ?? undefined} onChange={(d) => { setTargetYear(''); setFromYear(''); setToYear(''); set({ targetDate: d ?? null, targetPeriod: null, timeframe: d ? 'custom' : 'none' }); }} />
        </Row>
        <Choice label="Status">{a.status === 'completed' || a.status === 'archived' || a.status === 'discontinued' ? <Text variant="meta" tone="muted">{a.status === 'completed' ? 'Completed' : a.status === 'archived' ? 'Archived' : 'No longer pursuing'}</Text>
          : <MenuButton label="Status" trigger={({ planned: 'Planned', active: 'Active', paused: 'Paused' } as Record<string, string>)[a.status] ?? a.status} value={a.status} options={[{ id: 'planned', label: 'Planned' }, { id: 'active', label: 'Active' }, { id: 'paused', label: 'Paused' }]} onSelect={(id) => set({ status: id as Aspiration['status'] })} />}</Choice>
        <Field label="Target month · optional, instead of a date (YYYY-MM)" maxLength={7} placeholder="2027-06" value={a.targetPeriod?.length === 7 ? a.targetPeriod : ''} onChangeText={(v) => { setTargetYear(''); setFromYear(''); setToYear(''); set({ targetPeriod: /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : v ? a.targetPeriod : null, targetDate: null, timeframe: 'custom' }); }} />
        <Field label="Target year · optional, instead of a date or month" keyboardType="number-pad" maxLength={4} placeholder="2028" value={targetYear} onChangeText={(v) => { setTargetYear(v); setFromYear(''); setToYear(''); set({ targetPeriod: yr.test(v) ? v : null, targetDate: null, timeframe: 'custom' }); }} />
        <Row>
          <Field label="From year" keyboardType="number-pad" maxLength={4} value={fromYear} onChangeText={(v) => { setFromYear(v); setTargetYear(''); set({ targetDate: null, targetPeriod: yr.test(v) && yr.test(toYear) && v <= toYear ? `${v}/${toYear}` : null, timeframe: 'custom' }); }} />
          <Field label="Through year" keyboardType="number-pad" maxLength={4} value={toYear} onChangeText={(v) => { setToYear(v); setTargetYear(''); set({ targetDate: null, targetPeriod: yr.test(fromYear) && yr.test(v) && fromYear <= v ? `${fromYear}/${v}` : null, timeframe: 'custom' }); }} />
        </Row>
        <Text variant="label">Accent</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>{accents.map((c) => { const on = (a.accent ?? 'primary') === c; return (
          <Pressable key={c} accessibilityRole="radio" accessibilityLabel={c} accessibilityState={{ checked: on }} onPress={() => { tap(); set({ accent: c }); }} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: accentColor[c], borderWidth: on ? 3 : 0, borderColor: theme.c.text }} />
        ); })}</View>
      </> : null}
      {(problem && a.title) || error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{error || problem}</Text> : null}
    </Sheet>
  );
}
