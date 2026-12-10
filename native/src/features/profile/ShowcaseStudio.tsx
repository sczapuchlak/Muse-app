import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { deleteShowcase, saveShowcase, type Showcase, type ShowcaseItem } from '@/lib/profile/persistence';
import { showcaseLayouts, starterIdeas, visibilityLabels, type ShowcaseVisibility, type ShowcaseLayout, type SourceKind } from '@/lib/profile/model';
import { adapterOrder, adapters, defaultApproved, displayChanged, moneyAmountPattern, victoryDisplay, type Candidate, type ShowcaseDisplay, type SourceBundle, type VictoryDraft } from '@/lib/profile/adapters';
import { gradientById } from '@/lib/profile/gradients';
import { Screen, Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { WebCheck } from '@native/components/WebControls';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { ThemeScope, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useStreamSources } from '@native/features/stream/env';
import { ShowcaseView } from './ProfileView';
import { GradientGallery, IconPicker } from './ProfilePickers';
import { Hint, IconLabelButton, Kicker, LabeledInput, Panel, SmallLabel, SquareButton } from './ProfileParts';
import { useMyProfile } from './useMyProfile';

/* Port of components/profile/ShowcaseStudio.tsx + ItemPicker.tsx (Profile.css, phone width: preview first, steps stacked). */

const layoutSketch: Record<ShowcaseLayout, string> = { gallery: '▦', shelf: '▤', spotlight: '◧', cards: '☰', mixed: '◩' };
type PickedItem = { kind: SourceKind; sourceId: string | null; approved: string[]; display: ShowcaseDisplay; note: string };

/** .muse-studio-step: a numbered heading. */
function Step({ n, children }: { n: string; children: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c;
  return <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: c.washSecondary, borderWidth: 1, borderColor: c.selectedBorder }}><Text style={{ fontSize: 12.5, color: c.selectedText, fontFamily: fonts.uiSemibold }}>{n}</Text></View><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15.2, color: c.text }}>{children}</Text></View>;
}
/** .muse-studio-layouts / .muse-studio-visibility: radio cards, two to a row. */
function RadioCards<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; title: string; detail: string; sketch?: string }[]; onChange: (id: T) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map((o) => { const on = value === o.id; return <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.id)} style={{ width: '47%', flexGrow: 1, gap: 3, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? c.washSecondary : c.surfaceSubtle }}>
    {o.sketch ? <Text style={{ fontSize: 24, lineHeight: 26, color: c.secondary }}>{o.sketch}</Text> : null}<Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.text }}>{o.title}</Text><Text style={{ fontSize: 12.2, lineHeight: 16, color: c.muted }}>{o.detail}</Text>
  </Pressable>; })}</View>;
}

export function ShowcaseStudio() {
  const params = useLocalSearchParams<{ id: string; starter?: string }>(), me = useMyProfile(), { bundle: streamBundle, loaded } = useStreamSources(), bundle = streamBundle as unknown as SourceBundle;
  const { theme } = useTheme(), c = theme.c;
  const [id, setId] = useState(params.id), isNew = id === 'new', starter = starterIdeas.find((s) => s.id === params.starter);
  const [draft, setDraft] = useState<Showcase | null>(null), [baseline, setBaseline] = useState(''), [removed, setRemoved] = useState<string[]>([]);
  const [picking, setPicking] = useState(false), [busy, setBusy] = useState(false), [status, setStatus] = useState(''), [confirmDelete, setConfirmDelete] = useState(false);
  const [compare, setCompare] = useState<{ id: string; fresh: ShowcaseDisplay } | null>(null), [leaveArmed, setLeaveArmed] = useState(false), [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (me.loaded && (!me.identity || !me.details)) router.replace('/profile' as never); }, [me.loaded, me.identity, me.details]);
  if (me.loaded && me.details && !draft) {
    const existing = me.showcases.find((s) => s.id === params.id);
    const next: Showcase | null = existing ?? (isNew ? { id: crypto.randomUUID(), title: starter?.title ?? '', description: starter?.line ?? '', icon: starter?.icon ?? 'sparkle', gradient: starter?.gradient ?? 'nebula-kiss', layout: starter?.layout ?? 'gallery', visibility: 'draft', position: me.showcases.length, publishedAt: null, items: [] } : null);
    if (next) { setDraft(next); setBaseline(existing ? JSON.stringify(existing) : ''); }
  }
  const dirty = !!draft && JSON.stringify(draft) !== baseline;
  const taken = useMemo(() => new Set((draft?.items ?? []).filter((i) => i.sourceId).map((i) => `${i.kind}:${i.sourceId}`)), [draft]);
  const changes = useMemo(() => { const map = new Map<string, ShowcaseDisplay>(); if (!loaded || !draft) return map; for (const item of draft.items) { if (item.kind === 'victory' || !item.sourceId || item.sourceState === 'missing') continue; const fresh = adapters[item.kind].display(bundle, item.sourceId, item.approved); if (fresh && displayChanged(item.display, fresh)) map.set(item.id, fresh); } return map; }, [loaded, draft, bundle]);

  if (!me.loaded || (!draft && !me.error && me.details)) return <Screen title="Showcase Studio" back><SmallLabel>Opening the studio…</SmallLabel></Screen>;
  if (!draft) return <Screen title="Showcase Studio" back><Text accessibilityRole="header" style={{ fontFamily: fonts.editorialTitle, fontSize: 22, color: c.text }}>That Showcase isn’t here</Text><Hint>It may have been deleted.</Hint><MuseButton label="Back to my profile" onPress={() => router.replace('/profile' as never)} /></Screen>;
  const set = (patch: Partial<Showcase>) => { setDraft({ ...draft, ...patch }); setStatus(''); };
  const setItems = (items: ShowcaseItem[]) => set({ items });
  const moveItem = (from: number, to: number) => { if (to < 0 || to >= draft.items.length || from === to) return; const items = [...draft.items], [item] = items.splice(from, 1); items.splice(to, 0, item); setItems(items); };
  const addItem = (picked: PickedItem) => setItems([...draft.items, { id: crypto.randomUUID(), kind: picked.kind, sourceId: picked.sourceId, display: picked.display, approved: picked.approved, note: picked.note, position: draft.items.length, sourceState: 'ok', snapshotAt: new Date().toISOString() }]);
  const removeItem = (itemId: string) => { setItems(draft.items.filter((i) => i.id !== itemId)); if (baseline.includes(itemId)) setRemoved((r) => [...r, itemId]); };
  const toggleField = (item: ShowcaseItem, field: string, on: boolean) => { const approved = on ? [...item.approved, field] : item.approved.filter((f) => f !== field), fresh = item.sourceId ? adapters[item.kind].display(bundle, item.sourceId, approved) : null; if (!fresh) return; setItems(draft.items.map((i) => (i.id === item.id ? { ...i, approved, display: fresh, snapshotAt: new Date().toISOString() } : i))); };
  async function save(visibility?: ShowcaseVisibility) {
    const next = { ...draft!, visibility: visibility ?? draft!.visibility, title: draft!.title.trim() }; if (!next.title) { setStatus('Give your Showcase a name first.'); return; }
    setBusy(true); setStatus('');
    try {
      const publishedAt = await saveShowcase(me.client, me.userId, next, removed), saved = { ...next, publishedAt }; setDraft(saved); setBaseline(JSON.stringify(saved)); setRemoved([]);
      setStatus(next.visibility === 'friends' ? (me.details?.visibility === 'friends' ? 'Published. Your friends can see it now.' : 'Saved for friends. Share your profile with friends to let them see it.') : next.visibility === 'private' ? 'Saved, just for you.' : 'Saved as a draft.');
      if (isNew) { setId(next.id); router.setParams({ id: next.id } as never); }
    } catch (cause) { setStatus(cause instanceof Error && /up to/.test(cause.message) ? cause.message : 'That didn’t save. Your changes are still here; please try again.'); } finally { setBusy(false); }
  }
  const leave = () => { if (dirty && !leaveArmed) { setLeaveArmed(true); setStatus('You have unsaved changes. Save them, or press My profile again to leave without saving.'); return; } router.back(); };
  const preset = gradientById(draft.gradient), preview = { ...draft, title: draft.title || 'Untitled Showcase', items: draft.items.map((i) => ({ id: i.id, display: i.display, note: i.note, missing: i.sourceState === 'missing' })) };
  return <ThemeScope id={me.details?.theme}><Screen title={isNew && !baseline ? 'New Showcase' : 'Showcase Studio'} back>
    <Panel gap={10} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12 }}>
      <IconLabelButton icon="arrow" flip label="My profile" onPress={leave} />
      <View style={{ flexDirection: 'row', gap: 8, marginLeft: 'auto' }}><MuseButton label="Save draft" disabled={busy} onPress={() => void save('draft')} /><MuseButton primary label={busy ? 'Saving…' : draft.visibility === 'draft' ? 'Publish to friends' : 'Save'} disabled={busy} onPress={() => void save(draft.visibility === 'draft' ? 'friends' : draft.visibility)} /></View>
      {status || dirty ? <Text accessibilityLiveRegion="polite" style={{ width: '100%', fontSize: 13.1, color: c.muted }}>{status || 'Unsaved changes'}</Text> : null}
    </Panel>
    <View accessibilityLabel="Live preview" style={{ gap: 8 }}><SmallLabel>Live preview · in your profile theme</SmallLabel>
      <ShowcaseView showcase={preview} emptyHint={<IconLabelButton icon="plus" label="Add your first item" onPress={() => setPicking(true)} />} /></View>
    {isNew && !draft.items.length ? <Panel><Step n="✦">Need an idea?</Step><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{starterIdeas.map((idea) => <IconLabelButton key={idea.id} icon={idea.icon} label={idea.title} selected={draft.title === idea.title} onPress={() => set({ title: idea.title, description: idea.line, icon: idea.icon, gradient: idea.gradient, layout: idea.layout })} />)}</View></Panel> : null}
    <Panel><Step n="1">Name it</Step>
      <LabeledInput label="Title" maxLength={80} value={draft.title} placeholder="Books That Altered My Brain Chemistry" onChangeText={(v) => set({ title: v })} />
      <LabeledInput label="A line about it (optional)" maxLength={280} value={draft.description} placeholder="In no particular order. Except the first one." onChangeText={(v) => set({ description: v })} />
    </Panel>
    <Panel><Step n="2">Choose an icon</Step><View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 }}>
      <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(preset.stops[Math.floor(preset.stops.length / 2)], 0.16, c.surface), borderWidth: 1.5, borderColor: mixColor(preset.stops[Math.floor(preset.stops.length / 2)], 0.55) }}><Icon name={draft.icon || 'sparkle'} size={22} prismatic /></View>
      <IconPicker value={draft.icon} onChange={(v) => set({ icon: v || 'sparkle' })} /></View></Panel>
    <Panel><Step n="3">Pick a border</Step><GradientGallery label="Border gradients" value={draft.gradient} onChange={(g) => set({ gradient: g })} /><Hint>{preset.name}</Hint></Panel>
    <Panel><Step n="4">Choose a layout</Step><RadioCards label="Layout" value={draft.layout} options={showcaseLayouts.map((l) => ({ id: l.id, title: l.label, detail: l.description, sketch: layoutSketch[l.id] }))} onChange={(l) => set({ layout: l })} /></Panel>
    <Panel><Step n="5">Add and arrange</Step>
      <View style={{ alignSelf: 'flex-start' }}><IconLabelButton primary icon="plus" label="Add items" onPress={() => setPicking(true)} /></View>
      {draft.items.length ? <Hint>Use ↑ / ↓ to rearrange.</Hint> : null}
      <View style={{ gap: 8 }}>{draft.items.map((item, index) => { const fresh = changes.get(item.id), details = open === item.id; return <View key={item.id} accessibilityLabel={`${item.display.title}, position ${index + 1} of ${draft.items.length}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        {item.display.image ? <Image source={{ uri: item.display.image }} style={{ width: 40, height: 56, borderRadius: 7 }} /> : <View style={{ width: 40, height: 40, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceControl }}><Icon name={item.display.glyph || adapters[item.kind].icon} size={18} prismatic /></View>}
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.text }}>{item.display.title}</Text><Text style={{ fontSize: 12.2, color: c.muted }}>{adapters[item.kind].label}{item.sourceState === 'missing' ? ' · source removed, hidden from friends' : ''}</Text>
          {item.kind !== 'victory' && item.sourceState === 'ok' ? <><Pressable accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={() => setOpen(details ? null : item.id)} style={{ minHeight: 32, justifyContent: 'center' }}><Text style={{ fontSize: 12.5, color: c.link ?? c.primary }}>{details ? '▾' : '▸'} Shared details</Text></Pressable>
            {details ? adapters[item.kind].fields.map((f) => <WebCheck key={f.id} label={f.label} checked={item.approved.includes(f.id)} disabled={f.locked || !loaded} onChange={(on) => toggleField(item, f.id, on)} />) : null}</> : null}
          <TextInput accessibilityLabel={`Caption for ${item.display.title}`} maxLength={280} value={item.note} placeholder="Caption (optional)" placeholderTextColor={c.muted} onChangeText={(v) => setItems(draft.items.map((i) => (i.id === item.id ? { ...i, note: v } : i)))} style={{ minHeight: 38, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 13.4 }} />
          {fresh ? <Pressable accessibilityRole="button" onPress={() => setCompare({ id: item.id, fresh })} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: c.selectedBorder, backgroundColor: c.washSecondary }}><Icon name="sparkle" size={14} color={c.selectedText} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.2, color: c.selectedText }}>Update from source</Text></Pressable> : null}
        </View>
        <View style={{ gap: 4 }}><SquareButton label={`Move ${item.display.title} up`} glyph="↑" disabled={index === 0} onPress={() => moveItem(index, index - 1)} /><SquareButton label={`Move ${item.display.title} down`} glyph="↓" disabled={index === draft.items.length - 1} onPress={() => moveItem(index, index + 1)} /><SquareButton label={`Remove ${item.display.title}`} glyph="✕" onPress={() => removeItem(item.id)} /></View>
      </View>; })}</View>
      <Hint>Removing something here never deletes it from Muse.</Hint>
    </Panel>
    <Panel><Step n="6">Who can see it</Step><RadioCards label="Visibility" value={draft.visibility} options={(Object.keys(visibilityLabels) as ShowcaseVisibility[]).map((v) => ({ id: v, title: visibilityLabels[v].label, detail: visibilityLabels[v].detail }))} onChange={(v) => set({ visibility: v })} />
      {draft.visibility === 'friends' && me.details?.visibility !== 'friends' ? <Text style={{ fontSize: 13.6, lineHeight: 19, color: c.text, paddingLeft: 10, borderLeftWidth: 3, borderColor: c.primary }}>Your profile is private right now, so friends won’t see this until you share your profile in Customize profile.</Text> : null}
    </Panel>
    {baseline ? <Panel><Step n="✕">Delete</Step>{confirmDelete ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Text style={{ fontSize: 14, color: c.text }}>Delete this Showcase? Its items stay safe in Muse.</Text><MuseButton label="Delete Showcase" textStyle={{ color: c.urgency }} onPress={async () => { setBusy(true); try { await deleteShowcase(me.client, me.userId, draft.id); router.replace('/profile' as never); } catch { setStatus('That didn’t delete. Please try again.'); setBusy(false); } }} /><MuseButton label="Keep it" onPress={() => setConfirmDelete(false)} /></View> : <View style={{ alignSelf: 'flex-start' }}><MuseButton label="Delete this Showcase…" onPress={() => setConfirmDelete(true)} /></View>}</Panel> : null}
    {picking ? <ItemPicker bundle={bundle} loaded={loaded} taken={taken} suggest={starter?.suggest} gradient={draft.gradient} onAdd={addItem} onClose={() => setPicking(false)} /> : null}
    {compare ? <UpdateFromSource item={draft.items.find((i) => i.id === compare.id)!} fresh={compare.fresh} gradient={draft.gradient} onCancel={() => setCompare(null)} onConfirm={() => { setItems(draft.items.map((i) => (i.id === compare.id ? { ...i, display: compare.fresh, snapshotAt: new Date().toISOString() } : i))); setCompare(null); setStatus('Updated. Save to publish the change.'); }} /> : null}
  </Screen></ThemeScope>;
}

/** Published snapshots never change on their own: this shows the difference and asks first. */
function UpdateFromSource({ item, fresh, gradient, onCancel, onConfirm }: { item: ShowcaseItem; fresh: ShowcaseDisplay; gradient: string; onCancel: () => void; onConfirm: () => void }) {
  return <Sheet visible title={`${item.display.title} has changed`} onClose={onCancel} onDone={onConfirm} doneLabel="Use the update">
    <Kicker>Update from source</Kicker><Hint>Friends keep seeing the version on the left until you confirm and save.</Hint>
    <SmallLabel>Showing now</SmallLabel><ShowcaseView showcase={{ id: 'now', title: 'Now', description: '', icon: 'sparkle', gradient, layout: 'cards', items: [{ id: 'a', display: item.display, note: item.note }] }} />
    <SmallLabel>After updating</SmallLabel><ShowcaseView showcase={{ id: 'next', title: 'After', description: '', icon: 'sparkle', gradient, layout: 'cards', items: [{ id: 'b', display: fresh, note: item.note }] }} />
    <MuseButton label="Keep as it is" onPress={onCancel} />
  </Sheet>;
}

/** ItemPicker.tsx: choose something from your own Muse and decide exactly which details friends may see. */
function ItemPicker({ bundle, loaded, taken, suggest, gradient, onAdd, onClose }: { bundle: SourceBundle; loaded: boolean; taken: Set<string>; suggest?: SourceKind[]; gradient: string; onAdd: (item: PickedItem) => void; onClose: () => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [kind, setKind] = useState<SourceKind>(suggest?.[0] ?? 'book'), [query, setQuery] = useState(''), [picked, setPicked] = useState<Candidate | null>(null);
  const [approved, setApproved] = useState<string[]>(defaultApproved(kind)), [note, setNote] = useState(''), [added, setAdded] = useState(0);
  const [victory, setVictory] = useState<VictoryDraft>({ title: '', subtitle: '', date: '', glyph: 'sparkle', money: false });
  const adapter = adapters[kind];
  const candidates = useMemo(() => adapter.candidates(bundle).filter((x) => !taken.has(`${kind}:${x.sourceId}`) && `${x.title} ${x.subtitle ?? ''} ${x.group}`.toLowerCase().includes(query.toLowerCase())).slice(0, 120), [adapter, bundle, taken, kind, query]);
  const display = kind === 'victory' ? (victory.title.trim() ? victoryDisplay(victory) : null) : picked ? adapter.display(bundle, picked.sourceId, approved) : null;
  const amountWarning = kind === 'victory' && victory.money && moneyAmountPattern.test(`${victory.title} ${victory.subtitle}`);
  const switchKind = (next: SourceKind) => { setKind(next); setPicked(null); setQuery(''); setApproved(defaultApproved(next)); };
  const add = () => { if (!display || amountWarning) return; onAdd({ kind, sourceId: kind === 'victory' ? null : picked!.sourceId, approved: kind === 'victory' ? ['title'] : approved, display, note: note.trim() }); setAdded((n) => n + 1); setPicked(null); setNote(''); setVictory({ title: '', subtitle: '', date: '', glyph: 'sparkle', money: false }); };
  const groups = [...new Set(candidates.map((x) => x.group))];
  return <Sheet visible size="tall" title="Choose a treasure" onClose={onClose}>
    <Kicker>{added ? `Add to your Showcase · ${added} added` : 'Add to your Showcase'}</Kicker>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Where from" contentContainerStyle={{ gap: 6 }}>{adapterOrder.map((k) => { const on = kind === k; return <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => switchKind(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? c.washSecondary : c.surfaceSubtle }}><Icon name={adapters[k].icon} size={16} color={on ? c.selectedText : c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.1, color: on ? c.selectedText : c.text }}>{adapters[k].label}</Text>{suggest?.includes(k) ? <View accessibilityLabel="Suggested" style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.pop ?? c.primary }} /> : null}</Pressable>; })}</ScrollView>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="info" size={14} color={c.muted} /><Text style={{ flex: 1, fontSize: 12.8, color: c.muted }}>{adapter.privacy}</Text></View>
    {kind === 'victory' ? <View style={{ gap: 12 }}>
      <LabeledInput label="Your victory" maxLength={120} value={victory.title} placeholder="Ran my first 5K" onChangeText={(v) => setVictory({ ...victory, title: v })} />
      <LabeledInput label="A little more (optional)" maxLength={140} value={victory.subtitle} placeholder="Slow, sweaty, glorious." onChangeText={(v) => setVictory({ ...victory, subtitle: v })} />
      <DateField label="When (optional)" value={victory.date || undefined} optional onChange={(d) => setVictory({ ...victory, date: d ?? '' })} />
      <View style={{ gap: 6 }}><SmallLabel>Icon</SmallLabel><IconPicker value={victory.glyph} onChange={(v) => setVictory({ ...victory, glyph: v || 'sparkle' })} /></View>
      <WebCheck label="This is a money milestone" checked={victory.money} onChange={(on) => setVictory({ ...victory, money: on })} />
      {victory.money ? <Hint tone={amountWarning ? 'error' : undefined}>{amountWarning ? 'Leave out amounts and account details. Say what happened, like “Paid off a credit card!”' : 'Money milestones are words only. Muse never links them to your Money records.'}</Hint> : null}
    </View> : <View style={{ gap: 12 }}>
      <TextInput accessibilityLabel={`Search ${adapter.label.toLowerCase()}`} value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor={c.muted} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 15 }} />
      {!loaded && !['tarot-card', 'dream-symbol'].includes(kind) ? <SmallLabel>Gathering your things…</SmallLabel>
        : candidates.length === 0 ? <Hint>{query ? 'Nothing matches that search.' : `You don’t have any ${adapter.label.toLowerCase()} yet. Add some in their own module, then come back.`}</Hint>
        : groups.map((group) => <View key={group} style={{ gap: 6 }}><SmallLabel>{group}</SmallLabel>{candidates.filter((x) => x.group === group).map((x) => { const on = picked?.sourceId === x.sourceId; return <Pressable key={x.sourceId} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { setPicked(x); setApproved(defaultApproved(kind)); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? c.washSecondary : c.surfaceSubtle }}>
          {x.image ? <Image source={{ uri: x.image }} style={{ width: 36, height: 50, borderRadius: 6 }} /> : <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceControl }}><Icon name={x.glyph || adapter.icon} size={22} prismatic /></View>}
          <View style={{ flex: 1, minWidth: 0 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.6, color: c.text }}>{x.title}</Text>{x.subtitle ? <Text style={{ fontSize: 11.8, color: c.muted }}>{x.subtitle}</Text> : null}</View>
        </Pressable>; })}</View>)}
    </View>}
    <View accessibilityLabel="What friends will see" style={{ gap: 12 }}>
      {kind !== 'victory' && picked ? <View style={{ gap: 6 }}><SmallLabel>Share these details</SmallLabel>{adapter.fields.map((f) => <WebCheck key={f.id} label={f.label} checked={approved.includes(f.id)} disabled={f.locked} onChange={(on) => setApproved((list) => (on ? [...list, f.id] : list.filter((x) => x !== f.id)))} />)}</View> : null}
      {picked || kind === 'victory' ? <LabeledInput label="Your caption (optional)" maxLength={280} value={note} placeholder="Why it belongs here" onChangeText={setNote} /> : null}
      {display ? <><SmallLabel>Friends will see</SmallLabel><ShowcaseView showcase={{ id: 'picker-preview', title: 'Preview', description: '', icon: adapter.icon, gradient, layout: 'cards', items: [{ id: 'preview', display, note }] }} /></> : <Hint>{kind === 'victory' ? 'Write your victory to see it here.' : 'Choose something to see how it will look.'}</Hint>}
      <IconLabelButton primary icon="plus" label="Add to Showcase" disabled={!display || amountWarning} onPress={add} />
    </View>
  </Sheet>;
}
