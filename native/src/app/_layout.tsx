import '@native/lib/polyfills';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { recordTouch } from '@native/components/touchAnchor';
import { useFonts } from 'expo-font';

import { ThemeProvider, useTheme } from '@native/theme/ThemeProvider';
import { SessionGate, useProfile } from '@native/data/session';
import { connectRoutines } from '@native/features/routines/store';
import { NativeCelebrations } from '@native/components/NativeCelebrations';
import { ReadingSurfaces } from '@native/reading/ReadingSurfaces';
import { FinishPrompt } from '@native/features/books/FinishPrompt';
import { RunnerModal } from '@native/features/routines/Runner';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 250, fade: true });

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
  return <><RunnerModal /><ReadingSurfaces /><FinishPrompt /></>;
}

function NativeShell() {
  const { theme, ready } = useTheme();
  // The splash is hidden by SessionGate once Today, sign-in or an error can show (data/session.tsx).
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
          <Stack.Screen name="reading/[id]" />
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
          <Stack.Screen name="reading/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // Muse's two families (same as next/font on the web). If loading fails, the system font stands in.
  const [loaded, error] = useFonts({
    // Named Production roles avoid reusing an already-loaded development font alias.
    MuseFrauncesDisplay: require('../../assets/fonts/MuseFrauncesDisplay.ttf'),
    MuseFrauncesQuote: require('../../assets/fonts/MuseFrauncesQuote.ttf'),
    MuseFrauncesEditorial: require('../../assets/fonts/MuseFrauncesEditorial.ttf'),
    MuseFrauncesSemibold: require('../../assets/fonts/MuseFrauncesSemibold.ttf'),
    MuseJakartaRegular: require('../../assets/fonts/MuseJakartaRegular.ttf'),
    MuseJakartaMedium: require('../../assets/fonts/MuseJakartaMedium.ttf'),
    MuseJakartaItalic: require('../../assets/fonts/MuseJakartaItalic.ttf'),
    MuseJakartaSemibold: require('../../assets/fonts/MuseJakartaSemibold.ttf'),
    MuseJakartaBold: require('../../assets/fonts/MuseJakartaBold.ttf'),
    // Compatibility for existing literal family names; screens using tokens select the roles above.
    Fraunces_400Regular_Italic: require('../../assets/fonts/MuseFrauncesQuote.ttf'),
    Fraunces_500Medium: require('../../assets/fonts/MuseFrauncesEditorial.ttf'),
    Fraunces_500Medium_Italic: require('../../assets/fonts/MuseFrauncesDisplay.ttf'),
    Fraunces_600SemiBold: require('../../assets/fonts/MuseFrauncesSemibold.ttf'),
    MuseFrauncesBold: require('../../assets/fonts/MuseFrauncesBold.ttf'),
    MuseFrauncesBoldItalic: require('../../assets/fonts/MuseFrauncesBoldItalic.ttf'),
    MuseJakartaExtraBold: require('../../assets/fonts/MuseJakartaExtraBold.ttf'),
    MuseFrauncesSubheading: require('../../assets/fonts/MuseFrauncesSubheading.ttf'),
    MuseFrauncesStat: require('../../assets/fonts/MuseFrauncesStat.ttf'),
    MuseFrauncesReading: require('../../assets/fonts/MuseFrauncesReading.ttf'),
    MuseFrauncesTitle: require('../../assets/fonts/MuseFrauncesTitle.ttf'),
    MuseFrauncesNumeral: require('../../assets/fonts/MuseFrauncesNumeral.ttf'),
    MuseFrauncesTileValue: require('../../assets/fonts/MuseFrauncesTileValue.ttf'),
    MuseJakartaHeading: require('../../assets/fonts/MuseJakartaHeading.ttf'),
    PlusJakartaSans_400Regular: require('../../assets/fonts/MuseJakartaRegular.ttf'),
    PlusJakartaSans_500Medium: require('../../assets/fonts/MuseJakartaMedium.ttf'),
    PlusJakartaSans_600SemiBold: require('../../assets/fonts/MuseJakartaSemibold.ttf'),
    PlusJakartaSans_700Bold: require('../../assets/fonts/MuseJakartaBold.ttf'),
  });
  if (WEB_RENDERER) return <SafeAreaProvider><WebShell /></SafeAreaProvider>;
  if (!loaded && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }} onStartShouldSetResponderCapture={recordTouch}>
      <SafeAreaProvider>
        <ThemeProvider>
          <NativeShell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
