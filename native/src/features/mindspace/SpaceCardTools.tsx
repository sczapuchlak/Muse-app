import { MaterialArt } from '@native/features/envision/compass/stories/MaterialArt';
import React, { createContext, useContext, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Paint } from '@/lib/planner-customization';
import { isHexColor, type AccentColor } from '@/lib/appearance-values';
import { applyLookPreset, cardFromTemplate, cardIcons, lookPresets, presetOf, templateFields, type CardData, type CardLook, type CardTemplate } from '@/lib/lists/blocks';
import { Text, type MuseTextProps } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { MuseButton, TOUCH, mixColor, parseColor, rem } from '@native/components/MusePrimitives';
import { MuseModal } from '@native/components/MuseModal';
import { Segmented, tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { GradientFill, PaintPicker } from '@native/features/futurelog/marks';
import { createCardTemplate, deleteCardTemplate, updateCardTemplate, useSpaces } from './spacesStore';

/* ── A card's look (components/lists/cardLook.ts + Spaces.css [data-painted]/[data-border]/[data-ink]) ── */

type Ink = { ink: string; soft: string; line: string } | null;
const InkContext = createContext<Ink>(null);
/** Text inside a painted card: dark or light ink when a strong background needs it; otherwise the theme's own. */
export function CardText(props: MuseTextProps) {
  const ink = useContext(InkContext);
  if (!ink) return <Text {...props} />;
  const flat = StyleSheet.flatten(props.style as StyleProp<TextStyle>) ?? {};
  const soft = props.tone === 'muted' || props.tone === 'cardMuted' || flat.textTransform === 'uppercase';
  return <Text {...props} style={[props.style, { color: soft ? ink.soft : ink.ink }]} />;
}
const channel = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (hex: string) => { const p = parseColor(hex); return p ? 0.2126 * channel(p[0]) + 0.7152 * channel(p[1]) + 0.0722 * channel(p[2]) : null; };

export function PaintLayer({ paint, radius, opacity = 1, vertical }: { paint: Paint; radius: number; opacity?: number; vertical?: boolean }) {
  const { theme } = useTheme();
  if (paint.kind === 'solid') return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius, opacity, backgroundColor: accentColor(theme, paint.color) }} />;
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius, opacity, overflow: 'hidden' }}><GradientFill gradient={vertical ? { ...paint.gradient, angle: 180 } : paint.gradient} radius={radius} /></View>;
}

/** The card's frame: background paint at its strength over the glass surface, a left stripe or full outline, and the ink. */
export function LookFrame({ look, radius = 16, style, children }: { look?: CardLook; radius?: number; style?: object; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  if (!look) return <View style={[{ borderRadius: radius, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.secondary, 0.025) }, style]}>{children}</View>;
  const strength = look.strength ?? 100, placement = look.border ? look.placement ?? 'left' : 'none';
  const stops = !look.bg ? [] : look.bg.kind === 'solid' ? [accentColor(theme, look.bg.color)] : (look.bg.gradient.colors.filter(Boolean) as AccentColor[]).map((x) => (isHexColor(x) ? x : accentColor(theme, x)));
  const ls = stops.map(lum).filter((x): x is number => x !== null), l = look.bg && strength >= 55 && ls.length ? ls.reduce((a, b) => a + b, 0) / ls.length : null;
  const ink: Ink = l === null ? null : l > 0.42 ? { ink: '#1d1828', soft: 'rgba(29,24,40,.66)', line: 'rgba(29,24,40,.16)' } : { ink: '#ffffff', soft: 'rgba(255,255,255,.76)', line: 'rgba(255,255,255,.24)' };
  const full = placement === 'full' && look.border;
  const body = (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: full ? 0 : 1, borderColor: full ? 'transparent' : c.border, backgroundColor: look.bg ? c.surface : mixColor(c.secondary, 0.025), paddingLeft: placement === 'left' ? 6 : 0 }, full ? { margin: 2, borderRadius: radius - 2 } : null]}>
      {look.bg ? <PaintLayer paint={look.bg} radius={radius} opacity={strength / 100} /> : null}
      {placement === 'left' && look.border ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, overflow: 'hidden' }}><PaintLayer paint={look.border} radius={0} vertical /></View> : null}
      <InkContext.Provider value={ink}><View style={style}>{children}</View></InkContext.Provider>
    </View>
  );
  if (!full) return body;
  return <View style={{ borderRadius: radius }}><PaintLayer paint={look.border!} radius={radius} />{body}</View>;
}
function EmojiTile({ icon, size, bg }: { icon: string; size: number; bg?: Paint }) {
  const { theme: { c } } = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.chart1 ?? c.primary, 0.16, c.surfaceControl) }}>{bg ? <PaintLayer paint={bg} radius={size * 0.32} /> : null}<Text style={{ fontSize: size * 0.54, lineHeight: size * 0.72 }}>{icon}</Text></View>;
}
/** The card's tile: the preset glyph on its gradient, or on the look's own "Emoji tile" paint. */
export function LookTile({ icon, tone, size, look }: { icon: string; tone: number; size: number; look?: CardLook }) {
  // An illustration from the website's icon chooser: art:<material>:<category>.
  if (icon.startsWith('art:')) { const [, key, category] = icon.split(':'); return <MaterialArt refKey={key || undefined} category={category || undefined} size={Math.round(size * 0.76)} tile={size} radius={size * 0.32} />; }
  // An emoji sits on its own soft tile (.muse-space-emoji), never on the gradient a Muse glyph wears.
  if (!(cardIcons as readonly string[]).includes(icon) && /[^\x00-\x7f]/.test(icon)) return <EmojiTile icon={icon} size={size} bg={look?.iconBg} />;
  if (!look?.iconBg) return <IconTile name={icon} tone={tone as MuseTone} size={size} />;
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}><PaintLayer paint={look.iconBg} radius={size * 0.32} /><Icon name={icon} glyph size={Math.round(size * 0.55)} color="#ffffff" strokeWidth={2} /></View>;
}

/* ── Appearance (SpaceCards AppearanceEditor) ── */

const label = (t: string, c: { muted: string }) => <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.68), letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
const STRENGTHS = [8, 15, 22, 35, 55, 75, 100];
/**
 * A starting preset, then the background (Theme, a colour or a gradient, with a strength for soft callout tints), the
 * border on its own (left stripe, full outline or none), the emoji tile's background, and the title style.
 */
export function AppearanceEditor({ look, onChange }: { look: CardLook | undefined; onChange: (look: CardLook | undefined) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [open, setOpen] = useState(!!look);
  const l = look ?? {};
  const set = (patch: Partial<CardLook>) => { const next: CardLook = { ...l, ...patch }; for (const k of Object.keys(next) as (keyof CardLook)[]) if (next[k] === undefined) delete next[k]; onChange(Object.keys(next).length ? next : undefined); };
  const placement = l.border ? l.placement ?? 'left' : 'none';
  const sample: Paint = { kind: 'solid', color: 'primary' };
  return (
    <View style={{ gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
        <Icon name="themes" size={14} color={c.text} /><Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Appearance</Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={14} color={c.muted} /></View>
      </Pressable>
      {open ? <>
        <View accessibilityLabel="Appearance presets" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {lookPresets.map((p) => <MuseButton key={p} height={36} selected={l.preset === p} label={p[0].toUpperCase() + p.slice(1)} style={{ paddingHorizontal: 12 }} onPress={() => onChange(applyLookPreset(p, l))} />)}
        </View>
        <View style={{ gap: 6 }}>
          {label('Background', c)}
          <MuseButton height={36} label="Theme" selected={!l.bg} onPress={() => set({ bg: undefined, strength: undefined, preset: undefined })} />
          <PaintPicker label="" value={l.bg ?? sample} onChange={(bg) => set({ bg, preset: undefined })} />
        </View>
        {l.bg ? <View style={{ gap: 6 }}>
          {label(`Strength · ${l.strength ?? 100}%`, c)}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{STRENGTHS.map((v) => <MuseButton key={v} height={34} selected={(l.strength ?? 100) === v} label={`${v}%`} style={{ paddingHorizontal: 10 }} onPress={() => set({ strength: v })} />)}</View>
        </View> : null}
        <View style={{ gap: 6 }}>
          {label('Border', c)}
          <Segmented value={placement} options={[{ value: 'left', label: 'Left stripe' }, { value: 'full', label: 'Full outline' }, { value: 'none', label: 'None' }]}
            onChange={(v) => set(v === 'none' ? { placement: 'none', border: undefined } : { placement: v, border: l.border ?? sample, preset: undefined })} />
          {placement !== 'none' ? <PaintPicker label="Border colour" value={l.border ?? sample} onChange={(border) => set({ border, preset: undefined })} /> : null}
        </View>
        <View style={{ gap: 6 }}>
          {label('Emoji tile', c)}
          <MuseButton height={36} label="Soft" selected={!l.iconBg} onPress={() => set({ iconBg: undefined })} />
          <PaintPicker label="" value={l.iconBg ?? sample} onChange={(iconBg) => set({ iconBg })} />
        </View>
        <View style={{ gap: 6 }}>
          {label('Title', c)}
          <Segmented value={l.title === 'editorial' ? 'editorial' : 'standard'} options={[{ value: 'standard', label: 'Standard' }, { value: 'editorial', label: 'Editorial' }]} onChange={(t) => set({ title: t === 'editorial' ? 'editorial' : undefined })} />
        </View>
        {look ? <MuseButton height={36} label="Reset appearance" onPress={() => onChange(undefined)} /> : null}
      </> : null}
    </View>
  );
}

/* ── Card templates (SpaceTemplates: My card templates, Save as card template, Manage) ── */

/** My card templates, as choices in Add to this space. */
export function TemplateChoices({ onPick, onManage }: { onPick: (card: CardData) => void; onManage: () => void }) {
  const { theme: { c } } = useTheme();
  const s = useSpaces();
  if (!s.templatesReady) return null;
  const mine = [...s.cardTemplates].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: rem(0.68), letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>My card templates</Text>
        {mine.length ? <Text variant="label" tone="link" onPress={onManage}>Manage</Text> : null}
      </View>
      {mine.length ? mine.map((t) => { const p = presetOf(t.preset); return (
        <Pressable key={t.id} accessibilityRole="button" accessibilityLabel={`Add a ${t.name} card`} onPress={() => { tap(); onPick(cardFromTemplate(t)); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.surfaceSubtle : c.surfaceRaised })}>
          <LookTile icon={t.icon && t.icon !== 'none' ? t.icon : p.icon} tone={p.tone} size={30} />
          <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{t.name}</Text><Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>{t.fields.length} field{t.fields.length === 1 ? '' : 's'}</Text></View>
        </Pressable>
      ); }) : <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: c.muted }}>No card templates yet. Build a card your way, then choose Save as card template in its editor. It appears here, in every space.</Text>}
    </View>
  );
}

/** Save as card template: the card's structure (fields without values, look, display), never its content. */
export function SaveTemplateButton({ card, open: start, onDone }: { card: CardData; /** open straight into naming (from the card's ⋯ menu), no button */ open?: boolean; onDone?: () => void }) {
  const { theme: { c } } = useTheme();
  const s = useSpaces();
  const [open, setOpenRaw] = useState(!!start), [name, setName] = useState(start ? card.template?.name ?? (card.title || presetOf(card.preset).label) : ''), [done, setDone] = useState('');
  const setOpen = (v: boolean) => { setOpenRaw(v); if (!v && start) onDone?.(); };
  if (!s.templatesReady) return null;
  const save = async () => {
    const id = await createCardTemplate(name, templateFields(card));
    if (id) { setOpen(false); setDone(`Saved “${name.trim() || 'Card'}” to My card templates.`); }
  };
  return <>
    {start ? null : <MuseButton label="Save as card template" onPress={() => { setName(card.template?.name ?? (card.title || presetOf(card.preset).label)); setDone(''); setOpen(true); }} />}
    {done && !start ? <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: c.success }}>{done}</Text> : null}
    <MuseModal visible={open} title="Save as card template" onClose={() => setOpen(false)} onDone={() => void save()} doneLabel="Save template" doneDisabled={s.busy}>
      <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.muted }}>Its fields, layout and look are saved, without what you wrote. It appears in Add to this space, in every space.</Text>
        <TextInput accessibilityLabel="Template name" value={name} onChangeText={setName} maxLength={80} placeholder="Template name" placeholderTextColor={c.muted} style={{ minHeight: TOUCH, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, paddingHorizontal: 12, fontFamily: fonts.ui, fontSize: 16, color: c.text }} />
      </View>
    </MuseModal>
  </>;
}

/** Manage my card templates: rename, reorder or delete. Cards already made keep their own fields. */
export function TemplateManager({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { theme: { c } } = useTheme();
  const s = useSpaces();
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null), [confirm, setConfirm] = useState<string | null>(null);
  const mine = [...s.cardTemplates].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  const move = (t: CardTemplate, by: -1 | 1) => { const i = mine.indexOf(t), other = mine[i + by]; if (!other) return; void updateCardTemplate(t.id, { position: other.position }).then(() => updateCardTemplate(other.id, { position: t.position })); };
  return (
    <MuseModal visible={visible} title="My card templates" onClose={() => { setEditing(null); setConfirm(null); onClose(); }} cancelLabel="Done">
      <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.muted }}>Templates you saved from your own cards. Changing or deleting one never changes cards already made.</Text>
        {!mine.length ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.text }}>No card templates yet.</Text> : null}
        {mine.map((t, i) => { const p = presetOf(t.preset); return (
          <View key={t.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: i ? 1 : 0, borderColor: c.divider }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <LookTile icon={t.icon && t.icon !== 'none' ? t.icon : p.icon} tone={p.tone} size={28} />
              <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{t.name}</Text><Text style={{ fontFamily: fonts.ui, fontSize: 12, color: c.muted }}>{p.label} · {t.fields.length} field{t.fields.length === 1 ? '' : 's'}</Text></View>
              {confirm === t.id ? <>
                <Text variant="label" tone="link" onPress={() => setConfirm(null)}>Keep</Text>
                <Text variant="label" tone="urgency" onPress={() => { setConfirm(null); void deleteCardTemplate(t.id); }}>Delete</Text>
              </> : <>
                <Pressable accessibilityRole="button" accessibilityLabel={`Move ${t.name} up`} disabled={!i} onPress={() => move(t, -1)} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', opacity: i ? 1 : 0.3 }}><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="chevron" size={15} color={c.text} /></View></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Move ${t.name} down`} disabled={i === mine.length - 1} onPress={() => move(t, 1)} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', opacity: i === mine.length - 1 ? 0.3 : 1 }}><Icon name="chevron" size={15} color={c.text} /></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Rename ${t.name}`} onPress={() => setEditing({ id: t.id, name: t.name })} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}><Icon name="edit" size={16} color={c.text} /></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${t.name}`} onPress={() => setConfirm(t.id)} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}><Icon name="trash" size={16} color={c.muted} /></Pressable>
              </>}
            </View>
            {editing?.id === t.id ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput accessibilityLabel="Template name" value={editing.name} onChangeText={(v) => setEditing({ id: t.id, name: v })} maxLength={80} style={{ flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, paddingHorizontal: 12, fontFamily: fonts.ui, fontSize: 16, color: c.text }} />
              <MuseButton primary height={40} label="Save" disabled={!editing.name.trim()} onPress={() => { void updateCardTemplate(t.id, { name: editing.name.trim() }); setEditing(null); }} />
            </View> : null}
          </View>
        ); })}
      </View>
    </MuseModal>
  );
}
