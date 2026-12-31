import React, { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { withAlpha } from '@native/theme/ink';
import { Pressable, TextInput, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '@native/components/Text';
import { type IconName, Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * The web's `.muse-journal-archive` with a compact `.muse-journal-hero` inside (Sticky Board and Spaces, Dec 4): one
 * glass container that holds the kicker and title, the search with + beside it, the filters and the cards. On a phone
 * the hero's description is hidden and the title is 1.35rem Fraunces italic with the twinkling sparkle after it.
 */
export function MindspaceArchive({ kicker, title, wash, children }: { kicker: string; title: string; /** the radial at the top right: Sticky Board warm, Spaces primary */ wash: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [w, setW] = useState(0);
  const edge = theme.border;
  const head = (
      <View style={{ gap: 6 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, lineHeight: 18.4, letterSpacing: 1.6, textTransform: 'uppercase', color: c.inkPrimary }}>{kicker}</Text>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontSize: 21.6, lineHeight: 27, color: c.text }}>{title}<Text style={{ fontSize: 13, color: mixColor(wash, 0.7, c.text) }}>  ✦</Text></Text>
      </View>
  );
  if (theme.page) return <View style={{ gap: 12 }}><View style={{ paddingHorizontal: 5, paddingTop: 2 }}>{head}</View>{children}</View>; // the page's container already holds it
  return (
    <LinearGradient colors={edge.colors} locations={edge.locations} start={edge.start} end={edge.end} style={{ borderRadius: 20, padding: 1, shadowColor: 'rgb(40,60,50)', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } }}>
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ borderRadius: 19, backgroundColor: withAlpha(c.surface, 0.9), overflow: 'hidden', padding: 14, gap: 12 }}>
      {/* radial-gradient(70% 120px at 85% 0%, wash 14%, transparent): drawn at the container's measured width so it reaches the right edge */}
      {w ? <Svg pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0 }} width={w} height={160}>
        <Defs><RadialGradient id="arch" cx={w * 0.85} cy={0} r={w * 0.7} rx={w * 0.7} ry={120} fx={w * 0.85} fy={0} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={wash} stopOpacity={0.14} /><Stop offset="1" stopColor={wash} stopOpacity={0} /></RadialGradient></Defs>
        <Rect x="0" y="0" width={w} height={160} fill="url(#arch)" />
      </Svg> : null}
      {/* .muse-journal-hero[data-compact]: padding 6 6 16, kicker then the 1.35rem Fraunces italic title; no rule beneath */}
      <View style={{ marginHorizontal: -8, marginTop: -8, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 8, gap: 6 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, lineHeight: 18.4, letterSpacing: 1.6, textTransform: 'uppercase', color: c.inkPrimary }}>{kicker}</Text>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontSize: 21.6, lineHeight: 27, color: c.text, paddingRight: 40 }}>
          {title}<Text style={{ fontSize: 13, color: mixColor(wash, 0.7, c.text) }}>  ✦</Text>
        </Text>
      </View>
      {children}
    </View>
    </LinearGradient>
  );
}

/** `.muse-board-search` / `.muse-lists-toolbar`: the search pill with the primary + beside it (42×42). */
export function SearchPlus({ value, onChangeText, placeholder, label, plusLabel, onPlus, plusOn, pill, beside }: { /** A second, quieter action before the + (Spaces: New folder). */ beside?: { icon: IconName; label: string; onPress: () => void }; value: string; onChangeText: (t: string) => void; placeholder: string; label: string; plusLabel: string; onPlus: () => void; plusOn?: boolean; /** Spaces: the round search pill (Sticky Board's is 14-cornered) */ pill?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const size = pill ? 44 : 42;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: pill ? 43 : 46, paddingHorizontal: 12, borderRadius: pill ? 999 : 14, borderWidth: 1, borderColor: c.border, backgroundColor: withAlpha(c.surface, 0.9) }}>
        <Icon name="search" size={15} color={c.muted} />
        <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={c.muted} clearButtonMode="while-editing" returnKeyType="search"
          style={{ flex: 1, height: 40, fontFamily: fonts.ui, fontSize: 14, color: c.text, outlineStyle: 'none' } as object} />
      </View>
      {beside ? <Pressable accessibilityRole="button" accessibilityLabel={beside.label} onPress={() => { tap(); beside.onPress(); }} style={({ pressed }) => ({ width: size, height: size, borderRadius: 10, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(c.surface, 0.9), opacity: pressed ? 0.8 : 1 })}><Icon name={beside.icon} size={18} color={c.text} /></Pressable> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={plusLabel} accessibilityState={plusOn === undefined ? undefined : { expanded: plusOn }} onPress={() => { tap(); onPlus(); }}
        style={({ pressed }) => ({ width: size, height: size, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.action, opacity: pressed ? 0.8 : 1 })}>
        <Icon name={plusOn ? 'close' : 'plus'} size={17} color={c.onAccent} />
      </Pressable>
    </View>
  );
}

/** solid-tags.css: tags and filter chips are opaque — the tone 36% into the theme background with a 78% edge; a selected filter
 * is 62% with a full tone ring. Without a colour of their own, tones rotate primary · secondary · pop · warm · cyan by position. */
export function solidTone(theme: ReturnType<typeof useTheme>['theme'], index: number) {
  const c = theme.c;
  return [c.primary, c.secondary, c.pop, c.warm ?? c.chart4, c.chart6][index % 5]!;
}
export function solidTag(theme: ReturnType<typeof useTheme>['theme'], tone: string, on = false) {
  const bg = theme.c.background;
  return { backgroundColor: mixColor(tone, on ? 0.62 : 0.36, bg), borderColor: on ? tone : mixColor(tone, 0.78, bg) };
}

/** A `.muse-chip-row>button` filter: an opaque solid tag (app/solid-tags.css) whose tone rotates by position; pressed = primary 62% with a ring. */
export function SolidChip({ label, count, on, index, onPress, leading }: { label: string; count?: number; on: boolean; index: number; onPress: () => void; /** e.g. a decoration emoji, before the label (gap 6) */ leading?: React.ReactNode }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={count !== undefined ? `${label}, ${count}` : label} onPress={() => { tap(); onPress(); }}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: on ? 2 : 1, ...solidTag(theme, on ? theme.c.primary : solidTone(theme, index), on), opacity: pressed ? 0.85 : 1 })}>
    {leading}<Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, lineHeight: 15.36, color: theme.c.text }}>{label}</Text>
    {count !== undefined ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.2, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{count}</Text> : null}
  </Pressable>;
}
/** `.choice-button` in a filter row: a small pill (32 tall, .75rem); pressed = the theme's selected wash. */
export function FilterPill({ label, on, onPress, dashed, count, tone, index = 0, large }: { label: string; on?: boolean; onPress: () => void; dashed?: boolean; count?: number; /** the tag's own colour */ tone?: string; /** position in its row, for the rotating tone */ index?: number; /** Spaces scopes: 34 tall, .8rem */ large?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const t = tone ?? solidTone(theme, index);
  const look = solidTag(theme, t, on);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: large ? 34 : 32, paddingHorizontal: large ? 12 : 10, borderRadius: 999, borderWidth: on ? 2 : 1, borderStyle: dashed ? 'dashed' : 'solid', ...look, opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: large ? 12.8 : 12, color: c.text }}>{label}</Text>
      {count !== undefined ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.2, color: c.muted, fontVariant: ['tabular-nums'] }}>{count}</Text> : null}
    </Pressable>
  );
}
