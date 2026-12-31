import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { positionInterpretation, spreadById, tarotById, tarotCards, tarotInsights, tarotSpreads, type TarotCard, type TarotOrientation } from '@/lib/whimsy/tarot';
import type { TarotReading } from '@/lib/whimsy/models';
import { dateLabel, shiftDate, weekDates } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Sheet } from '@native/components/Screen';
import { MuseSegmented } from '@native/components/MuseSegmented';
import { LinearGradient } from 'expo-linear-gradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { DreamSearch } from '@native/features/whimsy/dreams/parts';
import { PickerSheet } from '@native/features/envision/compass/stories/parts';
import { KickerText } from '@native/features/envision/compass/parts';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardArt, CardBack } from './CardArt';
import { openGrimoireEntry } from './Grimoire';
import { PageHead, InviteCard, JournalPanel, JournalStat } from '../JournalKit';
import { addFollowup, saveReading, uuid, type Extras } from './store';
import { ShareToStream } from '@native/features/stream-share/ShareToStream';

/** --journal-a / --journal-b for the Tarot Reading Journal (.muse-tarot-journal-page). */
function useInk() { const { theme } = useTheme(); const c = theme.c as unknown as Record<string, string>; return { a: c.chart6 ?? theme.c.secondary, b: mixColor('#f2c46a', 0.75, c.chart3 ?? theme.c.primary), c3: c.chart3 ?? theme.c.primary }; }

export function ReadingJournal({ readings: all, extras, today, initialReading, onBegin, busy, setBusy, onError, retry }: { readings: TarotReading[]; extras: Extras; today: string; initialReading?: string; onBegin: () => void; busy: boolean; setBusy: (b: boolean) => void; onError: (m: string) => void; retry: () => Promise<void> }) {
  const { theme } = useTheme();
  const c = theme.c, ink = useInk();
  const [search, setSearch] = useState(''), [date, setDate] = useState(''), [card, setCard] = useState(''), [spread, setSpread] = useState(''), [tag, setTag] = useState('');
  const [view, setView] = useState<'timeline' | 'calendar'>('timeline'), [month, setMonth] = useState(today.slice(0, 7)), [menu, setMenu] = useState<'' | 'card' | 'spread' | 'tag'>(''), [open, setOpen] = useState(initialReading ?? ''), [freq, setFreq] = useState(false);
  const insights = useMemo(() => tarotInsights(all), [all]), tags = useMemo(() => [...new Set(all.flatMap((x) => x.tags ?? []))].sort(), [all]);
  const readings = all.filter((x) => `${x.question ?? ''} ${x.reflection} ${x.tags?.join(' ') ?? ''}`.toLowerCase().includes(search.toLowerCase()) && (!date || x.date === date) && (!card || x.cards.some((k) => k.card.contentId === card)) && (!spread || x.spreadId === spread) && (!tag || x.tags?.includes(tag))).sort((a, b) => b.readAt.localeCompare(a.readAt));
  const top = insights.topCards.slice(0, 3).map(([id, count]) => ({ card: tarotById(id), count })).filter((x): x is { card: TarotCard; count: number } => !!x.card);
  const selected = all.find((x) => x.id === open);
  // .muse-filter-toolbar on a phone: each menu trigger is half the row and 44px tall (globals.css @max-width 600px).
  const filterBtn = (label: string, on: boolean, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexGrow: 1, flexBasis: '40%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, height: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: pressed ? c.washSecondary : on ? mixColor(c.primary, 0.1, c.surfaceControl ?? c.surfaceSubtle) : c.surfaceControl ?? c.surfaceSubtle })}>
    <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: 12.8, color: on ? c.selectedText : c.text }}>{label}</Text><Icon name="chevron" size={14} color={c.muted} /></Pressable>;
  return <View style={{ gap: 16 }}>
    <PageHead>
      <View style={{ gap: 10 }}>
        <KickerText>The Reading Journal</KickerText>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 32, lineHeight: 32.64, color: c.text }}>What the cards have been saying</Text>
        <Text style={{ fontSize: 14, lineHeight: 22.4, color: c.muted }}>A record of your ritual: only readings you choose to save appear here, with your question, your reflection and every follow-up.</Text>
        {insights.total > 0 && <View style={{ flexDirection: 'row', gap: 8 }}>
          <JournalStat fill label={insights.total === 1 ? 'Reading' : 'Readings'} value={String(insights.total)} />
          <JournalStat fill label="Unique cards" value={String(insights.unique)} small=" of 78" />
          <JournalStat fill label="Upright : Reversed" value={`${insights.upright} : ${insights.reversed}`} />
        </View>}
        <MuseButton primary height={44} label={insights.total ? 'Begin a reading' : 'Begin your first reading'} onPress={onBegin} style={{ alignSelf: 'stretch', borderRadius: 10 }} />
      </View>
      <JournalArt top={top} />
    </PageHead>

    <JournalPanel pad={14}>
      <View style={{ gap: 10 }}>
        <DreamSearch label="Search readings" value={search} onChange={setSearch} placeholder="Search question or reflection…" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, columnGap: 12 }}>
          {date ? filterBtn(dateLabel(date), true, () => setDate('')) : filterBtn('Any date', false, () => { setView('calendar'); })}
          {filterBtn(tarotById(card)?.name ?? 'All cards', !!card, () => setMenu('card'))}
          {filterBtn(spreadById(spread)?.name ?? 'All spreads', !!spread, () => setMenu('spread'))}
          {filterBtn(tag ? `#${tag}` : 'All tags', !!tag, () => setMenu('tag'))}
        </View>
        <MuseSegmented label="Journal view" value={view} options={[{ id: 'timeline', label: 'Timeline' }, { id: 'calendar', label: 'Calendar' }] as const} onChange={setView} />
      </View>
      {view === 'calendar' && <Calendar month={month} onMonth={setMonth} onPick={(d) => setDate(d === date ? '' : d)} picked={date} readings={all} />}
      {insights.total > 0 && <View style={{ gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: freq }} onPress={() => setFreq(!freq)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ transform: [{ rotate: freq ? '0deg' : '-90deg' }] }}><Icon name="chevron" size={13} color={c.text} /></View><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>Reading frequency</Text></Pressable>
        {freq && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{insights.months.map(([m, n]) => <View key={m} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: c.border }}><Text style={{ fontSize: 13, color: c.text }}>{m}: {n}</Text></View>)}</View>}
      </View>}
      {!readings.length && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        <View style={{ flexDirection: 'row' }}>{[0, 1, 2].map((i) => <View key={i} style={{ marginLeft: i ? -8 : 0, borderRadius: 4, overflow: 'hidden' }}><CardBack width={28} /></View>)}</View>
        <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 19, color: c.text }}>{all.length ? 'No readings match these filters.' : 'A place for what stays with you.'}</Text><Text style={{ fontSize: 14, color: c.muted }}>{all.length ? 'Try another date, card, or search.' : 'Save a reading from the table to return to it here.'}</Text></View>
      </View>}
      <View style={{ gap: 14 }}>
        {readings.map((r) => <Entry key={r.id} reading={r} followups={extras.followups.filter((f) => f.reading_id === r.id).length} onPress={() => setOpen(r.id)} />)}
        {view === 'timeline' && readings.length > 0 && readings.length === all.length && readings.length % 3 !== 0 && <InviteCard title="Draw a new reading" note="A question, a spread, and whatever the cards have to say." cta="Begin" ink={ink.a} art={<InviteFan />} onPress={onBegin} />}
      </View>
    </JournalPanel>

    <PickerSheet visible={menu === 'card'} title="Filter by card" options={[{ id: '', label: 'All cards' }, ...tarotCards.map((x) => ({ id: x.id, label: x.name }))]} onSelect={setCard} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'spread'} title="Filter by spread" options={[{ id: '', label: 'All spreads' }, ...tarotSpreads.map((x) => ({ id: x.id, label: x.name }))]} onSelect={setSpread} onClose={() => setMenu('')} />
    <PickerSheet visible={menu === 'tag'} title="Filter by tag" options={[{ id: '', label: 'All tags' }, ...tags.map((x) => ({ id: x, label: `#${x}` }))]} onSelect={setTag} onClose={() => setMenu('')} />
    {selected && <SavedReading key={selected.id} reading={selected} extras={extras} onClose={() => setOpen('')} busy={busy} setBusy={setBusy} onError={onError} retry={retry} />}
  </View>;
}


/** TarotJournalArt: the cards that keep appearing, fanned on a candle-lit stage (three face-down cards before the first reading). */
function JournalArt({ top }: { top: { card: TarotCard; count: number }[] }) {
  const { theme } = useTheme();
  const n = top.length || 3, w = 112, h = Math.round(w * 572 / 330);
  // .muse-tarot-journal-fan: rotate(o·14°) translateY(o²·6px); on hover (a phone's first touch/visit) it opens to o·20°, o²·8−6px.
  const open = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.timing(open, { toValue: 1, duration: 700, delay: 250, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }); a.start(); return () => a.stop(); }, [open]);
  return <View importantForAccessibility="no-hide-descendants" style={{ alignItems: 'center', gap: 12 }}>
    <View style={{ width: '100%', height: 210 }}>
      <CssGradient css={`radial-gradient(circle at 50% 50%, ${mixColor('#ffcf73', 0.5)}, transparent 70%)`} style={{ position: 'absolute', left: '14%', right: '14%', bottom: -4, height: 22 }} />
      {Array.from({ length: n }, (_, i) => { const o = i - (n - 1) / 2, item = top[i];
        const rotate = open.interpolate({ inputRange: [0, 1], outputRange: [`${o * 14}deg`, `${o * 20}deg`] }), lift = open.interpolate({ inputRange: [0, 1], outputRange: [o * o * 6, o * o * 8 - 6] });
        return <Animated.View key={i} style={{ position: 'absolute', left: '50%', bottom: 6, marginLeft: -w / 2, width: w, transform: [{ translateY: h * 0.7 }, { rotate }, { translateY: -h * 0.7 }, { translateY: lift }], borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: mixColor('#f2c46a', 0.35), shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 15, shadowOffset: { width: 0, height: 16 } }}>
          {item ? <CardArt card={item.card} width={w - 2} radius={0} /> : <CardBack width={w} />}</Animated.View>; })}
    </View>
    {top[0] && <View style={{ alignItems: 'center', gap: 1 }}>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.2, textTransform: 'uppercase', color: theme.c.muted }}>Keeps appearing</Text>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 20, color: theme.c.text }}>{top[0].card.name}</Text>
      <Text style={{ fontSize: 12.5, color: theme.c.muted }}>drawn {top[0].count}×</Text>
    </View>}
  </View>;
}

/** .muse-tarot-entry: a candle-lit stage with the drawn cards fanned, then the date, spread, title and reflection. */
function Entry({ reading: r, followups, onPress }: { reading: TarotReading; followups: number; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, ink = useInk(), { width } = useWindowDimensions();
  const names = r.cards.map((k) => tarotById(k.card.contentId)?.name).filter(Boolean) as string[], shown = r.cards.slice(0, 5), n = shown.length;
  const stars = useMemo(() => [[12, 22, 1], [84, 18, 1.4], [30, 60, 1], [70, 40, 1], [92, 70, 1]], []), sw = width - 32 - 36;
  return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 20, padding: 1 }}><Pressable accessibilityRole="button" accessibilityLabel={`${dateLabel(r.date)}, ${spreadById(r.spreadId)?.name ?? r.spreadId}: ${r.question || names.join(', ')}`} onPress={onPress}
    style={({ pressed }) => ({ gap: 7, paddingHorizontal: 15, paddingBottom: 13, borderRadius: 19, backgroundColor: c.surface, overflow: 'hidden', opacity: pressed ? 0.9 : 1 })}><CardSky />
    <View style={{ height: 150, marginHorizontal: -16, marginBottom: 6, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', zIndex: 1 }}>
      <CssGradient css={`radial-gradient(circle at 50% 105%, ${mixColor('#f2b44e', 0.26)}, transparent 70%), radial-gradient(circle at 50% 100%, ${mixColor(ink.a, 0.3)}, transparent 75%), linear-gradient(180deg, ${mixColor(ink.a, 0.1, c.surfaceSubtle)}, ${c.surface})`} style={{ position: 'absolute', inset: 0 }} />
      <Svg width={sw} height={150} style={{ position: 'absolute', left: 0, top: 0, opacity: 0.6 }}>{stars.map(([x, y, rr], i) => <Circle key={i} cx={(x! / 100) * sw} cy={(y! / 100) * 150} r={rr} fill={i === 1 ? '#ffe39a' : '#ffffff'} />)}</Svg>
      <CssGradient css={`radial-gradient(circle at 50% 50%, ${mixColor('#ffcf73', 0.45)}, transparent 70%)`} style={{ position: 'absolute', left: '12%', right: '12%', bottom: 6, height: 18 }} />
      {shown.map((k, i) => { const card = tarotById(k.card.contentId), o = i - (n - 1) / 2; if (!card) return null;
        return <View key={`${k.card.contentId}-${i}`} style={{ width: 62, height: 106, marginHorizontal: -7, transform: [{ translateY: 53 * 1.3 }, { rotate: `${o * 7}deg` }, { translateY: -53 * 1.3 + o * o * 2 + 6 }], borderRadius: 5, overflow: 'hidden', borderWidth: 1, borderColor: mixColor(c.secondary, 0.4, c.border), shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 9, shadowOffset: { width: 0, height: 8 } }}>
          <CardArt card={card} orientation={k.orientation} width={60} radius={0} style={{ height: 104 }} /></View>; })}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: c.muted }}>{dateLabel(r.date)}</Text>
      <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: c.border }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: c.muted }}>{spreadById(r.spreadId)?.name ?? r.spreadId}</Text></View>
    </View>
    <Text numberOfLines={2} style={{ fontFamily: fonts.editorial, fontSize: 18, lineHeight: 23, color: c.text }}>{r.question || names.join(' · ')}</Text>
    {r.question ? <Text style={{ fontSize: 12.5, color: c.muted }}>{names.join(' · ')}</Text> : null}
    {r.reflection ? <Text numberOfLines={3} style={{ paddingLeft: 11, borderLeftWidth: 2, borderColor: mixColor(ink.c3, 0.6), fontFamily: fonts.editorialItalic, fontSize: 15, lineHeight: 22.5, color: c.text }}>{r.reflection}</Text>
      : <Text style={{ paddingLeft: 11, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: mixColor(ink.c3, 0.6), fontSize: 13, color: c.muted }}>No reflection yet. Open to add one.</Text>}
    {(r.mood || r.tags?.length || followups > 0) ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingTop: 4 }}>
      {[r.mood, ...(r.tags ?? []).slice(0, 3).map((t) => `#${t}`), followups > 0 ? `${followups} follow-up${followups === 1 ? '' : 's'}` : ''].filter(Boolean).map((t) => <View key={t} style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><Text style={{ fontSize: 11.5, color: c.muted }}>{t}</Text></View>)}
    </View> : null}
  </Pressable></LinearGradient>;
}

/** The Tarot invite card's art: three face-down cards fanned. */
function InviteFan() {
  return <View style={{ width: 150, height: 104 }}>{[-16, 0, 16].map((r, i) => <View key={i} style={{ position: 'absolute', left: 75 - 28, bottom: 0, width: 56, transform: [{ translateY: 48 * 1.15 }, { rotate: `${r}deg` }, { translateY: -48 * 1.15 }], borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: mixColor('#f2c46a', 0.35), shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 9, shadowOffset: { width: 0, height: 10 } }}><CardBack width={56} /></View>)}</View>;
}

/** TarotCalendar: a month of days, each with how many readings were saved that day. */
function Calendar({ month, onMonth, onPick, picked, readings }: { month: string; onMonth: (m: string) => void; onPick: (d: string) => void; picked: string; readings: TarotReading[] }) {
  const { theme } = useTheme();
  const c = theme.c, first = `${month}-01`, start = weekDates(first)[0]!, last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const days = Math.ceil((last + Math.round((Date.parse(first) - Date.parse(start)) / 864e5)) / 7) * 7, counts = new Map<string, number>();
  for (const r of readings) counts.set(r.date, (counts.get(r.date) ?? 0) + 1);
  const move = (o: number) => { const n = new Date(`${first}T12:00:00Z`); n.setUTCMonth(n.getUTCMonth() + o); onMonth(n.toISOString().slice(0, 7)); };
  return <View style={{ gap: 10, padding: 14, ...theme.lift, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}><CardSky radius={18} />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <MuseButton height={36} label="‹" accessibilityLabel="Previous month" onPress={() => move(-1)} style={{ width: 40, paddingHorizontal: 0 }} />
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text }}>{new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${first}T12:00:00Z`))}</Text>
      <MuseButton height={36} label="›" accessibilityLabel="Next month" onPress={() => move(1)} style={{ width: 40, paddingHorizontal: 0 }} />
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <Text key={d} style={{ width: `${100 / 7}%`, textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted, marginBottom: 4 }}>{d}</Text>)}
      {Array.from({ length: days }, (_, i) => { const day = shiftDate(start, i), n = counts.get(day) ?? 0, on = day === picked;
        return <View key={day} style={{ width: `${100 / 7}%`, padding: 2.5 }}><Pressable accessibilityRole="button" accessibilityLabel={`${dateLabel(day)}${n ? `, ${n} reading${n === 1 ? '' : 's'}` : ''}`} onPress={() => onPick(day)}
          style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: 10, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: on ? mixColor(c.primary, 0.12) : 'transparent', opacity: day.slice(0, 7) !== month ? 0.4 : 1 }}>
          <Text style={{ fontSize: 13.5, color: c.text, fontVariant: ['tabular-nums'] }}>{Number(day.slice(8))}</Text>{n ? <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 9, color: c.primary, paddingHorizontal: 2 }}>{n} {n === 1 ? 'reading' : 'readings'}</Text> : null}</Pressable></View>; })}
    </View>
  </View>;
}

/** The saved reading dialog: every card with its reading, the reflection (editable with tags) and dated follow-ups. */
function SavedReading({ reading: r, extras, onClose, busy, setBusy, onError, retry }: { reading: TarotReading; extras: Extras; onClose: () => void; busy: boolean; setBusy: (b: boolean) => void; onError: (m: string) => void; retry: () => Promise<void> }) {
  const { theme } = useTheme();
  const c = theme.c, spread = spreadById(r.spreadId);
  const [edit, setEdit] = useState(false), [reflection, setReflection] = useState(r.reflection), [tags, setTags] = useState(r.tags?.join(', ') ?? ''), [command, setCommand] = useState('');
  const [draft, setDraft] = useState(''), [followId, setFollowId] = useState(''), [note, setNote] = useState('');
  async function saveEdit() {
    if (busy) return; const id = command || uuid(); setCommand(id); setBusy(true); onError('');
    try { await saveReading({ id: r.id, date: r.date, timeZone: r.timeZone, readAt: r.readAt, deckId: r.deckId, spreadId: r.spreadId, cards: r.cards, question: r.question, reflection, mood: r.mood, tags: tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean).slice(0, 12) } as never, r.revision, id); await retry(); setEdit(false); setCommand(''); setNote('Reflection and tags updated; the drawn cards are unchanged.'); }
    catch (e) { onError(e instanceof Error ? e.message : 'Changes were not saved. Your draft remains.'); }
    finally { setBusy(false); }
  }
  async function saveFollow() {
    if (busy || !draft.trim()) return; const id = followId || uuid(); setFollowId(id); setBusy(true); onError('');
    try { await addFollowup(r.id, draft, id); setDraft(''); setFollowId(''); setNote('Follow-up added without changing your original reflection.'); }
    catch (e) { onError(e instanceof Error ? e.message : 'Follow-up was not saved. Keep your draft and retry.'); }
    finally { setBusy(false); }
  }
  const h4 = (t: string) => <Text style={{ marginTop: 6, fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>{t}</Text>;
  const input = (label: string, v: string, set: (s: string) => void, multi = true) => <View style={{ gap: 5 }}><Text style={{ fontSize: 13.5, color: c.text }}>{label}</Text>
    <TextInput accessibilityLabel={label} multiline={multi} value={v} maxLength={10000} onChangeText={set} style={{ fontFamily: fonts.ui, minHeight: multi ? 90 : 40, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 15, color: c.text, textAlignVertical: 'top' }} /></View>;
  return <Sheet visible title="Saved reading" onClose={onClose}>
    <View style={{ gap: 12 }}>
      <ShareToStream kind="tarot-reading" id={r.id} category="tarot" />
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase', color: c.muted }}>{r.date} · {r.deckId} · {spread?.name ?? r.spreadId}</Text>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 26, lineHeight: 31, color: c.text }}>{r.question || 'A reading to remember'}</Text>
      {r.cards.map((k, i) => { const card = tarotById(k.card.contentId), position = spread?.positions[k.position] ?? `Card ${i + 1}`;
        return card ? <View key={`${k.card.contentId}-${i}`} style={{ flexDirection: 'row', gap: 12 }}>
          <CardArt card={card} orientation={k.orientation} width={78} radius={5} />
          <View style={{ flex: 1, gap: 8 }}>
            <Reflection card={card} orientation={k.orientation} position={position} />
            <Pressable accessibilityRole="link" onPress={() => { onClose(); openGrimoireEntry(card.id, { from: 'journal', orientation: k.orientation, reading: r.id }); }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.primary }}>Explore this card →</Text></Pressable>
          </View>
        </View> : <Text key={i} accessibilityRole="alert" style={{ color: c.muted }}>Historical card content is unavailable.</Text>; })}
      {h4('Your reflection')}
      {edit ? <View style={{ gap: 10 }}>
        {input('Reflection', reflection, (v) => { setReflection(v); setCommand(''); })}
        {input('Tags, separated by commas', tags, (v) => { setTags(v); setCommand(''); }, false)}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><MuseButton primary height={40} label="Save reflection and tags" disabled={busy} onPress={() => void saveEdit()} style={{ paddingHorizontal: 14 }} /><MuseButton height={40} label="Cancel" disabled={busy} onPress={() => setEdit(false)} style={{ paddingHorizontal: 14 }} /></View>
      </View> : <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 25, color: r.reflection ? c.text : c.muted }}>{r.reflection || 'No reflection recorded.'}</Text>
        {r.mood ? <Text style={{ fontSize: 14, color: c.muted }}>Mood: {r.mood}</Text> : null}
        {r.tags?.length ? <Text style={{ fontSize: 14, color: c.muted }}>{r.tags.map((t) => `#${t}`).join(' ')}</Text> : null}
        <MuseButton height={40} label="Edit reflection and tags" onPress={() => { setReflection(r.reflection); setTags(r.tags?.join(', ') ?? ''); setEdit(true); }} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} />
      </View>}
      {h4('Revisit This Reading')}
      {extras.followups.filter((f) => f.reading_id === r.id).map((f) => <View key={f.id} style={{ borderLeftWidth: 2, borderColor: c.primary, paddingVertical: 4, paddingHorizontal: 12, gap: 3 }}>
        <Text style={{ fontSize: 12.5, color: c.muted }}>{new Date(f.created_at).toLocaleString()}</Text><Text style={{ fontSize: 15, lineHeight: 22, color: c.text }}>{f.text}</Text></View>)}
      {input('Add a dated follow-up', draft, setDraft)}
      <MuseButton height={40} label="Add follow-up" disabled={!draft.trim() || busy} onPress={() => void saveFollow()} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} />
      {note ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: c.muted }}>{note}</Text> : null}
    </View>
  </Sheet>;
}
/** ReflectionCard (detailed): position, card, the orientation's meaning, the position's angle, artwork and journal question. */
function Reflection({ card, orientation, position }: { card: TarotCard; orientation: TarotOrientation; position: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: mixColor(c.primary, 0.28, c.border), backgroundColor: mixColor(c.primary, 0.06, c.surfaceSubtle) }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text }}>{position} · {card.name} {orientation === 'reversed' ? '(reversed)' : ''}</Text>
    <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{orientation === 'upright' ? card.upright : card.reversed}</Text>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{positionInterpretation(position)}</Text>
    <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}><Text style={{ fontFamily: fonts.uiBold }}>In the artwork:</Text> {card.symbolism}</Text>
    <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}><Text style={{ fontFamily: fonts.uiBold }}>For your journal:</Text> {card.question}</Text>
  </View>;
}
