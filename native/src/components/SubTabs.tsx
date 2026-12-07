import React, { useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from './Text';
import { AuraLine } from './Surfaces';
import { tap } from './Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * A module's established subpages (the web's section nav), as one compact scrolling row: label + short gradient
 * underline on the active tab. Labels and order come from the web module, never invented.
 */
export function SubTabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: readonly { id: T; label: string }[]; onChange: (id: T) => void }) {
  const { theme } = useTheme();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={{ gap: 16, paddingRight: 8 }}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }} onPress={() => { if (!on) { tap(); onChange(t.id); } }} style={{ alignItems: 'center', gap: 3, paddingTop: 2 }}>
            <Text variant="label" color={on ? theme.c.text : theme.c.muted} style={{ fontFamily: on ? fonts.uiSemibold : fonts.uiMedium, fontSize: 14 }}>{t.label}</Text>
            <View style={{ height: 2 }}>{on ? <AuraLine width={20} height={2} /> : null}</View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
