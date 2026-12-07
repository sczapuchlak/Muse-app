import React from 'react';
import { Tabs } from 'expo-router';
import { Pressable, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@native/theme/ThemeProvider';
import { Icon } from '@native/components/Icon';
import { Text } from '@native/components/Text';
import { AuraLine } from '@native/components/Surfaces';
import { tap } from '@native/components/Controls';
import { primaryTabs } from '@native/navigation/destinations';
import { RoutineDock } from '@native/features/routines/Runner';
import { MoreSheet } from '@native/navigation/MoreSheet';
import { useState } from 'react';

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Muse's phone navigation (lib/navigation.ts mobilePrimaryIds): Daily Edit, Planner, Journal + More.
 * A JS tab bar (not native tabs) so module visibility can change what it shows.
 */
function TabBar({ state, navigateToTab }: BarProps) {
  const { theme } = useTheme();
  const [more, setMore] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <View>
    <RoutineDock />
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: theme.c.surfaceRaised, borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.c.border, paddingBottom: insets.bottom, paddingTop: 6 }}>
      {state.routes.map((route, i) => {
        const tab = primaryTabs.find((t) => t.route === route.name);
        if (!tab) return null;
        // Module screens (Books, Rituals, Money…) live inside this shell so the bar stays; while one is open, More
        // reads as the active tab, like the web's moreActive.
        const current = state.routes[state.index]?.name ?? '';
        const inModule = !primaryTabs.some((t) => t.route === current);
        const focused = state.index === i || (inModule && route.name === 'more');
        const color = focused ? theme.c.cardInk : theme.c.cardMuted;
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={tab.label}
            onPress={() => {
              tap();
              // More opens secondary navigation over the current screen instead of a page.
              if (route.name === 'more') { setMore(true); return; }
              if (state.index !== i) navigateToTab(route.key);
            }}
            style={{ flex: 1, alignItems: 'center', gap: 2, minHeight: 44 }}>
            <Icon name={tab.icon} size={22} color={route.name === 'more' && more ? theme.c.cardInk : color} strokeWidth={focused ? 1.9 : 1.6} />
            <Text variant="meta" color={color} style={{ fontSize: 11 }}>{tab.label}</Text>
            <View style={{ height: 3 }}>{focused ? <AuraLine width={18} height={2} /> : null}</View>
          </Pressable>
        );
      })}
    </View>
    <MoreSheet visible={more} onClose={() => setMore(false)} />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs backBehavior="history" screenOptions={{ headerShown: false, lazy: true }} tabBar={(p) => <TabBar {...p} />}>
      {primaryTabs.map((t) => <Tabs.Screen key={t.route} name={t.route} options={{ title: t.label }} />)}
    </Tabs>
  );
}
