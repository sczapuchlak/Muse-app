import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { FortuneKind } from '@/lib/whimsy/fortunes';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { MUSE_STAR_PATH } from '@native/shims/MuseStar';

/**
 * FortuneObject: the four code-drawn objects (cookie, crystal ball, sealed letter, curiosity cabinet) with
 * FortunesExperience.css's motion. Each moving piece is its own layer, turned about the same centre the web's
 * `transform-box: fill-box` uses, so the cookie cracks, the letter rises and the drawer slides exactly as on the web.
 */
const VB = '0 0 300 220';
type Layer = { origin: [number, number]; children: React.ReactNode; style?: object };

export function FortuneObject({ kind, revealed, animating, charge = 0, disabled, onOpen, label, width }: { kind: FortuneKind; revealed: boolean; animating: boolean; charge?: number; disabled: boolean; onOpen: () => void; label: string; width: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const p = useRef(new Animated.Value(revealed && !animating ? 1 : 0)).current;
  const awaken = useRef(new Animated.Value(animating ? 0 : 1)).current;
  useEffect(() => {
    if (animating) {
      p.setValue(0); awaken.setValue(0);
      Animated.parallel([
        Animated.timing(p, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(awaken, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]).start();
    } else Animated.timing(p, { toValue: revealed ? 1 : 0, duration: 550, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
  }, [animating, revealed, p, awaken]);
  const k = width / 300, H = width * 220 / 300;
  const u = (n: number) => n * k;
  const range = (inputRange: number[], outputRange: (number | string)[]) => p.interpolate({ inputRange, outputRange: outputRange as never });

  const defs = <Defs>
    <LinearGradient id="fo-gold" x1="0" y1="0" x2=".8" y2="1"><Stop offset="0" stopColor="#fff0bb" /><Stop offset="0.36" stopColor="#edbd65" /><Stop offset="0.72" stopColor="#c47a30" /><Stop offset="1" stopColor="#754018" /></LinearGradient>
    <LinearGradient id="fo-paper" x1="0" y1="0" x2=".3" y2="1"><Stop offset="0" stopColor="#fff8e3" /><Stop offset="1" stopColor="#e7cf9c" /></LinearGradient>
    <RadialGradient id="fo-orb" cx="0.32" cy="0.24" r="0.8"><Stop offset="0" stopColor="#fff" stopOpacity={0.8} /><Stop offset="0.15" stopColor={c.secondary} stopOpacity={0.65} /><Stop offset="0.5" stopColor={c.primary} stopOpacity={0.3} /><Stop offset="0.82" stopColor={c.secondary} stopOpacity={0.55} /><Stop offset="1" stopColor="#080e20" stopOpacity={0.95} /></RadialGradient>
    <LinearGradient id="fo-wood" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={c.secondary} stopOpacity={0.34} /><Stop offset="0.5" stopColor={c.surfaceRaised} /><Stop offset="1" stopColor={c.primary} stopOpacity={0.32} /></LinearGradient>
  </Defs>;
  const svg = (children: React.ReactNode) => <Svg width={width} height={H} viewBox={VB}>{defs}{children}</Svg>;
  const layer = ({ origin, children, style }: Layer, key: string) => <Animated.View key={key} pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height: H, transformOrigin: `${origin[0] / 3}% ${origin[1] / 2.2}%` } as never, style]}>{svg(children)}</Animated.View>;
  const star = (x: number, y: number, s: number, fill: string, opacity = 1) => <Path d={MUSE_STAR_PATH} transform={`translate(${x} ${y}) scale(${s})`} fill={fill} opacity={opacity} />;

  const layers: React.ReactNode[] = [];
  layers.push(layer({ origin: [150, 195], children: <Ellipse cx={150} cy={195} rx={91} ry={9} fill={c.primary} opacity={0.1} /> }, 'pool'));
  if (kind === 'cookie') {
    layers.push(layer({ origin: [148, 125], style: { opacity: range([0, 0.3, 1], [0, 0, 1]), transform: [{ translateY: range([0, 0.3, 1], [u(15), u(15), 0]) }, { scaleX: range([0, 0.3, 1], [0.3, 0.3, 1]) }] }, children: <G><Path d="M91 111q57-13 119-3l-7 32q-60-10-116 2l5-16-8-11Z" fill="url(#fo-paper)" stroke="#b89353" strokeWidth={1} /><Path d="M116 121h65m-58 7h44" stroke="#9a7650" strokeWidth={2} strokeLinecap="round" /></G> }, 'paper'));
    layers.push(layer({ origin: [97, 114], style: { transform: [{ translateX: range([0, 0.15, 0.35, 1], [0, 0, u(-4), u(-16)]) }, { rotate: range([0, 0.15, 0.35, 1], ['0deg', '0deg', '-3deg', '-12deg']) }] }, children: <G><Path d="M151 107C125 48 63 54 43 106c-17 43 10 72 43 68 30-4 47-35 65-67Z" fill="url(#fo-gold)" stroke="#dfa84c" strokeWidth={1.5} /><Path d="M146 107C122 92 90 91 60 113c21 7 37 19 39 43 21-11 36-32 47-49Z" fill="#9e5c24" opacity={0.65} /><Path d="M61 101c16-28 47-31 67-12" fill="none" stroke="#ffeab4" strokeWidth={3} opacity={0.7} /><Path d="m70 92 3 1m10-8 2 1m-18 37 2 2m12 25 2 1" stroke="#7f4a22" strokeWidth={2} strokeLinecap="round" opacity={0.45} /></G> }, 'left'));
    layers.push(layer({ origin: [203, 114], style: { transform: [{ translateX: range([0, 0.15, 0.35, 1], [0, 0, u(4), u(16)]) }, { rotate: range([0, 0.15, 0.35, 1], ['0deg', '0deg', '3deg', '12deg']) }] }, children: <G><Path d="M149 107C175 48 237 54 257 106c17 43-10 72-43 68-30-4-47-35-65-67Z" fill="url(#fo-gold)" stroke="#dfa84c" strokeWidth={1.5} /><Path d="M154 107c24-15 56-16 86 6-21 7-37 19-39 43-21-11-36-32-47-49Z" fill="#8b4b20" opacity={0.65} /><Path d="M172 89c20-20 51-17 67 11" fill="none" stroke="#ffeab4" strokeWidth={3} opacity={0.65} /><Path d="m218 85 2 1m10 13 2 1m1 35 2 1m-16 19 2 1" stroke="#7f4a22" strokeWidth={2} strokeLinecap="round" opacity={0.45} /></G> }, 'right'));
  }
  if (kind === 'oracle') {
    layers.push(layer({ origin: [150, 96], children: <G>
      {charge > 0 && <Circle cx={150} cy={96} r={78} fill="none" stroke={c.secondary} strokeWidth={2.5} strokeDasharray={`${charge * 490} 490`} transform="rotate(-90 150 96)" />}
      <Path d="M114 165h72l13 25H101Z" fill="url(#fo-gold)" stroke="#e5bf6d" /><Ellipse cx={150} cy={165} rx={43} ry={9} fill="#5e3d60" stroke={c.secondary} />
      <Circle cx={150} cy={96} r={70} fill="url(#fo-orb)" stroke={c.secondary} strokeWidth={1.5} />
    </G> }, 'ball'));
    layers.push(layer({ origin: [150, 96], style: { opacity: awaken.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0.35, 1, 1] }), transform: [{ rotate: awaken.interpolate({ inputRange: [0, 0.55, 1], outputRange: ['-10deg', '15deg', '0deg'] }) }] }, children: <G fill="none" strokeLinecap="round">
      <Path d="M98 109c17-44 92 33 103-16" stroke={c.secondary} strokeWidth={11} opacity={0.3} /><Path d="M112 127c41-12-2-56 63-62" stroke={c.primary} strokeWidth={16} opacity={0.28} /><Path d="M108 92c22-18 59 40 84 6" stroke="white" strokeWidth={1} opacity={0.45} />
    </G> }, 'mist'));
    layers.push(layer({ origin: [150, 96], children: <G><Path d="M103 67c7-15 19-24 36-26" stroke="white" opacity={0.65} strokeWidth={7} fill="none" strokeLinecap="round" /><Ellipse cx={191} cy={126} rx={5} ry={14} fill="white" opacity={0.16} />{star(140, 77, 0.6, c.secondary, 0.85)}</G> }, 'shine'));
  }
  if (kind === 'prophecy') {
    layers.push(layer({ origin: [150, 163], style: { transform: [{ scaleY: range([0, 1], [0.25, 1]) }] }, children: <Path d="m53 92 97-65 97 65-97 71Z" fill="url(#fo-paper)" stroke="#ad905e" /> }, 'flap'));
    layers.push(layer({ origin: [150, 140], children: <Rect x={53} y={92} width={194} height={96} rx={7} fill="url(#fo-paper)" stroke="#bb9b67" /> }, 'envelope'));
    layers.push(layer({ origin: [150, 124], style: { opacity: range([0, 1], [0, 1]), transform: [{ translateY: range([0, 1], [u(12), u(-27)]) }] }, children: <G><Rect x={82} y={73} width={136} height={102} rx={4} fill="#fff6db" stroke="#c6ab7b" /><Path d="M102 102h96m-96 12h96m-96 12h74" stroke="#b4976c" strokeWidth={2} strokeLinecap="round" /></G> }, 'letter'));
    layers.push(layer({ origin: [150, 150], children: <Path d="m54 183 69-53m123 53-69-53M54 94l96 63 96-63" stroke="#bc9a65" fill="none" /> }, 'folds'));
    layers.push(layer({ origin: [150, 147], style: { opacity: range([0, 1], [1, 0.35]), transform: [{ translateX: range([0, 1], [0, u(24)]) }, { translateY: range([0, 1], [0, u(22)]) }, { rotate: range([0, 1], ['0deg', '22deg']) }] }, children: <G><Circle cx={150} cy={147} r={18} fill={c.secondary} stroke="#f6d69d" strokeWidth={1.5} />{star(140.5, 131, 0.4, '#fff5db')}</G> }, 'seal'));
  }
  if (kind === 'curiosity') {
    layers.push(layer({ origin: [150, 110], children: <G>
      <Path d="M65 32h170v153H65Z" fill="url(#fo-wood)" stroke={c.selectedBorder} strokeWidth={2} /><Path d="M57 29h186v9H57Zm7 156h172v10H64Z" fill={c.surfaceRaised} stroke={c.secondary} />
      <Rect x={78} y={48} width={144} height={53} rx={3} fill={c.surfaceControl} stroke={c.border} /><Path d="M111 49v51m78-51v51" stroke={c.border} />
      <Path d="M92 86v-15q5-15 10 0v15Zm47-9 11-15 11 15-11 15Z" fill={c.secondary} opacity={0.7} />{star(196, 59, 0.4, c.primary)}
    </G> }, 'cabinet'));
    layers.push(layer({ origin: [150, 108], style: { opacity: range([0, 1], [0, 1]), transform: [{ translateY: range([0, 1], [u(20), 0]) }] }, children: <G>{star(137, 96, 0.55, c.secondary)}<Circle cx={116} cy={113} r={2} fill={c.primary} /><Circle cx={183} cy={99} r={3} fill={c.secondary} /></G> }, 'wonder'));
    layers.push(layer({ origin: [150, 141], style: { transform: [{ translateY: range([0, 1], [0, u(18)]) }, { scaleX: range([0, 1], [1, 1.05]) }] }, children: <G><Rect x={77} y={113} width={146} height={57} rx={4} fill="url(#fo-wood)" stroke={c.secondary} /><Rect x={127} y={130} width={46} height={19} rx={3} fill={c.surfaceRaised} stroke="#d9b87a" /><Circle cx={150} cy={140} r={3} fill="#e5c383" /></G> }, 'drawer'));
  }
  layers.push(layer({ origin: [150, 50], style: animating ? { opacity: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 1, 0.4] }) } : undefined, children: <G>{star(42, 41, 0.25, c.secondary)}{star(247, 52, 0.18, c.secondary)}<Circle cx={230} cy={32} r={2} fill={c.secondary} /></G> }, 'glints'));

  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onOpen}
    style={({ pressed }) => ({ width, height: H, alignSelf: 'center', opacity: disabled && !revealed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
    <CssGradient css={`radial-gradient(ellipse at 50% 55%, ${mixColor(c.secondary, charge > 0 ? 0.24 : 0.12)}, transparent 66%)`} style={{ position: 'absolute', inset: 0, borderRadius: 24 }} />
    {/* iOS draws a view's shadow from its content, like the web's drop-shadow; the web preview would draw a box. */}
    <View style={[{ position: 'absolute', inset: 0 }, Platform.OS === 'web' ? { filter: 'drop-shadow(0 10px 15px rgba(0,0,0,.18))' } as object : { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 15, shadowOffset: { width: 0, height: 10 } }]}>{layers}</View>
  </Pressable>;
}
