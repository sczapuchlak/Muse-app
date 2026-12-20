import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { defaultWaterSettings, formatWaterAmount } from '@/lib/water';
import { Text } from '@native/components/Text';
import { useCelebrateOnCrossing } from '@native/components/NativeCelebrations';
import { pickLine } from '@/lib/celebration-copy';
import { success, tap } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { AchievementBadge } from '@native/components/AchievementStar';
import { MuseButton, TOUCH, mixColor, rem, webRadius } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardHeading, DailyCard, GhostButton } from '../DailyCard';

type Editor = 'add' | 'edit' | 'goal' | 'manage' | null;

/**
 * components/WaterCard.tsx: Water. Today's total (1.3rem) / goal (tap to change) and Edit beside the title; the 7px
 * aqua track filled with the theme's water gradient, shimmer and glow, the gold finish star at its end when the goal
 * is reached; a ripple of droplets on each pour; quick-add pills (three per row on a phone) and Custom; Manage for
 * the goal and quick-add amounts. Same Wellness store and actions as Muse Web.
 */
export function WaterCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view, store] = useModule(stores.wellness);
  const state = view.state;
  const day = state.water.find((d) => d.date === date);
  const defaults = state.waterSettings ?? defaultWaterSettings;
  const total = day?.total ?? 0, unit = day?.unit ?? defaults.unit, goal = day?.goal ?? defaults.goal, quickAdds = defaults.quickAdds;
  const settings = { goal, unit, quickAdds };
  const achieved = goal > 0 && total >= goal;
  const progress = Math.min(100, Math.max(0, (total / goal) * 100));
  const [editor, setEditor] = useState<Editor>(null);
  const [width, setWidth] = useState(0);
  const ripple = useRef(new Animated.Value(0)).current;
  const fill = useRef(new Animated.Value(progress)).current;
  useEffect(() => { Animated.timing(fill, { toValue: progress, duration: 220, useNativeDriver: false }).start(); }, [progress, fill]);
  const send = (action: Parameters<typeof store.dispatch>[0]) => {
    const a = action as { kind: string; mode?: string; amount?: number };
    if (a.kind === 'water' && (a.mode === 'add' || (a.amount ?? 0) > total)) { ripple.setValue(0); Animated.timing(ripple, { toValue: 1, duration: 700, useNativeDriver: true }).start(); tap(); }
    store.dispatch(action);
  };
  useCelebrateOnCrossing(achieved, view.loaded && !view.pending && !view.error, date, () => ({ kind:'starburst', key:`water:${date}`, message:pickLine('water'),detail:`${formatWaterAmount(total)} ${unit} today` }));
  const wasAchieved = useRef(achieved);
  useEffect(() => { if (achieved && !wasAchieved.current && view.loaded) success(); wasAchieved.current = achieved; }, [achieved, view.loaded]);
  const water = [c.water1, c.water2, c.waterHighlight, c.water3] as const;
  const edgeX = Math.min((progress / 100) * width, width - 20);
  return (
    <DailyCard tone={6}>
      {/* Approved look (Stephanie, Dec 7): total / goal, Edit and Manage share the title row. */}
      <CardHeading title="Water" icon="water" actions={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text accessibilityRole="text" accessibilityLabel={`${formatWaterAmount(total)} of ${formatWaterAmount(goal)} ${unit}`} style={{ fontFamily: fonts.uiSemibold, fontSize: rem(1.3), letterSpacing: -0.8, color: c.text, fontVariant: ['tabular-nums'] }}>
            {formatWaterAmount(total)}<Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), letterSpacing: 0 }}> {unit}</Text>
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit daily water goal: ${goal} ${unit}`} onPress={() => setEditor('goal')} style={{ minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: 4 }}>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.muted, fontVariant: ['tabular-nums'] }}>/ {formatWaterAmount(goal)} {unit}</Text>
          </Pressable>
          <GhostButton tight label="Edit" accessibilityLabel="Edit today’s water total" onPress={() => setEditor('edit')} />
          <GhostButton tight label="Manage" accessibilityLabel="Manage water" onPress={() => setEditor('manage')} />
        </View>} />
      {/* .water-progress-goal: the track reserves the 20px finish line */}
      <View style={{ minHeight: 28, flexDirection: 'row', alignItems: 'center', paddingRight: 10, marginBottom: 4 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 10)}>
        <View accessibilityRole="progressbar" accessibilityLabel="Water toward daily goal" accessibilityValue={{ min: 0, max: goal, now: Math.min(total, goal), text: `${formatWaterAmount(total)} of ${formatWaterAmount(goal)} ${unit}${total >= goal ? ', goal reached' : ''}` }}
          style={{ flex: 1, height: 7, marginVertical: 8, borderRadius: 999, backgroundColor: c.washPrimary, borderWidth: 1, borderColor: c.aquaEdge, overflow: 'hidden' }}>
          <Animated.View style={{ height: '100%', width: fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), borderRadius: 999, overflow: 'hidden', shadowColor: c.waterGlow, shadowOpacity: 1, shadowRadius: 5 }}>
            <LinearGradient colors={water} locations={[0, 0.45, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
            <LinearGradient colors={['transparent', 'rgba(255,255,255,.55)', 'transparent']} locations={[0.2, 0.45, 0.7]} start={{ x: 0, y: 0.4 }} end={{ x: 1, y: 0.6 }} style={{ position: 'absolute', inset: 0, opacity: 0.8 }} />
          </Animated.View>
        </View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: edgeX, top: 14, opacity: ripple.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.6] }) }] }}>
          <View style={{ position: 'absolute', left: -14, top: -14, width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: mixColor(c.inkPrimary, 0.7) }} />
        </Animated.View>
        {[-10, 9, -4, 14, 0].map((x, i) => (
          <Animated.View key={i} pointerEvents="none" style={{ position: 'absolute', left: edgeX - 3, top: 11, width: 6, height: 7, borderRadius: 3, backgroundColor: mixColor(c.inkPrimary, 0.8, '#ffffff'),
            opacity: ripple.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 0] }), transform: [{ translateX: ripple.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) }, { translateY: ripple.interpolate({ inputRange: [0, 1], outputRange: [0, -26] }) }] }} />
        ))}
        <View pointerEvents="none" style={{ position: 'absolute', right: 0, width: 20, alignItems: 'center' }}><AchievementBadge achieved={achieved} ready={view.loaded} label="Water goal achieved" size={28} delay={220} /></View>
      </View>
      <View accessibilityLabel="Add water" style={{ flexDirection: 'row', gap: 6 }}>
        {[...quickAdds.map((a) => ({ key: String(a), label: `+${a} ${unit}`, onPress: () => send({ kind: 'water', date, mode: 'add', amount: a, settings } as never) })), { key: 'custom', label: 'Custom', onPress: () => setEditor('add') }].map((b) => (
          <Pressable key={b.key} accessibilityRole="button" onPress={b.onPress}
            style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, borderRadius: 999, borderWidth: 1.5, borderColor: pressed ? c.inkPrimary : c.waterControlBorder, backgroundColor: pressed ? c.inkPrimary : c.surfaceControl })}>
            {({ pressed }) => <Text numberOfLines={1} style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: pressed ? c.onAccent : c.inkPrimary, fontVariant: ['tabular-nums'] }}>{b.label}</Text>}
          </Pressable>
        ))}
      </View>
      <AmountSheet mode={editor === 'manage' ? null : editor} unit={unit} initial={editor === 'goal' ? goal : total} onClose={() => setEditor(null)}
        onApply={(amount) => {
          if (editor === 'goal') { if (amount <= 0) return 'Enter a goal greater than zero.'; send({ kind: 'water/settings', settings: { ...defaults, goal: amount }, date: day ? date : undefined } as never); setEditor(null); return null; }
          const next = editor === 'edit' ? amount : total + amount;
          if (!Number.isFinite(next) || next > 1000000) return 'Enter a smaller amount.';
          send({ kind: 'water', date, mode: editor === 'edit' ? 'set' : 'add', amount, settings } as never); setEditor(null); return null;
        }} />
      <ManageSheet visible={editor === 'manage'} goal={goal} quickAdds={quickAdds} unit={unit} onClose={() => setEditor(null)}
        onSave={(g, amounts) => { send({ kind: 'water/settings', settings: { goal: g, unit: defaults.unit, quickAdds: amounts }, date: day ? date : undefined } as never); setEditor(null); }} />
    </DailyCard>
  );
}

const field = (c: { divider: string; surfaceSubtle: string; text: string }) => ({ minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontFamily: fonts.ui, fontSize: rem(1) });

/** WaterAmountForm: add a custom amount, set today's total, or change the goal. */
function AmountSheet({ mode, unit, initial, onApply, onClose }: { mode: 'add' | 'edit' | 'goal' | null; unit: string; initial: number; onApply: (n: number) => string | null; onClose: () => void }) {
  const theme = cardColors(useTheme().theme);
  const [value, setValue] = useState(''), [error, setError] = useState('');
  useEffect(() => { if (mode) { setValue(mode === 'add' ? '' : String(initial)); setError(''); } }, [mode, initial]);
  const submit = () => { const n = Number(value); if (value === '' || !Number.isFinite(n) || n < 0) { setError('Enter an amount.'); return; } const e = onApply(n); if (e) setError(e); };
  return (
    <Sheet popover visible={!!mode} title={mode === 'goal' ? 'Daily water goal' : mode === 'edit' ? 'Today’s water total' : 'Add water'} onClose={onClose} onDone={submit} doneLabel="Save">
      <Text variant="meta" tone="muted">{mode === 'goal' ? `Goal (${unit})` : mode === 'edit' ? `Total (${unit})` : `Amount (${unit})`}</Text>
      <TextInput autoFocus keyboardType="decimal-pad" value={value} onChangeText={setValue} onSubmitEditing={submit} style={field(theme.c)} />
      {error ? <Text accessibilityRole="alert" variant="meta" tone="urgency">{error}</Text> : null}
    </Sheet>
  );
}

/** WaterManager: the daily goal and each quick-add amount; positive and distinct. */
function ManageSheet({ visible, goal, quickAdds, unit, onSave, onClose }: { visible: boolean; goal: number; quickAdds: readonly number[]; unit: string; onSave: (g: number, a: number[]) => void; onClose: () => void }) {
  const theme = cardColors(useTheme().theme);
  const [target, setTarget] = useState(String(goal)), [amounts, setAmounts] = useState(quickAdds.map(String)), [error, setError] = useState('');
  useEffect(() => { if (visible) { setTarget(String(goal)); setAmounts(quickAdds.map(String)); setError(''); } }, [visible, goal, quickAdds]);
  const save = () => {
    const next = amounts.map(Number), g = Number(target);
    if (!Number.isFinite(g) || g <= 0 || next.some((v) => !Number.isFinite(v) || v <= 0)) { setError('Use positive quantities for the goal and quick adds.'); return; }
    if (new Set(next).size !== next.length) { setError('Use different quick-add amounts.'); return; }
    onSave(g, next);
  };
  return (
    <Sheet popover visible={visible} title="Manage water" onClose={onClose} onDone={save} doneLabel="Save">
      <Text variant="meta" tone="muted">Daily goal ({unit})</Text>
      <TextInput keyboardType="decimal-pad" value={target} onChangeText={setTarget} style={field(theme.c)} />
      <Text variant="meta" tone="muted">Quick-add amounts ({unit})</Text>
      {amounts.map((v, i) => <TextInput key={i} accessibilityLabel={`Amount ${i + 1}`} keyboardType="decimal-pad" value={v} onChangeText={(t) => setAmounts((a) => a.map((x, j) => (j === i ? t : x)))} style={field(theme.c)} />)}
      {error ? <Text accessibilityRole="alert" variant="meta" tone="urgency">{error}</Text> : null}
      <MuseButton label="Save" selected onPress={save} />
    </Sheet>
  );
}
