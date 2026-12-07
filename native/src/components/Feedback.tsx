import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Text } from './Text';
import { Button } from './Controls';
import { Icon, type IconName } from './Icon';
import { useInk } from '@native/theme/ink';
import { useTheme } from '@native/theme/ThemeProvider';
import { space } from '@native/theme/tokens';

export function Loading({ label = 'Opening…' }: { label?: string }) {
  const ink = useInk();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} style={{ paddingVertical: space.xxl, alignItems: 'center', gap: space.sm }}>
      <ActivityIndicator color={ink.accent} />
      <Text variant="meta" tone="muted">{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry, onDiscard }: { message: string; onRetry?: () => void; onDiscard?: () => void }) {
  const { theme } = useTheme();
  return (
    <View accessibilityRole="alert" style={{ padding: space.md, gap: space.sm, borderRadius: 12, borderWidth: 1, borderColor: theme.c.moodRed }}>
      <Text variant="body">{message}</Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {onRetry ? <Button compact label="Try again" onPress={onRetry} /> : null}
        {onDiscard ? <Button compact kind="secondary" label="Load saved version" onPress={onDiscard} /> : null}
      </View>
    </View>
  );
}

/** Quiet, drawn empty state: a glyph, one line, optional action. No stock art. */
export function Empty({ icon = 'sparkle', title, detail, action }: { icon?: IconName; title: string; detail?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.lg, gap: 6 }}>
      <Icon name={icon} size={22} />
      <Text variant="section" center>{title}</Text>
      {detail ? <Text variant="meta" tone="muted" center style={{ maxWidth: 280 }}>{detail}</Text> : null}
      {action ? <Button compact kind="secondary" label={action.label} onPress={action.onPress} style={{ marginTop: 4 }} /> : null}
    </View>
  );
}

/** Saved / Saving… / Not saved, from a shared store's view. */
export function SaveStatus({ view }: { view: { pending?: boolean; saving?: boolean; error?: string } }) {
  if (view.error) return <Text variant="meta" tone="urgency">Not saved</Text>;
  if (view.pending || view.saving) return <Text variant="meta" tone="muted">Saving…</Text>;
  return null;
}
