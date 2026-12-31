import React, { createContext, useContext, useMemo, useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg from 'react-native-svg';
import { SheetColors, sheetGround, useTheme } from '@native/theme/ThemeProvider';
import { layout } from '@native/theme/tokens';
import { CardSky, SkyField } from './CardSky';

/** True inside the page's one container: section tabs draw as an underlined row there, not as a bar of their own. */
const InSheet = createContext(false);
export const useInSheet = () => useContext(InSheet);
/** Space between the screen's edge and the container, and inside it. Together they keep the 12pt gutter every section uses. */
export const sheet = { margin: 4, pad: 8, radius: 22 } as const;
/** Cards under a top panel reach the same edges as the panel (Rituals, Routines). */
export const panelBleed = sheet.margin - layout.gutter;

/**
 * The Muse canvas (web components/design/MuseCanvas.css) on a phone: Sticky Notes' night sky as the page's one container.
 * The one container colour (web --sheet-ground), the starfield, no colour of its own, and the theme's gradient round the edge. It always fills the screen; what's inside scrolls.
 */
export function MuseSheet({ children, top = false, plain = !top }: { /** Its cards are plain and lifted (every section but Journal). */ plain?: boolean; children: React.ReactNode; /** A short panel at the head of a page (web `MuseCanvas top`): as tall as what it holds; the page's cards follow it, loose on the sky. */ top?: boolean }) {
  const { theme } = useTheme(), c = theme.c, [size, setSize] = useState({ w: 0, h: 0 });
  const sky = useMemo(() => size.w > 0 ? (
    <Svg pointerEvents="none" width={size.w} height={size.h} style={{ position: 'absolute', left: 0, top: 0 }}>
      <SkyField w={size.w} h={size.h} ink={c.secondary} text={c.text} />
    </Svg>
  ) : null, [size.w, size.h, c]);
  return (
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...(top ? { marginHorizontal: panelBleed } : { flex: 1, marginHorizontal: sheet.margin, marginBottom: sheet.margin }), borderRadius: sheet.radius, padding: 1 }}>
      <View style={{ flex: top ? undefined : 1, borderRadius: sheet.radius - 1, overflow: 'hidden', backgroundColor: c.background }}>
        <View onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((s) => (s.w === width && Math.abs(s.h - height) < 1 ? s : { w: width, h: height })); }} pointerEvents="none" style={{ position: 'absolute', inset: 0, backgroundColor: sheetGround(theme) }}>{plain ? sky : <CardSky />}</View>
        <InSheet.Provider value><SheetColors plain={plain}>{top ? <View style={{ paddingHorizontal: sheet.pad - 1, paddingBottom: 10, gap: 10 }}>{children}</View> : children}</SheetColors></InSheet.Provider>
      </View>
    </LinearGradient>
  );
}
