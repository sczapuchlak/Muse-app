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
function themeBlocks(css) {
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
for (const { ids, body } of themeBlocks(css)) for (const id of ids) raw[id] = { ...(raw[id] ?? {}), ...declarations(body) };
// app/atmosphere.css loads after themes.css: its :root holds the default layer lists (themes override them with
// :root[data-theme] blocks, which win on specificity) and per-theme photo / pool overrides.
const atmoCss = readFileSync(join(repo, 'app/atmosphere.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const atmo = {};
for (const { ids, body } of themeBlocks(atmoCss)) for (const id of ids) atmo[id] = { ...(atmo[id] ?? {}), ...declarations(body) };
const base = { ...(raw[':root'] ?? {}), ...(raw.iridescent ?? {}) };

function resolve(vars, value, depth = 0) {
  if (depth > 12 || value == null) return value;
  return value.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)/g, (_, name, fallback) => resolve(vars, vars[name] ?? fallback ?? '', depth + 1));
}
/** color-mix(in srgb, A p%, B q%) → rgba, premultiplied as browsers mix. */
function parseColor(c) {
  c = c.trim();
  if (c === 'transparent') return [0, 0, 0, 0];
  if (c === 'white') return [255, 255, 255, 1];
  if (c === 'black') return [0, 0, 0, 1];
  let m = c.match(/^#([0-9a-f]{3,8})$/i);
  if (m) { let h = m[1]; if (h.length <= 4) h = h.split('').map((x) => x + x).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1]; }
  m = c.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]];
  return null;
}
const rgba = ([r, g, b, a]) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${+a.toFixed(3)})`;
function colorMix(text) {
  let prev;
  do {
    prev = text;
    text = text.replace(/color-mix\(\s*in\s+srgb\s*,([^()]*(?:\([^()]*\)[^()]*)*)\)/g, (all, args) => {
      const parts = []; let depth = 0, cur = '';
      for (const ch of args) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { parts.push(cur.trim()); cur = ''; } else cur += ch; }
      parts.push(cur.trim());
      if (parts.length !== 2) return all;
      const split = (p) => { const m = p.match(/^(.*?)\s+([\d.]+)%$/); return m ? [m[1], +m[2] / 100] : [p, null]; };
      let [ca, pa] = split(parts[0]), [cb, pb] = split(parts[1]);
      const A = parseColor(ca), B = parseColor(cb); if (!A || !B) return all;
      if (pa == null && pb == null) { pa = 0.5; pb = 0.5; } else if (pa == null) pa = 1 - pb; else if (pb == null) pb = 1 - pa;
      const scale = pa + pb > 1 ? 1 / (pa + pb) : 1, mult = pa + pb < 1 ? pa + pb : 1; pa *= scale; pb *= scale;
      const alpha = A[3] * pa + B[3] * pb;
      if (!alpha) return 'rgba(0,0,0,0)';
      const ch = (i) => (A[i] * A[3] * pa + B[i] * B[3] * pb) / alpha;
      return rgba([ch(0), ch(1), ch(2), alpha * mult]);
    });
  } while (text !== prev);
  return text;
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
  cardChart4: ['--tone-card-chart-4', '--chart-4'], cardChart5: ['--tone-card-chart-5', '--chart-5'], cardChart6: ['--tone-card-chart-6', '--chart-6'], cardChart7: ['--tone-card-chart-7', '--chart-7'], cardChart8: ['--tone-card-chart-8', '--chart-8'],
  planningContainer: ['--frosted-planning-container-background', '--planning-container-background'], planningTask: ['--frosted-planning-task-background', '--planning-task-background'], planningTaskBorder: ['--planning-task-border', '--divider'],
  edge1: ['--hover-start', '--accent-aqua'], edge2: ['--hover-middle', '--accent-purple'], edge3: ['--hover-end', '--accent-pink'],
  completionInk: ['--completion-ink'], completionBadge: ['--completion-badge'], completionCheck: ['--completion-check'], completionHighlight: ['--completion-highlight'], completionShadow: ['--completion-shadow'],
  waterGlow: ['--water-glow'], waterHighlight: ['--water-gradient-highlight', '--water-gradient-middle'], waterControlBorder: ['--water-control-border', '--glass-border'], aquaEdge: ['--glass-aqua-edge', '--glass-border'],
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
  // The active bottom-navigation tab (components/AppShell.css .muse-bottom-link[aria-current]).
  const navigationCss = colorMix((resolve(vars, vars['--navigation-background'] ?? '') ?? '').trim());
  // The page environment exactly as app/atmosphere.css paints it: a fixed photo for photo themes; otherwise
  // ::before (bloom layers over the background colour) under ::after (pool layers), then the grain haze at .35.
  const layerVar = (name) => colorMix(resolve(vars, (raw[id] ?? {})[name] ?? atmo[id]?.[name] ?? atmo[':root']?.[name] ?? 'none').replace(/\s+/g, ' ').trim());
  const photoRaw = atmo[id]?.['--atmosphere-photo'];
  const photo = photoRaw ? { file: photoRaw.match(/themes\/([\w-]+)\.webp/)?.[1] ?? null, overlay: colorMix(resolve(vars, photoRaw.split(/,\s*url\(/)[0].startsWith('linear-gradient') ? photoRaw.split(/,\s*url\(/)[0] : '')), fit: /cover/.test(photoRaw) ? 'cover' : 'stretch', align: /right center/.test(photoRaw) ? 'right' : 'center' } : null;
  const atmosphere = { photo, bloom: layerVar('--atmosphere-bloom-layers'), pool: layerVar('--atmosphere-pool-layers'), haze: layerVar('--atmosphere-haze-layers') };
  themes[id] = { id, name, mode, colors, atmosphere, cardBorder, cardBorderCss, selectedCss, navigationCss, subtitle: meta?.[1] ?? '', preview: meta?.[2] ?? cardBorderCss };
}

const out = `// GENERATED by scripts/generate-themes.mjs from app/themes.css + lib/themes.ts. Do not edit.\n` +
  `export const generatedThemes = ${JSON.stringify(themes, null, 1)} as const;\n` +
  `export type ThemeColors = { [K in ${Object.keys(MAP).map((k) => `'${k}'`).join(' | ')}]: string };\n`;
writeFileSync(join(here, '..', 'src/theme/themes.generated.ts'), out);
console.log(`Generated ${Object.keys(themes).length} themes.${missing.length ? ` Fallbacks: ${missing.join(', ')}` : ''}`);
