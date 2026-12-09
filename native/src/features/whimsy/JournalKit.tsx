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
  return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ borderRadius: 20, padding: 1 }}>
    <View style={{ gap: pad === 14 ? 14 : 16, padding: pad - 1, borderRadius: 19, backgroundColor: theme.c.surface, overflow: 'hidden' }}>
      {glow ? <CssGradient css={`radial-gradient(70% 100% at 100% 0%, ${mixColor(glow[0], 0.16)}, transparent 60%), radial-gradient(60% 80% at 0% 100%, ${mixColor(glow[1], 0.1)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} /> : null}
      {children}</View></LinearGradient>;
}
export function JournalHeroCopy({ kicker, title, body, stats, action, onAction }: { kicker: string; title: string; body: string; stats?: { label: string; value: string; small?: string }[]; action?: string; onAction?: () => void }) {
  const { theme } = useTheme();
  return <View style={{ gap: 10 }}>
    <KickerText>{kicker}</KickerText>
    <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 32, lineHeight: 32.64, color: theme.c.text }}>{title}</Text>
    <Text style={{ fontSize: 14, lineHeight: 22.4, color: theme.c.muted }}>{body}</Text>
    {stats?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{stats.map((s) => <JournalStat key={s.label} {...s} />)}</View> : null}
    {action && onAction ? <MuseButton primary height={44} label={action} onPress={onAction} style={{ alignSelf: 'flex-start', paddingHorizontal: 12, borderRadius: 10 }} /> : null}
  </View>;
}
/** .muse-journal-stats > div: a small label over an editorial numeral. */
export function JournalStat({ label, value, small }: { label: string; value: string; small?: string }) {
  const { theme } = useTheme();
  // Each stat is at least 110 wide and keeps its whole label; a third that doesn't fit wraps to the next row.
  return <View style={{ minWidth: 110, gap: 2, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.92, lineHeight: 11.9, letterSpacing: 1.19, textTransform: 'uppercase', color: theme.c.muted }}>{label}</Text>
    <Text style={{ fontFamily: fonts.editorial, fontSize: 21.6, lineHeight: 23.76, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{value}{small ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.48, color: theme.c.muted }}>{small}</Text> : null}</Text></View>;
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
  const c = theme.c, ink = (c as unknown as Record<string, string>)[`chart${tone}`] ?? c.primary;
  return <View style={{ width: '48.6%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.surface, 0.72), overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(circle at 100% 0%, ${mixColor(ink, 0.14)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    <IconTile name={icon} size={34} glyph={17} tone={tone as 1} />
    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 25, color: c.text, fontVariant: ['tabular-nums'] }}>{value}</Text>
      {note ? <Text numberOfLines={2} style={{ fontSize: 12, lineHeight: 16, color: c.muted }}>{note}</Text> : null}
    </View>
  </View>;
}
