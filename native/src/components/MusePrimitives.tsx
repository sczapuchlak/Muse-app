import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { placePopover, popoverBounds } from '@/lib/popover-layout';
import { buttonSurface, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useInk, withAlpha } from '@native/theme/ink';

/** Shared web scale (app/globals.css): rem = 16px, phone card radius 20px, control radius 10px. */
export const rem = (n: number) => n * 16;
export const webRadius = { card: 20, control: 10, pill: 999 } as const;
export const TOUCH = 44;

/** components/MuseStar.tsx: the four-point signature star, 0.6 × size wide. */
export const MUSE_STAR_PATH = 'M12 0C13.7 15.8 15.5 17.8 24 20C15.5 22.2 13.7 24.2 12 40C10.3 24.2 8.5 22.2 0 20C8.5 17.8 10.3 15.8 12 0Z';
export function MuseStar({ size = 24, color = 'purple', opacity = 1 }: { size?: number; color?: 'purple' | 'pink' | 'aqua'; opacity?: number }) {
  const { theme } = useTheme();
  // .star-purple / .star-pink / .star-aqua paint with the theme's star roles.
  const fill = color === 'aqua' ? theme.c.star3 : color === 'pink' ? theme.c.star2 : theme.c.star1;
  return <Svg width={size * 0.6} height={size} viewBox="0 0 24 40" style={{ opacity }} pointerEvents="none"><Path d={MUSE_STAR_PATH} fill={fill} /></Svg>;
}

/** The clip-path four-point star used by day stars and empty-state sparkles (polygon 50% 0,61% 39%,100% 50%…). */
export function ClipStar({ size, fill, gradient }: { size: number; fill?: string; gradient?: [string, string] }) {
  const id = React.useId().replace(/:/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {gradient ? <Defs><SvgGradient id={id} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={gradient[0]} /><Stop offset="1" stopColor={gradient[1]} /></SvgGradient></Defs> : null}
      <Path d="M50 0L61 39L100 50L61 61L50 100L39 61L0 50L39 39Z" fill={gradient ? `url(#${id})` : fill} />
    </Svg>
  );
}

/** background-clip:text gradients (e.g. Planner's editorial day numbers), drawn as SVG text in the same face. */
export function GradientText({ children, colors, angle = 120, fontFamily, fontSize, letterSpacing = 0, height, fullWidth = false }: { children: string; colors: [string, string, ...string[]]; angle?: number; fontFamily: string; fontSize: number; letterSpacing?: number; height?: number; fullWidth?:boolean }) {
  const id = React.useId().replace(/:/g, '');
  const [width, setWidth] = useState(fontSize * children.length * 0.62);
  const h = height ?? fontSize;
  const rad = ((angle - 90) * Math.PI) / 180;
  const dx = Math.cos(rad) / 2, dy = Math.sin(rad) / 2;
  return (
    <View>
      {/* Invisible text measures the real advance width so the SVG box hugs the glyphs. */}
      <Text accessible={false} accessibilityElementsHidden aria-hidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', opacity: 0, fontFamily, fontSize, letterSpacing }} onTextLayout={(e) => { const w = e.nativeEvent.lines[0]?.width; if (w) setWidth(Math.ceil(w) + 2); }}>{children}</Text>
      <Svg width={fullWidth?'100%':width} height={h} accessibilityLabel={children}>
        <Defs><SvgGradient id={id} x1={0.5 - dx} y1={0.5 - dy} x2={0.5 + dx} y2={0.5 + dy}>{colors.map((color,i)=><Stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}</SvgGradient></Defs>
        <SvgText x={0} y={h * 0.8} fill={`url(#${id})`} fontFamily={fontFamily} fontSize={fontSize} letterSpacing={letterSpacing}>{children}</SvgText>
      </Svg>
    </View>
  );
}

/**
 * .muse-button (app/globals.css): glass-border hairline, control radius, surface-subtle fill, .8rem medium ink.
 * `selected` is the shared selection role (aria-expanded/aria-pressed): selected background, border and text,
 * with the .muse-edge glow from app/surfaces.css.
 */
export function MuseButton({ label, children, onPress, selected, primary, disabled, style, textStyle, accessibilityLabel, height = TOUCH, align = 'center' }: { label?: string; children?: React.ReactNode; onPress?: () => void; selected?: boolean; /** .button-primary: filled with the control ink (--action-fill), on-accent text */ primary?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>; accessibilityLabel?: string; height?: number; align?: 'center' | 'space-between' }) {
  const { theme } = useTheme();
  const c = theme.c, ink=useInk();
  const content = children ?? <Text numberOfLines={1} style={[{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), lineHeight: rem(0.8) * 1.2, color: primary ? c.onAccent : selected ? (ink.inCard?ink.text:c.selectedText) : ink.text }, textStyle]}>{label}</Text>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled, expanded: selected }} disabled={disabled}
      onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => [{ minHeight: height, height, borderRadius: webRadius.control, borderWidth: 1, borderColor: primary ? c.action : selected ? c.selectedBorder : c.border, backgroundColor: primary ? c.action : pressed ? c.washSecondary : buttonSurface(theme), overflow: 'hidden', opacity: disabled ? 0.5 : pressed && primary ? 0.85 : 1 },
        selected ? { shadowColor: c.edge2, shadowOpacity: 0.34, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } } : null, style]}>
      {selected && !primary && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: align, gap: 8, paddingHorizontal: 12 }}>{content}</View>
    </Pressable>
  );
}

/**
 * MuseChoiceMenu: the trigger reads "value ⌄" across the full cell (planning-control background); choosing opens the
 * same glass list of options, the selected one checked.
 */
export function ChoiceMenu<T extends string>({ label, value, options, onSelect, style, triggerStyle, triggerInk, chip, icon, variant, searchable, small, valueLabel }: { /** Dress the default trigger (a pill on a picture, the period row). */ triggerStyle?: StyleProp<ViewStyle>; triggerInk?: string; label: string; value: T; options: readonly { id: T; label: string; /** resolved colour: a tinted dot before the label (ColorLabel) and a tinted chip when chosen */ accent?: string }[]; /** MuseChoiceMenu searchable: a "Find…" field (default when there are more than 6 options) */ searchable?: boolean; /** the small inline chip of Recurring details and plan rows (28px, .78rem; 36 for touch) */ small?: boolean; /** trigger text when it differs from the chosen option's label */ valueLabel?: string; onSelect: (id: T) => void; style?: StyleProp<ViewStyle>; /** MuseChoiceMenu variant="chip": a pill on the control surface, smaller type */ chip?: boolean; /** the icon before the value (MuseChoiceMenu `icon`) */ icon?: string; /** MuseChoiceMenu variant="icon": a 40px square-ish button showing only the icon (Spaces sort); "tool": the 34px default trigger in a tool row (Sticky Board) */ variant?: 'icon' | 'ghost' | 'tool' }) {
  const { theme } = useTheme();
  const c = theme.c, ink=useInk();
  const window=useWindowDimensions(),insets=useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const ref = React.useRef<React.ComponentRef<typeof View>>(null);
  const chosen = options.find((o) => o.id === value), current = valueLabel ?? chosen?.label ?? '';
  const [query, setQuery] = useState(''), canSearch = searchable ?? options.length > 6, shown = canSearch && query ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase())) : options;
  // MuseChoiceMenu opens a bare GlassPopover 300 wide (the full usable width on phones), placed by lib/popover-layout (roomier side, height capped, scrolls).
  const menuWidth=window.width-24<480?window.width-24:300,wanted=shown.length*(TOUCH+4)+12+(canSearch?48:0);
  const place=anchor?placePopover({left:anchor.x,right:anchor.x+anchor.w,top:anchor.y,bottom:anchor.y+anchor.h},popoverBounds({left:0,right:window.width,top:insets.top,bottom:window.height-insets.bottom}),menuWidth,wanted,'start'):null;
  const menuHeight=place?Math.min(wanted,place.maxHeight):0,menuTop=place?.top??0,menuLeft=place?.left??12;
  const openMenu=()=>{tap();setQuery('');ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); });};
  return (
    <View ref={ref} style={style}>
      {variant === 'icon' || variant === 'ghost' ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current}`} accessibilityState={{ expanded: open }} onPress={() => { tap(); ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); }); }}
          style={({ pressed }) => variant === 'ghost' ? { width: 36, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed || open ? c.washSecondary : 'transparent' }
            : { width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: open ? c.selectedBorder : c.border, backgroundColor: pressed ? c.washSecondary : c.surfaceControl, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon ?? 'sort'} size={16} color={variant === 'ghost' ? c.muted : c.text} />
        </Pressable>
      ) : small ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current}`} accessibilityState={{ expanded: open }} onPress={openMenu} hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
          style={({ pressed }) => ({ alignSelf: 'flex-start', maxWidth: '100%', minHeight: 24, paddingVertical: 1, paddingHorizontal: 8, gap: 4, flexDirection: 'row', alignItems: 'center', borderRadius: 999, borderWidth: 1,
            borderColor: open ? c.selectedBorder : chosen?.accent ? mixColor(chosen.accent, 0.6, c.border) : c.border, backgroundColor: pressed ? c.washSecondary : chosen?.accent ? mixColor(chosen.accent, 0.12, c.surfaceControl) : c.surfaceControl })}>
          {chosen?.accent ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: chosen.accent }} /> : null}
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: 11.2, lineHeight: 14.5, color: ink.text }}>{current}</Text>
          <View style={{ opacity: 0.55, transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={10} color={ink.text} /></View>
        </Pressable>
      ) : variant === 'tool' ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current}`} accessibilityState={{ expanded: open }} onPress={() => { tap(); ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); }); }}
          style={({ pressed }) => ({ height: 34, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 10, borderWidth: 1, borderColor: open ? c.selectedBorder : c.border, backgroundColor: pressed ? c.washSecondary : c.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 })}>
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: 12, color: c.text }}>{current}</Text>
          <Icon name="chevron" size={13} color={c.text} />
        </Pressable>
      ) : <MuseButton accessibilityLabel={`${label}: ${current}`} selected={open} align="space-between" onPress={() => ref.current?.measureInWindow((x, y, w, h) => { setAnchor({ x, y, w, h }); setOpen(true); })}
        style={[chip ? { borderRadius: 999, backgroundColor: c.surfaceControl } : undefined, triggerStyle]}>
        {icon ? <Icon name={icon} size={14} color={triggerInk ?? (open ? (ink.inCard?ink.text:c.selectedText) : ink.text)} /> : null}
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: triggerStyle ? 14 : chip ? rem(0.73) : rem(0.8), color: triggerInk ?? (open ? (ink.inCard?ink.text:c.selectedText) : ink.text) }}>{current}</Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={14} color={triggerInk ?? ink.muted} /></View>
      </MuseButton>}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="Close menu">
          {open && anchor ? (
            <Pressable onPress={()=>{}} accessibilityRole="menu" style={{ position: 'absolute', left: menuLeft, top: menuTop, width: menuWidth, maxHeight: menuHeight, padding: 6, gap: 4, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.45 : 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
              {canSearch ? <TextInput accessibilityLabel={`Search ${label.toLowerCase()}`} placeholder="Find…" placeholderTextColor={c.muted} value={query} onChangeText={setQuery} autoCorrect={false}
                style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16 }} /> : null}
              <ScrollView keyboardShouldPersistTaps="handled" style={{maxHeight:menuHeight-12-(canSearch?44:0)}} contentContainerStyle={{gap:4}}>{shown.length?null:<Text style={{fontSize:12.8,color:c.muted,padding:8}}>No matching options.</Text>}{shown.map((o) => {
                const on = o.id === value;
                return (
                  <Pressable key={o.id} accessibilityRole="menuitem" accessibilityState={{ selected: on }} onPress={() => { tap(); setOpen(false); if (!on) onSelect(o.id); }}
                    style={({ pressed }) => ({ minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: on ? c.selectedBorder : pressed ? c.border : 'transparent', backgroundColor: pressed ? c.washSecondary : on ? withAlpha(c.selectedBorder, 0.1) : c.surfaceSubtle, overflow: 'hidden' })}>
                    {o.accent ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: o.accent }} /> : null}
                    <Text style={{ flex: 1, fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: rem(0.82), color: on ? (ink.inCard?ink.text:c.selectedText) : ink.text }}>{o.label}</Text>
                    {on ? <Icon name="check" size={15} color={ink.inCard?ink.text:c.selectedText} /> : null}
                  </Pressable>
                );
              })}</ScrollView>
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

/**
 * .muse-day-drop::after: the selected/today card's top edge, a 24px band of the --muse-edge-gradient border
 * (115deg hover-start → hover-middle 52% → hover-end) drawn over the card's own 1px border.
 */
export function EdgeTop({ width, radius = webRadius.card }: { width: number; radius?: number }) {
  const { theme } = useTheme();
  const id = React.useId().replace(/:/g, '');
  if (!width) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -1, left: -1, width: width + 2, height: 24, overflow: 'hidden' }}>
      <Svg width={width + 2} height={radius * 2 + 4}>
        <Defs><SvgGradient id={id} x1="0" y1="0.3" x2="1" y2="0.7"><Stop offset="0" stopColor={theme.c.edge1} /><Stop offset="0.52" stopColor={theme.c.edge2} /><Stop offset="1" stopColor={theme.c.edge3} /></SvgGradient></Defs>
        <Rect x={1} y={1} width={width} height={radius * 2 + 2} rx={radius} ry={radius} fill="none" stroke={`url(#${id})`} strokeWidth={2} />
      </Svg>
    </View>
  );
}

/** Parse #rgb/#rrggbb(aa)/rgb()/rgba()/transparent → [r,g,b,a]. */
export function parseColor(c: string): [number, number, number, number] | null {
  c = c.trim();
  if (c === 'transparent') return [0, 0, 0, 0];
  let m = c.match(/^#([0-9a-f]{3,8})$/i);
  if (m) { let h = m[1]!; if (h.length <= 4) h = h.split('').map((x) => x + x).join(''); const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1]; }
  m = c.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (m) return [+m[1]!, +m[2]!, +m[3]!, m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]];
  return null;
}
/** color-mix(in srgb, a p, b) with premultiplied alpha, as browsers mix. `b` defaults to transparent. */
export function mixColor(a: string, p: number, b = 'transparent'): string {
  const A = parseColor(a), B = parseColor(b);
  if (!A || !B) return a;
  const alpha = A[3] * p + B[3] * (1 - p);
  if (alpha <= 0) return 'rgba(0,0,0,0)';
  const ch = (i: number) => Math.round((A[i]! * A[3] * p + B[i]! * B[3] * (1 - p)) / alpha);
  return `rgba(${ch(0)},${ch(1)},${ch(2)},${+alpha.toFixed(3)})`;
}
