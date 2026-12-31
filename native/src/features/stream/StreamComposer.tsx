import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { audienceOptions, BODY_MAX, decorations, primaryReactionFor, primaryShortcutCount, reactions, shortcutById, shortcuts, type StreamAudience, type StreamCategory, type StreamPost, type StreamSourceKind } from '@/lib/stream/model';
import { defaultApprovedFor, fieldsFor, moodTone, sensitiveKinds, streamAdapters, type StreamCandidate } from '@/lib/stream/adapters';
import { moneyAmountPattern } from '@/lib/profile/adapters';
import { friendlyError, publishPost } from '@/lib/stream/persistence';
import { deleteTag, readTags, saveTag, setPostTag, snapshotOf, tagIcons, TAG_NAME_MAX, type StreamTag, type StreamTagSnapshot } from '@/lib/stream/tags';
import type { Paint } from '@/lib/planner-customization';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { MuseSegmented } from '@native/components/MuseSegmented';
import { EdgeTop, MuseButton, mixColor } from '@native/components/MusePrimitives';
import { TextButton, WebCheck } from '@native/components/WebControls';
import { tap } from '@native/components/Controls';
import { SolidChip } from '@native/features/mindspace/MindspaceArchive';
import { PaintPicker } from '@native/features/futurelog/marks';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useStreamEnv, useStreamSources } from './env';
import { FriendPicker, StreamPostCard, TagChip, streamInput } from './StreamPostCard';

export type ShareSource = { kind: StreamSourceKind; id: string; category?: StreamCategory };
type Tone = 'auto' | 'react' | 'love' | 'joy';
/** Native homes for each shortcut's `home` (lib/stream/model.ts names the web paths). */
const homeRoutes: Partial<Record<StreamCategory, string>> = { reading: '/books', watching: '/books', listening: '/books', feeling: '/mood', dreaming: '/dreams', celebrating: '/envision?view=aspirations', tarot: '/tarot', 'side-quests': '/side-quests', rituals: '/rituals', fortunes: '/fortunes', astrology: '/observatory' };

/** .muse-panel with Muse's gradient edge (the composer's frame). */
export function StreamPanel({ children, label }: { children: React.ReactNode; label: string }) {
  const { theme } = useTheme(), [w, setW] = useState(0);
  return <View accessibilityLabel={label} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ borderRadius: 20, overflow: 'hidden' }}>
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
    <View style={{ margin: 1, borderRadius: 19, backgroundColor: theme.c.surface, padding: 16, gap: 14 }}>{w ? <EdgeTop width={w - 2} radius={19} /> : null}{children}</View>
  </View>;
}
/** .muse-stream-group: a labelled block under a divider; the label is tinted by the group's chart colour. */
function Group({ label, ink, children }: { label: string; ink: string; children: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.divider }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.88, letterSpacing: 1.3, textTransform: 'uppercase', color: mixColor(ink, 0.75, c.text) }}>{label}</Text>{children}</View>;
}

/**
 * components/stream/StreamComposer.tsx: "[Name] is…", a classic status or a moment from a real saved record. Nothing
 * is shared until the author has chosen the details, the audience (Only me to start), previewed the exact card and
 * pressed Publish.
 */
export function StreamComposer({ initial, onPublished, onCancel }: { initial?: ShareSource; onPublished: (post: StreamPost) => void; onCancel?: () => void }) {
  const { client, me, friends } = useStreamEnv(), { bundle, loaded } = useStreamSources(), { theme } = useTheme(), c = theme.c, router = useRouter();
  const firstCategory = initial?.category ?? shortcuts.find((s) => initial && s.kinds.includes(initial.kind))?.id ?? null;
  const [step, setStep] = useState<'write' | 'preview'>('write'), [id, setId] = useState(() => crypto.randomUUID());
  const [body, setBody] = useState(''), [decoration, setDecoration] = useState<string | null>(null), [customTag, setCustomTag] = useState<StreamTagSnapshot | null>(null);
  const [category, setCategory] = useState<StreamCategory | null>(firstCategory), [more, setMore] = useState(!!firstCategory && shortcuts.findIndex((s) => s.id === firstCategory) >= primaryShortcutCount);
  const [source, setSource] = useState<{ kind: StreamSourceKind; id: string } | null>(initial ? { kind: initial.kind, id: initial.id } : null);
  const [approved, setApproved] = useState<string[] | null>(null), [texts, setTexts] = useState<Record<string, string>>({});
  const [tone, setTone] = useState<Tone>('auto'), [spoiler, setSpoiler] = useState(false);
  const [audience, setAudience] = useState<StreamAudience>('private'), [members, setMembers] = useState<string[]>([]), [comments, setComments] = useState(true);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const shortcut = shortcutById(category);
  const chosen = source && loaded ? approved ?? defaultApprovedFor(source.kind, bundle, source.id) : [];
  const adapter = source ? streamAdapters[source.kind] : null;
  const display = source && adapter && loaded ? adapter.display(bundle, source.id, chosen, texts) : null;
  const candidates = useMemo(() => (shortcut && loaded ? shortcut.kinds.flatMap((k) => streamAdapters[k].candidates(bundle).filter((x) => !shortcut.only || shortcut.only(x.group)).map((x) => ({ ...x, kind: k }))) : []), [shortcut, bundle, loaded]);
  const autoTone = source?.kind === 'mood' ? moodTone(bundle, source.id, chosen) : 'react';
  const primary = primaryReactionFor(category, source?.kind === 'mood' ? (tone === 'auto' ? autoTone : tone) : undefined);
  const amountWarning = (source?.kind === 'money-milestone' || category === 'money') && moneyAmountPattern.test(body);
  const problem = !source && !body.trim() ? 'Finish the sentence, or choose something to share.' : source && !display ? 'Choose at least one detail to share.'
    : audience === 'selected' && !members.length ? 'Choose at least one friend.' : amountWarning ? 'Keep amounts out of a money milestone. The milestone says it all.' : '';

  function pickShortcut(next: StreamCategory | null) { setCategory(next); setSource(null); setApproved(null); setTexts({}); setTone('auto'); setError(''); }
  function pickSource(x: StreamCandidate & { kind: StreamSourceKind }) { setSource({ kind: x.kind, id: x.sourceId }); setApproved(null); setTexts({}); setTone('auto'); }
  function reset() { setStep('write'); setId(crypto.randomUUID()); setBody(''); setDecoration(null); setCustomTag(null); pickShortcut(null); setSpoiler(false); setAudience('private'); setMembers([]); setComments(true); }
  async function publish() {
    if (problem || busy) return; setBusy(true); setError('');
    try {
      const post = await publishPost(client as never, { id, body, decoration: source ? null : decoration, category: source ? category : null, sourceKind: source?.kind ?? null, sourceId: source?.id ?? null, display: source ? display : null,
        spoiler, audience, members: audience === 'selected' ? members : [], primaryReaction: primary, commentsEnabled: comments });
      // A custom tag is set right after publishing (a snapshot on the post); a tag failure never unpublishes the post.
      let tagged = post; if (!source && customTag) { try { await setPostTag(client as never, post.id, customTag); tagged = { ...post, tag: customTag }; } catch { /* the post is live; the tag can be added by editing */ } }
      onPublished(tagged); reset();
    } catch (e) { setError(friendlyError(e, 'That didn’t publish. Nothing was shared; your words are still here.')); } finally { setBusy(false); }
  }
  const draft: StreamPost = { id, author: { id: me.publicId, username: me.username, displayName: me.displayName, avatarId: me.avatarId, creator: me.creator }, mine: true, kind: source ? 'activity' : 'status', body: body.trim(), decoration: source ? null : decoration, tag: source ? null : customTag,
    category: source ? category : null, sourceKind: source?.kind ?? null, display, sourceMissing: false, spoiler, createdAt: new Date().toISOString(), editedAt: null, audience,
    members: audience === 'selected' ? friends.filter((f) => members.includes(f.id)) : null, primaryReaction: primary, commentsEnabled: comments, reactionCount: 0, reacted: false, commentCount: 0 };
  const small = { fontSize: 12.8, color: c.muted };

  if (step === 'preview') return <StreamPanel label="Preview your post">
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.52, letterSpacing: 1.6, textTransform: 'uppercase', color: c.secondary }}>Preview · exactly what {audience === 'private' ? 'you' : 'your audience'} will see</Text>
    <StreamPostCard post={draft} preview />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><Icon name={audience === 'private' ? 'focus' : 'people'} size={14} color={c.muted} />
      <Text style={{ flex: 1, fontSize: 13.76, color: c.muted }}>{audience === 'private' ? 'Only you will see this. You can share it later.' : audience === 'friends' ? `Your ${friends.length} friend${friends.length === 1 ? '' : 's'} will see this.` : `Only ${draft.members?.map((m) => m.displayName).join(', ')} will see this.`} Friends can {reactions[primary].label} and {comments ? 'comment' : 'not comment'}.</Text></View>
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13, color: c.urgency }}>{error}</Text> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
      <MuseButton primary label={busy ? 'Publishing…' : audience === 'private' ? 'Save to Only me' : 'Publish'} disabled={busy || !!problem} onPress={publish} />
      <MuseButton label="Back to editing" disabled={busy} onPress={() => setStep('write')} />
      {onCancel ? <TextButton label="Cancel" disabled={busy} onPress={onCancel} /> : null}</View>
  </StreamPanel>;

  return <StreamPanel label="Write a status">
    <View style={{ gap: 14 }}>
      <View style={{ alignSelf: 'center' }}><MuseAvatar id={me.avatarId} size={44} decorative creator={me.creator} /></View>
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.editorialBoldItalic, fontStyle: 'italic', fontSize: 18.4, color: c.text }}>{me.displayName} is…</Text>
        <TextInput accessibilityLabel={`${me.displayName} is…`} multiline maxLength={BODY_MAX} value={body} onChangeText={setBody} placeholder={source ? 'Add your thoughts (optional)' : 'reading three books and finishing none.'} placeholderTextColor={c.muted}
          style={[streamInput(theme), { minHeight: 76, fontFamily: fonts.editorial, fontSize: 17.6 }]} />
      </View>
    </View>
    {!source ? <Group label="Mood" ink={c.chart3}><StreamTagPicker decoration={decoration} onDecoration={setDecoration} custom={customTag} onCustom={setCustomTag} /></Group> : null}

    <Group label="Share about" ink={c.chart2}><View accessibilityLabel="Share a moment from Muse" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {shortcuts.slice(0, more ? shortcuts.length : primaryShortcutCount).map((s) => { const on = category === s.id; return <Pressable key={s.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); pickShortcut(on ? null : s.id); }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38, paddingVertical: 6, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : mixColor(c.chart2, 0.3, c.border), backgroundColor: pressed ? c.washSecondary : c.surfaceSubtle, overflow: 'hidden' })}>
        {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
        <Icon name={s.icon} size={15} prismatic /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.12, color: on ? c.selectedText : c.text }}>{s.label}</Text></Pressable>; })}
      {!more ? <Pressable accessibilityRole="button" onPress={() => { tap(); setMore(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38, paddingVertical: 6, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.chart2, 0.3, c.border), backgroundColor: c.surfaceSubtle }}>
        <Icon name="more" size={15} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.12, color: c.text }}>More</Text></Pressable> : null}
    </View></Group>

    {shortcut && !source ? <View>
      {!loaded ? <Text style={small}>Opening your {shortcut.label.toLowerCase()}…</Text> : candidates.length === 0 ?
        <Text style={small}>Nothing to share here yet. Stream only shares things you have saved, so add one in <Text onPress={homeRoutes[shortcut.id] ? () => router.push(homeRoutes[shortcut.id] as never) : undefined} style={{ color: c.link, textDecorationLine: 'underline' }}>{shortcut.home.label}</Text> first.</Text> :
        <ScrollView nestedScrollEnabled style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 6 }} accessibilityLabel={`Choose from your ${shortcut.label.toLowerCase()}`}>
          {candidates.slice(0, 60).map((x) => <Pressable key={`${x.kind}:${x.sourceId}`} accessibilityRole="button" onPress={() => { tap(); pickSource(x); }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.washSecondary : 'transparent' })}>
            {x.image ? <Image source={{ uri: x.image }} style={{ width: 40, height: 52, borderRadius: 6 }} /> : <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.secondary, 0.14, c.surfaceSubtle) }}><Icon name={x.glyph || streamAdapters[x.kind].icon} size={16} color={c.text} /></View>}
            <View style={{ flex: 1, minWidth: 0 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 14.4, color: c.text }}>{x.title}</Text>{x.subtitle ? <Text style={{ fontSize: 12.16, color: c.muted }}>{x.subtitle}</Text> : null}</View>
          </Pressable>)}
        </ScrollView>}
    </View> : null}

    {source && adapter ? <View style={{ gap: 10, padding: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, borderRadius: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}><View style={{ flexDirection: 'row', gap: 6, flex: 1, minWidth: 200 }}><Icon name="info" size={13} color={c.muted} /><Text style={[small, { flex: 1 }]}>{adapter.privacy}</Text></View>
        <TextButton label="Choose something else" onPress={() => { setSource(null); setApproved(null); setTexts({}); }} /></View>
      {sensitiveKinds.includes(source.kind) ? <Text style={{ fontSize: 14, color: c.muted }}>This is personal, so nothing extra is ticked. Choose exactly what to share.</Text> : null}
      <Text style={small}>Share these details</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>{fieldsFor(source.kind, bundle, source.id).map((f) => <WebCheck key={f.id} label={f.label} checked={chosen.includes(f.id)} disabled={f.locked}
        onChange={(on) => { setApproved(on ? [...chosen, f.id] : chosen.filter((x) => x !== f.id)); if (on && f.id === 'episode-title') setSpoiler(true); }} />)}</View>
      {adapter.texts.map((t) => <View key={t.id} style={{ gap: 6 }}><Text style={small}>{t.label}</Text>
        <TextInput accessibilityLabel={t.label} multiline maxLength={t.max} value={texts[t.id] ?? ''} onChangeText={(v) => setTexts({ ...texts, [t.id]: v })} style={streamInput(theme)} />
        <Text style={{ fontSize: 12, color: c.muted }}>{t.hint}</Text>
        {t.seed && !texts[t.id] ? <TextButton label="Start from my reflection" onPress={() => setTexts({ ...texts, [t.id]: t.seed!(bundle, source.id).slice(0, t.max) })} /> : null}</View>)}
      {source.kind === 'mood' ? <View style={{ gap: 6 }}><Text style={small}>How friends respond</Text>
        <MuseSegmented label="Reaction tone" value={tone} onChange={setTone} options={[{ id: 'auto', label: `Match my mood (${reactions[autoTone].label})` }, { id: 'react', label: 'Neutral' }, { id: 'love', label: 'Send Love' }, { id: 'joy', label: 'Share Joy' }]} /></View> : null}
    </View> : null}

    <Group label="Who sees it" ink={c.chart6}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Who can see it" style={{ flexDirection: 'row', gap: 4, padding: 4, borderWidth: 1, borderColor: c.border, borderRadius: 14, backgroundColor: c.surfaceSubtle }}>
        {audienceOptions.map((a) => { const on = audience === a.id; return <Pressable key={a.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tap(); setAudience(a.id); }}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 44, paddingHorizontal: 6, borderRadius: 10, overflow: 'hidden', borderWidth: on ? 1 : 0, borderColor: mixColor(c.chart6, 0.5) }}>
          {on ? <LinearGradient colors={[mixColor(c.chart6, 0.26), mixColor(c.chart1, 0.18)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
          <Icon name={a.id === 'private' ? 'focus' : a.id === 'selected' ? 'favorite' : 'people'} size={14} color={on ? c.text : c.muted} fill="none" /><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flexShrink: 1, fontSize: 12.8, color: on ? c.text : c.muted }}>{a.label}</Text>{/* her Dec 10 ask: all three fit in one row, each as wide as its label */}</Pressable>; })}
      </View>
      <Text style={small}>{audienceOptions.find((a) => a.id === audience)?.detail}</Text>
    </Group>
    {audience === 'selected' ? <FriendPicker value={members} onChange={setMembers} /> : null}
    {problem && (body || source || category) ? <Text style={small}>{problem}</Text> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.divider }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>{source || category ? <WebCheck label="Contains spoilers" checked={spoiler} onChange={setSpoiler} /> : null}<WebCheck label="Allow comments" checked={comments} onChange={setComments} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{onCancel || body || source ? <TextButton label="Cancel" onPress={() => { reset(); onCancel?.(); }} /> : null}
        <MuseButton primary label="Preview" disabled={!!problem || (!loaded && !!source)} onPress={() => setStep('preview')} /></View>
    </View>
  </StreamPanel>;
}

/**
 * StreamTags.tsx StreamTagPicker: the five classic flourishes, then the person's own tags, then New tag / Manage.
 * Choosing one clears the other kind, so a post carries one tag.
 */
function StreamTagPicker({ decoration, onDecoration, custom, onCustom }: { decoration: string | null; onDecoration: (id: string | null) => void; custom: StreamTagSnapshot | null; onCustom: (t: StreamTagSnapshot | null) => void }) {
  const { client } = useStreamEnv(), { theme } = useTheme(), c = theme.c;
  const [tags, setTags] = useState<StreamTag[]>([]), [editing, setEditing] = useState<StreamTag | 'new' | null>(null), [error, setError] = useState('');
  useEffect(() => { let live = true; readTags(client as never).then((t) => { if (live) setTags(t); }, () => {}); return () => { live = false; }; }, [client]);
  const quiet = (label: string, icon: string, onPress: () => void, solid = false) => <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderStyle: solid ? 'solid' : 'dashed', borderColor: solid ? 'transparent' : c.border }}>
    <Icon name={icon} size={13} color={c.muted} /><Text style={{ fontSize: 13.12, color: c.muted }}>{label}</Text></Pressable>;
  const n = decorations.length;
  return <View style={{ gap: 10 }}>
    <View accessibilityLabel="Tag your status (optional)" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {decorations.map((d, i) => <SolidChip key={d.id} index={i} on={decoration === d.id} label={d.label} leading={<Text style={{ fontSize: 12.8 }}>{d.emoji}</Text>} onPress={() => { onCustom(null); onDecoration(decoration === d.id ? null : d.id); }} />)}
      {tags.map((t, i) => <TagChip key={t.id} index={n + i} tag={snapshotOf(t)} pressed={custom?.id === t.id} onPress={() => { onDecoration(null); onCustom(custom?.id === t.id ? null : snapshotOf(t)); }} />)}
      {/* .muse-chip-row>* also paints these as solid tags (next position in the rotation). */}
      <SolidChip index={n + tags.length} on={false} label={editing ? 'Close' : 'New tag'} leading={<Icon name="plus" size={13} color={c.text} />} onPress={() => setEditing(editing ? null : 'new')} />
      {tags.length > 0 && !editing ? quiet('Manage', 'gear', () => setEditing(tags[0]!), true) : null}
    </View>
    {editing ? <TagEditor key={editing === 'new' ? 'new' : editing.id} tags={tags} tag={editing === 'new' ? null : editing} onPick={setEditing} error={error}
      onSave={async (d) => { setError(''); try { const saved = await saveTag(client as never, d); setTags((list) => [...list.filter((x) => x.id !== saved.id), saved].sort((a, b) => a.position - b.position)); setEditing(null); if (custom?.id === saved.id) onCustom(snapshotOf(saved)); } catch (e) { setError(e instanceof Error ? e.message : 'That tag didn’t save.'); } }}
      onDelete={async (t) => { setError(''); try { await deleteTag(client as never, t.id); setTags((list) => list.filter((x) => x.id !== t.id)); if (custom?.id === t.id) onCustom(null); setEditing(null); } catch (e) { setError(e instanceof Error ? e.message : 'That tag wasn’t deleted.'); } }}
      onClose={() => setEditing(null)} /> : null}
  </View>;
}

function TagEditor({ tags, tag, onPick, onSave, onDelete, onClose, error }: { tags: StreamTag[]; tag: StreamTag | null; onPick: (t: StreamTag | 'new') => void; onSave: (t: Omit<StreamTag, 'revision'> & { revision?: number }) => void; onDelete: (t: StreamTag) => void; onClose: () => void; error: string }) {
  const { theme } = useTheme(), c = theme.c;
  const [name, setName] = useState(tag?.name ?? ''), [icon, setIcon] = useState<string | null>(tag?.icon ?? '✨'), [paint, setPaint] = useState<Paint | null>(tag?.paint ?? null), [confirm, setConfirm] = useState(false);
  const iconBox = (on: boolean) => ({ minWidth: 34, height: 34, paddingHorizontal: 6, borderRadius: 10, borderWidth: on ? 2 : 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: c.surfaceControl, alignItems: 'center' as const, justifyContent: 'center' as const });
  return <View style={{ gap: 12, padding: 14, borderWidth: 1, borderColor: c.border, borderRadius: 18, backgroundColor: c.surfaceSubtle }}>
    {tags.length > 0 ? <View accessibilityLabel="Choose a tag to edit" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tags.map((t, i) => <TagChip key={t.id} index={i} tag={snapshotOf(t)} pressed={tag?.id === t.id} onPress={() => onPick(t)} />)}
      <SolidChip index={tags.length} on={!tag} label="＋ New" onPress={() => onPick('new')} /></View> : null}
    <View style={{ flexDirection: 'row' }}><TagChip tag={{ name: name.trim() || 'Your tag', ...(icon ? { icon } : {}), ...(paint ? { paint } : {}) }} /></View>
    <View style={{ gap: 5 }}><Text style={{ fontSize: 14.08, color: c.text }}>Name</Text>
      <TextInput accessibilityLabel="Name" value={name} maxLength={TAG_NAME_MAX} placeholder="Main character energy" placeholderTextColor={c.muted} onChangeText={setName} style={streamInput(theme)} /></View>
    <View style={{ gap: 6 }}><Text style={{ fontSize: 14.08, color: c.text }}>Icon</Text>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: !icon }} onPress={() => setIcon(null)} style={iconBox(!icon)}><Text style={{ fontSize: 12.16, color: c.muted }}>None</Text></Pressable>
        {tagIcons.map((i) => <Pressable key={i} accessibilityRole="radio" accessibilityLabel={i} accessibilityState={{ checked: icon === i }} onPress={() => setIcon(i)} style={iconBox(icon === i)}><Text style={{ fontSize: 16 }}>{i}</Text></Pressable>)}
      </View></View>
    {/* MusePaintPicker allowDefault: "No color" first, then the theme and custom paints. */}
    <PaintPicker label="Border" value={paint ?? { kind: 'solid', color: 'primary' }} onChange={(p) => setPaint(p)} />
    <View style={{ flexDirection: 'row' }}><SolidChip index={0} on={!paint} label="No color" onPress={() => setPaint(null)} /></View>
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13, color: c.urgency }}>{error}</Text> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <MuseButton primary label={tag ? 'Save tag' : 'Create tag'} disabled={!name.trim()} onPress={() => onSave({ id: tag?.id ?? crypto.randomUUID(), name, icon, paint, position: tag?.position ?? tags.length, revision: tag?.revision })} />
      <MuseButton label="Cancel" onPress={onClose} />
      {tag ? confirm ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Text style={{ fontSize: 13.44, color: c.text }}>Delete “{tag.name}”? Posts that used it keep it.</Text>
        <MuseButton label="Delete" onPress={() => onDelete(tag)} /><MuseButton label="Keep" onPress={() => setConfirm(false)} /></View>
        : <MuseButton label="Delete…" onPress={() => setConfirm(true)} /> : null}
    </View>
  </View>;
}
