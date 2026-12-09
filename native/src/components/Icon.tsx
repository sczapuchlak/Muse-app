import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient as SvgGradient, Path, Polyline, Rect, Stop } from 'react-native-svg';
import { glyphShapes, iconShapes } from './icons.generated';
import { markColors, MARK_END, MARK_LOCATIONS, MARK_START, type MuseTone } from '@native/theme/mark';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk } from '@native/theme/ink';

export type IconName = keyof typeof iconShapes | string;
const tags = { path: Path, circle: Circle, rect: Rect, line: Line, ellipse: Ellipse, polyline: Polyline } as const;
const camel = (k: string) => k.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());

/** The same glyphs as Muse Web's MuseIcon (generated from it). Plain stroke, currentColor-style. */
/** `prismatic` = the web's PrismaticSvg: the glyph stroked with the theme's three-color icon gradient. */
export function Icon({ name, size = 20, color, strokeWidth = 1.6, fill, prismatic, glyph }: { name: IconName; size?: number; color?: string; strokeWidth?: number; fill?: string; prismatic?: boolean; /** prefer the MuseGlyph section glyph, as MuseMark does */ glyph?: boolean }) {
  const ink = useInk();
  const { theme } = useTheme();
  const gid = React.useId().replace(/[^a-z0-9]/gi, '');
  // Her call (Dec 9): one settings icon everywhere, the gear (Production mixes a gear and a sliders glyph).
  if (name === 'settings') name = 'gear' as IconName;
  const fromGlyph = !!glyph && !!glyphShapes[name];
  const shapes = (fromGlyph ? glyphShapes[name] : iconShapes[name] ?? glyphShapes[name]) ?? iconShapes.sparkle ?? [];
  const stroke = prismatic ? `url(#p${gid})` : color ?? ink.icon;
  const [a, b, c] = ink.inCard ? [theme.c.cardIcon1, theme.c.cardIcon2, theme.c.cardIcon3] : [theme.c.icon1, theme.c.icon2, theme.c.icon3];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {prismatic ? <Defs><SvgGradient id={`p${gid}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="0.5" stopColor={b} /><Stop offset="1" stopColor={c} /></SvgGradient></Defs> : null}
      {shapes.map(({ tag, ...attrs }, i) => {
        const Shape = tags[tag] as React.ComponentType<Record<string, unknown>>;
        const props: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(attrs)) props[camel(k)] = v;
        if (!fromGlyph && iconShapes[name] && (name === 'sparkle' || name === 'favorite')) props.fill = fill ?? stroke;
        return <Shape key={i} {...props} />;
      })}
    </Svg>
  );
}

/** Muse's one icon style: gradient tile + white glyph (see memory "one icon style"). */
/** `pair` overrides the tone's two inks, as a page's --mark-a/--mark-b do (e.g. a ritual group's own gradient). */
export function IconTile({ name, size = 30, glyph, tone = 1, pair }: { name: IconName; size?: number; glyph?: number; tone?: MuseTone; pair?: readonly [string, string] }) {
  const { theme } = useTheme();
  const ink = useInk();
  const chart = theme.c as unknown as Record<string, string>;
  const palette = ink.inCard && theme.id==='astral' ? 'cardChart' : 'chart';
  const colors = markColors(pair?.[0] ?? chart[`${palette}${tone}`] ?? theme.c.icon1, pair?.[1] ?? chart[`${palette}${(tone % 8) + 1}`] ?? theme.c.icon2);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, shadowColor: colors[1], shadowOpacity: 0.75, shadowRadius: 6, shadowOffset: { width: 0, height: 4 } }}>
      <LinearGradient colors={colors} locations={MARK_LOCATIONS} start={MARK_START} end={MARK_END} style={{ flex: 1, borderRadius: size * 0.32, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {/* The top highlight sits inside: a top-only border on iOS drops the rounded clip and shows square corners. */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: size * 0.22, right: size * 0.22, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.4)' }} />
        <Icon name={name} glyph size={glyph ?? Math.round(size * 0.55)} color="#ffffff" strokeWidth={2} />
      </LinearGradient>
    </View>
  );
}
