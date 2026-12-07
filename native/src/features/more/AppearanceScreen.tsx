import React from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen, Section } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { useTheme, themeList } from '@native/theme/ThemeProvider';
import { radius } from '@native/theme/tokens';

/** All of Muse's themes, same names and colors as the web (generated from app/themes.css). */
export function AppearanceScreen() {
  const { theme, setTheme } = useTheme();
  return (
    <Screen title="Appearance" back>
      <Section title="Theme" detail="Saved on this iPhone, like the web saves it per browser.">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {themeList.map((t) => {
            const on = t.id === theme.id;
            return (
              <Pressable key={t.id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={t.name} onPress={() => { tap(); setTheme(t.id); }}
                style={{ width: '48%', borderRadius: radius.lg, overflow: 'hidden', borderWidth: on ? 2 : 1, borderColor: on ? theme.c.focus : theme.c.border }}>
                <View style={{ backgroundColor: t.c.background, padding: 10, gap: 8 }}>
                  <LinearGradient colors={t.cardBorder as unknown as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 38, borderRadius: radius.md, padding: 1 }}>
                    <View style={{ flex: 1, borderRadius: radius.md - 1, backgroundColor: t.c.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 }}>
                      {[t.c.icon1, t.c.icon2, t.c.icon3].map((c, i) => <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c }} />)}
                    </View>
                  </LinearGradient>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text variant="label" color={t.c.text} numberOfLines={1} style={{ flex: 1 }}>{t.name}</Text>
                    {on ? <Icon name="check" size={14} color={t.c.text} /> : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Section>
    </Screen>
  );
}
