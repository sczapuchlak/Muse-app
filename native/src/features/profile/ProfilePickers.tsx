import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { avatarGroups, museAvatars } from '@/lib/profile/avatars';
import { badgeAccent, badgeById, badgeCategories, MAX_BADGES, profileBadges, type BadgeCategory } from '@/lib/profile/badges';
import { creatorGradients, familyLabels, gradientCss, offeredGradients, type GradientFamily } from '@/lib/profile/gradients';
import { extraIcons } from '@/lib/icon-catalog';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { BannerPaint } from '@native/components/BannerPaint';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { mixColor } from '@native/components/MusePrimitives';
import { themeList, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { BadgePill } from './ProfileView';

/* Ports of AvatarPicker, BadgePicker and the gradient/theme radio groups (Profile.css). */

const fill = { position: 'absolute' as const, left: 0, top: 0, right: 0, bottom: 0 };
export const smallLabel = (c: { muted: string }) => ({ fontFamily: fonts.uiSemibold, fontSize: 11.2, letterSpacing: 1.1, textTransform: 'uppercase' as const, color: c.muted });

/** .muse-avatar-grid: the cast in groups; the chosen one wears the sparkly gold ring and a twinkle. */
export function AvatarPicker({ value, onChange, size = 64 }: { value: string; onChange: (id: string) => void; size?: number }) {
  const { theme } = useTheme(), c = theme.c, cell = size + 12, { height } = useWindowDimensions(), [width, setWidth] = useState(0);
  // repeat(auto-fill, minmax(cell, 1fr)) with justify-items:center: as many columns as fit, spread evenly.
  const cols = Math.max(1, Math.floor((width + 10) / (cell + 10))), column = width ? (width - (cols - 1) * 10) / cols : cell;
  // .muse-avatar-picker: the long cast scrolls inside its own box (max-height: min(62vh, 560px)).
  return <ScrollView nestedScrollEnabled style={{ maxHeight: Math.min(height * 0.62, 560) }} contentContainerStyle={{ gap: 14, paddingVertical: 2, paddingRight: 6 }}>{avatarGroups.map((group) => <View key={group} accessibilityRole="radiogroup" accessibilityLabel={group} style={{ gap: 6 }}>
    <Text style={smallLabel(c)}>{group}</Text>
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{museAvatars.filter((a) => a.group === group).map((a) => { const on = value === a.id; return <View key={a.id} style={{ width: column, alignItems: 'center' }}><Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a.name} onPress={() => onChange(a.id)} style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>
      {on ? <View style={{ position: 'absolute', left: 1, top: 1, right: 1, bottom: 1, borderRadius: 999, overflow: 'hidden', shadowColor: '#facc15', shadowOpacity: 0.75, shadowRadius: 5 }}><CssGradient css="conic-gradient(#fff4c2,#f5b52e,#ffe9a0,#c98a12,#fff8dc,#f2a91b,#fff4c2)" style={fill} /><View style={{ position: 'absolute', left: 3.5, top: 3.5, right: 3.5, bottom: 3.5, borderRadius: 999, backgroundColor: c.surface }} /></View> : null}
      <MuseAvatar id={a.id} size={size} decorative />
      {on ? <Text style={{ position: 'absolute', top: -3, right: -1, fontSize: 15, lineHeight: 15, color: '#fde68a', textShadowColor: '#facc15', textShadowRadius: 6 }}>✦</Text> : null}
    </Pressable></View>; })}</View>
  </View>)}</ScrollView>;
}

/** Personality badges without the wall: your picks, then one category at a time (or search across all). At most six. */
export function BadgePicker({ chosen, onChange }: { chosen: string[]; onChange: (next: string[]) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [category, setCategory] = useState<BadgeCategory>(() => badgeById(chosen[0] ?? '')?.category ?? badgeCategories[0].id), [query, setQuery] = useState('');
  const term = query.trim().toLowerCase(), list = term ? profileBadges.filter((b) => b.label.toLowerCase().includes(term)) : profileBadges.filter((b) => b.category === category);
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]), full = chosen.length >= MAX_BADGES;
  return <View style={{ gap: 12, marginTop: 10 }}>
    <View style={{ gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, borderRadius: 12 }}>
      <Text style={smallLabel(c)}>Your badges · {chosen.length}/{MAX_BADGES}{full ? ' · remove one to choose another' : ''}</Text>
      {chosen.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{chosen.map((id) => { const b = badgeById(id); return b ? <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Remove ${b.label}`} onPress={() => toggle(id)}><BadgePill badge={b} size={14} selected trailing={<Icon name="close" size={12} color={c.text} />} /></Pressable> : null; })}</View>
        : <Text style={smallLabel(c)}>None yet. Browse a category or search below.</Text>}
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 12, borderWidth: 1, borderColor: c.border, borderRadius: 999, backgroundColor: c.surfaceControl }}>
      <Icon name="search" size={15} color={c.muted} /><TextInput accessibilityLabel="Search badges" value={query} onChangeText={setQuery} placeholder="Search badges…" placeholderTextColor={c.muted} style={{ flex: 1, minHeight: 40, color: c.text, fontFamily: fonts.ui, fontSize: 15 }} />
    </View>
    {!term ? <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{badgeCategories.map((cat) => { const picked = chosen.filter((id) => badgeById(id)?.category === cat.id).length, on = category === cat.id; return <Pressable key={cat.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setCategory(cat.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? cat.accent : mixColor(cat.accent, 0.45), backgroundColor: on ? mixColor(cat.accent, 0.1) : 'transparent' }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.84, color: on ? c.text : c.muted }}>{cat.label}</Text>{picked > 0 ? <View style={{ minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 999, backgroundColor: cat.accent, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 10.6, color: '#fff', fontFamily: fonts.uiSemibold }}>{picked}</Text></View> : null}
    </Pressable>; })}</View> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{list.length ? list.map((b, i) => { const on = chosen.includes(b.id); return <Pressable key={b.id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !on && full }} disabled={!on && full} onPress={() => toggle(b.id)}><BadgePill badge={b} size={14} selected={on} dim={!on && full} index={i} trailing={on ? <Icon name="check" size={13} color={badgeAccent(b.category)} /> : null} /></Pressable>; })
      : <Text style={smallLabel(c)}>No badges match “{query}”.</Text>}</View>
  </View>;
}

/** .muse-gradient-gallery: 46px gradient swatches per family; creator exclusives get a gold rim and a star. */
export function GradientGallery({ value, onChange, label, creator = false }: { value: string; onChange: (id: string) => void; label: string; creator?: boolean }) {
  const { theme } = useTheme(), c = theme.c, families = Object.keys(familyLabels) as GradientFamily[];
  const swatch = (g: { id: string; name: string }, exclusive = false) => { const on = value === g.id; return <Pressable key={g.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={exclusive ? `${g.name}, creator exclusive` : g.name} onPress={() => onChange(g.id)} style={{ width: exclusive ? 62 : 46, height: 46, borderRadius: 14, borderWidth: on ? 2 : exclusive ? 1.5 : 1, borderColor: on ? c.selectedBorder : exclusive ? '#f5b52e' : c.border, padding: 2, ...(on ? { shadowColor: c.selectedBorder, shadowOpacity: 0.4, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } } : {}) }}>
    <View style={{ flex: 1, borderRadius: 11, overflow: 'hidden' }}><BannerPaint id={g.id} style={fill} /></View>
    {exclusive ? <Text style={{ position: 'absolute', top: -7, right: -6, fontSize: 13, color: '#fde68a', textShadowColor: '#facc15', textShadowRadius: 6 }}>✦</Text> : null}
  </Pressable>; };
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 10 }}>
    {families.map((f) => <View key={f} style={{ gap: 4 }}><Text style={smallLabel(c)}>{familyLabels[f]}</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{offeredGradients.filter((g) => g.family === f).map((g) => swatch(g))}</View></View>)}
    {creator ? <View style={{ gap: 4 }}><Text style={[smallLabel(c), { color: '#f5b52e', fontFamily: fonts.uiBold }]}>✦ Creator exclusives · only you have these</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{creatorGradients.map((g) => swatch(g, true))}</View></View> : null}
  </View>;
}

/** .muse-customizer-themes: an orb and a name per theme, two to a row on a phone. */
export function ThemeChoices({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View accessibilityRole="radiogroup" accessibilityLabel="Profile theme" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{themeList.map((t) => { const on = value === t.id; return <Pressable key={t.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(t.id)} style={{ width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? c.washSecondary : c.surfaceSubtle }}>
    <View style={{ width: 24, height: 24, borderRadius: 12, overflow: 'hidden' }}><CssGradient css={t.preview} style={fill} /></View><Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.uiMedium, fontSize: 12.8, color: on ? c.selectedText : c.text }}>{t.name}</Text>
  </Pressable>; })}</View>;
}

const basics = [['sparkle', 'Muse star'], ['home', 'Home'], ['rituals', 'Ritual'], ['movement', 'Movement'], ['water', 'Water'], ['meals', 'Meals'], ['notes', 'Notes'], ['calendar', 'Calendar'], ['moon', 'Moon'], ['money', 'Money'], ['mood', 'Feeling']] as const;
const icons = [...basics.map(([id, label]) => ({ id: id as string, label: label as string, category: 'Everyday' })), ...Object.entries(extraIcons).map(([id, [label, category]]) => ({ id, label, category: category as string }))];
/** MuseIconPicker: a "Choose icon" button that opens search, categories and a grid. */
/** allowNone: MuseIconPicker's "None" option first (organization editors); the button then shows no glyph until one is chosen. */
export function IconPicker({ value, onChange, allowNone }: { value: string; onChange: (id: string) => void; allowNone?: boolean }) {
  const { theme } = useTheme(), c = theme.c, [open, setOpen] = useState(false), [query, setQuery] = useState(''), [category, setCategory] = useState('All');
  const shown = useMemo(() => icons.filter((i) => (category === 'All' || i.category === category) && `${i.label} ${i.id}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 120), [category, query]);
  return <View style={{ gap: 8, flex: 1, minWidth: 0 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: open ? c.selectedBorder : c.border, backgroundColor: open ? c.washSecondary : c.surface }}>{value || !allowNone ? <Icon name={value || 'sparkle'} size={18} color={open ? c.selectedText : c.text} /> : null}<Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: open ? c.selectedText : c.text }}>Choose icon</Text></Pressable>
    {open ? <View style={{ gap: 10, padding: 12, borderWidth: 1, borderColor: c.border, borderRadius: 14, backgroundColor: c.surfaceSubtle }}>
      <TextInput accessibilityLabel="Search icons" placeholder="Find an icon…" placeholderTextColor={c.muted} value={query} onChangeText={setQuery} style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, color: c.text, fontFamily: fonts.ui, fontSize: 15 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{['All', ...new Set(icons.map((i) => i.category))].map((cat) => <Pressable key={cat} accessibilityRole="button" accessibilityState={{ selected: category === cat }} onPress={() => setCategory(cat)} style={{ minHeight: 32, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: category === cat ? c.selectedBorder : c.border, backgroundColor: category === cat ? c.washSecondary : c.surface }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.2, color: category === cat ? c.selectedText : c.text }}>{cat}</Text></Pressable>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{allowNone ? <Pressable accessibilityRole="button" accessibilityLabel="No icon" accessibilityState={{ selected: !value }} onPress={() => { onChange(''); setOpen(false); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: !value ? c.selectedBorder : 'transparent', backgroundColor: !value ? c.washSecondary : 'transparent' }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 11, color: c.text }}>None</Text></Pressable> : null}{shown.map((i) => <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={i.label} accessibilityState={{ selected: value === i.id }} onPress={() => { onChange(i.id); setOpen(false); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: value === i.id ? c.selectedBorder : 'transparent', backgroundColor: value === i.id ? c.washSecondary : 'transparent' }}><Icon name={i.id} size={20} color={c.text} /></Pressable>)}</View>
    </View> : null}
  </View>;
}
