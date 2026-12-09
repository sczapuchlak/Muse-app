import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Text } from './Text';
import { IconTile } from './Icon';
import { navArt } from '@/lib/design/nav-glyphs';
import type { MuseTone } from '@native/theme/mark';
import { AuraLine } from './Surfaces';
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
  const fit = useEqualTabs(tabs, 38, 0, 8);
  const fill = forceFill ?? fit.equal;
  return (
    <View onLayout={fit.onLayout} style={{ borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: withAlpha(c.surface, theme.dark ? 0.72 : 0.82), padding: 3 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: fill ? 0 : 4, flexGrow: fill ? 1 : undefined }} accessibilityRole="tablist">
        {tabs.map((t, i) => {
          const on = t.id === value;
          const art = ns ? navArt(ns, ids?.[t.id] ?? t.id) : null;
          const tone = (art?.tone ?? (i % 8) + 1) as MuseTone;
          // NavMark navInk: the tab's own ink is chart-<tone>, its second ink chart-<tone+1>.
          const chart = c as unknown as Record<string, string>, ink = chart[`chart${tone}`] ?? c.primary, inkB = chart[`chart${(tone % 8) + 1}`] ?? c.secondary;
          const inner = (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: fill ? 'center' : undefined, gap: fill ? 4 : 8, paddingLeft: fill ? 1.5 : 6, paddingRight: fill ? 1.5 : 10, paddingVertical: 4 }}>
              <IconTile name={art?.icon ?? t.icon} size={28} tone={tone} />
              <View style={{ alignItems: 'center', gap: 3 }}>
                <Text onLayout={fit.labelLayout(t)} style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 14.5, color: on ? c.text : withAlpha(c.text, 0.82) }}>{t.label}</Text>
                <View style={{ height: 2 }}>{on ? <AuraLine width={26} height={2.5} /> : null}</View>
              </View>
            </View>
          );
          return (
            <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (!on) { tap(); onChange(t.id); } }}
              style={({ pressed }) => ({ minHeight: 44, flex: fill ? 1 : undefined, justifyContent: 'center', borderRadius: 18, borderWidth: 1.5, borderColor: on ? mixColor(ink, 0.7) : 'transparent', opacity: pressed ? 0.7 : 1,
                ...(on ? { boxShadow: `0 10px 22px -14px ${ink}, 0 0 0 1px ${mixColor(ink, 0.35)}` } : null) })}>
              {/* design-language.css current tab: two radial washes in the tab's inks (28% from the top-left corner,
                  18% of the second ink from the bottom-right, both fading by 65%) over the control surface. */}
              {on ? (
                <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 16.5, overflow: 'hidden', backgroundColor: mixColor(c.surfaceControl, 0.9) }}>
                  {/* r is the browser's radius (SVG has no rx/ry there); iOS uses rx/ry. */}
                  <NavWash id={t.id} ink={ink} inkB={inkB} />
                </View>
              ) : null}
              {inner}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** The current tab's two radial washes, drawn at the pill's measured size: an SVG sized "100%" can lay out before the pill
 * on iPhone and leave the colour short of the pill's far end. */
function NavWash({ id, ink, inkB }: { id: string; ink: string; inkB: string }) {
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {box.w ? (
        <Svg width={box.w} height={box.h}>
          <Defs>
            <RadialGradient id={`na${id}`} cx={0} cy={0} fx={0} fy={0} r={box.w * 1.2} rx={box.w * 1.2} ry={box.h * 1.4} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={ink} stopOpacity={0.28} /><Stop offset="0.65" stopColor={ink} stopOpacity={0} /></RadialGradient>
            <RadialGradient id={`nb${id}`} cx={box.w} cy={box.h} fx={box.w} fy={box.h} r={box.w} rx={box.w} ry={box.h * 1.2} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={inkB} stopOpacity={0.18} /><Stop offset="0.65" stopColor={inkB} stopOpacity={0} /></RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={box.w} height={box.h} fill={`url(#na${id})`} /><Rect x={0} y={0} width={box.w} height={box.h} fill={`url(#nb${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}
