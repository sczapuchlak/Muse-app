import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { shiftDate, todayInTimeZone, weekDates } from '@/lib/dates';
import type { CosmicEvent } from '@/lib/astrology/calculations';
import type { AstrologyReference } from '@/lib/astrology/models';
import { Text } from '@native/components/Text';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { calendarEvents } from './data';
import { Kicker, Mark, Small, TextButton, chart } from './parts';

const phaseTypes = ['new-moon', 'first-quarter', 'full-moon', 'last-quarter'] as const;
const isLunar = (e: CosmicEvent) => phaseTypes.some((t) => t === e.type);
const localDay = (e: CosmicEvent, tz: string) => todayInTimeZone(tz, new Date(e.instant));
const eventReference = (e: CosmicEvent, tz: string): AstrologyReference => ({ type: 'event', id: e.id, title: e.title, date: localDay(e, tz), instant: e.instant });
const eventTime = (e: CosmicEvent, tz: string) => { try { return new Date(e.instant).toLocaleString(undefined, { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' }); } catch { return new Date(e.instant).toLocaleString(); } };
const monthName = (m: string, month: 'long' | 'short' = 'long') => new Intl.DateTimeFormat('en-US', { month, year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T12:00:00Z`));

/** A phase-angle schematic (PhaseMark), not an observer-specific view of the Moon's orientation. */
export function PhaseMark({ type, size = 24 }: { type: CosmicEvent['type']; size?: number }) {
  const { theme } = useTheme();
  const c = theme.c, seven = chart(theme, 7);
  if (type === 'equinox' || type === 'solstice') return <Text accessibilityLabel={type} style={{ width: size, textAlign: 'center', fontSize: size * 0.8, lineHeight: size, color: c.warm ?? c.pop }}>{type === 'equinox' ? '☼' : '☉'}</Text>;
  const lit = mixColor('#fff7e0', 0.85, seven), base = mixColor(c.text, 0.1, '#0b0a18');
  return <View accessibilityLabel={`${type.replaceAll('-', ' ')} phase schematic`} style={{ shadowColor: '#fff7e0', shadowOpacity: 0.45, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } }}>
    <Svg width={size} height={size} viewBox="0 0 48 48"><Circle cx={24} cy={24} r={20} fill={base} />
      {type === 'full-moon' && <Circle cx={24} cy={24} r={20} fill={lit} />}{type === 'first-quarter' && <Path d="M24 4 A20 20 0 0 1 24 44 Z" fill={lit} />}{type === 'last-quarter' && <Path d="M24 4 A20 20 0 0 0 24 44 Z" fill={lit} />}
      <Circle cx={24} cy={24} r={20} fill="none" stroke={mixColor(seven, 0.7)} strokeWidth={1.5} /></Svg>
  </View>;
}

export function CosmicEventDetail({ event, timeZone, onLibrary, onSave }: { event: CosmicEvent; timeZone: string; onLibrary: (id: string) => void; onSave: (r: AstrologyReference) => void }) {
  const { theme } = useTheme();
  const c = theme.c, lunar = isLunar(event);
  let when = ''; try { when = new Date(event.instant).toLocaleString(undefined, { timeZone, dateStyle: 'full', timeStyle: 'short' }); } catch { when = event.instant; }
  const section = (title: string, body: React.ReactNode) => <View style={{ gap: 6, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.divider ?? c.border }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: mixColor(c.primary, 0.6, c.text) }}>{title}</Text>{body}</View>;
  return <View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><PhaseMark type={event.type} size={64} /><View style={{ flex: 1, gap: 4 }}><Small>{lunar ? 'LUNAR PHASE' : 'SEASONAL TURNING POINT'} · CALCULATED EVENT</Small><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 25, color: c.text }}>{event.title}</Text><Text style={{ fontSize: 13.5, color: c.muted }}>{when} · {timeZone}</Text></View></View>
    <View>
      {section('Astronomical fact', <Text style={{ fontSize: 16, lineHeight: 25, color: c.text }}>{lunar ? 'The Moon reaches a particular geocentric ecliptic separation from the Sun. New and Full Moon correspond to 0° and 180°; quarter phases correspond to 90° and 270°. A phase instant is global, while its local date and time depend on your timezone.' : 'The apparent Sun reaches a seasonal ecliptic longitude. Equinoxes and solstices are global instants; their seasonal meaning reverses between the northern and southern hemispheres.'}</Text>)}
      {section('Traditional reflection', <><Text style={{ fontSize: 16, lineHeight: 25, color: c.text }}>{lunar ? 'Some astrological traditions use lunar phases as symbols for beginnings, development, culmination and release. You can reflect on those themes without assuming the Moon determines your feelings or outcomes.' : 'Seasonal turning points can offer a prompt to notice light, routines and change where you live. Their symbolism is an interpretation, not a personal prediction.'}</Text><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, lineHeight: 25, color: c.text }}>What would you like to notice or remember about this moment?</Text></>)}
    </View>
    <Small>Calculation basis: {event.basis}. Display rounded to the minute, not a claim of exact-to-the-second observational timing. Phase artwork is a schematic of the calculated angle, not a view from your hemisphere.</Small>
    <MuseButton primary height={42} label="Keep in Cosmic Journal" onPress={() => onSave(eventReference(event, timeZone))} />
    <MuseButton height={42} label={`Explore ${lunar ? 'lunar phases' : 'the tradition'} in the Library`} onPress={() => onLibrary(event.libraryId)} />
  </View>;
}

/** CosmicCalendar: the month's phases strip, Month/Timeline, the featured event, phases and the chosen day. */
export function CosmicCalendar({ today, timeZone, active, onOpen, onLibrary, onReflect }: { today: string; timeZone: string; active: boolean; onOpen: (e: CosmicEvent) => void; onLibrary: (id: string) => void; onReflect: (r: AstrologyReference) => void }) {
  const { theme } = useTheme();
  const c = theme.c, seven = chart(theme, 7);
  const [chosenMonth, setMonth] = useState(''), [selectedDate, setSelectedDate] = useState(''), [attempt, setAttempt] = useState(0), [result, setResult] = useState<{ key: string; events?: CosmicEvent[]; error?: string } | null>(null), [view, setView] = useState<'month' | 'timeline'>('month'), [aboutOpen, setAboutOpen] = useState(false);
  const month = chosenMonth || today.slice(0, 7), key = `${month}/${timeZone}/${attempt}`;
  useEffect(() => { if (!active || !month) return; let live = true; calendarEvents(month).then((events) => { if (live) setResult({ key, events }); }, (e) => { if (live) setResult({ key, error: e instanceof Error ? e.message : 'Calendar is unavailable.' }); }); return () => { live = false; }; }, [active, month, key]);
  const response = result?.key === key ? result : null, events = response?.events ?? [], byDay = new Map<string, CosmicEvent[]>();
  for (const e of events) { const d = localDay(e, timeZone); byDay.set(d, [...(byDay.get(d) ?? []), e]); }
  const effectiveDate = selectedDate.startsWith(month) ? selectedDate : month === today.slice(0, 7) ? today : events[0] ? localDay(events[0], timeZone) : `${month}-01`;
  const nowIso = new Date().toISOString(), selectedEvents = byDay.get(effectiveDate) ?? [], nextEvent = events.find((e) => e.instant >= nowIso) ?? events[0], featured = selectedEvents[0] ?? nextEvent, phases = events.filter(isLunar), nextPhase = phases.find((e) => e.instant >= nowIso);
  const first = `${month}-01`, start = weekDates(first)[0]!, last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate(), offset = Math.round((Date.parse(first) - Date.parse(start)) / 86400000), cells = Math.ceil((last + offset) / 7) * 7;
  function move(n: number) { const d = new Date(`${month}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); setSelectedDate(''); }
  const card = (children: React.ReactNode, glow?: string) => <View style={{ gap: 10, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>{glow ? <CssGradient css={glow} style={{ position: 'absolute', inset: 0 }} /> : null}{children}</View>;
  const seg = <View style={{ flexDirection: 'row', padding: 3, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>{(['month', 'timeline'] as const).map((v) => <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: view === v }} onPress={() => setView(v)} style={{ flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: view === v ? 1 : 0, borderColor: c.selectedBorder ?? c.primary, backgroundColor: view === v ? mixColor(c.primary, 0.12, c.surfaceSubtle) : 'transparent' }}><Text style={{ fontFamily: view === v ? fonts.uiSemibold : fonts.uiMedium, fontSize: 13.5, color: c.text }}>{v === 'month' ? 'Month' : 'Timeline'}</Text></Pressable>)}</View>;
  return <View style={{ gap: 14 }}>
    {card(<>
      <Kicker>Cosmic Calendar</Kicker>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 34, lineHeight: 36, color: c.text }}>{monthName(month)}</Text>
      <Text style={{ fontSize: 14.5, lineHeight: 22, color: c.muted }}>The measured rhythm of the Moon and the turning of the seasons{phases.length ? `: ${phases.length} lunar ${phases.length === 1 ? 'phase' : 'phases'}${events.length > phases.length ? ` and ${events.length - phases.length} seasonal ${events.length - phases.length === 1 ? 'turning' : 'turnings'}` : ''} this month` : ''}.</Text>
      {events.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4, paddingTop: 10 }} accessibilityLabel="This month's lunar phases and seasonal turnings">
        <View pointerEvents="none" style={{ position: 'absolute', left: 30, right: 30, top: 32, borderTopWidth: 1, borderStyle: 'dashed', borderColor: mixColor(c.text, 0.22) }} />
        {events.map((e) => { const next = e.id === nextEvent?.id; return <View key={e.id} style={{ minWidth: 78, alignItems: 'center', gap: 3 }}>
          <View style={{ padding: 2, borderRadius: 24, backgroundColor: c.surface, borderWidth: next ? 2 : 0, borderColor: c.secondary, shadowColor: '#ffe7a6', shadowOpacity: next ? 0.6 : 0, shadowRadius: 11 }}><PhaseMark type={e.type} size={40} /></View>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 18, lineHeight: 20, color: c.text }}>{Number(localDay(e, timeZone).slice(8))}</Text>
          <Text style={{ fontSize: 11.5, color: c.muted, textAlign: 'center' }}>{e.title}</Text></View>; })}
      </ScrollView>}
      <View style={{ gap: 8 }}>
        {seg}
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <MuseButton height={38} label="←" accessibilityLabel="Previous celestial month" disabled={month === '1800-01'} onPress={() => move(-1)} style={{ width: 44 }} />
          <View style={{ flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>{monthName(month, 'short')}</Text></View>
          <MuseButton height={38} label="→" accessibilityLabel="Next celestial month" disabled={month === '2200-12'} onPress={() => move(1)} style={{ width: 44 }} />
          <MuseButton height={38} label="This month" onPress={() => { setMonth(today.slice(0, 7)); setSelectedDate(today); setView('month'); }} style={{ paddingHorizontal: 12 }} />
        </View>
      </View>
    </>)}
    {!response ? <Small>Calculating celestial events…</Small> : response.error ? <View accessibilityRole="alert" style={{ gap: 8 }}><Text style={{ fontSize: 14.5, color: c.text }}>{response.error}</Text><MuseButton height={38} label="Retry calendar" onPress={() => setAttempt((v) => v + 1)} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} /></View> : <>
      {view === 'month' ? card(<View accessibilityLabel={`${month} celestial month`} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 }}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((l) => <Text key={l} style={{ width: `${100 / 7}%`, paddingBottom: 6, textAlign: 'center', fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1.5, textTransform: 'uppercase', color: c.muted }}>{l}</Text>)}
        {Array.from({ length: cells }, (_, i) => {
          const day = shiftDate(start, i), dayEvents = byDay.get(day) ?? [], outside = day.slice(0, 7) !== month, on = day === effectiveDate, isToday = day === today, has = dayEvents.length > 0;
          return <View key={day} style={{ width: `${100 / 7}%`, padding: 2 }}><Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${day}, ${dayEvents.length} supported ${dayEvents.length === 1 ? 'event' : 'events'}`} onPress={() => { if (outside) setMonth(day.slice(0, 7)); setSelectedDate(day); }}
            style={{ height: 50, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 10, opacity: outside ? 0.38 : 1, borderWidth: on ? 2 : 1, borderColor: on ? c.selectedBorder ?? c.primary : has ? mixColor(seven, 0.35) : 'transparent', backgroundColor: outside ? 'transparent' : has ? mixColor(seven, 0.13, c.surfaceSubtle) : c.surfaceSubtle }}>
            <Text style={{ fontFamily: isToday ? fonts.uiBold : fonts.ui, fontSize: 13.5, color: isToday ? c.primary : c.text, fontVariant: ['tabular-nums'] }}>{Number(day.slice(8))}</Text>
            {has && <View style={{ flexDirection: 'row' }}>{dayEvents.slice(0, 2).map((e) => <PhaseMark key={e.id} type={e.type} size={16} />)}</View>}
            {dayEvents.length > 2 && <Text style={{ fontSize: 10, color: c.muted }}>+{dayEvents.length - 2}</Text>}
          </Pressable></View>;
        })}
      </View>) : <View style={{ gap: 10 }}>{events.map((e) => <Pressable key={e.id} accessibilityRole="button" onPress={() => onOpen(e)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: pressed ? c.primary : c.border, backgroundColor: c.surface })}>
        <PhaseMark type={e.type} size={36} /><View style={{ flex: 1, gap: 2 }}><Small>{isLunar(e) ? 'LUNAR PHASE' : 'SEASONAL EVENT'}</Small><Text style={{ fontFamily: fonts.editorial, fontSize: 17, color: c.text }}>{e.title}</Text><Text style={{ fontSize: 12.5, color: c.muted }}>{eventTime(e, timeZone)} · {timeZone}</Text></View><Text style={{ fontSize: 12.5, color: c.text }}>Explore →</Text>
      </Pressable>)}{!events.length && <Small>No supported events in this month.</Small>}</View>}
      {featured && card(<View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
        <View style={{ shadowColor: seven, shadowOpacity: 0.6, shadowRadius: 14 }}><PhaseMark type={featured.type} size={64} /></View>
        <View style={{ flex: 1, gap: 4 }}><Kicker>{selectedEvents.length ? 'Selected event' : 'Next in the sky'}</Kicker><Text style={{ fontFamily: fonts.editorial, fontSize: 22, lineHeight: 25, color: c.text }}>{featured.title}</Text><Text style={{ fontSize: 13.5, color: c.muted }}>{eventTime(featured, timeZone)} · {timeZone}</Text></View>
      </View>, `radial-gradient(90% 120% at 0% 50%, ${mixColor(seven, 0.18)}, transparent 62%)`)}
      {featured && <View style={{ gap: 8, marginTop: -6 }}>
        <Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>{isLunar(featured) ? 'A calculated Sun–Moon phase angle, shared around the world at one instant.' : 'A calculated seasonal solar longitude. The season depends on your hemisphere.'}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}><MuseButton primary height={40} label="Explore event" onPress={() => onOpen(featured)} style={{ flex: 1 }} /><MuseButton height={40} label="Keep a reflection" onPress={() => onReflect(eventReference(featured, timeZone))} style={{ flex: 1 }} /></View>
        <TextButton label="Related library entry" onPress={() => onLibrary(featured.libraryId)} />
      </View>}
      {phases.length > 0 && card(<>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Mark icon="crescent" tone={7} size="sm" /><Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>Phases this month</Text></View>
        {phases.map((e) => { const cur = nextPhase?.id === e.id; return <Pressable key={e.id} accessibilityRole="button" accessibilityState={{ selected: cur }} onPress={() => { setSelectedDate(localDay(e, timeZone)); setView('month'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 11, borderWidth: 1, borderColor: cur ? c.selectedBorder ?? c.primary : 'transparent', backgroundColor: cur ? mixColor(seven, 0.12, c.surfaceSubtle) : c.surfaceSubtle }}>
          <PhaseMark type={e.type} size={26} /><Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{e.title}</Text><Text style={{ fontSize: 12, color: c.muted, fontVariant: ['tabular-nums'] }}>{eventTime(e, timeZone)}</Text></Pressable>; })}
      </>)}
      {view === 'month' && card(<>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: c.text }}>{new Date(`${effectiveDate}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', dateStyle: 'full' })}</Text>
        {selectedEvents.length ? selectedEvents.map((e) => <Pressable key={e.id} accessibilityRole="button" onPress={() => onOpen(e)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: pressed ? c.primary : c.border, backgroundColor: c.surfaceSubtle })}><PhaseMark type={e.type} size={28} /><View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text }}>{e.title}</Text><Text style={{ fontSize: 12, color: c.muted }}>{eventTime(e, timeZone)}</Text></View><Text style={{ color: c.muted }}>↗</Text></Pressable>)
          : <Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>No supported celestial event falls on this date. The sky still has room to breathe.</Text>}
      </>)}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: aboutOpen }} onPress={() => setAboutOpen(!aboutOpen)}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>{aboutOpen ? '▾' : '▸'} About these times and symbols</Text></Pressable>
      {aboutOpen && <Small>Times shown in {timeZone}. Phase icons describe geocentric phase angles; their lit side is schematic because Muse does not assume your observing hemisphere. Planetary ingresses and retrograde stations are outside validated coverage.</Small>}
    </>}
  </View>;
}
