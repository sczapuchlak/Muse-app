import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { decorPath, decorShapes, type DecorShape } from '@/lib/vision-boards/decor';
import { categoriesOf, categoryLabel, fillCategoryList, isFillKind, libraryItem, libraryKinds, searchLibrary, type LibraryItem, type LibraryKind } from '@/lib/vision-boards/library';
import { stickers } from '@/lib/vision-boards/shapes';
import { markIconName, markIcons, type MarkIcon } from '@/lib/muse-marks';
import type { TextElement, TextRole } from '@/lib/vision-boards/model';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { mixColor } from '@native/components/MusePrimitives';
import { tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { wrap } from '../BoardPreview';
import { assetUri, EditorLabel, SmallChip, Small } from './kit';

/** components/envision/vision/AssetLibrary.tsx, Book.tsx textPresets and icons.ts markStickers, for the native studio. */
export type LibraryPick = { kind: 'shape'; shape: DecorShape } | { kind: 'piece'; item: LibraryItem } | { kind: 'fill'; item: LibraryItem } | { kind: 'sticker'; id: string };
export const markStickers = markIcons.map((m) => ({ id: `mark:${m.id}`, label: m.label, icon: markIconName(m.id as MarkIcon) }));

/** Book.tsx textPresets: Heading, Subheading, Section title, Paragraph and Words. */
export const textPresets: { role: TextRole | 'plain'; label: string; hint: string; make: (boardW: number) => Partial<TextElement> }[] = [
  { role: 'h1', label: 'Heading', hint: 'H1', make: (W) => ({ text: 'A beautiful heading', family: 'Playfair Display', weight: 700, size: 112, lineHeight: 1.05, align: 'center', w: Math.round(Math.min(1500, W * 0.7)), role: 'h1', italic: undefined }) },
  { role: 'h2', label: 'Subheading', hint: 'H2', make: (W) => ({ text: 'A softer subheading', family: 'Playfair Display', weight: 400, italic: true, size: 72, lineHeight: 1.1, align: 'center', w: Math.round(Math.min(1300, W * 0.6)), role: 'h2' }) },
  { role: 'h3', label: 'Section title', hint: 'H3', make: (W) => ({ text: 'SECTION TITLE', family: 'Montserrat', weight: 600, size: 34, letterSpacing: 0.22, lineHeight: 1.2, align: 'center', w: Math.round(Math.min(1000, W * 0.45)), role: 'h3', italic: undefined }) },
  { role: 'p', label: 'Paragraph', hint: '¶', make: (W) => ({ text: 'Write about it here. Paragraphs wrap inside their box, so you can write as much as you like.\n\nDrag a side handle to make the column wider or narrower; the words reflow and the type size stays the same.', family: 'Lora', weight: 400, size: 32, lineHeight: 1.6, align: 'left', w: Math.round(Math.min(900, W * 0.5)), role: 'p', italic: undefined }) },
  { role: 'plain', label: 'Words', hint: 'Aa', make: (W) => ({ text: 'Dream big', font: 'editorial', size: 84, align: 'center', italic: true, w: Math.round(Math.min(640, W * 0.4)) }) },
];
/** A text box's height for its words, width and type (BoardCanvas measureText; line breaks as the native renderer draws them). */
export function measureText(e: TextElement): number {
  const text = e.font === 'label' && !e.family ? e.text.toUpperCase() : e.text, pad = e.highlight ? e.size * 0.22 : 0;
  const spacing = e.letterSpacing !== undefined ? e.letterSpacing * e.size : e.font === 'label' && !e.family ? e.size * 0.12 : 0;
  const lines = wrap(text || ' ', e.w - pad * 2, e.size, spacing).length, lh = (e.lineHeight ?? (e.font === 'editorial' && !e.family ? 1.12 : 1.25)) * e.size;
  return Math.max(e.size * 0.8, Math.round(lines * lh + pad * 2));
}

// Favorites and recently used library items, on this device (libraryPrefs.ts).
const FAV = 'muse.vision.library.favorites', RECENT = 'muse.vision.library.recent';
const readList = async (k: string) => { try { const v = JSON.parse((await AsyncStorage.getItem(k)) ?? '[]'); return Array.isArray(v) ? (v.filter((x) => typeof x === 'string') as string[]).slice(0, 80) : []; } catch { return []; } };
const writeList = (k: string, v: string[]) => void AsyncStorage.setItem(k, JSON.stringify(v.slice(0, 80))).catch(() => undefined);

type Tab = 'shapes' | 'favorites' | LibraryKind | 'doodles';
/** One browser for everything that can go on a board: shapes, Muse's library (with search, categories, saved and recent) and doodles. */
export function AssetLibrary({ onPick }: { onPick: (p: LibraryPick) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [tab, setTab] = useState<Tab>('shapes'), [q, setQ] = useState(''), [cat, setCat] = useState(''), [favs, setFavs] = useState<string[]>([]), [recent, setRecent] = useState<string[]>([]);
  useEffect(() => { void readList(FAV).then(setFavs); void readList(RECENT).then(setRecent); }, [tab]);
  const isKind = tab !== 'shapes' && tab !== 'favorites' && tab !== 'doodles';
  const items = useMemo(() => tab === 'favorites' ? favs.map(libraryItem).filter((i): i is LibraryItem => !!i).filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()))
    : isKind ? searchLibrary(tab, q, cat) : [], [tab, favs, q, cat, isKind]);
  const pickItem = (item: LibraryItem) => { const next = [item.id, ...recent.filter((x) => x !== item.id)].slice(0, 16); setRecent(next); writeList(RECENT, next); onPick(item.kind === 'pattern' || item.kind === 'texture' ? { kind: 'fill', item } : { kind: 'piece', item }); };
  const fav = (id: string) => { const next = favs.includes(id) ? favs.filter((x) => x !== id) : [id, ...favs]; setFavs(next); writeList(FAV, next); };
  const tabs: [Tab, string][] = [['shapes', 'Shapes'], ['favorites', '★ Saved'], ...libraryKinds.map((k) => [k.id, k.label] as [Tab, string]), ['doodles', 'Doodles']];
  const match = (label: string) => !q || label.toLowerCase().includes(q.toLowerCase());
  const tile = { width: 74, minHeight: 74, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, alignItems: 'center' as const, justifyContent: 'center' as const, padding: 4, gap: 2 };
  const recentItems = recent.map(libraryItem).filter((i): i is LibraryItem => !!i).slice(0, 8);
  return <View style={{ gap: 10 }}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{tabs.map(([id, label]) => <SmallChip key={id} label={label} selected={tab === id} onPress={() => { setTab(id); setCat(''); }} />)}</ScrollView>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
      <Icon name="search" size={15} color={c.muted} />
      <TextInput accessibilityLabel="Search the library" value={q} onChangeText={setQ} placeholder={tab === 'shapes' ? 'Search shapes' : 'Search'} placeholderTextColor={mixColor(c.muted, 0.8)} style={{ flex: 1, fontFamily: fonts.ui, fontSize: 14, color: c.text }} />
    </View>
    {isKind && categoriesOf(tab).length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      <SmallChip label="All categories" selected={!cat} onPress={() => setCat('')} />
      {(isFillKind(tab) ? fillCategoryList().filter((x) => searchLibrary(tab, '', x).length) : categoriesOf(tab)).map((x) => <SmallChip key={x} label={categoryLabel(x)} selected={cat === x} onPress={() => setCat(x)} />)}
    </ScrollView> : null}

    {tab === 'shapes' ? <>
      {(['Basic', 'Scrapbook', 'Labels'] as const).map((g) => { const list = decorShapes.filter((s) => s.group === g && match(s.label)); return list.length ? <View key={g} style={{ gap: 6 }}>
        <EditorLabel>{g}</EditorLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{list.map((s) => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Add ${s.label}`} onPress={() => { tap(); onPick({ kind: 'shape', shape: s.id }); }} style={tile}>
          <Svg width={46} height={34} viewBox="-4 -4 72 56"><Path d={decorPath(s.id, s.ratio === 1 ? 48 : 64, 48, 10, 3)} transform={s.ratio === 1 ? 'translate(8 0)' : undefined} fillRule={s.id === 'tag' ? 'evenodd' : undefined} fill={mixColor(c.primary, 0.35, c.surface)} stroke={c.primary} strokeWidth={1.5} /></Svg>
          <Text numberOfLines={1} style={{ fontSize: 10.5, color: c.text }}>{s.label}</Text>
        </Pressable>)}</View>
      </View> : null; })}
      {recentItems.length && !q ? <View style={{ gap: 6 }}><EditorLabel>Recently used</EditorLabel><ItemGrid items={recentItems} favs={favs} onPick={pickItem} onFav={fav} /></View> : null}
    </> : null}
    {isKind || tab === 'favorites' ? items.length ? <ItemGrid items={items} favs={favs} onPick={pickItem} onFav={fav} /> : <Small>{tab === 'favorites' ? 'Tap ★ on anything in the library to save it here.' : 'Nothing matches.'}</Small> : null}
    {tab === 'doodles' ? <>
      <EditorLabel>Doodles</EditorLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{stickers.filter((s) => match(s.label)).map((s) => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Add ${s.label}`} onPress={() => { tap(); onPick({ kind: 'sticker', id: s.id }); }} style={{ ...tile, width: 52, minHeight: 52 }}>
        <Svg width={28} height={28} viewBox={`0 0 ${s.box[0]} ${s.box[1]}`}><Path d={s.d} {...(s.mode === 'fill' ? { fill: c.text } : { fill: 'none', stroke: c.text, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const })} /></Svg>
      </Pressable>)}</View>
      <EditorLabel>Muse Marks</EditorLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{markStickers.filter((m) => match(m.label)).map((m) => <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Add ${m.label} mark`} onPress={() => { tap(); onPick({ kind: 'sticker', id: m.id }); }} style={{ ...tile, width: 52, minHeight: 52 }}>
        <Icon name={m.icon} size={22} color={c.text} />
      </Pressable>)}</View>
    </> : null}
  </View>;
}
function ItemGrid({ items, favs, onPick, onFav }: { items: LibraryItem[]; favs: string[]; onPick: (i: LibraryItem) => void; onFav: (id: string) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{items.slice(0, 120).map((i) => { const fill = i.kind === 'pattern' || i.kind === 'texture', saved = favs.includes(i.id); return <View key={i.id} style={{ width: 74 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Add ${i.name}`} onPress={() => { tap(); onPick(i); }} style={{ width: 74, height: 74, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={{ uri: assetUri(i.thumb) }} style={fill ? { width: '100%', height: '100%' } : { width: 62, height: 62 }} contentFit={fill ? 'cover' : 'contain'} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`${saved ? 'Unsave' : 'Save'} ${i.name}`} accessibilityState={{ selected: saved }} hitSlop={6} onPress={() => onFav(i.id)}
      style={{ position: 'absolute', top: 3, right: 3, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.surface, 0.85) }}>
      <Text style={{ fontSize: 12, color: saved ? '#f4a259' : c.muted }}>★</Text>
    </Pressable>
    <Text numberOfLines={1} style={{ fontSize: 10.5, color: c.muted, marginTop: 2 }}>{i.name}</Text>
  </View>; })}</View>;
}
