import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { acceptRequest, blockPerson, cancelRequest, declineRequest, readMyIdentity, removeFriend, searchPeople, sendRequest, socialOverview, unblockPerson, updateIdentity, type IdentityCard, type MyIdentity, type SocialOverview } from '@/lib/social/identity';
import { lookupProfile, readFriendView, type FriendView } from '@/lib/profile/persistence';
import { normalizeSections } from '@/lib/profile/model';
import { readFeed } from '@/lib/stream/persistence';
import type { StreamPost } from '@/lib/stream/model';
import { supabase } from '@native/lib/supabase';
import { useProfile } from '@native/data/session';
import { Screen } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { MuseSegmented } from '@native/components/MuseSegmented';
import { TextButton, WebCheck } from '@native/components/WebControls';
import { MuseButton } from '@native/components/MusePrimitives';
import { ThemeScope, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { StreamEnvContext, useStreamEnvironment } from '@native/features/stream/env';
import { StreamPostCard } from '@native/features/stream/StreamPostCard';
import { ProfileView } from './ProfileView';
import { EditorialEmpty, Hint, IconLabelButton, Kicker, Panel, SmallLabel, TonePill } from './ProfileParts';

type Tab = 'friends' | 'requests' | 'find' | 'blocked';
const empty: SocialOverview = { friends: [], incoming: [], outgoing: [], blocked: [] };
const go = (href: string) => router.push(href as never);
const SUBTITLE = 'Muse is private first. Friends are mutual, and only see what you choose to share.';

/** components/social/Friends.tsx — Muse Social: friends, requests, discovery and blocking. People appear only as name, username and avatar. */
export function Friends() {
  const profile = useProfile(), client = useMemo(() => supabase() as never, []), { theme } = useTheme(), c = theme.c;
  const [me, setMe] = useState<MyIdentity | null | undefined>(undefined), [overview, setOverview] = useState<SocialOverview>(empty);
  const [tab, setTab] = useState<Tab>('friends'), [query, setQuery] = useState(''), [found, setFound] = useState<{ query: string; list: IdentityCard[] }>({ query: '', list: [] });
  const [busy, setBusy] = useState<string | null>(null), [notice, setNotice] = useState(''), [confirm, setConfirm] = useState<{ id: string; action: 'remove' | 'block' } | null>(null);
  const refresh = useCallback(async () => { const [identity, next] = await Promise.all([readMyIdentity(client, profile.id), socialOverview(client).catch(() => empty)]); setMe(identity); setOverview(next); }, [client, profile.id]);
  useEffect(() => { let cancelled = false; Promise.all([readMyIdentity(client, profile.id), socialOverview(client).catch(() => empty)]).then(([identity, next]) => { if (cancelled) return; setMe(identity); setOverview(next); if (next.incoming.length) setTab('requests'); }, () => { if (!cancelled) setMe(null); }); return () => { cancelled = true; }; }, [client, profile.id]);
  const term = query.trim(), searchable = term.replace(/^@/, '').length >= 3;
  useEffect(() => { if (!searchable) return; const t = setTimeout(() => { searchPeople(client, term).then((list) => setFound({ query: term, list }), () => setFound({ query: term, list: [] })); }, 300); return () => clearTimeout(t); }, [term, searchable, client]);
  const results = searchable && found.query === term ? found.list : [], searching = searchable && found.query !== term;
  async function act(id: string, work: () => Promise<unknown>, message: string) { setBusy(id); setNotice(''); try { await work(); await refresh(); if (searchable) setFound({ query: term, list: await searchPeople(client, term) }); setNotice(message); } catch { setNotice('That didn’t work. Please try again.'); } finally { setBusy(null); setConfirm(null); } }
  if (me === undefined) return <Screen title="Friends" back><SmallLabel>Finding your people…</SmallLabel></Screen>;
  if (me === null) return <Screen title="Friends" back subtitle="Muse is private first. Friends are optional and always mutual."><EditorialEmpty title="Create your profile first" action={<MuseButton primary label="Create my profile" onPress={() => go('/profile')} />}>Friends find you by your username, so you’ll pick one along with your avatar.</EditorialEmpty></Screen>;
  // .muse-friend-card at phone width: avatar + name, then the actions on their own row.
  const card = (person: IdentityCard, actions: React.ReactNode, detail?: string) => <Panel key={person.id} gap={10} style={{ paddingVertical: 12, paddingHorizontal: 14, opacity: busy === person.id ? 0.6 : 1 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><MuseAvatar id={person.avatarId} size={56} decorative creator={person.creator} /><View style={{ flex: 1, minWidth: 0, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 16, color: c.text }}>{person.displayName}</Text><Text style={{ fontSize: 13.6, color: c.muted }}>@{person.username}{detail ? ` · ${detail}` : ''}</Text></View></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>{confirm?.id === person.id ? <><Text style={{ width: '100%', fontSize: 12.8, color: c.muted }}>{confirm.action === 'block' ? 'Block? They won’t be able to find you or see anything you share.' : 'Remove this friend?'}</Text><MuseButton label={confirm.action === 'block' ? 'Block' : 'Remove'} textStyle={{ color: c.urgency }} onPress={() => void act(person.id, () => (confirm.action === 'block' ? blockPerson(client, person.id) : removeFriend(client, person.id)), confirm.action === 'block' ? `Blocked ${person.displayName}.` : `Removed ${person.displayName}.`)} /><MuseButton label="Cancel" onPress={() => setConfirm(null)} /></> : actions}</View>
  </Panel>;
  const requestCount = overview.incoming.length;
  return <Screen title="Friends" back subtitle={SUBTITLE}>
    <View style={{ gap: 12 }}><View style={{ alignSelf: 'flex-start' }}><IconLabelButton icon="arrow" flip label="My profile" onPress={() => go('/profile')} /></View>
      <MuseSegmented label="Friends sections" value={tab} onChange={(v) => { setTab(v as Tab); setNotice(''); }} options={[{ id: 'friends', label: `Friends${overview.friends.length ? ` · ${overview.friends.length}` : ''}` }, { id: 'requests', label: `Requests${requestCount ? ` · ${requestCount}` : ''}` }, { id: 'find', label: 'Find people' }, { id: 'blocked', label: 'Blocked' }]} compact fill /></View>
    {notice ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.muted }}>{notice}</Text> : null}
    {tab === 'friends' ? (overview.friends.length ? <View style={{ gap: 10 }}>{overview.friends.map((p) => card(p, <><MuseButton label="View profile" onPress={() => go(`/people/${p.username}`)} /><MuseButton label="Remove" onPress={() => setConfirm({ id: p.id, action: 'remove' })} /><MuseButton label="Block" onPress={() => setConfirm({ id: p.id, action: 'block' })} /></>))}</View>
      : <EditorialEmpty title="Your circle is waiting" action={<MuseButton primary label="Find people" onPress={() => setTab('find')} />}>Add someone by their username. Friendships are always mutual.</EditorialEmpty>) : null}
    {tab === 'requests' ? <View style={{ gap: 22 }}>
      <View style={{ gap: 8 }}><Kicker>Waiting for you</Kicker>{overview.incoming.length ? <View style={{ gap: 10 }}>{overview.incoming.map((p) => card(p, <><MuseButton primary label="Accept" onPress={() => void act(p.id, () => acceptRequest(client, p.id), `You and ${p.displayName} are friends now.`)} /><MuseButton label="Decline" onPress={() => void act(p.id, () => declineRequest(client, p.id), 'Request declined.')} /><MuseButton label="Block" onPress={() => setConfirm({ id: p.id, action: 'block' })} /></>))}</View> : <Hint>No requests right now.</Hint>}</View>
      <View style={{ gap: 8 }}><Kicker>You asked</Kicker>{overview.outgoing.length ? <View style={{ gap: 10 }}>{overview.outgoing.map((p) => card(p, <MuseButton label="Cancel request" onPress={() => void act(p.id, () => cancelRequest(client, p.id), 'Request cancelled.')} />, 'pending'))}</View> : <Hint>Nothing pending.</Hint>}</View>
    </View> : null}
    {tab === 'find' ? <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><TextInput accessibilityLabel="Find people by username" value={query} onChangeText={setQuery} placeholder="@username" placeholderTextColor={c.muted} autoCapitalize="none" autoCorrect={false} style={{ flex: 1, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 15 }} />{term.length >= 3 ? <Text style={{ fontSize: 12.8, color: c.muted }}>{results.length} {results.length === 1 ? 'person' : 'people'}</Text> : null}</View>
      <Hint>Only people who chose to be findable appear, and only by username. There is no directory.</Hint>
      {searching ? <SmallLabel>Looking…</SmallLabel> : term.replace(/^@/, '').length >= 3 && !results.length ? <Hint>Nobody findable by that username.</Hint>
        : <View style={{ gap: 10 }}>{results.map((p) => card(p, p.relationship === 'friends' ? <TonePill label="Friends" /> : p.relationship === 'outgoing' ? <TonePill label="Requested" /> : p.relationship === 'incoming' ? <MuseButton primary label="Accept request" onPress={() => void act(p.id, () => acceptRequest(client, p.id), `You and ${p.displayName} are friends now.`)} /> : <IconLabelButton primary icon="plus" label="Add friend" onPress={() => void act(p.id, () => sendRequest(client, p.id), `Request sent to ${p.displayName}.`)} />))}</View>}
    </View> : null}
    {tab === 'blocked' ? (overview.blocked.length ? <View style={{ gap: 10 }}>{overview.blocked.map((p) => card(p, <MuseButton label="Unblock" onPress={() => void act(p.id, () => unblockPerson(client, p.id), `Unblocked ${p.displayName}.`)} />))}</View> : <Hint>You haven’t blocked anyone.</Hint>) : null}
    <Panel gap={10}><Kicker>Your social settings</Kicker>
      <WebCheck label={`Let people find me by my username (@${me.username})`} checked={me.discoverable} onChange={(on) => void act('settings', () => updateIdentity(client, profile.id, { discoverable: on }), on ? 'People can now find you by your username.' : 'You are no longer findable. Existing friends stay.')} />
      <WebCheck label="Pause social for now (friends stay, but see nothing)" checked={me.participation === 'paused'} onChange={(on) => void act('settings', () => updateIdentity(client, profile.id, { participation: on ? 'paused' : 'active' }), on ? 'Social is paused. Friends can’t see your profile until you resume.' : 'Welcome back. Your friends can see what you share again.')} />
    </Panel>
  </Screen>;
}

/** components/profile/FriendProfile.tsx: a friend's profile, in their theme. Unavailable profiles look the same whether private, missing or blocked. */
export function FriendProfile() {
  const { username } = useLocalSearchParams<{ username: string }>(), client = useMemo(() => supabase() as never, []), { theme } = useTheme(), c = theme.c;
  const [view, setView] = useState<FriendView | null | undefined>(undefined);
  useEffect(() => { let cancelled = false; lookupProfile(client, decodeURIComponent(String(username ?? ''))).then((id) => (id ? readFriendView(client, id) : null)).then((v) => { if (!cancelled) setView(v); }, () => { if (!cancelled) setView(null); }); return () => { cancelled = true; }; }, [client, username]);
  if (view === undefined) return <Screen title="Profile" back><SmallLabel>Knocking gently…</SmallLabel></Screen>;
  if (!view) return <Screen title="Profile" back><EditorialEmpty title="This profile isn’t available" star={24} action={<IconLabelButton icon="people" label="Friends" onPress={() => go('/friends')} />}>It may be private, or you may not be friends yet.</EditorialEmpty></Screen>;
  return <ThemeScope id={view.profile.theme}><Screen title={view.identity.displayName} back>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}><IconLabelButton icon="arrow" flip label="Friends" onPress={() => go('/friends')} /><Text style={{ flex: 1, minWidth: 180, fontSize: 13.6, color: c.muted }}>You’re visiting {view.identity.displayName}’s Muse. It’s shown in their theme.</Text></View>
    <ProfileView data={{ creator: view.identity.creator, displayName: view.identity.displayName, username: view.identity.username, avatarId: view.identity.avatarId, tagline: view.profile.tagline, bio: view.profile.bio, bannerGradient: view.profile.bannerGradient, sections: normalizeSections(view.profile.sections), badges: view.profile.badges, showcases: view.showcases.map((s) => ({ ...s, items: s.items.map((i) => ({ id: i.id, display: i.display, note: i.note })) })) }}
      emptyShowcases={<Hint>Nothing on display yet.</Hint>} />
    <RecentStream authorId={view.identity.id} name={view.identity.displayName} />
  </Screen></ThemeScope>;
}

/** components/stream/RecentStream.tsx: a friend's latest Stream posts, with the same audience rules as the feed. */
function RecentStream({ authorId, name }: { authorId: string; name: string }) {
  const { env } = useStreamEnvironment(), [posts, setPosts] = useState<StreamPost[]>([]);
  useEffect(() => { if (!env || env.me.participation === 'paused') return; let cancelled = false; readFeed(env.client as never, { author: authorId, limit: 3 }).then((p) => { if (!cancelled) setPosts(p); }, () => {}); return () => { cancelled = true; }; }, [env, authorId]);
  if (!env || !posts.length) return null;
  return <StreamEnvContext.Provider value={env}><View accessibilityLabel={`Recently in Stream from ${name}`} style={{ gap: 10 }}>
    <Kicker>Recently in Stream</Kicker>
    {posts.map((p) => <StreamPostCard key={p.id} post={p} onChange={(next) => setPosts((list) => list.map((x) => (x.id === next.id ? next : x)))} />)}
    <View style={{ alignSelf: 'flex-start' }}><TextButton label="Open Stream" onPress={() => go('/stream')} /></View>
  </View></StreamEnvContext.Provider>;
}
