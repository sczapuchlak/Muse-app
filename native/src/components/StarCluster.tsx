import React from 'react';
import { Platform, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';

/** components/MuseStar.tsx MUSE_STAR_PATH */
const STAR = 'M12 0C13.7 15.8 15.5 17.8 24 20C15.5 22.2 13.7 24.2 12 40C10.3 24.2 8.5 22.2 0 20C8.5 17.8 10.3 15.8 12 0Z';

/** One prismatic Muse star (PrismaticSvg fill): the theme's icon gradient, rotated per tone (primary / aqua / pink). */
export function PrismaticStar({ size, tone, id }: { size: number; tone: 0 | 1 | 2; id: string }) {
  const { theme } = useTheme();
  const { icon1, icon2, icon3 } = theme.c;
  const stops = [[icon3, icon1, icon2], [icon2, icon3, icon1], [icon1, icon2, icon3]][tone]!;
  // The star's glow. On web an RN shadow paints a square behind the view, so the web build uses drop-shadow.
  return (
    <View style={Platform.OS === 'web' ? ({ filter: `drop-shadow(0 0 ${size / 5}px ${withAlpha(stops[1], 0.55)})` } as ViewStyle) : { shadowColor: stops[1], shadowOpacity: 0.55, shadowRadius: size / 5 }}>
      <Svg width={size * 0.6} height={size} viewBox="0 0 24 40">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={stops[0]} /><Stop offset="0.5" stopColor={stops[1]} /><Stop offset="1" stopColor={stops[2]} /></LinearGradient></Defs>
        <Path d={STAR} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** MuseStarCluster (compact, as module headers use it): small aqua, large primary, small pink. */
export function StarCluster({ compact = true }: { compact?: boolean }) {
  const s = compact ? [17, 31, 14] : [24, 42, 20];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 10 }}>
      <View style={{ marginTop: -s[1]! * 0.35 }}><PrismaticStar size={s[0]!} tone={1} id="sc-a" /></View>
      <PrismaticStar size={s[1]!} tone={0} id="sc-b" />
      <View style={{ marginTop: s[1]! * 0.3 }}><PrismaticStar size={s[2]!} tone={2} id="sc-c" /></View>
    </View>
  );
}
