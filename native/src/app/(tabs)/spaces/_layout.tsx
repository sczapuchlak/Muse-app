import React from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '@native/theme/ThemeProvider';

/** A module's own stack inside the tab shell: its pages push here while the bottom bar stays. */
export default function ModuleLayout() {
  const { theme } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.c.background } }} />;
}
