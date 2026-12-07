import { openModule } from '@native/navigation/openModule';
import React from 'react';
import { Alert, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Screen, Section } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Row } from '@native/components/Controls';
import { useProfile, signOut } from '@native/data/session';
import { museEnv } from '@native/lib/supabase';
import { healthStatusLabel } from '@native/health';

export function SettingsScreen() {
  const p = useProfile();
  return (
    <Screen title="Settings" back>
      <Card>
        <Section title="Account">
          <Row title={p.firstName || 'Your account'} detail={p.email} />
          <Divider />
          <Row title="Time zone" detail={`${p.timeZone} · change it on Muse Web (Settings)`} />
        </Section>
      </Card>
      <Card>
        <Section title="Make it yours">
          <Row title="Appearance" detail="Themes" onPress={() => openModule('/appearance')} />
          <Divider />
          <Row title="Apple Health" detail={healthStatusLabel()} />
        </Section>
      </Card>
      <Card>
        <Section title="About">
          <Row title="Muse for iPhone" detail={`Version ${Constants.expoConfig?.version ?? '0.1.0'} · ${museEnv} data`} />
        </Section>
      </Card>
      <View style={{ gap: 8 }}>
        <Button kind="secondary" icon="logout" label="Sign out" onPress={() => Alert.alert('Sign out of Muse?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void signOut() }])} />
        <Text variant="meta" tone="muted" center>Muse Web stays signed in separately.</Text>
      </View>
    </Screen>
  );
}
