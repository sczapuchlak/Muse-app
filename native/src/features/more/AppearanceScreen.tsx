import React from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { tap } from '@native/components/Controls';
import { useTheme, themeList } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { radius, fonts } from '@native/theme/tokens';

/**
 * Appearance, as Muse Web's theme grid (components/AppearanceChoices.tsx + AppearanceSettings.css): a gradient-edged
 * tile per theme with its own designed preview (drawn from the theme's CSS gradient), its name and subtitle, and a
 * check on the chosen one; two columns on a phone, like the web below 700px.
 */
export function AppearanceScreen() {
  const { theme, setTheme } = useTheme();
  return (
    <Screen title="Appearance" back>
      <Text variant="meta" tone="muted">Themes are saved on this iPhone, as the web saves them per browser.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {themeList.map((t) => {
          const on = t.id === theme.id;
          return (
            <Pressable key={t.id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${t.name}. ${t.subtitle}`} onPress={() => { tap(); setTheme(t.id); }} style={{ width: '48.5%' }}>
              <Card pad={8} style={on ? { shadowColor: theme.c.selectedBorder, shadowOpacity: 0.5, shadowRadius: 6 } : undefined}>
                <View style={{ gap: 6, borderRadius: radius.md, backgroundColor: on ? withAlpha(theme.c.selectedBorder, 0.1) : 'transparent' }}>
                  <CssGradient css={t.preview} radius={10} style={{ height: 64, width: '100%', borderWidth: 1, borderColor: withAlpha('#ffffff', 0.35) }} />
                  <Text variant="label" tone="card" style={{ fontFamily: fonts.uiBold, paddingRight: 14 }} numberOfLines={1}>{t.name}</Text>
                  <Text variant="meta" tone="cardMuted" numberOfLines={3} style={{ fontSize: 11, lineHeight: 14, minHeight: 42 }}>{t.subtitle}</Text>
                  {on ? <View style={{ position: 'absolute', right: 2, bottom: 2 }}><Icon name="check" size={16} color={theme.c.info} strokeWidth={2.2} /></View> : null}
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
