import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { feedFilters, fullTime, reactions, relativeTime, type StreamNotification, type StreamPost, type StreamPreferences, type StreamSourceKind } from '@/lib/stream/model';
import { streamAdapters } from '@/lib/stream/adapters';
import { markNotificationsRead, readFeed, readNotifications, readPost, readStreamPreferences, saveStreamPreferences } from '@/lib/stream/persistence';
import { Screen } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { GlassPopover } from '@native/components/GlassPopover';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { TextButton, WebCheck } from '@native/components/WebControls';
import { tap } from '@native/components/Controls';
import { SolidChip } from '@native/features/mindspace/MindspaceArchive';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { StreamEnvContext, useStreamEnv, useStreamEnvironment } from './env';
import { StreamComposer, StreamPanel, type ShareSource } from './StreamComposer';
import { StreamCount, StreamPostCard } from './StreamPostCard';
import { publishStreamNavigation } from './navigation';

const PAGE = 20;
const TITLE = 'Stream of Consciousness';
/** `?share=<kind>:<id>` (Share to Stream) opens the composer on that saved record. */
function parseShare(value: string | undefined): ShareSource | undefined {
  if (!value) return undefined; const [kind, id] = value.split(':');
  return kind && kind in streamAdapters && id && /^[A-Za-z0-9_-]{1,200}$/.test(id) ? { kind: kind as StreamSourceKind, id } : undefined;
}
const colTitle = { fontFamily: fonts.editorialItalic, fontStyle: 'italic' as const, fontSize: 21.6 };

/** MuseEmptyState (editorial): optional glyph, title, words, then the action. */
function EmptyState({ title, glyph, children, action }: { title: string; glyph?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border }}>
    {glyph}<Text accessibilityRole="header" center style={{ fontFamily: fonts.editorialTitle, fontSize: 20, color: c.text }}>{title}</Text>
    <Text center style={{ fontSize: 14.4, lineHeight: 21.6, color: c.muted }}>{children}</Text>{action}</View>;
}
/** .muse-stream-orbit: a dashed ring with three friend dots around a star. */
function Orbit() {
  const { theme } = useTheme(), c = theme.c;
  const dot = (style: object, a: string, b: string) => <View style={[{ position: 'absolute', width: 26, height: 26, borderRadius: 13, borderWidth: 3, borderColor: c.surface, backgroundColor: mixColor(a, 0.5, b) }, style]} />;
  return <View style={{ width: 120, height: 120, marginBottom: 6, borderRadius: 60, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(c.secondary, 0.5), alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', left: 22, top: 22, right: 22, bottom: 22, borderRadius: 40, borderWidth: 1, borderColor: mixColor(c.primary, 0.4) }} />
    {dot({ top: -6, left: 47 }, c.chart2, c.chart5)}{dot({ bottom: 10, left: -4 }, c.chart1, c.chart3)}{dot({ bottom: 10, right: -4 }, c.chart4, c.chart7)}<MuseStar size={20} /></View>;
}

/** components/stream/Stream.tsx: Stream of Consciousness, a chronological, friends-first feed. Optional, private by default, never ranked. */
export function StreamScreen() {
  const { me, env } = useStreamEnvironment(), router = useRouter(), params = useLocalSearchParams<{ share?: string; post?: string }>();
  const share = parseShare(params.share), focusId = params.post;
  const [filter, setFilter] = useState<string | null>(null), [posts, setPosts] = useState<StreamPost[] | null>(null);
  const [more, setMore] = useState(false), [loadingMore, setLoadingMore] = useState(false), [error, setError] = useState('');
  const [focus, setFocus] = useState<StreamPost | 'gone' | undefined>(undefined), [showSettings, setShowSettings] = useState(false), [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async (next: string | null) => {
    if (!env) return; setError('');
    try { const page = await readFeed(env.client as never, { category: next, limit: PAGE }); setPosts(page); setMore(page.length === PAGE); } catch { setPosts([]); setError('Stream couldn’t load. Please try again.'); }
  }, [env]);
  useEffect(() => { void load(filter); }, [load, filter]);
  useEffect(() => { if (!env || !focusId) return; let cancelled = false; readPost(env.client as never, focusId).then((p) => { if (!cancelled) setFocus(p ?? 'gone'); }, () => { if (!cancelled) setFocus('gone'); }); return () => { cancelled = true; }; }, [env, focusId]);
  async function older() { if (!env || !posts?.length) return; setLoadingMore(true); try { const page = await readFeed(env.client as never, { category: filter, before: posts[posts.length - 1], limit: PAGE }); setPosts([...posts, ...page]); setMore(page.length === PAGE); } finally { setLoadingMore(false); } }
  const replace = (next: StreamPost) => { setPosts((list) => list?.map((p) => (p.id === next.id ? next : p)) ?? list); if (focus && focus !== 'gone' && focus.id === next.id) setFocus(next); };
  const removed = (id: string) => { setPosts((list) => list?.filter((p) => p.id !== id) ?? list); if (focus && focus !== 'gone' && focus.id === id) setFocus('gone'); };
  const { theme } = useTheme(), c = theme.c, small = { fontSize: 12.8, color: c.muted };

  if (me === undefined) return <Screen title={TITLE} back><Text style={small}>Tuning into the stream…</Text></Screen>;
  if (me === null || !env) return <Screen title={TITLE} back subtitle="A little window into your friends’ universes. Optional, private first, never a performance.">
    <EmptyState title="Stream starts with your profile" glyph={<Orbit />} action={<MuseButton primary label="Create my profile" onPress={() => router.push('/profile' as never)} />}>Stream is entirely optional. Create a profile to share little moments with friends you choose. Everything else in Muse stays exactly as private as it is now.</EmptyState>
  </Screen>;
  if (me.participation === 'paused') return <Screen title={TITLE} back subtitle="A little window into your friends’ universes.">
    <EmptyState title="Social features are paused" action={<MuseButton label="Open Friends" onPress={() => router.push('/friends' as never)} />}>You paused participation, so Stream is resting. Resume in Friends whenever you like; your posts and friendships are waiting.</EmptyState>
  </Screen>;

  return <StreamEnvContext.Provider value={env}>
    <Screen title={TITLE} back subtitle="A little window into your friends’ universes. Chronological, private first, never a performance." contentGap={16}
      refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(filter); setRefreshing(false); }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <StreamNotifications onOpenPost={(id) => router.setParams({ post: id })} />
        <MuseButton selected={showSettings} accessibilityLabel="Settings" onPress={() => setShowSettings((v) => !v)}><Icon name="gear" size={16} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: showSettings ? c.selectedText : c.text }}>Settings</Text></MuseButton>
      </View>
      {showSettings ? <StreamPanel label="Stream settings"><StreamSettings /></StreamPanel> : null}

      {focusId && focus !== undefined ? <View accessibilityLabel="Post from your notifications" style={{ gap: 8, padding: 12, borderWidth: 1, borderColor: c.selectedBorder, borderRadius: 18 }}>
        {focus === 'gone' ? <Text style={{ fontSize: 14, color: c.muted }}>That post isn’t available anymore. It may have been unpublished, deleted, or shared with a different audience.</Text> : <StreamPostCard post={focus} onChange={replace} onRemove={removed} />}
        <TextButton label="Back to the whole stream" onPress={() => { setFocus(undefined); router.setParams({ post: undefined }); }} />
      </View> : null}

      <View style={{ gap: 12 }}>
        <View style={{ minHeight: 44, justifyContent: 'center' }}><Text accessibilityRole="header" style={[colTitle, { color: c.text }]}>Share a moment</Text></View>
        <StreamComposer key={share ? `${share.kind}:${share.id}` : 'composer'} initial={share} onPublished={(post) => { setPosts((list) => [post, ...(list ?? []).filter((p) => p.id !== post.id)]); if (share) router.setParams({ share: undefined }); }} />
      </View>

      <View style={{ gap: 16 }}>
        <View style={{ gap: 8 }}><Text accessibilityRole="header" style={[colTitle, { color: c.text }]}>The stream</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Show" contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
            {feedFilters.map((f, i) => <SolidChip key={f.id ?? 'all'} index={i} on={filter === f.id} label={f.label} onPress={() => { setFilter(f.id); setPosts(null); }} />)}
          </ScrollView></View>
        {error ? <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}><Text accessibilityRole="alert" style={{ fontSize: 13, color: c.urgency }}>{error}</Text><TextButton label="Retry" onPress={() => load(filter)} /></View> : null}
        {posts === null ? <Text style={small}>Listening for little moments…</Text> : posts.length === 0 ?
          <EmptyState title="Quiet in the universe today" glyph={<MuseStar size={22} />} action={<View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            <MuseButton label="Find your friends" onPress={() => router.push('/friends' as never)} /><MuseButton label="Visit your Books" onPress={() => router.push('/books' as never)} /></View>}>
            {filter ? 'Nothing here under this filter yet.' : env.friends.length ? 'Nobody has shared anything with you yet. Share a little moment and it might start a conversation.' : 'Stream shows posts from friends you choose. Add a friend, or write something just for you.'}
          </EmptyState> :
          posts.map((p) => <StreamPostCard key={p.id} post={p} onChange={replace} onRemove={removed} />)}
        {posts && more ? <MuseButton style={{ alignSelf: 'center' }} label={loadingMore ? 'Loading…' : 'Show earlier moments'} disabled={loadingMore} onPress={older} /> : null}
        {posts && posts.length > 0 && !more ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}><MuseStar size={12} /><Text style={small}>You’re all caught up.</Text></View> : null}
      </View>
    </Screen>
  </StreamEnvContext.Provider>;
}

const describe = (n: StreamNotification) => n.kind === 'reaction' ? `${reactions[n.reaction ?? 'react'].verb} your post` : n.kind === 'comment' ? 'commented on your post' : n.kind === 'friend-request' ? 'sent you a friend request' : 'accepted your friend request';

/** StreamNotifications.tsx: in-app only; the list is rechecked by the database every time it opens (GlassPopover, 360 wide). */
function StreamNotifications({ onOpenPost }: { onOpenPost: (id: string) => void }) {
  const { client } = useStreamEnv(), { theme } = useTheme(), c = theme.c, router = useRouter();
  const [open, setOpen] = useState(false), [list, setList] = useState<StreamNotification[] | null>(null);
  const load = useCallback(() => readNotifications(client as never).then(setList, () => setList([])), [client]);
  useEffect(() => { void load(); }, [load]);
  const unread = (list ?? []).filter((n) => !n.read).length;
  async function toggle() { const next = !open; setOpen(next); if (next) { await load(); if (unread) await markNotificationsRead(client as never).catch(() => {}); } }
  const close = () => { setOpen(false); setList((l) => l?.map((n) => ({ ...n, read: true })) ?? l); };
  return <>
    <MuseButton selected={open} accessibilityLabel={`Notifications${unread ? `, ${unread} new` : ''}`} onPress={toggle}>
      <Icon name="favorite" size={16} color={c.text} fill="none" /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: open ? c.selectedText : c.text }}>Notifications</Text>{unread > 0 ? <StreamCount n={unread} solid /> : null}
    </MuseButton>
    <GlassPopover visible={open} title="Notifications" onClose={close} blurBehind>
      {list === null ? <Text style={{ fontSize: 12.8, color: c.muted }}>Checking…</Text> : list.length === 0 ? <Text style={{ fontSize: 12.8, color: c.muted }}>All quiet. Reactions, comments and friend requests will appear here.</Text> :
        <View style={{ gap: 2 }}>{list.map((n) => <Pressable key={n.id} accessibilityRole="link" accessibilityLabel={`${n.actor.displayName} ${describe(n)}`} onPress={() => { tap(); close(); if (n.postId) onOpenPost(n.postId); else router.push('/friends' as never); }}
          style={({ pressed }) => ({ flexDirection: 'row', gap: 10, padding: 8, borderRadius: 12, backgroundColor: pressed ? c.washSecondary : !n.read ? mixColor(c.pop, 0.09) : 'transparent' })}>
          <MuseAvatar id={n.actor.avatarId} size={32} decorative creator={n.actor.creator} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 13.76, color: c.text }}><Text style={{ fontFamily: fonts.uiBold }}>{n.actor.displayName}</Text> {describe(n)}</Text>
            {n.excerpt ? <Text style={{ fontSize: 11.84, color: c.muted }}>“{n.excerpt}”</Text> : null}
            <Text accessibilityLabel={fullTime(n.createdAt)} style={{ fontSize: 11.84, color: c.muted }}>{relativeTime(n.createdAt)}</Text>
          </View>
        </Pressable>)}</View>}
    </GlassPopover>
  </>;
}

/** StreamNotifications.tsx StreamSettings: navigation visibility and notification categories. Separate from posts and participation. */
export function StreamSettings({ compact = false }: { compact?: boolean }) {
  const { client } = useStreamEnv(), { theme } = useTheme(), c = theme.c;
  const [prefs, setPrefs] = useState<StreamPreferences | null>(null), [saved, setSaved] = useState('');
  useEffect(() => { readStreamPreferences(client as never).then(setPrefs, () => {}); }, [client]);
  if (!prefs) return null;
  async function set(patch: Partial<StreamPreferences>) {
    const next = { ...prefs!, ...patch }; setPrefs(next); setSaved('');
    try { const result = await saveStreamPreferences(client as never, next); setPrefs(result); publishStreamNavigation(result.showInNavigation); setSaved('Saved.'); } catch { setSaved('That didn’t save.'); }
  }
  const box = (key: keyof StreamPreferences, label: string) => <WebCheck accent key={key} label={label} checked={prefs[key]} onChange={(v) => set({ [key]: v })} />;
  const small = { fontSize: 12.8, lineHeight: 18, color: c.muted };
  return <View style={{ gap: 8 }}>
    {!compact ? <Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: 11.52, letterSpacing: 1.6, textTransform: 'uppercase', color: c.secondary }}>Stream settings</Text> : null}
    {box('showInNavigation', 'Show Stream in my navigation')}
    <Text style={small}>Hiding Stream only tidies your navigation. Your posts stay published to whoever you chose, and your friends stay friends. To stop sharing, unpublish posts; to step away from social features, pause participation in Friends.</Text>
    <Text style={small}>Notify me in Muse about</Text>
    {box('reactions', 'Reactions to my posts')}{box('comments', 'Comments on my posts')}{box('friendRequests', 'Friend requests')}{box('friendAccepted', 'Accepted friend requests')}
    <Text style={small}>{saved || 'In-app only. No emails, no push, no streaks.'}</Text>
  </View>;
}
