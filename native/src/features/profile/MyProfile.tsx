import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { createIdentity, localUsernameStatus, socialOverview, suggestUsername, updateIdentity, usernameHint, usernameStatus, type UsernameStatus } from '@/lib/social/identity';
import { markMissing, readFriendView, reorderShowcases, saveProfileDetails, type Showcase } from '@/lib/profile/persistence';
import { defaultProfile, starterIdeas, visibilityLabels } from '@/lib/profile/model';
import { defaultAvatar } from '@/lib/profile/avatars';
import { Screen } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { MuseButton, MuseStar } from '@native/components/MusePrimitives';
import { ThemeScope, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useStreamSources } from '@native/features/stream/env';
import { ProfileView, type ProfileViewData, type ShowcaseViewData } from './ProfileView';
import { AvatarPicker, ThemeChoices } from './ProfilePickers';
import { EditorialEmpty, Hint, IconLabelButton, Kicker, LabeledInput, Panel, SmallLabel, SquareButton, TonePill } from './ProfileParts';
import { sourceStates, useMyProfile } from './useMyProfile';

const toView = (s: Showcase, friendView = false): ShowcaseViewData => ({ id: s.id, title: s.title, description: s.description, icon: s.icon, gradient: s.gradient, layout: s.layout, items: s.items.filter((i) => !friendView || i.sourceState === 'ok').map((i) => ({ id: i.id, display: i.display, note: i.note, missing: i.sourceState === 'missing' })) });
const go = (href: string) => router.push(href as never);

/** components/profile/MyProfile.tsx: your own little museum, its setup, and "Preview as a friend". */
export function MyProfile() {
  const me = useMyProfile(), { theme: app } = useTheme();
  const [preview, setPreview] = useState(false), [friendView, setFriendView] = useState<ProfileViewData | null | 'private'>(null), [requests, setRequests] = useState(0), [notice, setNotice] = useState('');
  const { bundle, loaded } = useStreamSources(), { client, userId, showcases, setShowcases } = me;
  // Quietly hide items whose source was deleted (and restore any that came back) whenever the owner visits.
  useEffect(() => {
    if (!loaded || !me.loaded || !showcases.length) return; const { missing, restored } = sourceStates(showcases, bundle); if (!missing.length && !restored.length) return;
    Promise.all([markMissing(client, userId, missing, 'missing'), markMissing(client, userId, restored, 'ok')]).then(() => setShowcases(showcases.map((s) => ({ ...s, items: s.items.map((i) => (missing.includes(i.id) ? { ...i, sourceState: 'missing' as const } : restored.includes(i.id) ? { ...i, sourceState: 'ok' as const } : i)) }))), () => {});
  }, [loaded, me.loaded, bundle, showcases, client, userId, setShowcases]);
  useEffect(() => { if (!me.identity) return; let cancelled = false; socialOverview(client).then((o) => { if (!cancelled) setRequests(o.incoming.length); }, () => {}); return () => { cancelled = true; }; }, [client, me.identity]);
  useEffect(() => {
    if (!preview || !me.identity) return; let cancelled = false;
    readFriendView(client, me.identity.publicId).then((view) => { if (cancelled) return; if (!view) { setFriendView('private'); return; } setFriendView({ creator: view.identity.creator, displayName: view.identity.displayName, username: view.identity.username, avatarId: view.identity.avatarId, tagline: view.profile.tagline, bio: view.profile.bio, bannerGradient: view.profile.bannerGradient, sections: me.details?.sections ?? [], badges: view.profile.badges, showcases: view.showcases.map((s) => ({ ...s, items: s.items.map((i) => ({ id: i.id, display: i.display, note: i.note })) })) }); }, () => setFriendView('private'));
    return () => { cancelled = true; };
  }, [preview, client, me.identity, me.details]);

  if (!me.loaded) return <Screen title="My Profile" back><Text accessibilityRole="text" style={{ fontSize: 12.8, color: app.c.muted }}>Opening your little museum…</Text></Screen>;
  if (me.error) return <Screen title="My Profile" back><Hint tone="error">{me.error}</Hint><MuseButton label="Try again" onPress={me.reload} /></Screen>;
  if (!me.identity || !me.details) return <ProfileSetup client={client} firstName={me.firstName} appTheme={app.id} hasIdentity={!!me.identity} onCreate={async (username, displayName, avatarId, theme) => { if (!me.identity) { await createIdentity(client, username, displayName); await updateIdentity(client, userId, { avatarId }); } await saveProfileDetails(client, userId, defaultProfile(theme)); await me.reload(); }} />;

  const identity = me.identity, details = me.details;
  const data: ProfileViewData = { creator: identity.creator, displayName: identity.displayName, username: identity.username, avatarId: identity.avatarId, tagline: details.tagline, bio: details.bio, bannerGradient: details.bannerGradient, sections: details.sections, badges: details.badges, showcases: showcases.map((s) => toView(s)) };
  const move = async (id: string, by: number) => { const list = [...showcases], i = list.findIndex((s) => s.id === id), j = i + by; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; const next = list.map((s, position) => ({ ...s, position })); setShowcases(next); try { await reorderShowcases(client, userId, next.map((s) => s.id)); } catch { setNotice('That order did not save. Please try again.'); } };
  const toolbar = <>
    <IconLabelButton icon="plus" label="New Showcase" onPress={() => go('/profile/showcases/new')} />
    <IconLabelButton icon="people" label="Friends" count={requests} onPress={() => go('/friends')} />
    <IconLabelButton label={preview ? 'Back to editing view' : 'Preview as a friend'} selected={preview} onPress={() => { setPreview((v) => !v); setFriendView(null); }} />
  </>;
  const page = <Screen title="My Profile" back actions={<TonePill label={details.visibility === 'friends' ? 'Shared with friends' : 'Private: only you can see it'} />}>
    {preview || notice ? <View accessibilityRole="summary" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
      {preview ? <Text style={{ fontSize: 13.6, color: app.c.muted }}>You are seeing exactly what a friend would see.</Text> : null}{notice ? <Hint tone="error">{notice}</Hint> : null}
    </View> : null}
    {preview ? (friendView === 'private' ? <EditorialEmpty title="Friends can’t see your profile yet" action={<MuseButton label="Back to editing view" onPress={() => setPreview(false)} />}>It’s private. Choose “Share with friends” in Customize profile when you’re ready.</EditorialEmpty>
      : friendView ? <ProfileView data={friendView} toolbar={toolbar} emptyShowcases={<Hint>No Showcases are shared with friends yet.</Hint>} /> : <SmallLabel>Looking through a friend’s eyes…</SmallLabel>)
      : <ProfileView data={data} toolbar={toolbar} hiddenNote emptyShowcases={<FirstShowcase />}
        bannerAction={<Pressable accessibilityRole="link" accessibilityLabel="Customize profile" onPress={() => go('/profile/customize')} style={{ width: 40, height: 40, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,.35)', backgroundColor: 'rgba(12,10,24,.28)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 9, shadowOffset: { width: 0, height: 6 } }}><Icon name="wand" size={18} color="#fff" /></Pressable>}
        showcaseActions={(id) => { const s = showcases.find((x) => x.id === id)!, index = showcases.indexOf(s); return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <TonePill label={visibilityLabels[s.visibility].label} />
          <SquareButton label={`Move ${s.title} up`} glyph="↑" disabled={index === 0} onPress={() => void move(id, -1)} />
          <SquareButton label={`Move ${s.title} down`} glyph="↓" disabled={index === showcases.length - 1} onPress={() => void move(id, 1)} />
          <MuseButton label="Edit" onPress={() => go(`/profile/showcases/${id}`)} /></View>; }} />}
  </Screen>;
  // Your own museum wears your own theme; only "Preview as a friend" shows the theme visitors see.
  return preview ? <ThemeScope id={details.theme}>{page}</ThemeScope> : page;
}

/** The invitation shown before any Showcase exists. */
function FirstShowcase() {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border }}>
    <MuseStar size={26} /><Text accessibilityRole="header" center style={{ fontFamily: fonts.editorialTitle, fontSize: 22, color: c.text }}>Create your first Showcase</Text><Text center style={{ fontSize: 14.4, color: c.muted }}>“A little collection of things that make you, you.”</Text>
    <View style={{ width: '100%', gap: 10 }}>{starterIdeas.map((idea) => <Pressable key={idea.id} accessibilityRole="link" onPress={() => go(`/profile/showcases/new?starter=${idea.id}`)} style={{ gap: 4, padding: 14, ...theme.lift, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}><CardSky radius={16} />
      <Icon name={idea.icon} size={20} prismatic /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.text }}>{idea.title}</Text><Text style={{ fontSize: 13.1, color: c.muted }}>{idea.line}</Text></Pressable>)}</View>
    <MuseButton primary label="Start from scratch" onPress={() => go('/profile/showcases/new')} />
  </View>;
}

function ProfileSetup({ client, firstName, appTheme, hasIdentity, onCreate }: { client: never; firstName: string; appTheme: string; hasIdentity: boolean; onCreate: (username: string, displayName: string, avatarId: string, theme: string) => Promise<void> }) {
  const { theme: t } = useTheme(), c = t.c;
  const [displayName, setDisplayName] = useState(firstName || ''), [username, setUsername] = useState(suggestUsername(firstName)), [avatarId, setAvatarId] = useState(defaultAvatar), [theme, setTheme] = useState(appTheme);
  const [remote, setRemote] = useState<{ name: string; status: UsernameStatus } | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  // Instant checks are derived; only the debounced database answer is stored.
  const local = hasIdentity ? null : localUsernameStatus(username);
  useEffect(() => { if (hasIdentity || local) return; const timer = setTimeout(() => { usernameStatus(client, username).then((status) => setRemote({ name: username, status }), () => {}); }, 350); return () => clearTimeout(timer); }, [username, client, hasIdentity, local]);
  const status = local ?? (remote?.name === username ? remote.status : null), ready = displayName.trim().length > 0 && (hasIdentity || status === 'available');
  const submit = async () => { if (!ready || busy) return; setBusy(true); setError(''); try { await onCreate(username, displayName, avatarId, theme); } catch (cause) { setError(cause instanceof Error && /taken/.test(cause.message) ? 'Someone just took that username. Try another.' : 'That didn’t save. Please try again.'); } finally { setBusy(false); } };
  return <Screen title="My Profile" back>
    <View style={{ gap: 6 }}><Kicker>My Profile</Kicker><Text accessibilityRole="header" style={{ fontFamily: fonts.display ?? fonts.editorialTitle, fontSize: 32, lineHeight: 36, color: c.text }}>Your own little museum</Text><Text style={{ fontSize: 15, lineHeight: 22, color: c.muted }}>A curated corner of Muse for the things that make you, you. It’s private until you choose to share it with friends, and nothing appears here unless you put it here.</Text></View>
    <Panel gap={24}>
      <View style={{ gap: 10 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.text }}>Pick your avatar</Text><AvatarPicker value={avatarId} onChange={setAvatarId} /></View>
      <View style={{ gap: 14, alignItems: 'flex-start' }}>
        <MuseAvatar id={avatarId} size={112} label="Your avatar" />
        <LabeledInput label="Display name" maxLength={60} value={displayName} onChangeText={setDisplayName} placeholder="What friends will call you" />
        {!hasIdentity ? <LabeledInput label="Username" prefix="@" maxLength={30} value={username} onChangeText={(v) => setUsername(v.toLowerCase())} autoCapitalize="none" autoCorrect={false} spellCheck={false} hint={<Hint tone={status === 'available' ? 'ok' : status ? 'error' : undefined}>{status ? usernameHint[status] : 'Checking…'}</Hint>} /> : null}
        <View style={{ gap: 6, width: '100%' }}><SmallLabel>Profile theme</SmallLabel><ThemeChoices value={theme} onChange={setTheme} /><Hint>Visitors see this theme. Your own Muse keeps its theme.</Hint></View>
        {error ? <Hint tone="error">{error}</Hint> : null}
        <MuseButton primary label={busy ? 'Opening the doors…' : 'Create my profile'} disabled={!ready || busy} onPress={() => void submit()} />
      </View>
    </Panel>
  </Screen>;
}
