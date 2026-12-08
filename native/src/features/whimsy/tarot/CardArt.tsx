import React, { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { Image as RNImage, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Defs, FeColorMatrix, Filter, Image as SvgImage, RadialGradient, Rect, Stop } from 'react-native-svg';
import { tarotById, type TarotCard, type TarotOrientation } from '@/lib/whimsy/tarot';
import { Text } from '@native/components/Text';
import { MuseStar, mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { TarotCardBack, cardBackStyles, type CardBackStyle } from '../TarotCardBack';
import { tarotArt } from './art';

/**
 * components/whimsy/TarotCardArt + tarot/TarotCardFace (#186): the 1909 Rider–Waite–Smith scan, printed in one of seven
 * face styles. Classic is the untouched scan. The others are the web's live CSS treatments, rebuilt from the same
 * numbers: the image filter chain (hue-rotate, saturate, contrast, brightness, invert, grayscale) becomes one SVG
 * colour matrix, and the ::before/::after layers become blended overlays (mix-blend-mode) with their inset frames.
 */
export const cardFaceStyles = [
  { id: 'classic', name: 'Classic 1909', note: 'The original hand-colored printing' },
  { id: 'prism', name: 'Prism Foil', note: 'Candy-bright holographic foil' },
  { id: 'parlour', name: 'Blush Parlour', note: 'Hot-pink grounds in a gilt frame' },
  { id: 'boho', name: 'Boho Bloom', note: 'Apricot and coral, drawn in plum' },
  { id: 'moonmilk', name: 'Moonmilk', note: 'Dreamy pastel watercolor under a full moon' },
  { id: 'gilded', name: 'Gilded Night', note: 'Gold engraving and jewel tones on black' },
  { id: 'moonlit', name: 'Moonlit Rose Gold', note: 'Rose-gold linework on a starlit night' },
] as const;
export type CardFaceStyle = typeof cardFaceStyles[number]['id'];
export const cardFaceName = (s: CardFaceStyle) => cardFaceStyles.find((x) => x.id === s)?.name ?? 'Classic 1909';

// ---------- Device preferences (the web keeps both in localStorage under the same keys) ----------
type Prefs = { face: CardFaceStyle; back: CardBackStyle };
let prefs: Prefs = { face: 'classic', back: 'midnight' };
const subs = new Set<() => void>();
let loaded = false;
function load() {
  if (loaded) return; loaded = true;
  void AsyncStorage.multiGet(['muse-tarot-card-face', 'muse-tarot-card-back']).then(([[, f], [, b]]) => {
    prefs = { face: cardFaceStyles.some((x) => x.id === f) ? f as CardFaceStyle : 'classic', back: cardBackStyles.some((x) => x.id === b) ? b as CardBackStyle : 'midnight' };
    for (const s of subs) s();
  }).catch(() => undefined);
}
export function useTarotPrefs() { load(); return useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => prefs); }
export function setTarotPref<K extends keyof Prefs>(k: K, v: Prefs[K]) { prefs = { ...prefs, [k]: v }; for (const s of subs) s(); void AsyncStorage.setItem(k === 'face' ? 'muse-tarot-card-face' : 'muse-tarot-card-back', v).catch(() => undefined); }
/** The face-down card in the person's chosen back. */
export function CardBack({ width, label }: { width: number; label?: string }) {
  const { back } = useTarotPrefs();
  return <TarotCardBack style={back} label={label} width={width} height={Math.round(width * 375 / 220)} />;
}

// ---------- CSS filter functions as 5×5 colour matrices (sRGB, 0–1 offsets) ----------
type M = number[][];
const I = (): M => [[1, 0, 0, 0, 0], [0, 1, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]];
const mul = (a: M, b: M): M => a.map((r) => b[0]!.map((_, j) => r.reduce((s, v, k) => s + v * b[k]![j]!, 0)));
const hue = (deg: number): M => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0], [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0, 0], [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]]; };
const sat = (v: number): M => [[0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0, 0], [0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0, 0], [0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]];
const con = (v: number): M => { const o = (1 - v) / 2; return [[v, 0, 0, 0, o], [0, v, 0, 0, o], [0, 0, v, 0, o], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]]; };
const bri = (v: number): M => [[v, 0, 0, 0, 0], [0, v, 0, 0, 0], [0, 0, v, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]];
const inv = (): M => [[-1, 0, 0, 0, 1], [0, -1, 0, 0, 1], [0, 0, -1, 0, 1], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]];
const gray = (): M => [[0.2126, 0.7152, 0.0722, 0, 0], [0.2126, 0.7152, 0.0722, 0, 0], [0.2126, 0.7152, 0.0722, 0, 0], [0, 0, 0, 1, 0], [0, 0, 0, 0, 1]];
/** CSS applies filter functions left to right, so each later matrix multiplies on the left. */
const chain = (...fs: M[]) => fs.reduce((acc, f) => mul(f, acc), I()).slice(0, 4).flat().join(' ');
const filters: Partial<Record<CardFaceStyle, string>> = {
  prism: chain(hue(-75), sat(1.75), con(1.12)),
  parlour: chain(hue(-85), sat(2.1), con(1.18)),
  boho: chain(gray(), con(1.7), bri(1.18)),
  moonmilk: chain(sat(0.5), con(0.7), bri(1.28)),
  gilded: chain(inv(), hue(180), sat(2.2), con(2.3), bri(0.9)),
  moonlit: chain(gray(), bri(1.2), con(4), inv()),
};

type Blend = ViewStyle['mixBlendMode'];
const layer = (css: string, blend: Blend, opacity = 1, key?: string) => <View key={key ?? css} pointerEvents="none" style={{ position: 'absolute', inset: 0, mixBlendMode: blend, opacity }}><CssGradient css={css} style={{ position: 'absolute', inset: 0 }} /></View>;
/** box-shadow: inset 0 0 0 Npx colour — a ring N px in from the edge. */
const ring = (at: number, width: number, color: string, r: number) => <View key={`${at}-${color}`} pointerEvents="none" style={{ position: 'absolute', top: at, left: at, right: at, bottom: at, borderWidth: width, borderColor: color, borderRadius: Math.max(0, r - at) }} />;
function Dots({ w, h, dots, blend }: { w: number; h: number; dots: { x: number; y: number; r: number; c: string }[]; blend: Blend }) {
  return <View pointerEvents="none" style={{ position: 'absolute', inset: 0, mixBlendMode: blend }}><Svg width={w} height={h}>{dots.map((d, i) => <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.c} />)}</Svg></View>;
}
/** A repeating background dot (radial-gradient … 0 0/sx sy) laid out over the card. */
const tile = (w: number, h: number, sx: number, sy: number, ox: number, oy: number, px: number, py: number, r: number, c: string) => { const out: { x: number; y: number; r: number; c: string }[] = []; for (let y = oy; y < h; y += sy) for (let x = ox; x < w; x += sx) out.push({ x: x + px * sx, y: y + py * sy, r, c }); return out; };

function Face({ card, style, w, h, onError }: { card: TarotCard; style: CardFaceStyle; w: number; h: number; onError: () => void }) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const src = tarotArt[card.id];
  if (style === 'classic') return <RNImage source={src} onError={onError} resizeMode="cover" style={{ width: w, height: h }} accessibilityIgnoresInvertColors />;
  const pad = style === 'parlour' ? Math.round(w * 0.06) : 0, iw = w - pad * 2, ih = h - pad * 2, r = 10;
  const uri = RNImage.resolveAssetSource(src)?.uri;
  const image = <Svg width={iw} height={ih} style={{ position: 'absolute', left: pad, top: pad, borderRadius: style === 'parlour' ? 3 : 0, overflow: 'hidden' }}>
    <Defs><Filter id={`f${id}`} x="0" y="0" width="1" height="1" filterUnits="objectBoundingBox"><FeColorMatrix type="matrix" values={filters[style]!} /></Filter></Defs>
    <SvgImage href={uri ? { uri } : src} x={0} y={0} width={iw} height={ih} preserveAspectRatio="xMidYMid slice" filter={`url(#f${id})`} />
  </Svg>;
  const base: Record<Exclude<CardFaceStyle, 'classic'>, string> = { prism: '#f6d6ff', parlour: '', boho: '', moonmilk: '#e9fbf8', gilded: '#07060c', moonlit: '#0d0a14' };
  return <View style={{ width: w, height: h, borderRadius: r, overflow: 'hidden', isolation: 'isolate', backgroundColor: base[style] || undefined }}>
    {style === 'parlour' && <CssGradient css="linear-gradient(135deg, #f6dc8c, #e8a7c8 50%, #f3d27a)" style={{ position: 'absolute', inset: 0 }} />}
    {style === 'boho' ? <><CssGradient css="linear-gradient(165deg, #ffb347, #ff7a3d 45%, #ff6f91)" style={{ position: 'absolute', inset: 0 }} /><View style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply' }}>{image}</View></> : image}
    {style === 'prism' && <>{layer('linear-gradient(150deg, #ff6fcf 0%, #c08bff 28%, #7fe3ff 52%, #b8ff9a 72%, #ff8fd0 100%)', 'soft-light', 0.9)}
      {layer('linear-gradient(150deg, #ff9fe0, #c9a8ff, #9ff0ff, #ffd6f2)', 'screen', 0.3)}{ring(0, 3, 'rgba(255,170,230,.75)', r)}{ring(3, 1, 'rgba(255,255,255,.6)', r)}</>}
    {style === 'parlour' && <><Dots w={w} h={h} blend="soft-light" dots={tile(w, h, 6, 6, 0, 0, 0.5, 0.5, 0.8, 'rgba(255,255,255,.9)')} />{ring(0, 1, '#b98a2f', r)}{ring(6, 1, 'rgba(185,138,47,.8)', r)}</>}
    {style === 'boho' && <><View pointerEvents="none" style={{ position: 'absolute', inset: 0, backgroundColor: '#2b1350', mixBlendMode: 'lighten' }} />
      <Dots w={w} h={h} blend="normal" dots={[{ x: w * 0.2, y: h * 0.12, r: 2.3, c: '#9ff0e0' }, { x: w * 0.82, y: h * 0.1, r: 1.9, c: '#fff3b0' }, { x: w * 0.88, y: h * 0.7, r: 1.7, c: '#9ff0e0' }]} />{ring(0, 4, '#ffe9c7', r)}{ring(4, 1, '#2b1350', r)}</>}
    {style === 'moonmilk' && <>{layer('linear-gradient(165deg, #7fe8d8, #b9a6ff 50%, #ffaed8)', 'color', 0.85)}
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen' }}><Svg width={w} height={h}><Defs>
        <RadialGradient id={`m${id}`} cx={w * 0.68} cy={h * 0.16} r={Math.max(w, h) * 0.3} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#fffff0" stopOpacity={0.9} /><Stop offset="0.53" stopColor="#fffff0" stopOpacity={0.25} /><Stop offset="1" stopColor="#fffff0" stopOpacity={0} /></RadialGradient>
        <RadialGradient id={`v${id}`} cx="50%" cy="50%" rx="50%" ry="50%"><Stop offset="0.5" stopColor="#fff" stopOpacity={0} /><Stop offset="1" stopColor="#fff" stopOpacity={0.6} /></RadialGradient></Defs>
        <Rect width={w} height={h} fill={`url(#m${id})`} /><Rect width={w} height={h} fill={`url(#v${id})`} /><Circle cx={w * 0.2} cy={h * 0.3} r={1} fill="#fff" /><Circle cx={w * 0.8} cy={h * 0.45} r={1.2} fill="#fff" /></Svg></View></>}
    {style === 'gilded' && <>{layer('linear-gradient(160deg, #fff1c1, #f0c86a 40%, #ffe09a 60%, #d9a24a)', 'multiply')}
      <Dots w={w} h={h} blend="screen" dots={[...tile(w, h, 31, 37, 0, 0, 0.3, 0.4, 1.3, 'rgba(255,215,120,.95)'), ...tile(w, h, 19, 23, 5, 9, 0.6, 0.2, 0.9, 'rgba(255,226,150,.8)'), ...tile(w, h, 43, 53, 11, 3, 0.5, 0.5, 1.4, 'rgba(255,110,190,.85)'), ...tile(w, h, 47, 41, 23, 17, 0.5, 0.5, 1.3, 'rgba(110,220,255,.85)'), ...tile(w, h, 37, 59, 7, 29, 0.5, 0.5, 1.2, 'rgba(190,140,255,.85)')]} />
      {ring(0, 1, '#e9c46a', r)}{ring(1, 4, '#07060c', r)}{ring(5, 1, 'rgba(233,196,106,.9)', r)}</>}
    {style === 'moonlit' && <>{layer('linear-gradient(160deg, #ffe3d3 0%, #f2b49b 35%, #e59a8c 55%, #ffd9c2 75%, #c9877a 100%)', 'multiply')}
      <Dots w={w} h={h} blend="screen" dots={[[0.14, 0.09, 1.2], [0.86, 0.15, 1.4], [0.72, 0.06, 1], [0.09, 0.44, 1], [0.92, 0.52, 1.2], [0.24, 0.76, 0.9], [0.8, 0.8, 1.1]].map(([x, y, rr]) => ({ x: x! * w, y: y! * h, r: rr!, c: '#ffe8dc' }))} />
      {ring(0, 1.5, '#e9b4a0', r)}</>}
  </View>;
}

/** One card's art. Reversed cards turn the art (not the frame) upside down, as on the web. */
export function CardArt({ card, orientation = 'upright', width, face, radius, style }: { card: TarotCard; orientation?: TarotOrientation; width: number; face?: CardFaceStyle; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  const chosen = useTarotPrefs().face, f = face ?? chosen, h = Math.round(width * 572 / 330);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [card.id]);
  if (failed || !tarotArt[card.id]) return <View accessibilityRole="image" accessibilityLabel={`${card.name} artwork unavailable`} style={[{ width, height: h, borderRadius: radius ?? 10, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8, backgroundColor: theme.c.surfaceSubtle, borderWidth: 1, borderColor: theme.c.border }, style]}>
    <MuseStar size={Math.min(34, width / 3)} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 12, textAlign: 'center', color: theme.c.text }}>{card.name}</Text>
    {width > 120 && <Text style={{ fontSize: 11, textAlign: 'center', color: theme.c.muted }}>Artwork could not load. You can still explore its written meaning.</Text>}</View>;
  return <View accessibilityRole="image" accessibilityLabel={`${card.name}, Rider–Waite–Smith 1909 illustration${f === 'classic' ? '' : `, ${cardFaceName(f)} style`}${orientation === 'reversed' ? ', reversed' : ''}`}
    style={[{ width, height: h, borderRadius: radius ?? 10, overflow: 'hidden' }, style]}>
    <View style={{ transform: orientation === 'reversed' ? [{ rotate: '180deg' }] : undefined }}><Face card={card} style={f} w={width} h={h} onError={() => setFailed(true)} /></View>
  </View>;
}

/** tarot/CardFacePicker + CardBackPicker: radio rows of real Fool cards in each face, and each card back. */
export function CardFacePicker() {
  const { theme } = useTheme();
  const { face } = useTarotPrefs(), fool = tarotById('tarot-major-00');
  return <View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderColor: theme.c.border }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: theme.c.text }}>Card faces</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} accessibilityRole="radiogroup">
      {cardFaceStyles.map((s) => <PickerTile key={s.id} on={face === s.id} label={s.name} onPress={() => setTarotPref('face', s.id)}>{fool && <CardArt card={fool} face={s.id} width={44} radius={5} />}</PickerTile>)}
    </ScrollView>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: theme.c.muted }}>The same 1909 artwork, printed seven ways. Saved on this device.</Text>
  </View>;
}
export function CardBackPicker() {
  const { theme } = useTheme();
  const { back } = useTarotPrefs();
  return <View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderColor: theme.c.border }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: theme.c.text }}>Card back</Text>
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {cardBackStyles.map((s) => <PickerTile key={s.id} on={back === s.id} label={s.name} grow onPress={() => setTarotPref('back', s.id)}><TarotCardBack style={s.id} width={44} height={75} /></PickerTile>)}
    </View>
  </View>;
}
function PickerTile({ on, label, onPress, children, grow }: { on: boolean; label: string; onPress: () => void; children: React.ReactNode; grow?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={() => { tap(); onPress(); }}
    style={{ width: grow ? '31.5%' : 84, alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 4, borderRadius: 12, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: on ? mixColor(c.primary, 0.12, c.surfaceSubtle) : c.surfaceSubtle }}>
    <View style={{ borderRadius: 5, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 5, shadowOffset: { width: 0, height: 4 } }}>{children}</View>
    <Text numberOfLines={2} style={{ fontFamily: fonts.uiSemibold, fontSize: 11, lineHeight: 13, textAlign: 'center', color: c.text }}>{label}</Text>
  </Pressable>;
}
