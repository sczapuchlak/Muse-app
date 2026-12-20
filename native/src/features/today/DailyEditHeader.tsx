import React from 'react';
import { Pressable, View } from 'react-native';
import { shiftDate } from '@/lib/dates';
import { mantraWindow, selectMantra } from '@/lib/mantras';
import { Text } from '@native/components/Text';
import { StarCluster } from '@native/components/StarCluster';
import { tap } from '@native/components/Controls';
import { WeekStrip } from '@native/components/WeekStrip';
import { skyTheme, SkyColors, useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';


/**
 * The web's DailyEditHeader: the editorial greeting ("Make room for a little magic, name.") with the star cluster,
 * the daily mantra (lib/mantras, same day-window rotation), the date pill (DateNavigator) and the Mon–Sun week strip
 * (WeekNavigator: selected day in the selection gradient with a star halo, today in aqua).
 */
export function DailyEditHeader({ date, today, firstName, timeZone, onChange }: { date: string; today: string; firstName: string; timeZone: string; onChange: (d: string) => void }) {
  const theme = skyTheme(useTheme().theme);
  const c = theme.c;
  const mantra = selectMantra('daily', mantraWindow(new Date(), timeZone));
  // Approved native copy (native/src/web/greeting.ts, cd7c45c): one phone line, "You are magic, Name." with the
  // star cluster inline after it. The date pill keeps its label; its ‹ › move beside the week strip (calendar.ts).
  const name = firstName.trim();
  const greeting = name ? `You are magic, ${name[0]!.toLocaleUpperCase()}${name.slice(1)}.` : 'You are magic.';
  return (
    <SkyColors>
    <View style={{ gap: 8, marginBottom: 0 }}>
      <View accessible accessibilityRole="header" accessibilityLabel={greeting} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flexShrink: 1, fontFamily: fonts.displayRegular, fontSize: 33, lineHeight: 39, letterSpacing: -1.3, color: c.text }}>{greeting}</Text>
        <View style={{ marginTop: 6 }}><StarCluster /></View>
      </View>
      <Text style={{ fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: c.muted }}>{mantra}</Text>
      {/* Stephanie, Dec 7: no separate date pill on native — the week strip (days + arrows) is the one date control. */}
      <WeekStrip selectedDate={date} today={today} onChange={onChange} onPrevious={() => onChange(shiftDate(date, -1))} onNext={() => onChange(shiftDate(date, 1))} previousLabel="Previous day" nextLabel="Next day" />
    </View>
    </SkyColors>
  );
}
