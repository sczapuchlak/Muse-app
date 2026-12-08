import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canvasOf, isBook, periodLabel, type VisionBoard } from '@/lib/vision-boards/model';
import { coverBoard } from '@/lib/vision-boards/covers';
import { pageBoard } from '@/lib/vision-boards/book';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Card } from '@native/components/Surfaces';
import { tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { BackPill, Btn, Quiet } from '../compass/stories/parts';
import { BoardPreview } from './BoardPreview';
import { BoardEditor } from './editor/BoardEditor';

/**
 * An open Vision on iPhone and iPad: the board itself at full width (pinch to zoom, as the editor's canvas), or a Book's
 * cover and pages, with the web's Book reader. Arranging pieces is the editor's work (see the native notes).
 */
export function BoardView({ board, onBack, onDetails, detailsSheet }: { board: VisionBoard; onBack: () => void; onDetails: () => void; detailsSheet: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, book = isBook(board), pages = board.pages ?? [], page = canvasOf(board);
  const [w, setW] = useState(0), [reading, setReading] = useState<number | null>(null), [editing, setEditing] = useState(false);
  const cover = useMemo(() => coverBoard(board.cover ?? { preset: 'classic', title: board.title, palette: 0 }, page), [board, page]);
  const period = periodLabel(board.period, board.periodStart);
  const meta = [board.theme, period, book ? `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}` : `${board.elements.length} ${board.elements.length === 1 ? 'piece' : 'pieces'}`].filter(Boolean).join(' · ');
  const fit = Math.min(w, (w * page.h) / page.w > 620 ? (620 * page.w) / page.h : w);
  return <View style={{ gap: 10 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <BackPill label="Visions" onPress={onBack} />
      <View style={{ flex: 1 }} />
      {book && <Btn icon="bookmark" label="Read" onPress={() => setReading(-1)} />}
      <Btn icon="edit" label="Details" onPress={onDetails} />
      <Btn icon="sparkle" label="Edit" onPress={() => setEditing(true)} />
    </View>
    {editing && <BoardEditor initial={board} onClose={() => setEditing(false)} />}
    <View style={{ gap: 2 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: c.text }}>{board.title}</Text>
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: c.muted }}>{meta}</Text>
      {board.description ? <Text style={{ fontSize: 14, lineHeight: 20, color: c.text, marginTop: 4 }}>{board.description}</Text> : null}
    </View>
    {w > 0 && !book && <ZoomBoard board={board} width={fit} />}
    {w > 0 && book && <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Read ${board.title}`} onPress={() => { tap(); setReading(-1); }} style={{ alignSelf: 'center' }}>
        <View style={{ borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', shadowColor: '#140a28', shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 12 } }}>
          <BoardPreview board={{ size: board.size, canvas: board.canvas, ...cover }} width={Math.min(fit, 300)} quality="auto" />
        </View>
      </Pressable>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted, marginTop: 6 }}>Pages</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 4 }}>
        {pages.map((p, i) => <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Read from ${p.title}`} onPress={() => { tap(); setReading(i); }} style={{ width: 118, gap: 4 }}>
          <View style={{ borderRadius: 4, overflow: 'hidden', borderWidth: 0.5, borderColor: c.border }}><BoardPreview board={pageBoard(board, p)} width={118} /></View>
          <Text numberOfLines={1} style={{ fontSize: 12, color: c.text }}><Text style={{ color: c.muted }}>{i + 1}  </Text>{p.title}</Text>
        </Pressable>)}
      </ScrollView>
    </>}
    {reading !== null && <BookReader board={board} startAt={reading} onClose={() => setReading(null)} />}
    {detailsSheet}
  </View>;
}

/** The board at full width; pinch (iOS) or double-tap to look closer, as the editor's canvas zooms. */
function ZoomBoard({ board, width }: { board: VisionBoard; width: number }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null), [zoomed, setZoomed] = useState(false), box = canvasOf(board), h = (width * box.h) / box.w;
  const last = useRef(0);
  return <View style={{ alignSelf: 'center', width, height: h, borderRadius: 14, overflow: 'hidden', shadowColor: '#2a1838', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } }}>
    <ScrollView ref={ref} maximumZoomScale={4} minimumZoomScale={1} bouncesZoom centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}
      onScroll={(e) => setZoomed((e.nativeEvent.zoomScale ?? 1) > 1.01)} scrollEventThrottle={64} style={{ width, height: h }}>
      <Pressable onPress={() => { const now = Date.now(); if (now - last.current < 300) { (ref.current as unknown as { scrollResponderZoomTo?: (r: object) => void })?.scrollResponderZoomTo?.(zoomed ? { x: 0, y: 0, width, height: h, animated: true } : { x: width / 4, y: h / 4, width: width / 2, height: h / 2, animated: true }); } last.current = now; }}>
        <BoardPreview board={board} width={width} quality="auto" />
      </Pressable>
    </ScrollView>
  </View>;
}

const STARS: [number, number, number, number][] = Array.from({ length: 46 }, (_, i) => { const r = (n: number) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1; return [r(1) * 100, r(2) * 100, 1 + r(3) * 2.4, r(4) * 6]; });
/**
 * BookReader: reading a finished Book. The cover first, then single pages (two-page spreads when the screen is wide), a
 * gentle page-turn (none with Reduce Motion), Contents to jump anywhere, and swiping. Nothing here edits.
 */
export function BookReader({ board, startAt = -1, onClose }: { board: VisionBoard; startAt?: number; onClose: () => void }) {
  const insets = useSafeAreaInsets(), { width: vw, height: vh } = useWindowDimensions();
  const pages = useMemo(() => board.pages ?? [], [board.pages]), page = canvasOf(board);
  const cover = useMemo(() => coverBoard(board.cover ?? { preset: 'classic', title: board.title, palette: 0 }, page), [board, page]);
  const wide = vw >= 860 && vw / Math.max(1, vh - 140) > (page.w / page.h) * 1.35;
  const sheets: number[][] = useMemo(() => wide ? [[-1], ...Array.from({ length: Math.ceil(pages.length / 2) }, (_, i) => pages.slice(i * 2, i * 2 + 2).map((_, k) => i * 2 + k))] : [[-1], ...pages.map((_, i) => [i])], [wide, pages]);
  const sheetOf = (p: number) => Math.max(0, sheets.findIndex((s) => s.includes(p)));
  const [at, setAt] = useState(() => sheetOf(startAt)), [contents, setContents] = useState(false);
  const anim = useRef(new Animated.Value(1)).current, dir = useRef<1 | -1>(1), [still, setStill] = useState(false);
  useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then(setStill); }, []);
  const show = (n: number, d: 1 | -1) => { dir.current = d; setAt(n); if (still) return; anim.setValue(0); Animated.timing(anim, { toValue: 1, duration: 500, useNativeDriver: true }).start(); };
  const turn = (d: 1 | -1) => { const n = Math.max(0, Math.min(sheets.length - 1, at + d)); if (n !== at) { tap(); show(n, d); } };
  const jump = (p: number) => { const n = sheetOf(p); show(n, n >= at ? 1 : -1); setContents(false); };
  const sheet = sheets[Math.min(at, sheets.length - 1)] ?? [-1];
  const maxW = (vw - (wide ? 140 : 24)) / (wide ? 2 : 1), maxH = vh - insets.top - insets.bottom - 150, scale = Math.min(maxW / page.w, maxH / page.h), pw = Math.floor(page.w * scale), ph = Math.floor(page.h * scale);
  const draw = (p: number) => p < 0 ? { size: board.size, canvas: board.canvas, ...cover } : pageBoard(board, pages[p]);
  const label = (p: number) => (p < 0 ? 'Cover' : pages[p]?.title ?? `Page ${p + 1}`);
  const swipe = useRef<number | null>(null);
  const turnBtn = (d: 1 | -1) => { const off = d < 0 ? at === 0 : at >= sheets.length - 1; return <Pressable accessibilityRole="button" accessibilityLabel={d < 0 ? 'Previous page' : 'Next page'} disabled={off} onPress={() => turn(d)}
    style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,.25)', backgroundColor: 'rgba(255,255,255,.08)', alignItems: 'center', justifyContent: 'center', opacity: off ? 0.25 : 1 }}>
    <Text style={{ color: '#fff', fontSize: 26, lineHeight: 28 }}>{d < 0 ? '‹' : '›'}</Text></Pressable>; };
  return <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
    <View style={{ flex: 1, backgroundColor: '#120e18' }}>
      <View style={{ position: 'absolute', inset: 0, backgroundColor: '#1e1829' }} />
      {STARS.map(([x, y, r], i) => <View key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: r, height: r, borderRadius: r, backgroundColor: '#fff', opacity: 0.5, shadowColor: '#fff', shadowOpacity: 0.8, shadowRadius: 3 }} />)}
      <View style={{ paddingTop: Math.max(12, insets.top), paddingHorizontal: 14, paddingBottom: 8, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable accessibilityRole="button" onPress={onClose} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,.22)', backgroundColor: 'rgba(255,255,255,.1)' }}>
            <Text style={{ color: '#fff', fontSize: 15 }}>‹</Text><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: '#fff' }}>Back</Text></Pressable>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.display, fontSize: 19, color: '#fff' }}>{board.title}</Text>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: contents }} onPress={() => setContents(!contents)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,.22)', backgroundColor: 'rgba(255,255,255,.1)' }}>
            <Icon name="bookmark" size={14} color="#fff" /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: '#fff' }}>Contents</Text></Pressable>
        </View>
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.5, color: 'rgba(244,238,251,.75)' }}>{sheet.map(label).join(' · ')}</Text>
        {contents && <View style={{ position: 'absolute', right: 14, top: Math.max(12, insets.top) + 42, zIndex: 3, width: Math.min(300, vw * 0.86), maxHeight: vh * 0.6, padding: 6, borderRadius: 14, backgroundColor: '#fbf8ff', shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 20, shadowOffset: { width: 0, height: 20 } }}>
          <ScrollView>{[-1, ...pages.map((_, i) => i)].map((p) => { const on = sheet.includes(p); return <Pressable key={p} accessibilityRole="button" onPress={() => jump(p)} style={{ flexDirection: 'row', gap: 10, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 9, backgroundColor: on ? '#efe6fb' : 'transparent' }}>
            <Text style={{ minWidth: 18, color: '#8b7c9e', fontSize: 14 }}>{p < 0 ? '—' : p + 1}</Text><Text style={{ fontFamily: fonts.uiMedium, fontSize: 14, color: '#2a2135' }}>{label(p)}</Text></Pressable>; })}</ScrollView>
        </View>}
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        onTouchStart={(e) => { swipe.current = e.nativeEvent.pageX; }}
        onTouchEnd={(e) => { const x0 = swipe.current, x1 = e.nativeEvent.pageX; swipe.current = null; if (x0 !== null && Math.abs(x1 - x0) > 40) turn(x1 < x0 ? 1 : -1); }}>
        {wide && turnBtn(-1)}
        <Animated.View style={{ flexDirection: 'row', opacity: anim, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [24 * dir.current, 0] }) }], shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 20, shadowOffset: { width: 0, height: 30 } }}>
          {wide && sheet[0] === -1 && <View style={{ width: pw, height: ph }} />}
          {sheet.map((p, k) => <View key={p} style={{ width: pw, height: ph, backgroundColor: '#fff', overflow: 'hidden', borderRadius: 4, ...(p < 0 ? { borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 8, borderBottomRightRadius: 8 } : wide ? (sheet[0] !== -1 && k === 0 ? { borderTopRightRadius: 0, borderBottomRightRadius: 0 } : { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }) : {}) }}>
            <BoardPreview board={draw(p)} width={pw} quality="auto" />
            {p >= 0 && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 10, paddingHorizontal: 16, flexDirection: wide && k === 0 && sheet.length === 2 ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text numberOfLines={1} style={{ maxWidth: '70%', fontFamily: fonts.editorialItalic, fontSize: 12.5, color: 'rgba(42,33,53,.55)' }}>{wide && k === 0 && sheet.length === 2 ? board.title : pages[p]?.title}</Text>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: 'rgba(42,33,53,.55)' }}>{p + 1}</Text>
            </View>}
          </View>)}
        </Animated.View>
        {wide && turnBtn(1)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingTop: 10, paddingBottom: Math.max(12, insets.bottom) }}>
        {!wide && turnBtn(-1)}
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: 'rgba(244,238,251,.6)' }}>{at + 1} of {sheets.length} · {wide ? 'swipe or tap the arrows' : 'swipe to turn pages'}</Text>
        {!wide && turnBtn(1)}
      </View>
    </View>
  </Modal>;
}
