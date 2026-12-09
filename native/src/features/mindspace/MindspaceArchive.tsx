import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * The web's `.muse-journal-archive` with a compact `.muse-journal-hero` inside (Sticky Board and Spaces, Dec 4): one
 * glass container that holds the kicker and title, the search with + beside it, the filters and the cards. On a phone
 * the hero's description is hidden and the title is 1.35rem Fraunces italic with the twinkling sparkle after it.
 */
export function MindspaceArchive({ kicker, title, children }: { kicker: string; title: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <View style={{ borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden', padding: 14, gap: 14 }}>
      {/* radial-gradient(70% 120px at 85% 0%, accent-secondary 14%, transparent) */}
      <Svg pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 240 }} width="100%" height={240}>
        <Defs><RadialGradient id="arch" cx="85%" cy="0%" r="70%" rx="70%" ry="50%" fx="85%" fy="0%"><Stop offset="0" stopColor={c.secondary} stopOpacity={0.14} /><Stop offset="1" stopColor={c.secondary} stopOpacity={0} /></RadialGradient></Defs>
        <Rect x="0" y="0" width="100%" height="240" fill="url(#arch)" />
      </Svg>
      <View style={{ marginHorizontal: -4, marginTop: -4, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 14, gap: 2, borderBottomWidth: 1, borderColor: mixColor(c.secondary, 0.28, c.border) }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: c.inkSecondary ?? c.secondary }}>{kicker}</Text>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 21.6, lineHeight: 25, color: c.text }}>
          {title}<Text style={{ fontSize: 13, color: mixColor(c.secondary, 0.6, c.text) }}>  ✦</Text>
        </Text>
      </View>
      {children}
    </View>
  );
}

/** `.muse-board-search` / `.muse-lists-toolbar`: the search pill with the primary + beside it (42×42). */
export function SearchPlus({ value, onChangeText, placeholder, label, plusLabel, onPlus, plusOn }: { value: string; onChangeText: (t: string) => void; placeholder: string; label: string; plusLabel: string; onPlus: () => void; plusOn?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 42, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
        <Icon name="search" size={15} color={c.muted} />
        <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={c.muted} clearButtonMode="while-editing" returnKeyType="search"
          style={{ flex: 1, minHeight: 40, fontFamily: fonts.ui, fontSize: 15, color: c.text }} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={plusLabel} accessibilityState={plusOn === undefined ? undefined : { expanded: plusOn }} onPress={() => { tap(); onPlus(); }}
        style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: c.action, opacity: pressed ? 0.8 : 1, shadowColor: c.action, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } })}>
        <Icon name={plusOn ? 'close' : 'plus'} size={16} color={c.onAccent} />
      </Pressable>
    </View>
  );
}

/** `.choice-button` in a filter row: a small pill (32 tall, .75rem); pressed = the theme's selected wash. */
export function FilterPill({ label, on, onPress, dashed, count }: { label: string; on?: boolean; onPress: () => void; dashed?: boolean; count?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderStyle: dashed ? 'dashed' : 'solid',
        borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? mixColor(c.selectedBorder, 0.12) : dashed ? 'transparent' : c.surfaceControl, opacity: pressed ? 0.75 : 1 })}>
      <Text style={{ fontFamily: on ? fonts.uiSemibold : fonts.ui, fontSize: 12, color: on ? c.selectedText : dashed ? c.muted : c.text }}>{label}</Text>
      {count !== undefined ? <Text style={{ fontFamily: fonts.ui, fontSize: 11, color: c.muted, fontVariant: ['tabular-nums'] }}>{count}</Text> : null}
    </Pressable>
  );
}
