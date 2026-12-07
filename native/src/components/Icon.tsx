import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient as SvgGradient, Path, Polyline, Rect, Stop } from 'react-native-svg';
import { iconShapes } from './icons.generated';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk } from '@native/theme/ink';

export type IconName = keyof typeof iconShapes | string;
const tags = { path: Path, circle: Circle, rect: Rect, line: Line, ellipse: Ellipse, polyline: Polyline } as const;
const camel = (k: string) => k.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());

/** The same glyphs as Muse Web's MuseIcon (generated from it). Plain stroke, currentColor-style. */
/** `prismatic` = the web's PrismaticSvg: the glyph stroked with the theme's three-color icon gradient. */
export function Icon({ name, size = 20, color, strokeWidth = 1.6, fill, prismatic }: { name: IconName; size?: number; color?: string; strokeWidth?: number; fill?: string; prismatic?: boolean }) {
  const ink = useInk();
  const { theme } = useTheme();
  const gid = React.useId().replace(/[^a-z0-9]/gi, '');
  const shapes = iconShapes[name] ?? iconShapes.sparkle ?? [];
  const stroke = prismatic ? `url(#p${gid})` : color ?? ink.icon;
  const [a, b, c] = ink.inCard ? [theme.c.cardIcon1, theme.c.cardIcon2, theme.c.cardIcon3] : [theme.c.icon1, theme.c.icon2, theme.c.icon3];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {prismatic ? <Defs><SvgGradient id={`p${gid}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="0.5" stopColor={b} /><Stop offset="1" stopColor={c} /></SvgGradient></Defs> : null}
      {shapes.map(({ tag, ...attrs }, i) => {
        const Shape = tags[tag] as React.ComponentType<Record<string, unknown>>;
        const props: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(attrs)) props[camel(k)] = v;
        if (name === 'sparkle' || name === 'favorite') props.fill = fill ?? stroke;
        return <Shape key={i} {...props} />;
      })}
    </Svg>
  );
}

/** Muse's one icon style: gradient tile + white glyph (see memory "one icon style"). */
export function IconTile({ name, size = 30, glyph, tone = 0 }: { name: IconName; size?: number; glyph?: number; tone?: 0 | 1 | 2 }) {
  const { theme } = useTheme();
  const { icon1, icon2, icon3 } = theme.c;
  const order: [string, string, string][] = [[icon1, icon2, icon3], [icon2, icon3, icon1], [icon3, icon1, icon2]];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, overflow: 'hidden' }}>
      <LinearGradient colors={order[tone]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={name} size={glyph ?? Math.round(size * 0.58)} color="#ffffff" strokeWidth={1.9} />
      </LinearGradient>
    </View>
  );
}
