import React from 'react';
import { Tabs } from 'expo-router';
import { Pressable, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@native/theme/ThemeProvider';
import { Icon } from '@native/components/Icon';
import { Text } from '@native/components/Text';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { withAlpha } from '@native/theme/ink';
import { tap } from '@native/components/Controls';
import { primaryTabs } from '@native/navigation/destinations';
import { RoutineDock } from '@native/features/routines/Runner';
import { MoreSheet } from '@native/navigation/MoreSheet';
import { registerTabNavigator } from '@native/navigation/openModule';
import { useState } from 'react';
import { setBarHeight } from '@native/navigation/barHeight';

/** Every module screen inside (tabs) other than the four bar tabs (folders have their own Stack layout). */
const MODULE_ROUTES = ['books', 'mindspace', 'rituals', 'routines', 'appearance', 'dreams', 'tarot', 'observatory', 'futurelog', 'fortunes', 'side-quests', 'envision', 'insights', 'intentions', 'reflections', 'money', 'mood', 'settings', 'wellness', 'stream', 'profile', 'friends', 'people'] as const;

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Muse's phone navigation (lib/navigation.ts mobilePrimaryIds): Daily Edit, Planner, Journal + More.
 * A JS tab bar (not native tabs) so module visibility can change what it shows.
 */
function TabBar({ state, navigateToTab }: BarProps) {
  React.useEffect(() => { registerTabNavigator((name) => { const r = state.routes.find((x) => x.name === name || x.name === `${name}/index`); if (!r) return false; navigateToTab(r.key); return true; }); }, [state.routes, navigateToTab]);
  const { theme } = useTheme();
  const [more, setMore] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <View onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
    <RoutineDock />
    {/* Codex's approved native bar (native/src/web/viewport.ts, 250ea9f): .muse-bottom-navigation anchored edge to edge,
        square corners, no side/bottom border, 6px 12px padding plus the home-indicator inset, four equal 56px links. */}
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, paddingTop: 3, paddingHorizontal: Math.max(12, insets.left, insets.right), paddingBottom: Math.max(insets.bottom - 14, 6), borderTopWidth: 1, borderTopColor: theme.c.edge, backgroundColor: theme.c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.35 : 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 } }}>
      {state.routes.map((route, i) => {
        const tab = primaryTabs.find((t) => t.route === route.name);
        if (!tab) return null;
        // Module screens live inside this shell so the bar stays; while one is open, More reads as active (web moreActive).
        const current = state.routes[state.index]?.name ?? '';
        const inModule = !primaryTabs.some((t) => t.route === current);
        const focused = state.index === i || (inModule && route.name === 'more') || (route.name === 'more' && more);
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={tab.label}
            onPress={() => {
              tap();
              // More opens secondary navigation over the current screen instead of a page.
              if (route.name === 'more') { setMore(true); return; }
              if (state.index !== i) navigateToTab(route.key);
            }}
            style={{ flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', gap: 2, padding: 3, borderRadius: 16, borderWidth: 1, borderColor: focused ? theme.c.selectedBorder : 'transparent', overflow: 'hidden' }}>
            {focused && theme.navigation ? <LinearGradient colors={theme.navigation.colors} locations={theme.navigation.locations} start={theme.navigation.start} end={theme.navigation.end} style={StyleSheet.absoluteFill} /> : null}
            <Icon name={tab.icon} size={22} prismatic strokeWidth={1.7} />
            <Text variant="meta" color={focused ? theme.c.navText : theme.c.muted} style={{ fontSize: 10.4 }}>{tab.label}</Text>
            {focused ? <View style={{ position: 'absolute', top: 3, right: 10 }}><Svg width={7} height={12} viewBox="0 0 24 40"><Path d="M12 0C13.7 15.8 15.5 17.8 24 20C15.5 22.2 13.7 24.2 12 40C10.3 24.2 8.5 22.2 0 20C8.5 17.8 10.3 15.8 12 0Z" fill={theme.c.star3 ?? theme.c.primary} /></Svg></View> : null}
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
      {/* Module screens live in this shell (bar stays visible) but have no bar button. They must be declared:
          when any Tabs.Screen is listed, Expo Router registers only the listed ones. */}
      {MODULE_ROUTES.map((name) => <Tabs.Screen key={name} name={name} />)}
    </Tabs>
  );
}
