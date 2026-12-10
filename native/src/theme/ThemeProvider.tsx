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
