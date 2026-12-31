import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { FortuneKind } from '@/lib/whimsy/fortunes';
import { Text } from '@native/components/Text';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme, type MuseTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { Mark, chart } from '@native/features/whimsy/observatory/parts';

/** Each experience keeps one mark, colour and line (stageHeads in FortunesExperience). */
export const looks: Record<FortuneKind, { icon: string; tone: number; title: string; description: string }> = {
  cookie: { icon: 'cookie', tone: 4, title: 'A little mystery awaits.', description: 'One cookie a day. Crack it open and see what the crumbs have to say.' },
  oracle: { icon: 'crystal', tone: 1, title: 'Ask the universe. She has opinions.', description: 'A question in, a verdict out. Take it as seriously as you like.' },
  prophecy: { icon: 'letter', tone: 6, title: 'A letter from the almost-future.', description: 'Sealed, dramatic and only slightly accurate.' },
  curiosity: { icon: 'cabinet', tone: 2, title: 'Open a drawer. Find a wonder.', description: 'Real, sourced oddities from science, nature and history.' },
};
/** FortunesStage.css: --stage is the experience's chart ink; --stage-glow and --stage-sky are its room. */
const rooms: Record<FortuneKind, { glow: string; sky: string[] }> = {
  cookie: { glow: '#ffb547', sky: ['radial-gradient(60% 70% at 50% 62%, rgba(255,159,58,.24), transparent 70%)', 'radial-gradient(40% 40% at 15% 20%, rgba(255,94,138,.14), transparent 70%)', 'radial-gradient(35% 35% at 88% 25%, rgba(255,211,107,.14), transparent 70%)'] },
  oracle: { glow: '#9d7bff', sky: ['radial-gradient(55% 65% at 50% 60%, rgba(125,92,255,.30), transparent 70%)', 'radial-gradient(40% 40% at 20% 70%, rgba(0,229,255,.10), transparent 70%)', 'radial-gradient(40% 40% at 80% 40%, rgba(255,79,216,.12), transparent 70%)'] },
  prophecy: { glow: '#f2c14e', sky: ['radial-gradient(55% 60% at 50% 60%, rgba(233,162,59,.22), transparent 70%)'] },
  curiosity: { glow: '#3ecfb2', sky: ['radial-gradient(60% 60% at 50% 55%, rgba(47,191,164,.18), transparent 70%)', 'radial-gradient(30% 30% at 85% 20%, rgba(201,160,255,.14), transparent 70%)'] },
};
export const stageInk = (theme: MuseTheme, kind: FortuneKind) => chart(theme, looks[kind].tone);
export const stageGlow = (kind: FortuneKind) => rooms[kind].glow;

/** .muse-fortune-stage: a lit glass room in the experience's colour with drifting motes and, for prophecies, ruled parchment light. */
export function Stage({ kind, children }: { kind: FortuneKind; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, ink = stageInk(theme, kind), room = rooms[kind];
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.loop(Animated.sequence([Animated.timing(drift, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(drift, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.ease), useNativeDriver: true })]), { iterations: 3 }); a.start(); return () => a.stop(); }, [drift]);
  return <View style={{ gap: 18, padding: 18, ...theme.lift, borderRadius: 26, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><CardSky aura={false} />
    <CssGradient css={`radial-gradient(60% 70% at 50% 62%, ${mixColor(ink, 0.2)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    <CssGradient css={`radial-gradient(80% 60% at 100% 0%, ${mixColor(ink, 0.12)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
    {room.sky.map((s) => <CssGradient key={s} css={s} style={{ position: 'absolute', inset: 0 }} />)}
    {kind === 'prophecy' ? <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>{Array.from({ length: 40 }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: 28 + i * 29, height: 1, backgroundColor: mixColor(room.glow, 0.05) }} />)}</View> : null}
    <Animated.View pointerEvents="none" style={{ position: 'absolute', inset: 0, opacity: drift.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }), transform: [{ translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }] }}>
      <Svg width="100%" height="100%">{([[18, 30, 2, 1], [30, 70, 1.5, 0], [72, 26, 2.5, 1], [84, 64, 1.5, 0], [58, 82, 2, 1], [44, 18, 1.5, 0], [8, 86, 2, 1], [94, 40, 1.5, 0]] as const).map(([x, y, r, g], i) => <Circle key={i} cx={`${x}%`} cy={`${y}%`} r={r / 2 + 0.5} fill={g ? room.glow : '#ffffff'} />)}</Svg>
    </Animated.View>
    {children}
  </View>;
}
/** The velvet table under the object, catching its light (.muse-fortune-stage::after). */
export function Table({ kind, children }: { kind: FortuneKind; children: React.ReactNode }) {
  const glow = stageGlow(kind);
  return <View style={{ alignItems: 'center', paddingVertical: 6 }}>
    <CssGradient css={`radial-gradient(closest-side, ${mixColor(glow, 0.34)}, ${mixColor(glow, 0.08)} 60%, transparent)`} style={{ position: 'absolute', left: '6%', right: '6%', bottom: -14, height: 110, borderRadius: 999 }} />
    {children}
  </View>;
}

/** MuseHeading size lg: a mark, a kicker, an italic editorial title and a supporting line, ruled off below. */
export function BigHeading({ icon, tone, kicker, title, description, ruled = true }: { icon: string; tone: number; kicker?: string; title: string; description?: string; ruled?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, ink = chart(theme, tone);
  return <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingBottom: ruled ? 14 : 0, borderBottomWidth: ruled ? 1 : 0, borderBottomColor: mixColor(c.border, 0.7) }}>
    <Mark icon={icon} tone={tone} size="lg" />
    <View style={{ flex: 1, gap: 3 }}>
      {kicker ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: mixColor(ink, 0.75, c.text) }}>{kicker}</Text> : null}
      <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 27, color: c.text }}>{title}</Text>
      {description ? <Text style={{ fontSize: 14, lineHeight: 20, color: c.muted }}>{description}</Text> : null}
    </View>
  </View>;
}
/** ColorLabel: a small accent dot and the label. */
export function ColorLabel({ color, children, style }: { color?: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>
    {color ? <View style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: mixColor(theme.c.text, 0.35), backgroundColor: color, shadowColor: color, shadowOpacity: 0.4, shadowRadius: 3 }} /> : null}
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.9, textTransform: 'uppercase', color: theme.c.muted }}>{children}</Text>
  </View>;
}
/** The stage's call to action: a pill in the stage's ink, deepened, with white text. */
export function StageButton({ kind, label, onPress, disabled, accessibilityLabel }: { kind: FortuneKind; label: string; onPress: () => void; disabled?: boolean; accessibilityLabel?: string }) {
  const { theme } = useTheme();
  const ink = stageInk(theme, kind);
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 46, paddingHorizontal: 20, borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.55 : pressed ? 0.85 : 1, shadowColor: ink, shadowOpacity: 0.55, shadowRadius: 12, shadowOffset: { width: 0, height: 10 } })}>
    <CssGradient css={`linear-gradient(120deg, ${mixColor(ink, 0.8, '#000000')}, ${mixColor(theme.c.primary, 0.7, '#000000')})`} style={{ position: 'absolute', inset: 0 }} />
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: '#ffffff' }}>{label}</Text>
  </Pressable>;
}
/** .muse-fortune-save: the action fill with a touch of the secondary ink. */
export function SaveButton({ saved, disabled, onPress }: { saved: boolean; disabled: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="button" disabled={disabled || saved} onPress={onPress} style={({ pressed }) => ({ minHeight: 42, paddingHorizontal: 16, borderRadius: 999, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
    <CssGradient css={`linear-gradient(120deg, ${c.action}, ${mixColor(c.action, 0.92, c.secondary)})`} style={{ position: 'absolute', inset: 0, opacity: saved ? 0.55 : 1 }} />
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.onAccent }}>{saved ? 'Saved' : 'Save to Collection'}</Text>
  </Pressable>;
}
/** A ghost button; on the cookie's parchment it keeps the paper's own ink in every theme. */
export function GhostButton({ label, onPress, disabled, parchment }: { label: string; onPress: () => void; disabled?: boolean; parchment?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => ({ minHeight: 42, paddingHorizontal: 15, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: parchment ? '#a28a63' : c.border, backgroundColor: parchment ? (pressed ? '#ead6af' : '#fff8e9') : pressed ? c.surfaceSubtle : c.surfaceControl, opacity: disabled && !parchment ? 0.5 : 1 })}>
    <Text style={{ fontFamily: fonts.uiMedium, fontSize: 14, color: parchment ? '#493421' : c.text }}>{label}</Text>
  </Pressable>;
}
export function TextButton({ label, onPress, disabled, color }: { label: string; onPress: () => void; disabled?: boolean; color?: string }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} hitSlop={8} style={({ pressed }) => ({ minHeight: 36, justifyContent: 'center', opacity: disabled ? 0.5 : pressed ? 0.6 : 1 })}>
    <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.5, color: color ?? theme.c.link, textDecorationLine: 'underline', textDecorationColor: theme.c.selectedBorder }}>{label}</Text>
  </Pressable>;
}
