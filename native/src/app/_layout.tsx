import '@native/lib/polyfills';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Fraunces_400Regular_Italic, Fraunces_500Medium, Fraunces_500Medium_Italic } from '@expo-google-fonts/fraunces';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useTheme } from '@native/theme/ThemeProvider';
import { SessionGate } from '@native/data/session';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Shell() {
  const { theme, ready } = useTheme();
  useEffect(() => { if (ready) void SplashScreen.hideAsync().catch(() => undefined); }, [ready]);
  if (!ready) return null;
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <SessionGate>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.c.background }, animation: 'default', gestureEnabled: true }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </SessionGate>
    </>
  );
}

export default function RootLayout() {
  // Muse's two families (same as next/font on the web). If loading fails, the system font stands in.
  const [loaded, error] = useFonts({ Fraunces_400Regular_Italic, Fraunces_500Medium, Fraunces_500Medium_Italic, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold });
  if (!loaded && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
