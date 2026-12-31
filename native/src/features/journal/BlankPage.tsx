import {JournalComposer,JournalFoot} from './JournalComposer';
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Pressable, TextInput, View, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';
import { router } from 'expo-router';
import { entryTitle, isListed, type Conversation } from '@/lib/journal/model';
import { addDays, onThisDay, streak, weekDays, weekStart } from '@/lib/journal/stats';
import { formatDay, formatShort, greeting, preview } from '@/components/journal/format';
import type { JournalState } from '@/lib/journal/persistence';
import { Card } from '@native/components/Surfaces';
import {IconButton} from '@native/components/Controls';
import {pickJournalPhotos,type JournalPhoto} from './media';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Sheet, DateStepper } from '@native/components/Screen';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts, layout } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { WeekConstellation } from '@native/features/today/cards/SmallCards';
import { primaryJournal } from './data';

const chartOf = (c: Record<string, string>, n: number) => c[`chart${((n - 1) % 8) + 1}`] ?? c.primary;
const yearsAgo = (date: string, today: string) => { const n = Number(today.slice(0, 4)) - Number(date.slice(0, 4)); return n === 1 ? '1 year ago' : `${n} years ago`; };
const openEntry = (id: string) => router.push({ pathname: '/journal/[id]', params: { id } });

/** .mj-streak-flame: the 11×15 clip-path flame, pop → #ff9a3d → #ffcf5a, with its warm glow. */
function Flame() {
  const { theme } = useTheme();
  return <View style={{ shadowColor: 'rgb(255,140,60)', shadowOpacity: 0.6, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } }}>
    <Svg width={11} height={15} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs><LinearGradient id="mj-flame" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={theme.c.pop ?? theme.c.primary} /><Stop offset="0.7" stopColor="#ff9a3d" /><Stop offset="1" stopColor="#ffcf5a" /></LinearGradient></Defs>
      <Polygon points="50,0 72,30 92,55 85,85 50,100 15,85 8,55 30,32" fill="url(#mj-flame)" />
    </Svg>
  </View>;
}

/** components/journal/OnThisDay.tsx: one quiet line; tapping opens the memory (GlassPopover → a sheet on iPhone). */
function OnThisDay({ memories, today, accent, onHistory }: { memories: readonly Conversation[]; today: string; accent: string; onHistory: () => void }) {
  const { theme } = useTheme(), c = theme.c;
  const profile = useProfile();
  const [open, setOpen] = useState(false), [at, setAt] = useState(0), [words, setWords] = useState<Record<string, string>>({});
  const m = memories[Math.min(at, memories.length - 1)];
  useEffect(() => {
    if (!open || !m || m.summary.trim() || words[m.id] !== undefined) return;
    let live = true;
    void Promise.resolve(supabase().from('journal_messages').select('body').eq('user_id', profile.id).eq('conversation_id', m.id).eq('role', 'user').order('created_at').limit(1).maybeSingle())
      .then((r: { data: { body?: string } | null }) => { if (live) setWords((w) => ({ ...w, [m.id]: r.data?.body ?? '' })); }, () => { if (live) setWords((w) => ({ ...w, [m.id]: '' })); });
    return () => { live = false; };
  }, [open, m, words, profile.id]);
  if (!m) return null;
  const text = m.summary.trim() || words[m.id] || '', more = memories.length - 1;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`On this day, ${m.localDate.slice(0, 4)}: ${entryTitle(m)}`} accessibilityState={{ expanded: open }} onPress={() => setOpen(true)}
      style={({ pressed }) => ({ alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 34, paddingVertical: 5, paddingLeft: 10, paddingRight: 11, marginTop: 2, borderRadius: 999, borderWidth: 1, borderColor: pressed ? mixColor(accent, 0.45, c.border) : c.border, backgroundColor: c.surfaceSubtle })}>
      <Text style={{ color: accent, fontSize: 13 }}>✦</Text>
      <Text variant="eyebrow" tone="muted" numberOfLines={1} style={{ flexShrink: 0, letterSpacing: 1.3 }}>On this day</Text>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text, fontVariant: ['tabular-nums'] }}>{m.localDate.slice(0, 4)}</Text>
      <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.editorialItalic, fontSize: 14, color: c.text }}>{entryTitle(m)}</Text>
      {more > 0 ? <Text variant="meta" tone="muted">+{more}</Text> : null}
      <Icon name="chevron" size={13} color={c.text} />
    </Pressable>
    <Sheet visible={open} title="On this day" onClose={() => setOpen(false)}>
      <View accessibilityLabel={`From ${formatShort(m.localDate)}`} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999, backgroundColor: mixColor(accent, 0.22, 'transparent') }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, letterSpacing: 0.5, color: c.text }}>{m.localDate.slice(0, 4)}</Text></View>
          <Text variant="meta" tone="muted">{yearsAgo(m.localDate, today)} · {formatShort(m.localDate)}</Text>
        </View>
        <Pressable accessibilityRole="link" onPress={() => { setOpen(false); openEntry(m.id); }}><Text variant="title">{entryTitle(m)}</Text></Pressable>
        {text ? <Text variant="reading" tone="muted">{preview(text, 220)}</Text> : words[m.id] === undefined && !m.summary.trim() ? <Text variant="meta" tone="muted">…</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 12 }}>
          {memories.length > 1 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous memory" disabled={at === 0} hitSlop={8} onPress={() => setAt(at - 1)} style={{ opacity: at === 0 ? 0.35 : 1, paddingHorizontal: 6 }}><Text style={{ fontSize: 20, color: c.text }}>‹</Text></Pressable>
            <Text variant="meta" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{at + 1} of {memories.length}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next memory" disabled={at >= memories.length - 1} hitSlop={8} onPress={() => setAt(at + 1)} style={{ opacity: at >= memories.length - 1 ? 0.35 : 1, paddingHorizontal: 6 }}><Text style={{ fontSize: 20, color: c.text }}>›</Text></Pressable>
          </View> : null}
          <Pressable accessibilityRole="link" hitSlop={6} onPress={() => { setOpen(false); onHistory(); }}><Text variant="meta" tone="link">See all in History</Text></Pressable>
          <MuseButton label="Open entry" height={38} onPress={() => { setOpen(false); openEntry(m.id); }} />
        </View>
      </View>
    </Sheet>
  </>;
}

/**
 * components/journal/Workspace.tsx, the blank page: BlankHead (the day, the streak, a greeting, yesterday's line,
 * On This Day, this week as a constellation) above the composer. Sending opens the entry with those words, which
 * The same Journal workspace keeps the words and companion reply on the current page.
 */
export function JournalBlankPage({ state, today, journalId, onHistory, before, after, refreshControl, onWrite }: { state: JournalState; today: string; journalId: string; onHistory: () => void; /** What shows above and below the greeting: a saved note, entries still open */ before?: React.ReactNode; after?: React.ReactNode; refreshControl?: React.ComponentProps<typeof ScrollView>['refreshControl'];onWrite?:(words:string,date?:string,journal?:string,photos?:JournalPhoto[])=>void }) {
  const { theme } = useTheme(), c = theme.c;
  const journal = state.journals.find((x) => x.id === journalId) ?? primaryJournal(state);
  const tone = journal?.tone ?? 1, accent = chartOf(c as unknown as Record<string, string>, tone);
  const listed = useMemo(() => state.conversations.filter(isListed), [state.conversations]);
  const days = useMemo(() => new Set(listed.map((x) => x.localDate)), [listed]);
  const yesterday = listed.find((x) => x.localDate === addDays(today, -1) && x.title);
  const past = state.prefs.onThisDay ? onThisDay(state.conversations, today) : [];
  const run = streak(days, today);
  const [forDay, setForDay] = useState<string | null>(null), [picking, setPicking] = useState(false), [pick, setPick] = useState(today), [dictation, setDictation] = useState(false), input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState(''),[photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState('');
  const addPhotos=async()=>{if(photoBusy||!onWrite)return;setPhotoBusy(true);setPhotoError('');try{const photos=await pickJournalPhotos(7);if(photos.length)onWrite(text,forDay??undefined,journal?.id,photos);}catch(e){setPhotoError(e instanceof Error?e.message:'The photos could not be added.');}finally{setPhotoBusy(false);}};
  const send = () => {
    const words = text.trim(); if (!words) return;
    if(onWrite){onWrite(words,forDay??undefined,journal?.id);return;}
    setText('');
    router.push({ pathname: '/journal/[id]', params: { id: 'new', text: words, ...(journal ? { journal: journal.id } : {}), ...(forDay ? { date: forDay } : {}) } });
    setForDay(null);
  };
  // The page scrolls; the composer waits at the container's foot and rides above the keyboard (.mj-live-compose).
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 7, paddingTop: 14, paddingBottom: 12, gap: 14 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" refreshControl={refreshControl}>
      {before}
      <BlankHead state={state} today={today} journalId={journalId} forDay={forDay} onPickDay={() => { setPick(forDay ?? today); setPicking(true); }} onHistory={onHistory} />
      {after}
    </ScrollView>
    <JournalFoot>
      {photoError?<Text tone="urgency">{photoError}</Text>:null}
      <JournalComposer ref={input} value={text} onChange={(t) => { setDictation(false); setText(t); }} tone={tone} placeholder="What’s on your mind? Type or dictate…" sendLabel="Send" canSend={!!text.trim()} onSend={send} onPhotos={()=>void addPhotos()} onMic={() => { input.current?.focus(); setDictation(true); }} photoBusy={photoBusy} hint={dictation ? 'Use the microphone on your keyboard to dictate.' : undefined}/>
    </JournalFoot>
    <Sheet visible={picking} title="Write for another day" onClose={() => setPicking(false)} onDone={() => { setForDay(pick === today ? null : pick); setPicking(false); }} doneLabel="Save">
      <Text variant="meta" tone="muted">This entry will be saved on the day you choose: its place in History and its streak day.</Text>
      <DateStepper label={formatDay(pick)} isToday={pick === today} onPrev={() => setPick(addDays(pick, -1))} onNext={() => pick < today && setPick(addDays(pick, 1))} onToday={() => setPick(today)} />
    </Sheet>
  </KeyboardAvoidingView>;
}

/** Workspace.tsx BlankHead: the day, the streak, a greeting, yesterday's line, On This Day and this week. Production shows it
 *  above the composer whenever the page has no messages yet, drafts included. */
export function BlankHead({ state, today, journalId, forDay, onPickDay, onHistory }: { state: JournalState; today: string; journalId: string; forDay: string | null; onPickDay: () => void; onHistory: () => void }) {
  const { theme } = useTheme(), c = theme.c;
  const journal = state.journals.find((x) => x.id === journalId) ?? primaryJournal(state);
  const tone = journal?.tone ?? 1, accent = chartOf(c as unknown as Record<string, string>, tone);
  const listed = useMemo(() => state.conversations.filter(isListed), [state.conversations]);
  const days = useMemo(() => new Set(listed.map((x) => x.localDate)), [listed]);
  const yesterday = listed.find((x) => x.localDate === addDays(today, -1) && x.title);
  const past = state.prefs.onThisDay ? onThisDay(state.conversations, today) : [];
  const run = streak(days, today);
  return (
      <View style={{ gap: 4, paddingBottom: 10, borderBottomWidth: 1, borderColor: mixColor(c.border, 0.8) }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 14, rowGap: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Write for another day" hitSlop={6} onPress={onPickDay} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text variant="eyebrow" tone="muted">{forDay && forDay !== today ? `For ${formatDay(forDay)}` : formatDay(today)}</Text>
            <View style={{ opacity: 0.55 }}><Icon name="edit" size={12} color={c.muted} /></View>
          </Pressable>
          {run > 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Flame />
            <Text style={{ fontFamily: fonts.editorialNumeric ?? fonts.editorial, fontSize: 18, color: c.text }}>{run}</Text>
            <Text style={{ fontSize: 13, color: c.muted }}>{run === 1 ? 'day' : 'days'} in a row</Text>
          </View> : null}
        </View>
        <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: c.text, letterSpacing: -0.5 }}>{greeting(new Date().getHours())}.</Text>
        <Text variant="quote" tone="muted">{yesterday ? <>Yesterday you wrote about <Text variant="quote" tone="muted" onPress={() => openEntry(yesterday.id)} style={{ textDecorationLine: 'underline', textDecorationColor: mixColor(accent, 0.7, 'transparent') }}>“{yesterday.title}”</Text>.</> : 'A place to think out loud.'}</Text>
        {past.length ? <OnThisDay memories={past} today={today} accent={accent} onHistory={onHistory} /> : null}
        <View style={{ marginTop: 6 }}><WeekConstellation days={weekDays(weekStart(today))} written={days} today={today} /></View>
      </View>
  );
}
