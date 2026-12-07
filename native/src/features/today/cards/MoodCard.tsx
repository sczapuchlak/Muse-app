import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { emotionalRecords } from '@/lib/data/daily-store';
import { emptyCheckIn, type MoodPeriod } from '@/lib/mood';
import { emotionCatalog } from '@/lib/emotions';
import { deselectFeeling, quadrantKeys, recordedFeeling, selectFeeling, type FeelingSnapshot } from '@/lib/feelings';
import type { EmotionQuadrant } from '@/lib/models';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { success, tap } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { MuseButton, TOUCH, mixColor, rem, webRadius } from '@native/components/MusePrimitives';
import { useDay } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardHeading, DailyCard } from '../DailyCard';

const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const morePrompts: Record<MoodPeriod, string[]> = {
  morning: ['What would you like to carry into today?', 'What gave you energy this morning?', 'What feels heavier than expected?'],
  evening: ['What stayed with you today?', 'What gave you energy?', 'What felt heavier than expected?', 'What would you like to carry into tomorrow?'],
};
const quadrantName: Record<EmotionQuadrant, string> = { yellow: 'Bright', red: 'Charged', blue: 'Low', green: 'Calm' };

/**
 * Mood check-in as one guided moment (Mood.css, Nov 22): numbered steps 1 · 2 · 3 — a 28px gradient disc with a soft
 * halo, joined by a thin gradient thread — with each step's content indented 42px.
 */
function Step({ n, last = false, children }: { n: number; last?: boolean; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <View style={{ paddingLeft: 42, paddingBottom: last ? 0 : 18 }}>
      {!last ? <LinearGradient colors={[c.icon1, mixColor(c.icon3, 0.35)]} style={{ position: 'absolute', left: 13, top: 32, bottom: 6, width: 2, borderRadius: 2 }} /> : null}
      <View style={{ position: 'absolute', left: -4, top: -6, width: 36, height: 36, borderRadius: 18, backgroundColor: mixColor(c.primary, 0.12), alignItems: 'center', justifyContent: 'center' }}>
        <LinearGradient colors={[c.icon1, c.icon3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.78), color: '#fff' }}>{n}</Text>
        </LinearGradient>
      </View>
      {children}
    </View>
  );
}

/** components/mood/useMood.ts: the selected day's Morning or Evening check-in, through the Daily store lanes. */
function useMood(date: string) {
  const profile = useProfile();
  const { store } = useDay(date);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [sessions, setSessions] = useState<Record<string, MoodPeriod>>({});
  const period = sessions[date] ?? (typeof store.period === 'function' ? store.period(date) : 'evening');
  const records = useMemo(() => emotionalRecords(snapshot.days), [snapshot.days]);
  const record = records.find((r) => r.date === date && r.period === period) ?? { ...emptyCheckIn(date, period), timeZone: profile.timeZone };
  const setPeriod = (p: MoodPeriod) => setSessions((s) => ({ ...s, [date]: p }));
  const update = (patch: { emotionIds?: string[]; feelings?: FeelingSnapshot[]; causeTagIds?: string[]; reflection?: string }) => { setPeriod(period); store.edit(date, { kind: period, patch } as never); };
  return { store, snapshot, records, record, period, setPeriod, update };
}

/**
 * components/MoodCard.tsx: Mood. Morning / Evening toggle; "How are you feeling?" with quadrant-tinted feeling chips
 * and Add feeling; "What might be shaping it?" (up to three influences); "Why?" with a prompt about the chosen
 * feelings, Another prompt, and the reflection saved on the same check-in.
 */
export function MoodCard({ date }: { date: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const mood = useMood(date);
  const { record, period, setPeriod, update, snapshot, store } = mood;
  const qColor: Record<EmotionQuadrant, string> = { red: c.moodRed, yellow: c.moodYellow, blue: c.moodBlue, green: c.moodGreen };
  const selected = record.emotionIds.flatMap((id) => recordedFeeling(id, record.feelings, emotionCatalog) ?? []);
  const recentIds = useMemo(() => [...new Set([...mood.records].sort((a, b) => (b.updatedAt ?? b.date).localeCompare(a.updatedAt ?? a.date)).flatMap((r) => r.emotionIds))].slice(0, 12), [mood.records]);
  const [picking, setPicking] = useState(false);
  const [influencing, setInfluencing] = useState(false);
  useEffect(() => { void (store as unknown as { loadInfluences?: () => Promise<void> }).loadInfluences?.(); }, [store]);
  const toggle = (id: string) => {
    if (record.emotionIds.includes(id)) { update(deselectFeeling(record, id)); return; }
    const e = emotionCatalog.find((x) => x.id === id); if (!e) return;
    success(); update(selectFeeling(record, e, e.quadrant, emotionCatalog));
  };
  const label = (t: string) => <Text style={{ minHeight: 24, fontFamily: fonts.uiSemibold, fontSize: rem(0.98), color: c.text }}>{t}</Text>;
  const chip = (key: string, text: React.ReactNode, onPress: () => void, a11y: string, tint?: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={a11y} onPress={() => { tap(); onPress(); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, overflow: 'hidden', borderColor: tint ? mixColor(tint, 0.62, c.border) : c.selectedBorder }}>
      {tint ? <LinearGradient colors={[mixColor(tint, 0.2), c.surfaceSubtle]} start={{ x: 0, y: 0.3 }} end={{ x: 1, y: 0.7 }} style={{ position: 'absolute', inset: 0 }} /> : theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
      {text}<Icon name="close" size={12} color={c.muted} />
    </Pressable>
  );
  const add = (text: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border }}>
      <Icon name="plus" size={14} color={c.selectedText} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.selectedText }}>{text}</Text>
    </Pressable>
  );
  const influences = snapshot.influences.filter((i) => !i.archived);
  return (
    <DailyCard tone={2}>
      <CardHeading title="Mood" icon="mood" actions={
        <View accessibilityLabel="Check-in period" style={{ flexDirection: 'row', gap: 2, padding: 2, borderRadius: 999, borderWidth: 1, borderColor: c.border }}>
          {(['morning', 'evening'] as const).map((p) => (
            <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected: period === p }} onPress={() => { tap(); setPeriod(p); }} style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 999, overflow: 'hidden' }}>
              {period === p && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
              <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.65), textTransform: 'capitalize', color: period === p ? c.selectedText : c.muted }}>{p}</Text>
            </Pressable>
          ))}
        </View>} />
      <View style={{ marginTop: 4 }}><Step n={1}>
        {label('How are you feeling?')}
        {!selected.length ? <Text style={{ marginTop: 2, marginBottom: 10, fontFamily: fonts.ui, fontSize: rem(0.85), color: c.muted }}>Mixed feelings welcome. Start wherever you are.</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: selected.length ? 8 : 0 }}>
          {selected.map((e) => chip(e.id, <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>{e.emoji} {e.name}</Text>, () => toggle(e.id), `Remove feeling: ${e.name}`, qColor[e.quadrant]))}
          {add('Add feeling', () => setPicking(true))}
        </View>
      </Step>
      <Step n={2}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>{label('What might be shaping it?')}<Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{record.causeTagIds.length}/3</Text></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {record.causeTagIds.map((id) => { const name = snapshot.influences.find((t) => t.id === id)?.name ?? ''; return chip(id, <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.75), color: c.selectedText }}>{name}</Text>, () => update({ causeTagIds: record.causeTagIds.filter((x) => x !== id) }), `Remove influence ${name}`); })}
          {add('Influence', () => setInfluencing(true))}
        </View>
      </Step>
      <Step n={3} last><MoodWhy date={date} mood={mood} feelings={selected.map((e) => e.name)} /></Step></View>
      <FeelingPicker visible={picking} onClose={() => setPicking(false)} selectedIds={record.emotionIds} recentIds={recentIds} onToggle={toggle} qColor={qColor} />
      <InfluenceSheet visible={influencing} onClose={() => setInfluencing(false)} influences={influences} chosen={record.causeTagIds}
        onToggle={(id) => update({ causeTagIds: record.causeTagIds.includes(id) ? record.causeTagIds.filter((x) => x !== id) : [...record.causeTagIds, id].slice(0, 3) })}
        onCreate={async (name) => { const id = await (store as unknown as { createInfluence: (n: string) => Promise<string | undefined> }).createInfluence(name); if (id) update({ causeTagIds: [...record.causeTagIds, id].slice(0, 3) }); }} />
    </DailyCard>
  );
}

function MoodWhy({ date, mood, feelings }: { date: string; mood: ReturnType<typeof useMood>; feelings: string[] }) {
  const { theme } = useTheme();
  const c = theme.c;
  const { record, period, snapshot, update } = mood;
  const [turn, setTurn] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => setDraft(null), [date, period]);
  const shaping = record.causeTagIds.flatMap((id) => snapshot.influences.find((t) => t.id === id)?.name ?? []);
  const when = period === 'morning' ? 'this morning' : 'tonight';
  const options = [...(feelings.length ? [`What’s behind feeling ${list(feelings)} ${when}?`] : []), ...morePrompts[period]];
  const prompt = options[turn % options.length]!;
  const value = draft ?? record.reflection ?? '';
  const dirty = draft !== null && draft !== (record.reflection ?? '');
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text style={{ minHeight: 24, fontFamily: fonts.uiSemibold, fontSize: rem(0.98), color: c.text }}>Why?</Text>
        <Pressable accessibilityRole="button" onPress={() => { tap(); setTurn((t) => t + 1); }} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 12 }}><Icon name="sparkle" size={13} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.78), color: c.text }}>Another prompt</Text></Pressable>
      </View>
      {shaping.length ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Shaped by {list(shaping)}</Text> : null}
      <Text style={{ marginTop: 2, fontFamily: fonts.displayRegular, fontSize: rem(1.1), lineHeight: rem(1.1) * 1.35, color: c.text }}>{prompt}</Text>
      <TextInput multiline value={value} onChangeText={setDraft} accessibilityLabel={prompt} placeholder="A line or two is plenty…" placeholderTextColor={c.muted} maxLength={4000}
        style={{ minHeight: 84, padding: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontFamily: fonts.ui, fontSize: rem(0.92), textAlignVertical: 'top' }} />
      {dirty ? <View style={{ flexDirection: 'row', gap: 8 }}><MuseButton label="Save reflection" selected onPress={() => { update({ reflection: draft ?? '' }); setDraft(null); success(); }} /><MuseButton label="Discard" onPress={() => setDraft(null)} /></View> : null}
    </View>
  );
}

/** EmotionPicker in a tall sheet: search, Recent, then feelings browsed by quadrant, each a tinted chip with its emoji. */
function FeelingPicker({ visible, onClose, selectedIds, recentIds, onToggle, qColor }: { visible: boolean; onClose: () => void; selectedIds: string[]; recentIds: string[]; onToggle: (id: string) => void; qColor: Record<EmotionQuadrant, string> }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [query, setQuery] = useState('');
  const [quadrant, setQuadrant] = useState<EmotionQuadrant>('yellow');
  const q = query.trim().toLowerCase();
  const shown = q ? emotionCatalog.filter((e) => e.name.toLowerCase().includes(q)) : emotionCatalog.filter((e) => e.quadrant === quadrant);
  const recent = recentIds.flatMap((id) => emotionCatalog.find((e) => e.id === id) ?? []);
  const pill = (e: (typeof emotionCatalog)[number]) => {
    const on = selectedIds.includes(e.id);
    return (
      <Pressable key={e.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityHint={e.definition} onPress={() => onToggle(e.id)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? qColor[e.quadrant] : mixColor(qColor[e.quadrant], 0.35, c.border), backgroundColor: on ? mixColor(qColor[e.quadrant], 0.22) : 'transparent' }}>
        <Text style={{ fontSize: 15 }}>{e.emoji}</Text><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>{e.name}</Text>{on ? <Icon name="check" size={12} color={c.text} /> : null}
      </Pressable>
    );
  };
  return (
    <Sheet visible={visible} title="Find a feeling" onClose={onClose} onDone={onClose} doneLabel="Done">
      <TextInput value={query} onChangeText={setQuery} placeholder="Search feelings" placeholderTextColor={c.muted} accessibilityLabel="Search feelings"
        style={{ minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontFamily: fonts.ui, fontSize: rem(1) }} />
      {!q && recent.length ? <View style={{ gap: 8 }}><Text variant="eyebrow" tone="muted">Recent</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{recent.map(pill)}</View></View> : null}
      {!q ? (
        <View accessibilityLabel="Browse by quadrant" style={{ flexDirection: 'row', gap: 6 }}>
          {quadrantKeys.map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: quadrant === k }} onPress={() => { tap(); setQuadrant(k); }}
              style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: quadrant === k ? qColor[k] : c.border, backgroundColor: quadrant === k ? mixColor(qColor[k], 0.2) : 'transparent' }}>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.75), color: c.text }}>{quadrantName[k]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View accessibilityLabel="Feelings" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{shown.map(pill)}</View>
    </Sheet>
  );
}

function InfluenceSheet({ visible, onClose, influences, chosen, onToggle, onCreate }: { visible: boolean; onClose: () => void; influences: { id: string; name: string }[]; chosen: string[]; onToggle: (id: string) => void; onCreate: (name: string) => Promise<void> }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [query, setQuery] = useState(''), [error, setError] = useState(''), [creating, setCreating] = useState(false);
  const results = influences.filter((t) => t.name.toLowerCase().includes(query.trim().toLowerCase()));
  const canCreate = !!query.trim() && !influences.some((t) => t.name.toLowerCase() === query.trim().toLowerCase());
  return (
    <Sheet visible={visible} title="Explore influences" onClose={onClose} onDone={onClose} doneLabel="Done">
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>What might be shaping it? · up to 3</Text>
      <TextInput value={query} onChangeText={setQuery} maxLength={50} placeholder="Find or create an influence…" placeholderTextColor={c.muted} accessibilityLabel="Search influences"
        style={{ minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontFamily: fonts.ui, fontSize: rem(1) }} />
      <View style={{ gap: 4 }}>
        {results.map((t) => { const on = chosen.includes(t.id); return (
          <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: on }} disabled={chosen.length >= 3 && !on} onPress={() => onToggle(t.id)}
            style={{ minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: on ? c.selectedBorder : 'transparent', opacity: chosen.length >= 3 && !on ? 0.45 : 1 }}>
            <Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.88), color: c.text }}>{t.name}</Text>{on ? <Icon name="check" size={14} color={c.selectedText} /> : null}
          </Pressable>); })}
      </View>
      {error ? <Text accessibilityRole="alert" variant="meta" tone="muted">{error}</Text> : null}
      {canCreate ? <MuseButton label={`+ Create “${query.trim().slice(0, 50)}”`} disabled={creating || chosen.length >= 3} onPress={async () => { setCreating(true); setError(''); try { await onCreate(query); setQuery(''); } catch { setError('Could not create this influence. Please try again.'); } finally { setCreating(false); } }} /> : null}
    </Sheet>
  );
}
