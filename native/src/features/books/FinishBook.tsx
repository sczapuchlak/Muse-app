import React, { useMemo, useState } from 'react';
import { Image, Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { bookCompletions, sessionSeconds } from '@/lib/whimsy/reading-stats';
import { bookReads, openReadId, readLabel, sessionReadId } from '@/lib/whimsy/reading-cycles';
import { bookPosition } from '@/lib/whimsy/books';
import { blankRow, completionSummary, isBlankRow, occupiedSegments, placeRowMinutes, suggestedDates, validateDates, validateRows, type DateSource, type RowIssue, type SessionRow } from '@/lib/books/completion';
import type { ReadingPlan } from '@/lib/books/finish';
import { dateLabel } from '@/lib/dates';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { tap } from '@native/components/Controls';
import { ChoiceMenu, mixColor, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { SessionRows } from './SessionRows';
import { Heart } from './StreakPanel';

/** Where Finish Book was opened (the web's FinishContext). */
export type FinishContext = 'add' | 'shelf' | 'last-page' | 'timer' | 'log' | 'past-read';
export type FinishSave = { plan: ReadingPlan };

const yearDate = (date: string) => `${dateLabel(date)}, ${date.slice(0, 4)}`;
const sourceText: Record<DateSource, string> = { none: '', entered: '', sessions: 'From your sessions', book: 'From this book', today: 'Today', timer: 'From this sitting' };
const minutesText = (s: number) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
const graphemes = (t: string) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(t.replace(/\s/g, ''))].map((x) => x.segment);

/** .muse-segmented on a phone: equal pills, the chosen one in the theme's selected gradient. */
function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly [T, string][]; onChange: (v: T) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 3, padding: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      {options.map(([id, text]) => { const on = value === id; return (
        <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tap(); onChange(id); }} style={{ flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent' }}>
          {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: rem(0.8), color: on ? c.selectedText : c.text }}>{text}</Text>
        </Pressable>); })}
    </View>
  );
}

/** StarRating (step 0.5): an outlined star with a filled copy clipped to half or whole; tap a star twice for its half. */
export function HalfStarRating({ value, onChange, label = 'Your rating for this read' }: { value: number | null; onChange: (v: number | null) => void; label?: string }) {
  const { theme: { c } } = useTheme();
  const shown = value ?? 0;
  const text = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  return (
    <View style={{ gap: 5 }}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.text }}>{label} <Text style={{ fontSize: rem(0.72), color: c.muted }}>optional</Text></Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 6 }}>
        <View accessibilityLabel={`${label}, in half stars`} style={{ flexDirection: 'row', gap: 2 }}>
          {[1, 2, 3, 4, 5].map((star) => {
            const fill = shown >= star ? 1 : shown >= star - 0.5 ? 0.5 : 0, chosen = value !== null && value > star - 1 && value <= star;
            return (
              <Pressable key={star} accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={value === star ? `${star} stars, chosen. Press again for ${text(star - 0.5)}` : `${star} ${star === 1 ? 'star' : 'stars'}`}
                onPress={() => { tap(); onChange(value === star ? star - 0.5 : star); }}
                style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: chosen ? mixColor(c.primary, 0.1) : 'transparent' }}>
                <View style={{ width: 24, height: 24 }}>
                  <Icon name="favorite" size={24} color={fill ? c.primary : c.muted} fill="none" />
                  {fill ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 24 * fill, overflow: 'hidden' }}><Icon name="favorite" size={24} color={c.primary} fill={c.primary} /></View> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        {value !== null ? <Pressable accessibilityRole="button" onPress={() => onChange(null)} hitSlop={6}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.82), color: c.primary }}>Clear</Text></Pressable> : null}
      </View>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{value !== null ? <><Text style={{ fontFamily: fonts.uiBold, color: c.text }}>{text(value)}</Text> of 5 stars</> : 'No rating yet'} · tap a star twice for a half star</Text>
    </View>
  );
}

/**
 * components/whimsy/FinishBook.tsx: the one Finish Book sheet for every entry point. It records a read finished now or
 * in the past — by its dates alone, or with the sessions you have — and its rating (half stars), emojis, favourite and
 * final thoughts. In the log context it saves sessions only, unless "I finished the book with these sessions" is on.
 * Nothing is saved until Save; Cancel leaves the book exactly as it was.
 */
export function FinishBook({ book, today, timeZone, busy, error, context, sessions, onSave, onClose }: { book: Book; today: string; timeZone: string; busy: boolean; error?: string; context: FinishContext; sessions: readonly ReadingSession[]; onSave: (save: FinishSave) => void; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const history = bookCompletions(book), reads = useMemo(() => bookReads(book), [book]), hasOpen = book.status !== 'finished' && book.status !== 'planned';
  const [which, setWhich] = useState<'current' | 'past'>(context === 'past-read' || (book.status === 'finished' && context !== 'log') ? 'past' : 'current');
  const finishing = context !== 'log';
  const [logFinish, setLogFinish] = useState(false), willFinish = finishing || logFinish;
  const target: 'current' | 'past' = book.status === 'finished' ? 'past' : which;
  const reread = history.length > 0, draft = { rating: reread || target === 'past' ? undefined : book.rating, review: reread || target === 'past' ? undefined : book.finalThoughts?.trim() || undefined };
  const [mode, setMode] = useState<'dates' | 'sessions'>(context === 'log' ? 'sessions' : 'dates');
  const [rows, setRows] = useState<SessionRow[]>(() => [blankRow(undefined, context === 'log' ? today : '')]);
  const [touched, setTouched] = useState<Set<string>>(() => new Set()), [attempted, setAttempted] = useState(false), [accepted, setAccepted] = useState(false);
  const historical = context === 'add' || context === 'past-read' || target === 'past';
  const [start, setStart] = useState<{ v: string; s: DateSource }>(target === 'current' && book.startedOn ? { v: book.startedOn, s: 'book' } : { v: '', s: 'none' });
  const [finish, setFinish] = useState<{ v: string; s: DateSource }>(historical ? { v: '', s: 'none' } : { v: today, s: 'today' });
  const [pages, setPages] = useState(book.totalPages ? String(book.totalPages) : '');
  const [rating, setRating] = useState<number | null>(draft.rating ?? null), [emojis, setEmojis] = useState((reread || target === 'past' ? [] : book.reviewEmojis ?? []).join('')), [review, setReview] = useState(draft.review ?? ''), [favorite, setFavorite] = useState(false);
  const [logRead, setLogRead] = useState(() => reads.at(-1)?.id ?? '');
  const totalPages = /^\d+$/.test(pages.trim()) && Number(pages) > 0 ? Number(pages) : undefined;
  const readId = context === 'log' ? logRead : target === 'current' ? openReadId(book) : undefined;
  const own = useMemo(() => readId || target === 'current' ? sessions.filter((s) => s.bookId === book.id && sessionReadId(book, s, reads) === (readId ?? reads.at(-1)?.id)) : [], [sessions, book, reads, readId, target]);
  const firstStart = target === 'past' || context === 'add' ? 0 : context === 'log' && readId !== reads.at(-1)?.id ? 0 : bookPosition(book, sessions as ReadingSession[]);
  const usingRows = mode === 'sessions';
  const dateWindow = willFinish ? { startedOn: start.v || undefined, finishedOn: finish.v || undefined } : {};
  const { parsed, issues: rowIssues } = usingRows ? validateRows(rows, { totalPages, today, firstStart, existing: own, ...dateWindow }) : { parsed: [], issues: [] };
  const placement = usingRows ? placeRowMinutes(parsed, timeZone, occupiedSegments(sessions)) : null;
  const issues: RowIssue[] = [...rowIssues, ...(placement?.failures ?? []).map((f) => ({ key: f.key, field: 'minutes' as const, level: 'error' as const, message: f.message }))];
  const suggested = suggestedDates(parsed, totalPages);
  const startShown = start.s === 'entered' || !suggested.startedOn || (start.v && start.v <= suggested.startedOn) ? start : { v: suggested.startedOn, s: 'sessions' as DateSource };
  const finishShown = finish.s === 'entered' ? finish : suggested.finishedOn ? { v: suggested.finishedOn, s: 'sessions' as DateSource } : finish;
  const sittingDates = parsed.map((p) => p.date);
  const dateProblems = willFinish ? validateDates({ target, today, startedOn: startShown.v, finishedOn: finishShown.v, completions: history, openStartedOn: target === 'past' && hasOpen ? book.startedOn : undefined, openSessions: target === 'past' ? sessions.filter((s) => s.bookId === book.id && sessionReadId(book, s, reads) === reads.at(-1)?.id && !!reads.at(-1)?.open) : own, sessionDates: sittingDates }) : [];
  const pagesProblem = pages.trim() && !totalPages ? 'Use a whole number of pages.' : '';
  const blocking = issues.some((i) => i.level === 'error') || (issues.some((i) => i.level === 'confirm') && !accepted) || dateProblems.length > 0 || !!pagesProblem || (usingRows && !parsed.length);
  const showAll = attempted;
  const sessionCount = parsed.length + own.length, minutes = parsed.reduce((n, p) => n + p.minutes * 60, 0) + own.reduce((n, s) => n + sessionSeconds(s), 0);

  function save(skip = false) {
    setAttempted(true); if (blocking || busy) return;
    const reviewEmojis = graphemes(emojis).slice(0, 3);
    const opinion = skip ? { ...draft, reviewEmojis: reread || target === 'past' ? [] : book.reviewEmojis ?? [] } : { ...(rating ? { rating } : {}), ...(review.trim() ? { review: review.trim() } : {}), reviewEmojis, ...(favorite ? { favorite: true } : {}) };
    const plan: ReadingPlan = willFinish ? { target, startedOn: startShown.v || undefined, finishedOn: finishShown.v, opinion, ...(totalPages && totalPages !== book.totalPages ? { totalPages } : {}), rows: parsed }
      : { target: 'log', rows: parsed, logReadId: logRead, ...(totalPages && totalPages !== book.totalPages ? { totalPages } : {}) };
    onSave({ plan });
  }
  const title = context === 'log' ? 'Log reading sessions' : context === 'add' ? 'Already read' : target === 'past' ? (context === 'past-read' ? 'Add a past read' : 'Another read, finished') : context === 'last-page' ? 'You reached the last page' : reread ? 'Another read, finished' : 'You finished it';
  const tag = (s: DateSource) => sourceText[s] ? <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, backgroundColor: mixColor(s === 'sessions' || s === 'timer' ? c.primary : c.secondary, 0.14) }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.66), letterSpacing: rem(0.66) * 0.04, color: s === 'sessions' || s === 'timer' ? c.text : c.muted }}>{sourceText[s]}</Text></View> : null;
  const err = (field: 'startedOn' | 'finishedOn') => dateProblems.find((p) => p.field === field && (showAll || field === 'startedOn' || !!finishShown.v))?.message;
  const problem = (t?: string) => t ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.secondary }} /><Text accessibilityRole="alert" style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.78), lineHeight: rem(0.78) * 1.35, color: c.text }}>{t}</Text></View> : null;
  const small = (t: string) => <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), lineHeight: rem(0.74) * 1.4, color: c.muted }}>{t}</Text>;
  const section = (label: string, children: React.ReactNode) => <View style={{ gap: 7 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>{label}</Text>{children}</View>;
  const summary = completionSummary({ finishedOn: finishShown.v, totalPages, sessions: sessionCount, minutes: Math.round(minutes / 60), rating });
  const toggle = (on: boolean, onPress: () => void, icon: React.ReactNode, strong: string, sub: string) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? mixColor(c.primary, 0.08, c.surfaceSubtle) : c.surfaceSubtle }}>
      {icon}
      <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.88), color: c.text }}>{strong}</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.76), color: c.muted }}>{sub}</Text></View>
    </Pressable>
  );
  const field = { minHeight: 44, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16 };

  return (
    <MuseDrawer visible title={title} onClose={onClose} onDone={() => save(false)} doneDisabled={busy}
      doneLabel={busy ? 'Saving…' : willFinish ? 'Save as Finished' : parsed.length > 1 ? `Save ${parsed.length} sessions` : 'Save sessions'}
      cancelLabel={context === 'last-page' ? 'Not finished yet' : context === 'timer' ? 'Back to the sitting' : 'Cancel'}
      extraAction={(context === 'shelf' || context === 'last-page') && mode === 'dates' ? { label: 'Skip details', onPress: () => save(true) } : undefined}
      footer={<View style={{ gap: 6 }}>
        <View style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: mixColor(c.primary, 0.3, c.border), backgroundColor: mixColor(c.primary, 0.06) }}>
          <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.editorial, fontSize: rem(0.92), lineHeight: rem(0.92) * 1.35, color: c.text, fontVariant: ['tabular-nums'] }}>{willFinish ? summary : `${parsed.length} ${parsed.length === 1 ? 'session' : 'sessions'} to save${parsed.length ? ` · ${parsed.reduce((n, p) => n + p.pages, 0)} pages` : ''}`}</Text>
        </View>
        {showAll && blocking ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.text }}>Check the highlighted fields above.</Text> : null}
      </View>}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.primary, 0.06) }}>
        {book.coverUrl ? <Image source={{ uri: book.coverUrl }} style={{ width: 56, height: 84, borderRadius: 6 }} accessibilityIgnoresInvertColors />
          : <View style={{ width: 56, height: 84, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.secondary, 0.18, c.surfaceControl) }}><Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.4), color: c.primary }}>{book.title.slice(0, 1)}</Text></View>}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: rem(1.05), color: c.text }}>{book.title}</Text>
          {book.author ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}>{book.author}</Text> : null}
          {willFinish && target === 'past' ? small(`Added to your reading history${history.length ? ` · your other ${history.length === 1 ? 'read keeps its' : 'reads keep their'} own rating and review` : ''}`) : null}
          {willFinish && target === 'current' && reread ? small(`Read ${history.length + 1} · your earlier ${history.length === 1 ? 'read keeps its' : 'reads keep their'} own rating and review`) : null}
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', top: 8, right: 10, flexDirection: 'row', gap: 4 }}><Icon name="sparkle" size={16} color={c.primary} /><Icon name="sparkle" size={11} color={c.secondary} /><Icon name="sparkle" size={9} color={c.pop} /></View>
      </View>
      {error ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.urgency }}>{error}</Text> : null}

      {hasOpen && (context === 'add' || context === 'past-read') ? section('Which read is this?', <>
        <Seg label="Which read is this" value={which} onChange={setWhich} options={[['current', 'My current read'], ['past', 'An earlier read']]} />
        {small(which === 'current' ? 'Finishes the read in progress and keeps its sessions.' : 'Adds a finished read from before; your current read carries on.')}
      </>) : null}

      {context === 'log' && reads.length > 1 ? section('Which read?', <ChoiceMenu label="Which read these sessions belong to" value={logRead} options={reads.map((r) => ({ id: r.id, label: readLabel(r, yearDate) }))} onSelect={setLogRead} />) : null}

      {context !== 'log' ? section('How would you like to record it?', <>
        <Seg label="How to record this read" value={mode} onChange={setMode} options={[['dates', 'Start & finish dates'], ['sessions', 'Reading sessions']]} />
        {small(mode === 'dates' ? 'Just the dates. Muse won’t invent sessions, pages per day or reading time.' : 'Enter the sessions you have, all at once. Time counts only where you enter minutes.')}
      </>) : null}

      {own.length > 0 && willFinish && target === 'current' ? small(`Already logged for this read: ${own.length} ${own.length === 1 ? 'session' : 'sessions'} · ${minutesText(own.reduce((n, s) => n + sessionSeconds(s), 0))} · ${own.reduce((n, s) => n + s.pages, 0)} pages. They stay as they are.`) : null}

      {usingRows ? <View style={{ gap: 7 }}>
        <SessionRows rows={rows} onChange={setRows} parsed={parsed} issues={issues} showAll={showAll} touched={touched} onTouch={(k) => setTouched((t) => new Set(t).add(k))} today={today} totalPages={totalPages} firstStart={firstStart} accepted={accepted} onAccept={setAccepted} />
        {showAll && rows.every(isBlankRow) ? problem(context === 'log' ? 'Add at least one session.' : 'Add at least one session, or choose Start & finish dates.') : null}
        {willFinish && suggested.lastPage !== undefined && totalPages && !suggested.complete ? small(`Your sessions end on page ${suggested.lastPage} of ${totalPages}. Muse won’t invent the rest; enter the day you finished.`) : null}
      </View> : null}

      {context === 'log' && book.status !== 'finished' ? toggle(logFinish, () => setLogFinish((v) => !v), <Icon name="sparkle" size={18} color={c.primary} />,
        logFinish ? 'These sessions finished the book' : 'I finished the book with these sessions',
        logFinish ? 'Add the dates, rating and review below.' : 'Records the read as Finished, with its dates, rating and review.') : null}

      {willFinish ? (
        <View style={{ gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.text }}>Started <Text style={{ fontSize: rem(0.72), color: c.muted }}>optional</Text></Text>{tag(startShown.s)}</View>
            <DateField label="Started" hideLabel optional emptyLabel="Not recorded" value={startShown.v || undefined} onChange={(v) => setStart({ v: v ?? '', s: 'entered' })} />
            {problem(err('startedOn'))}
          </View>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.text }}>Finished</Text>{tag(finishShown.s)}</View>
            <DateField label="Finished on" hideLabel optional={!finishShown.v} emptyLabel="Choose the day" value={finishShown.v || undefined} onChange={(v) => setFinish({ v: v ?? '', s: 'entered' })} />
            {problem(err('finishedOn'))}
          </View>
          <View style={{ gap: 5 }}>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.text }}>Pages <Text style={{ fontSize: rem(0.72), color: c.muted }}>in the edition you read</Text></Text>
            <TextInput accessibilityLabel="Pages in the edition you read" keyboardType="number-pad" value={pages} placeholder="Not recorded" placeholderTextColor={c.muted} onChangeText={(t) => setPages(t.replace(/\D/g, ''))} style={[field, pagesProblem ? { borderColor: c.secondary } : null]} />
            {problem(pagesProblem)}
          </View>
        </View>
      ) : null}

      {willFinish ? <>
        <HalfStarRating value={rating} onChange={setRating} />
        <View style={{ gap: 5 }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.text }}>Book in Three Emojis <Text style={{ fontSize: rem(0.72), color: c.muted }}>optional</Text></Text>
          {small('Tell the story in up to three little symbols.')}
          <TextInput accessibilityLabel="Book in Three Emojis" value={emojis} placeholder="Choose up to three emojis" placeholderTextColor={c.muted} onChangeText={(t) => setEmojis(graphemes(t).slice(0, 3).join(''))} style={[field, { fontSize: emojis ? 22 : 16 }]} />
        </View>
        {toggle(favorite, () => setFavorite((v) => !v), <Heart filled={favorite} size={22} />, favorite ? 'A favourite in your reading log' : 'Mark as a favourite in my reading log',
          finishShown.v ? `It joins your favourites for ${finishShown.v.slice(0, 4)} in the Atlas.` : 'It joins your favourites for the year you finished it.')}
        <View style={{ gap: 5 }}>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.text }}>Final thoughts on this read <Text style={{ fontSize: rem(0.72), color: c.muted }}>optional</Text></Text>
          <TextInput accessibilityLabel="Final thoughts on this read" multiline value={review} onChangeText={setReview} maxLength={5000} style={[field, { minHeight: 110, paddingTop: 10, textAlignVertical: 'top' }]} />
        </View>
      </> : null}

      {finishShown.v && willFinish && finishShown.v.slice(0, 7) !== today.slice(0, 7) ? small(`It counts in ${new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${finishShown.v}T12:00:00Z`))}, when you finished it.`) : null}
    </MuseDrawer>
  );
}
