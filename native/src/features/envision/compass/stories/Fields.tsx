import React, { useEffect, useMemo, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Image, Linking, Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { intentionRange, intentionTitle } from '@/lib/intentions/periods';
import { material, materialsDisclaimer, searchMaterials } from '@/lib/inner-compass/library';
import { isRichDoc, richText, type Field, type PlannerRef, type Ref, type RichDoc, type Value } from '@/lib/inner-compass/modules';
import type { MyMaterial } from '@/lib/inner-compass/stories';
import type { BoardImage } from '@/lib/constellation-board';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { tap } from '@native/components/Controls';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { BucketPhoto } from '../../BucketList';
import { MaterialArt } from './MaterialArt';
import { Check, Label, Quiet, RefChip, RefsInput, Scroll, XButton, go, type Sources } from './parts';
import { useAddPhotos } from '@native/features/private-images/useAddPhotos';

export type FieldSources = Sources & { mine?: MyMaterial[] };
const str = (v: Value) => (typeof v === 'string' ? v : '');
const Opt = () => { const { theme } = useTheme(); return <Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text>; };
function FieldLabel({ children, optional = true }: { children: React.ReactNode; optional?: boolean }) { const { theme } = useTheme(); return <Text style={{ fontSize: 14, color: theme.c.text }}>{children}{optional ? <Opt /> : null}</Text>; }
const useInput = (ink?: string) => {
  const { theme } = useTheme();
  return { fontFamily: fonts.ui, minHeight: 42, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' as const, ...(ink ? {} : {}) };
};

/** A private photo at its own proportions (never cropped), for the viewer and for symbols. */
function WholePhoto({ image, maxHeight }: { image: BoardImage; maxHeight: number }) {
  const [src, setSrc] = useState(''), [ratio, setRatio] = useState(1);
  useEffect(() => {
    let live = true;
    if (PREVIEW) return;
    void supabase().storage.from('constellation-images').createSignedUrl(image.path, 300).then(({ data }) => { if (live && data) { setSrc(data.signedUrl); Image.getSize(data.signedUrl, (w, h) => live && h && setRatio(w / h), () => undefined); } });
    return () => { live = false; };
  }, [image]);
  return <View style={{ width: '100%', maxHeight, aspectRatio: ratio, borderRadius: 12, overflow: 'hidden', alignSelf: 'center' }}>{src ? <Image source={{ uri: src }} resizeMode="contain" accessibilityLabel={image.alt || image.caption || undefined} style={{ width: '100%', height: '100%' }} /> : null}</View>;
}
/** A photo you can open large, with its caption (PhotoFigure). */
export function PhotoFigure({ image, size, whole, showCaption = true, aspect = 1 }: { image: BoardImage; size?: number; whole?: boolean; showCaption?: boolean; aspect?: number }) {
  const { theme } = useTheme();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const name = image.caption || image.alt || image.name || 'photo';
  return <View style={{ gap: 6, width: size }}>
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={`View ${name} larger`} onPress={() => { tap(); setOpen(true); }}>
      {whole ? <WholePhoto image={image} maxHeight={Math.min(height * 0.7, 640)} />
        : <BucketPhoto image={image} style={{ width: '100%', aspectRatio: aspect, borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 9, shadowOffset: { width: 0, height: 8 } }} />}
    </Pressable>
    {showCaption && image.caption ? <Text style={{ fontSize: 12.5, lineHeight: 18, color: theme.c.muted }}>{image.caption}</Text> : null}
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <Pressable accessibilityLabel="Close photo" onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(8,6,14,0.88)', justifyContent: 'center', padding: 18, gap: 12 }}>
        <WholePhoto image={image} maxHeight={height * 0.72} />
        {image.caption ? <Text style={{ textAlign: 'center', color: '#e9e4f2', fontSize: 14, lineHeight: 20 }}>{image.caption}</Text> : null}
        <View style={{ alignSelf: 'center' }}><MuseButton label="Close" height={38} onPress={() => setOpen(false)} /></View>
      </Pressable>
    </Modal>
  </View>;
}
/** Whose storage folder new photos go into (the Chapter or Experience being edited, as on the web). Empty: no adding. */
export const PhotoOwner = React.createContext('');
/** Web ImagesInput: the photos a field holds, removable, plus a dashed "+ Add photos" tile (.muse-stories-addphoto) up to `max`. */
export function ImagesInput({ images, onChange, captions, max = 24, label = 'Add photos' }: { images: BoardImage[]; onChange: (i: BoardImage[]) => void; captions?: boolean; max?: number; label?: string }) {
  const { theme } = useTheme();
  const input = useInput();
  const owner = React.useContext(PhotoOwner), photos = useAddPhotos(owner);
  return <View style={{ gap: 6 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {images.map((img) => <View key={img.id} style={{ width: 96, gap: 6 }}>
        <View><BucketPhoto image={img} style={{ width: 96, height: 96, borderRadius: 12 }} /><View style={{ position: 'absolute', top: 4, right: 4 }}><XButton dark label={`Remove ${img.name || 'photo'}`} onPress={() => onChange(images.filter((x) => x.id !== img.id))} /></View></View>
        {captions ? <ItalicPlaceholderInput accessibilityLabel={`Caption for ${img.name || 'photo'}`} maxLength={300} placeholder="Caption" placeholderTextColor={theme.c.muted} value={img.caption ?? ''}
          onChangeText={(v) => onChange(images.map((x) => { if (x.id !== img.id) return x; const n: BoardImage = { ...x, caption: v }; if (!v) delete n.caption; return n; }))} style={[input, { minHeight: 30, fontSize: 12.5, paddingVertical: 4, paddingHorizontal: 8 }]} /> : null}
      </View>)}
      {owner && images.length < max ? <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={photos.busy} onPress={() => void photos.pick(max - images.length).then((added) => { if (added.length) onChange([...images, ...added]); })}
        style={({ pressed }) => ({ width: 96, height: 96, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: pressed ? theme.c.secondary : theme.c.border, alignItems: 'center', justifyContent: 'center', gap: 4 })}>
        <Icon name="plus" size={16} color={theme.c.muted} /><Text style={{ fontSize: 11.5, color: theme.c.muted, textAlign: 'center' }}>{photos.busy ? 'Adding…' : label}</Text>
      </Pressable> : null}
    </View>
  </View>;
}

function PlannerInput({ value, onChange, today }: { value?: PlannerRef; onChange: (v?: PlannerRef) => void; today: string }) {
  const { theme } = useTheme();
  const [period, setPeriod] = useState<PlannerRef['period']>(value?.period ?? 'month'), [date, setDate] = useState(value?.start ?? today);
  if (value) return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text accessibilityRole="link" onPress={() => go(`/envision?view=intentions&period=${value.period}&date=${value.start}`)} style={{ fontSize: 14, color: theme.c.link }}>{value.label}</Text><XButton label="Remove the Planner link" onPress={() => onChange(undefined)} /></View>;
  return <View style={{ gap: 8 }}>
    <Scroll>{(['week', 'month', 'quarter', 'year'] as const).map((p) => <MuseButton key={p} label={p[0].toUpperCase() + p.slice(1)} height={32} selected={period === p} onPress={() => setPeriod(p)} />)}</Scroll>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}><View style={{ flex: 1 }}><DateField label="Any day in it" value={date} onChange={(d) => setDate(d || today)} /></View>
      <MuseButton label="Link" height={40} onPress={() => { const r = intentionRange(period, date); onChange({ period, start: r.start, label: `Intentions · ${intentionTitle(r)}` }); }} /></View>
  </View>;
}

/** Name a material freely; suggestions come from your own materials and the reference library (MaterialInput). */
function MaterialInput({ value, refKey, mine = [], onChange, onReuse }: { value: string; refKey?: string; mine?: MyMaterial[]; onChange: (name: string, refKey?: string, category?: string) => void; onReuse: (m: MyMaterial) => void }) {
  const { theme } = useTheme();
  const input = useInput();
  const [open, setOpen] = useState(false);
  const q = value.trim().toLowerCase();
  const yours = useMemo(() => (open ? mine.filter((m) => !q || m.name.toLowerCase().includes(q)).filter((m) => m.name.toLowerCase() !== q || !refKey).slice(0, q ? 5 : 8) : []), [open, mine, q, refKey]);
  const library = useMemo(() => (open ? searchMaterials(value).filter((m) => !yours.some((y) => y.name.toLowerCase() === m.name.toLowerCase())) : []), [open, value, yours]);
  const row = (key: string, art: React.ReactNode, name: string, line: string, onPress: () => void, badge?: string) => <Pressable key={key} accessibilityRole="button" onPress={() => { tap(); onPress(); setOpen(false); }}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: pressed ? theme.c.surfaceControl : 'transparent' })}>
    {art}<View style={{ flex: 1, gap: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: theme.c.text }}>{name}</Text><Text numberOfLines={1} style={{ fontSize: 11.5, color: theme.c.muted }}>{line}</Text></View>
    {badge ? <Label>{badge}</Label> : null}
  </Pressable>;
  return <View style={{ gap: 4 }}>
    <ItalicPlaceholderInput accessibilityLabel="Material" maxLength={120} value={value} placeholder="Tiger’s eye, rosemary, a ribbon…" placeholderTextColor={mixColor(theme.c.muted, 0.65)} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
      onChangeText={(v) => { setOpen(true); onChange(v, material(refKey)?.name === v ? refKey : undefined); }} style={input} />
    {yours.length || library.length ? <View style={{ padding: 4, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceRaised }}>
      {yours.map((m) => row(`mine-${m.name}`, <MaterialArt category={m.category} size={20} tile={32} radius={9} />, m.name, m.meaning ? m.meaning.split('\n')[0] : 'One of yours', () => onReuse(m), 'Yours'))}
      {library.map((m) => row(m.key, <MaterialArt refKey={m.key} category={m.category} size={20} tile={32} radius={9} />, m.name, `${m.description.split('. ')[0]}.`,
        () => onChange(m.name, m.key, m.category === 'stone' ? 'stone' : m.category === 'botanical' ? 'botanical' : m.category === 'candle' ? 'candle' : m.category === 'found' ? 'found' : 'other')))}
    </View> : null}
    {refKey ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="check" size={12} color={mixColor(theme.c.chart3, 0.8, theme.c.text)} /><Text style={{ fontSize: 11.5, color: mixColor(theme.c.chart3, 0.8, theme.c.text) }}>In the reference library</Text></View> : null}
  </View>;
}

/** The reference entry for a material: facts and associations, labelled, beside the person's own meaning. */
export function MaterialReference({ refKey, ink }: { refKey: string; ink?: string }) {
  const { theme } = useTheme();
  const m = material(refKey); if (!m) return null;
  return <View accessibilityLabel={`About ${m.name}`} style={{ gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderLeftWidth: 3, borderLeftColor: ink ?? theme.c.secondary, borderTopRightRadius: 12, borderBottomRightRadius: 12, backgroundColor: theme.c.surfaceSubtle }}>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 13.5, lineHeight: 21, color: theme.c.text }}>{m.description}{m.traits ? ` ${m.traits}` : ''}</Text>
    {m.history ? <Text style={{ fontSize: 13, lineHeight: 20, color: theme.c.text }}><Label>History</Label> {m.history}</Text> : null}
    {m.associations.length ? <Text style={{ fontSize: 13, lineHeight: 20, color: theme.c.text }}><Label>Symbolic associations</Label> {m.associations.join(', ')}</Text> : null}
    <Text style={{ fontSize: 12.5, lineHeight: 18, color: theme.c.muted }}>{materialsDisclaimer} {m.sources.map((s, i) => <Text key={s} accessibilityRole="link" onPress={() => void Linking.openURL(s)} style={{ color: theme.c.link }}>{i ? ` · Source ${i + 1}` : 'Source'}</Text>)}</Text>
  </View>;
}

// ---------- Formatted writing ----------
type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: { type: string; attrs?: Record<string, unknown> }[]; content?: Node[] };
/** Only paragraphs of unformatted text: safe to edit as plain lines without losing anything. */
const isPlain = (v: Value) => typeof v === 'string' || v === undefined || (isRichDoc(v) && (v.content ?? []).every((n) => { const o = n as Node; return o.type === 'paragraph' && (o.content ?? []).every((t) => t.type === 'text' && !t.marks?.length); }));
const toDoc = (text: string): RichDoc | undefined => (text.trim() ? { type: 'doc', content: text.split(/\r?\n/).map((line) => (line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' })) } : undefined);
/** Typeset reading of a Notes document (.muse-stories-prose): headings, lists, quotes, tasks and emphasis. */
export function RichView({ value, ink }: { value: Value; ink: string }) {
  const { theme } = useTheme();
  const doc: Node = isRichDoc(value) ? (value as Node) : { type: 'doc', content: str(value).split(/\r?\n/).map((l) => ({ type: 'paragraph', content: l ? [{ type: 'text', text: l }] : [] })) };
  const inline = (nodes: Node[] = []) => nodes.map((n, i) => {
    if (n.type === 'hardBreak') return '\n';
    const m = new Set((n.marks ?? []).map((x) => x.type)), href = n.marks?.find((x) => x.type === 'link')?.attrs?.href as string | undefined;
    return <Text key={i} onPress={href ? () => void Linking.openURL(href) : undefined} style={{ ...(m.has('bold') ? { fontFamily: fonts.uiBold } : {}), ...(m.has('italic') ? { fontStyle: 'italic' as const } : {}), ...(m.has('strike') ? { textDecorationLine: 'line-through' as const } : href || m.has('underline') ? { textDecorationLine: 'underline' as const, textDecorationColor: ink } : {}), ...(m.has('code') ? { backgroundColor: theme.c.surfaceControl } : {}) }}>{n.text}</Text>;
  });
  const block = (n: Node, i: number, depth = 0): React.ReactNode => {
    const body = { fontSize: 15, lineHeight: 25, color: theme.c.text };
    switch (n.type) {
      case 'heading': { const l = Number(n.attrs?.level ?? 2); return <Text key={i} style={{ marginTop: i ? 10 : 0, fontFamily: fonts.editorial, fontSize: l === 1 ? 23 : l === 2 ? 20 : 17, lineHeight: l === 1 ? 29 : 25, color: mixColor(ink, 0.45, theme.c.text) }}>{inline(n.content)}</Text>; }
      case 'bulletList': case 'orderedList': case 'taskList': return <View key={i} style={{ gap: 3, paddingLeft: depth ? 16 : 2 }}>{(n.content ?? []).map((li, j) => <View key={j} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        {n.type === 'taskList' ? <View style={{ marginTop: 6, width: 14, height: 14, borderRadius: 3, borderWidth: 1.4, borderColor: ink, backgroundColor: li.attrs?.checked ? ink : 'transparent' }} />
          : <Text style={[body, { color: ink, minWidth: 14 }]}>{n.type === 'orderedList' ? `${j + Number(n.attrs?.start ?? 1)}.` : '•'}</Text>}
        <View style={{ flex: 1, gap: 2 }}>{(li.content ?? []).map((c, k) => block(c, k, depth + 1))}</View></View>)}</View>;
      case 'blockquote': return <View key={i} style={{ paddingLeft: 12, borderLeftWidth: 3, borderLeftColor: ink }}>{(n.content ?? []).map((c, k) => <Text key={k} style={[body, { fontFamily: fonts.editorialItalic }]}>{inline(c.content)}</Text>)}</View>;
      case 'horizontalRule': return <View key={i} style={{ height: 1, marginVertical: 10, backgroundColor: theme.c.border }} />;
      case 'codeBlock': return <Text key={i} style={[body, { padding: 8, borderRadius: 8, backgroundColor: theme.c.surfaceControl }]}>{inline(n.content)}</Text>;
      default: return <Text key={i} style={body}>{inline(n.content)}</Text>;
    }
  };
  return <View style={{ gap: 8 }}>{(doc.content ?? []).map((n, i) => block(n, i))}</View>;
}
function RichInput({ value, label, max, onChange, ink }: { value: Value; label: string; max: number; onChange: (v: RichDoc | undefined) => void; ink: string }) {
  const { theme } = useTheme();
  const input = useInput();
  const [text, setText] = useState(() => richText(value));
  if (!isPlain(value)) return <View style={{ gap: 8 }}><RichView value={value} ink={ink} /><Quiet>This has formatting (headings, lists or emphasis), so it’s edited on Muse Web, where the formatting tools live.</Quiet></View>;
  return <ItalicPlaceholderInput accessibilityLabel={label} multiline maxLength={max} value={text} placeholder="Anything, in your own words." placeholderTextColor={mixColor(theme.c.muted, 0.65)}
    onChangeText={(v) => { setText(v); onChange(toDoc(v)); }} style={[input, { minHeight: 180, fontSize: 15.5, lineHeight: 25, backgroundColor: theme.c.surfaceSubtle }]} />;
}

/** One editor for every field kind in the module registry (FieldInput). */
export function FieldInput({ field: f, value, onChange, sources, item, ink }: { field: Field; value: Value; onChange: (v: Value, extra?: Record<string, Value>) => void; sources: FieldSources; item?: Record<string, Value>; ink: string }) {
  const input = useInput();
  const { theme } = useTheme();
  switch (f.kind) {
    case 'text': return <View style={{ gap: 5 }}><FieldLabel>{f.label}</FieldLabel><ItalicPlaceholderInput accessibilityLabel={f.label} maxLength={f.max} value={str(value)} placeholder={f.placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={(v) => onChange(v || undefined)} style={input} /></View>;
    case 'textarea': return <View style={{ gap: 5 }}><FieldLabel>{f.label}</FieldLabel><ItalicPlaceholderInput accessibilityLabel={f.label} multiline maxLength={f.max} value={str(value)} placeholder={f.placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={(v) => onChange(v || undefined)} style={[input, { minHeight: 22 + 23 * (f.rows ?? 2) }]} /></View>;
    case 'date': return <View style={{ maxWidth: 240 }}><DateField label={`${f.label} · optional`} optional value={str(value) || undefined} onChange={(v) => onChange(v || undefined)} /></View>;
    case 'toggle': return <Check label={f.label} value={value === true} onChange={(v) => onChange(v || undefined)} />;
    case 'choice': return <View style={{ gap: 6 }}><FieldLabel>{f.label}</FieldLabel><Scroll>{f.options.map((o) => <MuseButton key={o.id} label={o.label} height={34} selected={value === o.id} onPress={() => onChange(value === o.id ? undefined : o.id)} />)}</Scroll></View>;
    case 'image': { const img = value as BoardImage | undefined; return <View style={{ gap: 6 }}><FieldLabel>{f.label}</FieldLabel><ImagesInput images={img ? [img] : []} max={1} label="Add an image" onChange={(i) => onChange(i[0])} /></View>; }
    case 'images': return <View style={{ gap: 6 }}><FieldLabel>{f.label}</FieldLabel><ImagesInput images={(value as BoardImage[] | undefined) ?? []} max={f.max} captions onChange={(i) => onChange(i.length ? i : undefined)} /></View>;
    case 'lines': { const lines = (value as string[] | undefined) ?? []; return <View style={{ gap: 6 }}><FieldLabel>{f.label}</FieldLabel>
      {lines.map((l, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ width: 18, color: ink, fontFamily: fonts.uiSemibold, fontVariant: ['tabular-nums'] }}>{i + 1}.</Text>
        <ItalicPlaceholderInput accessibilityLabel={`${f.label} ${i + 1}`} maxLength={500} value={l} onChangeText={(v) => onChange(lines.map((x, j) => (j === i ? v : x)))} style={[input, { flex: 1 }]} />
        <XButton label={`Remove step ${i + 1}`} onPress={() => onChange(lines.filter((_, j) => j !== i))} /></View>)}
      {lines.length < f.max ? <AddLink label={f.placeholder ?? 'Add'} onPress={() => onChange([...lines, ''])} /> : null}</View>; }
    case 'refs': return <View style={{ gap: 6 }}><FieldLabel>{f.label}</FieldLabel><RefsInput value={(value as Ref[] | undefined) ?? []} source={sources[f.ref]} label={f.label} ink={ink} onChange={(r) => onChange(r.length ? r : undefined)} /></View>;
    case 'planner': return <View style={{ gap: 6 }}><FieldLabel>{f.label}</FieldLabel><PlannerInput value={value as PlannerRef | undefined} today={sources.today} onChange={(v) => onChange(v)} /></View>;
    case 'richtext': return <RichInput value={value} label={f.label} max={f.max} ink={ink} onChange={(v) => onChange(v)} />;
    case 'material': return <View style={{ gap: 5 }}><FieldLabel optional={false}>{f.label}</FieldLabel><MaterialInput value={str(value)} refKey={typeof item?.refKey === 'string' ? item.refKey : undefined} mine={sources.mine}
      onChange={(name, refKey, category) => onChange(name || undefined, { refKey, ...(category && !item?.category ? { category } : {}) })}
      onReuse={(m) => onChange(m.name, { refKey: undefined, ...(m.category && !item?.category ? { category: m.category } : {}), ...(m.image && !item?.image ? { image: m.image } : {}), ...(m.meaning && !item?.meaning ? { meaning: m.meaning } : {}) })} /></View>;
  }
}
export function AddLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30, alignSelf: 'flex-start' }}><Icon name="plus" size={13} color={theme.c.link} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.link }}>{label}</Text></Pressable>;
}

/** Read-only display of one field value: the reading state of a module (FieldView). */
export function FieldView({ field: f, value, sources, ink, compact }: { field: Field; value: Value; sources: FieldSources; ink: string; compact?: boolean }) {
  const { theme } = useTheme();
  if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) return null;
  const line = { fontSize: 13.5, lineHeight: 20, color: theme.c.text };
  switch (f.kind) {
    case 'text': case 'material': return <Text style={line}><Label>{f.label}</Label> {str(value)}</Text>;
    case 'textarea': return <View style={{ gap: 4 }}><Label>{f.label}</Label><Text style={{ fontSize: 14.5, lineHeight: 24, color: theme.c.text }}>{str(value)}</Text></View>;
    case 'richtext': return <RichView value={value} ink={ink} />;
    case 'date': return <Text style={line}><Label>{f.label}</Label> <Text style={{ fontVariant: ['tabular-nums'] }}>{str(value)}</Text></Text>;
    case 'choice': return <Chip label={f.options.find((o) => o.id === value)?.label ?? ''} />;
    case 'toggle': return <Chip label={f.label} ink={ink} />;
    case 'image': return <PhotoFigure image={value as BoardImage} size={compact ? 84 : 220} />;
    case 'images': return <Gallery images={value as BoardImage[]} />;
    case 'lines': return <View style={{ gap: 4 }}><Label>{f.label}</Label>{(value as string[]).filter((x) => x.trim()).map((x, i) => <Text key={i} style={line}><Text style={{ color: ink, fontVariant: ['tabular-nums'] }}>{i + 1}. </Text>{x}</Text>)}</View>;
    case 'refs': return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(value as Ref[]).map((r) => <RefChip key={r.id} r={r} source={sources[f.ref]} ink={ink} />)}</View>;
    case 'planner': { const p = value as PlannerRef; return <Text style={line}><Label>{f.label}</Label> <Text accessibilityRole="link" onPress={() => go(`/envision?view=intentions&period=${p.period}&date=${p.start}`)} style={{ color: theme.c.link }}>{p.label}</Text></Text>; }
  }
}
export function Gallery({ images }: { images: BoardImage[] }) {
  const [w, setW] = useState(0);
  const cols = Math.max(2, Math.floor((w + 8) / 118)), each = w ? (w - 8 * (cols - 1)) / cols : 0;
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{w ? images.map((i) => <PhotoFigure key={i.id} image={i} size={each} />) : null}</View>;
}
/** .muse-compass-chip ([data-on] tints with the module's ink). */
export function Chip({ label, ink, quiet }: { label: string; ink?: string; quiet?: boolean }) {
  const { theme } = useTheme();
  return <View style={{ alignSelf: 'flex-start', minHeight: 22, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999, justifyContent: 'center', backgroundColor: quiet ? theme.c.surfaceControl : ink ? mixColor(ink, 0.22) : mixColor(theme.c.secondary, 0.14) }}>
    <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: quiet ? theme.c.muted : theme.c.text }}>{label}</Text>
  </View>;
}
