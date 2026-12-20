import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { entriesOn, entryEnd, futureSourceLabels, validEntry, FUTURE_NOTE_MAX, FUTURE_TITLE_MAX, type FutureEntry, type FutureSource } from '@/lib/future-log';
import { eventDays, futureLogMonths, monthGrid } from '@/lib/agenda';
import { paintAccent, type MarkStyle, type Paint } from '@/lib/planner-customization';
import { resolveMark, statusLegend, type ResolvedMark } from '@/lib/muse-marks';
import { clockLabel } from '@/lib/data/planner';
import { shiftDate } from '@/lib/dates';
import type { DayEvent } from '@/lib/models';
import { Screen, Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { DateField } from '@native/components/DateField';
import { tap } from '@native/components/Controls';
import { useToday } from '@native/data/hooks';
import { stores, useModule } from '@native/data/stores';
import { useBooks } from '@native/features/books/shared';
import { useAtlas } from '@native/features/envision/atlas/store';
import { accentColor } from '@native/theme/accent';
import { skyTheme, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CheckLine, ConfirmRemove, EditorLabel, MarkEditor, MarkField, MarkGlyph, MarkQuickPick, MyMarksKey, PaintPicker, SmallChip, SymbolGrid, TextAction } from './marks';
import { useFutureLog, useMarkLibrary } from './store';

/**
 * Planner → Agenda → Future Log (components/planner/Agenda.tsx `futureLog()` and FutureLog.tsx): the year as twelve
 * month cards. Each holds only what was added on purpose (entries, references and date Marks), a small calendar where
 * only Future Log entries light days, and quiet "add" controls. Entries never become events or tasks on their own.
 */
type Entry = FutureEntry & { missing?: boolean; sourceDone?: boolean };
type Editor = { kind: 'future'; month: string; entry?: Entry } | { kind: 'mark'; date: string; mark?: ResolvedMark } | { kind: 'event'; date: string; title?: string } | { kind: 'day'; day: string } | { kind: 'settings' };
const PREFS_KEY = 'muse.agenda.showMarks';
const monthName = (m: string) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`));
const shortDay = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
const longDay = (d: string) => new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
export const futureWhen = (e: FutureEntry) => { const end = entryEnd(e); return !e.date ? 'Sometime this month' : end && end !== e.date ? `${shortDay(e.date)} – ${shortDay(end)}` : shortDay(e.date); };
const chartInk = (c: Record<string, string>, i: number) => [c.chart1, c.chart2, c.chart3, c.chart4, c.chart5, c.chart6][i % 6]!;

/** .muse-future-bullet, or the entry's Mark when it has a symbol. */
function EntryGlyph({ entry, ink }: { entry: FutureEntry; ink: string }) {
  const { theme } = useTheme();
  if (!entry.icon) return <View accessibilityElementsHidden style={{ width: 7, height: 7, marginHorizontal: 5, borderRadius: 4, backgroundColor: entry.color ? accentColor(theme, entry.color) : ink }} />;
  return <MarkGlyph mark={{ icon: entry.icon, color: entry.color ?? 'primary', gradient: entry.gradient, title: entry.title }} size={18} glyph={12} />;
}

export function FutureLogScreen() {
  const { theme } = useTheme(), c = theme.c as unknown as Record<string, string> & typeof theme.c;
  const today = useToday(), params = useLocalSearchParams<{ date?: string }>();
  const [date, setDate] = useState(() => (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today));
  const year = date.slice(0, 4), future = useFutureLog(year);
  const [editor, setEditor] = useState<Editor | null>(null), [expanded, setExpanded] = useState<string | null>(null), [showMarks, setShowMarks] = useState(true);
  useEffect(() => { void AsyncStorage.getItem(PREFS_KEY).then((v) => { if (v === '0') setShowMarks(false); }); }, []);
  const toggleMarks = (v: boolean) => { setShowMarks(v); void AsyncStorage.setItem(PREFS_KEY, v ? '1' : '0'); };
  const [planner] = useModule(stores.planner), [wellness] = useModule(stores.wellness), books = useBooks(), atlas = useAtlas();
  const marks = useMemo(() => future.marks.map((m) => resolveMark(m, { events: planner.state?.events ?? [], tasks: planner.state?.tasks ?? [], movementTypes: wellness.state?.types ?? [], books: books.records?.books ?? [], aspirations: atlas.aspirations })),
    [future.marks, planner.state, wellness.state, books.records, atlas.aspirations]);
  const stepYear = (n: number) => setDate(`${Number(year) + n}-01-01`);
  const close = () => setEditor(null);
  // #112 "Open original": Planner records open in the Planner; Envision records open there.
  function openSource(source: FutureSource, when: string | null) {
    close();
    if (source.kind === 'task' || source.kind === 'event') router.push(`/planner?view=tasks${when ? `&date=${when}` : ''}`);
    else if (source.kind === 'bucket') router.push('/envision?view=bucket');
    else router.push('/envision?view=aspirations');
  }

  const title = editor?.kind === 'future' ? (editor.entry ? 'Edit Future Log entry' : 'Add to the Future Log') : editor?.kind === 'mark' ? (editor.mark ? 'Edit Mark' : 'New Mark') : editor?.kind === 'event' ? 'New event' : editor?.kind === 'day' ? longDay(editor.day) : 'Agenda settings';
  return <Screen title="Future Log" subtitle="Planner · Agenda" back
    toolbar={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontFamily: fonts.display, fontSize: 22, lineHeight: 27, color: skyTheme(theme).c.text }}>{year}</Text>
      {year !== today.slice(0, 4) ? <MuseButton height={32} label="Today" onPress={() => setDate(today)} style={{ paddingHorizontal: 10 }} textStyle={{ fontSize: 12.5 }} /> : null}
      <MuseButton height={32} accessibilityLabel="Previous" onPress={() => stepYear(-1)} style={{ width: 32, paddingHorizontal: 0 }}><Text style={{ fontSize: 18, color: c.text }}>‹</Text></MuseButton>
      <MuseButton height={32} accessibilityLabel="Next" onPress={() => stepYear(1)} style={{ width: 32, paddingHorizontal: 0 }}><Text style={{ fontSize: 18, color: c.text }}>›</Text></MuseButton>
      <MuseButton height={32} accessibilityLabel="View settings and key" onPress={() => setEditor({ kind: 'settings' })} style={{ width: 32, paddingHorizontal: 0 }}><Icon name="settings" size={16} color={c.text} /></MuseButton>
    </View>}>
    {!showMarks ? <Text accessibilityRole="text" style={{ fontSize: 13, color: c.muted }}>Hiding Marks. <Text onPress={() => toggleMarks(true)} style={{ color: c.link, textDecorationLine: 'underline' }}>Show everything</Text></Text> : null}
    {future.status ? <Text style={{ fontSize: 13, color: c.muted }}>{future.status}</Text> : null}
    {future.error ? <View style={{ gap: 6 }}><Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.urgency }}>{future.error}</Text><TextAction label="Try again" onPress={() => void future.retry()} /></View> : null}
    <View style={{ gap: 10 }}>{futureLogMonths(date).map((m, i) => {
      const first = `${m}-01`, last = `${m}-31`, ink = chartInk(c, i);
      const own = showMarks ? marks.filter((x) => x.linkKind !== 'event' && x.linkKind !== 'task' && x.start <= last && x.end >= first) : [];
      const rows = [
        ...future.forMonth(m).map((f: Entry) => ({ key: `f${f.id}`, sort: f.date ?? `${m}-32`, node: <>
          <Text style={{ minWidth: 34, fontSize: 12.5, color: c.muted, fontVariant: ['tabular-nums'] }}>{f.date ? (f.endDate ? eventDays({ date: f.date, endDate: f.endDate }, m) : String(Number(f.date.slice(8)))) : ''}</Text>
          <EntryGlyph entry={f} ink={ink} />
          <Pressable accessibilityRole="button" accessibilityLabel={`${f.title}. ${[futureWhen(f), f.note].filter(Boolean).join(' · ')}`} onPress={() => setEditor({ kind: 'future', month: m, entry: f })} style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontSize: 13.5, color: (f.source ? f.sourceDone : f.done) ? c.muted : c.text, textDecorationLine: (f.source ? f.sourceDone : f.done) ? 'line-through' : 'none', opacity: f.missing ? 0.7 : 1 }}>{f.title}</Text>
          </Pressable>
          {f.source ? <Text numberOfLines={1} style={{ fontSize: 10.5, fontFamily: fonts.uiSemibold, color: c.muted, borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 }}>{futureSourceLabels[f.source.kind]}</Text> : null}
        </> })),
        ...own.map((x) => ({ key: `m${x.id}`, sort: x.start < first ? first : x.start, node: <>
          <Text style={{ minWidth: 34, fontSize: 12.5, color: c.muted, fontVariant: ['tabular-nums'] }}>{eventDays({ date: x.start, endDate: x.end }, m)}</Text>
          <MarkGlyph mark={x} size={18} glyph={12} onPress={() => setEditor({ kind: 'mark', date: x.start, mark: x })} />
          <Text numberOfLines={1} style={{ flex: 1, fontSize: 13.5, color: c.text }}>{x.title || 'Marked'}</Text>
        </> })),
      ].sort((a, b) => a.sort.localeCompare(b.sort));
      const open = expanded === m, shown = open ? rows : rows.slice(0, 4), current = m === today.slice(0, 7), past = m < today.slice(0, 7);
      return <View key={m} accessibilityLabel={monthName(m)} style={{ opacity: past ? 0.72 : 1, borderRadius: 18, borderWidth: 1, borderColor: current ? mixColor(ink, 0.6, c.border) : c.border, backgroundColor: c.surface, overflow: 'hidden',
        paddingTop: 12, paddingHorizontal: 14, paddingBottom: 10, gap: 6, shadowColor: ink, shadowOpacity: current ? 0.35 : 0, shadowRadius: 1, shadowOffset: { width: 0, height: 0 } }}>
        {/* ::before: a 3px ink rule fading across the top */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, flexDirection: 'row' }}>
          {[1, 0.75, 0.5, 0.3, 0.1].map((o, k) => <View key={k} style={{ flex: 1, backgroundColor: mixColor(ink, o) }} />)}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontSize: 18, lineHeight: 23, color: mixColor(ink, 0.72, c.text) }}>{monthName(m)}</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <AddCircle icon="plus" label={`Add to the Future Log in ${monthName(m)}`} onPress={() => setEditor({ kind: 'future', month: m })} />
            <AddCircle icon="calendar" label={`Add an event in ${monthName(m)}`} onPress={() => setEditor({ kind: 'event', date: m === today.slice(0, 7) ? today : first })} />
          </View>
        </View>
        <MiniMonth month={m} entries={future.entries} onDay={(day) => setEditor({ kind: 'day', day })} />
        {rows.length ? <View style={{ gap: 2 }}>{shown.map((x) => <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 26 }}>{x.node}</View>)}</View>
          : future.loaded ? <Pressable accessibilityRole="button" onPress={() => setEditor({ kind: 'future', month: m })} style={{ alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(ink, 0.4, c.border) }}>
            <Text style={{ fontSize: 12.5, color: c.muted }}>+ Add a plan</Text></Pressable> : null}
        {rows.length > 4 ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? null : m)} style={{ alignSelf: 'flex-start', minHeight: 26, justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: mixColor(ink, 0.7, c.text) }}>{open ? 'Show less' : `+${rows.length - 4} more`}</Text></Pressable> : null}
      </View>;
    })}</View>

    <Sheet visible={editor !== null} title={title} onClose={close}>
      {editor?.kind === 'future' ? <FutureEntryEditor key={editor.entry?.id ?? `new-${editor.month}`} entry={editor.entry} month={editor.month} year={year} onDone={close}
        onMakeEvent={(t, d) => setEditor({ kind: 'event', date: d, title: t })} onOpenSource={openSource} /> : null}
      {editor?.kind === 'mark' ? <MarkEditor key={editor.mark?.id ?? `new-${editor.date}`} mark={editor.mark} date={editor.date} onDone={close} /> : null}
      {editor?.kind === 'event' ? <NewEvent key={`${editor.date}-${editor.title ?? ''}`} date={editor.date} initialTitle={editor.title ?? ''} onDone={close} /> : null}
      {editor?.kind === 'day' ? <View style={{ gap: 4 }}>{entriesOn(future.entries.filter((e) => !!e.date), editor.day).map((e) => <Pressable key={e.id} accessibilityRole="button" onPress={() => setEditor({ kind: 'future', month: e.month, entry: future.forMonth(e.month).find((x) => x.id === e.id) ?? e })}
        style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 8 }}>
        <EntryGlyph entry={e} ink={c.primary} />
        <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{e.title}</Text><Text style={{ fontSize: 13, color: c.muted }}>{futureWhen(e)}{e.note ? ` · ${e.note}` : ''}</Text></View>
      </Pressable>)}</View> : null}
      {editor?.kind === 'settings' ? <View style={{ gap: 12 }}>
        <EditorLabel>Show</EditorLabel>
        <CheckLine checked={showMarks} label="Muse Marks" onPress={() => toggleMarks(!showMarks)} />
        <Text style={{ fontSize: 12.5, color: c.muted }}>Hiding never changes a task, event or Mark.</Text>
        <EditorLabel>Key</EditorLabel>
        {statusLegend.map((s) => <View key={s.label} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ width: 18, textAlign: 'center', color: c.text }}>{s.symbol}</Text><Text style={{ flex: 1, fontSize: 13.5, color: c.text }}>{s.label}</Text></View>)}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><View style={{ width: 18, alignItems: 'center' }}><Icon name="favorite" size={12} color={c.text} /></View><Text style={{ flex: 1, fontSize: 13.5, color: c.text }}>Muse Mark — a symbol you chose; it never counts as activity</Text></View>
        <MyMarksKey />
        <Text style={{ fontSize: 12.5, color: c.muted }}>Marks on Bookshelf, Aspirations or movement open those pages; see Aspirations for real progress.</Text>
      </View> : null}
    </Sheet>
  </Screen>;
}

/** .muse-agenda-add: a 26px round control. */
function AddCircle({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={() => { tap(); onPress(); }}
    style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl }}>
    <Icon name={icon} size={icon === 'plus' ? 13 : 12} color={theme.c.text} />
  </Pressable>;
}

/**
 * FutureMiniMonth: only Future Log entries light days (never events, tasks or Google events); a trip lights its whole
 * range as one band. A tap opens that day's entries (the web's popover; a sheet here).
 */
function MiniMonth({ month, entries, onDay }: { month: string; entries: FutureEntry[]; onDay: (day: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const first = `${month}-01`, last = `${month}-31`;
  const dated = entries.filter((e) => e.date && e.date <= last && entryEnd(e)! >= first), on = (day: string) => entriesOn(dated, day);
  return <View accessibilityLabel={`${monthName(month)} at a glance`} style={{ marginTop: 2, marginBottom: 4, gap: 2 }}>
    <View style={{ flexDirection: 'row' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 9.5, letterSpacing: 0.4, color: c.muted, paddingBottom: 2 }}>{d}</Text>)}</View>
    {monthGrid(first).map((week, w) => <View key={w} style={{ flexDirection: 'row' }}>{week.map((day, col) => {
      if (!day) return <View key={col} style={{ flex: 1, height: 20 }} />;
      const here = on(day), n = Number(day.slice(8));
      if (!here.length) return <View key={col} style={{ flex: 1, height: 20, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 11, color: mixColor(c.muted, 0.85), fontVariant: ['tabular-nums'] }}>{n}</Text></View>;
      const joins = (other: string) => on(other).some((e) => here.includes(e));
      const prev = shiftDate(day, -1), next = shiftDate(day, 1);
      const start = col === 0 || prev < first || !joins(prev), end = col === 6 || !next.startsWith(month) || !joins(next);
      const lead = here.find((e) => entryEnd(e) !== e.date) ?? here[0]!, ink = accentColor(theme, lead.color ?? 'primary'), single = start && end;
      return <Pressable key={col} accessibilityRole="button" accessibilityLabel={`${longDay(day)}: ${here.map((e) => e.title).join(', ')}`} onPress={() => onDay(day)}
        style={{ flex: 1, height: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(ink, single ? 0.3 : 0.22), borderWidth: single ? 1 : 0, borderColor: mixColor(ink, 0.55),
          borderTopLeftRadius: start ? 999 : 0, borderBottomLeftRadius: start ? 999 : 0, borderTopRightRadius: end ? 999 : 0, borderBottomRightRadius: end ? 999 : 0 }}>
        <Text style={{ fontSize: 11, fontFamily: fonts.uiSemibold, color: c.text, fontVariant: ['tabular-nums'] }}>{n}</Text>
        {here.length > 1 ? <View style={{ position: 'absolute', top: 2, right: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: c.text, opacity: 0.7 }} /> : null}
      </Pressable>;
    })}</View>)}
  </View>;
}

/** FutureEntryEditor: a plan, trip or date; or a reference, which is edited where it lives. */
function FutureEntryEditor({ entry, month, year, onDone, onMakeEvent, onOpenSource }: { entry?: Entry; month: string; year: string; onDone: () => void; onMakeEvent: (title: string, date: string) => void; onOpenSource: (s: FutureSource, date: string | null) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const reference = entry?.source ?? null;
  const { save, remove, forMonth } = useFutureLog(year);
  const { library, changeLibrary } = useMarkLibrary();
  const [d, setD] = useState<FutureEntry>(() => entry ?? { id: crypto.randomUUID(), month, date: null, title: '', note: null, icon: null, color: 'primary', done: false, position: forMonth(month).length, revision: 1 });
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [confirming, setConfirming] = useState(false), [styled, setStyled] = useState(!!entry?.icon), [styleOpen, setStyleOpen] = useState(!!entry?.icon);
  const set = (p: Partial<FutureEntry>) => setD((x) => ({ ...x, ...p }));
  const paint: Paint = d.gradient ? { kind: 'gradient', gradient: d.gradient } : { kind: 'solid', color: d.color ?? 'primary' };
  const setPaint = (p: Paint) => set(p.kind === 'solid' ? { color: p.color, gradient: undefined } : { color: paintAccent(p), gradient: p.gradient });
  const apply = (s: Omit<MarkStyle, 'id'>) => { setStyled(true); set({ icon: s.icon, ...(s.paint.kind === 'solid' ? { color: s.paint.color, gradient: undefined } : { color: paintAccent(s.paint), gradient: s.paint.gradient }) }); };
  async function submit() {
    const problem = validEntry(d); if (problem) { setError(problem); return; }
    setBusy(true); setError('');
    try { await save({ ...d, icon: styled ? d.icon : null }, !entry); onDone(); } catch (x) { setError(x instanceof Error ? x.message : 'That didn’t save.'); } finally { setBusy(false); }
  }
  const first = `${d.month}-01`, done = reference ? entry?.sourceDone : d.done;
  return <View style={{ gap: 14 }}>
    {reference ? <View style={{ gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      <Text style={{ alignSelf: 'flex-start', fontSize: 11, fontFamily: fonts.uiSemibold, color: c.muted, borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 }}>{futureSourceLabels[reference.kind]}</Text>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: c.text, textDecorationLine: done ? 'line-through' : 'none' }}>{d.title}</Text>
      <Text style={{ fontSize: 13, color: c.muted }}>{entry?.missing ? 'The original is no longer there; this keeps the name it had.' : `${futureWhen(d)} · from its ${futureSourceLabels[reference.kind].toLowerCase()}. Edit it there; it’s never copied.`}</Text>
      {!entry?.missing ? <MuseButton height={36} label="Open original" onPress={() => onOpenSource(reference, d.date)} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} /> : null}
    </View> : <MarkField label="What’s coming up" value={d.title} max={FUTURE_TITLE_MAX} autoFocus={!entry} placeholder="Mom’s birthday, Lisbon trip, Concert…" onChange={(title) => set({ title })} />}
    {!reference ? <View style={{ gap: 8 }}>
      <SmallChip label="Sometime this month" selected={!d.date} onPress={() => set({ date: null, endDate: null })} />
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <DateField label="Day" value={d.date ?? undefined} optional emptyLabel="Choose a day" onChange={(v) => { const day = v && v.slice(0, 7) !== d.month ? (d.date ?? first) : v ?? null; set({ date: day, endDate: day && d.endDate && d.endDate > day ? d.endDate : null }); }} />
        {d.date ? <DateField label="Through (optional · trips)" value={d.endDate ?? undefined} optional emptyLabel="Add an end" onChange={(v) => set({ endDate: v && v > d.date! && v <= shiftDate(d.date!, 366) ? v : null })} /> : null}
      </View>
    </View> : null}
    <MarkField label="Note" hint="optional" value={d.note ?? ''} max={FUTURE_NOTE_MAX} placeholder="Book flights by March…" onChange={(v) => set({ note: v || null })} />
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: styleOpen }} onPress={() => { const o = !styleOpen; setStyleOpen(o); if (o && !d.icon) { setStyled(true); set({ icon: 'star' }); } }} style={{ flexDirection: 'row', gap: 4, alignItems: 'center', minHeight: 30 }}>
      <Text style={{ fontSize: 11, color: c.muted }}>{styleOpen ? '▾' : '▸'}</Text><Text style={{ fontSize: 13, color: c.muted }}>Mark & color</Text>
    </Pressable>
    {styleOpen ? <View style={{ gap: 14 }}>
      <MarkQuickPick saved={library.markStyles} onPick={apply} />
      <SymbolGrid value={styled ? d.icon : null} paint={paint} onPick={(icon) => { setStyled(true); set({ icon }); }} />
      <PaintPicker label="Color" value={paint} onChange={setPaint} palette={library.palette}
        onSaveColor={(color) => changeLibrary({ type: 'palette/color', color })} onSaveGradient={(gradient) => changeLibrary({ type: 'palette/gradient', gradient })}
        onForget={(x) => changeLibrary('color' in x ? { type: 'palette/remove-color', color: x.color } : { type: 'palette/remove-gradient', gradient: x.gradient })} />
      {styled ? <TextAction label="Use a simple bullet" onPress={() => { setStyled(false); set({ icon: null, gradient: undefined }); }} /> : null}
    </View> : null}
    {entry && !reference ? <CheckLine checked={d.done} label="Done or happened" onPress={() => set({ done: !d.done })} /> : null}
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13, color: c.urgency }}>{error}</Text> : null}
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <MuseButton primary height={40} label={entry ? 'Save' : 'Add to Future Log'} disabled={busy} onPress={() => void submit()} style={{ paddingHorizontal: 16 }} />
      <MuseButton height={40} label="Cancel" onPress={onDone} style={{ paddingHorizontal: 14 }} />
      {entry && !reference ? <TextAction label="Make it an event" onPress={() => onMakeEvent(d.title, d.date ?? first)} /> : null}
      {entry ? confirming ? <ConfirmRemove onRemove={() => void remove(entry.id).then(onDone, (x) => setError(x instanceof Error ? x.message : 'That wasn’t removed.'))} onKeep={() => setConfirming(false)} />
        : <TextAction label={reference ? 'Remove from Future Log' : 'Remove'} onPress={() => setConfirming(true)} /> : null}
    </View>
  </View>;
}

/** "Make it an event" / "Add an event": a new Planner event (EventEditor's create path). The entry stays until removed. */
function NewEvent({ date, initialTitle, onDone }: { date: string; initialTitle: string; onDone: () => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [planner, store] = useModule(stores.planner);
  const [title, setTitle] = useState(initialTitle), [start, setStart] = useState(date), [end, setEnd] = useState<string | undefined>(), [allDay, setAllDay] = useState(false);
  const [time, setTime] = useState('09:00'), [endTime, setEndTime] = useState(''), [location, setLocation] = useState(''), [detail, setDetail] = useState(''), [error, setError] = useState('');
  const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
  function submit() {
    if (!title.trim()) { setError('Give it a title.'); return; }
    if (!allDay && (!clock.test(time) || (endTime && !clock.test(endTime)))) { setError('Use 24-hour times, such as 09:30.'); return; }
    if (!planner.loaded) { setError('The Planner is still loading.'); return; }
    const event: DayEvent = { id: crypto.randomUUID(), kind: 'event', title: title.trim(), date: start, dateTime: `${start}T${allDay ? '00:00' : time}`, time: allDay ? 'All day' : clockLabel(time),
      ...(allDay ? { allDay: true } : {}), ...(end && end > start ? { endDate: end } : {}), ...(!allDay && endTime ? { endTime } : {}), ...(location.trim() ? { location: location.trim() } : {}), ...(detail.trim() ? { detail: detail.trim() } : {}) };
    store.dispatch({ type: 'event/add', event }); onDone();
  }
  const timeInput = (label: string, value: string, on: (v: string) => void) => <View style={{ flex: 1, gap: 4 }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={on} placeholder="HH:MM" placeholderTextColor={mixColor(c.muted, 0.8)} maxLength={5} keyboardType="numbers-and-punctuation"
      style={{ height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 15, color: c.text }} />
  </View>;
  return <View style={{ gap: 14 }}>
    <MarkField label="Title" value={title} max={160} autoFocus={!initialTitle} onChange={setTitle} />
    <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
      <DateField label="Date" value={start} onChange={(v) => v && setStart(v)} />
      <DateField label="Through (optional)" value={end} optional emptyLabel="Add an end" onChange={(v) => setEnd(v && v > start ? v : undefined)} />
    </View>
    <CheckLine checked={allDay} label="All day" onPress={() => setAllDay(!allDay)} />
    {!allDay ? <View style={{ flexDirection: 'row', gap: 10 }}>{timeInput('Starts', time, setTime)}{timeInput('Ends (optional)', endTime, setEndTime)}</View> : null}
    <MarkField label="Location" hint="optional" value={location} max={200} onChange={setLocation} />
    <MarkField label="Details" hint="optional" value={detail} max={2000} onChange={setDetail} />
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13, color: c.urgency }}>{error}</Text> : null}
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <MuseButton primary height={40} label="Add event" onPress={submit} style={{ paddingHorizontal: 16 }} />
      <MuseButton height={40} label="Cancel" onPress={onDone} style={{ paddingHorizontal: 14 }} />
    </View>
  </View>;
}
