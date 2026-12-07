import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { generatedThemes, type ThemeColors } from './themes.generated';

export type ThemeId = keyof typeof generatedThemes;
export type MuseTheme = { id: ThemeId; name: string; dark: boolean; c: ThemeColors; cardBorder: readonly string[] };
export const themeList: MuseTheme[] = Object.values(generatedThemes).map(toTheme);
function toTheme(t: (typeof generatedThemes)[ThemeId]): MuseTheme {
  return { id: t.id as ThemeId, name: t.name, dark: t.mode === 'dark', c: t.colors as ThemeColors, cardBorder: t.cardBorder };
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
/** Shorthand for the active colors. */
export const useColors = () => useContext(ThemeContext).theme.c;
