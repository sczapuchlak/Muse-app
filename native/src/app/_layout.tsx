import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
export const unstable_settings = { initialRouteName: 'muse' };

export default function RootLayout() {
  useEffect(() => { void SplashScreen.hideAsync().catch(() => undefined); }, []);
  return <SafeAreaProvider>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="muse" />
      {/* Keep earlier native screens for integrations/reference, outside the recovery experience. */}
      <Stack.Protected guard={false}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task/[id]" />
        <Stack.Screen name="event/[id]" />
        <Stack.Screen name="journal/[id]" />
      </Stack.Protected>
    </Stack>
  </SafeAreaProvider>;
}
