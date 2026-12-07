import React from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { dateLabel, shiftDate, weekDates } from '@/lib/dates';
import { mantraWindow, selectMantra } from '@/lib/mantras';
import { personalizedGreeting } from '@/lib/mock-profile';
import { dailyEditSample } from '@/lib/daily-edit-data';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { StarCluster, PrismaticStar } from '@native/components/StarCluster';
import { tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';

/** CSS text-wrap: balance for two lines: break where the two halves are most even (iOS has no balance). */
function balanced(text: string) {
  const words = text.split(' ');
  if (words.length < 3) return text;
  let best = 1, diff = Infinity;
  for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < diff) { diff = d; best = i; } }
  return `${words.slice(0, best).join(' ')}\n${words.slice(best).join(' ')}`;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * The web's DailyEditHeader: the editorial greeting ("Make room for a little magic, name.") with the star cluster,
 * the daily mantra (lib/mantras, same day-window rotation), the date pill (DateNavigator) and the Mon–Sun week strip
 * (WeekNavigator: selected day in the selection gradient with a star halo, today in aqua).
 */
export function DailyEditHeader({ date, today, firstName, timeZone, onChange }: { date: string; today: string; firstName: string; timeZone: string; onChange: (d: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const mantra = selectMantra('daily', mantraWindow(new Date(), timeZone));
  const step = (dir: -1 | 1) => (
    <Pressable accessibilityLabel={dir < 0 ? 'Previous day' : 'Next day'} hitSlop={8} onPress={() => { tap(); onChange(shiftDate(date, dir)); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ transform: [{ rotate: dir < 0 ? '90deg' : '-90deg' }] }}><Icon name="chevron" size={18} color={c.secondary} /></View>
    </Pressable>
  );
  return (
    <View style={{ gap: 14, marginBottom: 6 }}>
      {/* .muse-greeting: text-wrap:balance (two even lines on a phone), the star cluster inline after the last word */}
      {(() => {
        // Line 1 is everything up to the greeting's last word ("Make room for a little"); line 2 is that word plus the
        // name ("magic, stephanie.") — with or without a name.
        const words = personalizedGreeting(dailyEditSample.greeting, firstName).split(' ');
        const cut = dailyEditSample.greeting.split(' ').length - 1;
        const first = words.slice(0, cut).join(' '), second = words.slice(cut).join(' ');
        const style = { fontFamily: fonts.displayRegular, fontSize: 33, lineHeight: 39, letterSpacing: -1.3, color: c.text } as const;
        return (
          <View accessible accessibilityRole="header" accessibilityLabel={`${first ?? ''} ${second ?? ''}`.trim()}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={style}>{first}</Text>
            {second ? <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[style, { flexShrink: 1 }]}>{second}</Text>
              <View style={{ marginTop: 6 }}><StarCluster /></View>
            </View> : null}
          </View>
        );
      })()}
      <Text style={{ fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: c.muted }}>{mantra}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 999, borderWidth: 1, borderColor: withAlpha(c.secondary, 0.25), backgroundColor: withAlpha(theme.dark ? c.surfaceRaised : '#ffffff', theme.dark ? 0.85 : 0.82) }}>
        {step(-1)}
        <Pressable accessibilityHint="Return to today" onPress={() => onChange(today)} style={{ flex: 1, alignItems: 'center' }}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 15.5, color: c.text }}>{dateLabel(date)}</Text>
        </Pressable>
        {step(1)}
      </View>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4 }}>
        {weekDates(date).map((d, i) => {
          const selected = d === date, isToday = d === today;
          const body = (
            <View style={{ alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 62, paddingVertical: 4 }}>
              <Text style={{ fontFamily: fonts.uiMedium, fontSize: 10.5, letterSpacing: 0.7, textTransform: 'uppercase', color: selected ? c.selectedText : isToday ? c.inkPrimary : c.muted }}>{WEEKDAYS[i]}</Text>
              <View style={{ width: 40, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                {selected ? <View style={{ position: 'absolute', opacity: 0.2 }}><PrismaticStar size={38} tone={0} id={`wk${i}`} /></View> : null}
                <Text style={{ fontFamily: selected ? fonts.uiBold : fonts.uiSemibold, fontSize: 16, color: c.text, fontVariant: ['tabular-nums'] }}>{Number(d.slice(-2))}</Text>
              </View>
            </View>
          );
          return (
            <Pressable key={d} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={`${dateLabel(d)}${isToday ? ', today' : ''}`} onPress={() => { tap(); onChange(d); }}
              style={{ flex: 1, borderRadius: 14, borderWidth: 1.5, borderColor: selected ? c.selectedBorder : 'transparent', borderBottomColor: selected ? c.selectedBorder : isToday ? c.primary : 'transparent', overflow: 'hidden' }}>
              {selected && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end}>{body}</LinearGradient> : body}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
