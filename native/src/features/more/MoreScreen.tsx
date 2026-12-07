import React from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Section } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Row } from '@native/components/Controls';
import { Icon, IconTile } from '@native/components/Icon';
import { moreDestinations } from '@native/navigation/destinations';
import { museEnv } from '@native/lib/supabase';

const WEB = museEnv === 'production' ? 'https://hellomuse.life' : 'https://muse-staging-khaki.vercel.app';

/** Everything beyond the three tabs, grouped like the web sidebar (Everyday · Life · Whimsy · Tools). */
export function MoreScreen() {
  const groups = ['Everyday', 'Life', 'Whimsy', 'Tools'] as const;
  return (
    <Screen title="More">
      {groups.map((g) => {
        const items = moreDestinations.filter((d) => d.group === g);
        if (!items.length) return null;
        return (
          <Section key={g} title={g}>
            <Card pad={10}>
              {items.map((d, i) => (
                <View key={d.id}>
                  {i ? <Divider inset={44} /> : null}
                  <Row
                    title={d.label}
                    detail={d.route ? undefined : 'Opens Muse Web'}
                    leading={<IconTile name={d.icon} size={32} tone={(i % 3) as 0 | 1 | 2} />}
                    trailing={<View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={16} /></View>}
                    onPress={() => (d.route ? router.push(d.route as never) : void Linking.openURL(`${WEB}${d.href}`))}
                  />
                </View>
              ))}
            </Card>
          </Section>
        );
      })}
      <Text variant="meta" tone="muted" center>Same account and data as Muse Web.</Text>
    </Screen>
  );
}
