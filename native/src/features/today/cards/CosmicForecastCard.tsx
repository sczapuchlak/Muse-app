import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { oklchAdjust } from '@native/theme/mark';
import { zodiacLabel, zodiacSigns, type ZodiacSign } from '@/lib/cosmic-forecast';
import { forecastDayState } from '@/lib/astrology/forecast-reference';
import type { HoroscopeResult } from '@/lib/astrology/forecast';
import { Text } from '@native/components/Text';
import { IconTile } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { MuseButton, MuseStar, mixColor, rem } from '@native/components/MusePrimitives';
import { useProfile } from '@native/data/session';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { cardColors, useTheme, type MuseTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { openModule } from '@native/navigation/openModule';
import { requestForecast } from '@native/features/whimsy/observatory/data';
import { CardDescription, CardHeading, DailyCard, GhostButton, chartOf } from '../DailyCard';
import { DailyArt } from '../DailyArt';

/** components/astrology/ZodiacGlyph.tsx paths (24px grid, 1.7 rounded stroke). */
export const zodiacPaths: Record<ZodiacSign, string> = {
  aries: 'M12 20V10M12 10c0-3.6-1.9-6-4.6-6C5.2 4 4 5.7 4 7.6 4 9.9 5.8 11.4 7.6 11.2M12 10c0-3.6 1.9-6 4.6-6C18.8 4 20 5.7 20 7.6c0 2.3-1.8 3.8-3.6 3.6',
  taurus: 'M5 4.2c1.2 3.6 3.9 5.6 7 5.6s5.8-2 7-5.6M12 9.8a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  gemini: 'M5 4.5c4.3 1.6 9.7 1.6 14 0M5 19.5c4.3-1.6 9.7-1.6 14 0M9 6v12M15 6v12',
  cancer: 'M19 9.2c-2.2-3-6.3-4.1-10.2-3M5 14.8c2.2 3 6.3 4.1 10.2 3M9 9.2a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0ZM19.4 14.8a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0Z',
  leo: 'M11 15.2a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM11 15.2c0-6.2 1.3-10.2 5-10.2 2.6 0 3.8 2.2 3 4.6-.9 2.6-3.4 4.6-2.4 7.2.6 1.6 2.4 1.9 3.4.6',
  virgo: 'M4 8v10M4 9c0-2.4 3.4-2.4 3.4 0v9M7.4 9c0-2.4 3.4-2.4 3.4 0v8.4c0 2.4 2.6 3.6 5 1.8M10.8 12.6c1.8-2.4 6.4-2.6 6.6.6.1 2.4-2.6 4.4-6.6 5.4',
  libra: 'M4 20h16M4 15.6h4.6a3.4 3.4 0 1 1 6.8 0H20',
  scorpio: 'M4 8v10M4 9c0-2.4 3.2-2.4 3.2 0v9M7.2 9c0-2.4 3.2-2.4 3.2 0v9M10.4 9c0-2.4 3.2-2.4 3.2 0v8.2c0 1.6 1.2 2.8 2.8 2.8H20m-2.2-2.2L20 20l-2.2 2.2',
  sagittarius: 'M5 19 19 5M12.4 5H19v6.6M7.6 11.6l4.8 4.8',
  capricorn: 'M4 6.4c2 .1 3.2 2.8 3.2 6V18M7.2 10.4c0-3.2 1.9-5.4 4-5.4 2.2 0 3.4 2.6 3.4 5.6v4.2c0 2.6 1.6 4.4 3.4 4.4a2.8 2.8 0 0 0 0-5.6c-1.8 0-3.4 1.4-3.4 3.4',
  aquarius: 'M3.5 10.2 6.3 8l2.8 2.2L11.9 8l2.8 2.2L17.5 8l2.8 2.2M3.5 16.2 6.3 14l2.8 2.2 2.8-2.2 2.8 2.2 2.8-2.2 2.8 2.2',
  pisces: 'M6.4 4c3.2 3.4 3.2 12.6 0 16M17.6 4c-3.2 3.4-3.2 12.6 0 16M5 12h14',
};
/** Twelve hues from the theme's eight inks, ordered so neighbouring signs never share one (signHue). */
export function signColor(theme: MuseTheme, sign: ZodiacSign) {
  const k = (n: number) => chartOf(theme, n);
  const hues = [k(2), k(1), k(4), k(5), k(3), k(7), k(6), mixColor(k(4), 0.55, k(2)), mixColor(k(1), 0.55, k(3)), mixColor(k(5), 0.55, k(2)), mixColor(k(4), 0.5, k(3)), mixColor(k(6), 0.5, k(1))];
  return hues[zodiacSigns.indexOf(sign)] ?? k(5);
}
const LIGHT_SIGN_THEMES = new Set<string>(['iridescent', 'solstice', 'issya-bday', 'bubblegum-baby', 'nightbloom', 'all-american-girl']);
/** ZodiacTile: the glyph on a flat tinted square in the sign's colour (sm 28px / md 44px). */
export function ZodiacTile({ sign, size = 'md' }: { sign: ZodiacSign | null; size?: 'sm' | 'md' | 'lg' }) {
  const theme = cardColors(useTheme().theme);
  const color = sign ? signColor(theme, sign) : chartOf(theme, 5);
  // ZodiacGlyph.css: the glyph is deepened on light themes (l ≤ .45, c ≥ .13) and lifted elsewhere (l ≥ .8) so it never reads dull.
  const ink = LIGHT_SIGN_THEMES.has(theme.id) ? oklchAdjust(color, (l, c) => [Math.min(l, 0.45), Math.max(c, 0.13)]) : oklchAdjust(color, (l, c) => [Math.max(l, 0.8), c]);
  const box = size === 'sm' ? 28 : size === 'lg' ? 56 : 44, px = size === 'sm' ? 18 : size === 'lg' ? 30 : 24;
  return (
    <LinearGradient importantForAccessibility="no-hide-descendants" colors={[mixColor(color, 0.26), mixColor(color, 0.08)]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ width: box, height: box, borderRadius: size === 'sm' ? 9 : size === 'lg' ? 18 : 14, borderWidth: 1, borderColor: mixColor(color, 0.5), alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={px} height={px} viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d={sign ? zodiacPaths[sign] : 'M12 4v4M12 16v4M4 12h4M16 12h4'} /></Svg>
    </LinearGradient>
  );
}

/** Profile cosmic preferences (useCosmicPreferences → account preferences on the profile row). */
function useCosmic() {
  const { id } = useProfile();
  const [prefs, setPrefs] = useState<{ ready: boolean; enabled: boolean; sign: ZodiacSign | null; category: string }>({ ready: false, enabled: false, sign: null, category: 'overview' });
  useEffect(() => {
    if (PREVIEW) { setPrefs({ ready: true, enabled: true, sign: 'libra', category: 'overview' }); return; }
    let live = true;
    void supabase().from('profiles').select('cosmic_enabled,zodiac_sign,daily_forecast_category').eq('id', id).single().then(({ data }) => {
      const p = data as { cosmic_enabled?: boolean; zodiac_sign?: ZodiacSign | null; daily_forecast_category?: string } | null;
      if (live) setPrefs({ ready: true, enabled: !!p?.cosmic_enabled, sign: p?.zodiac_sign ?? null, category: p?.daily_forecast_category ?? 'overview' });
    });
    return () => { live = false; };
  }, [id]);
  return prefs;
}

/** **bold** and *italic* source words. */
function SourceWords({ text, style }: { text: string; style: object }) {
  return <Text style={style}>{text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/gu).map((p, i) => p.startsWith('**') && p.endsWith('**') ? <Text key={i} style={{ fontFamily: fonts.editorial }}>{p.slice(2, -2)}</Text> : p.startsWith('*') && p.endsWith('*') ? <Text key={i}>{p.slice(1, -1)}</Text> : p)}</Text>;
}

/**
 * components/CosmicForecast.tsx (compact, Daily Edit): heading with the sign name and its tile; today's reading as an
 * italic editorial excerpt (live, only for the reader's own today), Read full forecast and Cosmic Observatory, then
 * Preferences and the CosmyDay attribution. Another day never shows a forecast: it says what was (not) kept.
 */
export function CosmicForecastCard({ date, today }: { date: string; today: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const profile = useProfile();
  const prefs = useCosmic();
  const [result, setResult] = useState<HoroscopeResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!prefs.sign || date !== today) return;
    let live = true; setResult(null);
    (async () => {
      // The same request Astrology makes (Muse's forecast route with the account's bearer token); sample mode answers
      // locally there and never contacts a server.
      try {
        const json = await requestForecast({ sign: prefs.sign!, date: today, timeZone: profile.timeZone, category: 'overview', period: 'daily', language: 'en' });
        if (live) setResult(json);
      } catch { if (live) setResult({ status: 'error', code: 'provider', message: 'The forecast could not load. Please try again.' } as HoroscopeResult); }
    })();
    return () => { live = false; };
  }, [prefs.sign, date, today, profile.timeZone, attempt]);
  if (!prefs.ready || !prefs.enabled) return null;
  const pref = <Pressable accessibilityRole="link" onPress={() => { tap(); openModule('/settings'); }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.78), color: c.text, textDecorationLine: 'underline' }}>Preferences</Text></Pressable>;
  const state = (text: string, alert = false) => (
    <View accessibilityRole={alert ? 'alert' : 'text'} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      <MuseStar size={17} /><Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.88), lineHeight: rem(0.88) * 1.5, color: c.muted }}>{text}</Text>
    </View>
  );
  const ready = result && (result as { status: string }).status === 'ready' ? (result as Extract<HoroscopeResult, { status: 'ready' }>) : null;
  const history = date !== today ? forecastDayState(date, today) : null;
  const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
  return (
    <DailyCard tone={5}>
      <CardHeading title="Cosmic Forecast" icon="moon" actions={prefs.sign ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.8), color: c.text }}>{zodiacLabel(prefs.sign)}</Text><ZodiacTile sign={prefs.sign} size="sm" /></View> : undefined} />
      {!prefs.sign ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><DailyArt kind="forecast" ink={chartOf(theme, 5)} /><View style={{ flex: 1 }}><CardDescription>A small daily discovery, if you like. <Text onPress={() => openModule('/settings')} style={{ color: c.link, textDecorationLine: 'underline' }}>Choose your sign</Text> to begin.</CardDescription></View></View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 8 }}><GhostButton label="The Cosmos" href="/dreams" /></View>
          <View style={{ marginTop: 8 }}>{pref}</View>
        </>
      ) : history ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <IconTile name={history === 'future' ? 'hourglass' : 'crescent'} size={36} tone={5} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: fonts.displayRegular, fontSize: rem(1.12), lineHeight: rem(1.12) * 1.3, color: c.text }}>{history === 'future' ? 'The sky hasn’t written this day yet.' : 'Your cosmic forecast for this day wasn’t saved.'}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), lineHeight: rem(0.82) * 1.5, color: c.muted }}>{history === 'future' ? `Forecasts arrive on their own day. Come back on ${dayName}.` : 'Forecasts belong to their own day and aren’t kept afterward. When one says something worth keeping, add a reflection and it will be waiting here.'}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border }}>{pref}<Text onPress={() => openModule('/dreams')} style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.78), color: c.text, textDecorationLine: 'underline' }}>Cosmic Journal</Text></View>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {!result ? state('Looking to the sky for your current reading…') : ready ? <SourceWords text={ready.forecast.preview} style={{ fontFamily: fonts.ui, fontSize: rem(0.95), lineHeight: rem(0.95) * 1.5, color: c.text }} /> : state((result as { message?: string }).message ?? 'The forecast could not load. Please try again.', (result as { status: string }).status === 'error')}
          {/* .muse-cosmic-forecast-actions on a phone: one row of real buttons, so they never read as part of the reading */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {ready ? <MuseButton label="Read full forecast" selected style={{ flex: 1, minHeight: 40, height: 40 }} onPress={() => openModule('/dreams')} /> : null}
            {result && (result as { status: string }).status === 'error' ? <MuseButton label="Try again" primary style={{ flex: 1, minHeight: 40, height: 40 }} onPress={() => setAttempt((a) => a + 1)} /> : null}
            <MuseButton label="The Cosmos" style={{ flex: 1, minHeight: 40, height: 40, backgroundColor: 'transparent' }} onPress={() => openModule('/dreams')} />
          </View>
          {/* .muse-forecast-footer: a rule, then Preferences and the attribution */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: c.border }}>
            {pref}
            {ready ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>Forecast by <Text onPress={() => void Linking.openURL(ready.forecast.sourceUrl)} style={{ color: c.text, textDecorationLine: 'underline' }}>CosmyDay ↗</Text></Text> : null}
          </View>
        </View>
      )}
    </DailyCard>
  );
}
