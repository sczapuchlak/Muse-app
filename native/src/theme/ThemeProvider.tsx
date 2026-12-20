import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { generatedThemes, type ThemeColors } from './themes.generated';
import { linearSpec } from '@native/components/CssGradient';

export type ThemeId = keyof typeof generatedThemes;
export type MuseTheme = { id: ThemeId; name: string; subtitle: string; preview: string; dark: boolean; c: ThemeColors; cardBorder: readonly string[]; atmosphere: (typeof generatedThemes)[ThemeId]['atmosphere']; border: NonNullable<ReturnType<typeof linearSpec>>; selected: ReturnType<typeof linearSpec>; navigation: ReturnType<typeof linearSpec> };
export const themeList: MuseTheme[] = Object.values(generatedThemes).map(toTheme);
function toTheme(t: (typeof generatedThemes)[ThemeId]): MuseTheme {
  const border = linearSpec(t.cardBorderCss) ?? { colors: [...t.cardBorder] as [string, string, ...string[]], locations: t.cardBorder.map((_, i) => i / Math.max(1, t.cardBorder.length - 1)) as [number, number, ...number[]], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
  return { id: t.id as ThemeId, name: t.name, subtitle: t.subtitle, preview: t.preview, selected: linearSpec(t.selectedCss), navigation: linearSpec(t.navigationCss), dark: t.mode === 'dark', c: t.colors as ThemeColors, cardBorder: t.cardBorder, atmosphere: t.atmosphere, border };
}
/** Same storage key as Muse Web's localStorage ("muse.theme"); the choice is per device on both. */
export const THEME_KEY = 'muse.theme';
const DEFAULT: ThemeId = 'iridescent';

type Ctx = { theme: MuseTheme; setTheme: (id: ThemeId) => void; ready: boolean };
const ThemeContext = createContext<Ctx>({ theme: toTheme(generatedThemes[DEFAULT]), setTheme: () => {}, ready: false });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [id, setId] = useState<ThemeId>(DEFAULT);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((v) => { if (v && v in generatedThemes) setId(v as ThemeId); })
      .finally(() => setReady(true));
  }, []);
  const value = useMemo<Ctx>(() => ({
    theme: toTheme(generatedThemes[id]),
    ready,
    setTheme: (next) => { setId(next); void AsyncStorage.setItem(THEME_KEY, next); },
  }), [id, ready]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
/** lib/theme-override useThemeOverride: a subtree (a profile, a friend's page) shown in another theme; the app's own theme is untouched. */
export function ThemeScope({ id, children }: { id: string | null | undefined; children: React.ReactNode }) {
  const outer = useContext(ThemeContext);
  const value = useMemo<Ctx>(() => (id && id in generatedThemes ? { ...outer, theme: toTheme(generatedThemes[id as ThemeId]) } : outer), [id, outer]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
/** Shorthand for the active colors. */
export const useColors = () => useContext(ThemeContext).theme.c;

/** #rrggbb + alpha → rgba (local copy; ink.ts imports this file). */
const alpha = (hex: string, a: number) => { const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return hex; const n = parseInt(m[1]!, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
/**
 * app/surfaces.css (#12 Midnight Ballerina / Astral): every card, panel, sheet, modal, drawer, popover and the
 * navigation is a light cream surface on the night sky, so inside them --foreground becomes the card ink and the
 * muted, link, chart, icon, divider and control colours switch to their card versions. Other themes are unchanged.
 */
export function cardColors(theme: MuseTheme): MuseTheme {
  if (theme.id !== 'astral') return theme;
  const c = theme.c, ink = c.cardInk;
  return { ...theme, dark: false, c: { ...c,
    text: ink, muted: c.cardMuted, background: '#f6efe2', selectedText: ink, navText: c.cardAccent, navIcon: c.cardAccent, link: c.cardAccent, info: c.cardAccent, focus: c.cardAccent, selectedBorder: c.cardAccent,
    inkPrimary: c.cardAccent, inkSecondary: c.cardAccent, inkPop: c.cardAccent, urgency: c.cardAccent,
    chart1: c.cardChart1, chart2: c.cardChart2, chart3: c.cardChart3, chart4: c.cardChart4, chart5: c.cardChart5, chart6: c.cardChart6, chart7: c.cardChart7, chart8: c.cardChart8,
    icon1: c.cardIcon1, icon2: c.cardIcon2, icon3: c.cardIcon3,
    surfaceSubtle: 'rgba(255,255,255,0.32)', surfaceControl: 'rgba(255,255,255,0.58)',
    divider: alpha(ink, 0.15), border: alpha(ink, 0.2),
  } };
}
/** Wrap a card-like surface's contents so they read with Astral's card colours (a no-op in every other theme). */
export function CardColors({ children }: { children: React.ReactNode }) {
  const outer = useContext(ThemeContext);
  const value = useMemo<Ctx>(() => { const t = cardColors(outer.theme); return t === outer.theme ? outer : { ...outer, theme: t }; }, [outer]);
  return value === outer ? <>{children}</> : <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
