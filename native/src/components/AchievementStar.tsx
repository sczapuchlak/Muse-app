import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { MUSE_STAR_PATH } from './MusePrimitives';

/** components/AchievementStar.css: one cross-theme gold identity. */
export const achievement = { gold: '#e4a51d', champagne: '#fff1ba', amber: '#93560b', halo: 'rgba(241,177,44,.26)' } as const;

/** AchievementStar: the Muse star in champagne → gold → champagne → amber, amber hairline, soft gold halo. */
export function AchievementStar({ size = 26 }: { size?: number }) {
  const id = React.useId().replace(/:/g, '');
  return (
    <View style={{ shadowColor: achievement.gold, shadowOpacity: 0.55, shadowRadius: 5, shadowOffset: { width: 0, height: 1 } }}>
      <Svg width={size * 0.6} height={size} viewBox="0 0 24 40">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={achievement.champagne} /><Stop offset="0.32" stopColor={achievement.gold} /><Stop offset="0.64" stopColor={achievement.champagne} /><Stop offset="1" stopColor={achievement.amber} /></LinearGradient></Defs>
        <Path d={MUSE_STAR_PATH} fill={`url(#${id})`} stroke={achievement.amber} strokeWidth={0.55} />
      </Svg>
    </View>
  );
}

/**
 * AchievementBadge: shown once achieved; crossing into achieved (not loading it) plays the finish — the star scales in
 * (.5 → 1.15 → 1) with a gold glint ring that expands and fades.
 */
export function AchievementBadge({ achieved, ready = true, size = 26, label, delay = 0 }: { achieved: boolean; ready?: boolean; size?: number; label: string; delay?: number }) {
  const was = useRef<boolean | null>(ready ? achieved : null);
  const scale = useRef(new Animated.Value(1)).current, glint = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ready) return;
    if (was.current === false && achieved) {
      scale.setValue(0.5); glint.setValue(0);
      Animated.parallel([
        Animated.sequence([Animated.delay(delay), Animated.timing(scale, { toValue: 1.15, duration: 290, useNativeDriver: true }), Animated.timing(scale, { toValue: 1, duration: 360, useNativeDriver: true })]),
        Animated.sequence([Animated.delay(delay), Animated.timing(glint, { toValue: 1, duration: 620, useNativeDriver: true })]),
      ]).start();
    }
    was.current = achieved;
  }, [achieved, ready, delay, scale, glint]);
  if (!achieved) return null;
  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size + 10, height: size + 10, borderRadius: size, borderWidth: 1, borderColor: achievement.gold, opacity: glint.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 0.8, 0] }), transform: [{ scale: glint.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.5] }) }] }} />
      <Animated.View style={{ transform: [{ scale }] }}><AchievementStar size={size} /></Animated.View>
    </View>
  );
}
