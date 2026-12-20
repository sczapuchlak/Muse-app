import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { flexible, ritualCell, ritualOpportunity, weeklyDays, type RitualDefinition } from '@/lib/rituals';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { mixColor, rem } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { accentColor } from '@native/theme/accent';
import { fonts } from '@native/theme/tokens';
import { openModule } from '@native/navigation/openModule';
import { CardDescription, CardHeading, DailyCard, chartOf } from '../DailyCard';
import { DailyArt } from '../DailyArt';
import { RitualEntryEditor, RitualWeekCell } from '@native/features/rituals/RitualCell';

/**
 * components/rituals/LittleRituals.tsx: today's scheduled rituals, grouped (accent icon tile, uppercase group name with
 * a fading rule), each row with its emoji, name, weekly notes and the day's ritual cell (38px on touch); the
 * "n of m daily · k weekly" count; the drawn candle empty state; View Rituals pill.
 */
export function LittleRitualsCard({ date, today }: { date: string; today: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view] = useModule(stores.rituals);
  const state = view.state;
  const [editing, setEditing] = useState<RitualDefinition | null>(null);
  const groups = state.groups.map((group) => ({ group, rituals: state.rituals.filter((r) => r.groupId === group.id && ritualOpportunity(state, r, date)) })).filter((g) => g.rituals.length);
  const scheduled = groups.flatMap((g) => g.rituals);
  const completed = scheduled.filter((r) => ritualCell(state, r, date, today).status === 'complete').length;
  const weekly = scheduled.filter((r) => r.type === 'weekly-target' || flexible(r)).length;
  const small = (t: string) => <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{t}</Text>;
  return (
    <DailyCard tone={7}>
      <CardHeading title="Little Rituals" actions={small(view.loaded ? `${completed} of ${scheduled.length - weekly}${weekly ? ` daily · ${weekly} weekly` : ''}` : 'Loading…')} />
      {/* LittleRituals.css: the card stops at 30rem and the list scrolls inside it (heading and footer stay put); 30px shorter than that on iPhone (her Dec 18 call: it scrolls anyway). */}
      <ScrollView accessibilityLabel="Scheduled rituals" nestedScrollEnabled showsVerticalScrollIndicator style={{ maxHeight: rem(30) - 142, flexGrow: 0 }} contentContainerStyle={{ paddingTop: 12, paddingHorizontal: 4, paddingBottom: 4 }}>
        {!view.loaded ? <CardDescription>{view.error ? 'Rituals could not load. Pull to refresh.' : 'Loading your rituals…'}</CardDescription>
          : !scheduled.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><DailyArt kind="rituals" ink={chartOf(theme, 7)} /><View style={{ flex: 1 }}><CardDescription>A little room today. {state.rituals.length ? 'No rituals scheduled.' : 'Your rituals will appear here.'}</CardDescription></View></View>
            : groups.map(({ group, rituals }, gi) => {
              const accent = accentColor(theme, group.accent);
              return (
                <View key={group.id} style={{ marginTop: gi ? 12 : 0 }}>
                  <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <LinearGradient colors={[mixColor(accent, 0.3), mixColor(accent, 0.1)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' }}><Icon name={group.icon ?? 'rituals'} size={14} color={accent} /></LinearGradient>
                    <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.74), letterSpacing: rem(0.74) * 0.08, textTransform: 'uppercase', color: mixColor(accent, 0.75, c.text) }}>{group.name}</Text>
                    <LinearGradient colors={[mixColor(accent, 0.45), 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, height: 1 }} />
                  </View>
                  {rituals.map((r) => (
                    <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, paddingVertical: 2, paddingRight: 2, paddingLeft: 30 }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.85), color: c.text }}>{r.emoji ? `${r.emoji} ` : ''}{r.name}</Text>
                        {r.type === 'weekly-target' ? small(`Weekly goal · ${r.goal} ${r.unit}`) : null}
                        {flexible(r) ? small(`${weeklyDays(state, r, date)} of ${r.timesPerWeek} this week`) : null}
                      </View>
                      <RitualWeekCell ritual={r} date={date} today={today} accent={accent} size={38} view={view} onEdit={setEditing} />
                    </View>
                  ))}
                </View>
              );
            })}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingTop: 8, marginTop: 8, borderTopWidth: 1, borderTopColor: c.divider }}>
        <Pressable accessibilityRole="link" onPress={() => { tap(); openModule('/rituals'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingVertical: 5, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.76), color: c.text }}>View Rituals</Text>
          <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={12} color={c.text} /></View>
        </Pressable>
      </View>
      <RitualEntryEditor ritual={editing} date={date} today={today} onClose={() => setEditing(null)} />
    </DailyCard>
  );
}
