import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { changeUsername, localUsernameStatus, updateIdentity, usernameHint, usernameStatus, type UsernameStatus } from '@/lib/social/identity';
import { saveProfileDetails } from '@/lib/profile/persistence';
import { sectionLabels, type ProfileDetails } from '@/lib/profile/model';
import { MAX_BADGES, normalizeBadges } from '@/lib/profile/badges';
import type { ThemeId } from '@/lib/themes';
import { Screen } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { WebCheck } from '@native/components/WebControls';
import { MuseSegmented } from '@native/components/MuseSegmented';
import { MuseButton } from '@native/components/MusePrimitives';
import { ThemeScope, useTheme } from '@native/theme/ThemeProvider';
import { ProfileView } from './ProfileView';
import { AvatarPicker, BadgePicker, GradientGallery, ThemeChoices } from './ProfilePickers';
import { Hint, IconLabelButton, Kicker, LabeledInput, Panel, SectionPanel, SmallLabel, SquareButton } from './ProfileParts';
import { useMyProfile } from './useMyProfile';

/** components/profile/ProfileCustomizer.tsx: profile customisation with a live preview in the chosen profile theme. Saves only when asked. */
export function ProfileCustomizer() {
  const me = useMyProfile();
  const [draft, setDraft] = useState<ProfileDetails | null>(null), [name, setName] = useState(''), [avatarId, setAvatarId] = useState(''), [username, setUsername] = useState('');
  const [remote, setRemote] = useState<{ name: string; status: UsernameStatus } | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState('');
  const loaded = me.loaded && !!me.details && !!me.identity;
  if (loaded && !draft) { setDraft(me.details); setName(me.identity!.displayName); setAvatarId(me.identity!.avatarId); setUsername(me.identity!.username); }
  useEffect(() => { if (me.loaded && (!me.identity || !me.details)) router.replace('/profile' as never); }, [me.loaded, me.identity, me.details]);
  const usernameChanged = !!me.identity && username !== me.identity.username, local = usernameChanged ? localUsernameStatus(username) : null;
  useEffect(() => { if (!usernameChanged || local) return; const t = setTimeout(() => usernameStatus(me.client, username).then((status) => setRemote({ name: username, status }), () => {}), 350); return () => clearTimeout(t); }, [username, usernameChanged, local, me.client]);
  const status = local ?? (remote?.name === username ? remote.status : null);
  const { theme } = useTheme(), c = theme.c;
  if (!draft || !me.identity) return <Screen title="Customize profile" back><SmallLabel>Laying out your fabrics…</SmallLabel></Screen>;
  const identity = me.identity;
  const set = (patch: Partial<ProfileDetails>) => { setDraft({ ...draft, ...patch }); setSaved(''); };
  const dirty = JSON.stringify(draft) !== JSON.stringify(me.details) || name !== identity.displayName || avatarId !== identity.avatarId || usernameChanged;
  const canSave = dirty && name.trim().length > 0 && (!usernameChanged || status === 'available');
  async function save() {
    if (!canSave || busy) return; setBusy(true); setError('');
    try {
      await saveProfileDetails(me.client, me.userId, { ...draft!, badges: normalizeBadges(draft!.badges) });
      if (name !== identity.displayName || avatarId !== identity.avatarId) await updateIdentity(me.client, me.userId, { displayName: name, avatarId });
      if (usernameChanged) await changeUsername(me.client, username);
      await me.reload(); setSaved('Saved. Your profile is updated.');
    } catch (cause) { setError(cause instanceof Error && /taken|reserved|invalid/.test(cause.message) ? 'That username isn’t available. Try another.' : 'That didn’t save. Please try again.'); } finally { setBusy(false); }
  }
  const sections = draft.sections, moveSection = (i: number, by: number) => { const list = [...sections]; let j = i + by; while (list[j]?.id === 'badges') j += by; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; set({ sections: list }); };
  const chosen = normalizeBadges(draft.badges), first = sections.findIndex((x) => x.id !== 'badges'), last = sections.map((x) => x.id !== 'badges').lastIndexOf(true);
  return <ThemeScope id={draft.theme}><Screen title="Customize profile" back>
    {/* .muse-customizer-bar: state and Save */}
    <Panel gap={10} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12 }}>
      <IconLabelButton icon="arrow" flip label="My profile" onPress={() => router.back()} />
      <Text accessibilityLiveRegion="polite" style={{ flex: 1, minWidth: 90, textAlign: 'right', fontSize: 13.1, color: c.muted }}>{saved || (dirty ? 'Unsaved changes' : '')}</Text>
      <MuseButton primary label={busy ? 'Saving…' : 'Save profile'} disabled={!canSave || busy} onPress={() => void save()} />
    </Panel>
    {error ? <Hint tone="error">{error}</Hint> : null}
    {/* On a phone the live preview comes first (order:-1 under 1100px). */}
    <View accessibilityLabel="Live preview" style={{ gap: 8 }}><SmallLabel>Live preview · how friends will see it</SmallLabel>
      <ProfileView data={{ creator: identity.creator, displayName: name || 'Your name', username, avatarId, tagline: draft.tagline, bio: draft.bio, bannerGradient: draft.bannerGradient, sections: draft.sections, badges: draft.badges, showcases: me.showcases.filter((s) => s.visibility === 'friends').map((s) => ({ id: s.id, title: s.title, description: s.description, icon: s.icon, gradient: s.gradient, layout: s.layout, items: s.items.filter((i) => i.sourceState === 'ok').map((i) => ({ id: i.id, display: i.display, note: i.note })) })) }}
        emptyShowcases={<Hint>Showcases you share with friends appear here.</Hint>} />
    </View>
    <SectionPanel title="Your portrait"><AvatarPicker value={avatarId} size={58} onChange={(id) => { setAvatarId(id); setSaved(''); }} /></SectionPanel>
    <SectionPanel title="Name and words">
      <LabeledInput label="Display name" maxLength={60} value={name} onChangeText={(v) => { setName(v); setSaved(''); }} />
      <LabeledInput label="Username" prefix="@" maxLength={30} value={username} autoCapitalize="none" autoCorrect={false} spellCheck={false} onChangeText={(v) => { setUsername(v.toLowerCase()); setSaved(''); }} hint={<Hint tone={!usernameChanged ? undefined : status === 'available' ? 'ok' : status ? 'error' : undefined}>{!usernameChanged ? 'Friends find you by this. Changing it keeps your friendships.' : status ? usernameHint[status] : 'Checking…'}</Hint>} />
      <LabeledInput label="Tagline" maxLength={120} value={draft.tagline} placeholder="Collector of small wonders" onChangeText={(v) => set({ tagline: v })} />
      <LabeledInput label="About me" multiline maxLength={600} value={draft.bio} placeholder="A few lines for your friends." onChangeText={(v) => set({ bio: v })} hint={<Hint>{draft.bio.length}/600</Hint>} />
    </SectionPanel>
    <SectionPanel title="Profile theme"><Hint>Friends see your profile in this theme; your own Muse keeps its theme.</Hint><ThemeChoices value={draft.theme} onChange={(id) => set({ theme: id as ThemeId })} /></SectionPanel>
    <SectionPanel title="Banner"><GradientGallery label="Banner gradient" value={draft.bannerGradient} creator={identity.creator} onChange={(id) => set({ bannerGradient: id })} /></SectionPanel>
    <SectionPanel title="Badges"><Hint>Pick up to {MAX_BADGES} that are painfully, specifically you. They sit beside your name, and they’re decorative: never earned or tracked. {chosen.length}/{MAX_BADGES} chosen.</Hint><BadgePicker chosen={chosen} onChange={(next) => set({ badges: next })} /></SectionPanel>
    <SectionPanel title="Arrangement">
      <View style={{ gap: 6 }}>{sections.map((s, i) => s.id === 'badges' ? null : <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        <Text style={{ flex: 1, fontSize: 15, color: c.text }}>{sectionLabels[s.id]}</Text>
        <SquareButton label={`Move ${sectionLabels[s.id]} up`} glyph="↑" disabled={i === first} onPress={() => moveSection(i, -1)} />
        <SquareButton label={`Move ${sectionLabels[s.id]} down`} glyph="↓" disabled={i === last} onPress={() => moveSection(i, 1)} />
        <WebCheck label="Show" checked={!s.hidden} onChange={(on) => set({ sections: sections.map((x) => (x.id === s.id ? { ...x, hidden: !on } : x)) })} />
      </View>)}</View>
      <WebCheck label="Show my badges beside my name" checked={!sections.find((x) => x.id === 'badges')?.hidden} onChange={(on) => set({ sections: sections.map((x) => (x.id === 'badges' ? { ...x, hidden: !on } : x)) })} />
    </SectionPanel>
    <SectionPanel title="Sharing">
      <MuseSegmented label="Who can see your profile" value={draft.visibility} options={[{ id: 'private', label: 'Only me' }, { id: 'friends', label: 'Share with friends' }]} onChange={(v) => set({ visibility: v as ProfileDetails['visibility'] })} fill />
      <Hint>{draft.visibility === 'friends' ? 'Friends see your profile and the Showcases you mark for friends. Drafts and private Showcases stay with you.' : 'Nobody else can see your profile. Your Showcases stay private too.'} Muse never has a public directory.</Hint>
    </SectionPanel>
  </Screen></ThemeScope>;
}
