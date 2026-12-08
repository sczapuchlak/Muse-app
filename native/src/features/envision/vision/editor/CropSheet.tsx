import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Image as SvgImage, Path } from 'react-native-svg';
import { cropRect, withCropShape, type Crop, type ImageElement } from '@/lib/vision-boards/model';
import { cropShapes, scalePath, shapePaths, type CropShape } from '@/lib/vision-boards/shapes';
import { Text } from '@native/components/Text';
import { Sheet } from '@native/components/Screen';
import { MuseButton } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { useBoardImage } from '../BoardPreview';
import { Slider, Small, SmallChip, TextAction } from './kit';

/**
 * CropSheet (#118 §7): choose a preset shape, zoom, and drag the photo inside it. Nothing is cut: the crop is stored
 * on the element and can be changed or reset at any time; the original image stays untouched.
 */
export function CropSheet({ element, onApply, onClose }: { element: ImageElement; onApply: (e: ImageElement) => void; onClose: () => void }) {
  const { theme } = useTheme();
  const [draft, setDraft] = useState<ImageElement>(element);
  const url = useBoardImage(element.image.path);
  const ratio = (shape: CropShape) => cropShapes.find((s) => s.id === shape)!.ratio;
  const view = 300, k = view / Math.max(draft.w, draft.h), fw = draft.w * k, fh = draft.h * k;
  const r = cropRect({ w: fw, h: fh }, { width: element.image.width, height: element.image.height }, draft.crop);
  const setCrop = (patch: Partial<Crop>) => setDraft((d) => ({ ...d, crop: { ...d.crop, ...patch } }));
  const live = useRef({ crop: draft.crop, span: { x: 0, y: 0 } });
  live.current.span = { x: (r.w - fw) / 2, y: (r.h - fh) / 2 };
  const drag = useRef<Crop | null>(null);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { drag.current = live.current.crop; },
    onPanResponderMove: (_, gs) => { const d = drag.current, sp = live.current.span; if (!d) return; setCrop({ x: sp.x ? Math.max(-1, Math.min(1, d.x + gs.dx / sp.x)) : 0, y: sp.y ? Math.max(-1, Math.min(1, d.y + gs.dy / sp.y)) : 0 }); },
    onPanResponderRelease: () => { drag.current = null; },
  }), []);
  live.current.crop = draft.crop;
  const nudge = (dx: number, dy: number) => setCrop({ x: Math.max(-1, Math.min(1, draft.crop.x + dx)), y: Math.max(-1, Math.min(1, draft.crop.y + dy)) });
  const d = scalePath(shapePaths[draft.crop.shape], fw, fh);
  return <Sheet visible title="Crop & shape" onClose={onClose} onDone={() => onApply(draft)} doneLabel="Apply" scrollEnabled={false}>
    <View style={{ gap: 14 }}>
      <View accessibilityLabel="Shape" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {cropShapes.map((s) => <SmallChip key={s.id} label={s.label} selected={draft.crop.shape === s.id} onPress={() => setDraft((x) => withCropShape(x, s.id, ratio(s.id)))} />)}
      </View>
      <View style={{ height: view + 20, alignItems: 'center', justifyContent: 'center' }}>
        {url === null ? <Small>This image couldn’t load. Try again in a moment.</Small> : !url ? <Small>Loading…</Small> :
          <View {...pan.panHandlers} accessibilityLabel="Drag to move the photo inside the shape" style={{ width: fw, height: fh }}>
            <Svg width={fw} height={fh} viewBox={`0 0 ${fw} ${fh}`} style={{ overflow: 'visible' }}>
              <Defs><ClipPath id="vision-crop-clip"><Path d={d} /></ClipPath></Defs>
              <SvgImage href={{ uri: url }} x={r.x} y={r.y} width={r.w} height={r.h} opacity={0.28} preserveAspectRatio="none" />
              <G clipPath="url(#vision-crop-clip)"><SvgImage href={{ uri: url }} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="none" /></G>
              <Path d={d} fill="none" stroke="#8050cf" strokeWidth={1.5} strokeDasharray="6 4" />
            </Svg>
          </View>}
      </View>
      <Slider label="Zoom" min={1} max={4} step={0.01} value={draft.crop.zoom} onChange={(zoom) => setCrop({ zoom })} format={(v) => `${v.toFixed(2)}×`} />
      <View accessibilityLabel="Move the photo" style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        {([['←', 'left', -0.1, 0], ['↑', 'up', 0, -0.1], ['↓', 'down', 0, 0.1], ['→', 'right', 0.1, 0]] as const).map(([g, n, dx, dy]) =>
          <MuseButton key={n} height={38} accessibilityLabel={`Move photo ${n}`} label={g} onPress={() => nudge(dx, dy)} style={{ width: 44, paddingHorizontal: 0 }} />)}
        <TextAction label="Reset" onPress={() => setCrop({ zoom: 1, x: 0, y: 0 })} />
      </View>
      <Text style={{ fontSize: 13, lineHeight: 18, color: theme.c.muted }}>Drag the photo to choose what shows. The original is kept, so you can change this later.</Text>
    </View>
  </Sheet>;
}
