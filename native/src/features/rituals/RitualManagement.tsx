import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { accentPresets, isHexColor, validGradient, type AccentColor, type CustomGradient } from '@/lib/appearance-values';
import type { RitualDefinition, RitualGroupDefinition } from '@/lib/rituals';
import { extraIcons } from '@/lib/icon-catalog';
import { stores } from '@native/data/stores';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { OverflowMenu } from '@native/components/OverflowMenu';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { MuseButton, TOUCH, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme, type MuseTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { accentColor } from '@native/theme/accent';
import { ChoicePill, ChoiceRow, FormInput, Small } from './formParts';

type Store = ReturnType<typeof stores.rituals>;
type Snapshot = ReturnType<Store['getSnapshot']>;
const basics = [['sparkle', 'Muse star'], ['home', 'Home'], ['rituals', 'Ritual'], ['movement', 'Movement'], ['water', 'Water'], ['meals', 'Meals'], ['notes', 'Notes'], ['calendar', 'Calendar'], ['moon', 'Moon'], ['money', 'Money'], ['mood', 'Feeling']] as const;
const icons = [...basics.map(([id, label]) => ({ id: id as string, label: label as string, category: 'Everyday' })), ...Object.entries(extraIcons).map(([id, [label, category]]) => ({ id, label, category }))];

/** .muse-icon-button: 44px on touch, muted glyph, transparent until pressed. */
function IconAction({ icon, label, onPress, disabled }: { icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  const { theme: { c } } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.border : 'transparent', backgroundColor: pressed ? c.washSecondary : 'transparent', opacity: disabled ? 0.4 : 1 })}>
      <Icon name={icon} size={18} color={c.muted} />
    </Pressable>
  );
}

/** MuseModal: a centered glass dialog over a dimmed page. */
function ConfirmModal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: theme.dark ? 'rgba(0,0,0,.5)' : 'rgba(20,16,40,.28)' }}>
        <Pressable onPress={() => {}} style={{ gap: 12, padding: 20, borderRadius: webRadius.card, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 12 } }}>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: rem(1), color: c.text }}>{title}</Text>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * components/rituals/RitualLifecycle.tsx: the row's ⋯ is a small dropdown — Move up / Move down / Move to a group,
 * Pause or Resume from today, Archive or Restore from today, Delete permanently… (which asks in a modal).
 */
export function RitualLifecycle({ ritual, view, store, today }: { ritual: RitualDefinition; view: Snapshot; store: Store; today: string }) {
  const { theme: { c } } = useTheme();
  const [deleting, setDeleting] = useState(false);
  const state = view.state, mode = ritual.status ?? 'active', count = state.entries.filter((e) => e.ritualId === ritual.id).length;
  const shelf = (r: RitualDefinition) => (r.status === 'archived') === (mode === 'archived');
  const sibs = state.rituals.filter((r) => r.groupId === ritual.groupId && shelf(r)), at = sibs.findIndex((r) => r.id === ritual.id);
  const ok = view.loaded && !view.error;
  const move = (groupId: string, before: string | null) => { if (ok) store.dispatch({ type: 'ritual/move', id: ritual.id, groupId, before }); };
  const change = (operation: 'pause' | 'resume' | 'archive' | 'restore' | 'delete') => { if (!today || !ok) return; store.dispatch({ type: 'ritual/lifecycle', id: ritual.id, operation, today }); setDeleting(false); };
  const actions = [
    ...(at > 0 ? [{ id: 'up', label: 'Move up', onSelect: () => move(ritual.groupId, sibs[at - 1]!.id) }] : []),
    ...(at >= 0 && at < sibs.length - 1 ? [{ id: 'down', label: 'Move down', onSelect: () => move(ritual.groupId, sibs[at + 2]?.id ?? null) }] : []),
    ...state.groups.filter((g) => g.id !== ritual.groupId).map((g) => ({ id: `to-${g.id}`, label: `Move to ${g.name}`, onSelect: () => move(g.id, null) })),
    ...(mode === 'active' ? [{ id: 'pause', label: 'Pause from today', onSelect: () => change('pause') }] : mode === 'paused' ? [{ id: 'resume', label: 'Resume from today', onSelect: () => change('resume') }] : []),
    mode === 'archived' ? { id: 'restore', label: 'Restore from today', onSelect: () => change('restore') } : { id: 'archive', label: 'Archive from today', onSelect: () => change('archive') },
    { id: 'delete', label: 'Delete permanently…', onSelect: () => setDeleting(true) },
  ];
  return (
    <>
      <OverflowMenu label={ritual.name} actions={actions} trigger={(open, isOpen) => (
        <Pressable accessibilityRole="button" accessibilityLabel={`More options for ${ritual.name}`} onPress={open}
          style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, borderWidth: 1, borderColor: isOpen ? c.selectedBorder : 'transparent', backgroundColor: pressed || isOpen ? c.washSecondary : 'transparent' })}>
          <Icon name="more" size={18} color={c.muted} />
        </Pressable>
      )} />
      {deleting ? (
        <ConfirmModal title="Delete ritual permanently?" onClose={() => setDeleting(false)}>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), lineHeight: rem(0.9) * 1.45, color: c.text }}>{count ? `${ritual.name} has ${count} recorded days. Deleting removes all of those records, its settings and lifecycle history permanently.` : `Delete ${ritual.name} and its settings permanently?`}</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), lineHeight: rem(0.9) * 1.45, color: c.text }}>Archiving keeps history and stops future tracking. Permanent deletion cannot be undone.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            <MuseButton label="Cancel" onPress={() => setDeleting(false)} />
            {mode !== 'archived' ? <MuseButton label="Archive instead" primary disabled={!ok} onPress={() => change('archive')} /> : null}
            <MuseButton label="Delete ritual permanently" disabled={!ok} onPress={() => change('delete')} />
          </View>
        </ConfirmModal>
      ) : null}
    </>
  );
}

/** components/rituals/RitualGroupManager.tsx: "Your ritual groups" drawer — one row per group, edit/delete inline. */
export function RitualGroupManager({ visible, view, store, onClose }: { visible: boolean; view: Snapshot; store: Store; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [editing, setEditing] = useState<string | null>(null), [creating, setCreating] = useState(false), [removing, setRemoving] = useState<string | null>(null);
  const close = () => { setEditing(null); setCreating(false); setRemoving(null); onClose(); };
  return (
    <MuseDrawer visible={visible} title="Your ritual groups" onClose={close}>
      {view.error ? <Text accessibilityRole="alert" style={{ color: c.urgency }}>{view.error}</Text> : null}
      <View>
        {view.state.groups.map((g) => {
          const occupied = view.state.rituals.some((r) => r.groupId === g.id) || view.state.groups.length <= 1;
          return (
            <View key={g.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: c.divider }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
                {/* ColorLabel: the accent dot, the icon, the name */}
                <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: theme.dark ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.2)', backgroundColor: accentColor(theme, g.accent) }} />
                  <Icon name={g.icon} size={16} color={c.text} />
                  <Text numberOfLines={2} style={{ flexShrink: 1, fontFamily: fonts.ui, fontSize: rem(0.92), color: c.text }}>{g.name}</Text>
                </View>
                <IconAction icon="edit" label={`Edit ${g.name}`} onPress={() => { setEditing(g.id); setCreating(false); }} />
                <IconAction icon="trash" label={occupied ? 'Move rituals first; keep at least one group' : `Delete ${g.name}`} disabled={occupied} onPress={() => setRemoving(g.id)} />
              </View>
              {editing === g.id ? <GroupEditor key={g.id} initial={g} view={view} store={store} onClose={() => setEditing(null)} /> : null}
              {removing === g.id ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  <MuseButton label="Delete empty group" onPress={() => { store.dispatch({ type: 'group/delete', id: g.id }); setRemoving(null); }} />
                  <MuseButton label="Keep it" onPress={() => setRemoving(null)} />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {creating ? <GroupEditor key="new" view={view} store={store} onClose={() => setCreating(false)} /> : <View style={{ alignSelf: 'flex-start' }}><MuseButton label="+ New group" onPress={() => { setEditing(null); setCreating(true); }} /></View>}
    </MuseDrawer>
  );
}

function pin(theme: MuseTheme, value: AccentColor): `#${string}` {
  if (isHexColor(value)) return value;
  const raw = accentColor(theme, value);
  return isHexColor(raw) ? raw : '#8050cf';
}
function angleEnds(angle: number) {
  const r = ((angle - 90) * Math.PI) / 180, dx = Math.cos(r) / 2, dy = Math.sin(r) / 2;
  return { start: { x: 0.5 - dx, y: 0.5 - dy }, end: { x: 0.5 + dx, y: 0.5 + dy } };
}

/** MuseColorPicker: five theme swatches, then the hex row (preview chip + text). */
function ColorPicker({ label, value, onChange }: { label: string; value: AccentColor; onChange: (v: `#${string}`) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [hex, setHex] = useState<string>(isHexColor(value) ? value : ''), [picked, setPicked] = useState<string | null>(null);
  const valid = !hex || isHexColor(hex);
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {accentPresets.map((p) => {
          const on = value === p || picked === p;
          return (
            <Pressable key={p} accessibilityRole="button" accessibilityLabel={`${p} color`} accessibilityState={{ selected: on }} onPress={() => { tap(); const next = pin(theme, p); setPicked(p); setHex(next); onChange(next); }}
              style={{ width: 36, height: 36, borderRadius: 18, borderWidth: on ? 3 : 2, borderColor: on ? c.selectedBorder : c.border, backgroundColor: accentColor(theme, p) }} />
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1, borderColor: c.border, backgroundColor: accentColor(theme, value) }} />
        <FormInput accessibilityLabel={`${label} hex value`} value={hex} placeholder="#8050cf" maxLength={7} autoCapitalize="none" autoCorrect={false}
          onChangeText={(t) => { setPicked(null); setHex(t); if (isHexColor(t)) onChange(t); }} onBlur={() => { if (!valid) setHex(isHexColor(value) ? value : ''); }} style={{ width: 150 }} />
      </View>
      {!valid ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.urgency }}>Use six hexadecimal digits, such as #8050cf.</Text> : null}
    </View>
  );
}

/** components/rituals/RitualGroupManager.tsx GroupEditor: name, icon picker, Appearance (accent + Banner gradient). */
function GroupEditor({ initial, view, store, onClose }: { initial?: RitualGroupDefinition; view: Snapshot; store: Store; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [name, setName] = useState(initial?.name ?? ''), [accent, setAccent] = useState<AccentColor>((initial?.accent as AccentColor) ?? 'primary');
  const [gradientEdited, setGradientEdited] = useState(false), [showGradient, setShowGradient] = useState(false);
  const [gradient, setGradient] = useState<CustomGradient>(() => initial?.gradient && typeof initial.gradient !== 'string' ? initial.gradient : {
    angle: 135, colors: initial?.gradient === 'secondary-pop' ? [pin(theme, 'secondary'), pin(theme, 'pop')] : initial?.gradient === 'pop-primary' ? [pin(theme, 'pop'), pin(theme, 'primary')] : [pin(theme, 'primary'), pin(theme, 'secondary')],
  });
  const [icon, setIcon] = useState<string>(initial?.icon ?? 'rituals');
  const [iconOpen, setIconOpen] = useState(false), [query, setQuery] = useState(''), [category, setCategory] = useState('All');
  const ok = view.loaded && !view.error;
  const edit = (next: CustomGradient) => { setGradient(next); setGradientEdited(true); };
  const save = () => {
    if (!name.trim() || !ok || (gradientEdited && !validGradient(gradient))) return;
    store.dispatch({ type: 'group/save', group: { id, name: name.trim(), accent: pin(theme, accent), gradient: gradientEdited ? gradient : initial?.gradient ?? gradient, icon: (icon || 'rituals') as RitualGroupDefinition['icon'], collapsed: initial?.collapsed ?? false } });
    onClose();
  };
  const ends = angleEnds(gradient.angle);
  const stops = gradient.colors.filter((x): x is `#${string}` => !!x && isHexColor(x));
  return (
    <View style={{ gap: 12, paddingVertical: 12 }}>
      <FormInput label="Group name" value={name} onChangeText={setName} maxLength={40} autoFocus={!initial} />
      {/* MuseIconPicker */}
      <View style={{ gap: 8 }}>
        <View style={{ alignSelf: 'flex-start' }}>
          <MuseButton accessibilityLabel="Choose icon" selected={iconOpen} onPress={() => setIconOpen(!iconOpen)}>
            {icon ? <Icon name={icon} size={18} color={iconOpen ? c.selectedText : c.text} /> : null}
            <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: iconOpen ? c.selectedText : c.text }}>Choose icon</Text>
          </MuseButton>
        </View>
        {iconOpen ? (
          <View style={{ gap: 12, padding: 12, borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, backgroundColor: c.surfaceSubtle }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}><FormInput accessibilityLabel="Search icons" placeholder="Find an icon…" value={query} onChangeText={setQuery} /></View>
              <IconAction icon="close" label="Close icon picker" onPress={() => setIconOpen(false)} />
            </View>
            <ChoiceRow>{['All', ...new Set(icons.map((i) => i.category))].map((cat) => (
              <Pressable key={cat} accessibilityRole="button" accessibilityState={{ selected: category === cat }} onPress={() => setCategory(cat)}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: category === cat ? c.selectedBorder : c.border, backgroundColor: category === cat ? c.washSecondary : c.surfaceSubtle }}>
                <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.7), color: category === cat ? c.selectedText : c.text }}>{cat}</Text>
              </Pressable>
            ))}</ChoiceRow>
            <ScrollView nestedScrollEnabled style={{ maxHeight: 300 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[{ id: '', label: 'None', category: 'All' }, ...icons.filter((i) => (category === 'All' || i.category === category) && `${i.label} ${i.category}`.toLowerCase().includes(query.toLowerCase()))].map((i) => (
                <Pressable key={i.id || 'none'} accessibilityRole="button" accessibilityLabel={i.label} accessibilityState={{ selected: icon === i.id }} onPress={() => { setIcon(i.id); setIconOpen(false); }}
                  style={{ width: 76, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, paddingHorizontal: 4, borderRadius: webRadius.control, borderWidth: 1, borderColor: icon === i.id ? c.selectedBorder : c.border, backgroundColor: icon === i.id ? c.washSecondary : c.surfaceControl }}>
                  {i.id ? <Icon name={i.id} size={20} color={c.text} /> : null}
                  <Text numberOfLines={2} style={{ textAlign: 'center', fontFamily: fonts.ui, fontSize: rem(0.6), color: c.text }}>{i.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>
      {/* fieldset.muse-ritual-appearance */}
      <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.86), color: c.text }}>Appearance</Text>
        <Small>Accent colors the controls; the banner has its own gradient.</Small>
        <ColorPicker label="Accent color" value={accent} onChange={setAccent} />
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showGradient }} onPress={() => setShowGradient(!showGradient)} style={{ minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <View style={{ transform: [{ rotate: showGradient ? '0deg' : '-90deg' }] }}><Icon name="chevron" size={12} color={c.text} /></View>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.86), color: c.text }}>Banner gradient</Text>
        </Pressable>
        {showGradient ? (
          <View style={{ gap: 12 }}>
            <LinearGradient colors={(stops.length >= 2 ? stops : [c.primary, c.secondary]) as [string, string, ...string[]]} start={ends.start} end={ends.end} style={{ height: 22, borderRadius: 8, borderWidth: 1, borderColor: c.border }} />
            {gradient.colors.map((color, i) => color ? <ColorPicker key={`${i}`} label={`Color ${i + 1}`} value={color} onChange={(next) => { const colors = [...gradient.colors] as CustomGradient['colors']; colors[i] = next; edit({ ...gradient, colors }); }} /> : null)}
            <ChoiceRow>
              <ChoicePill label={gradient.colors.length === 2 ? '+ Third color' : 'Remove third color'} onPress={() => edit({ ...gradient, colors: gradient.colors.length === 2 ? [gradient.colors[0], gradient.colors[1], '#f45cad'] : [gradient.colors[0], gradient.colors[1]] })} />
              {([45, 90, 135, 180] as const).map((angle) => <ChoicePill key={angle} label={`${angle}°`} selected={gradient.angle === angle} onPress={() => edit({ ...gradient, angle })} />)}
            </ChoiceRow>
            <ChoiceRow>
              {(['primary', 'secondary', 'pop'] as const).map((first, i) => <ChoicePill key={first} label={`Theme mix ${i + 1}`} onPress={() => edit({ angle: 135, colors: [pin(theme, first), pin(theme, (['secondary', 'pop', 'primary'] as const)[i]!)] })} />)}
            </ChoiceRow>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <MuseButton label={initial ? 'Save group' : 'Add group'} primary disabled={!ok || !name.trim()} onPress={save} />
        <MuseButton label="Cancel" onPress={onClose} />
      </View>
    </View>
  );
}
