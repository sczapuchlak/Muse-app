import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { isHexColor, type CustomGradient } from '@/lib/appearance-values';
import { categoryLabel, fillCategoryList, libraryItem, searchLibrary } from '@/lib/vision-boards/library';
import type { Hex, Paint, PatternPaint } from '@/lib/vision-boards/paint';
import { Text } from '@native/components/Text';
import { mixColor } from '@native/components/MusePrimitives';
import { tap } from '@native/components/Controls';
import { webOrigin } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CheckLine, EditorLabel, GradientFill, PaintPicker, SmallChip, TextAction } from '@native/features/futurelog/marks';
import { useMarkLibrary } from '@native/features/futurelog/store';

/** Inspector building blocks (components/envision/vision/Inspector.tsx + PaintEditor.tsx) for the native studio. */
export const assetUri = (src: string) => (/^https?:/.test(src) ? src : `${webOrigin}${src}`);

/** <details class="muse-vision-section">: a titled disclosure. */
export function Section({ title, open = true, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c, [o, setO] = useState(open);
  return <View style={{ borderTopWidth: 1, borderColor: mixColor(c.border, 0.8), paddingTop: 10, gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: o }} onPress={() => setO(!o)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>{title}</Text><Text style={{ fontSize: 12, color: c.muted }}>{o ? '▾' : '▸'}</Text>
    </Pressable>
    {o ? <View style={{ gap: 10 }}>{children}</View> : null}
  </View>;
}
export const Toggle = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => <CheckLine checked={on} label={label} onPress={() => onChange(!on)} />;
export const Small = ({ children }: { children: React.ReactNode }) => { const { theme } = useTheme(); return <Text style={{ fontSize: 12.5, lineHeight: 17, color: theme.c.muted }}>{children}</Text>; };

/** MuseSegmented: one row of equal choices. */
export function Segment<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (v: T) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, padding: 2 }}>
    {options.map((o) => { const on = o.id === value; return <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tap(); onChange(o.id); }}
      style={{ flex: 1, minHeight: 30, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? mixColor(c.primary, 0.14, c.surface) : 'transparent', borderWidth: on ? 1 : 0, borderColor: c.selectedBorder }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: on ? c.selectedText : c.text }}>{o.label}</Text>
    </Pressable>; })}
  </View>;
}

/** A range input: label and value above a track with a thumb (drag or tap), plus − / + for exact steps. */
export function Slider({ label, min, max, step, value, onChange, format }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const { theme } = useTheme(), c = theme.c;
  const width = useRef(0), startX = useRef(0), latest = useRef({ value, onChange }); latest.current = { value, onChange };
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const at = (x: number) => clamp(min + (Math.min(width.current, Math.max(0, x)) / Math.max(1, width.current)) * (max - min));
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { startX.current = e.nativeEvent.locationX; latest.current.onChange(at(startX.current)); },
    onPanResponderMove: (_, g) => latest.current.onChange(at(startX.current + g.dx)),
  })).current;
  const t = (value - min) / Math.max(1e-9, max - min);
  const fmt = format ?? ((v: number) => String(Math.round(v * 100) / 100));
  return <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontSize: 13, color: c.text }}>{label}</Text><Text style={{ fontSize: 12.5, color: c.muted, fontVariant: ['tabular-nums'] }}>{fmt(value)}</Text></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Less ${label}`} hitSlop={6} onPress={() => onChange(clamp(value - step))}><Text style={{ fontSize: 18, color: c.muted, width: 16, textAlign: 'center' }}>−</Text></Pressable>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: fmt(value) }}
        onAccessibilityAction={(e) => onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? step : -step)))} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onLayout={(e) => { width.current = e.nativeEvent.layout.width; }} {...pan.panHandlers} style={{ flex: 1, height: 28, justifyContent: 'center' }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: mixColor(c.text, 0.12) }}><View style={{ width: `${t * 100}%`, height: 4, borderRadius: 2, backgroundColor: c.primary }} /></View>
        <View pointerEvents="none" style={{ position: 'absolute', left: `${t * 100}%`, marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: c.surface, borderWidth: 2, borderColor: c.primary }} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`More ${label}`} hitSlop={6} onPress={() => onChange(clamp(value + step))}><Text style={{ fontSize: 18, color: c.muted, width: 16, textAlign: 'center' }}>+</Text></Pressable>
    </View>
  </View>;
}

/** A hex color (#rrggbb) with its swatch: MuseColorPicker's hex field, used for outline, glow and shadow colors. */
export function HexField({ label, value, onChange }: { label: string; value: Hex; onChange: (v: Hex) => void }) {
  const { theme } = useTheme(), c = theme.c, [draft, setDraft] = useState<string>(value);
  const swatches: Hex[] = ['#ffffff', '#16141c', '#fff3b0', '#ffd6e0', '#d7f9f1', '#8050cf', '#f45cad', '#2ec4b6', '#1b1027'];
  return <View style={{ gap: 6 }}>
    <Text style={{ fontSize: 13, color: c.text }}>{label}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {swatches.map((s) => <Pressable key={s} accessibilityRole="button" accessibilityLabel={`${label} ${s}`} accessibilityState={{ selected: value === s }} onPress={() => { setDraft(s); onChange(s); }}
        style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: s, borderWidth: value === s ? 2 : 1, borderColor: value === s ? c.text : mixColor(c.text, 0.15) }} />)}
      <TextInput accessibilityLabel={`${label} hex value`} value={draft} maxLength={7} autoCapitalize="none" autoCorrect={false} onChangeText={(v) => { setDraft(v); if (isHexColor(v)) onChange(v.toLowerCase() as Hex); }}
        style={{ width: 86, height: 32, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: draft && !isHexColor(draft) ? c.urgency : c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 13.5, color: c.text }} />
    </View>
  </View>;
}

/**
 * PaintEditor: solid, gradient (every stop and the exact direction) or pattern (a library fill, with scale, rotation,
 * offset and a base color). Colors are pinned to hex, so a board keeps them in every theme. Saved colors and gradients
 * are the person's Muse-wide palette, shared with Planner.
 */
export function BoardPaintEditor({ label, value, onChange, allowPattern = true, allowNone = false }: { label: string; value: Paint | undefined; onChange: (p: Paint | undefined) => void; allowPattern?: boolean; allowNone?: boolean }) {
  const { library, changeLibrary } = useMarkLibrary();
  const mode = !value ? 'none' : value.kind;
  const options = [...(allowNone ? [{ id: 'none', label: 'None' }] : []), { id: 'solid', label: 'Color' }, { id: 'gradient', label: 'Gradient' }, ...(allowPattern ? [{ id: 'pattern', label: 'Pattern' }] : [])] as { id: 'none' | Paint['kind']; label: string }[];
  const switchTo = (k: 'none' | Paint['kind']) => {
    if (k === 'none') return onChange(undefined);
    const base: Hex = value?.kind === 'solid' ? value.color : value?.kind === 'gradient' ? value.gradient.colors[0] as Hex : value?.kind === 'pattern' ? value.base ?? '#ffffff' : '#ffffff';
    if (k === 'solid') onChange({ kind: 'solid', color: base });
    else if (k === 'gradient') onChange({ kind: 'gradient', gradient: value?.kind === 'gradient' ? value.gradient : { colors: [base, '#ff8fab'], angle: 135 } });
    else { const first = searchLibrary('fills')[0]; if (first) onChange({ kind: 'pattern', pattern: { source: 'builtin', id: first.id }, scale: 1, rotation: 0, x: 0, y: 0 }); }
  };
  return <View style={{ gap: 10 }}>
    <Segment label={`${label}: kind`} value={mode} options={options} onChange={switchTo} />
    {value && value.kind !== 'pattern' ? <PaintPicker key={value.kind} label={label} value={value.kind === 'solid' ? { kind: 'solid', color: value.color } : { kind: 'gradient', gradient: value.gradient }} palette={library.palette}
      onSaveColor={(color) => changeLibrary({ type: 'palette/color', color })} onSaveGradient={(gradient) => changeLibrary({ type: 'palette/gradient', gradient: { ...gradient, angle: nearestPreset(gradient.angle) } })}
      onForget={(x) => changeLibrary('color' in x ? { type: 'palette/remove-color', color: x.color } : { type: 'palette/remove-gradient', gradient: x.gradient })}
      onChange={(p) => onChange(p.kind === 'solid' ? { kind: 'solid', color: (isHexColor(p.color) ? p.color : '#8050cf') as Hex } : { kind: 'gradient', gradient: p.gradient })} /> : null}
    {value?.kind === 'gradient' ? <GradientControls value={value.gradient} onChange={(gradient) => onChange({ kind: 'gradient', gradient })} /> : null}
    {value?.kind === 'pattern' ? <PatternControls value={value} onChange={onChange} /> : null}
  </View>;
}
const nearestPreset = (a: number) => ([45, 90, 135, 180] as const).reduce((best, p) => { const d = (x: number) => Math.min(Math.abs(x - a), 360 - Math.abs(x - a)); return d(p) < d(best) ? p : best; }, 135 as number);
/** Every stop and the exact direction (the presets and saved gradients sit above, in the picker). */
function GradientControls({ value, onChange }: { value: CustomGradient; onChange: (g: CustomGradient) => void }) {
  const colors = value.colors.filter(Boolean) as Hex[];
  return <View style={{ gap: 8 }}>
    <View style={{ height: 14, borderRadius: 7, overflow: 'hidden' }}><GradientFill gradient={{ colors: colors as CustomGradient['colors'], angle: 90 }} radius={7} /></View>
    {colors.map((col, i) => <HexField key={`${i}-${colors.length}`} label={`Color ${i + 1}`} value={col} onChange={(v) => { const next = [...colors]; next[i] = v; onChange({ ...value, colors: next as CustomGradient['colors'] }); }} />)}
    <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
      {colors.length < 3 ? <TextAction label="+ Color" onPress={() => onChange({ ...value, colors: [colors[0]!, colors[1]!, '#f45cad'] as CustomGradient['colors'] })} />
        : <TextAction label="− Color" onPress={() => onChange({ ...value, colors: [colors[0]!, colors[2]!] as CustomGradient['colors'] })} />}
      <TextAction label="⇄ Reverse" onPress={() => onChange({ ...value, colors: [...colors].reverse() as CustomGradient['colors'] })} />
    </View>
    <Slider label="Direction" min={0} max={359} step={1} value={value.angle} format={(v) => `${Math.round(v)}°`} onChange={(angle) => onChange({ ...value, angle })} />
  </View>;
}
/** A library fill as a pattern: pick the fill, then its scale, turn, offset and base color. */
function PatternControls({ value, onChange }: { value: PatternPaint; onChange: (p: Paint) => void }) {
  const { theme } = useTheme(), c = theme.c, [cat, setCat] = useState('');
  const items = searchLibrary('fills', '', cat).slice(0, 60), current = value.pattern.source === 'builtin' ? libraryItem(value.pattern.id) : undefined;
  return <View style={{ gap: 10 }}>
    <Small>{current ? current.name : value.pattern.source === 'asset' ? 'Your image' : 'Pattern'}</Small>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <SmallChip label="All" selected={!cat} onPress={() => setCat('')} />
      {fillCategoryList().filter((x) => searchLibrary('fills', '', x).length).map((x) => <SmallChip key={x} label={categoryLabel(x)} selected={cat === x} onPress={() => setCat(x)} />)}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{items.map((i) => { const on = value.pattern.source === 'builtin' && value.pattern.id === i.id; return <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={i.name} accessibilityState={{ selected: on }}
      onPress={() => onChange({ ...value, pattern: { source: 'builtin', id: i.id } })} style={{ width: 52, height: 52, borderRadius: 10, overflow: 'hidden', borderWidth: on ? 2 : 1, borderColor: on ? c.selectedBorder : c.border }}>
      <Image source={{ uri: assetUri(i.thumb) }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
    </Pressable>; })}</View>
    <Slider label="Scale" min={0.1} max={4} step={0.05} value={value.scale} format={(v) => `${Math.round(v * 100)}%`} onChange={(scale) => onChange({ ...value, scale })} />
    <Slider label="Turn" min={-180} max={180} step={1} value={value.rotation} format={(v) => `${Math.round(v)}°`} onChange={(rotation) => onChange({ ...value, rotation })} />
    <Slider label="Shift across" min={-500} max={500} step={1} value={value.x} onChange={(x) => onChange({ ...value, x })} />
    <Slider label="Shift down" min={-500} max={500} step={1} value={value.y} onChange={(y) => onChange({ ...value, y })} />
    <Toggle label="Base color under transparent patterns" on={!!value.base} onChange={(on) => onChange({ ...value, base: on ? '#ffffff' : undefined })} />
    {value.base ? <HexField label="Base color" value={value.base} onChange={(base) => onChange({ ...value, base })} /> : null}
  </View>;
}
export { EditorLabel, SmallChip, TextAction };
