import React from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { weekDates, dateLabel } from '@/lib/dates';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { MuseStar, rem, webRadius } from './MusePrimitives';
import { SkyColors, skyTheme, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * components/WeekNavigator.tsx + WeekNavigator.css, with the approved native arrangement (native/src/web/viewport.ts):
 * ‹ and › sit in 32px columns either side of the seven days, the strip has no inline padding or gaps.
 * Optional progress rings are drawn by `renderNumber` (Today's rituals) so this stays one component.
 */
export function WeekStrip({ selectedDate, today, onChange, onPrevious, onNext, previousLabel = 'Previous', nextLabel = 'Next', renderNumber }: {
  selectedDate: string; today: string; onChange: (date: string) => void; onPrevious?: () => void; onNext?: () => void; previousLabel?: string; nextLabel?: string;
  renderNumber?: (date: string, selected: boolean) => React.ReactNode | null;
}) {
  const theme = skyTheme(useTheme().theme);
  const c = theme.c;
  const step = (dir: 'prev' | 'next') => {
    const fn = dir === 'prev' ? onPrevious : onNext;
    if (!fn) return null;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={dir === 'prev' ? previousLabel : nextLabel} onPress={() => { tap(); fn(); }}
        style={({ pressed }) => ({ width: 32, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ transform: [{ rotate: dir === 'prev' ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={18} color={c.text} /></View>
      </Pressable>
    );
  };
  return (
    <SkyColors>
    <View accessibilityRole="tablist" accessibilityLabel="Week containing the selected day" style={{ flexDirection: 'row', alignItems: 'stretch', paddingVertical: 2 }}>
      {step('prev')}
      {weekDates(selectedDate).map((date, i) => {
        const selected = date === selectedDate, isToday = date === today;
        const custom = renderNumber?.(date, selected) ?? null;
        const label = `${dateLabel(date)}${isToday ? ', today' : ''}`;
        return (
          <Pressable key={date} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected }} aria-selected={selected} onPress={() => { if (!selected) { tap(); onChange(date); } }}
            style={{ flex: 1, minWidth: 0, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 4, borderRadius: webRadius.control, borderWidth: 1, overflow: 'hidden',
              borderColor: selected ? c.selectedBorder : 'transparent', borderBottomColor: selected ? c.selectedBorder : isToday ? c.primary : 'transparent' }}>
            {selected && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.62), letterSpacing: rem(0.62) * 0.06, textTransform: 'uppercase', color: selected ? c.selectedText : isToday ? c.inkPrimary : c.muted }}>{weekdays[i]}</Text>
              {isToday && !selected && !custom ? <MuseStar size={10} color="aqua" /> : null}
            </View>
            <View style={{ width: '100%', height: custom ? 38 : 28, alignItems: 'center', justifyContent: 'center' }}>
              {custom ?? (
                <>
                  {/* Glow-up 2: the selected-day star stays as a halo (opacity .2) and the date reads first. */}
                  {selected ? <View style={{ position: 'absolute' }}><MuseStar size={38} opacity={0.2} /></View> : null}
                  <Text style={{ fontFamily: selected ? fonts.uiBold : fonts.uiSemibold, fontSize: rem(0.95), color: c.text, fontVariant: ['tabular-nums'] }}>{Number(date.slice(-2))}</Text>
                </>
              )}
            </View>
          </Pressable>
        );
      })}
      {step('next')}
    </View>
    </SkyColors>
  );
}
