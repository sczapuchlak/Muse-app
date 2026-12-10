import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, Pressable, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { zodiacLabel, zodiacSigns, type ZodiacSign } from '@/lib/cosmic-forecast';
import { signInfo } from '@/lib/astrology/library';
import type { ForecastCategory, ForecastPeriod, Horoscope, HoroscopeResult } from '@/lib/astrology/forecast';
import { parseForecastContent, type ForecastEditorialBlock } from '@/lib/astrology/forecast-content';
import { forecastRange } from '@/lib/astrology/forecast';
import { forecastPeriodLabel, forecastReference, forecastReflection } from '@/lib/astrology/forecast-reference';
import type { CosmicJournalEntry } from '@/lib/astrology/models';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { sparkle } from '../JournalKit';
import Svg, { Path } from 'react-native-svg';
import { requestForecast, useAstrologyData } from './data';
import { Kicker, Mark, Pill, SignWheel, Small, SourceWords, ZodiacTile, chart, signInk } from './parts';

const GOLD = '#f2c46a';
function longDate(value: string, o: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' }) { return new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)); }
function periodDate(f: Horoscope) {
  const { start, end } = f.range;
  if (f.period === 'daily') return longDate(start);
  if (f.period === 'monthly') return longDate(start, { month: 'long', year: 'numeric' });
  return `${longDate(start, { month: 'short', day: 'numeric' })} – ${longDate(end, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}
/** Each forecast section gets a gradient tile chosen by what it is about (sectionMark). */
function sectionMark(heading: string): { icon: string; tone: number } {
  const h = heading.toLowerCase();
  if (/work|career|goal|money|financ/.test(h)) return { icon: 'briefcase', tone: 4 };
  if (/love|relation|romance|friend|partner|heart/.test(h)) return { icon: 'heart', tone: 2 };
  if (/energy|mood|health|body|well/.test(h)) return { icon: 'bolt', tone: 3 };
  if (/home|family/.test(h)) return { icon: 'home', tone: 5 };
  if (/creat|play|fun/.test(h)) return { icon: 'palette', tone: 6 };
  if (/spirit|soul|intuition/.test(h)) return { icon: 'crescent', tone: 7 };
  return { icon: 'sparkle', tone: 1 };
}

/**
 * The Horoscopes hero (.muse-horoscope-hero): the sign's medallion first on a phone, then the kicker, title, facts,
 * period selector and actions; the sign picker opens beneath it as a 3-across grid of sign tiles.
 */
export function HoroscopeHero({ sign, savedSign, browsing, period, setPeriod, onExplore, pickerOpen, onTogglePicker, onMakeDefault, canMakeDefault }: { sign: ZodiacSign | null; savedSign: ZodiacSign | null; browsing: boolean; period: ForecastPeriod; setPeriod: (p: ForecastPeriod) => void; onExplore: () => void; pickerOpen: boolean; onTogglePicker: () => void; onMakeDefault: () => void; canMakeDefault: boolean }) {
  const { theme } = useTheme();
  const c = theme.c, ink = signInk(theme, sign);
  // .muse-journal-hero is a registered surface (app/surfaces.css): the theme's card-border gradient as a 1px rainbow edge.
  return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ borderRadius: 22, padding: 1 }}>
  <View style={{ gap: 14, padding: 18, borderRadius: 21, backgroundColor: c.surface, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(60% 100% at 90% 40%, ${mixColor(ink, 0.22)}, transparent 62%), radial-gradient(50% 80% at 0% 100%, ${mixColor(c.secondary, 0.1)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ alignSelf: 'center', width: 190, height: 170, alignItems: 'center', justifyContent: 'center' }}>
      {sign ? <SignWheel sign={sign} size={150} spin /> : <ZodiacTile sign={null} size="lg" />}
      {[[0.06, 0.14, 12], [0.14, 0.94, 9], [0.9, 0.06, 8], [0.96, 0.82, 12], [0.48, 1.02, 7]].map(([t, l, s], i) => <Twinkle key={i} index={i} style={{ position: 'absolute', top: `${t! * 100}%`, left: `${l! * 100}%`, marginLeft: -s! / 2, shadowColor: ink, shadowOpacity: 0.9, shadowRadius: 6 }}><Svg width={s} height={s} viewBox="-10 -10 20 20"><Path d={sparkle(0, 0, 10)} fill={mixColor(ink, 0.5, '#ffffff')} /></Svg></Twinkle>)}
    </View>
    <View style={{ gap: 9 }}>
      <Kicker>{sign ? `Horoscopes · ${zodiacLabel(sign)} · ${signInfo[sign].symbol}` : 'Horoscopes'}</Kicker>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 31, lineHeight: 34, color: c.text }}>{sign ? { daily: `Today’s sky for ${zodiacLabel(sign)}`, weekly: `${zodiacLabel(sign)}’s week in the stars`, monthly: `${zodiacLabel(sign)}’s month in the stars` }[period] : 'Choose a sign to read the sky'}</Text>
      <Text style={{ fontSize: 14.5, lineHeight: 22, color: c.muted }}>{sign && browsing ? 'Exploring another sign. Your saved sign stays yours until you change it.' : 'Browse any sign for a little perspective. Your saved sign stays yours until you change it.'}</Text>
      {sign && <View accessibilityLabel={`${zodiacLabel(sign)} at a glance`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{[signInfo[sign].dates, signInfo[sign].element, signInfo[sign].modality, `Ruled by ${signInfo[sign].traditional}`].map((f) => <Pill key={f} ink={ink}>{f}</Pill>)}</View>}
      <View accessibilityRole="radiogroup" accessibilityLabel="Forecast period" style={{ flexDirection: 'row', padding: 3, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
        {(['daily', 'weekly', 'monthly'] as const).map((p) => <Pressable key={p} accessibilityRole="radio" accessibilityState={{ selected: period === p }} onPress={() => setPeriod(p)} style={{ flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 15, overflow: 'hidden', borderWidth: period === p ? 1 : 0, borderColor: c.selectedBorder ?? c.primary, backgroundColor: period === p ? mixColor(c.primary, 0.12, c.surfaceSubtle) : 'transparent' }}>
          {/* .muse-segmented [aria-pressed=true]: the theme's rainbow selected gradient */}
          {period === p && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
          <Text style={{ fontFamily: period === p ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.5, color: c.text }}>{{ daily: 'Today', weekly: 'This Week', monthly: 'This Month' }[p]}</Text></Pressable>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {/* CosmicObservatory.css: the first action wears --control-ink with on-accent text; phones put them side by side, 44 tall, the first 1.3× wider. */}
        {sign && <MuseButton primary label={`Explore ${zodiacLabel(sign)}`} onPress={onExplore} style={{ flex: 1.3, minWidth: 0, paddingHorizontal: 14 }} />}
        <MuseButton label={pickerOpen ? 'Close sign picker' : 'Change Sign'} onPress={onTogglePicker} style={{ flex: 1, minWidth: 0, paddingHorizontal: 14 }} />
        {sign && sign !== savedSign && <MuseButton primary height={40} label={`Make ${zodiacLabel(sign)} my default`} disabled={!canMakeDefault} onPress={onMakeDefault} style={{ flexGrow: 1, paddingHorizontal: 12 }} />}
      </View>
    </View>
  </View>
  </LinearGradient>;
}

/** .muse-cosmic-zodiac: the twelve signs, three across, the chosen one ringed in its own colour with a star. */
export function SignPicker({ sign, onPick }: { sign: ZodiacSign | null; onPick: (s: ZodiacSign) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View accessibilityLabel="Browse zodiac signs" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
    {zodiacSigns.map((z) => {
      const on = sign === z, ink = signInk(theme, z);
      return <Pressable key={z} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={zodiacLabel(z)} onPress={() => onPick(z)}
        style={({ pressed }) => ({ width: '31.5%', flexGrow: 1, alignItems: 'center', gap: 4, minHeight: 112, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 18, borderWidth: on ? 2 : 1, borderColor: on ? ink : pressed ? mixColor(ink, 0.6, c.border) : c.border, backgroundColor: on ? mixColor(ink, 0.14, c.surfaceSubtle) : c.surfaceSubtle, shadowColor: ink, shadowOpacity: on ? 0.5 : 0, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, transform: [{ translateY: pressed ? -2 : 0 }] })}>
        <ZodiacTile sign={z} size="lg" />
        <Text style={{ fontFamily: fonts.editorial, fontSize: 15.5, color: c.text }}>{zodiacLabel(z)}</Text>
        <Text style={{ fontSize: 10.5, lineHeight: 13, textAlign: 'center', color: c.muted }}>{signInfo[z].dates}</Text>
        {on && <View style={{ position: 'absolute', top: 7, right: 8 }}><MuseStar size={12} /></View>}
      </Pressable>;
    })}
  </View>;
}

function Block({ block, index }: { block: ForecastEditorialBlock; index: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  if (block.kind === 'dateline') return <Text style={{ fontSize: 13, letterSpacing: 0.5, color: c.muted }}>{block.raw}</Text>;
  if (block.kind === 'paragraph') return <View style={{ padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.border, borderTopWidth: 2, borderTopColor: c.primary, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><SourceWords text={block.body} style={{ fontSize: 16, lineHeight: 27, color: c.text }} /></View>;
  const heading = (block.heading ?? '').replace(/:$/, ''), featured = index === 1 || /^Overview:$/iu.test(block.heading ?? '');
  if (featured) return <View style={{ gap: 14, paddingVertical: 20, paddingHorizontal: 20, borderRadius: 24, borderWidth: 1, borderColor: mixColor(GOLD, 0.28), backgroundColor: mixColor(c.text, 0.04), overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(90% 120% at 0% 0%, ${mixColor(GOLD, 0.12)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
    <Kicker color={GOLD}>{heading || 'Overview'}</Kicker>
    <View style={{ paddingLeft: 34 }}>
      <Text style={{ position: 'absolute', left: 0, top: -12, fontFamily: fonts.editorial, fontSize: 60, lineHeight: 64, color: GOLD, textShadowColor: mixColor(GOLD, 0.6), textShadowRadius: 18 }}>“</Text>
      <SourceWords text={block.body} style={{ fontFamily: fonts.editorialItalic, fontSize: 20, lineHeight: 29, color: c.text }} />
    </View>
  </View>;
  const mark = sectionMark(heading), ink = chart(theme, mark.tone);
  return <View style={{ gap: 4, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.text, 0.03), overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(100% 70% at 100% 0%, ${mixColor(ink, 0.18)}, transparent 62%)`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: mixColor(ink, 0.4, c.border) }}>
      <Mark icon={mark.icon} tone={mark.tone} /><Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 18.5, lineHeight: 23, color: c.text }}>{heading}</Text>
    </View>
    <SourceWords text={block.body} style={{ fontSize: 15.5, lineHeight: 26, color: c.text }} />
  </View>;
}
function Attribution({ f }: { f: Horoscope }) {
  const { theme } = useTheme();
  return <Text style={{ fontSize: 12.5, lineHeight: 18, color: theme.c.muted }}>Forecast by <Text accessibilityRole="link" onPress={() => void import('react-native').then(({ Linking }) => Linking.openURL(f.sourceUrl))} style={{ color: theme.c.text, textDecorationLine: 'underline' }}>CosmyDay ↗</Text> · {periodDate(f)}</Text>;
}
/** FullReading without the masthead (the Observatory's hero already names the sign and period). */
function FullReading({ f }: { f: Horoscope }) {
  const { theme } = useTheme();
  const c = theme.c, ink = signInk(theme, f.sign);
  const blocks = f.sections ?? parseForecastContent(f.text), dateline = blocks.filter((b) => b.kind === 'dateline'), body = blocks.filter((b) => b.kind !== 'dateline');
  return <View accessibilityLabel={`${zodiacLabel(f.sign)} ${f.period} horoscope`} style={{ gap: 18, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(70% 50% at 18% 0%, ${mixColor(ink, 0.2)}, transparent 70%), radial-gradient(50% 40% at 100% 10%, ${mixColor(chart(theme, 6), 0.14)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    {dateline.map((b, i) => <Block key={`d${i}`} block={b} index={i} />)}
    <View style={{ gap: 12 }}>{body.map((b, i) => <Block key={i} block={b} index={i + dateline.length} />)}</View>
    {!!f.keyDates?.length && <View style={{ gap: 12, paddingVertical: 16, paddingHorizontal: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.border }}>
      <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, letterSpacing: 1.8, textTransform: 'uppercase', color: c.text }}><Text style={{ color: c.primary }}>✧</Text> Key dates</Text>
      {f.keyDates.map((k, i) => <View key={`${k.date}/${i}`} style={{ gap: 5, padding: 13, borderRadius: 13, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, color: c.primary }}>{longDate(k.date, { month: 'short', day: 'numeric' })}</Text>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{k.title}</Text>
        <SourceWords text={k.description} style={{ fontSize: 13.5, lineHeight: 21, color: c.muted }} />
      </View>)}
    </View>}
    {f.closing ? <View style={{ flexDirection: 'row', gap: 13, alignItems: 'flex-start', paddingTop: 17, borderTopWidth: 1, borderTopColor: c.border }}><View style={{ marginTop: 3 }}><MuseStar size={16} /></View><SourceWords text={f.closing} style={{ flex: 1, fontSize: 14.5, lineHeight: 25, color: c.muted }} /></View> : null}
    <Attribution f={f} />
  </View>;
}

/** ForecastReading (full, with reflection): loads the reading for this sign, period and local day. */
export function ForecastReading({ sign, date, timeZone, period, category, onOpenJournal }: { sign: ZodiacSign; date: string; timeZone: string; period: ForecastPeriod; category: ForecastCategory; onOpenJournal: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [result, setResult] = useState<HoroscopeResult | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => { let live = true; setResult(null); void requestForecast({ sign, date, timeZone, category, period, language: 'en' }).then((r) => { if (live) setResult(r); }); return () => { live = false; }; }, [sign, date, timeZone, category, period, attempt]);
  const state = (text: string, alert = false) => <View accessibilityRole={alert ? 'alert' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}><MuseStar size={17} /><Text style={{ flex: 1, fontSize: 14.5, lineHeight: 22, color: c.muted }}>{text}</Text></View>;
  return <View style={{ gap: 12 }}>
    {!result ? state('Looking to the sky for your current reading…') : result.status === 'ready' ? <FullReading f={result.forecast} /> : state(result.message, result.status === 'error')}
    {result?.status === 'error' && <MuseButton height={38} label="Try again" onPress={() => setAttempt((v) => v + 1)} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} />}
    {result?.status === 'ready' && <ForecastReflection sign={sign} period={period} date={date} timeZone={timeZone} onOpenJournal={onOpenJournal} />}
  </View>;
}

const prompts: Record<ForecastPeriod, string[]> = {
  daily: ['What line landed, and why today?', 'Where did this already show up?', 'What would you like to remember about this day?'],
  weekly: ['What do you want this week to hold?', 'Which part feels true already?', 'What will you watch for?'],
  monthly: ['What is this month asking of you?', 'What would you like to look back on?', 'Which theme do you want to follow?'],
};
const periodWord: Record<ForecastPeriod, string> = { daily: 'today’s forecast', weekly: 'this week’s forecast', monthly: 'this month’s forecast' };
/** A draft kept on this device until saved or discarded (the web's sessionStorage draft). */
const drafts = new Map<string, string>();

/**
 * "Did the stars say something worth keeping?" (ForecastReflection): a private inline composer that saves to the
 * Cosmic Journal with a reference to this exact forecast, never its text. One reflection per forecast.
 */
export function ForecastReflection({ sign, period, date, timeZone, onOpenJournal }: { sign: ZodiacSign; period: ForecastPeriod; date: string; timeZone: string; onOpenJournal: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c, ink = chart(theme, 3);
  const { store, records, loaded, busy, pending } = useAstrologyData();
  const start = forecastRange(date, period).start, parts = { sign, period, start }, draftKey = `${sign}/${period}/${start}`;
  const saved = loaded ? forecastReflection(records.journal, sign, period, date) : null;
  const [open, setOpen] = useState(false), [text, setText] = useState(''), [error, setError] = useState(''), [justSaved, setJustSaved] = useState(false), [draftId] = useState(() => crypto.randomUUID());
  const field = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => { if (!open) return; if (text.trim() && text !== (saved?.text ?? '')) drafts.set(draftKey, text); else drafts.delete(draftKey); }, [open, text, saved?.text, draftKey]);
  useEffect(() => { if (!justSaved) return; const t = setTimeout(() => setJustSaved(false), 2600); return () => clearTimeout(t); }, [justSaved]);
  function begin() { setError(''); setText((cur) => cur || drafts.get(draftKey) || saved?.text || ''); setOpen(true); setTimeout(() => field.current?.focus(), 60); }
  function cancel() {
    const close = () => { drafts.delete(draftKey); setText(''); setOpen(false); setError(''); };
    if (text.trim() && text !== (saved?.text ?? '')) Alert.alert('Discard this unsaved reflection?', undefined, [{ text: 'Keep writing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: close }]); else close();
  }
  async function save() {
    const body = text.trim(); if (!body || busy || pending) return; setError('');
    const record = saved ? { id: saved.id, date: saved.date, time_zone: saved.time_zone, title: saved.title, text: body, reference: saved.reference } : { id: draftId, date, time_zone: timeZone, title: '', text: body, reference: forecastReference(parts) };
    try {
      const ok = await store.execute('journal-save', record as Record<string, unknown>, saved?.revision ?? 0);
      if (!ok) { setError(store.getSnapshot().error || 'That didn’t save. Your words are still here; try again.'); return; }
      drafts.delete(draftKey); setOpen(false); setText(''); setJustSaved(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t save. Your words are still here; try again.'); }
  }
  if (!loaded) return null;
  const context = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><ZodiacTile sign={sign} size="sm" /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: c.muted }}>{zodiacLabel(sign)} · {forecastPeriodLabel(parts)}</Text></View>;
  const card = (children: React.ReactNode, dashed = false) => <View style={{ gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderStyle: dashed ? 'dashed' : 'solid', borderColor: mixColor(ink, dashed ? 0.45 : 0.38, c.border), backgroundColor: c.surface, overflow: 'hidden' }}>
    <CssGradient css={dashed ? `radial-gradient(120% 160% at 0% 0%, ${mixColor(ink, 0.09)}, transparent 60%)` : `radial-gradient(130% 120% at 100% 0%, ${mixColor(ink, 0.08)}, transparent 58%)`} style={{ position: 'absolute', inset: 0 }} />{children}</View>;
  if (open) return card(<>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Mark icon="quill" tone={3} size="sm" /><View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: c.text }}>{saved ? 'Your reflection' : 'A note to keep'}</Text>{context}</View></View>
    <TextInput ref={field} accessibilityLabel={saved ? 'Your reflection' : 'A note to keep'} multiline value={text} maxLength={10000} onChangeText={setText} placeholder="Dear sky…" placeholderTextColor={c.muted}
      style={{ minHeight: 4 * 30 + 20, paddingVertical: 10, paddingHorizontal: 2, fontFamily: fonts.editorial, fontSize: 17, lineHeight: 30, color: c.text, textAlignVertical: 'top', borderBottomWidth: 1, borderBottomColor: mixColor(c.text, 0.14) }} />
    {!text.trim() && <View accessibilityLabel="Ways to begin" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{prompts[period].map((p) => <Pressable key={p} accessibilityRole="button" onPress={() => { setText(`${p}\n`); field.current?.focus(); }} style={{ paddingVertical: 6, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><Text style={{ fontSize: 12.5, color: c.muted }}>{p}</Text></Pressable>)}</View>}
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text> : null}
    <Small>Private to you. Kept in your Cosmic Journal with this forecast’s date.</Small>
    <View style={{ flexDirection: 'row', gap: 8 }}><MuseButton height={40} label="Cancel" disabled={busy} onPress={cancel} style={{ flex: 1 }} /><MuseButton primary height={40} label={busy ? 'Keeping…' : saved ? 'Update reflection' : 'Keep this'} disabled={busy || !!pending || !text.trim() || text.trim() === (saved?.text ?? '')} onPress={() => void save()} style={{ flex: 1 }} /></View>
  </>);
  if (saved) return <SavedReflection entry={saved} context={context} justSaved={justSaved} onEdit={begin} onOpen={() => onOpenJournal(saved.id)} />;
  return card(<>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Mark icon="quill" tone={3} /><View style={{ flex: 1, gap: 3 }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 19, lineHeight: 24, color: c.text }}>Did the stars say something worth keeping?</Text><Text style={{ fontSize: 13, lineHeight: 19, color: c.muted }}>A few private lines about {periodWord[period]}, saved to your Cosmic Journal.</Text></View></View>
    <MuseButton height={40} label="Reflect on this forecast" onPress={begin} />
  </>, true);
}

export function SavedReflection({ entry, context, justSaved = false, onEdit, onOpen }: { entry: CosmicJournalEntry; context?: React.ReactNode; justSaved?: boolean; onEdit?: () => void; onOpen?: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, ink = chart(theme, 3);
  return <View style={{ gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: mixColor(ink, 0.38, c.border), backgroundColor: c.surface, overflow: 'hidden' }}>
    <CssGradient css={`radial-gradient(130% 120% at 100% 0%, ${mixColor(ink, 0.08)}, transparent 58%)`} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Mark icon="quill" tone={3} size="sm" /><View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: c.text }}>{justSaved ? 'Kept in your Cosmic Journal' : 'Your reflection'}</Text>{context}</View>
      {justSaved && <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, backgroundColor: mixColor((c as unknown as Record<string, string>).success ?? c.secondary, 0.18) }}><Icon name="check" size={13} color={c.text} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: c.text }}>Saved</Text></View>}</View>
    <View style={{ paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: mixColor(ink, 0.65) }}><Text numberOfLines={6} style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 27, color: c.text }}>{entry.text}</Text></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
      {onEdit && <MuseButton height={36} onPress={onEdit} style={{ paddingHorizontal: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="edit" size={13} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.5, color: c.text }}>Edit</Text></View></MuseButton>}
      <Pressable accessibilityRole="link" onPress={onOpen ?? (() => router.push(`/observatory?view=journal&entry=${entry.id}`))}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: c.muted, textDecorationLine: 'underline' }}>Open in Cosmic Journal →</Text></Pressable>
    </View>
  </View>;
}

/** .muse-horoscope-orbit i: each star twinkles (3.4s; every 2nd 2.8s, every 3rd 4.2s, offset). */
function Twinkle({ index, style, children }: { index: number; style: object; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const d = (index + 1) % 3 === 0 ? 4200 : (index + 1) % 2 === 0 ? 2800 : 3400;
    let loop: Animated.CompositeAnimation | null = null, live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => { if (reduce || !live) return; v.setValue((index * 0.37) % 1); loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: d / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: d / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true })])); loop.start(); }).catch(() => undefined);
    return () => { live = false; loop?.stop(); };
  }, [index, v]);
  return <Animated.View pointerEvents="none" style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) }] }]}>{children}</Animated.View>;
}
