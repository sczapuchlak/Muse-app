import React from 'react';
import { Pressable } from 'react-native';
import { Icon } from './Icon';
import { tap } from './Controls';
import { TOUCH, webRadius } from './MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';

/** .muse-icon-button: 44px on touch, muted glyph, transparent until pressed. */
export function MuseIconButton({ icon, label, onPress, disabled }: { icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  const { theme: { c } } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.border : 'transparent', backgroundColor: pressed ? c.washSecondary : 'transparent', opacity: disabled ? 0.4 : 1 })}>
      <Icon name={icon} size={18} color={c.muted} />
    </Pressable>
  );
}

