import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from './Text';
import { Icon, IconTile } from './Icon';
import { useInSheet } from './MuseSheet';
import { navArt } from '@/lib/design/nav-glyphs';
import type { MuseTone } from '@native/theme/mark';
import { CssGradient } from './CssGradient';
import { mixColor } from './MusePrimitives';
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
export function ModuleNav<T extends string>({ value, tabs, onChange, ns, ids, fill: forceFill, trailing }: { value: T; tabs: readonly { id: T; label: string; icon: string }[]; onChange: (id: T) => void; /** lib/design/nav-glyphs namespace, e.g. 'books' */ ns?: string; /** native tab id → web nav id where they differ */ ids?: Partial<Record<T, string>>; /** Controls on the tabs' own line, above the hairline (Journal). The tabs tighten to leave them room. */ trailing?: React.ReactNode; /** Equal-width sections when a short bar fits on iPhone. */ fill?: boolean }) {
  const { theme } = useTheme(), tight = !!trailing, bare = useWindowDimensions().width < 375 && tight;
  const c = theme.c, text = theme.id === 'astral' ? c.cardInk : c.text;
  const fit = useEqualTabs(tabs, 38, 0, 8);
  const fill = forceFill ?? fit.equal;
  // A row wider than the phone brings its current tab into view, as the web's nav does.
  const row = useRef<React.ComponentRef<typeof ScrollView>>(null), spots = useRef<Record<string, { x: number; w: number }>>({}), wide = useRef(0), [ready, setReady] = useState(0);
  useEffect(() => {
    const at = spots.current[value]; if (!at || !wide.current || fill) return;
    row.current?.scrollTo({ x: Math.max(0, at.x - (wide.current - at.w) / 2), animated: false });
  }, [value, ready, fill]);
  // On the page's container: plain names with a coloured glyph, one hairline, and a short light under the open one.
  if (useInSheet()) return (
    <View style={{ borderBottomWidth: 1, borderColor: mixColor(text, 0.13), flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <ScrollView style={{ flex: 1 }} ref={row} onLayout={(e) => { wide.current = e.nativeEvent.layout.width; setReady((n) => n + 1); }} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: tight ? 0 : 4 }} accessibilityRole="tablist">
        {tabs.map((t, i) => {
          const on = t.id === value, art = ns ? navArt(ns, ids?.[t.id] ?? t.id) : null, tone = art?.tone ?? (i % 8) + 1, ink = (c as unknown as Record<string, string>)[`chart${tone}`]!;
          return (
            <Pressable key={t.id} onLayout={(e) => { const { x, width } = e.nativeEvent.layout; spots.current[t.id] = { x, w: width }; if (t.id === value) setReady((n) => n + 1); }} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} aria-selected={on} onPress={() => { if (!on) { tap(); onChange(t.id); } }}
              style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: tight ? 4 : 7, paddingHorizontal: tight ? 4 : 9, paddingBottom: 3, opacity: pressed ? 0.7 : 1 })}>
              {bare ? null : <Icon name={(art?.icon ?? t.icon) as never} glyph size={tight ? 15 : 19} color={ink} />}
              <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: tight ? 13.1 : 14.7, color: on ? text : c.muted }}>{t.label}</Text>
              {on ? <LinearGradient colors={[c.primary, c.pop ?? c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: tight ? 4 : 9, right: tight ? 4 : 9, bottom: 0, height: 3, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      {trailing}
    </View>
  );
  return (
    <View onLayout={fit.onLayout} style={{ borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: 3 }}>
      <CssGradient css={`linear-gradient(180deg,${mixColor(text,.05)},transparent),${c.surface}`} style={{position:'absolute',inset:0,borderRadius:21}} />
      <ScrollView ref={row} onLayout={(e) => { wide.current = e.nativeEvent.layout.width; setReady((n) => n + 1); }} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: fill ? 0 : 4, flexGrow: fill ? 1 : undefined }} accessibilityRole="tablist">
        {(() => { const tab = (t: (typeof tabs)[number], i: number) => {
          const on = t.id === value, art = ns ? navArt(ns, ids?.[t.id] ?? t.id) : null, tone = art?.tone ?? (i % 8) + 1, chart = (n:number)=>(c as unknown as Record<string,string>)[`chart${n}`], a=chart(tone), b=chart(tone%8+1);
          const inner = (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: fill ? 'center' : undefined, gap: fill ? 4 : 8, paddingLeft: fill ? 1.5 : 6, paddingRight: fill ? 1.5 : 10, paddingVertical: 4 }}>
              <IconTile name={art?.icon ?? t.icon} size={28} tone={tone as MuseTone} />
              <View style={{ position:'relative', alignItems: 'center', paddingBottom:6, paddingTop:1 }}>
                <Text onLayout={fit.labelLayout(t)} style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 14.5, color: on ? text : withAlpha(text, 0.82) }}>{t.label}</Text>
                {on ? <LinearGradient colors={[a,b]} start={{x:0,y:0}} end={{x:1,y:0}} style={{position:'absolute',left:'50%',marginLeft:-14,bottom:0,width:28,height:3,borderRadius:3,boxShadow:`0px 0px 8px ${a}`}} /> : null}
              </View>
            </View>
          );
          return (
            <Pressable key={t.id} onLayout={(e) => { const { x, width } = e.nativeEvent.layout; spots.current[t.id] = { x, w: width }; if (t.id === value) setReady((n) => n + 1); }} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} aria-selected={on} onPress={() => { if (!on) { tap(); onChange(t.id); } }}
              style={({ pressed }) => ({ minHeight: 44, flex: fill ? 1 : undefined, justifyContent: 'center', borderRadius: 18, borderWidth: 1.5, borderColor: on ? mixColor(a,.7) : 'transparent', boxShadow:on?`0px 10px 22px -14px ${a}, 0px 0px 0px 1px ${mixColor(a,.35)}`:undefined, overflow: 'hidden', opacity: pressed ? 0.7 : 1 })}>
              {on ? <CssGradient css={`radial-gradient(120% 140% at 0% 0%,${mixColor(a,.28)},transparent 65%),radial-gradient(100% 120% at 100% 100%,${mixColor(b,.18)},transparent 65%),${mixColor(c.surfaceControl,.9)}`} style={{position:'absolute',inset:0,borderRadius:16.5}} /> : null}{inner}
            </Pressable>
          );
        };
        return tabs.map(tab);
        })()}
      </ScrollView>
    </View>
  );
}
