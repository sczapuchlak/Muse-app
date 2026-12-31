import { CardSky } from '@native/components/CardSky';
import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Book, ReadingGoal, ReadingSession } from '@/lib/whimsy/models';
import { dateLabel } from '@/lib/dates';
import { readingSeries } from '@/lib/whimsy/books';
import { sessionSeconds } from '@/lib/whimsy/reading-stats';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { ChoiceMenu, mixColor } from '@native/components/MusePrimitives';
import { DateField } from '@native/components/DateField';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { duration, monthLabel, yearDate } from './kit';
import { PagedList } from './band';
import { ChartPanel } from './charts';
import { CalCover } from './calendar';

/** The Atlas overview's last pair, stacked on a phone: "Reading by period" and SessionHistory, from Production's computed styles. */
const PERIODS: Record<ReadingGoal['period'], string> = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' };

export function ReadingByPeriod({ sessions }: { sessions: ReadingSession[] }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [range, setRange] = useState<ReadingGoal['period']>('week');
  const series = readingSeries(sessions, range), maxTime = Math.max(1, ...series.map((s) => s.seconds));
  return (
    <ChartPanel title="Reading by period" note="The bar is reading time (longest period = full); pages and sessions are beneath it. Newest first.">
      <View style={{ gap: 10 }}>
        <View style={{ alignSelf: 'flex-start' }}><ChoiceMenu label="Period" value={range} options={(Object.keys(PERIODS) as ReadingGoal['period'][]).map((id) => ({ id, label: PERIODS[id] }))} onSelect={setRange} /></View>
        {!series.length ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.cardMuted }}>Time and pages by {PERIODS[range].toLowerCase().replace('ly', '')} appear after your first saved session.</Text>
          : <PagedList items={[...series].reverse()} size={5} label="reading by period" gap={12} render={(item) => { const pct = Math.max(item.seconds ? 4 : 0, Math.round((100 * item.seconds) / maxTime)); return (
            <View key={item.start} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <Text style={{ flex: 1, fontFamily: fonts.uiBold, fontSize: 14.72, lineHeight: 22.08, color: c.cardInk }}>{range === 'year' ? item.start.slice(0, 4) : range === 'month' ? monthLabel(item.start.slice(0, 7)) : range === 'week' ? `Week of ${yearDate(item.start)}` : yearDate(item.start)}</Text>
                <Text style={{ maxWidth: 52, marginTop: 1, fontFamily: fonts.uiSemibold, fontSize: 13.44, lineHeight: 20.16, color: c.cardInk, fontVariant: ['tabular-nums'] }}>{item.seconds ? duration(item.seconds) : 'No timed reading'}</Text>
              </View>
              <View accessibilityRole="progressbar" accessibilityLabel={`${duration(item.seconds)} read`} accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: 10, borderRadius: 999, backgroundColor: 'rgba(42,165,138,0.16)', boxShadow: 'inset 0 0 0 1px rgba(69,160,141,0.26)' }}>
                <LinearGradient colors={[c.secondary, c.primary, c.pop]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct}%`, height: 10, borderRadius: 999, boxShadow: '0 0 8px rgba(214,103,173,0.34)' }} />
                {/* the glowing bookmark at the end of the water */}
                <View style={{ position: 'absolute', top: -1, left: `${pct}%`, marginLeft: -6, width: 12, height: 12, borderRadius: 6, backgroundColor: mixColor(c.pop, 0.85, '#ffffff'), borderWidth: 3, borderColor: mixColor(c.pop, 0.55), boxShadow: `0 0 10px 2px ${mixColor(c.pop, 0.7)}` }} />
              </View>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.84, lineHeight: 17.76, color: c.cardMuted, fontVariant: ['tabular-nums'] }}>{item.pages} {item.pages === 1 ? 'page' : 'pages'} · {item.sessions} {item.sessions === 1 ? 'session' : 'sessions'}</Text>
            </View>); }} />}
      </View>
    </ChartPanel>
  );
}

const minutes = (seconds: number) => seconds ? seconds < 60 ? 'under a minute' : `${Math.round(seconds / 60)} min` : 'time not recorded';
const PAGE = 4;

export function SessionHistory({ sessions, books, onEdit, onDelete }: { sessions: ReadingSession[]; books: Book[]; onEdit: (s: ReadingSession) => void; onDelete: (s: ReadingSession) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [bookId, setBookId] = useState(''), [from, setFrom] = useState<string | undefined>(), [to, setTo] = useState<string | undefined>(), [query, setQuery] = useState(''), [limit, setLimit] = useState(PAGE);
  const [datesOpen, setDatesOpen] = useState(false), [menu, setMenu] = useState<string | null>(null);
  const title = (id: string) => { const b = books.find((x) => x.id === id); return b ? `${b.title}${b.archivedAt ? ' (archived)' : ''}` : 'Book unavailable'; };
  const text = query.trim().toLowerCase();
  const rows = sessions.filter((s) => (!bookId || s.bookId === bookId) && (!from || s.date >= from) && (!to || s.date <= to) && (!text || `${title(s.bookId)} ${s.notes ?? ''}`.toLowerCase().includes(text)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.activeSegments[0]?.start ?? b.createdAt).localeCompare(a.activeSegments[0]?.start ?? a.createdAt));
  const seconds = rows.reduce((n, s) => n + sessionSeconds(s), 0), pages = rows.reduce((n, s) => n + s.pages, 0);
  const bookOptions = [{ id: '', label: 'All books' }, ...[...books].sort((a, b) => a.title.localeCompare(b.title)).map((b) => ({ id: b.id, label: `${b.title}${b.archivedAt ? ' (archived)' : ''}` }))];
  const pill = { borderWidth: 1, borderColor: c.border } as const;
  return (
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 18, padding: 1 }}>
      <View style={{ borderRadius: 17, backgroundColor: c.surface, paddingVertical: 14, paddingHorizontal: 16, gap: 10 }}><CardSky radius={17} />
        <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialSemibold, fontSize: 18.24, lineHeight: 21, color: c.cardInk }}>Session history</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, color: c.cardMuted }}>{rows.length} {rows.length === 1 ? 'session' : 'sessions'} · {minutes(seconds)} · {pages} pages</Text>
        </View>
        <View style={{ gap: 8 }}>
          <View style={{ height: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 14, ...pill, backgroundColor: c.surface }}>
            <Icon name="search" size={17} color={c.cardMuted} />
            <TextInput accessibilityLabel="Search sessions" value={query} onChangeText={(v) => { setQuery(v); setLimit(PAGE); }} placeholder="Search titles and notes" placeholderTextColor={c.cardMuted} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 14, color: c.cardInk, paddingVertical: 10 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <ChoiceMenu label="Book" value={bookId} options={bookOptions} onSelect={(id) => { setBookId(id); setLimit(PAGE); }} style={{ maxWidth: 170 }} />
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: datesOpen }} onPress={() => setDatesOpen(!datesOpen)} style={{ height: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 999, ...pill, backgroundColor: c.surfaceControl }}>
              <Text style={{ fontSize: 15 }}>📅</Text><Text style={{ fontFamily: fonts.ui, fontSize: 13.76, color: c.cardInk }}>{from || to ? `${from ? dateLabel(from) : 'Start'} – ${to ? dateLabel(to) : 'today'}` : 'Dates'}</Text>
            </Pressable>
          </View>
          {datesOpen || from || to ? <View style={{ gap: 6 }}>
            <DateField label="From" value={from} optional emptyLabel="Start" onChange={(v) => { setFrom(v); setLimit(PAGE); }} />
            <DateField label="To" value={to} optional emptyLabel="Today" onChange={(v) => { setTo(v); setLimit(PAGE); }} />
            {from || to ? <Pressable onPress={() => { setFrom(undefined); setTo(undefined); }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.link }}>Clear</Text></Pressable> : null}
          </View> : null}
        </View>
        {!sessions.length ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.cardMuted }}>Saved sessions will be listed here.</Text> : !rows.length ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.cardMuted }}>No sessions match these filters.</Text> : (
          <View style={{ gap: 8 }}>
            {rows.slice(limit - PAGE, limit).map((s) => { const d = new Date(`${s.date}T12:00:00Z`); const book = books.find((b) => b.id === s.bookId); return (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 15, ...pill, backgroundColor: c.surfaceSubtle }}>
                {/* Production's .muse-history-date: 160deg aqua→primary wash (her call: every session, logged ones too) */}
                <LinearGradient colors={[mixColor(c.secondary, 0.22), mixColor(c.primary, 0.16)]} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={{ width: 42, height: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.6, lineHeight: 14.4, letterSpacing: 0.8, textTransform: 'uppercase', color: c.cardMuted }}>{new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(d)}</Text>
                  <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 21.6, lineHeight: 21.6, color: c.cardInk, fontVariant: ['tabular-nums'] }}>{d.getUTCDate()}</Text>
                </LinearGradient>
                <View style={{ width: 31, height: 48, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 5, borderBottomRightRadius: 5, overflow: 'hidden', backgroundColor: c.surfaceControl, boxShadow: '1px 2px 6px rgba(0,0,0,0.35)' }}><CalCover book={book} size={6} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text accessibilityLabel={`${dateLabel(s.date)} · ${title(s.bookId)}`} numberOfLines={1} style={{ fontFamily: fonts.editorialSemibold, fontSize: 16, lineHeight: 24, color: c.cardInk }}>{title(s.bookId)}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 2, alignItems: 'center' }}>
                    {[minutes(sessionSeconds(s)), `${s.pages} ${s.pages === 1 ? 'page' : 'pages'}`, ...(s.startingPage !== undefined && s.endingPage !== undefined ? [`p. ${s.startingPage}–${s.endingPage}`] : [])].map((t, i) => <Text key={i} style={{ fontFamily: fonts.uiSemibold, fontSize: 12.8, lineHeight: 19.2, color: c.cardMuted, fontVariant: ['tabular-nums'] }}>{i ? <Text style={{ color: mixColor(c.cardMuted, 0.5) }}>·  </Text> : null}{t}</Text>)}
                    {s.reread ? <Tag label="reread" /> : null}
                  </View>
                  {s.notes ? <View style={{ marginTop: 4, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: mixColor(c.primary, 0.5) }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 14.4, lineHeight: 20, color: c.cardInk }}>{s.notes}</Text></View> : null}
                  {menu === s.id ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                    <Pressable accessibilityRole="button" onPress={() => { setMenu(null); onEdit(s); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, ...pill, backgroundColor: c.surfaceControl }}><Icon name="edit" size={15} color={c.cardInk} /><Text style={{ fontSize: 13, color: c.cardInk }}>Edit session</Text></Pressable>
                    <Pressable accessibilityRole="button" onPress={() => { setMenu(null); onDelete(s); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, ...pill, backgroundColor: c.surfaceControl }}><Icon name="trash" size={15} color={c.cardInk} /><Text style={{ fontSize: 13, color: c.cardInk }}>Delete</Text></Pressable>
                  </View> : null}
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Session ${dateLabel(s.date)} ${title(s.bookId)}: edit or delete`} onPress={() => setMenu(menu === s.id ? null : s.id)} style={{ width: 34, height: 34, borderRadius: 17, ...pill, backgroundColor: c.surfaceControl, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 17.6, lineHeight: 18, color: c.cardInk }}>⋯</Text>
                </Pressable>
              </View>); })}
          </View>
        )}
        {rows.length > PAGE ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7 }}>
          <Text style={{ marginRight: 4, fontFamily: fonts.uiSemibold, fontSize: 11.52, color: c.cardMuted, fontVariant: ['tabular-nums'] }}>{limit - PAGE + 1}–{Math.min(rows.length, limit)} of {rows.length}</Text>
          {[-1, 1].map((dir) => { const off = dir < 0 ? limit <= PAGE : limit >= rows.length; return <Pressable key={dir} accessibilityRole="button" accessibilityLabel={dir < 0 ? 'Newer sessions' : 'Older sessions'} disabled={off} onPress={() => setLimit(limit + dir * PAGE)} style={{ width: 32, height: 32, borderRadius: 10, ...pill, backgroundColor: c.surfaceControl, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.45 : 1 }}>
            <View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={15} color={c.cardInk} /></View>
          </Pressable>; })}
        </View> : null}
      </View>
    </LinearGradient>
  );
}

function Tag({ label }: { label: string }) {
  const { theme } = useTheme();
  return <View style={{ paddingHorizontal: 7, borderRadius: 999, backgroundColor: mixColor(theme.c.secondary, 0.16) }}><Text style={{ fontFamily: fonts.ui, fontSize: 10.56, lineHeight: 15.84, letterSpacing: 0.63, textTransform: 'uppercase', color: theme.c.cardInk }}>{label}</Text></View>;
}
