import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { zodiacSigns, type ZodiacSign } from '@/lib/cosmic-forecast';
import { signInfo } from '@/lib/astrology/library';
import type { PlanetId } from '@/lib/astrology/models';
import { Text } from '@native/components/Text';
import { IconTile } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { kickerInk } from '@native/features/envision/compass/parts';
import { useTheme, type MuseTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { signColor, zodiacPaths } from '@native/features/today/cards/CosmicForecastCard';

export { ZodiacTile, signColor } from '@native/features/today/cards/CosmicForecastCard';
export const planetGlyphs: Record<PlanetId, string> = { Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇' };
/** var(--chart-n) */
export const chart = (theme: MuseTheme, n: number) => (theme.c as unknown as Record<string, string>)[`chart${n}`] ?? theme.c.primary;
export const signInk = (theme: MuseTheme, sign: ZodiacSign | null | undefined) => sign ? signColor(theme, sign) : chart(theme, 2);

/** Muse's zodiac glyph on its 24px grid (ZodiacGlyph). */
export function ZodiacGlyph({ sign, size = 22, color }: { sign: ZodiacSign; size?: number; color: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d={zodiacPaths[sign]} /></Svg>;
}

/** MuseMark: the gradient tile with a white glyph, at the web's sm / md / lg sizes. */
export function Mark({ icon, tone, size = 'md' }: { icon: string; tone: number; size?: 'sm' | 'md' | 'lg' }) {
  const px = size === 'sm' ? 28 : size === 'lg' ? 48 : 36;
  return <IconTile name={icon} size={px} glyph={Math.round(px * 0.5)} tone={tone as 1} />;
}

/**
 * SignWheel (ForecastReading): the whole zodiac on a ring with the reader's sign at the top, glowing, around a
 * lit medallion holding its glyph. The ring turns in once and the core breathes, as on the web.
 */
/** `spin`: the Horoscopes hero (.muse-horoscope-art) turns the ring once every 120s instead of the 2.4s turn-in. */
/** How far each glyph's drawing sits from the centre of its 24-unit box (measured with getBBox); the orb cancels it so
 *  every symbol sits in the middle of the sphere (her Dec 18 note: Libra sat low). */
const GLYPH_OFFSET: Record<ZodiacSign, [number, number]> = { aries: [0, 0], taurus: [0, 0], gemini: [0, 0], cancer: [0, 0], leo: [0.5, -0.39], virgo: [-1.3, 1.63], libra: [0, 4.1], scorpio: [0, 2.7], sagittarius: [0, 0], capricorn: [0.4, 0.1], aquarius: [-0.1, 0.1], pisces: [0, 0] };

export function SignWheel({ sign, size, spin }: { sign: ZodiacSign; size: number; spin?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, ink = signColor(theme, sign), here = zodiacSigns.indexOf(sign);
  const turn = useRef(new Animated.Value(0)).current, breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    turn.setValue(spin ? 0 : 0);
    const ring = spin ? Animated.loop(Animated.timing(turn, { toValue: 1, duration: 120000, easing: Easing.linear, useNativeDriver: true })) : Animated.timing(turn, { toValue: 1, duration: 2400, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true });
    ring.start();
    const loop = Animated.loop(Animated.sequence([Animated.timing(breathe, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(breathe, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.ease), useNativeDriver: true })]), { iterations: 3 });
    loop.start(); return () => { loop.stop(); ring.stop(); };
  }, [sign, turn, breathe, spin]);
  const core = size * 0.58;
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    {/* Her Dec 18 call: no halo square behind the wheel (its square edges showed on dark themes); the sphere's own glow is enough. */}
    <Animated.View style={{ position: 'absolute', inset: 0, opacity: spin ? 1 : turn, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: spin ? ['0deg', '360deg'] : ['-60deg', '0deg'] }) }] }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Circle cx={60} cy={60} r={56} fill="none" stroke={mixColor(ink, 0.55)} strokeWidth={1} />
        <Circle cx={60} cy={60} r={41} fill={mixColor(c.background, 0.7)} stroke={mixColor(ink, 0.4)} strokeWidth={0.8} />
        {zodiacSigns.map((z, i) => {
          const a = (i - here) * 30 - 90, rad = a * Math.PI / 180, x = 60 + 48.5 * Math.cos(rad), y = 60 + 48.5 * Math.sin(rad), o = rad + Math.PI / 12;
          return <G key={z}><Line x1={60 + 41 * Math.cos(o)} y1={60 + 41 * Math.sin(o)} x2={60 + 56 * Math.cos(o)} y2={60 + 56 * Math.sin(o)} stroke={mixColor(c.text, 0.22)} strokeWidth={0.6} />
            <SvgText x={x} y={y + (z === sign ? 3.3 : 2.6)} textAnchor="middle" fontSize={z === sign ? 9.5 : 7.5} fill={z === sign ? ink : mixColor(c.text, 0.55)} fontFamily={fonts.ui}>{signInfo[z].glyph}</SvgText></G>;
        })}
      </Svg>
    </Animated.View>
    {/* @keyframes muse-forecast-breathe: the glow swells to 0 0 46px 4px var(--sign) and back (the sphere itself never lightens). */}
    <Animated.View pointerEvents="none" style={{ position: 'absolute', width: core, height: core, borderRadius: core, backgroundColor: ink, boxShadow: `0 0 46px 4px ${ink}`, opacity: breathe }} />
    {/* box-shadow 0 0 30px −2px var(--sign) on an outer layer: iOS clips shadows on an overflow:hidden view. */}
    <View style={{ width: core, height: core, borderRadius: core, backgroundColor: ink, shadowColor: ink, shadowOpacity: 1, shadowRadius: 15, shadowOffset: { width: 0, height: 0 } }}>
    <View style={{ width: core, height: core, borderRadius: core, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <CssGradient css={`radial-gradient(circle at 35% 30%, ${mixColor('#ffffff', 0.35, ink)}, ${ink} 55%, ${mixColor(ink, 0.6, '#000000')})`} style={{ position: 'absolute', inset: 0 }} />
      {/* box-shadow: inset 0 2px 0 rgba(255,255,255,.35) — a crescent of light along the top rim */}
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: core, boxShadow: 'inset 0 2px 0 rgba(255,255,255,.35)' }} />
      {/* .muse-forecast-wheel-core>*: the glyph svg fills the whole core (width/height 100%), drop-shadow(0 1px 2px rgba(0,0,0,.35)) */}
      <View style={{ shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, transform: [{ translateX: -GLYPH_OFFSET[sign][0] * core / 24 }, { translateY: -GLYPH_OFFSET[sign][1] * core / 24 }] }}><ZodiacGlyph sign={sign} size={core} color="#ffffff" /></View>
    </View>
    </View>
  </View>;
}

/** The Observatory's surface panel (.muse-cosmic-panel on the atmosphere: the opaque card glass). */
export function Panel({ children, style, glow }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; glow?: string }) {
  const { theme } = useTheme();
  return <View style={[{ gap: 12, padding: 16, ...theme.lift, borderRadius: 20, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surface, overflow: 'hidden' }, style]}><CardSky aura={false} />
    {glow ? <CssGradient css={`radial-gradient(110% 90% at 100% 0%, ${mixColor(glow, 0.14)}, transparent 62%)`} style={{ position: 'absolute', inset: 0 }} /> : null}
    {children}
  </View>;
}
export function Kicker({ children, color }: { children: React.ReactNode; color?: string }) {
  const { theme } = useTheme();
  // .muse-kicker: the theme's kicker ink (deepened secondary in six themes), unless a caller names its own colour.
  return <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: color ?? kickerInk(theme) }}>{children}</Text>;
}
export function Small({ children, style }: { children: React.ReactNode; style?: object }) {
  const { theme } = useTheme();
  return <Text style={[{ fontSize: 12.5, lineHeight: 18, color: theme.c.muted }, style]}>{children}</Text>;
}
export function Title({ children, size = 26 }: { children: React.ReactNode; size?: number }) {
  const { theme } = useTheme();
  return <Text style={{ fontFamily: fonts.editorialItalic, fontSize: size, lineHeight: size * 1.18, color: theme.c.text }}>{children}</Text>;
}
export function TextButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} hitSlop={8} style={{ alignSelf: 'flex-start', opacity: disabled ? 0.5 : 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: theme.c.text, textDecorationLine: 'underline' }}>{label}</Text></Pressable>;
}
/** A tinted pill (.muse-horoscope-facts li / .muse-placement-chips span). */
export function Pill({ children, ink }: { children: React.ReactNode; ink?: string }) {
  const { theme } = useTheme();
  const t = ink ?? theme.c.border;
  return <View style={{ paddingVertical: 4, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: ink ? mixColor(ink, 0.4, theme.c.border) : t, backgroundColor: ink ? mixColor(ink, 0.1, theme.c.surfaceSubtle) : theme.c.surfaceSubtle }}><Text style={{ fontSize: 12.5, color: theme.c.text }}>{children}</Text></View>;
}
/** **bold** and *italic* words from the source (SourceWords). */
export function SourceWords({ text, style }: { text: string; style?: object }) {
  return <Text style={style}>{text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/gu).map((p, i) => p.startsWith('**') && p.endsWith('**') ? <Text key={i} style={{ fontFamily: fonts.uiBold }}>{p.slice(2, -2)}</Text> : p.startsWith('*') && p.endsWith('*') ? <Text key={i} style={{ fontStyle: 'italic' }}>{p.slice(1, -1)}</Text> : p)}</Text>;
}
/** .muse-cosmic-notice: a soft rule-left note. */
export function Notice({ children, role }: { children: React.ReactNode; role?: 'alert' }) {
  const { theme } = useTheme();
  return <View accessibilityRole={role} style={{ gap: 6, paddingVertical: 12, paddingHorizontal: 14, borderLeftWidth: 3, borderLeftColor: theme.c.secondary, borderTopRightRadius: 13, borderBottomRightRadius: 13, backgroundColor: mixColor(theme.c.secondary, 0.07, theme.c.surfaceSubtle) }}>{typeof children === 'string' ? <Text style={{ fontSize: 14, lineHeight: 21, color: theme.c.text }}>{children}</Text> : children}</View>;
}
