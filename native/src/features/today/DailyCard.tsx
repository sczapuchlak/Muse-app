import { useInSheet } from '@native/components/MuseSheet';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '@native/components/Text';
import { IconTile } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { rem, webRadius } from '@native/components/MusePrimitives';
import { CardColors, FlatColors, useTheme, type MuseTheme } from '@native/theme/ThemeProvider';
import { InCard, withAlpha } from '@native/theme/ink';
import type { MuseTone } from '@native/theme/mark';
import { fonts } from '@native/theme/tokens';
import { openModule } from '@native/navigation/openModule';

/** CardHeading's byTitle table (components/CardHeading.tsx): one glyph and tone per subject. */
const byTitle: [RegExp, string, MuseTone][] = [[/forecast|horoscope/i, 'crescent', 5], [/priorit/i, 'target', 1], [/ritual/i, 'checkmark', 7], [/plan|schedule/i, 'calendar', 2], [/meal/i, 'utensils', 3], [/water/i, 'water', 6], [/movement|steps/i, 'bolt', 3], [/mood|emotional|feel/i, 'heart', 2], [/pulse/i, 'pulse', 6], [/day in three/i, 'smile', 8], [/reflection|noticed/i, 'quill', 5], [/book/i, 'openbook', 5], [/goal/i, 'summit', 1], [/google|calendar/i, 'calendar', 2], [/account|preferences/i, 'settings', 6], [/privacy|data/i, 'key', 7], [/observation|universe|stream/i, 'constellation', 4], [/credits|about/i, 'sparkle', 4]];
export function cardMark(title: string, icon?: string): { icon: string; tone: MuseTone } { const f = byTitle.find(([t]) => t.test(title)); return f ? { icon: f[1], tone: f[2] } : { icon: icon ?? 'sparkle', tone: 1 }; }
export const chartOf = (theme: MuseTheme, tone: number) => (theme.c as unknown as Record<string, string>)[`chart${tone}`] ?? theme.c.chart1;

/** Web card padding is 18px on a phone; native uses 12px (spacing only — Stephanie asked for compact, Dec 7). */
export const CARD_PAD = 12;

/**
 * .muse-card on the Daily Edit: one glass surface inside the theme's luminous gradient ring (surfaces.css), the
 * subject's aura as soft light in the top corners (design-language.css "Card aura"), and the card starfield
 * (sky.css), fading toward the bottom. `tone` is the heading's tone; cards without a marked heading pass none.
 */
export function DailyCard({ tone, children, style, sky = true,fill=false }: { tone?: MuseTone; children: React.ReactNode; style?: StyleProp<ViewStyle>; sky?: boolean;fill?:boolean }) {
  const { theme } = useTheme(), inside = useInSheet(); // Stars belong to the page's container; a card inside it is plain.
  const c = theme.c;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const aura = tone && !theme.page ? chartOf(theme, tone) : undefined; // On a container a card is plain: no washes, a dark shadow.
  const id = React.useId().replace(/:/g, '');
  return (
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end}
      style={[{flex:fill?1:undefined, borderRadius: webRadius.card, padding: 1, ...(theme.page ? theme.lift : { shadowColor: theme.dark ? '#000' : '#4d4482', shadowOpacity: theme.dark ? 0.28 : 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }) }, style]}>
      <View onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={{flex:fill?1:undefined, borderRadius: webRadius.card - 1, backgroundColor: c.surface, overflow: 'hidden', paddingHorizontal: CARD_PAD, paddingVertical: 14 }}>
        {size.w > 0 ? (
          <Svg pointerEvents="none" width={size.w} height={size.h} style={{ position: 'absolute', left: 0, top: 0 }}>
            {aura ? (
              <Defs>
                <RadialGradient id={`a${id}`} cx="100%" cy="0%" rx="90%" ry="70%" fx="100%" fy="0%"><Stop offset="0" stopColor={aura} stopOpacity={0.13} /><Stop offset="0.62" stopColor={aura} stopOpacity={0} /></RadialGradient>
                <RadialGradient id={`b${id}`} cx="0%" cy="0%" rx="60%" ry="50%" fx="0%" fy="0%"><Stop offset="0" stopColor={aura} stopOpacity={0.07} /><Stop offset="0.7" stopColor={aura} stopOpacity={0} /></RadialGradient>
              </Defs>
            ) : null}
            {aura ? <><Rect width={size.w} height={size.h} fill={`url(#a${id})`} /><Rect width={size.w} height={size.h} fill={`url(#b${id})`} /></> : null}
            {sky && !inside ? <SkyField w={size.w} h={size.h} ink={aura ?? c.secondary} text={c.text} /> : null}
          </Svg>
        ) : null}
        <FlatColors><CardColors><InCard.Provider value>{children}</InCard.Provider></CardColors></FlatColors>
      </View>
    </LinearGradient>
  );
}

/** sky.css starfield: eleven points in a 340×250 tile, repeated, at .85 and masked 100% → 60% (40%) → 22% downward. */
const SKY: [number, number, number, 'ink' | 'gold' | 'fg', number][] = [[0.72, 0.16, 2.2, 'ink', 0.6], [0.16, 0.26, 1.8, 'gold', 1], [0.07, 0.14, 1.2, 'fg', 0.75], [0.22, 0.06, 1, 'fg', 0.55], [0.46, 0.1, 1.6, 'ink', 0.8], [0.63, 0.22, 1, 'fg', 0.55], [0.81, 0.08, 1.4, 'gold', 1], [0.93, 0.3, 1, 'fg', 0.6], [0.34, 0.34, 1.2, 'ink', 0.7], [0.88, 0.62, 1, 'fg', 0.45], [0.12, 0.78, 1, 'fg', 0.4]];
export function SkyField({ w, h, ink, text }: { w: number; h: number; ink: string; text: string }) {
  const mask = (y: number) => { const t = y / h; return t <= 0.4 ? 1 - (t / 0.4) * 0.4 : 0.6 - ((t - 0.4) / 0.6) * 0.38; };
  const dots: React.ReactNode[] = [];
  for (let ty = 0; ty < h; ty += 250) for (let tx = 0; tx < w; tx += 340) SKY.forEach(([x, y, r, kind, a], i) => {
    const cx = tx + x * 340, cy = ty + y * 250;
    if (cx > w || cy > h) return;
    const fill = kind === 'gold' ? '#ffe39a' : kind === 'ink' ? ink : text;
    dots.push(<Circle key={`${tx}-${ty}-${i}`} cx={cx} cy={cy} r={r / 2} fill={fill} opacity={0.85 * a * mask(cy)} />);
  });
  return <>{dots}</>;
}

/** sky.css twinkling title star: a 12px four-point star after each card title, pulsing 3.6s (opacity 1→.35, scale 1→.6). */
export function TwinkleStar({ color, size = 12 }: { color: string; size?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true })])); loop.start(); return () => loop.stop(); }, [v]);
  return (
    <Animated.View pointerEvents="none" style={{ marginLeft: 8, marginBottom: 8, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }] }}>
      {/* drop-shadow(0 0 6px): a soft, larger copy of the star behind it */}
      <Svg width={size * 2} height={size * 2} viewBox="-20 -20 80 80" style={{ position: 'absolute', left: -size / 2, top: -size / 2, opacity: 0.35 }}><Path d="M20 0C21.7 15.8 24.2 18.3 40 20C24.2 21.7 21.7 24.2 20 40C18.3 24.2 15.8 21.7 0 20C15.8 18.3 18.3 15.8 20 0Z" fill={color} stroke={color} strokeWidth={10} strokeLinejoin="round" opacity={0.5} /></Svg>
      <Svg width={size} height={size} viewBox="0 0 40 40"><Path d="M20 0C21.7 15.8 24.2 18.3 40 20C24.2 21.7 21.7 24.2 20 40C18.3 24.2 15.8 21.7 0 20C15.8 18.3 18.3 15.8 20 0Z" fill={color} /></Svg>
    </Animated.View>
  );
}

function mixHex(a: string, b: string, p: number) {
  const h = (x: string) => { const m = x.match(/^#([\da-f]{6})$/i); return m ? [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16)) : null; };
  const A = h(a), B = h(b); if (!A || !B) return a;
  return `#${A.map((v, i) => Math.round(v * p + B[i]! * (1 - p)).toString(16).padStart(2, '0')).join('')}`;
}
export { mixHex };

/**
 * components/CardHeading.tsx: the 30px mark (radius 10, 16px glyph) and the editorial title (Fraunces 1.18rem, weight
 * 460), a twinkling star after it, actions on the right; then the aura hairline 8px below and 16px to the content.
 */
export function CardHeading({ title, icon, actions, tone: forcedTone }: { title: string; icon?: string; actions?: React.ReactNode; tone?: MuseTone }) {
  const { theme } = useTheme();
  const c = theme.c;
  const mark = cardMark(title, icon);
  const tone = forcedTone ?? mark.tone;
  const aura = chartOf(theme, tone);
  return (
    <View style={{ marginBottom: 6 }}>
      {/* globals.css .card-heading: the 30px mark and title centred on the row; actions keep their 44px touch target
          but overlap the card padding (negative block margin) instead of growing the row, so every title sits the
          same distance from the card's top edge. Card padding is the web's compact phone density (14px). */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 30 }}>
        <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
          <View style={{ width: 30, height: 30 }}><IconTile name={mark.icon} size={30} glyph={16} tone={tone} /></View>
          <Text style={{ flexShrink: 1, fontFamily: fonts.editorial, fontSize: rem(1.18), lineHeight: rem(1.18) * 1.25, letterSpacing: -0.08, color: c.text }}>{title}</Text>
          <TwinkleStar color={mixHex(aura, c.text, 0.6)} />
        </View>
        {actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginVertical: -7 }}>{actions}</View> : null}
      </View>
      <LinearGradient colors={[withAlpha(aura, 0.7), withAlpha(c.border, 0.8), 'transparent']} locations={[0, 0.4, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 1, marginTop: 6 }} />
    </View>
  );
}

/** ModuleBadge: the record's source module as a small pill. */
export function ModuleBadge({ module }: { module: 'planner' | 'nourish' | 'rituals' }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [accent, ink, wash, label] = module === 'planner' ? [c.secondary, c.inkPrimary, c.washPrimary, 'Planner'] : module === 'nourish' ? [c.pop, c.inkPop, c.washPop, 'Wellness'] : [c.primary, c.inkSecondary, c.washSecondary, 'Rituals'];
  return <View accessibilityLabel={`Source: ${label}`} style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, borderWidth: 1, borderColor: accent, backgroundColor: wash }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.64), color: ink }}>{label}</Text></View>;
}

/** .muse-button.button-ghost: transparent, foreground ink; a link-style action ("Manage", "Open Planner →"). */
export function GhostButton({ label, onPress, href, accessibilityLabel, tight }: { label: string; onPress?: () => void; href?: string; accessibilityLabel?: string; tight?: boolean }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} onPress={() => { tap(); if (href) openModule(href); onPress?.(); }}
      style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: tight ? 5 : 10, borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? theme.c.border : 'transparent', backgroundColor: pressed ? theme.c.surfaceSubtle : 'transparent', alignSelf: 'flex-start' })}>
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: theme.c.text }}>{label}</Text>
    </Pressable>
  );
}

/** .card-description */
export function CardDescription({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <Text style={{ marginTop: 8, fontFamily: fonts.ui, fontSize: rem(0.82), lineHeight: rem(0.82) * 1.5, color: theme.c.muted }}>{children}</Text>;
}
