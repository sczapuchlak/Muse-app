// Generates src/theme/themes.generated.ts from the web's app/themes.css (the one source of theme
// tokens) and lib/themes.ts (names). Run after any themes.css edit: `npm run themes`.
// Only plain colors are carried; gradients are rebuilt natively from the same color stops.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const css = readFileSync(join(repo, 'app/themes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const registry = readFileSync(join(repo, 'lib/themes.ts'), 'utf8');

/** Top-level rules whose selector is exactly the theme root (the first also covers :root). */
function themeBlocks() {
  const blocks = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const selector = css.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (depth && j < css.length) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
    const body = css.slice(open + 1, j - 1);
    const ids = selector.split(',').map((s) => s.trim().match(/^:root\[data-theme="([^"]+)"\]$/)?.[1] ?? (s.trim() === ':root' ? ':root' : null));
    if (ids.length && ids.every(Boolean)) blocks.push({ ids, body });
    i = j;
  }
  return blocks;
}

function declarations(body) {
  const out = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const raw = {};
for (const { ids, body } of themeBlocks()) for (const id of ids) raw[id] = { ...(raw[id] ?? {}), ...declarations(body) };
const base = { ...(raw[':root'] ?? {}), ...(raw.iridescent ?? {}) };

function resolve(vars, value, depth = 0) {
  if (depth > 12 || value == null) return value;
  return value.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)/g, (_, name, fallback) => resolve(vars, vars[name] ?? fallback ?? '', depth + 1));
}
const isColor = (v) => /^(#[0-9a-f]{3,8}|rgba?\([^()]*\)|hsla?\([^()]*\)|transparent|white|black)$/i.test(v);

/** Native token → ordered CSS variable candidates (first plain color wins). */
const MAP = {
  background: ['--background'], text: ['--foreground'], muted: ['--text-muted'],
  primary: ['--accent-primary'], secondary: ['--accent-secondary'], pop: ['--accent-pop'], warm: ['--accent-warm', '--accent-pop'],
  action: ['--interactive-primary', '--action-fill'], onAccent: ['--on-accent'],
  surface: ['--frosted-glass-background', '--glass-background'], surfaceRaised: ['--frosted-floating-background', '--floating-background'],
  surfaceControl: ['--frosted-surface-control', '--surface-control'], surfaceSubtle: ['--frosted-surface-subtle', '--surface-subtle'],
  border: ['--glass-border'], edge: ['--glass-edge'], divider: ['--divider'],
  atmosphere1: ['--atmosphere-aqua'], atmosphere2: ['--atmosphere-lavender'], atmosphere3: ['--atmosphere-blush'], atmosphere4: ['--atmosphere-blue-violet'],
  haze1: ['--haze-primary'], haze2: ['--haze-secondary'],
  icon1: ['--icon-gradient-start'], icon2: ['--icon-gradient-middle'], icon3: ['--icon-gradient-end'],
  progress1: ['--progress-start'], progress2: ['--progress-middle'], progress3: ['--progress-end'],
  water1: ['--water-gradient-start'], water2: ['--water-gradient-middle'], water3: ['--water-gradient-end'],
  selectedBorder: ['--selected-border'], selectedText: ['--selected-text'], navText: ['--navigation-text'], navIcon: ['--nav-icon', '--navigation-accent'],
  focus: ['--focus-ring'], link: ['--link-ink'], info: ['--information-accent'], urgency: ['--urgency-ink'], success: ['--success-primary'],
  washPrimary: ['--wash-aqua'], washSecondary: ['--wash-purple'], washPop: ['--wash-pink'],
  inkPrimary: ['--ink-aqua'], inkSecondary: ['--ink-purple'], inkPop: ['--ink-pink'],
  chart1: ['--chart-1'], chart2: ['--chart-2'], chart3: ['--chart-3'], chart4: ['--chart-4'], chart5: ['--chart-5'], chart6: ['--chart-6'], chart7: ['--chart-7'], chart8: ['--chart-8'],
  star1: ['--star-1'], star2: ['--star-2'], star3: ['--star-3'],
  cardInk: ['--tone-card-ink', '--foreground'], cardMuted: ['--tone-card-muted', '--text-muted'], cardAccent: ['--tone-card-accent', '--ink-purple'],
  cardIcon1: ['--tone-card-icon-1', '--icon-gradient-start'], cardIcon2: ['--tone-card-icon-2', '--icon-gradient-middle'], cardIcon3: ['--tone-card-icon-3', '--icon-gradient-end'],
  cardChart1: ['--tone-card-chart-1', '--chart-1'], cardChart2: ['--tone-card-chart-2', '--chart-2'], cardChart3: ['--tone-card-chart-3', '--chart-3'],
  moodRed: ['--mood-red'], moodBlue: ['--mood-blue'], moodGreen: ['--mood-green'], moodYellow: ['--mood-yellow'],
};

const entries = [...registry.matchAll(/\{\s*id:\s*"([^"]+)"[^}]*?name:\s*"([^"]+)"[^}]*?mode:\s*"(light|dark)"/g)];
const experiments = new Set([...registry.matchAll(/variantOf:\s*"/g)].length ? [...registry.matchAll(/\{\s*id:\s*"([^"]+)",\s*variantOf/g)].map((m) => m[1]) : []);
const themes = {};
const missing = [];
for (const [, id, name, mode] of entries) {
  if (experiments.has(id)) continue;
  const vars = { ...base, ...(raw[id] ?? {}) };
  const colors = {};
  for (const [token, candidates] of Object.entries(MAP)) {
    const value = candidates.map((c) => resolve(vars, vars[c])).find((v) => v && isColor(v));
    if (!value) missing.push(`${id}.${token}`);
    colors[token] = value ?? (mode === 'dark' ? '#ffffff' : '#222222');
  }
  // Gradient stops for the card border (the web's --tone-card-border), else the icon gradient.
  const border = resolve(vars, vars['--tone-card-border'] ?? '') ?? '';
  const stops = [...border.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^()]*\)/gi)].map((m) => m[0]);
  const cardBorder = stops.length >= 2 ? stops : [colors.icon1, colors.icon2, colors.icon3];
  // The exact CSS gradient (angle + stop positions), rendered natively by CssGradient.
  const cardBorderCss = /gradient\(/.test(border) ? border.trim() : `linear-gradient(135deg, ${cardBorder.join(', ')})`;
  const meta = registry.match(new RegExp(`id: "${id}"[^}]*?subtitle: "([^"]*)"[^}]*?preview: "([^"]*)"`));
  const selectedCss = (resolve(vars, vars['--selected-background'] ?? '') ?? '').trim();
  themes[id] = { id, name, mode, colors, cardBorder, cardBorderCss, selectedCss, subtitle: meta?.[1] ?? '', preview: meta?.[2] ?? cardBorderCss };
}

const out = `// GENERATED by scripts/generate-themes.mjs from app/themes.css + lib/themes.ts. Do not edit.\n` +
  `export const generatedThemes = ${JSON.stringify(themes, null, 1)} as const;\n` +
  `export type ThemeColors = { [K in ${Object.keys(MAP).map((k) => `'${k}'`).join(' | ')}]: string };\n`;
writeFileSync(join(here, '..', 'src/theme/themes.generated.ts'), out);
console.log(`Generated ${Object.keys(themes).length} themes.${missing.length ? ` Fallbacks: ${missing.join(', ')}` : ''}`);
