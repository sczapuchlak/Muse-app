import React from 'react';
import { Image, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { ShowcaseDisplay } from '@/lib/profile/adapters';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { mixColor } from '@native/components/MusePrimitives';
import { RatingStars } from '@native/features/books/Library';
import { solidTag } from '@native/features/mindspace/MindspaceArchive';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

export type ShowcaseViewItem = { id: string; display: ShowcaseDisplay; note?: string; missing?: boolean };
/** ShowcaseView.tsx kindLabel / kindIcon. */
export const kindLabel: Record<string, string> = { book: 'Book', movie: 'Film', tv: 'Series', game: 'Game', curated: 'List', 'tarot-card': 'Tarot', 'dream-symbol': 'Dream symbol', ritual: 'Ritual', 'side-quest': 'Side quest', victory: 'Little victory', 'money-milestone': 'Milestone' };
export const kindIcon: Record<string, string> = { book: 'book', movie: 'film', tv: 'television', game: 'gamepad', 'tarot-card': 'tarot', 'dream-symbol': 'dreams', 'side-quest': 'wand' };
/** The exhibit's paint: `--showcase-gradient` (CSS layers) and `--showcase-glow` (one colour). */
export type ShowcasePaint = { gradient: string; glow: string };

/**
 * ShowcaseView.tsx ItemCard (Profile.css .muse-showcase-item): `card` = 48px prismatic glyph tile (or a 54px cover)
 * beside the copy with the exhibit's 4px gradient edge; `feature` = cover art beside larger copy on a 7% glow wash;
 * `tile` = 2:3 art or a gradient-edged cover with the title in italic Fraunces, copy below.
 */
export function ShowcaseItemCard({ item, variant, paint }: { item: ShowcaseViewItem; variant: 'tile' | 'card' | 'feature'; paint: ShowcasePaint }) {
  const { theme } = useTheme(), c = theme.c, d = item.display, glow = paint.glow;
  const date = d.date ? new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : null;
  const icon = d.glyph || kindIcon[d.kind ?? ''] || 'sparkle';
  const art = (width: number, radius = 10) => <View style={{ width, aspectRatio: 2 / 3, borderRadius: d.kind === 'tarot-card' ? 8 : radius, overflow: 'hidden', backgroundColor: c.surfaceControl, shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 8 } }}>
    <Image source={{ uri: d.image }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors /></View>;
  const copy = <View style={{ gap: 3, minWidth: 0, flex: variant === 'tile' ? undefined : 1 }}>
    {d.kind ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.56, letterSpacing: 1.27, textTransform: 'uppercase', color: c.secondary }}>{kindLabel[d.kind] ?? ''}</Text> : null}
    <Text style={{ fontFamily: fonts.editorialTitle, fontSize: variant === 'feature' ? 20.8 : 16, lineHeight: (variant === 'feature' ? 20.8 : 16) * 1.25, color: c.text }}>{d.title}</Text>
    {d.subtitle ? <Text style={{ fontSize: 13.6, color: c.muted }}>{d.subtitle}</Text> : null}
    {d.status || d.rating || date || d.meta?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      {d.status ? <View style={{ paddingVertical: 2, paddingHorizontal: 9, borderRadius: 999, borderWidth: 1, ...solidTag(theme, c.primary) }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.52, letterSpacing: 0.23, color: c.text }}>{d.status}</Text></View> : null}
      {d.rating ? <RatingStars value={d.rating} /> : null}
      {/* "·" sits between neighbouring non-pill parts (stars, date, meta). */}
      {[date, ...(d.meta ?? [])].filter(Boolean).map((m, i) => <Text key={`${m}`} style={{ fontSize: 12.48, color: c.muted }}>{i > 0 || d.rating ? '·  ' : ''}{m}</Text>)}
    </View> : null}
    {typeof d.progress === 'number' ? <View accessibilityRole="image" accessibilityLabel={`${d.progress}% complete`} style={{ height: 6, borderRadius: 999, backgroundColor: c.surfaceControl, overflow: 'hidden' }}>
      <CssGradient css={paint.gradient} style={{ width: `${d.progress}%`, height: '100%', borderRadius: 999 }} radius={999} /></View> : null}
    {item.note ? <Text style={{ marginTop: 2, fontFamily: fonts.editorialItalic, fontStyle: 'italic', fontSize: 14.4, color: c.text }}>“{item.note}”</Text> : null}
    {item.missing ? <Text style={{ fontSize: 12, color: c.muted }}>Its source was removed. Friends no longer see this.</Text> : null}
  </View>;

  if (variant === 'card') return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingRight: 16, paddingLeft: 19, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.surfaceSubtle, 0.6), overflow: 'hidden', opacity: item.missing ? 0.55 : 1 }}>
    <CssGradient css={paint.gradient} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, opacity: 0.9 }} />
    {d.image ? art(54) : <View style={{ width: 48, height: 48, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: mixColor(glow, 0.35) }}>
      <CssGradient css={`radial-gradient(circle at 30% 25%,${mixColor(glow, 0.3)},${mixColor(glow, 0.08, c.surfaceSubtle)})`} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      <Icon name={icon} size={22} prismatic /></View>}
    {copy}
  </View>;
  if (variant === 'feature') return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, padding: 14, borderRadius: 18, backgroundColor: mixColor(glow, 0.07), opacity: item.missing ? 0.55 : 1 }}>
    {d.image ? art(120) : <Cover title={d.title} icon={icon} paint={paint} width={120} />}{copy}
  </View>;
  return <View style={{ gap: 8, opacity: item.missing ? 0.55 : 1 }}>{d.image ? art(130) : <Cover title={d.title} icon={icon} paint={paint} width={130} />}{copy}</View>;
}

/** .muse-showcase-cover: a 2:3 glow-tinted board with the 7px gradient spine, the glyph at the top and the title in italic Fraunces. */
function Cover({ title, icon, paint, width }: { title: string; icon: string; paint: ShowcasePaint; width: number }) {
  const { theme } = useTheme(), c = theme.c;
  return <View style={{ width, aspectRatio: 2 / 3, borderRadius: 10, overflow: 'hidden', padding: 14, paddingLeft: 12, justifyContent: 'space-between', borderWidth: 1, borderColor: mixColor(paint.glow, 0.45), shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 8 } }}>
    <LinearGradient colors={[mixColor(paint.glow, 0.38, c.surfaceSubtle), mixColor(paint.glow, 0.1, c.surfaceSubtle)]} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
    <CssGradient css={paint.gradient} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 7, opacity: 0.85 }} />
    <Icon name={icon} size={30} prismatic />
    <Text numberOfLines={5} style={{ fontFamily: fonts.editorialItalic, fontStyle: 'italic', fontSize: 16.8, lineHeight: 20.16, color: c.text }}>{title}</Text>
  </View>;
}
