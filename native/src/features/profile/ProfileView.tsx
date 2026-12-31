import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { gradientById, gradientCss } from '@/lib/profile/gradients';
import type { ProfileSection, ShowcaseLayout } from '@/lib/profile/model';
import { badgeAccent, badgeById, normalizeBadges, type ProfileBadge } from '@/lib/profile/badges';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { BannerPaint } from '@native/components/BannerPaint';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { MuseStar, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { solidTag, solidTone } from '@native/features/mindspace/MindspaceArchive';
import { ShowcaseItemCard, type ShowcasePaint, type ShowcaseViewItem } from './ShowcaseItem';

/* Ports of components/profile/ProfileView.tsx + ShowcaseView.tsx, styled from Profile.css at phone width (≤760: identity centred). */

export type ShowcaseViewData = { id: string; title: string; description: string; icon: string; gradient: string; layout: ShowcaseLayout; items: ShowcaseViewItem[] };
export type ProfileViewData = { creator?: boolean; displayName: string; username: string; avatarId: string; tagline: string; bio: string; bannerGradient: string; sections: ProfileSection[]; badges: string[]; showcases: ShowcaseViewData[] };

export const paintFor = (gradient: string): ShowcasePaint => { const p = gradientById(gradient); return { gradient: gradientCss(gradient), glow: p.stops[Math.floor(p.stops.length / 2)] }; };
/** The banner's MuseStars, painted white (.muse-profile-banner>svg{color:#fff}). */
const WhiteStar = ({ size }: { size: number }) => <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="#fff" /></Svg>;
const fill = { position: 'absolute' as const, left: 0, top: 0, right: 0, bottom: 0 };

/** .muse-badge: the outline pill with its icon; the border carries the category accent. */
/** `.muse-badge`: an outline in the category accent; app/solid-tags.css then fills every unpressed badge solid, its tone rotating by position (`index`). */
export function BadgePill({ badge, size = 16, trailing, selected, dim, index }: { badge: ProfileBadge; size?: number; trailing?: React.ReactNode; selected?: boolean; dim?: boolean; index?: number }) {
  const { theme } = useTheme(), c = theme.c, a = badgeAccent(badge.category);
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: '100%', minHeight: 34, paddingVertical: 6, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: selected ? a : mixColor(a, 0.8), backgroundColor: c.surface, ...(index !== undefined && !selected ? solidTag(theme, solidTone(theme, index)) : null), opacity: dim ? 0.42 : 1, ...(selected ? { shadowColor: a, shadowOpacity: 0.45, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } } : {}) }}>
    <Icon name={badge.icon} size={size} prismatic /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.1, lineHeight: 16.4, color: c.text, flexShrink: 1 }}>{badge.label}</Text>{trailing}
  </View>;
}

/** The creator's mark beside her name: gold foil, a crown and a star. One of one. */
function CreatorTag() {
  // Profile.css: a sheen sweeps across every 5.5s (after a 1s start; idle for the first 62%) and the ✦ pulses every 2.6s.
  const sheen = useRef(new Animated.Value(0)).current, star = useRef(new Animated.Value(0)).current, [w, setW] = useState(0);
  useEffect(() => {
    let loops: Animated.CompositeAnimation[] = [], cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loops = [
        Animated.sequence([Animated.delay(1000), Animated.loop(Animated.timing(sheen, { toValue: 1, duration: 5500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }))]),
        Animated.loop(Animated.sequence([Animated.timing(star, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(star, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true })])),
      ];
      loops.forEach((l) => l.start());
    }).catch(() => undefined);
    return () => { cancelled = true; loops.forEach((l) => l.stop()); };
  }, [sheen, star]);
  const band = w * 1.8;
  return <View accessibilityLabel="The creator of Muse" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(122,78,10,.55)', shadowColor: '#f5b52e', shadowOpacity: 0.75, shadowRadius: 7, shadowOffset: { width: 0, height: 4 } }}>
    <LinearGradient colors={['#8a5a12', '#d99a2b', '#ffe9a6', '#f5b52e', '#fff6d6', '#c98a12', '#ffd978', '#a8701a']} locations={[0, 0.14, 0.3, 0.46, 0.58, 0.74, 0.88, 1]} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingLeft: 10, paddingRight: 13 }}>
      {w ? <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -6, bottom: -6, left: -w * 0.4, width: band, transform: [{ translateX: sheen.interpolate({ inputRange: [0, 0.62, 1], outputRange: [-band * 0.8, -band * 0.8, band * 0.8] }) }] }}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,.85)', 'rgba(255,255,255,0)']} locations={[0.4, 0.5, 0.6]} start={{ x: 0, y: 0.45 }} end={{ x: 1, y: 0.55 }} style={{ flex: 1 }} />
      </Animated.View> : null}
      <Svg width={15} height={15} viewBox="0 0 24 24"><Path d="M3 8.5 7.5 12 12 5l4.5 7L21 8.5 19 18H5Z" fill="#3a1640" /><Circle cx={3} cy={8} r={1.6} fill="#3a1640" /><Circle cx={12} cy={4.4} r={1.6} fill="#3a1640" /><Circle cx={21} cy={8} r={1.6} fill="#3a1640" /></Svg>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.84, lineHeight: 13, letterSpacing: 1.9, textTransform: 'uppercase', color: '#3a1640' }}>Creator</Text>
      <Animated.Text style={{ position: 'absolute', top: -1, right: 3, fontSize: 9.9, color: '#fff', textShadowColor: '#f5b52e', textShadowRadius: 6, opacity: star.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }), transform: [{ scale: star.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }] }}>✦</Animated.Text>
    </LinearGradient>
  </View>;
}

/** A Showcase as visitors see it: a gradient-framed exhibit with one of five layouts. */
export function ShowcaseView({ showcase, actions, emptyHint }: { showcase: ShowcaseViewData; actions?: React.ReactNode; emptyHint?: React.ReactNode }) {
  const { theme } = useTheme(), c = theme.c, paint = paintFor(showcase.gradient), items = showcase.items;
  const withArt = items.filter((i) => i.display.image), withoutArt = items.filter((i) => !i.display.image);
  const grid = (list: ShowcaseViewItem[], gap = 16) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>{list.map((item) => <View key={item.id} style={{ width: '47%', flexGrow: 1, maxWidth: '50%' }}><ShowcaseItemCard item={item} variant="tile" paint={paint} /></View>)}</View>;
  const cards = (list: ShowcaseViewItem[]) => <View style={{ gap: 12 }}>{list.map((item) => <ShowcaseItemCard key={item.id} item={item} variant="card" paint={paint} />)}</View>;
  return <View accessibilityLabel={showcase.title} style={{ borderRadius: 24, shadowColor: paint.glow, shadowOpacity: 0.14, shadowRadius: 20, shadowOffset: { width: 0, height: 14 } }}>
    {/* ::before — the 2.5px gradient frame */}
    <View style={{ borderRadius: 24, overflow: 'hidden', padding: 2.5 }}>
      <CssGradient css={paint.gradient} style={fill} />
      <View style={{ borderRadius: 21.5, backgroundColor: c.surface, padding: 16, gap: 16 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(paint.glow, 0.16, c.surface), borderWidth: 1.5, borderColor: mixColor(paint.glow, 0.55) }}><Icon name={showcase.icon || 'sparkle'} size={22} prismatic /></View>
          <View style={{ flex: 1, flexBasis: 200, minWidth: 0 }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontStyle: 'italic', fontSize: 21.6, lineHeight: 24.8, color: c.text }}>{showcase.title}</Text>
            {showcase.description ? <Text style={{ marginTop: 4, fontSize: 14.7, lineHeight: 20, color: c.muted }}>{showcase.description}</Text> : null}
          </View>
          {actions}
        </View>
        {!items.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 26, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border }}>{emptyHint ?? <><MuseStar size={18} /><Text style={{ color: c.muted }}>Waiting for its first treasure.</Text></>}</View>
          : showcase.layout === 'spotlight' ? <View style={{ gap: 16 }}><ShowcaseItemCard item={items[0]} variant="feature" paint={paint} />{items.length > 1 ? grid(items.slice(1), 14) : null}</View>
          : showcase.layout === 'shelf' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={`${showcase.title}, scroll for more`} contentContainerStyle={{ gap: 16, paddingBottom: 6 }} snapToInterval={156} decelerationRate="fast">{items.map((item) => <View key={item.id} style={{ width: 140 }}><ShowcaseItemCard item={item} variant="tile" paint={paint} /></View>)}</ScrollView>
          : showcase.layout === 'cards' ? cards(items)
          // Gallery and Mixed compose the same way: image-led tiles in a grid, then text-led items as roomy cards.
          : <View style={{ gap: 16 }}>{withArt.length ? grid(withArt) : null}{withoutArt.length ? cards(withoutArt) : null}</View>}
      </View>
    </View>
  </View>;
}

/** The profile as a little museum: banner, portrait, an introduction, badges and the Showcases themselves. */
export function ProfileView({ data, toolbar, bannerAction, showcaseActions, emptyShowcases, hiddenNote = false }: { data: ProfileViewData; toolbar?: React.ReactNode; bannerAction?: React.ReactNode; showcaseActions?: (id: string) => React.ReactNode; emptyShowcases?: React.ReactNode; hiddenNote?: boolean }) {
  const { theme } = useTheme(), c = theme.c;
  const sections = data.sections.filter((s) => !s.hidden || hiddenNote);
  const badges = normalizeBadges(data.badges).map((id) => badgeById(id)).filter((b): b is ProfileBadge => !!b);
  const badgeSection = data.sections.find((s) => s.id === 'badges'), showBadges = badges.length > 0 && (!badgeSection?.hidden || hiddenNote);
  const hiddenLabel = <Text style={{ marginBottom: 6, fontFamily: fonts.uiSemibold, fontSize: 12, letterSpacing: 1.44, textTransform: 'uppercase', color: c.muted }}>Hidden from friends</Text>;
  const block = (section: ProfileSection) => {
    const muted = section.hidden ? { opacity: 0.55 } : null;
    if (section.id === 'about') return data.bio || section.hidden ? <View key="about" accessibilityLabel="About me" style={[{ paddingHorizontal: 4, paddingVertical: 4 }, muted]}>{section.hidden ? hiddenLabel : null}{data.bio ? <Text style={{ fontFamily: fonts.reading ?? fonts.editorial, fontSize: 17.3, lineHeight: 27, color: c.text }}>{data.bio}</Text> : <Text style={{ fontSize: 12.8, color: c.muted }}>No introduction yet.</Text>}</View> : null;
    if (section.id === 'badges') return null; // Badges live in the identity area, beside the name and tagline.
    return <View key="showcases" accessibilityLabel="Showcases" style={[{ gap: 22 }, muted]}>{section.hidden ? hiddenLabel : null}
      {data.showcases.length ? data.showcases.map((s) => <ShowcaseView key={s.id} showcase={s} actions={showcaseActions?.(s.id)} />) : emptyShowcases}
    </View>;
  };
  return <View accessibilityLabel={`${data.displayName}'s profile`} style={{ gap: 26 }}>
    <View style={{ ...theme.lift, borderRadius: 24, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><CardSky />
      <View style={{ height: 130, overflow: 'hidden' }}>
        <BannerPaint id={data.bannerGradient} style={fill} />
        {/* ::after — a soft top-right highlight and a fade into the page */}
        <CssGradient css={`radial-gradient(60% 90% at 80% 10%,rgba(255,255,255,.28),transparent 60%),radial-gradient(40% 60% at 10% 100%,rgba(0,0,0,.25),transparent 70%),linear-gradient(transparent 55%,${mixColor(c.background, 0.45)})`} style={fill} />
        <View style={{ position: 'absolute', left: '12%', top: '24%', opacity: 0.85 }}><WhiteStar size={16} /></View>
        <View style={{ position: 'absolute', left: '30%', top: '58%', opacity: 0.85 }}><WhiteStar size={10} /></View>
        <View style={{ position: 'absolute', right: '14%', top: '30%', opacity: 0.85 }}><WhiteStar size={22} /></View>
      </View>
      {bannerAction ? <View style={{ position: 'absolute', top: 14, right: 14, zIndex: 2 }}>{bannerAction}</View> : null}
      <View style={{ alignItems: 'center', paddingHorizontal: 18, paddingBottom: 18, gap: 6 }}>
        <View style={{ marginTop: -62, borderRadius: 999, padding: data.creator ? 0 : 5, backgroundColor: c.surface, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 15, shadowOffset: { width: 0, height: 10 } }}><MuseAvatar id={data.avatarId} size={124} label={`${data.displayName}'s avatar`} creator={data.creator} /></View>
        <View style={{ alignItems: 'center', paddingTop: 16, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 14, rowGap: 8 }}><Text accessibilityRole="header" center style={{ fontFamily: fonts.display ?? fonts.editorialTitle, fontSize: 32, lineHeight: 36, color: c.text }}>{data.displayName}</Text>{data.creator ? <CreatorTag /> : null}</View>
          <Text style={{ marginTop: 2, fontFamily: fonts.uiSemibold, fontSize: 14.4, letterSpacing: 0.29, color: c.secondary }}>@{data.username}</Text>
          {data.tagline ? <Text center style={{ marginTop: 8, fontFamily: fonts.editorialItalic, fontStyle: 'italic', fontSize: 17.6, lineHeight: 24, color: c.muted }}>{data.tagline}</Text> : null}
        </View>
        {showBadges ? <View accessibilityLabel={badgeSection?.hidden ? 'Badges (hidden from friends)' : 'Badges'} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 2, opacity: badgeSection?.hidden ? 0.55 : 1 }}>{badges.map((b, i) => <BadgePill key={b.id} badge={b} index={i} />)}</View> : null}
        {toolbar ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 10 }}>{toolbar}</View> : null}
      </View>
    </View>
    <View style={{ gap: 26 }}>{sections.map(block)}</View>
  </View>;
}
