import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop, Path } from 'react-native-svg';
import { useTheme } from '@native/theme/ThemeProvider';
import { layout, radius } from '@native/theme/tokens';
import { InCard, useInk } from '@native/theme/ink';

/**
 * The atmospheric page background: the theme's base color with four soft blooms in the same places
 * as Muse Web's atmosphere (3%/16%, 97%/20%, 72%/92%, 48%/43%), plus a few faint stars.
 */
export const Atmosphere = React.memo(function Atmosphere() {
  const { theme } = useTheme();
  const { background, atmosphere1, atmosphere2, atmosphere3, atmosphere4, star1, star2, star3 } = theme.c;
  const blooms: [string, number, number, number][] = [
    [atmosphere1, 0.03, 0.16, 0.62], [atmosphere2, 0.97, 0.2, 0.66], [atmosphere3, 0.72, 0.92, 0.7], [atmosphere4, 0.48, 0.43, 0.5],
  ];
  const strength = theme.dark ? 0.55 : 0.42;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: background }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          {blooms.map(([color, cx, cy, r], i) => (
            <RadialGradient key={i} id={`b${i}`} cx={`${cx * 100}%`} cy={`${cy * 100}%`} rx={`${r * 100}%`} ry={`${r * 55}%`} fx={`${cx * 100}%`} fy={`${cy * 100}%`}>
              <Stop offset="0" stopColor={color} stopOpacity={strength} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {blooms.map((_, i) => <Rect key={i} x="0" y="0" width="100%" height="100%" fill={`url(#b${i})`} />)}
      </Svg>
      <Stars colors={[star1, star2, star3]} />
    </View>
  );
});

/** Muse's four-point star, in the same proportions as components/MuseStar. */
const STAR = 'M12 0C13.7 15.8 15.5 17.8 24 20C15.5 22.2 13.7 24.2 12 40C10.3 24.2 8.5 22.2 0 20C8.5 17.8 10.3 15.8 12 0Z';
const STARS: [number, number, number, number][] = [[0.86, 0.07, 9, 0], [0.12, 0.34, 6, 1], [0.92, 0.48, 5, 2], [0.06, 0.78, 7, 0], [0.64, 0.62, 4, 1]];
function Stars({ colors }: { colors: string[] }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      {STARS.map(([x, y, s, c], i) => (
        <View key={i} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, opacity: 0.55 }}>
          <Svg width={s} height={s * 1.66} viewBox="0 0 24 40"><Path d={STAR} fill={colors[c]} /></Svg>
        </View>
      ))}
    </View>
  );
}

type CardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pad?: number;
  /** Gradient edge (default) or a quiet hairline for dense lists. */
  edge?: 'gradient' | 'hairline' | 'none';
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** One cohesive, solid card surface with Muse's gradient border. No glass stacked on glass. */
export function Card({ children, style, pad = layout.cardPad, edge = 'gradient', onPress, accessibilityLabel }: CardProps) {
  const { theme } = useTheme();
  const inner = (
    <View style={{ backgroundColor: theme.c.surface, borderRadius: radius.lg - 1, padding: pad }}><InCard.Provider value>{children}</InCard.Provider></View>
  );
  const shell = edge === 'gradient' ? (
    <LinearGradient colors={theme.cardBorder as unknown as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: radius.lg, padding: 1 }, shadow(theme.dark), style]}>
      {inner}
    </LinearGradient>
  ) : (
    <View style={[{ borderRadius: radius.lg, borderWidth: edge === 'hairline' ? StyleSheet.hairlineWidth : 0, borderColor: theme.c.border, overflow: 'hidden' }, style]}>{inner}</View>
  );
  if (!onPress) return shell;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => ({ opacity: pressed ? 0.86 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
      {shell}
    </Pressable>
  );
}

const shadow = (dark: boolean): ViewStyle => ({
  shadowColor: dark ? '#000' : '#4d4482', shadowOpacity: dark ? 0.35 : 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
});

/** A thin gradient rule (section dividers, active tab underline). */
export function AuraLine({ width = 28, height = 3 }: { width?: number | `${number}%`; height?: number }) {
  const { theme } = useTheme();
  return <LinearGradient colors={[theme.c.icon1, theme.c.icon2, theme.c.icon3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width, height, borderRadius: height }} />;
}

/** Hairline divider for rows inside a card. */
export function Divider({ inset = 0 }: { inset?: number }) {
  const ink = useInk();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: ink.line, marginLeft: inset }} />;
}
