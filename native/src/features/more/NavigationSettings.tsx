import React from 'react';
import { Switch, View } from 'react-native';
import { allDestinations } from '@/lib/navigation';
import { hiddenNavIds } from '@/lib/module-visibility';
import { Text } from '@native/components/Text';
import { ChoiceMenu, MuseButton } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { ALWAYS_ON, barChoices, barLabel, resetNavPrefs, setBarSlot, setModuleOn, useNavPrefs } from '@native/navigation/navPrefs';

/**
 * Settings › Navigation (her Dec 18 design): pick the three places on the bottom bar, and switch modules on or off.
 * Whatever leaves the bar goes back to its own More section; switching a module off only hides it.
 */
export function NavigationSettings() {
  const { theme } = useTheme();
  const prefs = useNavPrefs();
  const options = barChoices.filter((d) => !prefs.off.includes(d.id)).map((d) => ({ id: d.id, label: barLabel(d) }));
  const groups = ['Everyday', 'Life', 'Whimsy', 'Tools'] as const;
  return <View style={{ gap: 12 }}>
    <Text variant="body" tone="muted">Choose the three places on your bottom bar. Anything you move off the bar goes back to its section in More.</Text>
    {([0, 1, 2] as const).map((slot) => <View key={slot} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text variant="label" style={{ width: 64 }}>{['First', 'Second', 'Third'][slot]}</Text>
      <View style={{ flex: 1 }}><ChoiceMenu label={`Bottom bar, ${['first', 'second', 'third'][slot]} place`} value={prefs.bar[slot]} options={options} onSelect={(id) => setBarSlot(slot, id)} /></View>
    </View>)}
    <Text variant="label" style={{ marginTop: 6 }}>Modules</Text>
    <Text variant="meta" tone="muted">Switch off anything you don’t use. It disappears from the bar and More; nothing is deleted, and switching it back on brings everything back.</Text>
    {groups.map((g) => {
      const items = allDestinations.filter((d) => d.group === g && !hiddenNavIds.has(d.id));
      return <View key={g} style={{ gap: 2 }}>
        <Text variant="eyebrow" tone="muted">{g}</Text>
        {items.map((d) => {
          const fixed = ALWAYS_ON.has(d.id), onBar = prefs.bar.includes(d.id), on = !prefs.off.includes(d.id);
          return <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
            <View style={{ flex: 1 }}>
              <Text variant="body">{barLabel(d)}</Text>
              {fixed || onBar ? <Text variant="meta" tone="muted">{fixed ? 'Always on' : 'On your bar'}</Text> : null}
            </View>
            <Switch accessibilityLabel={`Show ${barLabel(d)}`} value={on} disabled={fixed || onBar} onValueChange={(v) => setModuleOn(d.id, v)} trackColor={{ true: theme.c.selectedBorder }} />
          </View>;
        })}
      </View>;
    })}
    <MuseButton label="Back to the original bar" onPress={resetNavPrefs} />
  </View>;
}
