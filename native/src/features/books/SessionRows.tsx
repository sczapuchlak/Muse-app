import React, { useMemo, useState } from 'react';
import { Image, Pressable, Switch, TextInput, View } from 'react-native';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { bookReads, readLabel, sessionReadId } from '@/lib/whimsy/reading-cycles';
import { bookPosition } from '@/lib/whimsy/books';
import { blankRow, isBlankRow, occupiedSegments, parsePastedRows, placeRowMinutes, validateRows, type ParsedRow, type RowIssue, type SessionRow } from '@/lib/books/completion';
import { saveReadingPlan } from '@/lib/books/finish';
import { dateLabel } from '@/lib/dates';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { OverflowMenu } from '@native/components/OverflowMenu';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { ChoiceMenu, MuseButton, mixColor, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { useToday } from '@native/data/hooks';

const untouched = (r: SessionRow) => isBlankRow({ ...r, date: '' });
const minutesText = (m: number) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const yearDate = (date: string) => `${dateLabel(date)}, ${date.slice(0, 4)}`;

/**
 * components/whimsy/SessionRows.tsx, phone layout: one card per session — Date (with the ⋯ for Duplicate / Move /
 * Remove), From page · To page · Minutes, then Note. A blank starting page continues from the row above. Add session,
 * Paste rows (date, start, end, minutes, note per line), Sort by date when out of order, and the running total.
 */
export function SessionRows({ rows, onChange, parsed, issues, showAll, touched, onTouch, today, totalPages, firstStart, accepted, onAccept }: { rows: SessionRow[]; onChange: (rows: SessionRow[]) => void; parsed: readonly ParsedRow[]; issues: readonly RowIssue[]; showAll: boolean; touched: ReadonlySet<string>; onTouch: (key: string) => void; today: string; totalPages?: number; firstStart: number; accepted: boolean; onAccept: (v: boolean) => void }) {
  const { theme: { c } } = useTheme();
  const [pasting, setPasting] = useState(false), [pasteText, setPasteText] = useState(''), [pasteNote, setPasteNote] = useState('');
  const visible = (key: string) => showAll || touched.has(key);
  const issueFor = (key: string, field: RowIssue['field']) => visible(key) ? issues.find((i) => i.key === key && i.field === field && i.level === 'error') : undefined;
  const rowNotes = (key: string) => issues.filter((i) => i.key === key && (i.field === 'row' || i.level === 'confirm') && (visible(key) || i.level === 'confirm'));
  const set = (key: string, patch: Partial<SessionRow>) => onChange(rows.map((r) => r.key === key ? { ...r, ...patch } : r));
  const startFor = (index: number) => { const above = parsed.filter((p) => rows.findIndex((r) => r.key === p.key) < index).at(-1); return above?.endingPage ?? firstStart; };
  function insertPasted(text: string) {
    const { rows: found, skipped } = parsePastedRows(text);
    if (!found.length) { setPasteNote(skipped.length ? 'Muse couldn’t read a date and page on those lines. Use date, starting page, ending page, minutes.' : 'Nothing to add.'); return false; }
    onChange([...rows.filter((r) => !untouched(r)), ...found]);
    setPasteNote(`Added ${found.length} ${found.length === 1 ? 'session' : 'sessions'}${skipped.length ? `; skipped ${skipped.length} unreadable ${skipped.length === 1 ? 'line' : 'lines'}` : ''}. Check them below.`); return true;
  }
  const ordered = [...parsed].every((p, i, all) => !i || all[i - 1]!.date <= p.date);
  const totals = parsed.reduce((t, p) => ({ pages: t.pages + p.pages, minutes: t.minutes + p.minutes }), { pages: 0, minutes: 0 });
  const confirms = issues.filter((i) => i.level === 'confirm');
  const label = (t: string) => <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.68), letterSpacing: rem(0.68) * 0.05, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
  const input = (key: string, field: 'startPage' | 'endPage' | 'minutes' | 'notes', value: string, placeholder: string, a11y: string, numeric = true) => {
    const bad = field !== 'notes' && !!issueFor(key, field);
    return <TextInput accessibilityLabel={a11y} value={value} placeholder={placeholder} placeholderTextColor={mixColor(c.muted, 0.75)} keyboardType={numeric ? 'number-pad' : 'default'} maxLength={numeric ? 6 : 2000}
      onChangeText={(t) => set(key, { [field]: numeric ? t.replace(/\D/g, '') : t })} onBlur={() => onTouch(key)}
      style={{ minHeight: 44, paddingHorizontal: 9, paddingVertical: 7, borderRadius: webRadius.control, borderWidth: 1, borderColor: bad ? c.secondary : c.border, backgroundColor: bad ? mixColor(c.secondary, 0.08, c.surfaceControl) : c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16, fontVariant: ['tabular-nums'] }} />;
  };
  const err = (key: string, f: RowIssue['field']) => { const e = issueFor(key, f); return e ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.72), lineHeight: rem(0.72) * 1.3, color: c.text }}>{e.message}</Text> : null; };
  return (
    <View style={{ gap: 10 }}>
      <View accessibilityLabel="Reading sessions" style={{ gap: 10 }}>
        {rows.map((row, index) => {
          const notes = rowNotes(row.key), inherited = startFor(index);
          const invalid = notes.some((n) => n.level === 'error') || (['date', 'startPage', 'endPage', 'minutes'] as const).some((f) => issueFor(row.key, f));
          return (
            <View key={row.key} style={{ gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: invalid ? mixColor(c.secondary, 0.45) : c.border, backgroundColor: c.surfaceSubtle }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                <View style={{ flex: 1, gap: 3 }}>
                  {label('Date')}<DateField label={`Session ${index + 1} date`} hideLabel optional emptyLabel="Choose a day" value={row.date || undefined} onChange={(d) => { set(row.key, { date: d ?? '' }); onTouch(row.key); }} />
                  {err(row.key, 'date')}
                </View>
                <OverflowMenu label={`Session ${index + 1}: more actions`} width={200} actions={[
                  { id: 'dup', icon: 'plus', label: 'Duplicate', onSelect: () => onChange([...rows.slice(0, index + 1), { ...row, key: crypto.randomUUID() }, ...rows.slice(index + 1)]) },
                  { id: 'up', label: 'Move up', disabled: index === 0, onSelect: () => { const n = [...rows]; [n[index], n[index - 1]] = [n[index - 1]!, n[index]!]; onChange(n); } },
                  { id: 'down', label: 'Move down', disabled: index === rows.length - 1, onSelect: () => { const n = [...rows]; [n[index], n[index + 1]] = [n[index + 1]!, n[index]!]; onChange(n); } },
                  { id: 'remove', icon: 'trash', label: 'Remove', onSelect: () => onChange(rows.length === 1 ? [blankRow()] : rows.filter((r) => r.key !== row.key)) },
                ]} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1, gap: 3 }}>{label('From page')}{input(row.key, 'startPage', row.startPage, String(inherited), `Session ${index + 1} starting page${row.startPage ? '' : `, continues from page ${inherited}`}`)}{err(row.key, 'startPage')}</View>
                <View style={{ flex: 1, gap: 3 }}>{label('To page')}{input(row.key, 'endPage', row.endPage, totalPages ? `of ${totalPages}` : '', `Session ${index + 1} ending page`)}{err(row.key, 'endPage')}</View>
                <View style={{ flex: 1, gap: 3 }}>{label('Minutes')}{input(row.key, 'minutes', row.minutes, '—', `Session ${index + 1} minutes read, optional`)}{err(row.key, 'minutes')}</View>
              </View>
              <View style={{ gap: 3 }}>{label('Note')}{input(row.key, 'notes', row.notes, 'Optional', `Session ${index + 1} note, optional`, false)}</View>
              {notes.length ? <View style={{ gap: 3 }}>{notes.map((n) => (
                <View key={n.message} style={{ flexDirection: 'row', gap: 6, alignItems: 'baseline' }}>
                  <Icon name={n.level === 'error' ? 'close' : 'sparkle'} size={12} color={n.level === 'error' ? c.secondary : c.muted} />
                  <Text accessibilityRole={n.level === 'error' ? 'alert' : undefined} style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.78), lineHeight: rem(0.78) * 1.35, color: n.level === 'error' ? c.text : c.muted }}>{n.message}</Text>
                </View>))}</View> : null}
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 8 }}>
        <MuseButton height={40} style={{ paddingHorizontal: 14 }} onPress={() => onChange([...rows, blankRow(undefined, rows.at(-1)?.date || '')])}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="plus" size={15} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>Add session</Text></View></MuseButton>
        <MuseButton height={40} style={{ paddingHorizontal: 14 }} selected={pasting} onPress={() => { setPasting((v) => !v); setPasteNote(''); }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="notes" size={15} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>Paste rows</Text></View></MuseButton>
        {!ordered ? <Pressable accessibilityRole="button" onPress={() => { const at = new Map(parsed.map((p) => [p.key, p.date])); onChange([...rows].sort((a, b) => (at.get(a.key) ?? a.date ?? '').localeCompare(at.get(b.key) ?? b.date ?? ''))); }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: c.primary }}>Sort by date</Text></Pressable> : null}
        {parsed.length ? <Text accessibilityLiveRegion="polite" style={{ flexBasis: '100%', fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted, fontVariant: ['tabular-nums'] }}>{parsed.length} {parsed.length === 1 ? 'session' : 'sessions'} · {totals.pages} pages{totals.minutes ? ` · ${minutesText(totals.minutes)}` : ' · no time recorded'}</Text> : null}
      </View>
      {pasting ? (
        <View style={{ gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.84), color: c.text }}>Paste from a spreadsheet or another app <Text style={{ fontFamily: fonts.ui, color: c.muted }}>one session per line</Text></Text>
          <TextInput multiline accessibilityLabel="Rows to paste" value={pasteText} onChangeText={setPasteText} placeholder={'2025-06-01\t0\t60\t45\nJune 2, 2025\t60\t145\t70\n6/4/2025, 250'} placeholderTextColor={mixColor(c.muted, 0.75)}
            style={{ minHeight: 96, padding: 10, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16, textAlignVertical: 'top' }} />
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>Date, starting page, ending page, minutes, note, separated by tabs or commas. A date with one number is the page you reached.</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <MuseButton label="Add these rows" height={40} style={{ paddingHorizontal: 16 }} onPress={() => { if (insertPasted(pasteText)) { setPasteText(''); setPasting(false); } }} />
            <Pressable accessibilityRole="button" onPress={() => setPasting(false)}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: c.primary }}>Cancel</Text></Pressable>
          </View>
        </View>
      ) : null}
      {pasteNote ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>{pasteNote}</Text> : null}
      {confirms.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Switch accessibilityLabel="Keep these sessions as entered" value={accepted} onValueChange={onAccept} trackColor={{ true: c.selectedBorder }} /><Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.85), color: c.text }}>Keep these sessions as entered, beside the ones already logged</Text></View> : null}
    </View>
  );
}

/**
 * FinishBook in its "log" context (Log several sessions at once): the book, Which read? when there is more than one,
 * the session rows, and one save through the web's saveReadingPlan. Minutes are placed around time already logged.
 */
export function LogSessionsSheet({ book, sessions, onClose, onSaved }: { book: Book; sessions: readonly ReadingSession[]; onClose: () => void; onSaved: () => Promise<void> | void }) {
  const { theme: { c } } = useTheme();
  const { timeZone } = useProfile();
  const today = useToday();
  const reads = useMemo(() => bookReads(book), [book]);
  const [logRead, setLogRead] = useState(() => reads.at(-1)?.id ?? '');
  const [rows, setRows] = useState<SessionRow[]>(() => [blankRow(undefined, today)]);
  const [touched, setTouched] = useState<Set<string>>(new Set()), [attempted, setAttempted] = useState(false), [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const own = useMemo(() => logRead ? sessions.filter((s) => s.bookId === book.id && sessionReadId(book, s, reads) === logRead) : [], [sessions, book, reads, logRead]);
  const firstStart = logRead !== reads.at(-1)?.id ? 0 : bookPosition(book, sessions as ReadingSession[]);
  const { parsed, issues: rowIssues } = validateRows(rows, { totalPages: book.totalPages, today, firstStart, existing: own });
  const placement = placeRowMinutes(parsed, timeZone, occupiedSegments(sessions));
  const issues: RowIssue[] = [...rowIssues, ...placement.failures.map((f) => ({ key: f.key, field: 'minutes' as const, level: 'error' as const, message: f.message }))];
  const blocking = issues.some((i) => i.level === 'error') || (issues.some((i) => i.level === 'confirm') && !accepted) || !parsed.length;
  async function save() {
    setAttempted(true); if (blocking || busy) return;
    setBusy(true); setError('');
    try {
      await saveReadingPlan(supabase(), { book, plan: { target: 'log', rows: parsed, logReadId: logRead }, sessions, timeZone, today });
      await onSaved(); onClose();
    } catch (e) { const m = (e as { message?: unknown } | null)?.message; setError(typeof m === 'string' && m ? m : 'Those sessions didn’t save. Nothing was changed.'); }
    finally { setBusy(false); }
  }
  return (
    <MuseDrawer visible title="Log reading sessions" onClose={onClose} onDone={() => void save()} doneLabel={busy ? 'Saving…' : parsed.length > 1 ? `Save ${parsed.length} sessions` : 'Save session'} doneDisabled={busy}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {book.coverUrl ? <Image source={{ uri: book.coverUrl }} style={{ width: 40, height: 60, borderRadius: 4 }} accessibilityIgnoresInvertColors />
          : <View style={{ width: 40, height: 60, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.secondary, 0.18, c.surfaceControl) }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.1), color: c.primary }}>{book.title.slice(0, 1)}</Text></View>}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text numberOfLines={2} style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.05), color: c.text }}>{book.title}</Text>
          {book.author ? <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>{book.author}</Text> : null}
        </View>
      </View>
      {error ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.urgency }}>{error}</Text> : null}
      {reads.length > 1 ? <View style={{ gap: 4 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>Which read?</Text><ChoiceMenu label="Which read these sessions belong to" value={logRead} options={reads.map((r) => ({ id: r.id, label: readLabel(r, yearDate) }))} onSelect={setLogRead} /></View> : null}
      <SessionRows rows={rows} onChange={setRows} parsed={parsed} issues={issues} showAll={attempted} touched={touched} onTouch={(k) => setTouched((t) => new Set(t).add(k))} today={today} totalPages={book.totalPages} firstStart={firstStart} accepted={accepted} onAccept={setAccepted} />
      {attempted && rows.every(isBlankRow) ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.urgency }}>Add at least one session.</Text> : null}
    </MuseDrawer>
  );
}
