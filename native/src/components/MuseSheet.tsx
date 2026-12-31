import React, { createContext, useContext, useMemo, useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { SheetColors, useTheme } from '@native/theme/ThemeProvider';
import { SkyField } from '@native/features/today/DailyCard';

/** True inside the page's one container: section tabs draw as an underlined row there, not as a bar of their own. */
const InSheet = createContext(false);
export const useInSheet = () => useContext(InSheet);
/** Space between the screen's edge and the container, and inside it. Together they keep the 12pt gutter every section uses. */
export const sheet = { margin: 4, pad: 8, radius: 22 } as const;

/**
 * The Muse canvas (web components/design/MuseCanvas.css) on a phone: Sticky Notes' night sky as the page's one container.
 * The theme's card surface over the page colour, a warm glow in the top right corner (rgba chart4 at .16), the starfield,
 * and the theme's gradient round the edge. It always fills the screen; what's inside scrolls.
 */
export function MuseSheet({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c, [size, setSize] = useState({ w: 0, h: 0 }), id = React.useId().replace(/:/g, '');
  const sky = useMemo(() => size.w > 0 ? (
    <Svg pointerEvents="none" width={size.w} height={size.h} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs><RadialGradient id={`t${id}`} gradientUnits="userSpaceOnUse" cx={size.w * 0.88} cy={0} rx={size.w * 0.7} ry={320} fx={size.w * 0.88} fy={0}><Stop offset="0" stopColor={c.chart4} stopOpacity={0.16} /><Stop offset="1" stopColor={c.chart4} stopOpacity={0} /></RadialGradient></Defs>
      <Rect width={size.w} height={Math.min(size.h, 320)} fill={`url(#t${id})`} />
      <SkyField w={size.w} h={size.h} ink={c.secondary} text={c.text} />
    </Svg>
  ) : null, [size.w, size.h, c, id]);
  return (
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ flex: 1, marginHorizontal: sheet.margin, marginBottom: sheet.margin, borderRadius: sheet.radius, padding: 1 }}>
      <View style={{ flex: 1, borderRadius: sheet.radius - 1, overflow: 'hidden', backgroundColor: c.background }}>
        <View onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((s) => (s.w === width && Math.abs(s.h - height) < 1 ? s : { w: width, h: height })); }} pointerEvents="none" style={{ position: 'absolute', inset: 0, backgroundColor: c.surface }}>{sky}</View>
        <InSheet.Provider value><SheetColors>{children}</SheetColors></InSheet.Provider>
      </View>
    </LinearGradient>
  );
}
