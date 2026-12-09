import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { Book } from '@/lib/whimsy/models';
import type { PlanEntry } from '@/lib/books/reading-plans';
import { buildPools, emptyReason, pickRandom, poolFor, reelFor, SOURCES, type SourceId } from '@/lib/books/up-next';
import { PLAN_STATUS_LABEL } from '@/lib/books/reading-plans';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { Text } from '@native/components/Text';
import { Button } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { TarotCardBack } from '@native/features/whimsy/TarotCardBack';
import { Cover } from './shared';

import Svg, { Path } from 'react-native-svg';
const STAR = 'M12 0C13.7 15.8 15.5 17.8 24 20C15.5 22.2 13.7 24.2 12 40C10.3 24.2 8.5 22.2 0 20C8.5 17.8 10.3 15.8 12 0Z';

/**
 * Reading Roulette (components/whimsy/plans/Roulette.tsx): choose where to draw from, the fanned deck of Tarot card
 * backs shuffles, the chosen card turns over to its cover with sparks; Keep adds it to the plan (never starts reading),
 * Draw again, Skip, Cancel. Selection is the web's own (buildPools / poolFor / pickRandom / reelFor / emptyReason).
 * Reduce Motion reveals at once, as the web does with prefers-reduced-motion.
 */
export function Roulette({ visible, books, plans, today, taken, at, hint, keepLabel, onKeep, onClose, initialSource = 'tbr' }: {
  visible: boolean; books: Book[]; plans: readonly PlanEntry[]; today: string; taken: ReadonlySet<string>; at?: { month: string; year: string };
  hint: string; keepLabel: string; onKeep: (id: string) => void; onClose: () => void; initialSource?: SourceId;
}) {
  const { theme } = useTheme();
  const pools = useMemo(() => buildPools(books, plans, today, taken, at), [books, plans, today, taken, at]);
  const [source, setSource] = useState<SourceId>(initialSource);
  const [phase, setPhase] = useState<'idle' | 'spinning' | 'result'>('idle');
  const [winner, setWinner] = useState<Book | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skip = useRef<(() => void) | null>(null);
  const shuffle = useRef(new Animated.Value(0)).current;
  const flip = useRef(new Animated.Value(0)).current;
  const [reduced, setReduced] = useState(false);
  useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then(setReduced); return () => { if (timer.current) clearTimeout(timer.current); }; }, []);
  useEffect(() => { if (!visible) { setPhase('idle'); setWinner(null); } }, [visible]);
  const pool = poolFor(pools, source);
  const reason = pool.length === 0 ? emptyReason(source, pools) : null;
  function spin() {
    if (!pool.length || phase === 'spinning') return;
    const chosen = pickRandom(pool, winner?.id)!;
    const reveal = () => {
      if (timer.current) clearTimeout(timer.current); skip.current = null; shuffle.stopAnimation(); shuffle.setValue(0);
      setWinner(chosen); setPhase('result'); flip.setValue(0);
      Animated.timing(flip, { toValue: 1, duration: reduced ? 0 : 520, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    };
    setWinner(null);
    if (reduced || pool.length === 1) { reveal(); return; }
    const reel = reelFor(pool, chosen, 16); let i = 0; setPhase('spinning'); skip.current = reveal;
    Animated.loop(Animated.sequence([Animated.timing(shuffle, { toValue: 1, duration: 140, useNativeDriver: true }), Animated.timing(shuffle, { toValue: -1, duration: 140, useNativeDriver: true })])).start();
    const step = () => { void Haptics.selectionAsync().catch(() => undefined); if (i >= reel.length - 1) { reveal(); return; } i++; timer.current = setTimeout(step, 55 + i * i * 2.4); };
    step();
  }
  const rotY = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['180deg', '90deg', '0deg'] });
  const sourceButtons = SOURCES.map((s) => ({ ...s, count: poolFor(pools, s.id).length }));
  return (
    <MuseDrawer visible={visible} title="Spin for a book" onClose={onClose}>
      <Text variant="meta" tone="muted">{hint}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {sourceButtons.map((s) => (
          <Pressable key={s.id} disabled={phase === 'spinning'} accessibilityState={{ selected: source === s.id }} onPress={() => { setSource(s.id); setPhase('idle'); setWinner(null); }}
            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: source === s.id ? theme.c.selectedBorder : theme.c.border, backgroundColor: source === s.id ? withAlpha(theme.c.selectedBorder, 0.14) : 'transparent' }}>
            <Text variant="label">{s.label} <Text variant="meta" tone="muted">{s.count}</Text></Text>
          </Pressable>
        ))}
      </ScrollView>
      {reason ? (
        <View style={{ gap: 6 }}>
          <Text variant="heading">Nothing to spin here</Text>
          <Text variant="meta" tone="muted">{reason.why}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{reason.try.map((s) => <Button key={s} compact kind="ghost" label={`Spin ${SOURCES.find((x) => x.id === s)!.label.toLowerCase()}`} onPress={() => setSource(s)} />)}</View>
        </View>
      ) : (
        <>
          <View style={{ height: 230, alignItems: 'center', justifyContent: 'center' }} accessibilityLiveRegion="polite">
            <View style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: withAlpha(theme.c.primary, 0.14) }} />
            {phase !== 'result' ? [-2, -1, 1, 2].map((i) => (
              <Animated.View key={i} style={{ position: 'absolute', transform: [{ translateX: Animated.add(new Animated.Value(i * 16), Animated.multiply(shuffle, i % 2 ? 10 : -10)) }, { rotate: `${i * 7}deg` }] }}>
                <TarotCardBack width={104} height={177} />
              </Animated.View>
            )) : null}
            <Animated.View style={{ transform: [{ perspective: 800 }, { rotateY: phase === 'result' ? rotY : '0deg' }] }}>
              {phase === 'result' && winner ? <View style={{ width: 112, height: 168, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.c.surface }}><Cover book={winner} size={112} /></View> : <TarotCardBack width={108} height={184} />}
            </Animated.View>
            {phase === 'result' ? [[-70, -80, 18, theme.c.icon1], [74, -60, 12, theme.c.icon2], [-60, 70, 14, theme.c.icon3], [66, 84, 10, theme.c.icon1]].map(([x, y, s, c], k) => (
              <View key={k} style={{ position: 'absolute', transform: [{ translateX: x as number }, { translateY: y as number }] }}><Svg width={s as number} height={(s as number) * 1.66} viewBox="0 0 24 40"><Path d={STAR} fill={c as string} /></Svg></View>
            )) : null}
          </View>
          {phase === 'result' && winner ? (
            <View style={{ alignItems: 'center', gap: 2 }}>
              <Text variant="title" center>{winner.title}</Text>
              <Text variant="meta" tone="muted">{winner.author || 'Author not recorded'}</Text>
              <Text variant="meta" tone="accent" style={{ fontFamily: fonts.uiSemibold }}>{PLAN_STATUS_LABEL[winner.status]}</Text>
            </View>
          ) : <Text variant="meta" tone="muted" center>{phase === 'spinning' ? 'Shuffling the deck…' : `${pool.length} ${pool.length === 1 ? 'book is' : 'books are'} in the deck.`}</Text>}
          <View style={{ gap: 8 }}>
            {phase === 'result' && winner ? <>
              <Button label={keepLabel} onPress={() => onKeep(winner.id)} />
              <Button kind="ghost" label="Draw again" disabled={pool.length < 2} onPress={spin} />
            </> : phase === 'spinning' ? <Button kind="ghost" label="Skip" onPress={() => skip.current?.()} /> : <Button icon="sparkle" label="Draw a book" onPress={spin} />}
          </View>
        </>
      )}
    </MuseDrawer>
  );
}
