import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';

export type DailyArtKind = 'rituals' | 'plan' | 'priorities' | 'forecast' | 'three' | 'bills' | 'coins' | 'scale';

/** components/design/MuseJournal.tsx sparkle(): a four-point star path. */
export const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r}C${x + r * .12} ${y - r * .12} ${x + r * .12} ${y - r * .12} ${x + r} ${y}C${x + r * .12} ${y + r * .12} ${x + r * .12} ${y + r * .12} ${x} ${y + r}C${x - r * .12} ${y + r * .12} ${x - r * .12} ${y + r * .12} ${x - r} ${y}C${x - r * .12} ${y - r * .12} ${x - r * .12} ${y - r * .12} ${x} ${y - r}Z`;

function useLoop(duration: number, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: duration / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: duration / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true })]));
    const t = setTimeout(() => loop.start(), delay);
    return () => { clearTimeout(t); loop.stop(); };
  }, [v, duration, delay]);
  return v;
}

/**
 * components/daily/DailyArt.tsx: the small drawn scenes for empty Daily Edit cards (120×76 viewBox, 96×61 on a phone),
 * painted from app/sky.css + app/journals.css in the card's ink (`ink` = the card aura). Twinkles pulse (3.2s / 2.6s / 3.8s).
 */
export function DailyArt({ kind, ink, width = 96 }: { kind: DailyArtKind; ink: string; width?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const fg = c.text, glass = c.surface, b = c.secondary;
  const line = { fill: 'none', stroke: mixColor(fg, 0.35), strokeWidth: 1, strokeLinecap: 'round' as const };
  const soft = { ...line, opacity: 0.55 };
  const trail = { fill: 'none', stroke: mixColor(fg, 0.24), strokeWidth: 0.9, strokeDasharray: '2 4' };
  const book = { fill: mixColor(ink, 0.22, glass), stroke: mixColor(ink, 0.7, fg), strokeWidth: 1.4, strokeLinejoin: 'round' as const };
  const cloud = { fill: mixColor(ink, 0.26, glass), stroke: mixColor(ink, 0.55, fg), strokeWidth: 1.2 };
  const sun = { fill: mixColor('#ffd98a', 0.85, ink) };
  const star = { fill: mixColor(ink, 0.3), stroke: ink, strokeWidth: 0.8 };
  const mainStar = { fill: mixColor(ink, 0.7, '#ffffff'), stroke: ink, strokeWidth: 0.8 };
  const bubble = { fill: mixColor(ink, 0.16), stroke: mixColor(ink, 0.6, fg), strokeWidth: 1.2 };
  const coin = { fill: mixColor('#f2c46a', 0.55, glass), stroke: mixColor('#c9973a', 0.8, fg), strokeWidth: 1 };
  const coinTop = { ...coin, fill: mixColor('#ffe39a', 0.75, glass) };
  const twinkleFill = mixColor('#fff6d8', 0.8, ink);
  const t1 = useLoop(3200), t2 = useLoop(2600, 1100), t3 = useLoop(3800, 2000), flame = useLoop(2400);
  const twinkles = (pts: [number, number, number][]) => pts.map(([x, y, r], i) => {
    const v = [t1, t2, t3][i % 3]!;
    return <AnimatedG key={`t${i}`} opacity={v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] })}><Path d={sparkle(x, y, r)} fill={twinkleFill} /></AnimatedG>;
  });
  const scenes: Record<DailyArtKind, React.ReactNode> = {
    rituals: <>
      <Ellipse cx={60} cy={30} rx={22} ry={22} fill={mixColor('#ffcf73', 0.3)} />
      <Ellipse cx={60} cy={66} rx={28} ry={5} {...cloud} />
      <Rect x={49} y={34} width={22} height={32} rx={4} {...book} />
      <Path d="M53 42c4 2 10 2 14 0" {...line} /><Path d="M60 34v-5" {...line} />
      <AnimatedG opacity={flame.interpolate({ inputRange: [0, 1], outputRange: [1, 0.8] })}><Path d="M60 8C66 16 68 22 60 29C52 22 54 16 60 8Z" fill="#ffd98a" /></AnimatedG>
      {twinkles([[26, 18, 5], [94, 22, 4], [100, 52, 3], [20, 50, 3]])}
    </>,
    plan: <>
      <Path d="M16 62C34 20 86 20 104 62" {...trail} /><Path d="M8 62H112" {...line} />
      <Circle cx={30} cy={40} r={9} {...sun} />
      <Path d="M30 25v-5M30 60v-5M15 40h-5M50 40h-5M19.4 29.4l-3.5-3.5M44.1 54.1l-3.5-3.5M19.4 50.6l-3.5 3.5M44.1 25.9l-3.5 3.5" fill="none" stroke={mixColor('#ffd98a', 0.75)} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M90 26a12 12 0 1 0 10 18a10 10 0 1 1-10-18Z" fill="#fbf1cf" stroke={mixColor('#d6a84c', 0.75, fg)} strokeWidth={1} />
      {twinkles([[64, 14, 4], [76, 30, 3], [112, 18, 3]])}
    </>,
    priorities: <>
      <Path d="M22 50L60 22L98 44" {...trail} />
      <Path d={sparkle(22, 50, 10)} {...star} /><Path d={sparkle(60, 22, 14)} {...mainStar} /><Path d={sparkle(98, 44, 10)} {...star} />
      {twinkles([[40, 62, 3], [84, 14, 3], [110, 66, 2.5]])}
    </>,
    forecast: <>
      <Circle cx={60} cy={38} r={30} {...line} stroke={mixColor(ink, 0.65, fg)} strokeWidth={1.2} />
      <Circle cx={60} cy={38} r={21} {...soft} stroke={mixColor(ink, 0.65, fg)} strokeWidth={1.2} />
      <Path {...soft} stroke={mixColor(ink, 0.65, fg)} strokeWidth={1.2} d={Array.from({ length: 12 }, (_, k) => { const a = (Math.PI / 6) * k, co = Math.cos(a), s = Math.sin(a); return `M${(60 + 21 * co).toFixed(1)} ${(38 + 21 * s).toFixed(1)}L${(60 + 30 * co).toFixed(1)} ${(38 + 30 * s).toFixed(1)}`; }).join('')} />
      <Path d={sparkle(60, 38, 11)} {...mainStar} />
      <Circle cx={86} cy={23} r={2.4} fill={b} /><Circle cx={38} cy={58} r={2} fill={b} />
      {twinkles([[12, 16, 4], [108, 62, 3]])}
    </>,
    bills: <>
      <Rect x={30} y={26} width={60} height={40} rx={5} {...book} /><Path d="M30 30l30 20l30-20" {...line} />
      <G><Path d="M86 10c-7 0-11 5-11 12v6l-3 4h28l-3-4v-6c0-7-4-12-11-12Z" {...sun} /><Circle cx={86} cy={35} r={2.6} {...sun} /></G>
      {twinkles([[18, 18, 4], [110, 50, 3], [16, 60, 3]])}
    </>,
    coins: <>
      <Ellipse cx={46} cy={62} rx={20} ry={6} {...coin} /><Path d="M26 62v-6c0 3.3 9 6 20 6s20-2.7 20-6v6c0 3.3-9 6-20 6s-20-2.7-20-6Z" {...coin} />
      <Ellipse cx={46} cy={50} rx={20} ry={6} {...coin} /><Path d="M26 50v-6c0 3.3 9 6 20 6s20-2.7 20-6v6c0 3.3-9 6-20 6s-20-2.7-20-6Z" {...coin} />
      <Ellipse cx={46} cy={44} rx={20} ry={6} {...coinTop} />
      <G><Ellipse cx={86} cy={36} rx={12} ry={16} {...coinTop} /><Path d="M86 28v16M82 31c2-2 7-2 8 1c0 4-8 3-8 7c1 3 6 3 8 1" {...line} /></G>
      {twinkles([[104, 16, 5], [20, 22, 4], [112, 60, 3]])}
    </>,
    scale: <>
      <Path d="M60 14v52M44 68h32M24 26h72" {...line} /><Circle cx={60} cy={14} r={3.5} {...sun} />
      <Path d="M24 26l-10 22M24 26l10 22M96 26l-10 22M96 26l10 22" {...soft} />
      <Path d="M12 48h24a12 7 0 0 1-24 0Z" {...bubble} /><Path d="M84 48h24a12 7 0 0 1-24 0Z" {...bubble} />
      {twinkles([[40, 10, 4], [84, 8, 3], [112, 70, 3]])}
    </>,
    three: <>
      <Circle cx={28} cy={44} r={15} {...bubble} /><Circle cx={60} cy={34} r={17} {...bubble} /><Circle cx={92} cy={44} r={15} {...bubble} />
      <Path d="M21 37a9 9 0 0 1 7-4M52 26a10 10 0 0 1 8-4M85 37a9 9 0 0 1 7-4" fill="none" stroke={mixColor('#ffffff', 0.7)} strokeWidth={1.6} strokeLinecap="round" />
      {twinkles([[44, 12, 4], [110, 18, 3], [12, 66, 3]])}
    </>,
  };
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ width, height: width * (76 / 120) }}>
      <Svg width="100%" height="100%" viewBox="0 0 120 76">{scenes[kind]}</Svg>
    </View>
  );
}
// Animated adds the View-only collapsable prop; strip it before react-native-svg's web renderer writes it to the DOM.
const MotionG = React.forwardRef<React.ComponentRef<typeof G>, React.ComponentProps<typeof G> & { collapsable?: boolean }>(({ collapsable, ...props }, ref) => <G ref={ref} {...props} />);
const AnimatedG = Animated.createAnimatedComponent(MotionG);
