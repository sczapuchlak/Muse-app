import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { categories, categoryInfo, type Category } from '@/lib/inner-compass/categories';
import { counts, relatedIds, sortDiscoveries, seeded, type Discovery } from '@/lib/inner-compass/model';
import { featured as pickFeatured, themes, type Exploration } from '@/lib/inner-compass/library';
import { hasWords } from '@/lib/inner-compass/manifesto';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { Card } from '@native/components/Surfaces';
import { tap } from '@native/components/Controls';
import { MuseSegmented } from '@native/components/MuseSegmented';
import { EntryCarousel } from '@native/components/EntryCarousel';
import { LinearGradient } from 'expo-linear-gradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useTone } from '../atlas/parts';
import { C, addDiscovery, useCompass } from './store';
import { CompassSky } from './CompassSky';
import { kickerInk, CategoryMark, DiscoveryCard, Kicker, KickerText, QuickAdd, QuietBox, plural, shortDate, useCompassInk, Wash } from './parts';
import { Collections } from './Collections';
import { DiscoveryDetail } from './DiscoveryDetail';
import { WordGarden } from './WordGarden';
import { ExplorationSession, Explorations, ThemeMark, useThemeInk } from './Explorations';
import { Evolution } from './Evolution';
import { Manifesto, GradientText } from './Manifesto';

export const compassSpaces = [
  { id: 'overview', label: 'Overview' }, { id: 'collections', label: 'Collections' }, { id: 'explore', label: 'Explorations' },
  { id: 'evolution', label: 'Evolution' }, { id: 'manifesto', label: 'Manifesto' },
] as const;
type Space = (typeof compassSpaces)[number]['id'];
const realms = [{ value: 'world', label: 'My Inner World' }, { value: 'chapters', label: 'My Chapters' }, { value: 'experiences', label: 'My Experiences' }] as const;
export type Realm = (typeof realms)[number]['value'];
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/**
 * InnerCompass.tsx: three views (My Inner World, My Chapters, My Experiences); My Inner World has five sections.
 * Chapters and Experiences render through `stories` so their pages can live in their own module.
 */
export function InnerCompass({ today, stories, initial }: { today: string; stories: (realm: 'chapters' | 'experiences', setRealm: (r: 'chapters' | 'experiences') => void) => React.ReactNode; initial?: { realm?: string; space?: string; d?: string } }) {
  const s = useCompass();
  const { theme } = useTheme();
  const [realm, setRealm] = useState<Realm>(initial?.realm === 'chapters' || initial?.realm === 'experiences' ? initial.realm : 'world');
  const [space, setSpace] = useState<Space>(compassSpaces.find((x) => x.id === initial?.space)?.id ?? 'overview');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(initial?.d ?? null), [evolve, setEvolve] = useState(false);
  const [garden, setGarden] = useState<'values' | 'character' | null>(null), [session, setSession] = useState<{ key?: string; id?: string } | null>(null);
  const open = openId ? s.discoveries.find((d) => d.id === openId) : undefined;
  const recentlyDone = useMemo(() => new Set(s.responses.filter((r) => r.completedOn >= addDays(today, -14)).map((r) => r.explorationKey)), [s.responses, today]);
  const featured = useMemo(() => pickFeatured(today, recentlyDone), [today, recentlyDone]);
  const openDiscovery = (id: string) => { setSession(null); setEvolve(false); setOpenId(id); };
  const toCollection = (c: Category | 'all') => { setSpace('collections'); setCategory(c); setOpenId(null); };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        {/* .muse-compass-realms[data-scroll]: one row that scrolls sideways on a phone, never a wrapped second row. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingRight: 24 }}>
          {/* .muse-segmented.muse-compass-realms: one row that never wraps (MuseSegmented wraps, and on iOS the wrapped
              "My Experiences" fell outside the scroller and vanished). Pills 40pt, 14.08 semibold, 16 side padding. */}
          <View accessibilityRole="tablist" accessibilityLabel="Inner Compass views" style={{ flexDirection: 'row', flexWrap: 'nowrap', gap: 3, padding: 3, borderWidth: 1, borderColor: theme.c.border, borderRadius: 999, backgroundColor: theme.c.surfaceSubtle }}>
            {realms.map((x) => { const on = realm === x.value; return <Pressable key={x.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setRealm(x.value)} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: on ? theme.c.selectedBorder : 'transparent', overflow: 'hidden' }}>
              {on && theme.selected ? <LinearGradient {...theme.selected} style={{ position: 'absolute', inset: 0 }} /> : null}
              <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 14.08, color: on ? theme.c.selectedText : theme.c.muted }}>{x.label}</Text></Pressable>; })}
          </View>
        </ScrollView>
        {realm === 'world' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 2, paddingRight: 24 }}>
          {compassSpaces.map((x) => { const on = space === x.id; return (
            <Pressable key={x.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tap(); setSpace(x.id); setCategory('all'); setOpenId(null); }} style={{ minHeight: 34, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 999 }}>
              <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.5, color: on ? theme.c.text : theme.c.muted }}>{x.label}</Text>
              {on ? <View style={{ position: 'absolute', left: 12, right: 12, bottom: 3, height: 2, borderRadius: 1, backgroundColor: theme.c.secondary }} /> : null}
            </Pressable>
          ); })}
        </ScrollView> : null}
      </View>

      {realm !== 'world' ? stories(realm, setRealm)
        : !s.loaded ? <Text variant="meta" tone="muted">Opening your Inner World…</Text>
        : s.error && !s.discoveries.length && !s.responses.length ? <QuietBox>{s.error}</QuietBox>
        : <>
          {space === 'overview' ? <Overview today={today} invite={featured} onOpen={openDiscovery} onCollection={toCollection} onSpace={(x) => { setSpace(x); setCategory('all'); }} onBegin={(key) => setSession({ key })} /> : null}
          {space === 'collections' ? <Collections category={category} onCategory={setCategory} onOpen={openDiscovery} onGarden={setGarden} /> : null}
          {space === 'explore' ? <Explorations featured={featured} onBegin={(key) => setSession({ key })} onRevisit={(id) => setSession({ id })} /> : null}
          {space === 'evolution' ? <Evolution onOpen={openDiscovery} onEvolve={(id) => { setEvolve(true); setOpenId(id); }} /> : null}
          {space === 'manifesto' ? <Manifesto /> : null}
        </>}

      {open ? <DiscoveryDetail key={open.id} d={open} today={today} onClose={() => { setOpenId(null); setEvolve(false); }} onOpen={openDiscovery} initialMode={evolve ? 'evolve' : 'view'} /> : null}
      {openId && s.loaded && !open ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 10, borderRadius: 12, backgroundColor: theme.c.surfaceSubtle }}><Text style={{ fontSize: 13.5, color: theme.c.text }}>That discovery is no longer in your Inner World.</Text><Text style={{ color: theme.c.link, fontFamily: fonts.uiSemibold, fontSize: 13.5 }} onPress={() => setOpenId(null)}>Dismiss</Text></View> : null}
      {garden ? <WordGarden kind={garden} onClose={() => setGarden(null)} /> : null}
      {session ? <ExplorationSession explorationKey={session.key} responseId={session.id} today={today} onClose={() => setSession(null)} onOpen={openDiscovery} /> : null}
    </View>
  );
}

type Lately = 'recent' | 'significant' | 'evolved';
/** The landing: a star chart of the six collections, a way to add in seconds, and gentle doors in. */
function Overview({ today, invite, onOpen, onCollection, onSpace, onBegin }: { today: string; invite: Exploration; onOpen: (id: string) => void; onCollection: (c: Category) => void; onSpace: (s: Space) => void; onBegin: (key: string) => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const tone = useTone(), inkOf = useCompassInk(), themeInk = useThemeInk();
  const current = s.discoveries.filter((d) => !d.archivedAt), n = counts(s.discoveries);
  const [lately, setLately] = useState<Lately>('recent');
  const latelyList = useMemo(() => (lately === 'significant' ? sortDiscoveries(current.filter((d) => d.favorite), 'recent') : lately === 'evolved' ? sortDiscoveries(current.filter((d) => d.evolvedAt), 'evolved') : sortDiscoveries(current, 'recent').slice(0, 24)), [current, lately]);
  const line = useMemo(() => {
    const pool = current.filter((d) => d.favorite && (d.category === 'philosophy' || d.category === 'values' || d.category === 'beliefs'));
    const from = pool.length ? pool : current.filter((d) => d.category === 'philosophy');
    return from.length ? from[Math.floor(seeded(today) * from.length)] : undefined;
  }, [current, today]);
  const empty = current.length === 0;
  const manifesto = s.manifesto, started = manifesto.revision > 0 && hasWords(manifesto.blocks);
  const wide = width >= 900, phone = width < 640;
  const fg = theme.c.text;
  const stars = [[8, 18, 1], [26, 86, 1.2], [47, 9, 1], [62, 92, 1.4], [93, 40, 1], [40, 56, 1]] as const;
  const lineInk = line ? inkOf(line.category).ink : theme.c.secondary;
  const inv = themeInk(invite.category), mani = { ink: tone(7), inkB: tone(2) };
  const door = (ink: string, inkB: string, children: React.ReactNode) => (
    <View style={{ flex: 1, borderRadius: 22, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceRaised, overflow: 'hidden' }}>
      <CssGradient css={`linear-gradient(90deg, ${ink}, ${inkB})`} style={{ height: 3 }} />
      <View style={{ padding: 16, gap: 8, flex: 1 }}>{children}</View>
    </View>
  );
  return (
    <View style={{ gap: 14 }}>
      <View style={{ borderRadius: phone ? 22 : 28, borderWidth: 1, borderColor: theme.c.border, borderTopColor: theme.c.edge ?? theme.c.border, overflow: 'hidden' }}>
        <Wash css={`radial-gradient(100% 80% at 96% 4%, ${mixColor(tone(8), 0.2)}, transparent 62%), radial-gradient(90% 90% at 0% 100%, ${mixColor(tone(1), 0.14)}, transparent 60%), ${theme.c.surfaceRaised}`} style={{ padding: phone ? 16 : 26 }}>
          {stars.map(([x, y, r], i) => <View key={i} pointerEvents="none" style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: fg, opacity: x < 35 ? 0.45 * (x / 35) : 0.45 }} />)}
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 18, alignItems: wide ? 'center' : 'stretch' }}>
            <View style={{ flex: wide ? 1.05 : undefined, gap: 12 }}>
              <Kicker>Inner Compass</Kicker>
              <Text style={{ fontFamily: fonts.display, fontSize: phone ? 36 : 48, lineHeight: phone ? 36 : 47, letterSpacing: -0.7, color: fg }}>My Inner World</Text>
              <Text style={{ fontSize: 15, lineHeight: 23, color: theme.c.muted }}>{empty ? 'What you value, who you are, what you believe and how you mean to live: a living portrait, written by you, one discovery at a time.' : `A living portrait in ${plural(current.length, 'discovery', 'discoveries')}${s.versions.length ? `, ${plural(s.versions.length, 'change')} of heart kept along the way` : ''}.`}</Text>
              {line ? <View style={{ borderLeftWidth: 3, borderLeftColor: lineInk, borderTopRightRadius: 14, borderBottomRightRadius: 14, overflow: 'hidden' }}>
                <Wash css={`linear-gradient(90deg, ${mixColor(lineInk, 0.12)}, transparent 85%)`} style={{ paddingVertical: 10, paddingLeft: 16, paddingRight: 14 }}>
                  <Pressable accessibilityRole="button" onPress={() => onOpen(line.id)}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18, lineHeight: 25, color: fg }}>{line.title}</Text></Pressable>
                  {line.details.attribution ? <Text style={{ marginTop: 3, fontSize: 12.5, color: theme.c.muted }}>— {line.details.attribution}</Text> : null}
                </Wash>
              </View> : null}
              <QuickAdd compact initial="values" areas={s.areas} saving={s.saving} onSave={addDiscovery} heading={<Text style={{ fontFamily: fonts.uiBold, fontSize: 11.52, lineHeight: 11.52, letterSpacing: 1.38, textTransform: 'uppercase', color: kickerInk(theme) }}>Add a discovery</Text>} />
            </View>
            <View style={{ flex: wide ? 1 : undefined, alignItems: 'center' }}><CompassSky discoveries={s.discoveries} links={s.links} onPick={onCollection} size={Math.min(wide ? 440 : 380, width - (phone ? 64 : 100))} /></View>
          </View>
        </Wash>
      </View>

      <View accessibilityLabel="Six collections" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{categories.map((c) => {
        const info = categoryInfo[c], { ink } = inkOf(c), latest = sortDiscoveries(current.filter((d) => d.category === c), 'recent').slice(0, 2);
        return (
          <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${info.title}, ${n[c]}`} onPress={() => onCollection(c)} style={({ pressed }) => ({ width: wide ? '32.2%' : '48.5%', minHeight: phone ? 150 : 178, borderRadius: 22, borderWidth: 1, borderColor: pressed ? mixColor(ink, 0.55, theme.c.border) : theme.c.border, overflow: 'hidden', transform: [{ translateY: pressed ? -2 : 0 }] })}>
            <CssGradient css={`radial-gradient(120% 90% at 100% 0%, ${mixColor(ink, 0.16)}, transparent 58%), ${theme.c.surfaceRaised}`} style={{ flex: 1 }}>
              <View pointerEvents="none" style={{ position: 'absolute', right: -26, bottom: -26, width: 110, height: 110, borderRadius: 55, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(ink, 0.35) }} />
              <View pointerEvents="none" style={{ position: 'absolute', right: -40, bottom: -40, width: 138, height: 138, borderRadius: 69, borderWidth: 14, borderColor: mixColor(ink, 0.05) }} />
              <View pointerEvents="none" style={{ position: 'absolute', right: -54, bottom: -54, width: 166, height: 166, borderRadius: 83, borderWidth: 14, borderColor: mixColor(ink, 0.03) }} />
              <View style={{ flex: 1, gap: 6, paddingVertical: phone ? 12 : 16, paddingHorizontal: phone ? 14 : 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><CategoryMark category={c} size="md" /><GradientText text={String(n[c])} size={30} colors={[fg, ink]} family={fonts.editorial} width={44} /></View>
                <Text style={{ fontFamily: fonts.editorial, fontSize: phone ? 16.5 : 19, lineHeight: phone ? 19 : 22, color: fg }}>{info.title}</Text>
                {!phone ? <Text style={{ fontSize: 13, lineHeight: 19, color: theme.c.muted }}>{info.line}</Text> : null}
                <View style={{ gap: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: mixColor(fg, 0.13) }}>
                  {latest.length ? latest.map((d) => <Text key={d.id} numberOfLines={1} style={{ fontFamily: fonts.editorialItalic, fontSize: 14, color: fg }}>{d.title}</Text>) : <Text numberOfLines={1} style={{ fontFamily: fonts.editorialItalic, fontSize: 14, color: theme.c.muted, opacity: 0.75 }}>{info.statementPlaceholder}</Text>}
                </View>
              </View>
            </CssGradient>
          </Pressable>
        );
      })}</View>

      <Card pad={14}>
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: fg }}>Lately in my Inner World</Text>
            <MuseSegmented label="Show" value={lately} onChange={setLately} options={[{ id: 'recent', label: 'Recent' }, { id: 'significant', label: 'Significant' }, { id: 'evolved', label: 'Evolved' }]} />
          </View>
          {latelyList.length ? <EntryCarousel items={latelyList} label={lately === 'recent' ? 'Recent discoveries' : lately === 'significant' ? 'Significant discoveries' : 'Recently evolved'} minWidth={88} itemKey={(d: Discovery) => d.id} describe={(d: Discovery) => d.title} render={(d: Discovery) => <DiscoveryCard d={d} showCategory minHeight={132} connections={relatedIds(s.links, d.id).length} onOpen={() => onOpen(d.id)} onFavorite={() => void C.save({ ...d, favorite: !d.favorite })} />} />
            : <QuietBox>{lately === 'significant' ? 'Tap the heart on any discovery that feels especially significant, and it gathers here.' : lately === 'evolved' ? 'When your understanding of something changes, Record evolution keeps the earlier words, and the change shows here.' : 'Your first discoveries will gather here.'}</QuietBox>}
        </View>
      </Card>

      <View style={{ flexDirection: phone ? 'column' : 'row', gap: 12 }}>
        {door(inv.ink, inv.inkB, <>
          <Kicker><ThemeMark theme={invite.category} /><KickerText>Today’s exploration · {themes[invite.category].label}</KickerText></Kicker>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 21, lineHeight: 25, color: fg }}>{invite.title}</Text>
          <Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 24, color: mixColor(fg, 0.86) }}>{invite.prompts[0]!.text}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><MuseButton label="Begin" primary height={40} onPress={() => onBegin(invite.key)} /><MuseButton label="All explorations" height={40} onPress={() => onSpace('explore')} /></View>
        </>)}
        {door(mani.ink, mani.inkB, <>
          <Kicker><Icon name="sparkle" size={13} color={theme.c.muted} /><KickerText>Personal Manifesto{started && manifesto.updatedAt ? ` · revised ${shortDate(manifesto.updatedAt)}` : ''}</KickerText></Kicker>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 21, lineHeight: 25, color: fg }}>{started ? manifesto.title : 'A living declaration'}</Text>
          <Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 24, color: mixColor(fg, 0.86) }}>{started ? manifesto.blocks.find((b) => b.kind === 'line' && b.text.trim())?.text ?? 'Your words, set beautifully.' : 'Optional, and entirely yours: your values, character and principles, set like a page worth keeping.'}</Text>
          <View style={{ flexDirection: 'row' }}><MuseButton label={started ? 'Read my manifesto' : 'Begin'} height={40} onPress={() => onSpace('manifesto')} /></View>
        </>)}
      </View>
    </View>
  );
}
