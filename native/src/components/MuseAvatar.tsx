import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Text as RNText, View } from 'react-native';
import { avatarById } from '@/lib/profile/avatars';
import { avatarImages } from './avatars.generated';
import { CssGradient } from './CssGradient';
import { useJournalMotion } from '@native/features/journal/motion';

/**
 * components/profile/MuseAvatar.tsx: a bundled Muse illustration (only its id is ever stored). `creator` adds the
 * one-of-one gold sparkle ring (MuseAvatar.css): a conic gold band of 4.5% of the avatar (at least 2px) plus 1px
 * of air, turning once every 7 s, and the ✦ spark at the top right. Still with Reduce Motion or Quiet Muse Magic.
 */
export function MuseAvatar({ id, size = 48, label, decorative = false, creator = false }: { id: string | null | undefined; size?: number; label?: string; decorative?: boolean; creator?: boolean }) {
  const info = avatarById(id);
  const image = <Image source={avatarImages[info.id]!} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityIgnoresInvertColors
    accessible={!decorative} accessibilityLabel={decorative ? undefined : label ?? info.name} />;
  if (!creator) return image;
  return <CreatorRing size={size} decorative={decorative}>{image}</CreatorRing>;
}

function CreatorRing({ size, decorative, children }: { size: number; decorative: boolean; children: React.ReactNode }) {
  const ring = Math.max(2, size * 0.045), outer = size + (ring + 1) * 2, reduce = !useJournalMotion();
  const turn = useRef(new Animated.Value(0)).current, twinkle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const a = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 7000, easing: Easing.linear, useNativeDriver: true }));
    const b = Animated.loop(Animated.sequence([Animated.timing(twinkle, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(twinkle, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true })]));
    a.start(); b.start(); return () => { a.stop(); b.stop(); };
  }, [reduce, turn, twinkle]);
  const spark = Math.max(9, size * 0.2);
  return <View style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }} accessible={!decorative} accessibilityLabel={decorative ? undefined : 'Muse creator'}>
    <Animated.View pointerEvents="none" style={{ position: 'absolute', width: outer, height: outer, borderRadius: outer / 2, overflow: 'hidden', shadowColor: 'rgb(250,204,21)', shadowOpacity: 0.7, shadowRadius: ring * 1.6, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
      <CssGradient css="conic-gradient(from 0deg,#fff4c2,#f5b52e,#ffe9a0,#c98a12,#fff8dc,#f2a91b,#fff4c2)" style={{ flex: 1 }} />
    </Animated.View>
    <View style={{ width: size + 2, height: size + 2, borderRadius: (size + 2) / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: outer * 0.02, right: outer * 0.04, transform: [{ translateX: spark * 0.25 }, { translateY: -spark * 0.25 }, { scale: reduce ? 1 : twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.15] }) }], opacity: reduce ? 1 : twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }}>
      <RNText allowFontScaling={false} style={{ fontSize: spark, lineHeight: spark * 1.1, color: '#fde68a', textShadowColor: '#facc15', textShadowRadius: 6 }}>✦</RNText>
    </Animated.View>
  </View>;
}
