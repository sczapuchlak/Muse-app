import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Cover } from '@/lib/inner-compass/stories';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { canvasOf } from '@/lib/vision-boards/model';
import { displayBoard } from '@/lib/vision-boards/covers';
import { BucketPhoto } from './BucketList';
import { BoardPreview } from './vision/BoardPreview';
import { useVisionBoards } from './vision/store';

/** Accents are stored as hex so a Chapter keeps its colour in every theme (components/envision/compass/stories/Cover.tsx). */
export const accents = ['#c9a227', '#e85d75', '#8a5cf6', '#2bb5c9', '#3fa66b', '#f08a4b', '#5b7fe0', '#d4a5c9'];

/** Stories.css `.muse-cover[data-preset]`: base, three layers, ink and the default accent of each atmosphere. */
const presets: Record<Cover['preset'], { accent: string; ink: string; stars: number; bg: (a: string) => string; layers: (a: string) => string[] }> = {
  nocturne: { accent: '#d8b45a', ink: '#fdf8ee', stars: 0.75,
    bg: () => 'radial-gradient(120% 90% at 80% 0%, #3b2d7a, transparent 60%), linear-gradient(170deg, #0f1433, #1b1745 55%, #2a1c4f)',
    layers: (a) => [`radial-gradient(60% 45% at 78% 22%, ${mixColor(a, 0.35)}, transparent 70%)`,
      'radial-gradient(1px 1px at 12% 30%, #ffffff 50%, transparent 51%), radial-gradient(1.2px 1.2px at 36% 62%, #ffffff 50%, transparent 51%), radial-gradient(1px 1px at 62% 48%, #ffffff 50%, transparent 51%), radial-gradient(1.4px 1.4px at 88% 80%, #ffffff 50%, transparent 51%), radial-gradient(1px 1px at 24% 86%, #ffffff 50%, transparent 51%)',
      // Stories.css [data-l="3"]: the gold moon ring.
      `radial-gradient(circle at 82% 22%, transparent 0%, transparent 9%, ${mixColor(a, 0.8, '#ffffff')} 9.3%, ${mixColor(a, 0.8, '#ffffff')} 10.4%, transparent 10.8%)`] },
  aurora: { accent: '#7ef0c2', ink: '#fdf8ee', stars: 0.35,
    bg: () => 'linear-gradient(180deg, #071a26, #0d2a3a 60%, #132238)',
    layers: (a) => [`radial-gradient(70% 30% at 30% 30%, ${mixColor(a, 0.6)}, transparent 70%)`, 'radial-gradient(60% 26% at 70% 45%, rgba(176,124,255,0.55), transparent 70%)',
      'linear-gradient(0deg, #050f17 0%, #050f17 12%, transparent 30%)'] },
  dawn: { accent: '#f2b544', ink: '#3a1f2b', stars: 0.75,
    bg: () => 'linear-gradient(180deg, #f9d6d9 0%, #f6c3b7 45%, #f1b07f 72%, #f4c96b 100%)',
    layers: (a) => [`radial-gradient(circle at 50% 100%, ${mixColor(a, 0.95, '#ffffff')} 0%, ${mixColor(a, 0.95, '#ffffff')} 16%, ${mixColor(a, 0.4)} 26%, transparent 48%)`, 'radial-gradient(80% 50% at 15% 10%, rgba(255,255,255,0.45), transparent 70%)'] },
  atlas: { accent: '#e6c27a', ink: '#fdf8ee', stars: 0.75,
    bg: () => 'radial-gradient(90% 70% at 50% 40%, #22344a, #141d2b)',
    layers: (a) => [`radial-gradient(circle at 70% 38%, transparent 0%, transparent 22%, ${mixColor(a, 0.75)} 22.3%, ${mixColor(a, 0.75)} 22.8%, transparent 23.1%)`,
      `radial-gradient(circle at 70% 38%, transparent 0%, transparent 30%, ${mixColor(a, 0.4)} 30.2%, ${mixColor(a, 0.4)} 30.5%, transparent 30.8%)`] },
  bloom: { accent: '#e8638c', ink: '#3d1630', stars: 0.4,
    bg: () => 'linear-gradient(160deg, #fde4ec, #f8cddb 50%, #f5d6c6)',
    layers: (a) => [`radial-gradient(40% 40% at 25% 30%, ${mixColor(a, 0.45)}, transparent 70%), radial-gradient(35% 35% at 75% 65%, rgba(255,170,120,0.5), transparent 70%)`,
      'radial-gradient(18% 30% at 60% 20%, rgba(255,255,255,0.7), transparent 70%), radial-gradient(14% 22% at 30% 75%, rgba(255,255,255,0.5), transparent 70%)',
      `radial-gradient(circle at 85% 15%, ${mixColor(a, 0.7, '#ffffff')} 0%, ${mixColor(a, 0.7, '#ffffff')} 3%, transparent 3.5%), radial-gradient(circle at 12% 52%, ${mixColor(a, 0.5, '#ffffff')} 0%, ${mixColor(a, 0.5, '#ffffff')} 2%, transparent 2.4%)`] },
  eclipse: { accent: '#f0c35a', ink: '#fdf8ee', stars: 0.3,
    bg: () => 'radial-gradient(80% 70% at 50% 40%, #1c1712, #08070a)',
    layers: (a) => [`radial-gradient(circle at 50% 38%, #050405 0%, #050405 15%, ${mixColor(a, 0.95, '#ffffff')} 15.6%, ${mixColor(a, 0.55)} 17.5%, ${mixColor(a, 0.14)} 26%, transparent 40%)`] },
};
export const coverInk = (c: Cover) => (c.image || c.board ? '#fdf8ee' : presets[c.preset].ink);

/**
 * A Chapter, Experience or Collection cover: six atmospheres drawn from the web's CSS gradients (CssGradient renders
 * them exactly), an optional accent, or the person's own photo. The title is real text set over it by the caller.
 * A Vision as cover is drawn live from the board (a link, never copied), fitted whole on the dark Vision frame.
 */
export function CoverArt({ cover, style, children, radius = 0 }: { cover: Cover; style?: StyleProp<ViewStyle>; children?: React.ReactNode; radius?: number }) {
  const p = presets[cover.preset], accent = cover.accent ?? p.accent;
  const boards = useVisionBoards().boards, board = !cover.image && cover.board ? boards.find((b) => b.id === cover.board!.id) : undefined;
  const photo = !!cover.image, vision = !photo && !!board;
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius }, style]}>
      {photo ? <BucketPhoto image={cover.image!} style={{ position: 'absolute', inset: 0 }} />
        : vision ? <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ position: 'absolute', inset: 0, backgroundColor: '#16131f', alignItems: 'center', justifyContent: 'center' }}>
          {box.w > 0 && board ? (() => { const d = displayBoard(board), c = canvasOf(d); return <BoardPreview board={d} width={Math.min(box.w, (box.h * c.w) / c.h)} />; })() : null}
        </View>
        : <CssGradient css={[...p.layers(accent)].join(', ') + ', ' + p.bg(accent)} style={{ position: 'absolute', inset: 0 }} />}
      {!photo && !vision ? (
        <Svg style={{ position: 'absolute', inset: 0, opacity: p.stars }} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Path d="M18 22 30 30 44 18 58 34 72 26" fill="none" stroke={accent} strokeWidth={0.5} strokeDasharray="1 1.2" />
          {[[18, 22, 0.9], [30, 30, 0.7], [44, 18, 1.1], [58, 34, 0.8], [72, 26, 0.9], [84, 60, 0.6], [12, 70, 0.6], [66, 78, 0.5]].map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} fill={cover.preset === 'dawn' ? '#ffffff' : accent} />)}
        </Svg>
      ) : null}
      {photo || vision ? <CssGradient css="linear-gradient(180deg, rgba(10,8,20,0.05) 30%, rgba(10,8,20,0.72))" style={{ position: 'absolute', inset: 0 }} /> : null}
      {children}
    </View>
  );
}
