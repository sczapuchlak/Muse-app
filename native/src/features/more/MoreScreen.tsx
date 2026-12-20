import { useStreamNavigation } from '@native/features/stream/navigation';
import { useProfile } from '@native/data/session';
import { openModule } from '@native/navigation/openModule';
import React from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Section } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Row } from '@native/components/Controls';
import { Icon, IconTile } from '@native/components/Icon';
import type { MuseTone } from '@native/theme/mark';
import { useMoreDestinations } from '@native/navigation/destinations';
import { webOrigin as WEB } from '@native/lib/supabase';
import { MuseAvatar } from '@native/components/MuseAvatar';
import { useMyProfile } from '@native/features/profile/useMyProfile';

/** Everything beyond the three tabs, grouped like the web sidebar (Everyday · Life · Whimsy · Tools). */
export function MoreScreen() {
  const showStream = useStreamNavigation(useProfile().id);
  const moreDestinations = useMoreDestinations();
  const groups = ['Everyday', 'Life', 'Whimsy', 'Tools'] as const;
  // ProfileNavIcon / ProfileNavLabel: once you have an identity, the profile row is your portrait (gold ring for the creator) and @username.
  const me = useMyProfile().identity;
  return (
    <Screen title="More">
      {groups.map((g) => {
        const items = moreDestinations.filter((d) => d.group === g && (d.id !== 'stream' || showStream));
        if (!items.length) return null;
        return (
          <Section sky key={g} title={g}>
            <Card pad={10}>
              {items.map((d, i) => (
                <View key={d.id}>
                  {i ? <Divider inset={44} /> : null}
                  <Row
                    title={d.id === 'profile' && me?.username ? `@${me.username}` : d.label}
                    detail={d.route ? undefined : 'Opens Muse Web'}
                    leading={d.id === 'profile' && me?.avatarId ? <MuseAvatar id={me.avatarId} size={32} creator={!!me.creator} decorative /> : <IconTile name={d.icon} size={32} tone={((i % 8) + 1) as MuseTone} />}
                    trailing={<View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={16} /></View>}
                    onPress={() => (d.route ? openModule(d.route) : void Linking.openURL(`${WEB}${d.href}`))}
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
