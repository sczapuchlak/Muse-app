import React, { useEffect, useRef, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Alert, Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import { blankItem, copyContent, emptyContent, groups, itemHeadline, materialCategories, materialCategoryTone, moduleHasContent, modules, modulesFor, pairFields, type Content, type Item, type ModuleType, type Owner, type Value } from '@/lib/inner-compass/modules';
import { halfWidthIds, reorder, type Module, type ModuleWidth } from '@/lib/inner-compass/stories';
import { material, materialByName } from '@/lib/inner-compass/library';
import type { BoardImage } from '@/lib/constellation-board';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import type { MuseTone } from '@native/theme/mark';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useTone } from '../../atlas/parts';
import { GradientText } from '../Manifesto';
import { St, modulesOf, useStories } from './store';
import { AddLink, Chip, FieldInput, FieldView, MaterialReference, PhotoFigure, type FieldSources } from './Fields';
import { MaterialArt } from './MaterialArt';
import { Btn, Label, Quiet, XButton, openMenu } from './parts';

/** --mod-ink / --mod-ink-b: a module's chart tone and the next. */
function useModInk() { const tone = useTone(); return (t: number) => ({ ink: tone(t), inkB: tone((t % 8) + 1) }); }

/**
 * The modular body of a Chapter or an Experience (ModuleBoard.tsx). Nothing appears by default: the person adds only
 * what fits, in any order. Each module saves on its own a moment after typing stops. Move up/down reorders. Read first,
 * edit intentionally: a module with content reads as itself; its menu's Edit / Manage entries opens the tools.
 * Half-width modules pair into two columns on wide screens; on phones every module is full width (as on the web).
 */
export function ModuleBoard({ owner, ownerId, ownerLabel, sources, linked, onSaveDiscovery, addLabel }: {
  owner: Owner; ownerId: string; ownerLabel: string; sources: FieldSources; addLabel: string; linked: (type: ModuleType) => React.ReactNode; onSaveDiscovery?: (text: string) => void;
}) {
  const s = useStories();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 800;
  const list = modulesOf(s, owner, ownerId);
  const halves = wide ? halfWidthIds(list) : new Set<string>();
  const move = (m: Module, to: number) => void St.orderModules(reorder(list, m.id, to));
  const [fresh, setFresh] = useState<string | null>(null);
  const add = async (type: ModuleType) => {
    const m: Module = { id: crypto.randomUUID(), owner: { kind: owner, id: ownerId }, type, position: list.length, title: '', collapsed: false, content: emptyContent(type), revision: 0, updatedAt: '' };
    if (modules[type].shape === 'items') m.content = { items: [blankItem()] };
    setFresh(m.id);
    await St.saveModule(m);
  };
  // Consecutive half-width modules flow as two columns, each keeping its own height, in order.
  const rows: Module[][] = [];
  for (const m of list) { const last = rows[rows.length - 1]; if (halves.has(m.id) && last && halves.has(last[0].id)) last.push(m); else rows.push([m]); }
  const card = (m: Module) => <ModuleCard key={m.id} m={m} index={list.indexOf(m)} count={list.length} sources={sources} linked={linked} onSaveDiscovery={onSaveDiscovery} wide={wide} isNew={fresh === m.id}
    onMove={(to) => move(m, to)} onDuplicate={modules[m.type].single ? undefined : () => void St.saveModule({ ...m, id: crypto.randomUUID(), position: list.length, revision: 0, content: copyContent(m.type, m.content) })} />;
  return <View accessibilityLabel={`${ownerLabel}: contents`} style={{ gap: 12 }}>
    {!list.length ? <View style={{ padding: 18, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border }}><Text style={{ textAlign: 'center', fontFamily: fonts.editorialItalic, fontSize: 15, color: theme.c.muted }}>Nothing here yet, and nothing needs to be. Add only what belongs.</Text></View> : null}
    {rows.map((r) => (r.length > 1 ? <View key={r[0].id} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      {[0, 1].map((col) => <View key={col} style={{ flex: 1, gap: 12 }}>{r.filter((_, i) => i % 2 === col).map(card)}</View>)}
    </View> : card(r[0])))}
    <AddMenu owner={owner} label={addLabel} present={new Set(list.map((m) => m.type))} onAdd={(t) => void add(t)} />
  </View>;
}

function AddMenu({ owner, label, present, onAdd }: { owner: Owner; label: string; present: Set<ModuleType>; onAdd: (t: ModuleType) => void }) {
  const { theme } = useTheme();
  const inkOf = useModInk();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const available = modulesFor(owner).filter((d) => !(d.single && present.has(d.type)));
  const two = width >= 640;
  return <View style={{ alignItems: 'center', paddingTop: 4 }}>
    <Btn primary icon="plus" label={label} onPress={() => setOpen(true)} />
    <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
      {groups.map((g) => { const items = available.filter((d) => d.group === g.id); return items.length ? <View key={g.id} style={{ gap: 6 }}>
        <Label>{g.label}</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{items.map((d) => <Pressable key={d.type} accessibilityRole="button" accessibilityLabel={`${d.label}: ${d.hint}`} onPress={() => { tap(); setOpen(false); onAdd(d.type); }}
          style={({ pressed }) => ({ width: two ? '49%' : '100%', flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: pressed ? inkOf(d.tone).ink : theme.c.border, backgroundColor: pressed ? mixColor(inkOf(d.tone).ink, 0.08, theme.c.surfaceSubtle) : theme.c.surfaceSubtle })}>
          <IconTile name={d.glyph} tone={d.tone as MuseTone} size={26} />
          <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: theme.c.text }}>{d.label}</Text><Text style={{ fontSize: 11.5, lineHeight: 16, color: theme.c.muted }}>{d.hint}</Text></View>
        </Pressable>)}</View>
      </View> : null; })}
    </Sheet>
  </View>;
}

function ModuleCard({ m, index, count, sources, linked, onMove, onDuplicate, onSaveDiscovery, wide, isNew }: {
  m: Module; index: number; count: number; sources: FieldSources; linked: (t: ModuleType) => React.ReactNode; onMove: (to: number) => void; onDuplicate?: () => void; onSaveDiscovery?: (text: string) => void; wide: boolean; isNew: boolean;
}) {
  const { theme } = useTheme();
  const def = modules[m.type], { ink, inkB } = useModInk()(def.tone);
  const [content, setContent] = useState<Content>(m.content), [title, setTitle] = useState(m.title), [dirty, setDirty] = useState(false);
  const latest = useRef({ content, title }); latest.current = { content, title };
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => { void St.saveModule({ ...m, content: latest.current.content, title: latest.current.title }).then(() => setDirty(false)); }, 800);
    return () => clearTimeout(t);
  }, [content, title, dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (c: Content) => { setContent(c); setDirty(true); };
  const canEdit = def.shape !== 'linked', hasContent = moduleHasContent(m.type, content);
  const [editing, setEditing] = useState(() => canEdit && (isNew || !moduleHasContent(m.type, m.content)));
  const editLabel = def.shape === 'items' || def.shape === 'pair' ? 'Manage entries' : def.shape === 'refs' ? 'Manage links' : 'Edit';
  const blank = (i: Item) => Object.entries(i).every(([k, v]) => k === 'id' || v === undefined || v === '');
  const finish = () => {
    const strip = (l?: Item[]) => l?.filter((i) => !blank(i));
    if (def.shape === 'items' && content.items?.some(blank)) change({ ...content, items: strip(content.items) });
    if (def.shape === 'pair' && (content.embracing?.some(blank) || content.releasing?.some(blank))) change({ ...content, embracing: strip(content.embracing), releasing: strip(content.releasing) });
    setEditing(false);
  };
  const width: ModuleWidth = m.width === 'half' ? 'half' : 'full', name = title || def.label;
  const remove = () => (moduleHasContent(m.type, content)
    ? Alert.alert('Remove this module?', `Remove “${name}” and what’s in it? Linked records (discoveries, Visions, readings) are not affected.`, [{ text: 'Keep it', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void St.removeModule(m) }])
    : void St.removeModule(m));
  const actions = () => [
    ...(canEdit ? [{ label: editing ? 'Done editing' : editLabel, run: () => (editing ? finish() : setEditing(true)) }] : []),
    ...(index > 0 ? [{ label: 'Move up', run: () => onMove(index - 1) }] : []),
    ...(index < count - 1 ? [{ label: 'Move down', run: () => onMove(index + 1) }] : []),
    ...(onDuplicate ? [{ label: 'Duplicate', run: onDuplicate }] : []),
    { label: def.shape === 'linked' ? 'Remove from this page' : 'Remove…', destructive: true, run: remove },
  ];
  const headingColors = [mixColor(ink, 0.62, theme.c.text), mixColor(inkB, 0.55, theme.c.text)];
  return <View style={{ borderRadius: 16, borderWidth: 1, borderLeftWidth: 3, borderColor: theme.c.border, borderLeftColor: ink, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(110% 70% at 0% 0%, ${mixColor(ink, 0.15)}, transparent 58%), radial-gradient(80% 60% at 100% 0%, ${mixColor(inkB, 0.08)}, transparent 60%), ${theme.c.surfaceSubtle}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, paddingBottom: 11, paddingHorizontal: 10 }}>
        <IconTile name={def.glyph} tone={def.tone as MuseTone} size={34} />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.5, textTransform: 'uppercase', color: mixColor(ink, 0.65, theme.c.muted) }}>{groups.find((g) => g.id === def.group)?.label}</Text>
          {editing ? <TextInput accessibilityLabel="Section title" maxLength={80} value={title} placeholder={def.label} placeholderTextColor={theme.c.text} onChangeText={(v) => { setTitle(v); setDirty(true); }}
            style={{ minHeight: 34, marginLeft: -6, paddingHorizontal: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, fontFamily: fonts.editorial, fontSize: 18, color: theme.c.text }} />
            : <Heading text={name} colors={headingColors} />}
        </View>
        {dirty ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 11, color: theme.c.muted }}>Saving…</Text> : null}
        {wide ? <HeadButton label={width === 'half' ? `Make ${name} full width` : `Make ${name} half width`} icon="columns" on={width === 'half'} ink={ink} onPress={() => void St.saveModule({ ...m, content, title, width: width === 'half' ? 'full' : 'half' })} /> : null}
        <HeadButton label={m.collapsed ? `Expand ${name}` : `Collapse ${name}`} icon="chevron" rotate={m.collapsed ? '-90deg' : '0deg'} onPress={() => void St.saveModule({ ...m, content, title, collapsed: !m.collapsed })} />
        <HeadButton label={`${name} options`} icon="more" onPress={() => openMenu(name, actions())} />
      </View>
      {!m.collapsed ? <CssGradient css={`linear-gradient(90deg, ${mixColor(ink, 0.7)}, ${mixColor(inkB, 0.35)} 45%, transparent)`} style={{ height: 1, marginHorizontal: 14 }} /> : null}
      {!m.collapsed ? <View style={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 14, gap: 10 }}>
        {def.shape === 'linked' ? linked(m.type)
          : !editing && !hasContent ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Quiet>Nothing here yet.</Quiet><Pressable accessibilityRole="button" onPress={() => setEditing(true)}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.link }}>{def.addLabel ?? editLabel}</Text></Pressable></View>
          : def.shape === 'refs' ? <RefsBody editing={editing} content={content} change={change} sources={sources} type={m.type} ink={ink} />
          : def.shape === 'fields' ? <View style={{ gap: editing ? 10 : 14 }}>{def.fields!.map((f) => (editing
            ? <FieldInput key={f.key} field={f} value={content[f.key] as Value} sources={sources} ink={ink} onChange={(v) => change({ ...content, [f.key]: v })} />
            : <FieldView key={f.key} field={f} value={content[f.key] as Value} sources={sources} ink={ink} />))}</View>
          : def.shape === 'pair' ? <Pair content={content} sources={sources} editing={editing} onChange={change} onSaveDiscovery={onSaveDiscovery} ink={ink} />
          : <Items type={m.type} items={content.items ?? []} sources={sources} editing={editing} ink={ink} inkB={inkB} onChange={(items) => change({ ...content, items })} onSaveDiscovery={onSaveDiscovery} />}
        {editing ? <View style={{ alignItems: 'flex-end', paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.c.border }}><MuseButton label="Done editing" height={36} onPress={finish} /></View> : null}
      </View> : null}
    </CssGradient>
  </View>;
}
/** .muse-stories-module-heading: the title in its module's gradient; a title too long for one line wraps in the ink instead. */
function Heading({ text, colors }: { text: string; colors: string[] }) {
  const [w, setW] = useState(0);
  const fits = w > 0 && text.length * 20 * 0.56 <= w;
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch' }}>
    {fits ? <GradientText text={text} size={20} colors={colors} family={fonts.editorial} width={w} /> : <Text style={{ fontFamily: fonts.editorial, fontSize: 19, lineHeight: 23, color: colors[0], opacity: w ? 1 : 0 }}>{text}</Text>}
  </View>;
}
function HeadButton({ label, icon, onPress, on, ink, rotate }: { label: string; icon: string; onPress: () => void; on?: boolean; ink?: string; rotate?: string }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={on !== undefined ? { selected: on } : undefined} hitSlop={4} onPress={() => { tap(); onPress(); }} style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ transform: [{ rotate: rotate ?? '0deg' }] }}><Icon name={icon} size={15} color={on ? ink : theme.c.muted} /></View>
  </Pressable>;
}
function RefsBody({ editing, content, change, sources, type, ink }: { editing: boolean; content: Content; change: (c: Content) => void; sources: FieldSources; type: ModuleType; ink: string }) {
  const def = modules[type];
  const field = { key: 'refs', kind: 'refs' as const, label: def.label, ref: def.ref! };
  return editing ? <FieldInput field={field} value={content.refs ?? []} sources={sources} ink={ink} onChange={(v) => change({ ...content, refs: (v as Content['refs']) ?? [] })} />
    : <FieldView field={field} value={content.refs ?? []} sources={sources} ink={ink} />;
}

/** A list of entries; each reads compactly and opens into its fields when edited (Items). */
function Items({ type, items, sources, editing: managing, onChange, onSaveDiscovery, ink, inkB }: { type: ModuleType; items: Item[]; sources: FieldSources; editing: boolean; onChange: (i: Item[]) => void; onSaveDiscovery?: (text: string) => void; ink: string; inkB: string }) {
  const { theme } = useTheme();
  const def = modules[type];
  const fresh = items.length === 1 && !itemHeadline(type, items[0]);
  const [editing, setEditing] = useState<string | null>(() => (fresh && !def.lineEntry ? items[0].id : null)), [ref, setRef] = useState<string | null>(null);
  const [lines, setLines] = useState<string[]>(() => (fresh && def.lineEntry ? [items[0].id] : []));
  const max = def.maxItems ?? 20, numbered = !!def.lineEntry;
  const [was, setWas] = useState(managing);
  if (was !== managing) { setWas(managing); if (!managing) { setEditing(null); setLines([]); } }
  const set = (id: string, patch: Record<string, Value>) => onChange(items.map((i) => { if (i.id !== id) return i; const next: Item = { ...i, ...patch }; for (const k of Object.keys(patch)) if (patch[k] === undefined) delete next[k]; return next; }));
  const setPrimary = (id: string, on: boolean) => onChange(items.map((i) => { const n = { ...i }; if (i.id === id) { if (on) n.primary = true; else delete n.primary; } else if (on) delete n.primary; return n; }));
  const materialsReading = type === 'materials' && !managing;
  return <View style={{ gap: numbered ? 4 : materialsReading ? 10 : type === 'symbols' ? 18 : 10 }}>
    <View style={materialsReading ? { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } : { gap: numbered ? 4 : type === 'materials' ? 6 : type === 'symbols' ? 18 : 10 }}>
      {items.map((it, n) => { const head = itemHeadline(type, it); const open = editing === it.id;
        return <View key={it.id} style={[open ? { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surface } : null, materialsReading ? { flexGrow: 1, flexBasis: 210 } : null]}>
          {lines.includes(it.id) ? <LineInput type={type} it={it} n={n} items={items} lines={lines} max={max} ink={ink} onChange={onChange} onLines={setLines} />
          : open ? <View style={{ gap: 10 }}>
            {def.fields!.map((f) => <FieldInput key={f.key} field={f} value={it[f.key]} item={it} sources={sources} ink={ink} onChange={(v, extra) => (f.key === 'primary' ? setPrimary(it.id, v === true) : set(it.id, { [f.key]: v, ...(extra ?? {}) }))} />)}
            {type === 'materials' && typeof it.refKey === 'string' ? <MaterialReference refKey={it.refKey} ink={ink} /> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 14 }}>
              <Pressable accessibilityRole="button" onPress={() => { onChange(items.filter((x) => x.id !== it.id)); setEditing(null); }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.urgency }}>Remove</Text></Pressable>
              <MuseButton label="Done" height={36} onPress={() => setEditing(null)} />
            </View>
          </View>
          : materialsReading ? <MaterialCard it={it} showRef={ref === it.id} onRef={() => setRef(ref === it.id ? null : it.id)} ink={ink} />
          : <ItemView type={type} it={it} n={n} sources={sources} tools={managing} ink={ink} inkB={inkB} onEdit={() => setEditing(it.id)} showRef={ref === it.id} onRef={() => setRef(ref === it.id ? null : it.id)}
            onSaveDiscovery={onSaveDiscovery && head ? () => onSaveDiscovery(head) : undefined} last={n === items.length - 1} />}
        </View>; })}
    </View>
    {lines.length ? <Quiet>{items.length >= max ? `${max} is the most for one list.` : 'Return starts the next one. Edit any line later to add what it means.'}</Quiet>
      : managing && items.length < max ? <AddLink label={def.addLabel ?? 'Add'} onPress={() => { const b = blankItem(); onChange([...items, b]); if (numbered) { setEditing(null); setLines([b.id]); } else setEditing(b.id); }} /> : null}
  </View>;
}

/** One line of a numbered list (Intentions): Return starts the next line, Backspace on an empty line removes it. */
function LineInput({ type, it, n, items, lines, max, onChange, onLines, ink }: { type: ModuleType; it: Item; n: number; items: Item[]; lines: string[]; max: number; onChange: (i: Item[]) => void; onLines: (ids: string[]) => void; ink: string }) {
  const { theme } = useTheme();
  const field = modules[type].fields!.find((f) => f.kind === 'text' || f.kind === 'textarea') as { key: string; label: string; max: number; placeholder?: string };
  const at = lines.indexOf(it.id), text = typeof it[field.key] === 'string' ? (it[field.key] as string) : '';
  const box = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => { if (at === lines.length - 1) setTimeout(() => box.current?.focus(), 60); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => {
    if (items.length >= max) return;
    const b = { id: crypto.randomUUID() } as Item, pos = items.findIndex((i) => i.id === it.id) + 1;
    onChange([...items.slice(0, pos), b, ...items.slice(pos)]);
    onLines([...lines.slice(0, at + 1), b.id, ...lines.slice(at + 1)]);
  };
  const removeLine = () => { onChange(items.filter((i) => i.id !== it.id)); onLines(lines.filter((id) => id !== it.id)); };
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    <Text style={{ width: 26, color: ink, fontFamily: fonts.uiSemibold, fontSize: 15, fontVariant: ['tabular-nums'] }}>{n + 1}.</Text>
    <ItalicPlaceholderInput ref={box} accessibilityLabel={`Intention ${n + 1}`} maxLength={field.max} value={text} blurOnSubmit={false} returnKeyType="next" placeholder={at === 0 && items.length === 1 ? field.placeholder ?? field.label : field.label} placeholderTextColor={mixColor(theme.c.muted, 0.65)}
      onChangeText={(v) => {
        // A pasted list becomes one line each.
        const parts = v.split(/\r?\n/).map((x) => x.replace(/^\s*(?:\d+[.)]|[-*•])\s+/, '').trim()).filter(Boolean);
        if (parts.length > 1) {
          const room = Math.max(0, max - items.length), extra = parts.slice(1, 1 + room).map((t) => ({ id: crypto.randomUUID(), [field.key]: t.slice(0, field.max) }) as Item), pos = items.findIndex((i) => i.id === it.id) + 1;
          onChange([...items.slice(0, pos - 1), { ...it, [field.key]: parts[0] }, ...extra, ...items.slice(pos)]); onLines([...lines.slice(0, at + 1), ...extra.map((e) => e.id), ...lines.slice(at + 1)]); return;
        }
        const val = v.replace(/\n/g, ' ');
        onChange(items.map((i) => { if (i.id !== it.id) return i; const x = { ...i, [field.key]: val || undefined }; if (!val) delete x[field.key]; return x; }));
      }}
      onSubmitEditing={next} onKeyPress={(e) => { if (e.nativeEvent.key === 'Backspace' && !text && lines.length > 1) removeLine(); }}
      style={{ flex: 1, minHeight: 38, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surface, fontFamily: fonts.editorial, fontSize: 16, color: theme.c.text }} />
    {lines.length > 1 ? <XButton label="Remove this line" onPress={removeLine} /> : null}
  </View>;
}

function ItemView({ type, it, n, sources, tools, onEdit, onSaveDiscovery, showRef, onRef, ink, inkB, last }: { type: ModuleType; it: Item; n: number; sources: FieldSources; tools: boolean; onEdit: () => void; onSaveDiscovery?: () => void; showRef: boolean; onRef: () => void; ink: string; inkB: string; last: boolean }) {
  const { theme } = useTheme();
  const def = modules[type], head = itemHeadline(type, it), headField = def.fields!.find((f) => f.kind === 'text' || f.kind === 'textarea' || f.kind === 'material')!;
  const rest = def.fields!.filter((f) => f !== headField && !['primary', 'featured', 'kind', 'category', 'image', 'attribution'].includes(f.key));
  const image = it.image as BoardImage | undefined, about = type === 'materials' && typeof it.refKey === 'string', numbered = !!def.lineEntry;
  const headStyle = type === 'words'
    ? { fontFamily: fonts.uiSemibold, fontSize: it.primary ? 22 : 17, letterSpacing: it.primary ? 6 : 5, textTransform: 'uppercase' as const, color: mixColor(ink, 0.7, theme.c.text) }
    : type === 'mantras' ? { fontFamily: fonts.editorialItalic, fontSize: 18, lineHeight: 26, color: theme.c.text }
    : { fontFamily: type === 'rituals' ? fonts.editorialItalic : fonts.editorial, fontSize: type === 'symbols' ? 18 : type === 'rituals' ? 17.5 : 16, lineHeight: 23, color: theme.c.text };
  const chips: React.ReactNode[] = [];
  if (it.primary === true) chips.push(<Chip key="p" label="Primary" ink={ink} />);
  if (it.featured === true) chips.push(<Chip key="f" label="On the Daily Edit" ink={ink} />);
  for (const k of ['kind', 'category'] as const) { const f = def.fields!.find((x) => x.key === k); if (f && it[k]) chips.push(type === 'materials' && k === 'category' ? <CategoryChip key={k} id={it.category as string} /> : <FieldView key={k} field={f} value={it[k]} sources={sources} ink={ink} />); }
  if (typeof it.attribution === 'string') chips.push(<Text key="a" style={{ fontSize: 13, color: theme.c.muted }}>— {it.attribution}</Text>);
  if (Array.isArray(it.from) && (it.from as { label: string }[])[0]) chips.push(<Chip key="c" quiet label={`Carried from ${(it.from as { label: string }[])[0].label}`} />);
  const toolsRow = tools || about ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 12 }}>
    {about ? <SmallLink icon="info" label="About" onPress={onRef} /> : null}
    {tools && onSaveDiscovery ? <SmallLink icon="sparkle" label="Save as discovery" onPress={onSaveDiscovery} /> : null}
    {tools ? <SmallLink icon="edit" label="Edit" onPress={onEdit} /> : null}
  </View> : null;
  const wrap = type === 'rituals' ? { padding: 12, ...theme.lift, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surface }
    : type === 'materials' ? { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surface }
    : type === 'mantras' ? { paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: last ? 0 : 1, borderBottomColor: theme.c.border } : { paddingVertical: numbered ? 3 : 6 };
  const inner = <View style={[wrap, { gap: 6 }]}>
    {type === 'symbols' && image ? <PhotoFigure image={image} whole /> : null}
    {numbered ? <View style={{ flexDirection: 'row', alignItems: 'baseline' }}><Text style={{ width: 26, color: ink, fontFamily: fonts.uiSemibold, fontSize: 15, fontVariant: ['tabular-nums'] }}>{n + 1}.</Text><Text style={[headStyle, { flex: 1 }]}>{head || 'Untitled'}</Text></View>
      : type === 'words' && it.primary ? <GradientWord text={head} ink={ink} inkB={inkB} />
      : <Text style={headStyle}>{head ? (type === 'mantras' ? `“${head}”` : head) : <Text style={{ color: theme.c.muted }}>Untitled</Text>}</Text>}
    {chips.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', paddingLeft: numbered ? 26 : 0 }}>{chips}</View> : null}
    {rest.length ? <View style={{ gap: 12, paddingLeft: numbered ? 26 : 0 }}>{rest.map((f) => <FieldView key={f.key} field={f} value={it[f.key]} sources={sources} ink={ink} />)}</View> : null}
    {type !== 'symbols' && image ? <PhotoFigure image={image} size={type === 'materials' ? 84 : 220} /> : null}
    {showRef && typeof it.refKey === 'string' ? <MaterialReference refKey={it.refKey} ink={ink} /> : null}
    {toolsRow}
  </View>;
  return inner;
}
function GradientWord({ text, ink, inkB }: { text: string; ink: string; inkB: string }) {
  return <GradientText text={text.toUpperCase().split('').join(' ')} size={22} colors={[ink, inkB]} family={fonts.uiSemibold} fit />;
}
function SmallLink({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" hitSlop={4} onPress={() => { tap(); onPress(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28 }}><Icon name={icon} size={13} color={theme.c.link} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: theme.c.link }}>{label}</Text></Pressable>;
}
/** .muse-stories-material-cat: each material category in its own colour. */
function CategoryChip({ id }: { id: string }) {
  const { theme } = useTheme();
  const tone = useTone(), c = materialCategories.find((x) => x.id === id); if (!c) return null;
  const cat = tone(materialCategoryTone[id]);
  return <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: mixColor(cat, 0.55), backgroundColor: mixColor(cat, 0.18) }}>
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: cat, shadowColor: cat, shadowOpacity: 1, shadowRadius: 3 }} />
    <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: mixColor(cat, 0.45, theme.c.text) }}>{c.label}</Text>
  </View>;
}
/** A material, read as a small card: name, the person's meaning, and the library's symbolic associations (MaterialCard). */
function MaterialCard({ it, showRef, onRef, ink }: { it: Item; showRef: boolean; onRef: () => void; ink: string }) {
  const { theme } = useTheme();
  const tone = useTone();
  const ref = (typeof it.refKey === 'string' ? material(it.refKey) : undefined) ?? materialByName(typeof it.name === 'string' ? it.name : undefined), image = it.image as BoardImage | undefined;
  const name = typeof it.name === 'string' && it.name.trim() ? it.name : 'Untitled';
  const category = materialCategories.find((c) => c.id === it.category), cat = category ? tone(materialCategoryTone[category.id]) : ink;
  return <View style={{ borderRadius: 14, borderWidth: 1, borderTopWidth: category ? 2 : 1, borderColor: category ? mixColor(cat, 0.4, theme.c.border) : theme.c.border, borderTopColor: category ? cat : theme.c.border, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(120% 90% at 0% 0%, ${mixColor(cat, category ? 0.16 : 0.12)}, transparent 60%), ${theme.c.surface}`}>
      <View style={{ gap: 6, paddingHorizontal: 12, paddingVertical: 11 }}>
        {image ? <PhotoFigure image={image} aspect={4 / 3} showCaption={false} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><MaterialArt refKey={ref?.key} category={typeof it.category === 'string' ? it.category : undefined} /><Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 16, lineHeight: 22, color: theme.c.text }}>{name}</Text></View>
        {category ? <CategoryChip id={category.id} /> : null}
        {typeof it.meaning === 'string' && it.meaning.trim() ? <Text style={{ fontSize: 14, lineHeight: 21, color: theme.c.text }}>{it.meaning}</Text> : null}
        {ref?.associations.length ? <View style={{ gap: 2 }}><Label>Symbolic associations</Label><Text style={{ fontSize: 12.5, lineHeight: 18, color: theme.c.muted }}>{ref.associations.join(', ')}</Text></View> : null}
        {ref ? <SmallLink icon="info" label="About" onPress={onRef} /> : null}
        {showRef && ref ? <MaterialReference refKey={ref.key} ink={ink} /> : null}
      </View>
    </CssGradient>
  </View>;
}

/** Embracing & Releasing: two short lists and an optional reflection. Releasing is loosening, not erasing (Pair). */
function Pair({ content, sources, editing, onChange, onSaveDiscovery, ink }: { content: Content; sources: FieldSources; editing: boolean; onChange: (c: Content) => void; onSaveDiscovery?: (text: string) => void; ink: string }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const [more, setMore] = useState<string | null>(null);
  const two = width >= 640;
  const panel = (key: 'embracing' | 'releasing', body: React.ReactNode) => <View key={key} style={{ flex: two ? 1 : undefined, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, overflow: 'hidden' }}>
    <CssGradient css={key === 'embracing' ? `radial-gradient(100% 80% at 0% 0%, ${mixColor(theme.c.chart3, 0.14)}, transparent 60%), ${theme.c.surface}` : `radial-gradient(100% 80% at 100% 0%, ${mixColor(theme.c.chart6, 0.12)}, transparent 60%), ${theme.c.surface}`}>
      <View style={{ padding: 12, gap: 6 }}>{body}</View>
    </CssGradient>
  </View>;
  const h4 = (t: string) => <Text style={{ fontFamily: fonts.display, fontSize: 17, lineHeight: 21, color: theme.c.text }}>{t}</Text>;
  const reflection = typeof content.reflection === 'string' ? content.reflection : '';
  if (!editing) return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: two ? 'row' : 'column', gap: 12, alignItems: two ? 'flex-start' : 'stretch' }}>
      {([['embracing', 'What I’m embracing'], ['releasing', 'What I’m releasing']] as const).map(([key, label]) => {
        const items = (content[key] ?? []).filter((it) => typeof it.text === 'string' && it.text.trim());
        return items.length ? panel(key, <>{h4(label)}<View style={{ gap: 10 }}>{items.map((it) => <View key={it.id} style={{ gap: 3 }}>
          <Text style={{ fontFamily: key === 'releasing' ? fonts.editorialItalic : fonts.editorial, fontSize: 15.5, lineHeight: 21, color: theme.c.text }}>{it.text as string}</Text>
          {typeof it.description === 'string' ? <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }}>{it.description}</Text> : null}
          {Array.isArray(it.discoveries) ? <FieldView field={pairFields[2]} value={it.discoveries as Value} sources={sources} ink={ink} /> : null}
        </View>)}</View></>) : null;
      })}
    </View>
    {reflection.trim() ? <View style={{ gap: 4 }}><Label>Reflection</Label><Text style={{ fontSize: 14.5, lineHeight: 24, color: theme.c.text }}>{reflection}</Text></View> : null}
  </View>;
  const side = (key: 'embracing' | 'releasing', label: string, hint: string) => {
    const items = content[key] ?? [];
    return panel(key, <>
      {h4(label)}<Quiet>{hint}</Quiet>
      {items.map((it) => <View key={it.id} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <ItalicPlaceholderInput accessibilityLabel={`${label}: entry`} maxLength={300} value={typeof it.text === 'string' ? it.text : ''} onChangeText={(v) => onChange({ ...content, [key]: items.map((x) => (x.id === it.id ? { ...x, text: v } : x)) })}
            style={{ fontFamily: fonts.ui, flex: 1, minHeight: 40, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 15, fontStyle: key === 'releasing' ? 'italic' : 'normal' }} />
          <XButton label="Remove entry" onPress={() => onChange({ ...content, [key]: items.filter((x) => x.id !== it.id) })} />
        </View>
        <Pressable accessibilityRole="button" onPress={() => setMore(more === it.id ? null : it.id)}><Text style={{ fontSize: 12, color: theme.c.muted }}>{more === it.id ? '▾ More' : '▸ More'}</Text></Pressable>
        {more === it.id ? <View style={{ gap: 6 }}>{pairFields.slice(1).map((f) => <FieldInput key={f.key} field={f} value={it[f.key]} sources={sources} ink={ink} onChange={(v) => onChange({ ...content, [key]: items.map((x) => (x.id === it.id ? { ...x, [f.key]: v } : x)) })} />)}
          {onSaveDiscovery && typeof it.text === 'string' && it.text.trim() ? <SmallLink icon="sparkle" label="Save as discovery" onPress={() => onSaveDiscovery(it.text as string)} /> : null}</View> : null}
      </View>)}
      <AddLink label="Add" onPress={() => onChange({ ...content, [key]: [...items, blankItem()] })} />
    </>);
  };
  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: two ? 'row' : 'column', gap: 12, alignItems: two ? 'flex-start' : 'stretch' }}>
      {side('embracing', 'What I’m embracing', 'Ideas, feelings and ways of being to welcome.')}
      {side('releasing', 'What I’m releasing', 'Expectations and pressures to loosen. Not feelings to suppress.')}
    </View>
    <FieldInput field={{ key: 'reflection', kind: 'textarea', label: 'Reflection', max: 10000, rows: 2 }} value={content.reflection as Value} sources={sources} ink={ink} onChange={(v) => onChange({ ...content, reflection: v })} />
  </View>;
}
