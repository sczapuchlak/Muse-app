import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { boardSizes, canvasOf, CANVAS_LIMITS, linkStatus, type BoardElement, type ElementLink, type Hex, type ImageElement, type PieceElement, type ShapeElement, type StickerElement, type TextElement, type VisionBoard } from '@/lib/vision-boards/model';
import { decorShapes, radiusShapes, type DecorShape } from '@/lib/vision-boards/decor';
import { defaultShadow, paintColor, type Finish, type Paint, type Shadow } from '@/lib/vision-boards/paint';
import { libraryItem } from '@/lib/vision-boards/library';
import { catalogFont, fontCategories, nearestWeight, searchFonts, type FontCategory } from '@/lib/vision-boards/fonts';
import type { Align, Expand } from '@/lib/vision-boards/editing';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { BoardPaintEditor, HexField, Section, Segment, Slider, Small, SmallChip, TextAction, Toggle } from './kit';
import { measureText } from './Library';

/** components/envision/vision/Inspector.tsx: only the controls that make sense for what's selected. */
export type InspectorActions = {
  align: (how: Align) => void; distribute: (axis: 'h' | 'v') => void; layer: (m: 'forward' | 'backward' | 'front' | 'back') => void;
  group: () => void; ungroup: () => void; lock: () => void; duplicate: () => void; remove: () => void; copyStyle: () => void; pasteStyle: () => void; canPasteStyle: boolean;
  copy: () => void; paste: () => void; canPaste: boolean;
  crop: () => void; makeSticker: () => void; addBacking: () => void; photoIntoFrame: () => void;
  expand: (by: Expand) => void; resize: (w: number, h: number, anchor: { x: 0 | 0.5 | 1; y: 0 | 0.5 | 1 }) => void; preset: (s: keyof typeof boardSizes) => void; background: (b: VisionBoard['background']) => void;
  isBook: boolean; pageLabel: string;
};
type Props = {
  board: VisionBoard; selected: BoardElement[]; grouped: boolean; units: number;
  patch: (fn: (e: BoardElement) => Partial<BoardElement> | null, key?: string, scope?: 'kind' | 'all') => void;
  actions: InspectorActions; linkOptions: { id: string; label: string }[]; live: (l: ElementLink) => { label: string } | undefined; label: (e: BoardElement) => string;
};
const Btn = ({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) => <MuseButton height={36} primary={primary} disabled={disabled} label={label} onPress={onPress} style={{ paddingHorizontal: 12 }} textStyle={{ fontSize: 13 }} />;
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>{children}</View>;

export function Inspector(props: Props) {
  const { selected } = props, first = selected[0], mixed = new Set(selected.map((e) => e.kind)).size > 1;
  if (!first) return <BoardSection {...props} />;
  return <View style={{ gap: 12 }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase', color: '#888' }}>{selected.length > 1 ? `${selected.length} pieces${props.grouped ? ' · grouped' : ''}` : props.label(first)}</Text>
    {mixed ? <Small>Different kinds of pieces are selected: opacity, shadow and finish change them all. Select one kind to style it further.</Small> : <KindSection {...props} e={first} />}
    {(mixed || first.kind !== 'text') ? <Section title="Sticker finish"><FinishEditor value={(first as ShapeElement).finish} onChange={(f) => props.patch((e) => (e.kind === 'text' ? null : ({ finish: f }) as Partial<ShapeElement>), 'finish', 'all')} /></Section> : null}
    <Section title="Look" open={mixed}>
      <Slider label="Opacity" min={0.05} max={1} step={0.01} value={first.opacity ?? 1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => props.patch(() => ({ opacity: v >= 0.999 ? undefined : v }), 'opacity', 'all')} />
      {mixed || first.kind !== 'text' ? <ShadowEditor value={first.kind === 'image' ? first.shadowStyle ?? (first.shadow ? { ...defaultShadow, blur: 26, y: 12, opacity: 0.32 } : undefined) : (first as ShapeElement).shadowStyle}
        onChange={(s) => props.patch((e) => (e.kind === 'text' ? ({ shadowStyle: s } as Partial<TextElement>) : e.kind === 'image' ? ({ shadowStyle: s, shadow: s ? true : undefined } as Partial<ImageElement>) : ({ shadowStyle: s } as Partial<ShapeElement>)), 'shadow', 'all')} /> : null}
    </Section>
    <ArrangeSection {...props} />
    {selected.length === 1 ? <LinkSection {...props} e={first} /> : null}
  </View>;
}
function KindSection(p: Props & { e: BoardElement }) {
  const { e } = p;
  if (e.kind === 'image') return <ImageSection {...p} e={e} />;
  if (e.kind === 'text') return <TextSection {...p} e={e} />;
  if (e.kind === 'shape') return <ShapeSection {...p} e={e} />;
  if (e.kind === 'piece') return <PieceSection {...p} e={e} />;
  return <StickerSection {...p} e={e as StickerElement} />;
}
function OutlineEditor({ value, onChange }: { value: NonNullable<ImageElement['outline']>; onChange: (o: NonNullable<ImageElement['outline']>) => void }) {
  return <>
    <Slider label="Thickness" min={2} max={60} step={1} value={value.width} onChange={(v) => onChange({ ...value, width: v })} />
    <BoardPaintEditor label="Edge" allowPattern={false} value={value.paint ?? { kind: 'solid', color: value.color }} onChange={(paint) => paint && onChange({ ...value, color: paintColor(paint), paint: paint.kind === 'solid' ? undefined : paint })} />
  </>;
}
function ImageSection({ e, patch, actions }: Props & { e: ImageElement }) {
  const rectish = e.crop.shape === 'rect' || e.crop.shape === 'square', free = e.crop.shape === 'rect' && !!e.image.alpha, border = e.border, outline = e.outline, maxR = Math.round(Math.min(e.w, e.h) / 2);
  return <>
    <Section title="Photo">
      {rectish && !free ? <Slider label="Corner radius" min={0} max={maxR} step={1} value={Math.min(e.radius ?? 0, maxR)} onChange={(v) => patch(() => ({ radius: v || undefined }), 'radius')} /> : null}
      <Row><Btn label="Crop & shape" onPress={actions.crop} /><Btn label="✦ Make it a sticker" onPress={actions.makeSticker} /><Btn label="Add a backing" onPress={actions.addBacking} /></Row>
    </Section>
    {!free ? <Section title="Border">
      <Toggle label="Border" on={!!border} onChange={(on) => patch(() => ({ border: on ? { color: '#ffffff' as Hex, width: 12 } : undefined }))} />
      {border ? <>
        <Slider label="Thickness" min={1} max={60} step={1} value={border.width} onChange={(v) => patch((x) => ({ border: { ...((x as ImageElement).border ?? border), width: v } }), 'border-width')} />
        <BoardPaintEditor label="Border" value={border.paint ?? { kind: 'solid', color: border.color }} onChange={(paint) => paint && patch((x) => ({ border: { ...((x as ImageElement).border ?? border), color: paintColor(paint), paint: paint.kind === 'solid' ? undefined : paint } }), 'border-paint')} />
      </> : null}
    </Section> : null}
    <Section title={free ? 'Die-cut edge' : 'Sticker edge'} open={!!outline || free}>
      <Toggle label={free ? 'Outline that follows the cutout' : 'Outline around the shape'} on={!!outline} onChange={(on) => patch(() => ({ outline: on ? { color: '#ffffff' as Hex, width: Math.max(6, Math.round(Math.min(e.w, e.h) * 0.04)) } : undefined }))} />
      {outline ? <OutlineEditor value={outline} onChange={(o) => patch(() => ({ outline: o }), 'outline')} /> : null}
    </Section>
  </>;
}
function ShapeSection({ e, patch }: Props & { e: ShapeElement }) {
  const maxR = Math.round(Math.min(e.w, e.h) / 2), [all, setAll] = useState(false);
  const shown = all ? decorShapes : decorShapes.filter((s) => s.group === decorShapes.find((x) => x.id === e.shape)?.group);
  return <>
    <Section title="Shape">
      <Row>{shown.map((s) => <SmallChip key={s.id} label={s.label} selected={e.shape === s.id} onPress={() => patch(() => ({ shape: s.id as DecorShape }))} />)}</Row>
      <TextAction label={all ? 'Fewer shapes' : 'All shapes'} onPress={() => setAll(!all)} />
      {radiusShapes.includes(e.shape) ? <Slider label="Corner radius" min={0} max={maxR} step={1} value={Math.min(e.radius ?? (e.shape === 'rounded' ? Math.round(Math.min(e.w, e.h) * 0.12) : 0), maxR)} onChange={(v) => patch(() => ({ radius: v || undefined }), 'radius')} /> : null}
    </Section>
    <Section title="Fill"><BoardPaintEditor label="Fill" allowNone value={e.fill} onChange={(fill) => patch(() => ({ fill }), 'fill')} /></Section>
    <Section title="Border">
      <Toggle label="Border" on={!!e.stroke} onChange={(on) => patch(() => ({ stroke: on ? { paint: { kind: 'gradient', gradient: { colors: ['#ff8fab', '#ffd166'], angle: 135 } }, width: 10 } : undefined }))} />
      {e.stroke ? <>
        <Slider label="Thickness" min={0.5} max={120} step={0.5} value={e.stroke.width} onChange={(v) => patch((x) => ({ stroke: { ...((x as ShapeElement).stroke ?? e.stroke!), width: v } }), 'stroke-width')} />
        <BoardPaintEditor label="Border" value={e.stroke.paint} onChange={(paint) => paint && patch((x) => ({ stroke: { ...((x as ShapeElement).stroke ?? e.stroke!), paint } }), 'stroke-paint')} />
        <Small>The border follows the shape’s real edge, rounded corners and curves included.</Small>
      </> : null}
    </Section>
  </>;
}
function PieceSection({ e, patch, actions }: Props & { e: PieceElement }) {
  const isFrame = libraryItem(e.piece)?.kind === 'frame';
  return <>
    {isFrame ? <Section title="Frame"><Btn primary label="+ Add a photo inside" onPress={actions.photoIntoFrame} /><Small>Your photo is fitted to the frame’s window, tucked behind it and grouped with it. Double-tap the photo to adjust its crop.</Small></Section> : null}
    <Section title="Die-cut edge" open={!!e.outline}>
      <Toggle label="Outline that follows the art" on={!!e.outline} onChange={(on) => patch(() => ({ outline: on ? { color: '#ffffff' as Hex, width: Math.max(6, Math.round(Math.min(e.w, e.h) * 0.04)) } : undefined }))} />
      {e.outline ? <OutlineEditor value={e.outline} onChange={(o) => patch(() => ({ outline: o }), 'outline')} /> : null}
    </Section>
  </>;
}
function StickerSection({ e, patch }: Props & { e: StickerElement }) {
  return <Section title="Color"><BoardPaintEditor label="Doodle" value={e.paint ?? { kind: 'solid', color: e.color }} onChange={(paint) => paint && patch(() => ({ color: paintColor(paint), paint: paint.kind === 'solid' ? undefined : paint }), 'paint')} /></Section>;
}

function TextSection(p: Props & { e: TextElement }) {
  const { e } = p, { theme } = useTheme(), c = theme.c;
  const set = (patch: Partial<TextElement>, key?: string) => p.patch((x) => { const t = { ...(x as TextElement), ...patch }; return { ...patch, h: measureText(t) }; }, key);
  const font = catalogFont(e.family);
  return <>
    <Section title="Words">
      <TextInput accessibilityLabel="Words" multiline maxLength={1000} value={e.text} onChangeText={(text) => set({ text }, `text:${e.id}`)}
        style={{ minHeight: 84, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 15, color: c.text, textAlignVertical: 'top' }} />
    </Section>
    <Section title="Typography">
      <FontChooser family={e.family} classic={e.font} onPick={(family) => set({ family, weight: nearestWeight(catalogFont(family), e.weight ?? (e.bold ? 700 : 400)), bold: undefined }, 'family')} onClassic={(f) => set({ font: f, family: undefined, weight: undefined })} />
      <Row>
        <Text style={{ fontSize: 13, color: c.text }}>Size</Text>
        <TextInput accessibilityLabel="Size" keyboardType="number-pad" defaultValue={String(Math.round(e.size))} key={`${e.id}-${Math.round(e.size)}`} onEndEditing={(ev) => { const v = Number(ev.nativeEvent.text); if (v >= 8 && v <= 400) set({ size: v }, `size:${e.id}`); }}
          style={{ width: 64, height: 34, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
        <SmallChip label="Italic" selected={!!e.italic} onPress={() => set({ italic: !e.italic || undefined })} />
      </Row>
      <Segment label="Align" value={e.align} options={[{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }]} onChange={(align) => set({ align })} />
      {font ? font.weights.length > 1 ? <Slider label="Weight" min={font.weights[0]!} max={font.weights[font.weights.length - 1]!} step={100} value={e.weight ?? 400} onChange={(v) => set({ weight: nearestWeight(font, v) }, 'weight')} /> : null
        : <Toggle label="Bold" on={!!e.bold} onChange={(on) => set({ bold: on || undefined })} />}
      <Slider label="Letter spacing" min={-0.1} max={0.6} step={0.01} value={e.letterSpacing ?? 0} format={(v) => `${Math.round(v * 100)}`} onChange={(v) => set({ letterSpacing: Math.abs(v) < 0.005 ? undefined : v }, 'spacing')} />
      <Slider label="Line height" min={0.7} max={2.4} step={0.05} value={e.lineHeight ?? 1.2} format={(v) => v.toFixed(2)} onChange={(v) => set({ lineHeight: v }, 'leading')} />
    </Section>
    <Section title="Fill"><BoardPaintEditor label="Letters" allowPattern={false} value={e.paint ?? { kind: 'solid', color: e.color }} onChange={(paint) => paint && set({ color: paintColor(paint), paint: paint.kind === 'solid' ? undefined : paint }, 'text-paint')} /></Section>
    <Section title="Effects" open={!!(e.stroke || e.shadowStyle || e.glow || e.highlight)}>
      <Toggle label="Outline" on={!!e.stroke} onChange={(on) => set({ stroke: on ? { color: '#ffffff', width: Math.max(1, Math.round(e.size / 18)) } : undefined })} />
      {e.stroke ? <><Slider label="Outline thickness" min={0.5} max={40} step={0.5} value={e.stroke.width} onChange={(v) => set({ stroke: { ...e.stroke!, width: v } }, 'text-stroke')} />
        <HexField label="Outline color" value={e.stroke.color} onChange={(col) => set({ stroke: { ...e.stroke!, color: col } }, 'text-stroke')} /></> : null}
      <ShadowEditor value={e.shadowStyle} onChange={(s) => set({ shadowStyle: s }, 'shadow')} />
      <Toggle label="Glow" on={!!e.glow} onChange={(on) => set({ glow: on ? { color: '#fff3b0', blur: Math.round(e.size * 0.4) } : undefined })} />
      {e.glow ? <><Slider label="Glow size" min={1} max={120} step={1} value={e.glow.blur} onChange={(v) => set({ glow: { ...e.glow!, blur: v } }, 'glow')} />
        <HexField label="Glow color" value={e.glow.color} onChange={(col) => set({ glow: { ...e.glow!, color: col } }, 'glow')} /></> : null}
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: c.muted }}>Label tape behind the words</Text>
      <Row>
        <SmallChip label="None" selected={!e.highlight} onPress={() => set({ highlight: undefined })} />
        {(['#ffffff', '#fff3b0', '#ffd6e0', '#d7f9f1', '#16141c'] as Hex[]).map((col) => <Pressable key={col} accessibilityRole="button" accessibilityLabel={`Tape ${col}`} accessibilityState={{ selected: e.highlight === col }} onPress={() => set({ highlight: col })}
          style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: col, borderWidth: e.highlight === col ? 2 : 1, borderColor: e.highlight === col ? c.text : mixColor(c.text, 0.15) }} />)}
      </Row>
    </Section>
  </>;
}
/** FontDisclosure + FontPicker: Muse's own faces, or any family from the catalog (searched, by category). */
function FontChooser({ family, classic, onPick, onClassic }: { family?: string; classic: TextElement['font']; onPick: (f: string) => void; onClassic: (f: TextElement['font']) => void }) {
  const { theme } = useTheme(), c = theme.c, [open, setOpen] = useState(false), [q, setQ] = useState(''), [cat, setCat] = useState<FontCategory | ''>('');
  const list = useMemo(() => searchFonts(q, cat).slice(0, 40), [q, cat]);
  return <View style={{ gap: 8 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 38, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
      <Text style={{ fontSize: 14, color: c.text }}>{family ?? `Muse ${classic === 'editorial' ? 'Editorial' : classic === 'clean' ? 'Clean' : 'Label'}`}</Text><Icon name="chevron" size={14} color={c.muted} />
    </Pressable>
    {open ? <>
      <Row>{(['editorial', 'clean', 'label'] as const).map((f) => <SmallChip key={f} label={f === 'editorial' ? 'Editorial' : f === 'clean' ? 'Clean' : 'Label'} selected={!family && classic === f} onPress={() => onClassic(f)} />)}</Row>
      <TextInput accessibilityLabel="Search fonts" value={q} onChangeText={setQ} placeholder="Search fonts" placeholderTextColor={mixColor(c.muted, 0.8)}
        style={{ height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
      <Row><SmallChip label="All" selected={!cat} onPress={() => setCat('')} />{fontCategories.map((x) => <SmallChip key={x.id} label={x.label} selected={cat === x.id} onPress={() => setCat(x.id)} />)}</Row>
      <View>{list.map((f) => <Pressable key={f.family} accessibilityRole="button" accessibilityState={{ selected: family === f.family }} onPress={() => onPick(f.family)} style={{ minHeight: 34, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 8, backgroundColor: family === f.family ? mixColor(c.primary, 0.12) : 'transparent' }}>
        <Text style={{ fontSize: 14.5, color: c.text }}>{f.family} <Text style={{ fontSize: 12, color: c.muted }}>{f.category}</Text></Text>
      </Pressable>)}</View>
    </> : null}
  </View>;
}
function ShadowEditor({ value, onChange }: { value: Shadow | undefined; onChange: (s: Shadow | undefined) => void }) {
  return <View style={{ gap: 10 }}>
    <Toggle label="Shadow" on={!!value} onChange={(on) => onChange(on ? defaultShadow : undefined)} />
    {value ? <>
      <Slider label="Softness" min={0} max={120} step={1} value={value.blur} onChange={(blur) => onChange({ ...value, blur })} />
      <Slider label="Strength" min={0} max={1} step={0.01} value={value.opacity} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => onChange({ ...value, opacity })} />
      <Slider label="Across" min={-80} max={80} step={1} value={value.x} onChange={(x) => onChange({ ...value, x })} />
      <Slider label="Down" min={-80} max={80} step={1} value={value.y} onChange={(y) => onChange({ ...value, y })} />
      <HexField label="Shadow color" value={value.color} onChange={(color) => onChange({ ...value, color })} />
    </> : null}
  </View>;
}
function FinishEditor({ value, onChange }: { value: Finish | undefined; onChange: (f: Finish | undefined) => void }) {
  const amount = value?.kind === 'matte' ? 'Texture' : value?.kind === 'glossy' ? 'Gloss' : 'Foil';
  return <View style={{ gap: 10 }}>
    <Segment label="Finish" value={value?.kind ?? 'none'} options={[{ id: 'none', label: 'None' }, { id: 'matte', label: 'Matte' }, { id: 'glossy', label: 'Glossy' }, { id: 'holo', label: 'Holo' }] as const}
      onChange={(k) => onChange(k === 'none' ? undefined : { kind: k, intensity: value?.intensity ?? (k === 'holo' ? 0.7 : 0.65), ...(k === 'holo' && value?.shimmer ? { shimmer: true } : {}), ...(value?.lift === false ? { lift: false as const } : {}) })} />
    {value ? <Slider label={amount} min={0.1} max={1} step={0.05} value={value.intensity} format={(v) => `${Math.round(v * 100)}%`} onChange={(intensity) => onChange({ ...value, intensity })} /> : null}
    {value?.kind === 'holo' ? <Toggle label="Shimmer while editing" on={!!value.shimmer} onChange={(on) => onChange({ ...value, shimmer: on || undefined })} /> : null}
    {value ? <Toggle label="Lift off the page (soft shadow, when the piece has none of its own)" on={value.lift !== false} onChange={(on) => { const { lift: _l, ...rest } = value; void _l; onChange(on ? rest : { ...rest, lift: false }); }} /> : null}
  </View>;
}
function AlignGlyph({ how, color }: { how: Align; color: string }) {
  const v = how === 'left' || how === 'hcenter' || how === 'right';
  const line = how === 'left' ? 'M3 2v16' : how === 'hcenter' ? 'M10 2v16' : how === 'right' ? 'M17 2v16' : how === 'top' ? 'M2 3h16' : how === 'vcenter' ? 'M2 10h16' : 'M2 17h16';
  const bars = v ? (how === 'left' ? ['M5 5h9', 'M5 13h6'] : how === 'hcenter' ? ['M5 5h10', 'M7 13h6'] : ['M6 5h9', 'M9 13h6']) : (how === 'top' ? ['M5 5v9', 'M13 5v6'] : how === 'vcenter' ? ['M5 5v10', 'M13 7v6'] : ['M5 6v9', 'M13 9v6']);
  return <Svg viewBox="0 0 20 20" width={16} height={16} fill="none" stroke={color} strokeLinecap="round"><Path d={line} strokeWidth={1.4} />{bars.map((d) => <Path key={d} d={d} strokeWidth={3.2} />)}</Svg>;
}
function ArrangeSection({ actions: a, selected, grouped, units }: Props) {
  const { theme } = useTheme(), locked = selected.every((e) => e.locked);
  return <Section title="Arrange">
    <Small>{units > 1 ? 'Align to each other' : 'Align on the board'}</Small>
    <Row>{([['left', 'Left edges'], ['hcenter', 'Centers across'], ['right', 'Right edges'], ['top', 'Top edges'], ['vcenter', 'Centers down'], ['bottom', 'Bottom edges']] as [Align, string][]).map(([id, label]) =>
      <MuseButton key={id} height={36} accessibilityLabel={`Align ${label.toLowerCase()}`} onPress={() => a.align(id)} style={{ width: 40, paddingHorizontal: 0 }}><AlignGlyph how={id} color={theme.c.text} /></MuseButton>)}</Row>
    {units > 2 ? <Row><Btn label="Space evenly across" onPress={() => a.distribute('h')} /><Btn label="Space evenly down" onPress={() => a.distribute('v')} /></Row> : null}
    <Row><Btn label="Front" onPress={() => a.layer('front')} /><Btn label="Forward" onPress={() => a.layer('forward')} /><Btn label="Back" onPress={() => a.layer('backward')} /><Btn label="Bottom" onPress={() => a.layer('back')} /></Row>
    <Row>
      {grouped ? <Btn label="Ungroup" onPress={a.ungroup} /> : selected.length > 1 ? <Btn label="Group" onPress={a.group} /> : null}
      <Btn label={locked ? 'Unlock' : 'Lock'} onPress={a.lock} />
      <Btn label="Copy" onPress={a.copy} />
      {a.canPaste ? <Btn label="Paste" onPress={a.paste} /> : null}
      <Btn label="Duplicate" onPress={a.duplicate} />
      <Btn label="Copy style" onPress={a.copyStyle} />
      <Btn label="Paste style" disabled={!a.canPasteStyle} onPress={a.pasteStyle} />
      <MuseButton height={36} accessibilityLabel="Delete" onPress={a.remove} style={{ width: 40, paddingHorizontal: 0 }}><Icon name="trash" size={15} color={theme.c.urgency} /></MuseButton>
    </Row>
  </Section>;
}
function LinkSection({ e, patch, linkOptions, live }: Props & { e: BoardElement }) {
  const { theme } = useTheme(), c = theme.c, [q, setQ] = useState('');
  const st = e.link ? linkStatus(e.link, live(e.link)) : null, matches = linkOptions.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8);
  return <Section title={e.link ? 'Linked' : 'Link to Muse'} open={!!e.link}>
    {e.link && st ? <><Text style={{ fontSize: 14, color: st.missing ? c.muted : c.text, textDecorationLine: st.missing ? 'line-through' : 'none' }}>{st.label}{st.note ? <Text style={{ fontSize: 12, color: c.muted }}>{` ${st.note}`}</Text> : null}</Text>
      <TextAction label="Remove link" onPress={() => patch(() => ({ link: undefined }))} /></>
      : <Small>Point this piece at an Aspiration or a Bucket List dream. It’s only a reference: nothing is created or changed there.</Small>}
    {linkOptions.length ? <>
      <TextInput accessibilityLabel={e.link ? 'Link something else' : 'Link to'} value={q} onChangeText={setQ} placeholder={e.link ? 'Link something else…' : 'Choose…'} placeholderTextColor={mixColor(c.muted, 0.8)}
        style={{ height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
      {q ? matches.map((o) => <Pressable key={o.id} accessibilityRole="button" onPress={() => { const [kind, rid] = o.id.split(/:(.+)/); patch(() => ({ link: { kind: kind as ElementLink['kind'], id: rid!, label: o.label.replace(/^\S+ /, '') } })); setQ(''); }}
        style={{ minHeight: 34, justifyContent: 'center', paddingHorizontal: 8 }}><Text numberOfLines={1} style={{ fontSize: 14, color: c.text }}>{o.label}</Text></Pressable>) : null}
    </> : <Small>No aspirations or dreams yet. Add one in Life Atlas.</Small>}
  </Section>;
}

/** Nothing selected: the board itself (size, added space, background). */
function BoardSection({ board, actions: a }: Props) {
  const c = canvasOf(board), [step, setStep] = useState(400);
  const bgPaint: Paint = board.background.kind === 'solid' ? { kind: 'solid', color: board.background.color } : board.background.kind === 'gradient' ? { kind: 'gradient', gradient: board.background.gradient } : board.background.paint;
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 4 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase', color: '#888' }}>{a.isBook ? a.pageLabel : 'The board'}</Text><Small>Tap a piece to select it; touch and hold another to add it to the selection.</Small></View>
    <Section title={a.isBook ? 'Page size' : 'Board size'} open={!a.isBook}>
      <Small>{a.isBook ? 'Every page in this book shares one size. Adding space shifts every page’s pieces together, so nothing moves on its page; zoom only changes your view.' : 'Board size is the artwork itself; zoom only changes your view. Adding space never moves, scales or stretches anything already on the board.'}</Small>
      <Row><Text style={{ fontSize: 13 }}>Add</Text>{[100, 200, 400, 800, 1200].map((n) => <SmallChip key={n} label={String(n)} selected={step === n} onPress={() => setStep(n)} />)}</Row>
      <Row>
        <Btn label="← Left" onPress={() => a.expand({ left: step })} /><Btn label="Right →" onPress={() => a.expand({ right: step })} />
        <Btn label="↑ Top" onPress={() => a.expand({ top: step })} /><Btn label="Bottom ↓" onPress={() => a.expand({ bottom: step })} />
        <Btn label="All sides" onPress={() => a.expand({ left: step / 2, right: step / 2, top: step / 2, bottom: step / 2 })} />
      </Row>
      <SizeForm key={`${c.w}x${c.h}`} current={c} onResize={a.resize} />
      <Row>{(Object.keys(boardSizes) as (keyof typeof boardSizes)[]).map((s) => <SmallChip key={s} label={`${boardSizes[s].label} ${boardSizes[s].w}×${boardSizes[s].h}`} selected={board.size === s} onPress={() => a.preset(s)} />)}</Row>
    </Section>
    <Section title="Background">
      <BoardPaintEditor label="Board background" value={bgPaint} onChange={(p) => { if (!p) return; a.background(p.kind === 'solid' ? { kind: 'solid', color: p.color } : p.kind === 'gradient' ? { kind: 'gradient', gradient: p.gradient } : { kind: 'pattern', paint: p }); }} />
      <Small>The board keeps its own colors in every Muse theme.</Small>
    </Section>
    <Section title="Format & export" open={false}><Small>{a.isBook ? 'Convert, combine pages, or export a PDF from Muse Web.' : 'Convert to a Book from Details, or export an image from Muse Web.'}</Small></Section>
  </View>;
}
/** Exact dimensions, with a 3×3 anchor for which edge stays put. */
function SizeForm({ current: c, onResize }: { current: { w: number; h: number }; onResize: InspectorActions['resize'] }) {
  const { theme } = useTheme(), t = theme.c;
  const [w, setW] = useState(String(c.w)), [h, setH] = useState(String(c.h)), [anchor, setAnchor] = useState<{ x: 0 | 0.5 | 1; y: 0 | 0.5 | 1 }>({ x: 0.5, y: 0.5 });
  const nw = Number(w), nh = Number(h), valid = [nw, nh].every((n) => Number.isInteger(n) && n >= CANVAS_LIMITS.min && n <= CANVAS_LIMITS.max), changed = nw !== c.w || nh !== c.h;
  const field = (label: string, v: string, set: (s: string) => void) => <View style={{ gap: 2 }}><Text style={{ fontSize: 12, color: t.muted }}>{label}</Text>
    <TextInput accessibilityLabel={label} keyboardType="number-pad" value={v} onChangeText={set} style={{ width: 76, height: 36, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, borderColor: t.border, backgroundColor: t.surfaceControl, fontFamily: fonts.ui, fontSize: 14, color: t.text }} /></View>;
  return <View style={{ gap: 6 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
      {field('Width', w, setW)}<Text style={{ paddingBottom: 8, color: t.muted }}>×</Text>{field('Height', h, setH)}
      <View accessibilityLabel="Keep this edge fixed" style={{ width: 42, flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
        {([0, 0.5, 1] as const).flatMap((y) => ([0, 0.5, 1] as const).map((x) => { const on = anchor.x === x && anchor.y === y; return <Pressable key={`${x}${y}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Anchor ${y === 0 ? 'top' : y === 1 ? 'bottom' : 'middle'} ${x === 0 ? 'left' : x === 1 ? 'right' : 'center'}`}
          onPress={() => setAnchor({ x, y })} style={{ width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: t.border, backgroundColor: on ? t.primary : t.surfaceControl }} />; }))}
      </View>
      <Btn primary label="Set size" disabled={!valid || !changed} onPress={() => onResize(nw, nh, anchor)} />
    </View>
    {!valid ? <Text accessibilityRole="alert" style={{ fontSize: 12.5, color: t.urgency }}>Width and height can be {CANVAS_LIMITS.min}–{CANVAS_LIMITS.max}.</Text> : null}
  </View>;
}
