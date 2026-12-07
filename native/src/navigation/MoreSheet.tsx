import React, { useEffect, useRef } from 'react';
import { Animated, Linking, Modal, PanResponder, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@native/components/Text';
import { IconTile, Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { webOrigin } from '@native/lib/supabase';
import { moreDestinations } from './destinations';

/**
 * "More" as secondary navigation: a compact bottom sheet over the current screen (which keeps its state and scroll),
 * a four-column grid of Muse's module icons grouped like the web sidebar. Swipe down, tap outside or Close to dismiss.
 * Module visibility follows lib/module-visibility.ts via moreDestinations.
 */
export function MoreSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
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
  const go = (d: (typeof moreDestinations)[number]) => { tap(); onClose(); if (d.route) router.push(d.route as never); else void Linking.openURL(`${webOrigin}${d.href}`); };
  const groups = ['Everyday', 'Life', 'Whimsy', 'Tools'] as const;
  let tone = 0;
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Pressable accessibilityLabel="Close More" onPress={close} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.28)' }} />
      <Animated.View {...pan.panHandlers} accessibilityViewIsModal
        style={{ transform: [{ translateY: y }], maxHeight: height * 0.56, backgroundColor: theme.c.surfaceRaised, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: insets.bottom + 10, paddingHorizontal: 12, borderTopWidth: 1, borderColor: theme.c.border }}>
        <View style={{ alignItems: 'center', paddingVertical: 6 }}><View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: withAlpha(theme.c.cardMuted, 0.35) }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <Text variant="section" color={theme.c.cardInk} style={{ flex: 1 }}>More of Muse</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={10} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(theme.c.cardInk, 0.06) }}><Icon name="close" size={16} color={theme.c.cardInk} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        {groups.map((g) => {
          const items = moreDestinations.filter((d) => d.group === g);
          if (!items.length) return null;
          return (
            <View key={g} style={{ marginTop: 2 }}>
              <Text variant="eyebrow" color={theme.c.cardMuted} style={{ marginBottom: 4 }}>{g}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {items.map((d) => (
                  <Pressable key={d.id} accessibilityRole="link" accessibilityLabel={d.route ? d.label : `${d.label}, opens Muse Web`} onPress={() => go(d)}
                    style={({ pressed }) => ({ width: '25%', alignItems: 'center', paddingVertical: 5, gap: 3, opacity: pressed ? 0.6 : 1 })}>
                    <IconTile name={d.icon} size={40} tone={(tone++ % 3) as 0 | 1 | 2} />
                    <Text variant="meta" color={theme.c.cardInk} numberOfLines={1} center style={{ fontSize: 11.5 }}>{d.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}
