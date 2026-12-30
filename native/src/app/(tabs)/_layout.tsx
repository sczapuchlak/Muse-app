import React from 'react';
import { Tabs } from 'expo-router';
import { Pressable, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { Icon } from '@native/components/Icon';
import { Text } from '@native/components/Text';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { withAlpha } from '@native/theme/ink';
import { tap } from '@native/components/Controls';
import { primaryTabs } from '@native/navigation/destinations';
import { allDestinations } from '@/lib/navigation';
import { barLabel, routeName, useNavPrefs } from '@native/navigation/navPrefs';
import { RoutineDock } from '@native/features/routines/Runner';
import { MoreSheet } from '@native/navigation/MoreSheet';
import { registerTabNavigator } from '@native/navigation/openModule';
import { useState } from 'react';
import { setBarHeight } from '@native/navigation/barHeight';
import { loadJournalCache } from '@native/features/journal/data';
import { loadBooks } from '@native/features/books/shared';

/** Every module screen inside (tabs) other than the four bar tabs (folders have their own Stack layout). */
const MODULE_ROUTES = ['books', 'spaces', 'mindspace', 'rituals', 'routines', 'appearance', 'dreams', 'tarot', 'observatory', 'futurelog', 'fortunes', 'side-quests', 'envision', 'insights', 'intentions', 'reflections', 'money', 'mood', 'settings', 'wellness', 'stream', 'profile', 'friends', 'people'] as const;

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Muse's phone navigation (lib/navigation.ts mobilePrimaryIds): Daily Edit, Planner, Journal + More.
 * A JS tab bar (not native tabs) so module visibility can change what it shows.
 */
function TabBar({ state, navigateToTab }: BarProps) {
  React.useEffect(() => { registerTabNavigator((name) => { const r = state.routes.find((x) => x.name === name || x.name === `${name}/index`); if (!r) return false; navigateToTab(r.key); return true; }); }, [state.routes, navigateToTab]);
  // Astral's bar is the cream surface, so its labels use the card inks (surfaces.css #12); other themes unchanged.
  const theme = cardColors(useTheme().theme);
  const [more, setMore] = useState(false);
  const prefs = useNavPrefs();
  const insets = useSafeAreaInsets();
  return (
    <View onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
    <RoutineDock />
    {/* Codex's approved native bar (native/src/web/viewport.ts, 250ea9f): .muse-bottom-navigation anchored edge to edge,
        square corners, no side/bottom border, four equal links. Her Dec 18 call: 9px above the buttons so they sit centred
        in the bar, not against its top edge. */}
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, paddingTop: 9, paddingHorizontal: Math.max(12, insets.left, insets.right), paddingBottom: Math.max(insets.bottom - 12, 9), borderTopWidth: 1, borderTopColor: theme.c.edge, backgroundColor: theme.c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.35 : 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 } }}>
      {[...prefs.bar, 'more'].map((id) => {
        // Her Dec 18 bar: the three places chosen in Settings (default Today, Rituals, Journal), then More.
        const d = allDestinations.find((x) => x.id === id), name = id === 'more' ? 'more' : routeName[id]!;
        const i = state.routes.findIndex((r) => r.name === name || r.name === `${name}/index`), route = state.routes[i];
        if (!route) return null;
        const tab = id === 'more' ? { label: 'More', icon: 'more' } : { label: d ? barLabel(d) : id, icon: d?.icon ?? 'sparkle' };
        // A module that isn't on the bar opens inside this shell; while it is open, More reads as active (web moreActive).
        const onBar = (n: string) => [...prefs.bar.map((x) => routeName[x]), 'more'].some((r) => n === r || n === `${r}/index`);
        const current = state.routes[state.index]?.name ?? '';
        const focused = state.index === i || (!onBar(current) && id === 'more') || (id === 'more' && more);
        return (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={tab.label}
            onPress={() => {
              tap();
              // More opens secondary navigation over the current screen instead of a page.
              if (id === 'more') { setMore(true); return; }
              if (state.index !== i) navigateToTab(route.key);
            }}
            style={{ flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 3, paddingVertical: 5, borderRadius: 16, borderWidth: 1, borderColor: focused ? theme.c.selectedBorder : 'transparent', overflow: 'hidden' }}>
            {focused && theme.navigation ? <LinearGradient colors={theme.navigation.colors} locations={theme.navigation.locations} start={theme.navigation.start} end={theme.navigation.end} style={StyleSheet.absoluteFill} /> : null}
            <Icon name={tab.icon} size={22} prismatic strokeWidth={1.7} />
            <Text variant="meta" numberOfLines={1} color={focused ? theme.c.navText : theme.c.muted} style={{ fontSize: 10.4 }}>{tab.label}</Text>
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
  // Warm the heaviest archives (your whole Journal, your Library) in the background once the first screen is up, so
  // switching to Journal or Books shows them straight away instead of loading on arrival.
  React.useEffect(() => { const t = setTimeout(() => { void loadJournalCache(); void loadBooks(); }, 900); return () => clearTimeout(t); }, []);
  return (
    <Tabs backBehavior="history" screenOptions={{ headerShown: false, lazy: true }} tabBar={(p) => <TabBar {...p} />}>
      {primaryTabs.map((t) => <Tabs.Screen key={t.route} name={t.route} options={{ title: t.label }} />)}
      {/* Module screens live in this shell (bar stays visible) but have no bar button. They must be declared:
          when any Tabs.Screen is listed, Expo Router registers only the listed ones. */}
      {MODULE_ROUTES.map((name) => <Tabs.Screen key={name} name={name} />)}
    </Tabs>
  );
}
