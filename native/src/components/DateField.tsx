import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Text } from './Text';
import { Chip } from './Controls';
import { Icon } from './Icon';
import { Sheet } from './Screen';
import { useInk } from '@native/theme/ink';
import { useTheme } from '@native/theme/ThemeProvider';
import { radius } from '@native/theme/tokens';

const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y!, m! - 1, d!, 12); };
const label = (iso: string) => new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));

/** A local calendar date (YYYY-MM-DD), optional. Uses the iOS compact date picker. */
export function DateField({ label: title, value, onChange, optional, emptyLabel = 'No date', hideLabel }: { label: string; value?: string; onChange: (v: string | undefined) => void; optional?: boolean; emptyLabel?: string; /** the caller draws its own label (title still names the control) */ hideLabel?: boolean }) {
  const ink = useInk();
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 4 }} accessibilityLabel={hideLabel ? title : undefined}>
      {hideLabel ? null : <Text variant="meta" tone="muted">{title}</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {value ? (
          <DateTimePicker value={fromIso(value)} mode="date" display="compact" accentColor={theme.c.focus} themeVariant={theme.dark && !ink.inCard ? 'dark' : 'light'} onChange={(_, d) => { if (d) onChange(toIso(d)); }} />
        ) : open ? null : (
          <Pressable accessibilityRole="button" onPress={() => { setOpen(true); onChange(toIso(new Date())); }} style={{ paddingHorizontal: 12, height: 34, justifyContent: 'center', borderRadius: radius.sm, backgroundColor: ink.fill }}>
            <Text variant="label">{emptyLabel}</Text>
          </Pressable>
        )}
        {value && optional ? <Chip label="Clear" onPress={() => { setOpen(false); onChange(undefined); }} /> : null}
      </View>
    </View>
  );
}

/** HH:MM local time, optional. */
export function TimeField({ label: title, value, onChange, required }: { label: string; value?: string; onChange: (v: string | undefined) => void; /** no Clear: a time is always set */ required?: boolean }) {
  const ink = useInk();
  const { theme } = useTheme();
  const date = new Date(2000, 0, 1, Number(value?.slice(0, 2) ?? 9), Number(value?.slice(3, 5) ?? 0));
  return (
    <View style={{ gap: 4 }}>
      <Text variant="meta" tone="muted">{title}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {value ? (
          <DateTimePicker value={date} mode="time" display="compact" minuteInterval={5} accentColor={theme.c.focus} themeVariant={theme.dark && !ink.inCard ? 'dark' : 'light'}
            onChange={(_, d) => { if (d) onChange(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`); }} />
        ) : (
          <Chip label="Add a time" onPress={() => onChange('09:00')} />
        )}
        {value && !required ? <Chip label="Clear" onPress={() => onChange(undefined)} /> : null}
      </View>
    </View>
  );
}
export { label as dateChipLabel };

/**
 * MuseDatePicker with `triggerText` (`.muse-button.muse-date-picker-trigger`): a calendar button with its own words that
 * opens the month in a popover; picking a day closes it. Days after `max` stay off.
 */
export function DateJumpButton({ label: title, triggerText, value, max, onChange }: { label: string; /** Left out: just the calendar, in a round button. */ triggerText?: string; value: string; max?: string; onChange: (v: string) => void }) {
  const ink = useInk(), { theme } = useTheme(), [open, setOpen] = useState(false);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${label(value)}`} accessibilityState={{ expanded: open }} onPress={() => setOpen(true)}
      style={({ pressed }) => ({ alignSelf: triggerText ? 'flex-start' : 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: triggerText ? 40 : 44, width: triggerText ? undefined : 44, paddingHorizontal: triggerText ? 14 : 0, borderRadius: triggerText ? 12 : 22, borderWidth: 1, borderColor: theme.c.border, backgroundColor: pressed ? theme.c.surfaceSubtle : (theme.c.surfaceControl ?? theme.c.surface) })}>
      <Icon name="calendar" size={17} color={ink.text} />{triggerText ? <Text style={{ fontSize: 14, color: ink.text }}>{triggerText}</Text> : null}
    </Pressable>
    <Sheet popover visible={open} title={title} onClose={() => setOpen(false)}>
      <DateTimePicker value={fromIso(value)} mode="date" display="inline" maximumDate={max ? fromIso(max) : undefined} accentColor={theme.c.focus} themeVariant={theme.dark ? 'dark' : 'light'} onChange={(_, d) => { if (d) { onChange(toIso(d)); setOpen(false); } }} />
    </Sheet>
  </>;
}
