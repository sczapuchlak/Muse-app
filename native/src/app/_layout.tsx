import '@native/lib/polyfills';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useTheme } from '@native/theme/ThemeProvider';
import { SessionGate, useProfile } from '@native/data/session';
import { connectRoutines } from '@native/features/routines/store';
import { RunnerModal } from '@native/features/routines/Runner';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** App-wide, once signed in: restores a running routine session (it follows you everywhere, like the web's dock). */
function Signed() {
  const { id, timeZone } = useProfile();
  useEffect(() => connectRoutines(id, timeZone), [id, timeZone]);
  return <RunnerModal />;
}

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
        <Signed />
      </SessionGate>
    </>
  );
}

export default function RootLayout() {
  // Muse's two families (same as next/font on the web). If loading fails, the system font stands in.
  const [loaded, error] = useFonts({
    'MuseFrauncesDisplay-Italic500': require('../../assets/fonts/MuseFrauncesDisplay-Italic500.ttf'),
    'MuseFrauncesDisplay-Italic400': require('../../assets/fonts/MuseFrauncesDisplay-Italic400.ttf'),
    'MuseFrauncesEditorial-500': require('../../assets/fonts/MuseFrauncesEditorial-500.ttf'),
    'MuseFrauncesNumeric-620': require('../../assets/fonts/MuseFrauncesNumeric-620.ttf'),
    'MuseFrauncesQuote-Italic400': require('../../assets/fonts/MuseFrauncesQuote-Italic400.ttf'),
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold });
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
