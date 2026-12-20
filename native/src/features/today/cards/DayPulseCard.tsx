import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { PulseSignal } from '@/lib/models';
import { pulseDescription, pulseSignals } from '@/lib/pulse';
import { MEMORY_MAX } from '@/lib/memories';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { MUSE_STAR_PATH, MuseStar, mixColor, rem } from '@native/components/MusePrimitives';
import Svg, { Path } from 'react-native-svg';
import { useDay } from '@native/data/hooks';
import { useMemory } from '@native/data/memories';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardHeading, DailyCard } from '../DailyCard';
import { EmojiButton, TextButton } from '../controls';

/**
 * components/DayPulseCard.tsx: Energy, Stress and Overall Day as ten-segment tracks (44px targets, 11px pills) that fill
 * with each signal's gradient sampled at the segment's position, a star on the chosen point, Clear per signal, Reset
 * for all, low/high endpoints; then Little Moment, which saves on its own.
 */
export function DayPulseCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const { day, patch } = useDay(date);
  const values: Record<PulseSignal, number | null> = { energy: day.record?.energy ?? null, stress: day.record?.stress ?? null, overallDay: day.record?.overall_day ?? null };
  const any = pulseSignals.some((s) => values[s.id] !== null);
  const set = (id: PulseSignal, v: number | null) => patch(id === 'energy' ? { energy: v } : id === 'stress' ? { stress: v } : { overall_day: v });
  return (
    <DailyCard tone={6}>
      <CardHeading title="Day Pulse" icon="insights" actions={<TextButton label="Reset all Day Pulse values" disabled={!any} onPress={() => patch({ energy: null, stress: null, overall_day: null })}>Reset</TextButton>} />
      <Text style={{ marginTop: 4, fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{pulseDescription}</Text>
      <View style={{ gap: 12, marginTop: 12 }}>{pulseSignals.map((s) => <PulseControl key={s.id} signal={s} value={values[s.id]} onChange={(v) => set(s.id, v)} />)}</View>
      <LittleMoment date={date} />
    </DailyCard>
  );
}

function PulseControl({ signal, value, onChange }: { signal: typeof pulseSignals[number]; value: number | null; onChange: (v: number | null) => void }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const aqua = c.edge1, purple = c.edge2, pink = c.edge3, lavender = mixColor(c.edge2, 0.6, '#ffffff');
  const stops = signal.id === 'energy' ? [aqua, purple] : signal.id === 'stress' ? [lavender, pink] : [aqua, purple, pink];
  const highlight = signal.id === 'energy' ? aqua : signal.id === 'stress' ? pink : purple;
  /** background-size:1000% + background-position: each segment shows the gradient at its own place along the track. */
  const sample = (t: number) => { const seg = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(seg)); const f = seg - i; return mixColor(stops[i + 1]!, f, stops[i]!); };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={signal.label}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 26 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.75), color: c.text }}>{signal.label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.ui, fontSize: rem(0.7), color: c.muted, fontVariant: ['tabular-nums'] }}>{value === null ? 'Optional' : `${value} / 10`}</Text>
          {value !== null ? <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${signal.label}`} hitSlop={8} onPress={() => { tap(); onChange(null); }} style={{ minHeight: 26, justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.65), color: c.muted }}>Clear</Text></Pressable> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const filled = value !== null && n <= value;
          return (
            <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: value === n }} accessibilityLabel={`${signal.label}: ${n} out of 10`} onPress={() => { tap(); onChange(n); }}
              hitSlop={{ top: 6, bottom: 6 }} style={{ flex: 1, minWidth: 0, minHeight: 30, justifyContent: 'center' }}>
              <View style={{ height: 11, borderRadius: 999, borderWidth: 1, borderColor: filled ? 'transparent' : c.divider, backgroundColor: filled ? sample((n - 1) / 9) : c.surfaceSubtle, shadowColor: c.secondary, shadowOpacity: filled ? 0.25 : 0, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } }} />
              {value === n ? <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center' }}><View style={{ opacity: 1 }}><StarIn color={highlight} /></View></View> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.62), color: c.muted }}>{signal.low}</Text>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.62), color: c.muted }}>{signal.high}</Text>
      </View>
    </View>
  );
}
/** The point star in the signal's highlight colour. */
function StarIn({ color }: { color: string }) {
  const theme = cardColors(useTheme().theme);
  return <View style={{ shadowColor: theme.c.edge, shadowOpacity: 1, shadowRadius: 3 }}><TintedStar color={color} /></View>;
}
function TintedStar({ color }: { color: string }) {
  return <Svg width={16 * 0.6} height={16} viewBox="0 0 24 40"><Path d={MUSE_STAR_PATH} fill={color} /></Svg>;
}

/** components/memories/LittleMoment.tsx: the day's one memory, saved on its own. */
function LittleMoment({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const { memory, loaded, save, remove } = useMemory(date);
  const [draft, setDraft] = useState<{ body: string; emoji: string | null } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [confirm, setConfirm] = useState(false);
  const editing = draft !== null || (loaded && !memory);
  const body = draft?.body ?? '', emoji = draft ? draft.emoji : memory?.emoji ?? null;
  const pop = c.pop ?? c.primary;
  async function commit() { if (!draft || !draft.body.trim() || busy) return; setBusy(true); setError(''); try { await save(draft.body, draft.emoji); setDraft(null); } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t save. Your words are still here.'); } finally { setBusy(false); } }
  async function erase() { setBusy(true); setError(''); try { await remove(); setDraft(null); setConfirm(false); } catch (e) { setError(e instanceof Error ? e.message : 'That wasn’t deleted.'); } finally { setBusy(false); } }
  const pill = (label: string, onPress: () => void, primary = false, disabled = false) => (
    <Pressable key={label} accessibilityRole="button" disabled={disabled} onPress={() => { tap(); onPress(); }} style={{ minHeight: 34, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: primary ? 'transparent' : c.border, backgroundColor: primary ? undefined : c.surfaceSubtle, overflow: 'hidden', opacity: disabled ? 0.5 : 1 }}>
      {primary ? <LinearGradient colors={[c.primary, pop]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /> : null}
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.82), color: primary ? '#fff' : c.text }}>{label}</Text>
    </Pressable>
  );
  return (
    <View accessibilityLabel="Little Moment" style={{ gap: 8, marginTop: 16, paddingTop: 12, paddingRight: 14, paddingBottom: 12, paddingLeft: 18, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}>
      <LinearGradient colors={[mixColor(pop, 0.1), 'transparent']} locations={[0, 0.6]} start={{ x: 0, y: 0.3 }} end={{ x: 1, y: 0.7 }} style={{ position: 'absolute', inset: 0 }} />
      <LinearGradient colors={[c.primary, pop]} style={{ position: 'absolute', left: 0, top: 10, bottom: 10, width: 4, borderRadius: 999 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <MuseStar size={13} color="pink" />
        <Text accessibilityRole="header" style={{ fontFamily: fonts.uiBold, fontSize: rem(0.9), color: c.text }}>Little Moment</Text>
        <Text style={{ marginLeft: 'auto', fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>optional</Text>
      </View>
      {!loaded ? <Text style={{ color: c.muted }}>…</Text> : !editing && memory ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          {memory.emoji ? <Text style={{ fontSize: rem(1.4), lineHeight: rem(1.4) }}>{memory.emoji}</Text> : null}
          <Text style={{ flex: 1, fontFamily: fonts.displayRegular, fontSize: rem(1.02), lineHeight: rem(1.02) * 1.45, color: c.text }}>{memory.body}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Edit today’s memory" onPress={() => setDraft({ body: memory.body, emoji: memory.emoji })} style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}><Icon name="edit" size={14} color={c.muted} /></Pressable>
            {!confirm ? <Pressable accessibilityRole="button" accessibilityLabel="Delete today’s memory" onPress={() => setConfirm(true)} style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}><Icon name="trash" size={14} color={c.muted} /></Pressable> : null}
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
            {emoji ? <EmojiButton value={emoji} label="Little Moment emoji" onChange={(e) => setDraft({ body, emoji: e })} /> : <EmojiButton value={null} label="Add an emoji (optional)" onChange={(e) => setDraft({ body, emoji: e })} />}
          </View>
          <TextInput accessibilityLabel="What’s one thing you’ll remember about today?" maxLength={MEMORY_MAX} value={body} placeholder="What’s one thing you’ll remember about today?" placeholderTextColor={c.muted}
            onChangeText={(t) => setDraft({ body: t, emoji })} onSubmitEditing={() => void commit()} returnKeyType="done"
            style={{ flexGrow: 1, flexBasis: 200, minWidth: 0, minHeight: 40, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: rem(0.92) }} />
          {pill(busy ? 'Saving…' : memory ? 'Save' : 'Keep it', () => void commit(), true, busy || !body.trim())}
          {memory ? pill('Cancel', () => setDraft(null)) : null}
          {emoji ? pill('No emoji', () => setDraft({ body, emoji: null })) : null}
        </View>
      )}
      {confirm ? <View accessibilityLabel="Confirm delete" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><Text style={{ fontFamily: fonts.ui, color: c.text }}>Delete this memory?</Text>{pill('Delete', () => void erase(), false, busy)}{pill('Keep', () => setConfirm(false))}</View> : null}
      {error ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.75), color: c.urgency }}>{error}</Text> : null}
    </View>
  );
}
