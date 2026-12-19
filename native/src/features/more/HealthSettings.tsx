import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '@native/components/Text';
import { MuseButton } from '@native/components/MusePrimitives';
import { connectHealth, disconnectHealth, setWaterFromHealth, syncHealth, useHealthSync } from '@native/health/sync';

/** Apple Health (read-only): connect once, then Muse reads Health whenever it opens. Rituals choose what to follow. */
const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (back: number) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

export function HealthSettings() {
  const h = useHealthSync(), [busy, setBusy] = useState(false), [justRead, setJustRead] = useState(false);
  const run = (task: () => Promise<void>) => { setBusy(true); void task().catch((e: unknown) => Alert.alert('Apple Health', e instanceof Error ? e.message : 'Apple Health could not be connected.')).finally(() => setBusy(false)); };
  if (!h.present) return <Text variant="body" tone="muted">Apple Health works in the Muse app on iPhone (Muse or Muse Dev), not in Expo Go or the browser preview.</Text>;
  if (!h.enabled) return <View style={{ gap: 8 }}>
    <Text variant="body" tone="muted">Muse reads your steps, workouts, mindful minutes, sleep, water, nutrition and more from Apple Health. It never writes to Health. Then any ritual can follow a Health type, like 10,000 steps, a walk, strength training or 100 g of protein.</Text>
    <MuseButton label={busy ? 'Connecting…' : 'Connect Apple Health'} primary disabled={busy} onPress={() => run(connectHealth)} />
  </View>;
  const metrics = new Set(h.days.map((d) => d.metric)).size;
  const last = h.lastSync ? new Date(h.lastSync).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;
  // What Muse got from Health for today and yesterday, so a read can be checked against the Health app.
  const got = (metric: string, back: number) => h.days.find((d) => d.date === dayKey(back) && d.metric === metric)?.value ?? 0;
  const latest = `Steps: today ${Math.round(got('steps', 0)).toLocaleString()} · yesterday ${Math.round(got('steps', 1)).toLocaleString()}\nWater: today ${Math.round(got('water', 0))} oz · yesterday ${Math.round(got('water', 1))} oz`;
  const readNow = () => { setJustRead(false); run(async () => { await syncHealth(); setJustRead(true); }); };
  return <View style={{ gap: 8 }}>
    <Text variant="body">{h.syncing ? 'Reading Apple Health…' : h.error ? `Last read failed: ${h.error}` : last ? `Read ${last} · ${h.days.length.toLocaleString()} days across ${metrics} Health types` : 'Connected.'}</Text>
    {!h.syncing && !h.error && h.lastSync ? <Text variant="meta">{justRead ? `Just read ✓\n${latest}` : latest}</Text> : null}
    {h.savedToAccount === false ? <Text variant="meta" tone="muted">Saved on this iPhone only for now; your account can’t store Health totals yet.</Text> : null}
    <MuseButton label={h.water ? 'Water from Health: on' : 'Water from Health: off'} disabled={busy} onPress={() => run(() => setWaterFromHealth(!h.water))} />
    <Text variant="meta" tone="muted">Each day, Muse keeps the higher of your Muse water log and Apple Health’s total. It never lowers what you logged.</Text>
    <Text variant="meta" tone="muted">Missing something? Choose what Muse may read in the Health app → your profile → Apps → Muse.</Text>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <MuseButton label={h.syncing ? 'Reading…' : 'Read now'} disabled={busy || h.syncing} onPress={readNow} />
      <MuseButton label="Disconnect" disabled={busy} onPress={() => Alert.alert('Disconnect Apple Health?', 'Muse stops reading Health and deletes the Health totals it saved. Water already in your Muse log stays.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Disconnect', style: 'destructive', onPress: () => run(disconnectHealth) }])} />
    </View>
  </View>;
}
