import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Text } from './Text';
import { IconTile } from './Icon';
import { navArt } from '@/lib/design/nav-glyphs';
import type { MuseTone } from '@native/theme/mark';
import { LinearGradient } from 'expo-linear-gradient';
import { tap } from './Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { mixColor } from './MusePrimitives';
import { useEqualTabs } from './useEqualTabs';
import { fonts } from '@native/theme/tokens';

/**
 * A module's section nav as Muse Web draws it on a phone (MuseSectionNav / muse-books-tabs): one glass pill bar,
 * each section a gradient icon tile + label, the current one outlined in the selected border over the theme's
 * selection gradient with a short gradient underline. Scrolls sideways when it doesn't fit, as the web does <600px.
 */
export function ModuleNav<T extends string>({ value, tabs, onChange, ns, ids, fill: forceFill }: { value: T; tabs: readonly { id: T; label: string; icon: string }[]; onChange: (id: T) => void; /** lib/design/nav-glyphs namespace, e.g. 'books' */ ns?: string; /** native tab id → web nav id where they differ */ ids?: Partial<Record<T, string>>; /** Equal-width sections when a short bar fits on iPhone. */ fill?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const fit = useEqualTabs(tabs, 50, 6, 12);
  const fill = forceFill ?? fit.equal;
  // design-language.css rail: 1px glass border, radius 20, 6px padding, 6px gap. Below 600px the rail itself scrolls, so the
  // tabs (and the current tab's ring and glow) are clipped by the rail's rounded inner edge, never drawn over it.
  return (
    <View onLayout={fit.onLayout} style={{ borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: withAlpha(c.surface, theme.dark ? 0.72 : 0.82) }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ borderRadius: 19, overflow: 'hidden' }} contentContainerStyle={{ padding: 6, gap: 6, flexGrow: fill ? 1 : undefined }} accessibilityRole="tablist">
        {tabs.map((t, i) => {
          const on = t.id === value;
          const art = ns ? navArt(ns, ids?.[t.id] ?? t.id) : null;
          const tone = (art?.tone ?? (i % 8) + 1) as MuseTone;
          // NavMark navInk: the tab's own ink is chart-<tone>, its second ink chart-<tone+1>.
          const chart = c as unknown as Record<string, string>, ink = chart[`chart${tone}`] ?? c.primary, inkB = chart[`chart${(tone % 8) + 1}`] ?? c.secondary;
          return (
            <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (!on) { tap(); onChange(t.id); } }}
              style={({ pressed }) => ({ minHeight: 42, flex: fill ? 1 : undefined, flexDirection: 'row', alignItems: 'center', justifyContent: fill ? 'center' : undefined, gap: 9, paddingTop: 5, paddingBottom: 5, paddingLeft: 5, paddingRight: fill ? 5 : 14,
                borderRadius: 14, borderWidth: 1, borderColor: on ? mixColor(ink, 0.7) : 'transparent', opacity: pressed ? 0.7 : 1,
                ...(on ? { boxShadow: `0 10px 22px -14px ${ink}, 0 0 0 1px ${mixColor(ink, 0.35)}` } : null) })}>
              {on ? <NavWash id={t.id} ink={ink} inkB={inkB} base={mixColor(c.surfaceControl, 0.9)} /> : null}
              <IconTile name={art?.icon ?? t.icon} size={30} tone={tone} />
              <Text onLayout={fit.labelLayout(t)} style={{ fontFamily: fonts.uiMedium, fontSize: 13.76, color: c.text }}>{t.label}</Text>
              {on ? (
                <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 2, alignItems: 'center' }}>
                  <LinearGradient colors={[ink, inkB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 28, height: 3, borderRadius: 3, boxShadow: `0 0 8px ${ink}` }} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** The current tab's background (design-language.css): radial-gradient(120% 140% at 0 0, ink 28%, transparent 65%),
 * radial-gradient(100% 120% at 100% 100%, ink-b 18%, transparent 65%) over the control surface at 90%. Drawn at the pill's
 * measured size with rounded rects (radius 14 less the 1px border), so the colour reaches both ends and the corners stay round
 * without relying on clipping. */
function NavWash({ id, ink, inkB, base }: { id: string; ink: string; inkB: string; base: string }) {
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  const { w, h } = box, r = 13;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (Math.abs(width - w) > 0.5 || Math.abs(height - h) > 0.5) setBox({ w: width, h: height }); }}>
      {w ? (
        <Svg width={w} height={h}>
          <Defs>
            <RadialGradient id={`na${id}`} gradientUnits="userSpaceOnUse" cx={0} cy={0} fx={0} fy={0} r={w * 1.2} rx={w * 1.2} ry={h * 1.4}><Stop offset="0" stopColor={ink} stopOpacity={0.28} /><Stop offset="0.65" stopColor={ink} stopOpacity={0} /></RadialGradient>
            <RadialGradient id={`nb${id}`} gradientUnits="userSpaceOnUse" cx={w} cy={h} fx={w} fy={h} r={w} rx={w} ry={h * 1.2}><Stop offset="0" stopColor={inkB} stopOpacity={0.18} /><Stop offset="0.65" stopColor={inkB} stopOpacity={0} /></RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} rx={r} ry={r} fill={base} />
          <Rect x={0} y={0} width={w} height={h} rx={r} ry={r} fill={`url(#na${id})`} />
          <Rect x={0} y={0} width={w} height={h} rx={r} ry={r} fill={`url(#nb${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}
