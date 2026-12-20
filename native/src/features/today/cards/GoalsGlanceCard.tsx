import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { goalStatusLabel, currentVersion, evaluatePeriod, goalMetricInfo, goalSpec, versionAt } from '@/lib/wellness-goals';
import { measureDays, periodStart } from '@/lib/progress/engine';
import { defaultInsightsPreferences, readInsightsPreferences } from '@/lib/insights/preferences';
import { Text } from '@native/components/Text';
import { mixColor, rem } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/preview';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardHeading, DailyCard, GhostButton } from '../DailyCard';

/** The Insights "daily goals" preference (lib/insights/preferences), read once per account. */
function useDailyGoalsPreference(enabled: boolean) {
  const { id } = useProfile();
  const [state, setState] = useState<{ loaded: boolean; on: boolean }>({ loaded: false, on: defaultInsightsPreferences.dailyGoals });
  useEffect(() => {
    if (!enabled) return;
    if (PREVIEW) { setState({ loaded: true, on: defaultInsightsPreferences.dailyGoals }); return; }
    let live = true;
    readInsightsPreferences(supabase() as never, id).then((p) => { if (live) setState({ loaded: true, on: p.dailyGoals }); }).catch(() => { if (live) setState((s) => ({ ...s, loaded: true })); });
    return () => { live = false; };
  }, [enabled, id]);
  return state;
}

/**
 * components/nourish/WellnessGoalsGlance.tsx: "Goals" — each active Wellness goal for the selected date's period, its
 * value / target · status and an 8px meter (primary → secondary). Shown only when there are active goals and the
 * Insights preference allows it; reads the same records and logs nothing.
 */
export function GoalsGlanceCard({ date, today }: { date: string; today: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const profile = useProfile();
  const [view] = useModule(stores.wellness);
  const state = view.state;
  const active = (state.goals ?? []).filter((g) => versionAt(g, periodStart(date, g.period))?.status === 'active' && currentVersion(g)?.status !== 'inactive');
  const pref = useDailyGoalsPreference(active.length > 0);
  if (!view.loaded || !active.length || !pref.loaded || !pref.on) return null;
  const sources = { timeZone: profile.timeZone, wellness: state };
  const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  return (
    <DailyCard tone={1}>
      <CardHeading title="Goals" actions={<GhostButton label="Open" href="/wellness?tab=goals" />} />
      <View style={{ gap: 12 }}>
        {active.map((g) => {
          const v = versionAt(g, periodStart(date, g.period))!;
          const result = evaluatePeriod(g, measureDays(goalSpec(g, v.unit), sources as never).days, periodStart(date, g.period), today);
          const pct = result.target ? Math.min(100, (result.value / result.target) * 100) : 0;
          const info = goalMetricInfo[g.metric];
          const when = g.period === 'week' ? 'this week' : 'today';
          const status = goalStatusLabel(result.status, info.basis);
          return (
            <View key={g.id}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 10, rowGap: 2, marginBottom: 6 }}>
                <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.88), color: c.text }}>{info.label} <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{when}</Text></Text>
                <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{fmt.format(result.value)} / {v.target} {v.unit} · {status}</Text>
              </View>
              <View accessibilityRole="progressbar" accessibilityLabel={`${info.label} ${when}: ${result.value} of ${v.target} ${v.unit}, ${status}`} style={{ height: 8, borderRadius: 999, backgroundColor: mixColor(c.text, 0.09), overflow: 'hidden' }}>
                <LinearGradient colors={[c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct}%`, height: '100%', borderRadius: 999 }} />
              </View>
            </View>
          );
        })}
      </View>
    </DailyCard>
  );
}
