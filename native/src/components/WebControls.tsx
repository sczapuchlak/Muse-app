import React from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * A labelled browser checkbox as Production draws it: an 18px square beside the label, the whole row tappable.
 * `.muse-check-row` sets accent-color: --accent-primary (`accent`); `.muse-atelier-check` leaves the browser's
 * own blue (iOS system blue).
 */
export function WebCheck({ label, checked, onChange, disabled, size = 14.72, style, accent = false }: { label: string; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean; size?: number; style?: StyleProp<ViewStyle>; accent?: boolean }) {
  const { theme } = useTheme(), c = theme.c, fillColor = accent ? c.primary : '#007aff';
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked, disabled }} accessibilityLabel={label} disabled={disabled} hitSlop={6} onPress={() => { tap(); onChange(!checked); }}
    style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32, opacity: disabled ? 0.5 : 1 }, style]}>
    <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: checked ? 0 : 1.5, borderColor: c.muted, backgroundColor: checked ? fillColor : c.surfaceControl, alignItems: 'center', justifyContent: 'center' }}>
      {checked ? <Icon name="check" size={13} color="#fff" strokeWidth={3} /> : null}
    </View>
    <Text style={{ flexShrink: 1, fontSize: size, lineHeight: size * 1.45, color: c.text }}>{label}</Text>
  </Pressable>;
}

/** globals.css .text-button: a quiet underlined action (.75rem, link ink, 44pt tall target). */
export function TextButton({ label, onPress, disabled, color, size = 12 }: { label: string; onPress: () => void; disabled?: boolean; color?: string; size?: number }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { tap(); onPress(); }} hitSlop={4}
    style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 10, backgroundColor: pressed ? theme.c.washSecondary : 'transparent', opacity: disabled ? 0.5 : 1 })}>
    <Text style={{ fontFamily: fonts.ui, fontSize: size, color: color ?? theme.c.link, textDecorationLine: 'underline' }}>{label}</Text>
  </Pressable>;
}
