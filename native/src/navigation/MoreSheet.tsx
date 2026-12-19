import { useStreamNavigation } from '@native/features/stream/navigation';
import { useProfile } from '@native/data/session';
import { openModule } from '@native/navigation/openModule';
import React, { useEffect, useRef } from 'react';
import { Animated, Linking, Modal, PanResponder, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { usePathname } from 'expo-router';
import { fonts, radius } from '@native/theme/tokens';
import { signOut } from '@native/data/session';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { webOrigin } from '@native/lib/supabase';
import { useMoreDestinations } from './destinations';

/**
 * "More" as secondary navigation: a compact bottom sheet over the current screen (which keeps its state and scroll),
 * a four-column grid of Muse's module icons grouped like the web sidebar. Swipe down, tap outside or Close to dismiss.
 * Lists what isn't on the bar and isn't switched off (navigation/navPrefs.ts), plus lib/module-visibility.ts.
 */
export function MoreSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const showStream = useStreamNavigation(useProfile().id);
  const moreDestinations = useMoreDestinations();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useRef(new Animated.Value(height)).current;
  useEffect(() => { if (visible) { y.setValue(height); Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 3, speed: 18 }).start(); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => Animated.timing(y, { toValue: height, duration: 180, useNativeDriver: true }).start(() => onClose());
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => { if (g.dy > 0) y.setValue(g.dy); },
    onPanResponderRelease: (_, g) => { if (g.dy > 90 || g.vy > 0.8) close(); else Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(); },
  })).current;
  const go = (d: ReturnType<typeof useMoreDestinations>[number]) => { tap(); onClose(); if (d.route) openModule(d.route); else void Linking.openURL(`${webOrigin}${d.href}`); };
  const groups = ['Everyday', 'Life', 'Whimsy', 'Tools'] as const;
  const path = usePathname();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Pressable accessibilityLabel="Close More" onPress={close} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.28)' }} />
      <Animated.View {...pan.panHandlers} accessibilityViewIsModal
        style={{ transform: [{ translateY: y }], maxHeight: height * 0.62, backgroundColor: theme.c.surfaceRaised, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: insets.bottom + 10, paddingHorizontal: 12, borderTopWidth: 1, borderColor: theme.c.border }}>
        <View style={{ alignItems: 'center', paddingVertical: 6 }}><View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: withAlpha(theme.c.cardMuted, 0.35) }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <Text variant="eyebrow" color={theme.c.muted} style={{ flex: 1, letterSpacing: 1.4 }}>More from Muse</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={10} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(theme.c.muted, 0.12) }}><Icon name="close" size={16} color={theme.c.muted} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
          {/* The web's More menu (components/AppShell.tsx + AppShell.css): groups with small uppercase labels (none for
              Tools), rows of a prismatic icon + label, the current page in the navigation gradient with a Muse star,
              thin dividers between groups, Log out last. */}
          {groups.map((g, gi) => {
            const items = moreDestinations.filter((d) => d.group === g && (d.id !== 'stream' || showStream));
            if (!items.length) return null;
            return (
              <View key={g} style={gi ? { marginTop: 4, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.c.divider } : undefined}>
                {g !== 'Tools' ? <Text variant="eyebrow" color={theme.c.muted} style={{ fontSize: 10, letterSpacing: 1.4, marginHorizontal: 12, marginBottom: 2 }}>{g}</Text> : null}
                {items.map((d) => {
                  const active = !!d.route && (path === d.route || path.startsWith(`${d.route}/`));
                  const row = (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: active ? theme.c.selectedBorder : 'transparent' }}>
                      <Icon name={d.icon} size={20} prismatic />
                      <Text variant="body" color={active ? theme.c.navText : theme.c.muted} style={{ flex: 1, fontFamily: active ? fonts.uiSemibold : fonts.uiMedium }} numberOfLines={1}>{d.label}</Text>
                      {!d.route ? <Text variant="meta" color={theme.c.muted} style={{ fontSize: 10 }}>web</Text> : null}
                      {active ? <Svg width={11} height={18} viewBox="0 0 24 40"><Path d="M12 0C13.7 15.8 15.5 17.8 24 20C15.5 22.2 13.7 24.2 12 40C10.3 24.2 8.5 22.2 0 20C8.5 17.8 10.3 15.8 12 0Z" fill={theme.c.pop} /></Svg> : null}
                    </View>
                  );
                  return (
                    <Pressable key={d.id} accessibilityRole="link" accessibilityState={{ selected: active }} accessibilityLabel={d.route ? d.label : `${d.label}, opens Muse Web`} onPress={() => go(d)} style={({ pressed }) => ({ marginVertical: 1, opacity: pressed ? 0.6 : 1 })}>
                      {active && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ borderRadius: radius.md }}>{row}</LinearGradient> : row}
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
          <View style={{ marginTop: 4, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.c.divider }}>
            <Pressable accessibilityRole="button" onPress={() => { onClose(); void signOut(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 12, opacity: pressed ? 0.6 : 1 })}>
              <Icon name="logout" size={20} prismatic /><Text variant="body" color={theme.c.muted}>Log out</Text>
            </Pressable>
          </View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}
