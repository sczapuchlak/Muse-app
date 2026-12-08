import React, { useEffect, useId, useMemo, useState } from 'react';
import { Platform, Text as RNText, View, type ViewStyle } from 'react-native';
import { Image as XImage, type ImageStyle } from 'expo-image';
import Svg, { ClipPath, Defs, G, Image as SvgImage, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText, TSpan } from 'react-native-svg';
import { boardBox, cropRect, type Background, type BoardElement, type ImageElement, type PieceElement, type ShapeElement, type StickerElement, type TextElement, type VisionBoard } from '@/lib/vision-boards/model';
import { solid, type Finish, type Paint, type Shadow } from '@/lib/vision-boards/paint';
import { sticker as stickerDef } from '@/lib/vision-boards/shapes';
import { decorPath, evenOddShapes, seedOf } from '@/lib/vision-boards/decor';
import { libraryItem } from '@/lib/vision-boards/library';
import { markIconName, markIcons, type MarkIcon } from '@/lib/muse-marks';
import { iconShapes, type IconShape } from '@native/components/icons.generated';
import { PREVIEW } from '@native/data/preview';
import { supabase, webOrigin } from '@native/lib/supabase';
import { boardImageBucket } from './store';
import { useBoardFont } from './fonts';

/**
 * Native port of components/envision/vision/BoardCanvas's read-only renderer (BoardPreview + ElementBody +
 * BoardBackground): the same board units, element boxes (x/y is the centre), layer order, rotation, opacity, paint
 * (solid, gradient at any angle, built-in or uploaded pattern with its scale/rotation/offset/base), decor paths,
 * sticker paths, Muse Marks, library pieces, cropped photos, borders, die-cut outlines, shadows and typography.
 * Finishes are drawn as SVG light layers over shapes and stickers (the web composites canvas blend modes).
 */
export type Quality = 'thumb' | 'auto' | 'full';
export type Ctx = { k: number; quality: Quality };
const asset = (src: string) => `${webOrigin}${src}`;

// ---------- Private images ----------
const signed = new Map<string, { url: string; at: number }>();
/** A short-lived signed URL for a board's private image (cached for four minutes, as they last five). */
export function useBoardImage(path: string | undefined): string | null | undefined {
  const hit = path ? signed.get(path) : undefined, fresh = hit && Date.now() - hit.at < 240_000 ? hit.url : undefined;
  const [url, setUrl] = useState<string | null | undefined>(fresh);
  useEffect(() => {
    let live = true;
    // A photo just picked in preview (or still local) is drawn straight from its file.
    if (path && /^(file:|blob:|data:|content:|ph:)/.test(path)) { setUrl(path); return; }
    if (!path || PREVIEW) { setUrl(path && PREVIEW ? null : undefined); return; }
    const h = signed.get(path);
    if (h && Date.now() - h.at < 240_000) { setUrl(h.url); return; }
    void supabase().storage.from(boardImageBucket).createSignedUrl(path, 300).then(({ data, error }) => {
      if (!live) return;
      if (error || !data) return setUrl(null);
      signed.set(path, { url: data.signedUrl, at: Date.now() });
      setUrl(data.signedUrl);
    });
    return () => { live = false; };
  }, [path]);
  return url;
}

// ---------- Paint ----------
export function gradientPoints(angle: number, w: number, h: number) {
  const a = (angle * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), len = Math.abs(w * dx) + Math.abs(h * dy);
  return { x1: w / 2 - (dx * len) / 2, y1: h / 2 - (dy * len) / 2, x2: w / 2 + (dx * len) / 2, y2: h / 2 + (dy * len) / 2 };
}
/** The <Defs> entry that makes `url(#id)` mean this paint in a w×h box (null for solid paint). */
function PaintDef({ id, paint, w, h, quality }: { id: string; paint: Paint; w: number; h: number; quality: Quality }) {
  const builtin = paint.kind === 'pattern' && paint.pattern.source === 'builtin' ? libraryItem(paint.pattern.id) : undefined;
  const up = paint.kind === 'pattern' && paint.pattern.source === 'asset' ? paint.pattern : undefined;
  const upUrl = useBoardImage(up ? (quality === 'full' ? up.asset.path : up.asset.thumbnailPath) : undefined);
  if (paint.kind === 'solid') return null;
  if (paint.kind === 'gradient') {
    const colors = paint.gradient.colors.filter(Boolean) as string[], p = gradientPoints(paint.gradient.angle, w, h);
    return <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2}>
      {colors.map((c, i) => <Stop key={i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} stopColor={c} />)}
    </LinearGradient>;
  }
  // Built-in fills are vector tiles; their 240px raster draws the same tile (react-native-svg has no nested SVG images).
  const href = builtin ? asset(builtin.thumb) : upUrl;
  const iw = builtin?.w ?? up?.asset.width ?? 1, ih = builtin?.h ?? up?.asset.height ?? 1;
  const tileable = builtin ? builtin.tileable : up?.tile !== false;
  if (!href) return null;
  let t: string;
  if (tileable) t = `translate(${w / 2 + paint.x * iw * paint.scale} ${h / 2 + paint.y * ih * paint.scale}) rotate(${paint.rotation}) scale(${paint.scale}) translate(${-iw / 2} ${-ih / 2})`;
  else {
    const cover = Math.max(w / iw, h / ih) * paint.scale, ox = (iw * cover - w) / 2, oy = (ih * cover - h) / 2;
    t = `translate(${w / 2} ${h / 2}) rotate(${paint.rotation}) translate(${-w / 2} ${-h / 2}) translate(${-ox + paint.x * Math.max(ox, w * 0.25)} ${-oy + paint.y * Math.max(oy, h * 0.25)}) scale(${cover})`;
  }
  return <Pattern id={id} patternUnits="userSpaceOnUse" x={0} y={0} width={iw} height={ih} patternTransform={t}>
    <SvgImage href={{ uri: href }} x={0} y={0} width={iw} height={ih} preserveAspectRatio="none" />
  </Pattern>;
}
/** Fill value for a paint (a pattern still loading shows its base, or Muse's soft lilac, as the web does). */
const fillOf = (paint: Paint, id: string) => paint.kind === 'solid' ? paint.color : `url(#${id})`;

/** A path filled and/or stroked with any paint, with a finish on top. The border strokes the very same path. */
function PaintedPath({ d, w, h, fill, stroke, finish, evenOdd, quality }: { d: string; w: number; h: number; fill?: Paint; stroke?: { paint: Paint; width: number }; finish?: Finish; evenOdd?: boolean; quality: Quality }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, ''), fid = `f${uid}`, sid = `s${uid}`, rule = evenOdd ? 'evenodd' : 'nonzero';
  return <>
    <Defs>
      {fill && <PaintDef id={fid} paint={fill} w={w} h={h} quality={quality} />}
      {stroke && <PaintDef id={sid} paint={stroke.paint} w={w} h={h} quality={quality} />}
    </Defs>
    {fill?.kind === 'pattern' && <Path d={d} fill={fill.base ?? '#efe7f6'} fillRule={rule} />}
    {fill && <Path d={d} fill={fillOf(fill, fid)} fillRule={rule} />}
    {stroke && <Path d={d} fill="none" stroke={stroke.paint.kind === 'pattern' ? `url(#${sid})` : fillOf(stroke.paint, sid)} strokeWidth={stroke.width} strokeLinejoin="round" strokeLinecap="round" />}
    {finish && <FinishLayer d={d} w={w} h={h} finish={finish} evenOdd={evenOdd} />}
  </>;
}
/**
 * The sticker finishes as light over the silhouette: matte paper (a soft warm-to-shade wash), glossy vinyl (a lit top,
 * a diagonal sheen with a second glint, a specular hotspot) and holographic foil (a spectrum band and a bright sheen).
 */
function FinishLayer({ d, w, h, finish, evenOdd }: { d: string; w: number; h: number; finish: Finish; evenOdd?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, ''), i = finish.intensity, rule = evenOdd ? 'evenodd' : 'nonzero';
  if (finish.kind === 'matte') return <>
    <Defs><LinearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#fffaf0" stopOpacity={0.35 * i} /><Stop offset="0.55" stopColor="#ffffff" stopOpacity={0} /><Stop offset="1" stopColor="#3c2846" stopOpacity={0.3 * i} /></LinearGradient></Defs>
    <Path d={d} fill={`url(#m${uid})`} fillRule={rule} />
  </>;
  if (finish.kind === 'glossy') return <>
    <Defs>
      <LinearGradient id={`d${uid}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#ffffff" stopOpacity={0.35 * i} /><Stop offset="0.5" stopColor="#ffffff" stopOpacity={0} /><Stop offset="1" stopColor="#000000" stopOpacity={0.3 * i} /></LinearGradient>
      <LinearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#ffffff" stopOpacity={0.8 * i} /><Stop offset="0.26" stopColor="#ffffff" stopOpacity={0.45 * i} /><Stop offset="0.3" stopColor="#ffffff" stopOpacity={0} />
        <Stop offset="0.58" stopColor="#ffffff" stopOpacity={0} /><Stop offset="0.61" stopColor="#ffffff" stopOpacity={0.5 * i} /><Stop offset="0.66" stopColor="#ffffff" stopOpacity={0} />
      </LinearGradient>
      <RadialGradient id={`r${uid}`} cx={w * 0.3} cy={h * 0.22} r={Math.max(w, h) * 0.22} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffffff" stopOpacity={0.9 * i} /><Stop offset="0.25" stopColor="#ffffff" stopOpacity={0.5 * i} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0} /></RadialGradient>
    </Defs>
    <Path d={d} fill={`url(#d${uid})`} fillRule={rule} /><Path d={d} fill={`url(#g${uid})`} fillRule={rule} /><Path d={d} fill={`url(#r${uid})`} fillRule={rule} />
    <Path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.6 * i} strokeWidth={Math.max(1, Math.min(w, h) * 0.02)} />
  </>;
  return <>
    <Defs>
      <LinearGradient id={`h${uid}`} x1="0" y1="0" x2="1" y2="1">
        {['#ff9ad5', '#ffd59a', '#fdfd96', '#9affc9', '#9ad7ff', '#c59aff', '#ff9ad5'].map((c, n) => <Stop key={n} offset={n / 6} stopColor={c} stopOpacity={0.45 * i} />)}
      </LinearGradient>
      <LinearGradient id={`s${uid}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0.25" stopColor="#ffffff" stopOpacity={0} /><Stop offset="0.4" stopColor="#ffffff" stopOpacity={0.55 * i} /><Stop offset="0.52" stopColor="#ffffff" stopOpacity={0} /></LinearGradient>
    </Defs>
    <Path d={d} fill={`url(#h${uid})`} fillRule={rule} /><Path d={d} fill={`url(#s${uid})`} fillRule={rule} />
    <Path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.7 * i} strokeWidth={Math.max(1, Math.min(w, h) * 0.015)} />
  </>;
}

// ---------- Shadows ----------
/** The soft lift a finished sticker casts when it has no shadow of its own (paintCanvas liftOf). */
function liftOf(finish: Finish | undefined, w: number, h: number): Shadow | undefined {
  if (!finish || finish.lift === false) return undefined;
  const s = Math.min(w, h);
  return finish.kind === 'matte' ? { color: '#2a1d33', blur: Math.max(6, s * 0.05), x: 0, y: Math.max(2, s * 0.018), opacity: 0.24 }
    : finish.kind === 'glossy' ? { color: '#1b1027', blur: Math.max(4, s * 0.03), x: 0, y: Math.max(2, s * 0.022), opacity: 0.32 }
    : { color: '#4b2f7a', blur: Math.max(6, s * 0.045), x: 0, y: Math.max(2, s * 0.02), opacity: 0.3 };
}
const photoShadow = (w: number): Shadow => ({ color: '#1b1027', blur: Math.max(8, w * 0.04), x: 0, y: Math.max(4, w * 0.015), opacity: 0.35 });
const rgba = (hex: string, a: number) => { const n = parseInt(hex.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
/** A shadow that follows the drawn silhouette: iOS layer shadows use the content's alpha; the web uses drop-shadow. */
export function shadowStyle(s: Shadow | undefined, k: number): ViewStyle {
  if (!s || s.opacity <= 0) return {};
  if (Platform.OS === 'web') return { filter: `drop-shadow(${s.x * k}px ${s.y * k}px ${(s.blur * k) / 2}px ${rgba(s.color, s.opacity)})` } as ViewStyle;
  return { shadowColor: s.color, shadowOpacity: s.opacity, shadowRadius: (s.blur * k) / 2, shadowOffset: { width: s.x * k, height: s.y * k } };
}

// ---------- Elements ----------
function Placeholder({ w, h, label }: { w: number; h: number; label: string }) {
  return <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
    <Rect width={w} height={h} fill="#f3eef7" stroke="#9b8fb0" strokeDasharray="10 8" strokeWidth={3} />
    <SvgText x={w / 2} y={h / 2} fontSize={Math.max(14, w / 14)} fill="#6b5f80" textAnchor="middle" alignmentBaseline="middle">{label}</SvgText>
  </Svg>;
}
/** A die-cut edge for transparent art: the art's silhouette tinted with the outline colour, stamped in a ring under it. */
function DieCut({ uri, color, px, style }: { uri: string; color: string; px: number; style: ImageStyle }) {
  const n = px > 6 ? 16 : 10;
  return <>{Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return <XImage key={i} source={{ uri }} tintColor={color} contentFit="fill" style={[style, { transform: [{ translateX: Math.cos(a) * px }, { translateY: Math.sin(a) * px }] }]} />;
  })}</>;
}
function ImageNode({ e, ctx }: { e: ImageElement; ctx: Ctx }) {
  const a = e.useCutout && e.cutout ? e.cutout : e.image;
  const full = ctx.quality === 'full' || (ctx.quality === 'auto' && Math.max(e.w, e.h) * ctx.k > 440);
  const url = useBoardImage(full ? a.path : a.thumbnailPath);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const shape = e.crop.shape, radius = shape === 'rect' || shape === 'square' ? e.radius ?? 0 : 0;
  const free = shape === 'rect' && !!a.alpha && !radius;
  const d = useMemo(() => decorPath(shape, e.w, e.h, radius), [shape, e.w, e.h, radius]);
  if (url === null) return <Placeholder w={e.w} h={e.h} label="Image unavailable" />;
  const r = cropRect({ w: e.w, h: e.h }, { width: a.width, height: a.height }, e.crop);
  const outline = e.outline ? e.outline.paint ?? solid(e.outline.color) : null;
  if (!url) return <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.35)' }} />;
  if (free) {
    const box: ImageStyle = { position: 'absolute', left: r.x * ctx.k, top: r.y * ctx.k, width: r.w * ctx.k, height: r.h * ctx.k };
    return <>
      {e.outline && <DieCut uri={url} color={outline!.kind === 'solid' ? outline!.color : e.outline.color} px={e.outline.width * ctx.k} style={box} />}
      <XImage source={{ uri: url }} contentFit="fill" style={box} />
    </>;
  }
  return <Svg width="100%" height="100%" viewBox={`0 0 ${e.w} ${e.h}`} style={{ overflow: 'visible' }}>
    <Defs><ClipPath id={`c${uid}`}><Path d={d} /></ClipPath></Defs>
    {outline && e.outline && <PaintedPath d={d} w={e.w} h={e.h} fill={outline} stroke={{ paint: outline, width: e.outline.width * 2 }} quality={ctx.quality} />}
    <G clipPath={`url(#c${uid})`}>
      <SvgImage href={{ uri: url }} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="none" />
      {e.border && <PaintedPath d={d} w={e.w} h={e.h} stroke={{ paint: e.border.paint ?? solid(e.border.color), width: e.border.width * 2 }} quality={ctx.quality} />}
      {e.finish && <FinishLayer d={d} w={e.w} h={e.h} finish={e.finish} />}
    </G>
  </Svg>;
}
export const textWeight = (e: TextElement) => e.weight ?? (e.bold || e.font === 'label' ? 700 : e.font === 'editorial' ? 400 : 500);
/** Lines for gradient-painted text (SVG text doesn't wrap): breaks on words at the box width, as the canvas does. */
export function wrap(text: string, w: number, size: number, spacing: number): string[] {
  const per = size * 0.56 + spacing, out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && next.length * per > w) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}
function TextNode({ e, ctx }: { e: TextElement; ctx: Ctx }) {
  const family = useBoardFont(e), k = ctx.k, size = e.size * k;
  const text = e.font === 'label' && !e.family ? e.text.toUpperCase() : e.text;
  const spacing = (e.letterSpacing !== undefined ? e.letterSpacing * e.size : e.font === 'label' && !e.family ? e.size * 0.12 : 0) * k;
  const lh = (e.lineHeight ?? (e.font === 'editorial' && !e.family ? 1.12 : 1.25)) * size, pad = e.highlight ? e.size * 0.22 * k : 0;
  const paint = e.paint, color = paint?.kind === 'solid' ? paint.color : e.color;
  const base = { fontFamily: family, fontSize: size, lineHeight: lh, letterSpacing: spacing, textAlign: e.align, fontStyle: e.italic && e.family ? 'italic' as const : 'normal' as const };
  const box: ViewStyle = { position: 'absolute', inset: 0, justifyContent: 'center', padding: pad };
  if (paint?.kind === 'gradient') {
    const uid = `t${e.id.replace(/[^a-zA-Z0-9]/g, '')}`, lines = wrap(text, e.w * k - pad * 2, size, spacing), p = gradientPoints(paint.gradient.angle, e.w * k, e.h * k);
    const top = (e.h * k - lines.length * lh) / 2 + lh * 0.78, x = e.align === 'left' ? pad : e.align === 'right' ? e.w * k - pad : (e.w * k) / 2;
    return <>
      {e.highlight && <View style={{ position: 'absolute', inset: 0, backgroundColor: e.highlight, borderRadius: e.size * 0.12 * k }} />}
      <Svg width="100%" height="100%" style={{ overflow: 'visible' }}>
        <Defs><LinearGradient id={uid} gradientUnits="userSpaceOnUse" x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2}>{(paint.gradient.colors.filter(Boolean) as string[]).map((c, i, l) => <Stop key={i} offset={l.length === 1 ? 0 : i / (l.length - 1)} stopColor={c} />)}</LinearGradient></Defs>
        <SvgText fill={`url(#${uid})`} fontFamily={family} fontSize={size} letterSpacing={spacing} textAnchor={e.align === 'left' ? 'start' : e.align === 'right' ? 'end' : 'middle'} fontStyle={e.italic && e.family ? 'italic' : 'normal'}
          stroke={e.stroke?.color} strokeWidth={e.stroke ? e.stroke.width * 2 * k : 0} strokeLinejoin="round">
          {lines.map((l, i) => <TSpan key={i} x={x} y={top + i * lh}>{l}</TSpan>)}
        </SvgText>
      </Svg>
    </>;
  }
  const s = e.shadowStyle;
  return <>
    {e.highlight && <View style={{ position: 'absolute', inset: 0, backgroundColor: e.highlight, borderRadius: e.size * 0.12 * k }} />}
    {e.glow && [1, 0.45].map((f) => <View key={f} style={box} pointerEvents="none"><RNText style={[base, { color, textShadowColor: e.glow!.color, textShadowRadius: e.glow!.blur * f * k, textShadowOffset: { width: 0, height: 0 } }]}>{text}</RNText></View>)}
    {/* An outline: the words stamped in a ring in the outline colour, under the fill (fillAfterStroke on the web). */}
    {e.stroke && Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r = e.stroke!.width * k; return <View key={`o${i}`} style={[box, { transform: [{ translateX: Math.cos(a) * r }, { translateY: Math.sin(a) * r }] }]} pointerEvents="none"><RNText style={[base, { color: e.stroke!.color }]}>{text}</RNText></View>; })}
    <View style={box}><RNText style={[base, { color }, s ? { textShadowColor: rgba(s.color, s.opacity), textShadowRadius: (s.blur * k) / 2, textShadowOffset: { width: s.x * k, height: s.y * k } } : null]}>{text}</RNText></View>
  </>;
}
/** A Muse Mark's drawing as one path (components/envision/vision/icons.ts toPath, from the native icon set). */
const markPaths = new Map<string, string | null>();
function iconPathData(name: string): string | null {
  if (markPaths.has(name)) return markPaths.get(name)!;
  const n = (v: string | undefined) => Number(v ?? 0), out: string[] = [];
  for (const p of (iconShapes[name] ?? []) as IconShape[]) {
    if (p.tag === 'path') out.push(p.d);
    else if (p.tag === 'circle') { const cx = n(p.cx), cy = n(p.cy), r = n(p.r); out.push(`M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`); }
    else if (p.tag === 'ellipse') { const cx = n(p.cx), cy = n(p.cy), rx = n(p.rx), ry = n(p.ry); out.push(`M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`); }
    else if (p.tag === 'rect') {
      const x = n(p.x), y = n(p.y), w = n(p.width), h = n(p.height), r = Math.min(n(p.rx), w / 2, h / 2);
      out.push(r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`);
    } else if (p.tag === 'line') out.push(`M${n(p.x1)} ${n(p.y1)}L${n(p.x2)} ${n(p.y2)}`);
  }
  const d = out.length ? out.join(' ') : null;
  markPaths.set(name, d);
  return d;
}
const markIconFor = (id: string) => { const m = markIcons.find((x) => `mark:${x.id}` === id); return m ? markIconName(m.id as MarkIcon) : undefined; };
function StickerNode({ e, ctx }: { e: StickerElement; ctx: Ctx }) {
  const def = stickerDef(e.sticker), mark = markIconFor(e.sticker), d = def?.d ?? (mark ? iconPathData(mark) : null);
  const [bw, bh] = def?.box ?? [24, 24], mode = def?.mode ?? 'stroke';
  if (!d) return null;
  const paint = e.paint ?? solid(e.color), lw = mark ? 1.8 : 2.2;
  return <Svg width="100%" height="100%" viewBox={`0 0 ${bw} ${bh}`} preserveAspectRatio="none" style={{ overflow: 'visible', opacity: def?.opacity ?? 1 }}>
    {mode === 'fill' ? <PaintedPath d={d} w={bw} h={bh} fill={paint} finish={e.finish} quality={ctx.quality} />
      : <PaintedPath d={d} w={bw} h={bh} stroke={{ paint, width: lw }} quality={ctx.quality} />}
  </Svg>;
}
function ShapeNode({ e, ctx }: { e: ShapeElement; ctx: Ctx }) {
  const d = useMemo(() => decorPath(e.shape, e.w, e.h, e.radius ?? 0, seedOf(e.id)), [e.shape, e.w, e.h, e.radius, e.id]);
  return <Svg width="100%" height="100%" viewBox={`0 0 ${e.w} ${e.h}`} style={{ overflow: 'visible' }}>
    <PaintedPath d={d} w={e.w} h={e.h} fill={e.fill} stroke={e.stroke} finish={e.finish} evenOdd={evenOddShapes.includes(e.shape)} quality={ctx.quality} />
  </Svg>;
}
function PieceNode({ e, ctx }: { e: PieceElement; ctx: Ctx }) {
  const item = libraryItem(e.piece);
  const [failed, setFailed] = useState(false);
  if (!item || failed) return <Placeholder w={e.w} h={e.h} label="Piece unavailable" />;
  const uri = asset(Math.max(e.w, e.h) * ctx.k > 220 || ctx.quality === 'full' ? item.src : item.thumb);
  const box: ImageStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 };
  return <>
    {e.outline && <DieCut uri={uri} color={e.outline.paint?.kind === 'solid' ? e.outline.paint.color : e.outline.color} px={e.outline.width * ctx.k} style={box} />}
    <XImage source={{ uri }} contentFit="fill" style={box} onError={() => setFailed(true)} />
  </>;
}
export function ElementBody({ e, ctx }: { e: BoardElement; ctx: Ctx }) {
  if (e.kind === 'image') return <ImageNode e={e} ctx={ctx} />;
  if (e.kind === 'text') return <TextNode e={e} ctx={ctx} />;
  if (e.kind === 'shape') return <ShapeNode e={e} ctx={ctx} />;
  if (e.kind === 'piece') return <PieceNode e={e} ctx={ctx} />;
  return <StickerNode e={e} ctx={ctx} />;
}
export function shadowOf(e: BoardElement): Shadow | undefined {
  if (e.kind === 'image') return e.shadowStyle ?? (e.shadow ? photoShadow(e.w) : liftOf(e.finish, e.w, e.h));
  if (e.kind === 'text') return undefined; // drawn on the words themselves
  if (e.kind === 'sticker') return e.shadowStyle ?? (stickerDef(e.sticker)?.mode === 'fill' ? liftOf(e.finish, e.w, e.h) : undefined);
  return e.shadowStyle ?? liftOf(e.finish, e.w, e.h);
}
/** The board itself: a solid, gradient or pattern background, as one paintable rectangle. */
export function BoardBackground({ bg, w, h, quality }: { bg: Background; w: number; h: number; quality: Quality }) {
  const fill: Paint = bg.kind === 'solid' ? solid(bg.color) : bg.kind === 'gradient' ? { kind: 'gradient', gradient: bg.gradient } : bg.paint;
  return <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
    <PaintedPath d={`M0 0H${w}V${h}H0Z`} w={w} h={h} fill={fill} quality={quality} />
  </Svg>;
}

/** Read-only board scaled to `width` (library cards, the reader, Intentions). */
export function BoardPreview({ board, width, quality = 'thumb', radius = 0 }: { board: Pick<VisionBoard, 'size' | 'canvas' | 'background' | 'elements'>; width: number; quality?: Quality; radius?: number }) {
  const box = boardBox(board), k = width / box.w, ctx: Ctx = { k, quality };
  return <View style={{ width, height: Math.round(box.h * k), overflow: 'hidden', borderRadius: radius }} pointerEvents="none">
    <BoardBackground bg={board.background} w={box.w} h={box.h} quality={quality} />
    {board.elements.map((e) => <View key={e.id} style={[{ position: 'absolute', left: (e.x - e.w / 2) * k, top: (e.y - e.h / 2) * k, width: e.w * k, height: e.h * k, opacity: e.opacity ?? 1, transform: [{ rotate: `${e.rotation}deg` }] }, shadowStyle(shadowOf(e), k)]}>
      <ElementBody e={e} ctx={ctx} />
    </View>)}
  </View>;
}
