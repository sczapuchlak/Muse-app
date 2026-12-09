import React, { useEffect, useMemo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { categoryInfo, type Category } from '@/lib/inner-compass/categories';
import { blankDiscovery, LIMITS } from '@/lib/inner-compass/model';
import { coverPresets, type Cover, type Experience } from '@/lib/inner-compass/stories';
import type { Ref, RefKind } from '@/lib/inner-compass/modules';
import { useVisionBoards } from '../../vision/store';
import { Sheet } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useBooks } from '@native/features/books/shared';
import { BucketPhoto } from '../../BucketList';
import { CoverArt, accents, coverInk } from '../../CoverArt';
import { solidTag, solidTone } from '@native/features/mindspace/MindspaceArchive';
import { C, useCompass } from '../store';
import { CategoryChips, SearchPill, Wash, shortDate } from '../parts';
import { useAddPhotos } from '@native/features/private-images/useAddPhotos';

export { shortDate };
export const usePhone = () => useWindowDimensions().width < 640;

/** .muse-stories-current / -welcome / -shelf…: the glass panel every stories section sits on, with an optional wash. */
export function Panel({ children, wash, pad = 14, gap = 12 }: { children: React.ReactNode; wash?: string; pad?: number; gap?: number }) {
  const { theme } = useTheme();
  return <Card pad={0}>{wash ? <Wash css={`${wash}, ${theme.c.surface}`} radius={21} style={{ padding: pad, gap }}>{children}</Wash> : <View style={{ padding: pad, gap }}>{children}</View>}</Card>;
}
/** .muse-stories-back */
export function BackPill({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
    <Svg width={7} height={10} viewBox="0 0 8 12"><Path d="m6.5 1-5 5 5 5" fill="none" stroke={theme.c.text} strokeWidth={1.5} /></Svg>
    <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: theme.c.text }}>{label}</Text>
  </Pressable>;
}
/** .muse-stories-label */
export function Label({ children, color }: { children: React.ReactNode; color?: string }) {
  const { theme } = useTheme();
  return <Text style={{ fontFamily: fonts.uiBold, fontSize: 10, lineHeight: 13, letterSpacing: 1, textTransform: 'uppercase', color: color ?? theme.c.muted }}>{children}</Text>;
}
/** .muse-compass-subhead */
export function Subhead({ children, count }: { children: React.ReactNode; count?: number }) {
  const { theme } = useTheme();
  // .muse-compass-subhead: upright Fraunces, 1.15rem.
  return <Text style={{ fontFamily: fonts.editorial, fontSize: 18.4, lineHeight: 27.6, color: theme.c.text }}>{children}{count !== undefined ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.muted }}>  {count}</Text> : null}</Text>;
}
export function Quiet({ children, center }: { children: React.ReactNode; center?: boolean }) {
  const { theme } = useTheme();
  return <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted, textAlign: center ? 'center' : 'left' }}>{children}</Text>;
}
/** Small primary/quiet pill button with an icon (muse-button with MuseIcon). */
export function Btn({ label, icon, onPress, primary, disabled, height = 38, danger }: { label: string; icon?: string; onPress: () => void; primary?: boolean; disabled?: boolean; height?: number; danger?: boolean }) {
  const { theme } = useTheme();
  const color = primary ? theme.c.onAccent : danger ? theme.c.urgency : theme.c.text;
  return <MuseButton primary={primary} height={height} disabled={disabled} accessibilityLabel={label} onPress={onPress}>
    {icon ? <Icon name={icon} size={14} color={color} /> : null}<Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color }}>{label}</Text>
  </MuseButton>;
}

/** The words set over a cover (.muse-stories-current-kicker / -title / -subtitle / .muse-stories-word / -range). */
export function CoverWords({ cover, kicker, title, subtitle, word, range, size = 'lg' }: { cover: Cover; kicker?: string; title: string; subtitle?: string; word?: string; range?: string; size?: 'lg' | 'md' }) {
  const ink = coverInk(cover), soft = mixColor(ink, 0.78), accent = cover.accent ?? presetAccent[cover.preset];
  const shadow = { textShadowColor: cover.preset === 'dawn' || cover.preset === 'bloom' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)', textShadowRadius: 12, textShadowOffset: { width: 0, height: 1 } };
  return <View style={{ gap: 4 }}>
    {kicker ? <Text style={[{ fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1.7, textTransform: 'uppercase', color: soft }, shadow]}>{kicker}</Text> : null}
    <Text style={[{ fontFamily: fonts.display, fontSize: size === 'lg' ? 30 : 24, lineHeight: size === 'lg' ? 32 : 26, letterSpacing: -0.5, color: ink }, shadow]}>{title}</Text>
    {subtitle ? <Text style={[{ fontFamily: fonts.editorial, fontSize: 15, lineHeight: 20, color: soft }, shadow]}>{subtitle}</Text> : null}
    {word ? <Text accessibilityLabel={`Guiding word: ${word}`} style={[{ marginTop: 4, fontFamily: fonts.uiSemibold, fontSize: 13, letterSpacing: 5.4, textTransform: 'uppercase', color: accent }, shadow]}>{word}</Text> : null}
    {range ? <Text style={[{ marginTop: 4, fontFamily: fonts.uiSemibold, fontSize: 12, color: soft, fontVariant: ['tabular-nums'] }, shadow]}>{range}</Text> : null}
  </View>;
}
const presetAccent: Record<Cover['preset'], string> = { nocturne: '#d8b45a', aurora: '#7ef0c2', dawn: '#f2b544', atlas: '#e6c27a', bloom: '#e8638c', eclipse: '#f0c35a' };
export const accentOf = (c: Cover) => c.accent ?? presetAccent[c.preset];

/** A cover with its words at the bottom (.muse-cover-text: flex-end, padding 5cqi). */
export function CoverPanel({ cover, minHeight, radius = 18, children, pad = 18 }: { cover: Cover; minHeight: number; radius?: number; children: React.ReactNode; pad?: number }) {
  return <CoverArt cover={cover} radius={radius} style={{ minHeight, justifyContent: 'flex-end', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 14 } }}>
    <View style={{ padding: pad }}>{children}</View>
  </CoverArt>;
}

/** .muse-stories-belong: where a record appears (Chapter, Collection, Life Atlas, Agenda, Discovery). */
export function Belong({ kind, label, dot, onPress }: { kind: string; label: string; dot?: string; onPress?: () => void }) {
  const { theme } = useTheme();
  const tone = { Chapter: theme.c.chart7, Collection: theme.c.chart3, Discovery: theme.c.chart6 }[kind as 'Chapter'];
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={() => { tap(); onPress?.(); }}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: tone ? mixColor(tone, 0.5, theme.c.border) : theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
    <Label>{kind}</Label>
    {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
    <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: 13, color: theme.c.text }}>{label}</Text>
  </Pressable>;
}
/** .muse-compass-tag */
export function Tag({ t }: { t: string }) { const { theme } = useTheme(); return <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: theme.c.muted }}>#{t}</Text>; }

/** A keepsake card (.muse-stories-tile): a photo or atmosphere with the date, then the title. Beautiful with only a title. */
export function ExperienceTile({ e, onOpen, extra }: { e: Experience; onOpen: () => void; extra?: React.ReactNode }) {
  const { theme } = useTheme();
  const photo = e.cover.image ?? e.photos[0];
  return <Pressable accessibilityRole="button" accessibilityLabel={e.title} onPress={() => { tap(); onOpen(); }}
    style={({ pressed }) => ({ flexGrow: 1, borderRadius: 16, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surface, overflow: 'hidden', opacity: e.archivedAt ? 0.7 : pressed ? 0.88 : 1, transform: [{ translateY: pressed ? -2 : 0 }] })}>
    <View style={{ aspectRatio: 4 / 3 }}>
      {photo ? <BucketPhoto image={photo} style={{ position: 'absolute', inset: 0 }} /> : <CoverArt cover={e.cover} style={{ position: 'absolute', inset: 0 }} />}
      {e.happenedOn ? <View style={{ position: 'absolute', left: 8, bottom: 8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(10,8,20,0.55)' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: '#fff', fontVariant: ['tabular-nums'] }}>{shortDate(e.happenedOn)}</Text></View> : null}
    </View>
    <View style={{ flexGrow: 1, gap: 3, padding: 10 }}>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 15.5, lineHeight: 20, color: theme.c.text }}>{e.title}</Text>
      {e.location || e.theme ? <Text numberOfLines={1} style={{ fontSize: 12, color: theme.c.muted }}>{[e.theme, e.location].filter(Boolean).join(' · ')}</Text> : null}
      {e.tags.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 2, marginTop: 'auto' }}>{e.tags.slice(0, 3).map((t) => <Tag key={t} t={t} />)}</View> : null}
      {extra}
    </View>
  </Pressable>;
}
/** Two to a row on phones, more as the screen widens (.muse-stories-exp-tiles). */
export function TileGrid<T>({ items, min = 220, gap = 10, render, itemKey }: { items: T[]; min?: number; gap?: number; render: (t: T, i: number) => React.ReactNode; itemKey: (t: T) => string }) {
  const [w, setW] = useState(0);
  const cols = w < 640 - 40 ? 2 : Math.max(2, Math.floor((w + gap) / (min + gap)));
  const each = w ? (w - gap * (cols - 1)) / cols : 0;
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
    {w ? items.map((t, i) => <View key={itemKey(t)} style={{ width: each, gap: 4 }}>{render(t, i)}</View>) : null}
  </View>;
}

type Action = { label: string; destructive?: boolean; run: () => void };
/** MuseOverflowMenu as the system action sheet. */
export function openMenu(title: string, actions: Action[]) {
  if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ title, options: [...actions.map((a) => a.label), 'Cancel'], cancelButtonIndex: actions.length, destructiveButtonIndex: actions.flatMap((a, i) => (a.destructive ? [i] : [])) }, (i) => actions[i]?.run());
  else Alert.alert(title, undefined, [...actions.map((a) => ({ text: a.label, style: a.destructive ? ('destructive' as const) : undefined, onPress: a.run })), { text: 'Cancel', style: 'cancel' as const }]);
}
export function MoreButton({ label, actions, size = 34 }: { label: string; actions: () => Action[]; size?: number }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tap(); openMenu(label, actions()); }}
    style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.c.border, backgroundColor: mixColor(theme.c.surface, 0.88) }}><Icon name="more" size={16} color={theme.c.text} /></Pressable>;
}

/** MuseChoiceMenu (searchable, chip): a sheet of options with a search field. */
export function PickerSheet({ visible, title, options, onSelect, onClose, empty }: { visible: boolean; title: string; options: { id: string; label: string }[]; onSelect: (id: string) => void; onClose: () => void; empty?: string }) {
  const { theme } = useTheme();
  const [q, setQ] = useState('');
  const shown = options.filter((o) => !q.trim() || o.label.toLowerCase().includes(q.trim().toLowerCase()));
  return <Sheet visible={visible} title={title} onClose={() => { setQ(''); onClose(); }}>
    {options.length > 6 ? <SearchPill label={`Search: ${title}`} value={q} onChange={setQ} placeholder="Search" /> : null}
    <View style={{ gap: 2 }}>
      {shown.map((o) => <Pressable key={o.id} accessibilityRole="button" onPress={() => { tap(); setQ(''); onSelect(o.id); onClose(); }}
        style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, backgroundColor: pressed ? theme.c.washSecondary : 'transparent' })}>
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: 14.5, color: theme.c.text }}>{o.label}</Text>
      </Pressable>)}
      {!shown.length ? <Quiet>{options.length ? 'Nothing matches.' : empty ?? 'Nothing to choose yet.'}</Quiet> : null}
    </View>
  </Sheet>;
}
/** The chip that opens a PickerSheet ("＋ Link an existing experience"). */
export function PickerChip({ label, title, options, onSelect, icon = 'link', empty }: { label: string; title: string; options: { id: string; label: string }[]; onSelect: (id: string) => void; icon?: string; empty?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <Btn label={label} icon={icon} height={36} onPress={() => setOpen(true)} />
    <PickerSheet visible={open} title={title} options={options} onSelect={onSelect} onClose={() => setOpen(false)} empty={empty} />
  </>;
}

// ---------- References ----------
export type RefSource = { options: Ref[]; live: (id: string) => Ref | undefined; href: (r: Ref) => string; noun: string; empty: string };
export type Sources = Record<RefKind, RefSource> & { today: string };
type BoardLite = { id: string; title: string; format?: string };
/** The person's Visions, from the Visions library's own store (one load shared with Envision → Visions). */
export function useBoards(): BoardLite[] {
  const { boards } = useVisionBoards();
  return useMemo(() => boards.map((x) => ({ id: x.id, title: x.title, format: x.format })), [boards]);
}
/** Every reference picker reads records where they live (shared.tsx useRefSources). Only a name (and date) is kept. */
export function useRefSources(today: string): Sources {
  const s = useCompass(), boards = useBoards(), { records } = useBooks();
  return useMemo(() => {
    const discoveries: Ref[] = s.discoveries.filter((d) => !d.archivedAt).map((d) => ({ id: d.id, label: d.title, category: d.category }));
    const visions: Ref[] = boards.map((b) => ({ id: b.id, label: b.title || 'Untitled Vision', category: b.format === 'book' ? 'book' : 'board' }));
    const explorations: Ref[] = s.responses.map((r) => ({ id: r.id, label: r.explorationTitle, date: r.completedOn }));
    const tarot: Ref[] = (records?.tarot ?? []).map((t) => ({ id: t.id, label: t.question?.trim() || 'A reading', date: t.date }));
    const dreams: Ref[] = (records?.dreams ?? []).map((d) => ({ id: d.id, label: d.title?.trim() || d.text.slice(0, 60) || 'A dream', date: d.date }));
    const by = (list: Ref[]) => (id: string) => list.find((x) => x.id === id);
    return {
      today,
      discovery: { options: discoveries, live: by(discoveries), href: (r) => `/envision?view=inner-compass&d=${r.id}`, noun: 'Connect a discovery', empty: 'No discoveries yet. They live in My Inner World.' },
      vision: { options: visions, live: by(visions), href: (r) => `/envision?view=vision-boards&board=${r.id}`, noun: 'Link a Vision', empty: 'No Visions yet. Make one in Envision → Visions.' },
      exploration: { options: explorations, live: by(explorations), href: () => '/envision?view=inner-compass&space=explore', noun: 'Link an exploration', empty: 'Answer an exploration in My Inner World, then link it here.' },
      tarot: { options: tarot, live: by(tarot), href: () => '/whimsy/tarot', noun: 'Link a reading', empty: 'No saved Tarot readings yet.' },
      dream: { options: dreams, live: by(dreams), href: () => '/whimsy/dreamscapes', noun: 'Link a dream', empty: 'No saved dreams yet.' },
    };
  }, [s.discoveries, s.responses, boards, records, today]);
}
export const go = (href: string) => router.push(href as never);

/** A reference with what changed since it was chosen: "now …" or "no longer there" (RefChip). */
export function RefChip({ r, source, onRemove, ink }: { r: Ref; source: RefSource; onRemove?: () => void; ink?: string }) {
  const { theme } = useTheme();
  const live = source.live(r.id), missing = !live, renamed = live && live.label !== r.label;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingLeft: 12, paddingRight: onRemove ? 4 : 12, borderRadius: 999, borderWidth: 1, borderStyle: missing ? 'dashed' : 'solid', borderColor: mixColor(ink ?? theme.c.secondary, 0.4, theme.c.border), backgroundColor: theme.c.surfaceSubtle }}>
    <Pressable disabled={missing} accessibilityRole="link" onPress={() => go(source.href(live!))} style={{ flexShrink: 1 }}><Text numberOfLines={1} style={{ fontSize: 13.5, color: missing ? theme.c.muted : theme.c.text }}>{r.label}</Text></Pressable>
    {r.date ? <Text style={{ fontSize: 11.5, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{r.date}</Text> : null}
    {renamed ? <Text style={{ fontSize: 11.5, color: theme.c.muted }}>now “{live!.label}”</Text> : null}
    {missing ? <Text style={{ fontSize: 11.5, color: theme.c.muted }}>no longer there</Text> : null}
    {onRemove ? <XButton label={`Remove ${r.label}`} onPress={onRemove} /> : null}
  </View>;
}
/** .muse-compass-x */
export function XButton({ label, onPress, dark }: { label: string; onPress: () => void; dark?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tap(); onPress(); }} style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(0,0,0,0.45)' : 'transparent' }}>
    <Text style={{ fontSize: 16, lineHeight: 18, color: dark ? '#fff' : theme.c.muted }}>×</Text>
  </Pressable>;
}
export function RefsInput({ value, source, onChange, label, ink }: { value: Ref[]; source: RefSource; onChange: (r: Ref[]) => void; label: string; ink?: string }) {
  const taken = new Set(value.map((r) => r.id)), options = source.options.filter((o) => !taken.has(o.id));
  return <View style={{ gap: 8 }}>
    {value.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{value.map((r) => <RefChip key={r.id} r={r} source={source} ink={ink} onRemove={() => onChange(value.filter((x) => x.id !== r.id))} />)}</View> : null}
    {options.length ? <View style={{ alignSelf: 'flex-start' }}><PickerChip label={`＋ ${source.noun}`} title={label} options={options.map((o) => ({ id: o.id, label: o.date ? `${o.label} · ${o.date}` : o.label }))} onSelect={(id) => { const o = options.find((x) => x.id === id); if (o) onChange([...value, o]); }} /></View>
      : !value.length ? <Quiet>{source.empty}</Quiet> : null}
  </View>;
}

// ---------- Save as discovery ----------
/** "Save as Inner World discovery": the person chooses the collection and the words; the origin is kept. */
export function SaveAsDiscovery({ text, origin, onClose }: { text: string | null; origin: { kind: 'chapter' | 'experience'; id: string; label: string }; onClose: () => void }) {
  const { theme } = useTheme();
  const s = useCompass();
  const [category, setCategory] = useState<Category>('beliefs'), [title, setTitle] = useState(''), [meaning, setMeaning] = useState(''), [done, setDone] = useState(false);
  useEffect(() => { if (text !== null) { setTitle(text.slice(0, LIMITS.title)); setMeaning(''); setDone(false); } }, [text]);
  const field = { minHeight: 64, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' as const };
  return <Sheet visible={text !== null} title="Save as an Inner World discovery" onClose={onClose} doneLabel={done ? 'Done' : 'Save discovery'} doneDisabled={!done && (!title.trim() || s.saving)}
    onDone={async () => { if (done) return onClose(); if (!title.trim()) return; const d = await C.save({ ...blankDiscovery(category), title: title.trim(), meaning, source: origin }); if (d) setDone(true); }}>
    {done ? <Text variant="reading">Saved to {categoryInfo[category].title}, with “{origin.label}” kept as where it came from.</Text> : <>
      <CategoryChips value={category} onChange={setCategory} />
      <View style={{ gap: 5 }}><Label>{categoryInfo[category].statement}</Label><TextInput multiline autoFocus maxLength={LIMITS.title} value={title} onChangeText={setTitle} style={[field, { fontFamily: fonts.editorial }]} /></View>
      <View style={{ gap: 5 }}><Text style={{ fontSize: 14, color: theme.c.text }}>What it means to me<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></Text><TextInput multiline maxLength={LIMITS.meaning} value={meaning} onChangeText={setMeaning} style={[field, { minHeight: 84 }]} /></View>
      <Quiet>From {origin.kind === 'chapter' ? 'the Chapter' : 'the Experience'} “{origin.label}”.</Quiet>
    </>}
  </Sheet>;
}

// ---------- Cover picker ----------
/** The focused cover customiser: presets, accent, your own photo (stored under `ownerId`, as on the web), or one of your Visions. */
export function CoverPicker({ visible, cover, title, ownerId, onSave, onClose }: { visible: boolean; cover: Cover; title: string; ownerId: string; onSave: (c: Cover) => Promise<unknown>; onClose: () => void }) {
  const { theme } = useTheme();
  const photo = useAddPhotos(ownerId);
  const boards = useBoards(), phone = usePhone();
  const [draft, setDraft] = useState<Cover>(cover), [pick, setPick] = useState(false);
  useEffect(() => { if (visible) setDraft(cover); }, [visible, cover]);
  const cols = phone ? 2 : 3;
  return <Sheet visible={visible} title="Cover & atmosphere" onClose={onClose} doneLabel="Save cover" onDone={async () => { if (await onSave(draft)) onClose(); }}>
    <CoverPanel cover={draft} minHeight={170} radius={16}><Text style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 30, color: coverInk(draft) }}>{title || 'Untitled'}</Text></CoverPanel>
    <Label>Atmosphere</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {coverPresets.map((p) => { const on = !draft.image && !draft.board && draft.preset === p.id; return <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setDraft({ ...draft, preset: p.id, image: undefined, board: undefined })}
        style={{ width: `${(100 - (cols - 1) * 3) / cols}%`, gap: 4, padding: 6, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? theme.c.selectedBorder : theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
        <CoverArt cover={{ preset: p.id, accent: draft.accent }} radius={10} style={{ aspectRatio: 16 / 10 }} />
        <Text style={{ paddingHorizontal: 4, fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.text }}>{p.label}</Text>
        <Text style={{ paddingHorizontal: 4, paddingBottom: 4, fontSize: 11.5, color: theme.c.muted }}>{p.line}</Text>
      </Pressable>; })}
    </View>
    <Label>Accent · optional</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <MuseButton label="Auto" height={32} selected={!draft.accent} accessibilityLabel="The preset’s own colours" onPress={() => setDraft({ ...draft, accent: undefined })} />
      {accents.map((a) => <Pressable key={a} accessibilityRole="button" accessibilityLabel={`Accent ${a}`} accessibilityState={{ selected: draft.accent === a }} onPress={() => setDraft({ ...draft, accent: a })}
        style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: a, borderWidth: 2, borderColor: draft.accent === a ? theme.c.selectedBorder : theme.c.surface }} />)}
    </View>
    <Label>Artwork · optional</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <Btn icon="plus" label={photo.busy ? 'Adding…' : draft.image ? 'Replace photo' : 'Use my photo'} disabled={photo.busy} onPress={() => void photo.pick(1).then(([img]) => { if (img) setDraft((d) => ({ ...d, image: img, board: undefined })); })} />
      {boards.length ? <Btn label={draft.board ? draft.board.label || 'A Vision' : 'Use a Vision…'} icon="envision" onPress={() => setPick(true)} /> : null}
      {draft.image || draft.board ? <MuseButton label="Back to the atmosphere" height={34} onPress={() => setDraft({ ...draft, image: undefined, board: undefined })} /> : null}
    </View>
    <Quiet>A Vision is shown here as a link, never copied; editing it in Visions updates this cover.</Quiet>
    <PickerSheet visible={pick} title="Use a Vision" options={boards.map((b) => ({ id: b.id, label: b.title || 'Untitled Vision' }))} onClose={() => setPick(false)}
      onSelect={(id) => { const b = boards.find((x) => x.id === id); if (b) setDraft({ ...draft, board: { id: b.id, label: b.title }, image: undefined }); }} />
  </Sheet>;
}

/** .muse-compass-check */
export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => { tap(); onChange(!value); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 36 }}>
    <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: value ? theme.c.primary : theme.c.muted, backgroundColor: value ? theme.c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{value ? <Icon name="check" size={12} color="#fff" /> : null}</View>
    <Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: theme.c.text }}>{label}</Text>
  </Pressable>;
}
/** A labelled plain field (muse-compass-editor label). */
export function LabeledInput({ label, optional, value, onChange, multiline, rows = 2, max, placeholder, editorial, autoFocus, big }: { label: string; optional?: string | boolean; value: string; onChange: (v: string) => void; multiline?: boolean; rows?: number; max?: number; placeholder?: string; editorial?: boolean; autoFocus?: boolean; big?: boolean }) {
  const { theme } = useTheme();
  return <View style={{ gap: 5 }}>
    {big ? <Label>{label}</Label> : <Text style={{ fontSize: 14, color: theme.c.text }}>{label}{optional ? <Text style={{ fontSize: 12, color: theme.c.muted }}> · {optional === true ? 'optional' : optional}</Text> : null}</Text>}
    <TextInput accessibilityLabel={label} multiline={multiline} autoFocus={autoFocus} maxLength={max} value={value} placeholder={placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={onChange}
      style={{ minHeight: multiline ? 22 + 23 * rows : 42, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: big ? 17 : 16, lineHeight: 23, fontFamily: editorial || big ? fonts.editorial : fonts.ui, textAlignVertical: 'top' }} />
  </View>;
}
/** Horizontal scroll for chips. */
/** A `.muse-chip-row>button` filter: an opaque solid tag (app/solid-tags.css) whose tone rotates by position; pressed = primary 62% with a ring. */
export function SolidChip({ label, count, on, index, onPress }: { label: string; count?: number; on: boolean; index: number; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={count !== undefined ? `${label}, ${count}` : label} onPress={() => { tap(); onPress(); }}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: on ? 2 : 1, ...solidTag(theme, on ? theme.c.primary : solidTone(theme, index), on), opacity: pressed ? 0.85 : 1 })}>
    <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, lineHeight: 15.36, color: theme.c.text }}>{label}</Text>
    {count !== undefined ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.2, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{count}</Text> : null}
  </Pressable>;
}
export function Scroll({ children }: { children: React.ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingRight: 4 }}>{children}</ScrollView>;
}
