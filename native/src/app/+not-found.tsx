import React from 'react';
import { router } from 'expo-router';
import { Screen } from '@native/components/Screen';
import { Empty } from '@native/components/Feedback';

export default function NotFound() {
  return <Screen title="Not here" back><Empty icon="sparkle" title="This page isn’t in the app yet" action={{ label: 'Back to Today', onPress: () => router.replace('/') }} /></Screen>;
}
