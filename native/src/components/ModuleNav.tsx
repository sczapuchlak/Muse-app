import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from './Text';
import { IconTile } from './Icon';
import { navArt } from '@/lib/design/nav-glyphs';
import type { MuseTone } from '@native/theme/mark';
import { AuraLine } from './Surfaces';
import { tap } from './Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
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
          const inner = (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: fill ? 'center' : undefined, gap: fill ? 4 : 8, paddingLeft: fill ? 1.5 : 6, paddingRight: fill ? 1.5 : 10, paddingVertical: 4 }}>
              {(() => { const art = ns ? navArt(ns, ids?.[t.id] ?? t.id) : null; return <IconTile name={art?.icon ?? t.icon} size={28} tone={(art?.tone ?? (i % 8) + 1) as MuseTone} />; })()}
              <View style={{ alignItems: 'center', gap: 3 }}>
                <Text onLayout={fit.labelLayout(t)} style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 14.5, color: on ? c.text : withAlpha(c.text, 0.82) }}>{t.label}</Text>
                <View style={{ height: 2 }}>{on ? <AuraLine width={26} height={2.5} /> : null}</View>
              </View>
            </View>
          );
          return (
            <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { if (!on) { tap(); onChange(t.id); } }}
              style={({ pressed }) => ({ minHeight: 44, flex: fill ? 1 : undefined, justifyContent: 'center', borderRadius: 18, borderWidth: 1.5, borderColor: on ? c.selectedBorder : 'transparent', overflow: 'hidden', opacity: pressed ? 0.7 : 1 })}>
              {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end}>{inner}</LinearGradient> : inner}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
