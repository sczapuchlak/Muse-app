// Browser layout preview generated from the actual SwiftUI TSX trees in src/reading/views.tsx.
// It translates stacks, overlays, shapes, gradients, strokes and glows to CSS. It is an approximation, not an iOS
// simulator rendering: check the real widget and Live Activity on an iPhone before calling them done.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(path.join(root, 'package.json'));
const ts = require('typescript'); const jsx = (type, props) => ({ type, props: props ?? {} });
const components = new Proxy({}, { get: (_t, k) => k });
const modifiers = new Proxy({}, { get: (_t, k) => (...args) => ({ name: k, args }) });
const module = { exports: {} };
const source = fs.readFileSync(path.join(root, 'src/reading/views.tsx'), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const req = id => id === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : id === '@expo/ui/swift-ui' ? components : id.endsWith('/modifiers') ? modifiers : { createWidget: () => ({}), createLiveActivity: () => ({}) };
new Function('require', 'module', 'exports', code)(req, module, module.exports);

const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const deg = (a, b) => Math.round(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90);
const paint = v => typeof v === 'string' ? v : v?.type === 'linearGradient' ? `linear-gradient(${deg(v.startPoint, v.endPoint)}deg,${v.colors.join(',')})` : v?.type === 'angularGradient' ? `conic-gradient(from 90deg at ${v.center.x * 100}% ${v.center.y * 100}%,${v.colors.join(',')})` : v?.type === 'radialGradient' ? `radial-gradient(${v.colors.join(',')})` : '#9988aa';
const SHAPES = new Set(['RoundedRectangle', 'Circle', 'Rectangle', 'Capsule', 'Ellipse']);
const SYMBOL = { calendar: '▦', timer: '◷', play: '▷', 'play.fill': '▶', 'pause.fill': '❚❚', pause: '‖', 'stop.fill': '■', heart: '♡', 'heart.fill': '♥', headphones: '🎧', 'book.closed.fill': '📕', checkmark: '✓' };
const place = a => ({ topLeading: ['flex-start', 'flex-start'], top: ['flex-start', 'center'], topTrailing: ['flex-start', 'flex-end'], leading: ['center', 'flex-start'], center: ['center', 'center'], trailing: ['center', 'flex-end'], bottomLeading: ['flex-end', 'flex-start'], bottom: ['flex-end', 'center'], bottomTrailing: ['flex-end', 'flex-end'] })[a] ?? ['center', 'center'];

// SwiftUI stacks grow when anything inside them is flexible (a Spacer, a shape, or a maxWidth: .infinity frame).
const fixedW = n => (n.props?.modifiers ?? []).some(m => m.name === 'frame' && Number.isFinite(m.args[0].width));
function flexW(n, parent) {
  if (!n || typeof n !== 'object') return false; if (Array.isArray(n)) return n.some(c => flexW(c, parent));
  if (fixedW(n)) return false;
  if ((n.props?.modifiers ?? []).some(m => m.name === 'frame' && m.args[0].maxWidth === Infinity)) return true;
  if (n.type === 'Spacer') return parent === 'HStack';
  if (SHAPES.has(n.type)) return true;
  if (n.type === 'Link') return flexW(n.props.children, parent);
  return ['VStack', 'HStack', 'ZStack'].includes(n.type) && flexW(n.props.children, n.type);
}
function html(n, parent = 'ZStack') {
  if (n == null || n === false) return ''; if (Array.isArray(n)) return n.map(c => html(c, parent)).join(''); if (typeof n !== 'object') return esc(n);
  const p = n.props, t = n.type, mods = p.modifiers ?? [];
  let css = 'box-sizing:border-box;min-width:0;position:relative;', inner = '', textGradient = false, radius = null, stroke = null;
  const stack = t === 'VStack' || t === 'HStack' || t === 'ZStack';
  if (t === 'VStack') css += `display:flex;flex-direction:column;gap:${p.spacing ?? 8}px;align-items:${p.alignment === 'leading' ? 'flex-start' : p.alignment === 'trailing' ? 'flex-end' : 'center'};`;
  if (t === 'HStack') css += `display:flex;flex-direction:row;gap:${p.spacing ?? 8}px;align-items:${p.alignment === 'top' ? 'flex-start' : p.alignment === 'bottom' ? 'flex-end' : p.alignment === 'lastTextBaseline' ? 'last baseline' : 'center'};`;
  if (t === 'ZStack') css += 'display:grid;place-items:center;';
  if (parent === 'ZStack') css += 'grid-area:1/1;';
  if ((stack || t === 'Link') && !fixedW(n) && flexW(p.children, t)) css += parent === 'HStack' ? 'flex:1 1 0;' : 'width:100%;align-self:stretch;justify-self:stretch;';
  if (t === 'Link') css += 'display:flex;';
  if (t === 'Spacer') return `<i style="flex:1 1 0;${p.minLength != null ? `min-${parent === 'VStack' ? 'height' : 'width'}:${p.minLength}px;` : ''}${parent === 'ZStack' ? 'grid-area:1/1;' : ''}"></i>`;
  if (SHAPES.has(t)) { css += parent === 'ZStack' ? 'width:100%;height:100%;' : 'flex:1 1 0;align-self:stretch;'; radius = t === 'Circle' || t === 'Capsule' ? '999px' : t === 'RoundedRectangle' ? `${p.cornerRadius ?? 0}px` : null; }
  for (const m of mods) {
    const a = m.args[0];
    if (m.name === 'font') css += `font-family:${a.family ? `${a.family},` : ''}'Apple Color Emoji',sans-serif;font-size:${a.size ?? 17}px;line-height:1.15;`;
    if (m.name === 'frame') {
      if (Number.isFinite(a.width)) css += `width:${a.width}px;flex:none;`; if (Number.isFinite(a.height)) css += `height:${a.height}px;`;
      if (a.maxWidth === Infinity) css += parent === 'HStack' ? 'flex:1 1 0;' : 'width:100%;align-self:stretch;';
      if (a.maxWidth === Infinity && t === 'HStack' && !a.alignment) css += 'justify-content:center;';
      if (a.maxHeight === Infinity) css += parent === 'VStack' ? 'flex:1 1 0;' : 'height:100%;align-self:stretch;';
      if (a.alignment && stack) { const [v, h] = place(a.alignment); css += t === 'ZStack' ? `align-items:${v};justify-items:${h};` : t === 'VStack' ? `justify-content:${v};align-items:${h};` : `justify-content:${h};align-items:${v};`; }
      if (a.alignment && t === 'Text') css += `text-align:${a.alignment === 'trailing' ? 'right' : 'left'};`;
    }
    if (m.name === 'padding') css += `padding:${a.top ?? a.vertical ?? a.all ?? 0}px ${a.trailing ?? a.horizontal ?? a.all ?? 0}px ${a.bottom ?? a.vertical ?? a.all ?? 0}px ${a.leading ?? a.horizontal ?? a.all ?? 0}px;`;
    if (m.name === 'background' || m.name === 'containerBackground') css += `background:${paint(a)};`;
    if (m.name === 'foregroundStyle') { if (SHAPES.has(t)) css += `background:${paint(a)};`; else if (typeof a === 'string') css += `color:${a};`; else { css += `background:${paint(a)};-webkit-background-clip:text;background-clip:text;color:transparent;`; textGradient = true; } }
    if (m.name === 'clipShape') { radius = a === 'circle' || a === 'capsule' ? '999px' : a === 'roundedRectangle' ? `${m.args[1] ?? 0}px` : radius; css += 'overflow:hidden;'; }
    if (m.name === 'strokeBorder') stroke = { paint: paint(a.content ?? a.color ?? '#fff'), width: a.style?.lineWidth ?? 1, radius: a.shape === 'circle' || a.shape === 'capsule' ? '999px' : a.cornerRadius != null ? `${a.cornerRadius}px` : null };
    if (m.name === 'shadow') css += t === 'Text' && !textGradient ? `text-shadow:0 0 ${a.radius}px ${a.color ?? '#0008'};` : `filter:drop-shadow(0 0 ${a.radius / 1.5}px ${a.color ?? '#0008'});`;
    if (m.name === 'kerning') css += `letter-spacing:${a}px;`;
    if (m.name === 'offset') css += `transform:translate(${a.x ?? 0}px,${a.y ?? 0}px);`;
    if (m.name === 'monospacedDigit') css += 'font-variant-numeric:tabular-nums;';
    if (m.name === 'opacity') css += `opacity:${a};`;
    if (m.name === 'lineLimit') css += a === 1 ? 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;' : `display:-webkit-box;-webkit-line-clamp:${a};-webkit-box-orient:vertical;overflow:hidden;`;
  }
  if (radius) css += `border-radius:${radius};`;
  if (stroke) {
    const r = stroke.radius ?? radius ?? '0';
    // A stroke-only ring with any paint: a masked layer on top of the element.
    inner += `<b style="position:absolute;inset:0;border-radius:${r};padding:${stroke.width}px;background:${stroke.paint};-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none"></b>`;
  }
  if (t === 'Image') {
    if (p.uiImage) return `<img src="${esc(p.uiImage)}" style="${css}object-fit:cover;display:block"/>`;
    const glyph = SYMBOL[p.systemName] ?? '•';
    if (!/font-size/.test(css)) css += `font-size:${p.size ?? 17}px;line-height:1;`;
    if (p.color && !textGradient) css += `color:${p.color};`;
    return `<span style="${css}display:inline-flex;align-items:center;justify-content:center;font-family:-apple-system,sans-serif">${glyph}</span>`;
  }
  if (t === 'Text' && p.date) { const s = Math.max(0, Math.floor((Date.now() - p.date.getTime()) / 1000)); return `<span style="${css}">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span>`; }
  const tag = t === 'Text' ? 'span' : 'div';
  return `<${tag} style="${css}">${html(p.children, t)}${inner}</${tag}>`;
}

const out = path.resolve(root, '../artifacts/reading-native'); fs.mkdirSync(out, { recursive: true });
const fonts = ['MuseFrauncesSemibold', 'MuseFrauncesBold', 'MuseJakartaRegular', 'MuseJakartaMedium', 'MuseJakartaSemibold', 'MuseJakartaBold'];
const fontCSS = fonts.map(n => `@font-face{font-family:${n};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(root, 'assets/fonts', n + '.ttf')).toString('base64')})}`).join('');
// A clearly labeled placeholder cover keeps this preview independent of private accounts and network access.
const cover = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#1b2f7a"/><stop offset="1" stop-color="#0a1238"/></linearGradient></defs><rect width="200" height="300" fill="url(#g)"/><circle cx="70" cy="90" r="46" fill="#3a5bc0" opacity=".6"/><text x="100" y="170" fill="#b6ff3a" font-family="Impact,sans-serif" font-size="38" text-anchor="middle">THE</text><text x="100" y="212" fill="#b6ff3a" font-family="Impact,sans-serif" font-size="34" text-anchor="middle">DAYDREAMS</text><text x="100" y="270" fill="#b6ff3a" font-family="Impact,sans-serif" font-size="20" text-anchor="middle">LAURA HANKIN</text><text x="100" y="292" fill="#fff" font-size="9" text-anchor="middle">preview cover</text></svg>').toString('base64')}`;
const week = ['S', 'S', 'M', 'T', 'W', 'T', 'F'].map((label, i) => ({ label, read: i < 6, today: i === 6 }));
const p = { bookId: 'preview', title: 'The Daydreams', author: 'Laura Hankin', cover, audiobook: false, page: 37, total: 317, percent: 12, streak: 6, week, url: 'muse:///books', action: 'Continue reading', empty: false, started: 'Started Dec 14', readTime: '3h 5m read' };
const activity = { ...p, phase: 'running', sessionId: 'preview', elapsed: 1934, origin: Date.now() - 1934000, pausedClock: '32:14' };
const empty = { ...p, empty: true, cover: '', title: 'Your next chapter', author: 'Choose a current read in Books', percent: null, week: [], action: 'Open Books', started: '', readTime: '' };
const W = module.exports.ReadingWidgetView, A = module.exports.ReadingActivityView;
const widget = (title, props, family, w, h, r, scheme = 'dark') => `<figure><figcaption>${title}</figcaption><div class="frame" style="width:${w}px;height:${h}px;border-radius:${r}px">${html(W(props, { widgetFamily: family, colorScheme: scheme }))}</div></figure>`;
const a = A(activity, { colorScheme: 'dark' }), paused = A({ ...activity, phase: 'paused' }, { colorScheme: 'dark' });
const island = x => `<div class="island"><div class="top">${html(x.expandedLeading, 'HStack')}<div class="cam"></div>${html(x.expandedTrailing, 'HStack')}</div><div class="bottom">${html(x.expandedBottom, 'VStack')}</div></div>`;
const panels = [
  `<section><h2>Home Screen widget</h2><div class="row">${widget('Large (your square card)', p, 'systemLarge', 364, 382, 26)}${widget('Small', p, 'systemSmall', 170, 170, 22)}${widget('Small · no current book', empty, 'systemSmall', 170, 170, 22)}${widget('Large · no current book', empty, 'systemLarge', 364, 382, 26)}</div></section>`,
  `<section><h2>Home Screen widget · light mode</h2><div class="row">${widget('Large', p, 'systemLarge', 364, 382, 26, 'light')}${widget('Small', p, 'systemSmall', 170, 170, 22, 'light')}${widget('Small · no current book', empty, 'systemSmall', 170, 170, 22, 'light')}</div></section>`,
  `<section><h2>Lock Screen</h2><div class="row"><figure><figcaption>Running</figcaption><div class="banner">${html(a.banner)}</div></figure><figure><figcaption>Paused</figcaption><div class="banner">${html(paused.banner)}</div></figure></div></section>`,
  `<section><h2>Dynamic Island</h2><div class="row"><figure><figcaption>Compact</figcaption><div class="compact">${html(a.compactLeading, 'HStack')}<i style="flex:1"></i><b style="width:110px;height:30px;border-radius:16px;background:#111"></b><i style="flex:1"></i>${html(a.compactTrailing, 'HStack')}</div></figure><figure><figcaption>Minimal</figcaption><div class="minimal">${html(a.minimal, 'HStack')}</div></figure></div><div class="row"><figure><figcaption>Expanded</figcaption>${island(a)}</figure></div></section>`,
];
fs.writeFileSync(path.join(out, 'preview.html'), `<!doctype html><html><meta charset="utf-8"><title>Muse Reading native layout preview</title><style>${fontCSS}
body{background:#2a2433;color:#fff6ed;font:13px MuseJakartaRegular,sans-serif;padding:24px;margin:0;width:1180px}
h1{font:22px MuseFrauncesSemibold}h2{font:16px MuseJakartaSemibold;margin:22px 0 10px}figure{margin:0}figcaption{color:#cbbdd7;margin-bottom:8px}
.row{display:flex;gap:28px;align-items:flex-start;flex-wrap:wrap}.frame{overflow:hidden;display:grid;background:#000}.frame>*{grid-area:1/1}
.banner{width:366px;border-radius:24px;overflow:hidden;display:grid}.banner>*{grid-area:1/1}
.compact{width:360px;height:37px;border-radius:20px;background:#000;display:flex;align-items:center;padding:0 12px}
.minimal{width:37px;height:37px;border-radius:20px;background:#000;display:grid;place-items:center}
.island{width:371px;border-radius:44px;background:#000;display:grid;grid-template-columns:auto 1fr auto;gap:10px;padding:14px 16px;align-items:start}.island .bottom{grid-column:1/4}.island .top{grid-column:1/4;display:flex;justify-content:space-between;align-items:center}.island .cam{width:120px;height:30px;border-radius:20px;background:#111}
</style><h1>Muse Reading · layout preview</h1><p style="color:#cbbdd7">Drawn in a browser from the real SwiftUI trees, with a placeholder cover. Real iPhone rendering will differ a little.</p>${panels.join('')}</html>`);
console.log(path.join(out, 'preview.html'));
