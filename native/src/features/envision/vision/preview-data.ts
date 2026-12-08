import { parseElements, parsePages, type VisionBoard } from '@/lib/vision-boards/model';

/**
 * Development-only Visions (EXPO_PUBLIC_MUSE_PREVIEW=1): one board using every element kind the renderer draws without
 * private photos (pattern background, decorative shapes, typography, stickers, library pieces with die-cut outlines and
 * finishes), a Book with a cover preset and two pages, and an empty board.
 */
export function previewBoards(): VisionBoard[] {
  const t = (d: number) => new Date(Date.UTC(2026, 11, d, 15)).toISOString();
  const board: VisionBoard = {
    id: 'vb000001-0000-4000-8000-000000000001', title: 'My 2027 Vision', description: 'Soft mornings, brave work, a passport full of stamps.', theme: 'Becoming Her',
    period: 'year', periodStart: '2027-01-01', size: 'landscape',
    background: { kind: 'pattern', paint: { kind: 'pattern', pattern: { source: 'builtin', id: 'pattern/girly-romantic/tiny-hearts' }, scale: 1.4, rotation: 0, x: 0, y: 0, base: '#fff4f6' } },
    elements: parseElements([
      { id: 'p1', kind: 'shape', shape: 'torn', x: 430, y: 420, w: 560, h: 460, rotation: -4, fill: { kind: 'pattern', pattern: { source: 'builtin', id: 'texture/paper/linen' }, scale: 2, rotation: 0, x: 0, y: 0 }, shadowStyle: { color: '#1b1027', blur: 26, x: 0, y: 12, opacity: 0.25 } },
      { id: 'p2', kind: 'shape', shape: 'scallop-circle', x: 1180, y: 360, w: 420, h: 420, rotation: 6, fill: { kind: 'gradient', gradient: { colors: ['#ffcf99', '#ff8fab'], angle: 135 } }, finish: { kind: 'glossy', intensity: 0.7 } },
      { id: 'p3', kind: 'text', text: 'Dream big', font: 'editorial', italic: true, size: 128, color: '#7a3e52', align: 'center', x: 1180, y: 360, w: 400, h: 170, rotation: 6 },
      { id: 'p4', kind: 'text', text: 'SOFT MORNINGS · BRAVE WORK', family: 'Montserrat', weight: 600, size: 34, letterSpacing: 0.22, color: '#5e3550', align: 'center', x: 430, y: 330, w: 460, h: 110, rotation: -4 },
      { id: 'p5', kind: 'text', text: 'Write the first page.\nThen the next.', family: 'Lora', size: 40, lineHeight: 1.5, color: '#3b3a36', align: 'left', x: 430, y: 480, w: 440, h: 140, rotation: -4, role: 'p' },
      { id: 'p6', kind: 'piece', piece: 'illustration/whimsy/ringed-planet', x: 820, y: 900, w: 360, h: 300, rotation: -8, outline: { color: '#ffffff', width: 14 }, finish: { kind: 'holo', intensity: 0.6 } },
      { id: 'p7', kind: 'piece', piece: 'washi/celestial/starry-night-tape', x: 430, y: 200, w: 360, h: 80, rotation: -10 },
      { id: 'p8', kind: 'sticker', sticker: 'sparkle', color: '#e9b44c', x: 1420, y: 170, w: 110, h: 110, rotation: 0 },
      { id: 'p9', kind: 'sticker', sticker: 'heart', color: '#ff8fab', paint: { kind: 'gradient', gradient: { colors: ['#ff8fab', '#b5677d'], angle: 135 } }, x: 1300, y: 940, w: 160, h: 160, rotation: 12, finish: { kind: 'glossy', intensity: 0.8 } },
      { id: 'p10', kind: 'sticker', sticker: 'squiggle', color: '#7597de', x: 1180, y: 640, w: 260, h: 110, rotation: 0 },
      { id: 'p11', kind: 'shape', shape: 'ticket', x: 300, y: 980, w: 420, h: 180, rotation: 4, fill: { kind: 'solid', color: '#2b1055' }, stroke: { paint: { kind: 'solid', color: '#e9c46a' }, width: 6 } },
      { id: 'p12', kind: 'text', text: 'Paris · Spring', font: 'label', size: 42, color: '#e9c46a', align: 'center', x: 300, y: 980, w: 360, h: 70, rotation: 4, glow: { color: '#e9c46a', blur: 18 } },
      { id: 'p13', kind: 'sticker', sticker: 'mark:favorite', color: '#b5677d', x: 1500, y: 620, w: 90, h: 90, rotation: -8 },
      { id: 'p14', kind: 'piece', piece: 'sticker/sparkles/holo-heart', x: 1040, y: 1060, w: 150, h: 150, rotation: 10 },
    ]),
    revision: 3, createdAt: t(1), updatedAt: t(6),
  };
  const pages = parsePages([
    { id: 'pg1', title: 'Arrival', background: { kind: 'gradient', gradient: { colors: ['#fde2e4', '#e2ece9', '#fff1e6'], angle: 135 } }, elements: [
      { id: 'q1', kind: 'text', text: 'Arrival', family: 'Playfair Display', weight: 700, size: 112, color: '#2a2135', align: 'center', x: 600, y: 260, w: 900, h: 160, rotation: 0, role: 'h1' },
      { id: 'q2', kind: 'piece', piece: 'illustration/whimsy/daisy', x: 600, y: 860, w: 520, h: 520, rotation: -6, outline: { color: '#ffffff', width: 12 } },
    ] },
    { id: 'pg2', title: 'Cafés', background: { kind: 'solid', color: '#fbf7f0' }, elements: [
      { id: 'q3', kind: 'shape', shape: 'label', x: 600, y: 500, w: 760, h: 360, rotation: 0, fill: { kind: 'solid', color: '#f5dde0' }, stroke: { paint: { kind: 'solid', color: '#b5677d' }, width: 6 } },
      { id: 'q4', kind: 'text', text: 'Croissants at nine,\nletters at noon.', family: 'Pinyon Script', size: 74, color: '#7a3e52', align: 'center', x: 600, y: 500, w: 680, h: 240, rotation: 0 },
    ] },
  ]);
  const book: VisionBoard = {
    id: 'vb000002-0000-4000-8000-000000000002', title: 'Paris in the Spring', description: 'A little book for the trip.', theme: '', period: 'quarter', periodStart: '2027-04-01', size: 'portrait',
    background: pages[0].background, elements: pages[0].elements, format: 'book', pages,
    cover: { preset: 'celestial', title: 'Paris in the Spring', subtitle: 'A travel story', palette: 1 },
    revision: 2, createdAt: t(2), updatedAt: t(5),
  };
  const blank: VisionBoard = {
    id: 'vb000003-0000-4000-8000-000000000003', title: 'Home sanctuary', description: '', theme: 'Nesting', period: null, periodStart: null, size: 'square',
    background: { kind: 'solid', color: '#fbf7f0' }, elements: [], revision: 1, createdAt: t(3), updatedAt: t(3),
  };
  return [board, book, blank];
}
