import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, View } from 'react-native';
import { LinearGradient as ExpoGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient, Path, Stop, Text as SvgText, Circle } from 'react-native-svg';
import type { StreakDetail } from '@/lib/whimsy/reading-streak';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';

/** components/whimsy/ReadingStreak.tsx HEART */
const HEART = 'M12 20.5s-7.5-4.5-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.7-7.5 10.2-7.5 10.2z';

/** StreakHeart: theme-gradient fill (pop → primary → secondary) with a white highlight; outline when unread; today dashed. */
export function Heart({ filled, today = false, size = 24 }: { filled: boolean; today?: boolean; size?: number }) {
  const { theme } = useTheme();
  const pop = useRef(new Animated.Value(today && filled ? 0.6 : 1)).current;
  useEffect(() => {
    if (!(today && filled)) return;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) { pop.setValue(1); return; }
      Animated.sequence([Animated.timing(pop, { toValue: 1.18, duration: 420, useNativeDriver: true }), Animated.spring(pop, { toValue: 1, useNativeDriver: true, bounciness: 8 })]).start();
    });
  }, [today, filled, pop]);
  const id = `h${today ? 't' : ''}${filled ? 'f' : ''}`;
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={theme.c.pop ?? theme.c.primary} /><Stop offset="0.55" stopColor={theme.c.primary} /><Stop offset="1" stopColor={theme.c.secondary} /></LinearGradient></Defs>
        <Path d={HEART} fill={filled ? `url(#${id})` : 'none'} stroke={filled ? 'none' : today ? theme.c.primary : withAlpha(theme.c.text, 0.42)} strokeWidth={today ? 2 : 1.6} strokeDasharray={!filled && today ? '2.5 2' : undefined} />
        {filled ? <Path d="M7.2 7.4c-.9.4-1.5 1.3-1.6 2.4" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth={1.3} strokeLinecap="round" /> : null}
      </Svg>
    </Animated.View>
  );
}

/**
 * BooksWow.css: each read day's heart wears a little 9px four-point star at its top right (#fff6cf with a gold glow)
 * that twinkles three times (muse-heart-spark 2.8s: opacity .4→1, scale .7→1.15 with a 25° turn).
 */
function HeartSpark() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) { v.setValue(1); return; }
      loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 1400, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 1400, useNativeDriver: true })]), { iterations: 3 });
      loop.start();
    });
    return () => loop?.stop();
  }, [v]);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -2, left: 23, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '25deg'] }) }], shadowColor: '#ffd36b', shadowOpacity: 1, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } }}>
    <Svg width={9} height={9} viewBox="0 0 100 100"><Path d="M50 0L61 39L100 50L61 61L50 100L39 61L0 50L39 39Z" fill="#fff6cf" /></Svg>
  </Animated.View>;
}

/** The web's reading-streak panel (ReadingStreak.css, phone layout): count + meta, then the week of hearts. */
export function StreakPanel({ detail, celebrate, onPress }: { detail: StreakDetail; celebrate: number | null; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const label = `Reading streak: ${detail.current} ${detail.current === 1 ? 'day' : 'days'}${detail.readToday ? '' : ', read today to keep it going'}. Personal best ${detail.longest} days.`;
  const countText = String(detail.current), w = 4 + countText.length * 16;
  return (
    <ExpoGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 20, padding: 1 }}>
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ borderRadius: 19, overflow: 'hidden', backgroundColor: c.surface, opacity: pressed ? 0.85 : 1, ...(celebrate ? { shadowColor: c.primary, shadowOpacity: 0.25, shadowRadius: 6 } : null) })}><CardSky />
      {/* glitter (the web's ::after sprinkle) */}
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%" pointerEvents="none">
        {[[18, 30], [42, 70], [66, 22], [84, 62], [30, 85]].map(([x, y], i) => <Circle key={i} cx={`${x}%`} cy={`${y}%`} r={0.9} fill="rgba(255,255,255,0.8)" opacity={0.55} />)}
      </Svg>
      {/* One row on the phone (web screenshot 2026-12-07): flame, gradient count, DAY STREAK, the week of hearts
          (sparkle above each read day, today in a dashed ring), chevron. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, gap: 5 }}>
        <Text style={{ fontSize: 13 }}>🔥</Text>
        {/* ReadingStreak.css .muse-streak-count strong: Fraunces (weight 620), 1.8rem on a phone, -.03em tracking */}
        <Svg width={w} height={28}>
          <Defs><LinearGradient id="sc" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={c.pop ?? c.primary} /><Stop offset="0.5" stopColor={c.primary} /><Stop offset="1" stopColor={c.secondary} /></LinearGradient></Defs>
          <SvgText x={0} y={23} fill="url(#sc)" fontFamily={fonts.editorialNumeric} fontSize={25} letterSpacing={-0.8}>{countText}</SvgText>
        </Svg>
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.5, color: c.muted }}>{celebrate ? `✦ ${celebrate}-day streak!` : detail.current === 1 ? 'day' : 'days'}</Text>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginLeft: 4 }}>
          {detail.week.map((d) => (
            <View key={d.date} style={{ alignItems: 'center' }}>
              
              {/* Production's 26px hearts (ReadingStreak.css); today sits in its ring. No sparkle above: the heart already says it (her call). */}
              <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: d.today ? 2 : 0, borderColor: c.pop }}>
                {d.read ? <View pointerEvents="none" style={{ position: 'absolute', width: 26, height: 22, borderRadius: 13, opacity: 0.7, backgroundColor: withAlpha(c.primary, 0.22), boxShadow: `0 0 12px 6px ${withAlpha(c.primary, 0.3)}` }} /> : null}
                <Heart filled={d.read} today={d.today && !d.read} size={d.today ? 24 : 26} />
                {d.read ? <HeartSpark /> : null}
              </View>
              <Text style={{ fontSize: 8.5, lineHeight: 10, letterSpacing: 0.6, fontFamily: fonts.uiSemibold, color: d.today ? c.text : c.muted }}>{new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`))}</Text>
            </View>
          ))}
        </View>
        <Text style={{ fontSize: 16, lineHeight: 18, color: c.muted }}>›</Text>
      </View>
    </Pressable>
    </ExpoGradient>
  );
}
