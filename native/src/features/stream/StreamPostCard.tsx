import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { activityVerb, audienceOptions, BODY_MAX, cardTone, COMMENT_MAX, decorationById, decorations, relativeTime, reactions, reportReasons, shortcutById, type ReactionId, type StreamAudience, type StreamComment, type StreamPost } from '@/lib/stream/model';
import { addComment, deleteComment, deletePost, editComment, editPost, friendlyError, reactTo, readComments, reportPost } from '@/lib/stream/persistence';
import type { StreamTagSnapshot } from '@/lib/stream/tags';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { CssGradient } from '@native/components/CssGradient';
import { MuseSegmented } from '@native/components/MuseSegmented';
import { MuseButton, mixColor, TOUCH } from '@native/components/MusePrimitives';
import { TextButton, WebCheck } from '@native/components/WebControls';
import { tap } from '@native/components/Controls';
import { SolidChip, solidTag } from '@native/features/mindspace/MindspaceArchive';
import { ShowcaseItemCard } from '@native/features/profile/ShowcaseItem';
import { useJournalMotion } from '@native/features/journal/motion';
import { useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { useStreamEnv } from './env';

type Theme = ReturnType<typeof useTheme>['theme'];
const GOLD = '#f5b52e';
export const streamInput = (theme: Theme) => ({ minHeight: TOUCH, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.c.border, borderRadius: 10, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontFamily: fonts.ui, fontSize: 16, textAlignVertical: 'top' as const });
/** .muse-stream-count: a small pop-tinted pill (the bell's is solid pop). */
export function StreamCount({ n, solid }: { n: number; solid?: boolean }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: solid ? c.pop : mixColor(c.pop, 0.22) }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.2, color: solid ? c.onAccent : c.text }}>{n}</Text></View>;
}

/** StreamTags.tsx TagChip: the person's icon and name, with a solid or painted border. */
export function TagChip({ tag, pressed, onPress, index = 0 }: { tag: StreamTagSnapshot; pressed?: boolean; onPress?: () => void; index?: number }) {
  const { theme } = useTheme(), c = theme.c, paint = tag.paint;
  const inner = <>{tag.icon ? <Text style={{ fontSize: 13.44 }}>{tag.icon}</Text> : null}<Text style={{ fontSize: 13.44, color: c.text }}>{tag.name}</Text></>;
  const box = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999 };
  const body = paint ? <View style={{ borderRadius: 999, padding: 1.5, overflow: 'hidden', alignSelf: 'flex-start' }}>
    {paint.kind === 'gradient' ? <LinearGradient colors={paint.gradient.colors.map((x) => accentColor(theme, x)) as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      : <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: accentColor(theme, paint.color) }} />}
    <View style={[box, { backgroundColor: mixColor(c.background, 0.88, mixColor(c.text, 0.04)) }]}>{inner}</View></View>
    : <View style={[box, { borderWidth: 1, alignSelf: 'flex-start', ...solidTag(theme, [c.primary, c.secondary, c.pop, c.warm ?? c.chart4, c.chart6][index % 5]!) }]}>{inner}</View>;
  if (!onPress) return body;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!pressed }} accessibilityLabel={tag.name} onPress={() => { tap(); onPress(); }}
    style={pressed ? { borderRadius: 999, shadowColor: c.selectedBorder, shadowOpacity: 1, shadowRadius: 0, borderWidth: 2, borderColor: c.selectedBorder, margin: -2 } : undefined}>{body}</Pressable>;
}

/** The words of a post, behind a deliberate reveal when the author marked spoilers (diagonal stripes, "Reveal spoiler"). */
function Spoiler({ active, children }: { active: boolean; children: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c, [shown, setShown] = useState(false);
  if (!active || shown) return <>{children}</>;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, overflow: 'hidden' }}>
    <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%"><Defs><Pattern id="spoil" width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><Rect width={8} height={16} fill={mixColor(c.text, 0.07)} /></Pattern></Defs><Rect width="100%" height="100%" fill="url(#spoil)" /></Svg>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>Spoilers inside.</Text>
    <MuseButton onPress={() => setShown(true)} accessibilityLabel="Reveal spoiler"><Icon name="sparkle" size={14} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: c.text }}>Reveal spoiler</Text></MuseButton>
  </View>;
}

/** StreamReaction.tsx: the post's one primary reaction; the emoji pops once after the database confirms it (motion allowed). */
function StreamReaction({ kind, count, reacted, onToggle }: { kind: ReactionId; count: number; reacted: boolean; onToggle: (on: boolean) => Promise<boolean> }) {
  const { theme } = useTheme(), c = theme.c, meta = reactions[kind], motion = useJournalMotion(), [busy, setBusy] = useState(false), pop = useRef(new Animated.Value(0)).current;
  async function toggle() {
    if (busy) return; setBusy(true); const next = !reacted, ok = await onToggle(next); setBusy(false);
    if (ok && next && motion) { pop.setValue(0); Animated.timing(pop, { toValue: 1, duration: kind === 'cheer' ? 600 : 450, easing: Easing.bezier(0.3, 1.6, 0.5, 1), useNativeDriver: true }).start(); }
  }
  const scale = pop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.45, 1] });
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: reacted, disabled: busy }} accessibilityLabel={`${reacted ? meta.given : meta.label}${count ? `, ${count}` : ''}`} disabled={busy} onPress={() => { tap(); void toggle(); }}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: TOUCH, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: reacted ? c.selectedBorder : c.border, overflow: 'hidden', backgroundColor: pressed ? c.washSecondary : 'transparent' })}>
    {reacted && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
    <Animated.Text style={{ fontSize: 16.8, lineHeight: 18, transform: [{ scale }] }}>{meta.emoji}</Animated.Text>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.44, color: reacted ? c.selectedText : c.text }}>{reacted ? meta.given : meta.label}</Text>
    {count > 0 ? <StreamCount n={count} /> : null}
  </Pressable>;
}

/** The ⋯ menu. On phones Production pins `.muse-stream-menu` across the bottom (12px from each side, above the tab bar). */
function PostMenu({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c, insets = useSafeAreaInsets();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close post options">
      <Pressable onPress={() => {}} accessibilityRole="menu" accessibilityLabel="Post options" style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 84, gap: 2, padding: 6, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.45 : 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 10 } }}>{children}</Pressable>
    </Pressable>
  </Modal>;
}
function MenuItem({ icon, label, onPress, disabled }: { icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  const { theme } = useTheme(), c = theme.c;
  return <Pressable accessibilityRole="menuitem" disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: pressed ? c.washSecondary : 'transparent', opacity: disabled ? 0.5 : 1 })}>
    <Icon name={icon} size={14} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.44, color: c.text }}>{label}</Text></Pressable>;
}

/**
 * components/stream/StreamPostCard.tsx: one card for every post, presented for its context: literary (reading,
 * watching), mystical (dreams and Whimsy), celebratory (milestones), feeling (moods) or the classic status.
 * `preview` renders the exact card friends will see, without actions.
 */
export function StreamPostCard({ post, onChange, onRemove, preview = false }: { post: StreamPost; onChange?: (next: StreamPost) => void; onRemove?: (id: string) => void; preview?: boolean }) {
  const { client } = useStreamEnv(), { theme } = useTheme(), c = theme.c, router = useRouter();
  const [commentsOpen, setCommentsOpen] = useState(false), [commentCount, setCommentCount] = useState(post.commentCount);
  const [menu, setMenu] = useState(false), [editing, setEditing] = useState(false), [confirmDelete, setConfirmDelete] = useState(false);
  const [reporting, setReporting] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { setCommentCount(post.commentCount); }, [post.commentCount]);
  const tone = cardTone(post), decoration = decorationById(post.decoration), display = post.display, shortcut = shortcutById(post.category);
  const openProfile = () => { setMenu(false); router.push(`/people/${post.author.username}` as never); };
  async function react(on: boolean) { try { const next = await reactTo(client as never, post.id, on); onChange?.(next); return true; } catch (e) { setError(friendlyError(e, 'That reaction didn’t land. Try again.')); return false; } }
  async function patch(changes: Partial<{ body: string; decoration: string | null; spoiler: boolean; audience: StreamAudience; members: string[] | null; commentsEnabled: boolean }>, message: string) {
    setBusy(true); setError(''); setNotice('');
    try { const next = await editPost(client as never, post.id, { body: post.body, decoration: post.decoration, spoiler: post.spoiler, ...changes }); onChange?.(next); setNotice(message); setEditing(false); setMenu(false); }
    catch (e) { setError(friendlyError(e, 'That change didn’t save.')); } finally { setBusy(false); }
  }
  async function remove() { setBusy(true); setError(''); try { await deletePost(client as never, post.id); setMenu(false); onRemove?.(post.id); } catch (e) { setError(friendlyError(e, 'That post couldn’t be deleted.')); setBusy(false); } }
  async function report(reason: string) { try { await reportPost(client as never, post.id, reason); setNotice('Thanks for telling us. The Muse team will take a look.'); } catch (e) { setError(friendlyError(e, 'That report didn’t send.')); } setReporting(false); setMenu(false); }

  const name = <Text style={{ fontFamily: fonts.uiBold, fontSize: 16, color: c.text }}>{post.author.displayName}</Text>;
  const em = (t: string) => <Text style={{ fontFamily: fonts.editorialItalic, fontStyle: 'italic', fontSize: 16, color: c.text }}>{t}</Text>;
  const headline = post.kind === 'status' ? <>{name} is…</> : <>{name} {activityVerb(post.category, display)} {em(display ? display.title : 'something')}</>;
  const avatar = <MuseAvatar id={post.author.avatarId} size={44} decorative creator={post.author.creator} />;
  const surface = <>
    {tone === 'mystical' ? <><CssGradient css={`radial-gradient(120% 90% at 100% 0%,${mixColor(c.secondary, 0.16)},transparent 60%)`} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      {[[12, 20, 1.4], [78, 14, 1.2], [90, 70, 1], [30, 85, 1.2]].map(([x, y, s], i) => <View key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: s! * 2, height: s! * 2, borderRadius: s!, backgroundColor: c.text, opacity: 0.55 }} />)}</> : null}
    {tone === 'feeling' ? <CssGradient css={`radial-gradient(110% 80% at 0% 100%,${mixColor(c.pop, 0.12)},transparent 60%)`} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
    {tone === 'celebratory' ? <LinearGradient colors={['#fff4c2', GOLD, '#ff8fb1', GOLD, '#fff4c2']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, height: 3 }} /> : null}
  </>;

  return <View accessibilityLabel={preview ? `${post.mine ? 'You' : post.author.displayName} preview` : undefined}
    style={{ gap: 12, padding: 16, borderRadius: 20, borderWidth: 1, overflow: 'hidden', backgroundColor: c.surface,
      borderColor: tone === 'celebratory' ? mixColor(GOLD, 0.55, c.border) : c.border,
      ...(tone === 'literary' ? { borderLeftWidth: 4, borderLeftColor: c.warm ?? c.pop } : null),
      ...(tone === 'celebratory' ? { shadowColor: GOLD, shadowOpacity: 0.5, shadowRadius: 15, shadowOffset: { width: 0, height: 10 } } : null) }}>
    {surface}
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      {post.mine || preview ? avatar : <Pressable accessibilityRole="link" accessibilityLabel={`${post.author.displayName}’s profile`} onPress={openProfile}>{avatar}</Pressable>}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.ui, fontSize: 16, lineHeight: 21.6, color: c.text }}>{headline}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, marginTop: 3 }}>
          {!post.mine ? <Text onPress={preview ? undefined : openProfile} style={{ fontSize: 12.16, color: c.muted, textDecorationLine: 'underline' }}>@{post.author.username}</Text> : null}
          <Text style={{ fontSize: 12.16, color: c.muted }}>{relativeTime(post.createdAt)}</Text>
          {post.editedAt ? <Text style={{ fontSize: 12.16, color: c.muted }}>edited</Text> : null}
          {post.mine && post.audience ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name={post.audience === 'private' ? 'focus' : 'people'} size={12} color={post.audience === 'private' ? c.text : c.muted} />
            <Text style={{ fontSize: 12.16, color: post.audience === 'private' ? c.text : c.muted }}>{audienceOptions.find((a) => a.id === post.audience)?.label}{post.audience === 'selected' && post.members ? ` · ${post.members.length}` : ''}</Text></View> : null}
          {shortcut ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name={shortcut.icon} size={12} color={c.muted} /><Text style={{ fontSize: 12.16, color: c.muted }}>{shortcut.label}</Text></View> : null}
        </View>
      </View>
      {!preview ? <Pressable accessibilityRole="button" accessibilityLabel="Post options" accessibilityState={{ expanded: menu }} hitSlop={6} onPress={() => { tap(); setMenu(true); setConfirmDelete(false); setReporting(false); }}
        style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: menu ? c.selectedBorder : c.border, backgroundColor: pressed ? c.washSecondary : c.surfaceSubtle, alignItems: 'center', justifyContent: 'center' })}>
        <Icon name="more" size={18} color={c.text} strokeWidth={2.4} /></Pressable> : null}
    </View>

    {editing ? <EditPost post={post} busy={busy} onCancel={() => setEditing(false)} onSave={(changes) => patch(changes, 'Saved.')} /> : <>
      {decoration ? <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: mixColor(c.pop, 0.45) }}>
        <Text style={{ fontSize: 11.84 }}>{decoration.emoji}</Text><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.84, color: c.text }}>{decoration.label}</Text></View> : null}
      {post.tag ? <TagChip tag={post.tag} /> : null}
      {post.sourceMissing && post.mine ? <Text style={{ fontSize: 14, color: c.muted }}>The record this post shared was removed, so friends no longer see it. You can delete the post.</Text> : null}
      {post.kind === 'status' ? <Spoiler active={post.spoiler}><Text style={{ fontFamily: fonts.editorial, fontSize: 19.2, lineHeight: 26.9, color: c.text }}>{post.body}</Text></Spoiler> : <>
        {display ? <View style={{ gap: 10 }}>
          <ShowcaseItemCard item={{ id: post.id, display: { ...display, ...(post.spoiler ? { progress: undefined } : {}) } }} variant={display.image ? 'feature' : 'card'} paint={{ gradient: `linear-gradient(135deg,${c.primary},${c.secondary})`, glow: c.secondary }} />
          {display.excerpt ? <Spoiler active={post.spoiler}><View style={{ paddingVertical: 6, paddingHorizontal: 14, borderLeftWidth: 3, borderLeftColor: c.secondary }}><Text style={{ fontFamily: fonts.editorialItalic, fontStyle: 'italic', fontSize: 16, lineHeight: 22, color: c.text }}>{display.excerpt}</Text></View></Spoiler> : null}
        </View> : null}
        {post.body ? <Spoiler active={post.spoiler}><Text style={{ fontFamily: tone === 'literary' ? fonts.editorial : fonts.ui, fontSize: tone === 'literary' ? 16.8 : 16, lineHeight: 24.8, color: c.text }}>{post.body}</Text></Spoiler> : null}
      </>}
    </>}

    {!preview && !editing ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.divider }}>
      <StreamReaction kind={post.primaryReaction} count={post.reactionCount} reacted={post.reacted} onToggle={react} />
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: commentsOpen }} onPress={() => { tap(); setCommentsOpen((v) => !v); }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: TOUCH, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.washSecondary : 'transparent' })}>
        <Icon name="notes" size={16} color={c.text} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.44, color: c.text }}>{post.commentsEnabled || commentCount ? 'Comment' : 'Comments off'}</Text>{commentCount > 0 ? <StreamCount n={commentCount} /> : null}
      </Pressable>
    </View> : null}
    {commentsOpen && !preview ? <StreamComments postId={post.id} enabled={post.commentsEnabled} isAuthor={post.mine} onCount={setCommentCount} /> : null}
    {error || notice ? <Text accessibilityRole={error ? 'alert' : undefined} style={{ fontSize: 13, color: error ? c.urgency : c.muted }}>{error || notice}</Text> : null}

    {!preview ? <PostMenu visible={menu} onClose={() => setMenu(false)}>
      {post.mine ? <>
        <MenuItem icon="edit" label="Edit post" onPress={() => { setEditing(true); setMenu(false); }} />
        <MenuItem icon="notes" disabled={busy} label={post.commentsEnabled ? 'Turn comments off' : 'Turn comments on'} onPress={() => patch({ commentsEnabled: !post.commentsEnabled }, post.commentsEnabled ? 'Comments are off for this post.' : 'Comments are on again.')} />
        {post.audience !== 'private' ? <MenuItem icon="focus" disabled={busy} label="Unpublish to Only me" onPress={() => patch({ audience: 'private' }, 'Unpublished. Only you can see it now.')} /> : null}
        {confirmDelete ? <View style={{ gap: 4, padding: 6 }}><Text style={{ fontSize: 12.8, color: c.muted }}>Delete this post? Its reactions and comments go too. {post.kind === 'activity' ? 'The record it came from stays safe in Muse.' : ''}</Text>
          <MuseButton label="Delete post" disabled={busy} onPress={remove} /><TextButton label="Keep it" onPress={() => setConfirmDelete(false)} /></View>
          : <MenuItem icon="trash" label="Delete…" onPress={() => setConfirmDelete(true)} />}
      </> : <>
        <MenuItem icon="people" label="View profile" onPress={openProfile} />
        {reporting ? <View style={{ gap: 4, padding: 6 }}><Text style={{ fontSize: 12.8, color: c.muted }}>What’s wrong with this post?</Text>{reportReasons.map((r) => <MenuItem key={r.id} icon="info" label={r.label} onPress={() => report(r.id)} />)}<TextButton label="Cancel" onPress={() => setReporting(false)} /></View>
          : <MenuItem icon="info" label="Report…" onPress={() => setReporting(true)} />}
        <MenuItem icon="close" label="Block or remove in Friends" onPress={() => { setMenu(false); router.push('/friends' as never); }} />
      </>}
    </PostMenu> : null}
  </View>;
}

/** StreamPostCard.tsx EditPost: words, flourish (statuses), audience, spoilers and comments; the shared snapshot never changes. */
function EditPost({ post, busy, onCancel, onSave }: { post: StreamPost; busy: boolean; onCancel: () => void; onSave: (c: { body: string; decoration: string | null; spoiler: boolean; audience: StreamAudience; members: string[] | null; commentsEnabled: boolean }) => void }) {
  const { theme } = useTheme(), c = theme.c;
  const [body, setBody] = useState(post.body), [decoration, setDecoration] = useState(post.decoration), [spoiler, setSpoiler] = useState(post.spoiler);
  const [audience, setAudience] = useState<StreamAudience>(post.audience ?? 'private'), [members, setMembers] = useState<string[]>((post.members ?? []).map((m) => m.id)), [comments, setComments] = useState(post.commentsEnabled);
  const invalid = (post.kind === 'status' && !body.trim()) || (audience === 'selected' && !members.length);
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 6 }}><Text style={{ fontSize: 12.8, color: c.muted }}>{post.kind === 'status' ? `${post.author.displayName} is…` : 'Your words'}</Text>
      <TextInput accessibilityLabel={post.kind === 'status' ? `${post.author.displayName} is…` : 'Your words'} multiline maxLength={BODY_MAX} value={body} onChangeText={setBody} style={[streamInput(theme), { minHeight: 76 }]} placeholderTextColor={c.muted} /></View>
    {post.kind === 'status' ? <View accessibilityLabel="Flourish" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{decorations.map((d, i) => <SolidChip key={d.id} index={i} on={decoration === d.id} label={d.label} leading={<Text style={{ fontSize: 12.8 }}>{d.emoji}</Text>} onPress={() => setDecoration(decoration === d.id ? null : d.id)} />)}</View> : null}
    <MuseSegmented label="Who can see it" value={audience} options={audienceOptions.map((a) => ({ id: a.id, label: a.label }))} onChange={setAudience} fill />
    {audience === 'selected' ? <FriendPicker value={members} onChange={setMembers} /> : null}
    <WebCheck label="Contains spoilers" checked={spoiler} onChange={setSpoiler} />
    <WebCheck label="Allow comments" checked={comments} onChange={setComments} />
    <Text style={{ fontSize: 12.8, color: c.muted }}>The shared snapshot stays exactly as you published it.</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
      <MuseButton primary label={busy ? 'Saving…' : 'Save changes'} disabled={busy || invalid} onPress={() => { if (!invalid) onSave({ body, decoration, spoiler, audience, members: audience === 'selected' ? members : null, commentsEnabled: comments }); }} />
      <TextButton label="Cancel" onPress={onCancel} /></View>
  </View>;
}

/** FriendPicker.tsx: an explicit list of current friends for a Selected friends audience (pills with avatar, name and @handle). */
export function FriendPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { friends } = useStreamEnv(), { theme } = useTheme(), c = theme.c, router = useRouter();
  if (!friends.length) return <Text style={{ fontSize: 12.8, color: c.muted }}>You don’t have friends in Muse yet. <Text onPress={() => router.push('/friends' as never)} style={{ color: c.link, textDecorationLine: 'underline' }}>Find people</Text></Text>;
  return <View style={{ gap: 6 }}><Text style={{ fontSize: 12.8, color: c.muted }}>Choose friends ({value.length} selected)</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{friends.map((f) => { const on = value.includes(f.id); return <Pressable key={f.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={f.displayName} onPress={() => { tap(); onChange(on ? value.filter((x) => x !== f.id) : [...value, f.id]); }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingLeft: 4, paddingRight: 10, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, overflow: 'hidden' }}>
      {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
      <MuseAvatar id={f.avatarId} size={28} decorative creator={f.creator} />
      <View><Text style={{ fontSize: 13.12, color: c.text }}>{f.displayName}</Text><Text style={{ fontSize: 11.2, color: c.muted }}>@{f.username}</Text></View>
    </Pressable>; })}</View></View>;
}

/** StreamComments.tsx: simple chronological comments (no threads). Authors of a post can remove any comment on it. */
function StreamComments({ postId, enabled, isAuthor, onCount }: { postId: string; enabled: boolean; isAuthor: boolean; onCount: (n: number) => void }) {
  const { client } = useStreamEnv(), { theme } = useTheme(), c = theme.c, router = useRouter();
  const [list, setList] = useState<StreamComment[] | null>(null), [draft, setDraft] = useState(''), [pendingId, setPendingId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null), [reporting, setReporting] = useState<string | null>(null), [notice, setNotice] = useState('');
  useEffect(() => { let cancelled = false; readComments(client as never, postId).then((l) => { if (!cancelled) setList(l); }, (e) => { if (!cancelled) { setList([]); setError(friendlyError(e, 'Comments couldn’t load.')); } }); return () => { cancelled = true; }; }, [client, postId]);
  const update = (next: StreamComment[]) => { setList(next); onCount(next.length); };
  async function send() { const body = draft.trim(); if (!body || busy) return; setBusy(true); setError('');
    try { const cm = await addComment(client as never, postId, pendingId, body); update([...(list ?? []).filter((x) => x.id !== cm.id), cm]); setDraft(''); setPendingId(crypto.randomUUID()); }
    catch (e) { setError(friendlyError(e, 'That comment didn’t post. Your words are still here.')); } finally { setBusy(false); } }
  async function saveEdit() { if (!editing || !editing.body.trim()) return; setBusy(true); setError('');
    try { const cm = await editComment(client as never, editing.id, editing.body.trim()); update((list ?? []).map((x) => (x.id === cm.id ? cm : x))); setEditing(null); } catch (e) { setError(friendlyError(e, 'That edit didn’t save.')); } finally { setBusy(false); } }
  async function remove(id: string) { setBusy(true); setError(''); try { await deleteComment(client as never, id); update((list ?? []).filter((x) => x.id !== id)); setConfirm(null); } catch (e) { setError(friendlyError(e, 'That comment couldn’t be removed.')); } finally { setBusy(false); } }
  async function report(id: string, reason: string) { try { await reportPost(client as never, postId, reason, '', id); setNotice('Thanks. The Muse team will take a look.'); } catch (e) { setError(friendlyError(e, 'That report didn’t send.')); } setReporting(null); }
  const small = { fontSize: 12.8, color: c.muted };
  return <View accessibilityLabel="Comments" style={{ gap: 10 }}>
    {list === null ? <Text style={small}>Gathering the conversation…</Text> : list.length === 0 ? <Text style={small}>{enabled ? 'No comments yet. Say something kind.' : 'Comments are off for this post.'}</Text> :
      list.map((cm) => <View key={cm.id} style={{ flexDirection: 'row', gap: 10 }}>
        <MuseAvatar id={cm.author.avatarId} size={30} decorative creator={cm.author.creator} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 12.48, color: c.muted }}>{cm.mine ? <Text style={{ fontFamily: fonts.uiBold, color: c.text }}>You</Text> : <Text onPress={() => router.push(`/people/${cm.author.username}` as never)} style={{ fontFamily: fonts.uiBold, color: c.text }}>{cm.author.displayName}</Text>} {relativeTime(cm.createdAt)}{cm.editedAt ? ' · edited' : ''}</Text>
          {editing?.id === cm.id ? <View style={{ gap: 6 }}><TextInput accessibilityLabel="Edit your comment" multiline maxLength={COMMENT_MAX} value={editing.body} onChangeText={(t) => setEditing({ id: cm.id, body: t })} style={streamInput(theme)} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><MuseButton primary label="Save" disabled={busy} onPress={saveEdit} /><TextButton label="Cancel" onPress={() => setEditing(null)} /></View></View>
            : <Text style={{ marginTop: 2, fontSize: 16, lineHeight: 22, color: c.text }}>{cm.body}</Text>}
          {editing?.id !== cm.id ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 2 }}>
            {cm.mine ? <TextButton label="Edit" onPress={() => setEditing({ id: cm.id, body: cm.body })} /> : null}
            {cm.canRemove ? (confirm === cm.id ? <><Text style={small}>Remove this comment?</Text><TextButton label="Remove" disabled={busy} onPress={() => remove(cm.id)} /><TextButton label="Keep" onPress={() => setConfirm(null)} /></>
              : <TextButton label={cm.mine ? 'Delete' : 'Remove'} onPress={() => setConfirm(cm.id)} />) : null}
            {!cm.mine ? (reporting === cm.id ? <>{reportReasons.map((r) => <TextButton key={r.id} label={r.label} onPress={() => report(cm.id, r.id)} />)}<TextButton label="Cancel" onPress={() => setReporting(null)} /></>
              : <TextButton label="Report" onPress={() => setReporting(cm.id)} />) : null}
          </View> : null}
        </View>
      </View>)}
    {enabled ? <View style={{ gap: 8 }}>
      <TextInput accessibilityLabel="Add a comment" multiline maxLength={COMMENT_MAX} value={draft} placeholder={isAuthor ? 'Reply to your friends…' : 'Add a kind word…'} placeholderTextColor={c.muted} onChangeText={setDraft} style={streamInput(theme)} />
      <MuseButton label={busy ? 'Sending…' : 'Comment'} disabled={busy || !draft.trim()} onPress={() => void send()} />
    </View> : null}
    {error || notice ? <Text accessibilityRole={error ? 'alert' : undefined} style={{ fontSize: 13, color: error ? c.urgency : c.muted }}>{error || notice}</Text> : null}
  </View>;
}
