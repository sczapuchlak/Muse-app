import type { AccentColor, CustomGradient } from '@/lib/appearance-values';
import type { MuseTheme } from './ThemeProvider';

/** Native twin of the web's accentCss(): presets follow the theme, custom hex stays as chosen. */
export function accentColor(theme: MuseTheme, value: AccentColor | string | undefined | null, inCard = false): string {
  if (!value) return inCard ? theme.c.cardIcon2 : theme.c.primary;
  if (/^#[\da-f]{6}$/i.test(value)) return value;
  const c = theme.c;
  if (inCard) return ({ primary: c.cardIcon3, secondary: c.cardIcon2, pop: c.cardIcon1, warm: c.cardChart3, info: c.cardChart2 } as Record<string, string>)[value] ?? c.cardIcon2;
  return ({ primary: c.primary, secondary: c.secondary, pop: c.pop, warm: c.warm, info: c.info } as Record<string, string>)[value] ?? c.primary;
}
export function gradientColors(theme: MuseTheme, g: CustomGradient | string | undefined): [string, string, ...string[]] {
  const c = theme.c;
  if (g && typeof g === 'object') return g.colors.filter(Boolean) as [string, string, ...string[]];
  if (g === 'secondary-pop') return [c.icon2, c.icon3];
  if (g === 'pop-primary') return [c.icon3, c.icon1];
  return [c.icon1, c.icon2];
}
