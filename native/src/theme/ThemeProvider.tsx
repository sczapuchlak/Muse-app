import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultDarkTheme, defaultTheme, shownThemes } from '@/lib/themes';
import { generatedThemes, type ThemeColors } from './themes.generated';
import { linearSpec } from '@native/components/CssGradient';

export type ThemeId = keyof typeof generatedThemes;
export type MuseTheme = { /** Astral only: the page's own light inks for text sitting directly on the night sky (SkyColors). */ sky?: MuseTheme; id: ThemeId; name: string; subtitle: string; preview: string; dark: boolean; c: ThemeColors; cardBorder: readonly string[]; atmosphere: (typeof generatedThemes)[ThemeId]['atmosphere']; border: NonNullable<ReturnType<typeof linearSpec>>; selected: ReturnType<typeof linearSpec>; navigation: ReturnType<typeof linearSpec> };
/** The themes to choose from, in the web's order. Hidden ones aren't offered, but anyone wearing one keeps it. */
export const themeList: MuseTheme[] = shownThemes.map((t) => toTheme(generatedThemes[t.id as ThemeId]));
/**
 * Astral (Midnight Ballerina): every card, panel, sheet, field and bar is a light cream surface (surfaces.css #12), so
 * its default inks are the card inks and only text set directly on the night sky asks for the page's light inks
 * (SkyColors: page headers, date strips and labels between cards). The sky background itself is unchanged.
 */
function toTheme(t: (typeof generatedThemes)[ThemeId]): MuseTheme {
  const base = solidControls(baseTheme(t));
  if (base.id !== 'astral') return base;
  const card = cardColors(base);
  // On the sky, Production's canvas controls are midnight glass (surfaces.css #12) — here painted solid.
  const sky = { ...base, c: { ...base.c, surfaceControl: over('rgba(18,32,74,0.52)', base.c.background) } };
  return { ...base, sky, c: { ...card.c, background: base.c.background } };
}
function baseTheme(t: (typeof generatedThemes)[ThemeId]): MuseTheme {
  const border = linearSpec(t.cardBorderCss) ?? { colors: [...t.cardBorder] as [string, string, ...string[]], locations: t.cardBorder.map((_, i) => i / Math.max(1, t.cardBorder.length - 1)) as [number, number, ...number[]], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
  return { id: t.id as ThemeId, name: t.name, subtitle: t.subtitle, preview: t.preview, selected: linearSpec(t.selectedCss), navigation: linearSpec(t.navigationCss), dark: t.mode === 'dark', c: t.colors as ThemeColors, cardBorder: t.cardBorder, atmosphere: t.atmosphere, border };
}
/** Same storage key as Muse Web's localStorage ("muse.theme"); the choice is per device on both. */
export const THEME_KEY = 'muse.theme';
/** For anyone who hasn't chosen: the device's own light or dark (web lib/theme-preference.ts). Never saved. */
const deviceTheme = (scheme: string | null | undefined): ThemeId => (scheme === 'dark' ? defaultDarkTheme.id : defaultTheme.id) as ThemeId;

type Ctx = { theme: MuseTheme; setTheme: (id: ThemeId) => void; ready: boolean; /** this device has a saved theme */ saved?: boolean };
const ThemeContext = createContext<Ctx>({ theme: toTheme(generatedThemes[deviceTheme(null)]), setTheme: () => {}, ready: false });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [chosen, setId] = useState<ThemeId | null>(null), device = deviceTheme(useColorScheme()), id = chosen ?? device;
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((v) => { if (v && v in generatedThemes) { setId(v as ThemeId); setSaved(true); } })
      .finally(() => setReady(true));
  }, []);
  const value = useMemo<Ctx>(() => ({
    theme: toTheme(generatedThemes[id]),
    ready,
    saved,
    setTheme: (next) => { setId(next); setSaved(true); void AsyncStorage.setItem(THEME_KEY, next); },
  }), [id, ready, saved]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);

/** lib/auth/login-appearance.ts: sign-in uses this device's saved theme, else Disco Damage. It never saves a choice. */
export const LOGIN_FALLBACK_THEME: ThemeId = 'disco-damage';
export function LoginTheme({ children }: { children: React.ReactNode }) {
  const ctx = useContext(ThemeContext);
  const value = useMemo<Ctx>(() => (ctx.saved ? ctx : { ...ctx, theme: toTheme(generatedThemes[LOGIN_FALLBACK_THEME]) }), [ctx]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
/** lib/theme-override useThemeOverride: a subtree (a profile, a friend's page) shown in another theme; the app's own theme is untouched. */
export function ThemeScope({ id, children }: { id: string | null | undefined; children: React.ReactNode }) {
  const outer = useContext(ThemeContext);
  const value = useMemo<Ctx>(() => (id && id in generatedThemes ? { ...outer, theme: toTheme(generatedThemes[id as ThemeId]) } : outer), [id, outer]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
/** Shorthand for the active colors. */
export const useColors = () => useContext(ThemeContext).theme.c;

/** #rrggbb + alpha → rgba (local copy; ink.ts imports this file). */
/** Parse #rgb/#rrggbb/rgb()/rgba() to [r,g,b,a]. */
function rgba(v: string): [number, number, number, number] | null {
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
  if (h) { const x = h[1]!.length === 3 ? h[1]!.split('').map((d) => d + d).join('') : h[1]!; const n = parseInt(x, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; }
  const m = /^rgba?\(([^)]+)\)$/i.exec(v.trim()); if (!m) return null;
  const p = m[1]!.split(',').map((x) => parseFloat(x)); return p.length >= 3 && p.every((x) => !Number.isNaN(x)) ? [p[0]!, p[1]!, p[2]!, p[3] ?? 1] : null;
}
/** `top` painted over `under`, as one opaque colour. */
function over(top: string, under: string) {
  const a = rgba(top), b = rgba(under); if (!a || !b) return top;
  const k = (i: number) => Math.round(a[i]! * a[3] + b[i]! * (1 - a[3]));
  return `rgb(${k(0)},${k(1)},${k(2)})`;
}
/**
 * Her Dec 20 rule: no see-through dropdowns, buttons or menus — they're hard to read over the sky. Controls and
 * floating panels keep the exact colour they show on a card, painted solid (card surface over the page colour), so
 * nothing behind them shows through. (Production's phone popovers are already backed solid by the page colour.)
 */
/** A button's resting fill (.muse-button's --surface-subtle), painted solid so the sky never shows through. */
export function buttonSurface(theme: MuseTheme) { const c = theme.c; return over(c.surfaceSubtle, over(c.surface, c.background)); }
function solidControls(theme: MuseTheme): MuseTheme {
  const c = theme.c, card = over(c.surface, c.background);
  return { ...theme, c: { ...c, surfaceControl: over(c.surfaceControl, card), surfaceRaised: over(c.surfaceRaised, c.background) } };
}
function alpha(hex: string, a: number) { const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return hex; const n = parseInt(m[1]!, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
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
    surfaceSubtle: 'rgba(255,255,255,0.32)', surfaceControl: over('rgba(255,255,255,0.58)', '#f6efe2'),
    divider: alpha(ink, 0.15), border: alpha(ink, 0.2),
  } };
}
/** Wrap a card-like surface's contents so they read with Astral's card colours (a no-op in every other theme). */
export function SkyColors({ children }: { children: React.ReactNode }) {
  const outer = useContext(ThemeContext);
  const value = useMemo<Ctx>(() => (outer.theme.sky ? { ...outer, theme: outer.theme.sky } : outer), [outer]);
  return value === outer ? <>{children}</> : <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
/** Inside the page's container nothing sits on the sky any more, so Astral's light page inks step aside. */
export function SheetColors({ children }: { children: React.ReactNode }) {
  const outer = useContext(ThemeContext);
  const value = useMemo<Ctx>(() => (outer.theme.sky ? { ...outer, theme: { ...outer.theme, sky: undefined } } : outer), [outer]);
  return value === outer ? <>{children}</> : <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
/** The page's light inks (Astral) for a component that paints directly on the sky; the theme itself elsewhere. */
export const skyTheme = (theme: MuseTheme) => theme.sky ?? theme;
export function CardColors({ children }: { children: React.ReactNode }) {
  const outer = useContext(ThemeContext);
  const value = useMemo<Ctx>(() => { const t = cardColors(outer.theme); return t === outer.theme ? outer : { ...outer, theme: t }; }, [outer]);
  return value === outer ? <>{children}</> : <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
