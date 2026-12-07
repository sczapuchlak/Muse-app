import React from 'react';
import { Tabs } from 'expo-router';
import { Pressable, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@native/theme/ThemeProvider';
import { Icon } from '@native/components/Icon';
import { Text } from '@native/components/Text';
import Svg, { Path } from 'react-native-svg';
import { withAlpha } from '@native/theme/ink';
import { tap } from '@native/components/Controls';
import { primaryTabs } from '@native/navigation/destinations';
import { RoutineDock } from '@native/features/routines/Runner';
import { MoreSheet } from '@native/navigation/MoreSheet';
import { registerTabNavigator } from '@native/navigation/openModule';
import { useState } from 'react';

/** Every module screen inside (tabs) other than the four bar tabs (folders have their own Stack layout). */
const MODULE_ROUTES = ['books', 'mindspace', 'rituals', 'routines', 'appearance', 'dreams', 'envision', 'insights', 'intentions', 'reflections', 'money', 'mood', 'settings', 'wellness'] as const;

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Muse's phone navigation (lib/navigation.ts mobilePrimaryIds): Daily Edit, Planner, Journal + More.
 * A JS tab bar (not native tabs) so module visibility can change what it shows.
 */
function TabBar({ state, navigateToTab }: BarProps) {
  React.useEffect(() => { console.log('[muse-nav] tab route:', state.routes[state.index]?.name, '| routes:', state.routes.map((r) => r.name).join(',')); }, [state.index, state.routes]);
  React.useEffect(() => { registerTabNavigator((name) => { const r = state.routes.find((x) => x.name === name || x.name === `${name}/index`); console.log('[muse-nav] openModule', name, r ? 'found' : 'NOT FOUND'); if (!r) return false; navigateToTab(r.key); return true; }); }, [state.routes, navigateToTab]);
  const { theme } = useTheme();
  const [more, setMore] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <View>
    <RoutineDock />
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', marginHorizontal: 10, marginBottom: Math.max(insets.bottom - 8, 6), marginTop: 2, padding: 5, borderRadius: 26, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.4 : 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>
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
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 50, borderRadius: 20, borderWidth: 1.5, borderColor: focused ? theme.c.selectedBorder : 'transparent', backgroundColor: focused ? withAlpha(theme.c.selectedBorder, 0.1) : 'transparent' }}>
            <Icon name={tab.icon} size={22} prismatic strokeWidth={1.7} />
            <Text variant="meta" color={focused ? theme.c.text : theme.c.muted} style={{ fontSize: 11 }}>{tab.label}</Text>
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
