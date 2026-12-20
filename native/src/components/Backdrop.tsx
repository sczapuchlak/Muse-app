import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '@native/theme/ThemeProvider';
import { generatedThemes } from '@native/theme/themes.generated';
import { withAlpha } from '@native/theme/ink';

/**
 * The ::backdrop behind Production's dialogs: the page colour at 40% (MuseModal) or 45% (MuseDrawer) over a 4px blur
 * of the page. Tapping it closes the dialog. Popovers have no backdrop, as on the web.
 */
export function Backdrop({ onPress, label, amount = 0.4 }: { onPress: () => void; label: string; amount?: number }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={StyleSheet.absoluteFill}>
      <BlurView intensity={14} tint="default" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(generatedThemes[theme.id].colors.background, amount) }]} />
    </Pressable>
  );
}
