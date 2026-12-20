import { createContext, useContext } from 'react';
import { buttonSurface, useTheme } from './ThemeProvider';

/** True inside a Card. Card surfaces can differ from the page (Midnight Ballerina: cream cards on night). */
export const InCard = createContext(false);

/** The inks for wherever this component sits: page or card. */
export function useInk() {
  const { theme } = useTheme();
  const inCard = useContext(InCard);
  const c = theme.c;
  // design-language.css uses secondary for kickers; surfaces.css changes it only on Astral's light cards.
  return inCard
    ? { inCard, kicker: theme.id === 'astral' ? c.cardAccent : c.secondary, text: c.cardInk, muted: c.cardMuted, accent: c.cardAccent, icon: c.cardIcon2, chart: [c.cardChart1, c.cardChart2, c.cardChart3], line: withAlpha(c.cardMuted, 0.28), fill: withAlpha(c.cardInk, 0.06) }
    : { inCard, kicker:c.secondary, text: c.text, muted: c.muted, accent: c.link, icon: c.navIcon, chart: [c.chart1, c.chart2, c.chart3], line: c.divider, fill: buttonSurface(theme) };
}

/** #rgb/#rrggbb/rgb()/rgba() → rgba with the given alpha. */
export function withAlpha(color: string, alpha: number): string {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (hex) {
    const h = hex[1]!.length === 3 ? hex[1]!.split('').map((x) => x + x).join('') : hex[1]!;
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }
  const rgb = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  return rgb ? `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${alpha})` : color;
}
