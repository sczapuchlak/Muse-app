import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { accentPresets, isHexColor, type AccentColor } from '@/lib/appearance-values';
import { Text } from './Text';
import { tap } from './Controls';
import { TOUCH, rem, webRadius } from './MusePrimitives';
import { useTheme, type MuseTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { accentColor } from '@native/theme/accent';

/** lib/appearance-values pinAccent(): a preset resolved to the current theme's hex, so saved colours stay put. */
export function pinAccent(theme: MuseTheme, value: AccentColor): `#${string}` {
  if (isHexColor(value)) return value;
  const raw = accentColor(theme, value);
  return isHexColor(raw) ? raw : '#8050cf';
}

/** components/MuseColorPicker.tsx: the theme swatches (36px on touch), then the hex row (preview chip + text). */
export function MuseColorPicker({ label = 'Accent color', value, onChange }: { label?: string; value: AccentColor; onChange: (v: `#${string}`) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [hex, setHex] = useState<string>(isHexColor(value) ? value : ''), [picked, setPicked] = useState<string | null>(null);
  const valid = !hex || isHexColor(hex);
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.muted }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {accentPresets.map((p) => {
          const on = value === p || picked === p;
          return (
            <Pressable key={p} accessibilityRole="button" accessibilityLabel={`${p} color`} accessibilityState={{ selected: on }} onPress={() => { tap(); const next = pinAccent(theme, p); setPicked(p); setHex(next); onChange(next); }}
              style={{ width: 36, height: 36, borderRadius: 18, borderWidth: on ? 3 : 2, borderColor: on ? c.selectedBorder : c.border, backgroundColor: accentColor(theme, p) }} />
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1, borderColor: c.border, backgroundColor: accentColor(theme, value) }} />
        <TextInput accessibilityLabel={`${label} hex value`} value={hex} placeholder="#8050cf" placeholderTextColor={c.muted} maxLength={7} autoCapitalize="none" autoCorrect={false}
          onChangeText={(t) => { setPicked(null); setHex(t); if (isHexColor(t)) onChange(t); }} onBlur={() => { if (!valid) setHex(isHexColor(value) ? value : ''); }}
          style={{ width: 150, minHeight: TOUCH, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16 }} />
      </View>
      {!valid ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.74), color: c.urgency }}>Use six hexadecimal digits, such as #8050cf.</Text> : null}
    </View>
  );
}
