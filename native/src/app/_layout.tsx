import '@native/lib/polyfills';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Fraunces_400Regular_Italic, Fraunces_500Medium, Fraunces_500Medium_Italic, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useTheme } from '@native/theme/ThemeProvider';
import { SessionGate, useProfile } from '@native/data/session';
import { connectRoutines } from '@native/features/routines/store';
import { NativeCelebrations } from '@native/components/NativeCelebrations';
import { RunnerModal } from '@native/features/routines/Runner';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * Renderer selection. Native React Native screens are the default interface. The WebView recovery (f96de8c–35c95b8)
 * stays available as the visual reference and rollback: build with EXPO_PUBLIC_MUSE_RENDERER=web to make it the
 * root again; the `/muse` route also opens it from a native build.
 */
const WEB_RENDERER = process.env.EXPO_PUBLIC_MUSE_RENDERER === 'web';
export const unstable_settings = { initialRouteName: WEB_RENDERER ? 'muse' : '(tabs)' };

/** App-wide, once signed in: restores a running routine session (it follows you everywhere, like the web's dock). */
function Signed() {
  const { id, timeZone } = useProfile();
  useEffect(() => connectRoutines(id, timeZone), [id, timeZone]);
  return <RunnerModal />;
}

function NativeShell() {
  const { theme, ready } = useTheme();
  useEffect(() => { if (ready) void SplashScreen.hideAsync().catch(() => undefined); }, [ready]);
  if (!ready) return null;
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <SessionGate><NativeCelebrations>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.c.background }, animation: 'default', gestureEnabled: true }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="task/[id]" />
          <Stack.Screen name="event/[id]" />
          <Stack.Screen name="journal/[id]" />
          <Stack.Screen name="muse" />
        </Stack>
        <Signed />
      </NativeCelebrations></SessionGate>
    </>
  );
}

function WebShell() {
  useEffect(() => { void SplashScreen.hideAsync().catch(() => undefined); }, []);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="muse" />
      <Stack.Protected guard={false}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task/[id]" />
        <Stack.Screen name="event/[id]" />
        <Stack.Screen name="journal/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // Muse's two families (same as next/font on the web). If loading fails, the system font stands in.
  const [loaded, error] = useFonts({ Fraunces_400Regular_Italic, Fraunces_500Medium, Fraunces_500Medium_Italic, Fraunces_600SemiBold, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold });
  if (WEB_RENDERER) return <SafeAreaProvider><WebShell /></SafeAreaProvider>;
  if (!loaded && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <NativeShell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
