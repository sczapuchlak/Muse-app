import { CardSky, CardSkyInside } from './CardSky';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle, Pressable, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { CssGradient } from './CssGradient';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop, Path } from 'react-native-svg';
import { CardColors, FlatColors, useTheme } from '@native/theme/ThemeProvider';
import { layout, radius } from '@native/theme/tokens';
import { InCard, useInk } from '@native/theme/ink';

const PHOTOS: Record<string, number> = {
  'midnight-ballerina': require('../../assets/themes/midnight-ballerina.webp'),
  'pretty-toxic': require('../../assets/themes/pretty-toxic.webp'),
  'malibu-mugshot': require('../../assets/themes/malibu-mugshot.webp'),
  'all-american-girl': require('../../assets/themes/all-american-girl.webp'),
  'hot-summer-nights': require('../../assets/themes/hot-summer-nights.webp'),
};

/**
 * The page environment, painted exactly as app/atmosphere.css does from each theme's own layer lists (generated):
 * photo themes show their photograph fixed to the screen (100% 100%, or cover from the right for All-American
 * Girl) with any overlay; every other theme paints its background colour, the bloom layers (::before), the pool
 * layers (::after) and the grain haze at .35. On the web those layers span the whole page; here they are laid over
 * a page three screens tall, anchored at the top, so the opening view has the web's composition.
 */
export const Atmosphere = React.memo(function Atmosphere() {
  const { theme } = useTheme();
  const { height } = useWindowDimensions();
  const { background, star1, star2, star3 } = theme.c;
  const a = theme.atmosphere as { photo: { file: string | null; overlay: string; fit: string; align: string } | null; bloom: string; pool: string; haze: string };
  const photo = a.photo?.file ? PHOTOS[a.photo.file] : undefined;
  const page = height * 3;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: background, overflow: 'hidden' }]}>
      {photo ? (
        <>
          <Image source={photo} style={StyleSheet.absoluteFill} contentFit={a.photo!.fit === 'cover' ? 'cover' : 'fill'} contentPosition={a.photo!.align === 'right' ? 'right center' : 'center'} />
          {a.photo!.overlay ? <CssGradient css={a.photo!.overlay} vh={height} style={StyleSheet.absoluteFill} /> : null}
        </>
      ) : (
        <>
          <CssGradient css={[a.pool, a.bloom].filter((l) => l && l !== 'none').join(', ') || 'transparent'} vh={height} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: page }} />
          {a.haze && a.haze !== 'none' ? <CssGradient css={a.haze} vh={height} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: page, opacity: 0.35 }} /> : null}
        </>
      )}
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
    <View style={{ backgroundColor: theme.c.surface, borderRadius: radius.lg - 1, padding: pad }}><CardSky radius={radius.lg - 1} /><FlatColors><CardColors><InCard.Provider value><CardSkyInside>{children}</CardSkyInside></InCard.Provider></CardColors></FlatColors></View>
  );
  const shell = edge === 'gradient' ? (
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={[{ borderRadius: radius.lg, padding: 1 }, theme.page ? theme.lift : shadow(theme.dark), style]}>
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
  shadowColor: dark ? '#000' : '#4d4482', shadowOpacity: dark ? 0.3 : 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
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
