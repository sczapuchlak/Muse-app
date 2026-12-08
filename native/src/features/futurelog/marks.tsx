import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { accentPresets, customGradientCss, isHexColor, type AccentColor, type CustomGradient } from '@/lib/appearance-values';
import { curatedGradients, curatedSolids, gradientAngles, markCollections, newLibraryId, paintAccent, type MarkStyle, type Paint, type Palette } from '@/lib/planner-customization';
import { markIconName, markIcons, markLinkKinds, type MarkIcon, type MarkLinkKind, type MuseMark } from '@/lib/muse-marks';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { Check, tap } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { stores, useModule } from '@native/data/stores';
import { useBooks } from '@native/features/books/shared';
import { useAtlas } from '@native/features/envision/atlas/store';
import { accentColor } from '@native/theme/accent';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { removeMuseMark, saveMuseMark, useMarkLibrary } from './store';

/** components/planner/MuseMarks.tsx and MusePaintPicker.tsx, for the native Future Log. */
const iconLabel = (icon: MarkIcon) => markIcons.find((i) => i.id === icon)?.label ?? icon;
export function GradientFill({ gradient, radius }: { gradient: CustomGradient; radius: number }) {
  return <CssGradient css={customGradientCss(gradient)} radius={radius} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius }} />;
}

/** .muse-agenda-mark: the symbol in a tinted circle (16% fill, 35% ring); a gradient Mark is filled, its glyph white. */
export function MarkGlyph({ mark, size = 18, glyph = 13, onPress }: { mark: { icon: MarkIcon; color: AccentColor | null; gradient?: CustomGradient; title?: string; label?: string; meaning?: string; linked?: boolean; missing?: boolean }; size?: number; glyph?: number; onPress?: () => void }) {
  const { theme } = useTheme(), ink = accentColor(theme, mark.color ?? 'primary');
  const name = `${iconLabel(mark.icon)} Mark${mark.title ? `: ${mark.title}` : ''}${mark.meaning ? ` — ${mark.meaning}` : ''}${mark.linked ? ' (linked)' : ''}${mark.missing ? ' (its linked item was removed)' : ''}`;
  const body = <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', opacity: mark.missing ? 0.65 : 1, borderStyle: mark.missing ? 'dashed' : 'solid',
    backgroundColor: mark.gradient ? undefined : mixColor(ink, 0.16), borderWidth: mark.gradient ? 0 : 1, borderColor: mixColor(ink, 0.35), overflow: 'hidden' }}>
    {mark.gradient ? <GradientFill gradient={mark.gradient} radius={size / 2} /> : null}
    <Icon name={markIconName(mark.icon)} size={glyph} color={mark.gradient ? '#fff' : ink} strokeWidth={1.8} />
  </View>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${name}`} hitSlop={8} onPress={onPress}>{body}</Pressable> : <View accessible accessibilityRole="image" accessibilityLabel={name}>{body}</View>;
}

/** .muse-chip-row button: the small toggles used across the Mark editors. */
export function SmallChip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={() => { tap(); onPress(); }}
    style={{ alignSelf: 'flex-start', minHeight: 28, paddingHorizontal: 10, borderRadius: 999, justifyContent: 'center', borderWidth: 1, borderColor: selected ? c.selectedBorder : c.border, backgroundColor: selected ? mixColor(c.primary, 0.12, c.surfaceControl) : c.surfaceControl }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: selected ? c.selectedText : c.text }}>{label}</Text>
  </Pressable>;
}
export function EditorLabel({ children }: { children: string }) {
  const { theme } = useTheme();
  return <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, letterSpacing: 0.4, color: theme.c.muted, textTransform: 'uppercase' }}>{children}</Text>;
}
/** .muse-mark-field: a label (with an optional quiet hint) over a text input. */
export function MarkField({ label, hint, value, onChange, placeholder, max, autoFocus }: { label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string; max?: number; autoFocus?: boolean }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ gap: 4 }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{label}{hint ? <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>{`  ${hint}`}</Text> : null}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={mixColor(c.muted, 0.8)} maxLength={max} autoFocus={autoFocus}
      style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 15, color: c.text }} />
  </View>;
}
export function TextAction({ label, onPress, tone }: { label: string; onPress: () => void; tone?: 'danger' }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" hitSlop={6} onPress={onPress} style={{ minHeight: 32, justifyContent: 'center' }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: tone === 'danger' ? theme.c.urgency : theme.c.link, textDecorationLine: 'underline' }}>{label}</Text>
  </Pressable>;
}
/** .muse-mark-confirm: "Remove it?" with Remove / Keep. */
export function ConfirmRemove({ label = 'Remove it?', onRemove, onKeep }: { label?: string; onRemove: () => void; onKeep: () => void }) {
  const { theme } = useTheme();
  return <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
    <Text style={{ fontSize: 13.5, color: theme.c.text }}>{label}</Text><TextAction label="Remove" tone="danger" onPress={onRemove} /><TextAction label="Keep" onPress={onKeep} />
  </View>;
}

/** .muse-agenda-check: a round check with its words beside it. */
export function CheckLine({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
    <View pointerEvents="none"><Check checked={checked} label={label} size={20} onPress={() => undefined} /></View>
    <Text style={{ fontSize: 14, color: theme.c.text }}>{label}</Text>
  </Pressable>;
}

/** MarkQuickPick: My Marks and themed collections; one tap fills symbol, color, name and meaning. */
export function MarkQuickPick({ saved, onPick }: { saved: MarkStyle[]; onPick: (style: Omit<MarkStyle, 'id'>) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const tabs = [...(saved.length ? [{ id: 'mine', label: 'My Marks' }] : []), ...markCollections.map((x) => ({ id: x.id, label: x.label }))];
  const [tab, setTab] = useState(tabs[0]!.id);
  const list: Omit<MarkStyle, 'id'>[] = tab === 'mine' ? saved : markCollections.find((x) => x.id === tab)?.marks ?? [];
  return <View style={{ gap: 6 }}>
    <EditorLabel>Start from</EditorLabel>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tabs.map((t) => <SmallChip key={t.id} label={t.label} selected={tab === t.id} onPress={() => setTab(t.id)} />)}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{list.map((m, i) => <Pressable key={`${tab}-${i}`} accessibilityRole="button" accessibilityLabel={`${m.name}${m.meaning ? `: ${m.meaning}` : ''}`} onPress={() => { tap(); onPick(m); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, paddingLeft: 4, paddingRight: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
      <MarkGlyph mark={{ icon: m.icon, color: paintAccent(m.paint), gradient: m.paint.kind === 'gradient' ? m.paint.gradient : undefined }} size={20} glyph={13} />
      <Text style={{ fontSize: 13, color: c.text }}>{m.name}</Text>
    </Pressable>)}</View>
  </View>;
}

/** .muse-mark-icons: the 24 symbols as 34px tiles in the current paint; the chosen one ringed. */
export function SymbolGrid({ value, paint, onPick }: { value: MarkIcon | null; paint: Paint; onPick: (icon: MarkIcon) => void }) {
  const { theme } = useTheme(), c = theme.c, ink = accentColor(theme, paintAccent(paint));
  return <View style={{ gap: 6 }}>
    <EditorLabel>Symbol</EditorLabel>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{markIcons.map((i) => {
      const on = value === i.id, filled = on && paint.kind === 'gradient';
      return <Pressable key={i.id} accessibilityRole="radio" accessibilityLabel={i.label} accessibilityState={{ checked: on }} onPress={() => { tap(); onPick(i.id); }}
        style={{ width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: c.surfaceControl, overflow: 'hidden',
          shadowColor: c.selectedBorder, shadowOpacity: on ? 1 : 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 } }}>
        {filled && paint.kind === 'gradient' ? <GradientFill gradient={paint.gradient} radius={9} /> : null}
        <Icon name={markIconName(i.id)} size={16} color={filled ? '#fff' : ink} />
        {on ? <View pointerEvents="none" style={{ position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderRadius: 10, borderWidth: 2, borderColor: c.selectedBorder }} /> : null}
      </Pressable>;
    })}</View>
  </View>;
}

const sameGradient = (a: CustomGradient, b: CustomGradient) => JSON.stringify(a) === JSON.stringify(b);
function Swatch({ color, gradient, selected, label, onPress, wide }: { color?: string; gradient?: CustomGradient; selected: boolean; label: string; onPress: () => void; wide?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={() => { tap(); onPress(); }}
    style={{ width: wide ? 52 : 28, height: 28, borderRadius: wide ? 9 : 14, backgroundColor: color, overflow: 'hidden', borderWidth: selected ? 2 : 1, borderColor: selected ? theme.c.text : mixColor(theme.c.text, 0.15) }}>
    {gradient ? <GradientFill gradient={gradient} radius={wide ? 8 : 13} /> : null}
  </Pressable>;
}
/** MusePaintPicker: Solid (theme accents, your own hex, curated, saved) or Gradient (curated, saved, make your own). */
export function PaintPicker({ label, value, onChange, palette, onSaveColor, onSaveGradient, onForget }: {
  label: string; value: Paint; onChange: (p: Paint) => void; palette?: Palette;
  onSaveColor?: (color: `#${string}`) => void; onSaveGradient?: (g: CustomGradient) => void; onForget?: (item: { color: `#${string}` } | { gradient: CustomGradient }) => void;
}) {
  const { theme } = useTheme(), c = theme.c;
  const pin = (p: AccentColor) => (isHexColor(p) ? p : accentColor(theme, p) as `#${string}`);
  const [draft, setDraft] = useState<CustomGradient>(() => value.kind === 'gradient' ? value.gradient : { angle: 135, colors: [pin('primary'), pin('secondary')] });
  const [hex, setHex] = useState(value.kind === 'solid' && isHexColor(value.color) ? value.color : ''), [custom, setCustom] = useState(false);
  const solid: AccentColor = value.kind === 'solid' ? value.color : 'primary';
  const savedColor = value.kind === 'solid' && isHexColor(value.color) && !!palette?.colors.includes(value.color.toLowerCase() as `#${string}`);
  const savedGradient = value.kind === 'gradient' && !!palette?.gradients.some((g) => sameGradient(g, value.gradient));
  const pickGradient = (g: CustomGradient) => { setDraft(g); onChange({ kind: 'gradient', gradient: g }); };
  const hexOk = !hex || isHexColor(hex);
  return <View style={{ gap: 8 }}>
    <EditorLabel>{label}</EditorLabel>
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <SmallChip label="Solid" selected={value.kind === 'solid'} onPress={() => onChange({ kind: 'solid', color: solid })} />
      <SmallChip label="Gradient" selected={value.kind === 'gradient'} onPress={() => onChange({ kind: 'gradient', gradient: draft })} />
    </View>
    {value.kind === 'solid' ? <>
      <Text style={{ fontSize: 12.5, color: c.muted }}>Theme colors and your own</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {accentPresets.map((p) => <Swatch key={p} color={accentColor(theme, p)} label={`${p} color`} selected={solid === p || solid.toLowerCase() === pin(p).toLowerCase()} onPress={() => { const next = pin(p); setHex(next); onChange({ kind: 'solid', color: next }); }} />)}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: hexOk ? c.border : c.urgency, borderRadius: 999, paddingLeft: 4, paddingRight: 10, height: 30, backgroundColor: c.surfaceControl }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: accentColor(theme, solid) }} />
          <TextInput accessibilityLabel={`${label} hex value`} value={hex} placeholder="#8050cf" placeholderTextColor={mixColor(c.muted, 0.8)} maxLength={7} autoCapitalize="none" autoCorrect={false}
            onChangeText={(v) => { setHex(v); if (isHexColor(v)) onChange({ kind: 'solid', color: v as `#${string}` }); }} onBlur={() => { if (!hexOk) setHex(isHexColor(solid) ? solid : ''); }}
            style={{ width: 78, fontFamily: fonts.ui, fontSize: 13.5, color: c.text, paddingVertical: 0 }} />
        </View>
      </View>
      {!hexOk ? <Text style={{ fontSize: 12.5, color: c.urgency }}>Use six hexadecimal digits, such as #8050cf.</Text> : null}
      <View accessibilityLabel="Curated colors" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {curatedSolids.map((x) => <Swatch key={x} color={x} label={`Color ${x}`} selected={solid.toLowerCase() === x} onPress={() => { setHex(x); onChange({ kind: 'solid', color: x }); }} />)}
      </View>
      {palette?.colors.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><Text style={{ fontSize: 12, color: c.muted }}>Saved</Text>
        {palette.colors.map((x) => <Swatch key={x} color={x} label={`Saved color ${x}`} selected={solid.toLowerCase() === x} onPress={() => { setHex(x); onChange({ kind: 'solid', color: x }); }} />)}</View> : null}
      {onSaveColor ? savedColor ? <TextAction label="Remove from saved colors" onPress={() => onForget?.({ color: solid as `#${string}` })} /> : <TextAction label="Save to my colors" onPress={() => onSaveColor(pin(solid))} /> : null}
    </> : <>
      <View accessibilityLabel="Curated gradients" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {curatedGradients.map((g) => <Swatch key={g.id} wide gradient={g.gradient} label={g.label} selected={sameGradient(value.gradient, g.gradient)} onPress={() => pickGradient(g.gradient)} />)}
      </View>
      {palette?.gradients.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><Text style={{ fontSize: 12, color: c.muted }}>Saved</Text>
        {palette.gradients.map((g, i) => <Swatch key={i} wide gradient={g} label={`Saved gradient ${i + 1}`} selected={sameGradient(value.gradient, g)} onPress={() => pickGradient(g)} />)}</View> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: custom }} onPress={() => setCustom(!custom)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 30 }}>
        <Text style={{ fontSize: 11, color: c.text }}>{custom ? '▾' : '▸'}</Text><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>Make your own</Text>
      </Pressable>
      {custom ? <GradientBuilder value={value.gradient} onChange={pickGradient} /> : null}
      {onSaveGradient ? savedGradient ? <TextAction label="Remove from saved gradients" onPress={() => onForget?.({ gradient: value.gradient })} /> : <TextAction label="Save to my gradients" onPress={() => onSaveGradient(value.gradient)} /> : null}
    </>}
  </View>;
}
/** MuseGradientBuilder: two or three stops (hex) and one of four angles, with a live preview. */
function GradientBuilder({ value, onChange }: { value: CustomGradient; onChange: (g: CustomGradient) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [stops, setStops] = useState<string[]>(() => [...value.colors.filter(Boolean)] as string[]);
  const commit = (next: string[], angle = value.angle) => { setStops(next); const ok = next.filter(Boolean); if (ok.length >= 2 && ok.every((x) => isHexColor(x))) onChange({ colors: ok as CustomGradient['colors'], angle }); };
  return <View style={{ gap: 8 }}>
    <View style={{ height: 34, borderRadius: 10, overflow: 'hidden' }}><GradientFill gradient={value} radius={10} /></View>
    {stops.map((s, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: isHexColor(s) ? s : 'transparent', borderWidth: 1, borderColor: c.border }} />
      <TextInput accessibilityLabel={`Gradient color ${i + 1}`} value={s} maxLength={7} autoCapitalize="none" autoCorrect={false} onChangeText={(v) => commit(stops.map((x, j) => (j === i ? v : x)))}
        style={{ flex: 1, height: 36, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, borderColor: s && !isHexColor(s) ? c.urgency : c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
      {i === 2 ? <TextAction label="Remove" onPress={() => commit(stops.slice(0, 2))} /> : null}
    </View>)}
    {stops.length < 3 ? <TextAction label="Add a third color" onPress={() => commit([...stops, stops[1] ?? '#ffffff'])} /> : null}
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Text style={{ fontSize: 12.5, color: c.muted }}>Angle</Text>
      {gradientAngles.map((a) => <SmallChip key={a} label={`${a}°`} selected={value.angle === a} onPress={() => commit(stops, a)} />)}</View>
  </View>;
}

/** Link to one existing record (LinkPicker): only records Muse already has are offered. */
function LinkPicker({ kind, id, onChange }: { kind?: MarkLinkKind; id?: string; onChange: (kind?: MarkLinkKind, id?: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [planner] = useModule(stores.planner), [wellness] = useModule(stores.wellness), books = useBooks(), atlas = useAtlas();
  const options = useMemo<Record<MarkLinkKind, { id: string; label: string }[]>>(() => ({
    event: [...(planner.state?.events ?? [])].sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ id: e.id, label: `${e.date} · ${e.title}` })),
    task: (planner.state?.tasks ?? []).filter((t) => !t.complete).map((t) => ({ id: t.id, label: `${t.plannedDate ? `${t.plannedDate} · ` : ''}${t.title}` })),
    movement: (wellness.state?.types ?? []).filter((t) => !t.archived).map((t) => ({ id: t.id, label: t.name })),
    book: (books.records?.books ?? []).filter((b) => !b.archivedAt).map((b) => ({ id: b.id, label: b.title })),
    aspiration: atlas.aspirations.map((a) => ({ id: a.id, label: a.title })),
  }), [planner.state, wellness.state, books.records, atlas.aspirations]);
  const list = kind ? options[kind] : [], [query, setQuery] = useState('');
  const chosen = list.find((o) => o.id === id), matches = list.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8);
  return <View style={{ gap: 8 }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>Link to <Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>optional</Text></Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      <SmallChip label="Nothing" selected={!kind} onPress={() => onChange(undefined, undefined)} />
      {markLinkKinds.map((k) => <SmallChip key={k.id} label={k.label} selected={kind === k.id} onPress={() => { setQuery(''); onChange(k.id, undefined); }} />)}
    </View>
    {kind ? chosen ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><Text style={{ fontSize: 13.5, color: c.text }}>Linked: <Text style={{ fontFamily: fonts.uiSemibold }}>{chosen.label}</Text></Text><TextAction label="Change" onPress={() => onChange(kind, undefined)} /></View>
      : <View style={{ gap: 4 }}>
        <TextInput accessibilityLabel={`Find a ${kind}`} placeholder="Find…" placeholderTextColor={mixColor(c.muted, 0.8)} value={query} onChangeText={setQuery}
          style={{ height: 38, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
        {matches.map((o) => <Pressable key={o.id} accessibilityRole="button" onPress={() => onChange(kind, o.id)} style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 9 }}><Text numberOfLines={1} style={{ fontSize: 14, color: c.text }}>{o.label}</Text></Pressable>)}
        {!list.length ? <Text style={{ fontSize: 12.5, color: c.muted }}>Nothing to link yet.</Text> : !matches.length ? <Text style={{ fontSize: 12.5, color: c.muted }}>No matches.</Text> : null}
      </View> : null}
  </View>;
}

type Draft = Omit<MuseMark, 'revision'> & { revision?: number };
/** MarkEditor: a date Mark is visual-only unless it points at an existing record; nothing new is created either way. */
export function MarkEditor({ mark, date, onDone }: { mark?: MuseMark; date: string; onDone: () => void }) {
  const { theme } = useTheme(), c = theme.c;
  const { library, changeLibrary } = useMarkLibrary();
  const [draft, setDraft] = useState<Draft>(() => mark ?? { id: crypto.randomUUID(), date, icon: 'star', color: 'primary', label: '' });
  const [busy, setBusy] = useState(false), [confirming, setConfirming] = useState(false), [error, setError] = useState(''), [keep, setKeep] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const paint: Paint = draft.gradient ? { kind: 'gradient', gradient: draft.gradient } : { kind: 'solid', color: draft.color };
  const setPaint = (p: Paint) => set(p.kind === 'solid' ? { color: p.color, gradient: undefined } : { color: paintAccent(p), gradient: p.gradient });
  const apply = (s: Omit<MarkStyle, 'id'>) => set({ icon: s.icon, label: s.name, meaning: s.meaning, ...(s.paint.kind === 'solid' ? { color: s.paint.color, gradient: undefined } : { color: paintAccent(s.paint), gradient: s.paint.gradient }) });
  const existing = library.markStyles.find((m) => m.icon === draft.icon && JSON.stringify(m.paint) === JSON.stringify(paint) && m.name === (draft.label.trim() || iconLabel(draft.icon)));
  async function submit() {
    if (draft.linkKind && !draft.linkId) { setError('Choose what to link, or pick Nothing.'); return; } setError(''); setBusy(true);
    if (keep && !existing) changeLibrary({ type: 'mark/save', style: { id: newLibraryId('mark'), name: (draft.label.trim() || iconLabel(draft.icon)).slice(0, 40), icon: draft.icon, paint, ...(draft.meaning?.trim() ? { meaning: draft.meaning.trim() } : {}) } });
    const problem = await saveMuseMark({ ...draft, meaning: draft.meaning?.trim() || undefined }); setBusy(false);
    if (problem) setError(problem); else onDone();
  }
  return <View style={{ gap: 14 }}>
    <MarkQuickPick saved={library.markStyles} onPick={apply} />
    <SymbolGrid value={draft.icon} paint={paint} onPick={(icon) => set({ icon })} />
    <PaintPicker label="Color" value={paint} onChange={setPaint} palette={library.palette}
      onSaveColor={(color) => changeLibrary({ type: 'palette/color', color })} onSaveGradient={(gradient) => changeLibrary({ type: 'palette/gradient', gradient })}
      onForget={(x) => changeLibrary('color' in x ? { type: 'palette/remove-color', color: x.color } : { type: 'palette/remove-gradient', gradient: x.gradient })} />
    <MarkField label="Label" hint="optional" value={draft.label} max={40} placeholder="London, Mom’s birthday…" onChange={(label) => set({ label })} />
    <MarkField label="Meaning" hint="optional · shown in the key" value={draft.meaning ?? ''} max={200} placeholder="e.g. Pink suitcase = vacation" onChange={(meaning) => set({ meaning })} />
    {existing ? <Text style={{ fontSize: 12.5, color: c.muted }}>In My Marks as “{existing.name}”.</Text> : <CheckLine checked={keep} label="Save this style to My Marks" onPress={() => setKeep(!keep)} />}
    <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
      <DateField label="Date" value={draft.date} onChange={(v) => v && set({ date: v, endDate: draft.endDate && draft.endDate < v ? undefined : draft.endDate })} />
      <DateField label="Through (optional)" value={draft.endDate} optional emptyLabel="Add an end" onChange={(v) => set({ endDate: v && v > draft.date ? v : undefined })} />
    </View>
    <LinkPicker kind={draft.linkKind} id={draft.linkId} onChange={(linkKind, linkId) => set({ linkKind, linkId })} />
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13, color: c.urgency }}>{error}</Text> : null}
    <Text style={{ fontSize: 12.5, color: c.muted }}>A Mark is a symbol only. It never logs activity, completes anything or counts toward progress.</Text>
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <MuseButton primary height={40} label={mark ? 'Save Mark' : 'Add Mark'} disabled={busy} onPress={() => void submit()} style={{ paddingHorizontal: 16 }} />
      <MuseButton height={40} label="Cancel" onPress={onDone} style={{ paddingHorizontal: 14 }} />
      {mark ? confirming ? <ConfirmRemove onRemove={() => void removeMuseMark(mark.id).then((p) => (p ? setError(p) : onDone()))} onKeep={() => setConfirming(false)} /> : <TextAction label="Remove Mark" onPress={() => setConfirming(true)} /> : null}
    </View>
  </View>;
}

/** MyMarksKey: the person's own Marks with their meanings; removing one keeps placed Marks. */
export function MyMarksKey() {
  const { theme } = useTheme(), c = theme.c;
  const { library, changeLibrary } = useMarkLibrary();
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!library.markStyles.length) return null;
  return <View style={{ gap: 6 }}>
    <EditorLabel>My Marks</EditorLabel>
    {library.markStyles.map((m) => <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <MarkGlyph mark={{ icon: m.icon, color: paintAccent(m.paint), gradient: m.paint.kind === 'gradient' ? m.paint.gradient : undefined }} size={18} glyph={12} />
      <Text style={{ flex: 1, fontSize: 13.5, color: c.text }}><Text style={{ fontFamily: fonts.uiSemibold }}>{m.name}</Text>{m.meaning ? ` — ${m.meaning}` : ''}</Text>
      {confirm === m.id ? <ConfirmRemove label="Remove from My Marks? Placed Marks stay." onRemove={() => { changeLibrary({ type: 'mark/remove', id: m.id }); setConfirm(null); }} onKeep={() => setConfirm(null)} />
        : <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${m.name} from My Marks`} hitSlop={8} onPress={() => setConfirm(m.id)}><Text style={{ fontSize: 16, color: c.muted }}>×</Text></Pressable>}
    </View>)}
  </View>;
}
