import { CardSky, CardSkyInside } from '@native/components/CardSky';
import React from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@native/components/Text';
import { IconTile } from '@native/components/Icon';
import { KickerText } from '@native/features/envision/compass/parts';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * The journal pattern (components/design/MuseJournal + app/journals.css), shared by the Tarot Reading Journal, the
 * Dream Diary and the Decoder: a glass hero/archive panel, stat chips, and the illustrated "add another" invite card.
 */
export function JournalPanel({ children, glow, pad = 18 }: { children: React.ReactNode; glow?: [string, string]; pad?: number }) {
  const { theme } = useTheme();
  // .muse-journal-hero / .muse-journal-archive: glass panel inside the theme's gradient ring (radius 20; hero 18, archive 14 on phones).
  return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 20, padding: 1 }}>
    <View style={{ gap: pad === 14 ? 14 : 16, padding: pad - 1, borderRadius: 19, backgroundColor: theme.c.surface, overflow: 'hidden' }}>
      <CardSky aura={!glow} />
      {glow ? <CssGradient css={`radial-gradient(70% 100% at 100% 0%, ${mixColor(glow[0], 0.16)}, transparent 60%), radial-gradient(60% 80% at 0% 100%, ${mixColor(glow[1], 0.1)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} /> : null}
      <CardSkyInside>{children}</CardSkyInside></View></LinearGradient>;
}
/** A page's first section is its heading: it sits on the page's container, never in a box of its own (web MuseCanvas.css). */
export function PageHead({ children, gap = 14 }: { children: React.ReactNode; gap?: number }) { return <View style={{ gap, paddingHorizontal: 5, paddingTop: 4, paddingBottom: 8 }}>{children}</View>; }
/** A glass surface inside the theme's gradient ring (the card border every Production glass panel draws). */
export function RingPanel({ radius, children, style, bg }: { radius: number; children: React.ReactNode; style?: object; bg?: string }) {
  const { theme } = useTheme();
  return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: radius, padding: 1 }}>
    <View style={[{ borderRadius: radius - 1, backgroundColor: bg ?? theme.c.surface, overflow: 'hidden' }, style]}><CardSky /><CardSkyInside>{children}</CardSkyInside></View></LinearGradient>;
}
export function JournalHeroCopy({ kicker, title, body, stats, action, onAction, oneRow }: { kicker: string; title: string; body: string; stats?: { label: string; value: string; small?: string }[]; action?: string; onAction?: () => void; /** her Dream Diary call (Dec 10): stats hug their text in one row, the action takes the full row below */ oneRow?: boolean }) {
  const { theme } = useTheme();
  return <View style={{ gap: 10 }}>
    <KickerText>{kicker}</KickerText>
    <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 32, lineHeight: 32.64, color: theme.c.text }}>{title}</Text>
    <Text style={{ fontSize: 14, lineHeight: 22.4, color: theme.c.muted }}>{body}</Text>
    {stats?.length ? <View style={{ flexDirection: 'row', flexWrap: oneRow ? 'nowrap' : 'wrap', gap: oneRow ? 6 : 8 }}>{stats.map((s, i) => <JournalStat fill={stats.length < 4} key={s.label} {...s} hug={oneRow ? (i === stats.length - 1 ? 'shrink' : 'keep') : undefined} />)}</View> : null}
    {action && onAction ? <MuseButton primary height={44} label={action} onPress={onAction} style={{ alignSelf: oneRow ? 'stretch' : 'flex-start', paddingHorizontal: 12, borderRadius: 10 }} /> : null}
  </View>;
}
/** .muse-journal-stats > div: a small label over an editorial numeral. */
export function JournalStat({ label, value, small, fill, hug }: { label: string; value: string; small?: string; /** share one row with its siblings */ fill?: boolean; /** as wide as its words, sharing any spare room; only a 'shrink' stat gives way */ hug?: 'keep' | 'shrink' }) {
  const { theme } = useTheme();
  // Each stat is at least 110 wide and keeps its whole label; a third that doesn't fit wraps to the next row.
  return <View style={{ ...(hug ? { flexGrow: 1, flexShrink: hug === 'shrink' ? 1 : 0, minWidth: 0, paddingHorizontal: 8 } : fill ? { flex: 1, minWidth: 0, paddingHorizontal: 10 } : { minWidth: 110, paddingHorizontal: 14 }), gap: 2, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
    <Text numberOfLines={1} adjustsFontSizeToFit={!!fill} minimumFontScale={0.78} style={{ fontFamily: fonts.uiBold, fontSize: 9.92, lineHeight: 11.9, letterSpacing: hug || fill ? 0.6 : 1.19, textTransform: 'uppercase', color: theme.c.muted }}>{label}</Text>
    <Text numberOfLines={hug ? 1 : undefined} adjustsFontSizeToFit={!!hug} minimumFontScale={0.75} style={{ fontFamily: fonts.editorial, fontSize: hug ? 19 : 21.6, lineHeight: 23.76, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{value}{small ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.48, color: theme.c.muted }}>{small}</Text> : null}</Text></View>;
}
/** MuseInviteCard: a dashed, star-dusted card with its own drawing, a title, a note and "+ cta". */
export function InviteCard({ title, note, cta, art, ink, onPress }: { title: string; note: string; cta: string; art: React.ReactNode; ink: string; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  // journals.css: @container muse-content (max-width:640px){.muse-journal-invite{display:none}}; phones never show it.
  if (useWindowDimensions().width < 700) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', gap: 6, minHeight: 200, padding: 18, paddingBottom: 20, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(ink, pressed ? 0.75 : 0.45, c.border), overflow: 'hidden', transform: [{ translateY: pressed ? -4 : 0 }] })}>
    <CssGradient css={`radial-gradient(circle at 50% 30%, ${mixColor(ink, 0.14)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ width: 220, height: 112, alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>{art}</View>
    <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 22, color: c.text }}>{title}</Text>
    <Text style={{ fontSize: 13.5, lineHeight: 19.5, textAlign: 'center', color: c.muted }}>{note}</Text>
    <Text style={{ marginTop: 4, fontFamily: fonts.uiSemibold, fontSize: 13.5, color: ink }}>+ {cta}</Text>
  </Pressable>;
}
/** Four-point sparkle path centred on (x, y) with radius r (MuseJournal sparkle). */
export const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r}C${x + r * .12} ${y - r * .12} ${x + r * .12} ${y - r * .12} ${x + r} ${y}C${x + r * .12} ${y + r * .12} ${x + r * .12} ${y + r * .12} ${x} ${y + r}C${x - r * .12} ${y + r * .12} ${x - r * .12} ${y + r * .12} ${x - r} ${y}C${x - r * .12} ${y - r * .12} ${x - r * .12} ${y - r * .12} ${x} ${y - r}Z`;
export function Twinkles({ points, color = '#fff6d8' }: { points: [number, number, number][]; color?: string }) {
  return <>{points.map(([x, y, r], i) => <Path key={i} d={sparkle(x, y, r)} fill={color} />)}</>;
}
export { Svg };

/** MuseStatTile (.muse-stat-tile): a gradient mark beside a small label, an editorial value and a note. Two across on a phone. */
export function StatTile({ icon, tone, value, label, note }: { icon: string; tone: number; value: string | number; label: string; note?: string }) {
  const { theme } = useTheme();
  // .muse-stat-tile (MuseHeading.css): one per row on phones, radius 14, a soft mark wash and a 3px mark-a→mark-b foot.
  const c = theme.c, chart = c as unknown as Record<string, string>, a = chart[`chart${tone}`] ?? c.primary, b = chart[`chart${(tone % 8) + 1}`] ?? c.secondary;
  return <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, ...theme.lift, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><CardSky aura={false} />
    <CssGradient css={`radial-gradient(120% 140% at 100% 0%, ${mixColor(a, 0.13)}, transparent 62%)`} style={{ position: 'absolute', inset: 0 }} />
    <IconTile name={icon} size={34} glyph={17} tone={tone as 1} />
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <Text numberOfLines={2} style={{ fontFamily: fonts.uiSemibold, fontSize: 10.88, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 20.8, lineHeight: 22.9, letterSpacing: -0.4, color: c.text, fontVariant: ['tabular-nums'] }}>{value}</Text>
      {note ? <Text numberOfLines={2} style={{ fontSize: 12.16, lineHeight: 16.4, color: c.muted }}>{note}</Text> : null}
    </View>
    <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, opacity: 0.85 }} />
  </View>;
}
