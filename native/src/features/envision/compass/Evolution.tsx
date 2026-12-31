import { CardSky } from '@native/components/CardSky';
import React, { useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import { categoryInfo } from '@/lib/inner-compass/categories';
import { seeded, sortDiscoveries, type Discovery, type Version } from '@/lib/inner-compass/model';
import { Text } from '@native/components/Text';
import { CssGradient } from '@native/components/CssGradient';
import { Card } from '@native/components/Surfaces';
import { MuseSegmented } from '@native/components/MuseSegmented';
import { LinearGradient } from 'expo-linear-gradient';
import { mixColor } from '@native/components/MusePrimitives';
import { MenuButton } from '@native/features/books/Library';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { GradientText } from './Manifesto';
import { useTone } from '../atlas/parts';
import { useCompass } from './store';
import { CategoryMark, EvolvedRing, Kicker, KickerText, QuietBox, plural, shortDate, useCompassInk, Wash } from './parts';

type Event = { id: string; date: string; kind: 'added' | 'evolved'; d: Discovery | null; v?: Version; label: string };
const monthLabel = (iso: string) => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));

/** Evolution.tsx: every discovery as it arrived and every recorded change in understanding, newest first, by month. */
export function Evolution({ onOpen, onEvolve }: { onOpen: (id: string) => void; onEvolve: (id: string) => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const tone = useTone(), inkOf = useCompassInk();
  const [show, setShow] = useState<'all' | 'evolved'>('all');
  const events = useMemo(() => {
    const byId = new Map(s.discoveries.map((d) => [d.id, d]));
    const out: Event[] = [
      ...s.versions.map((v) => ({ id: v.id, date: v.evolvedOn, kind: 'evolved' as const, d: byId.get(v.discoveryId) ?? null, v, label: v.nextTitle })),
      ...(show === 'all' ? s.discoveries.map((d) => ({ id: `a-${d.id}`, date: d.createdAt.slice(0, 10), kind: 'added' as const, d, label: s.versions.filter((v) => v.discoveryId === d.id).sort((a, b) => a.evolvedOn.localeCompare(b.evolvedOn))[0]?.title ?? d.title })) : []),
    ];
    return out.sort((a, b) => b.date.localeCompare(a.date) || (a.kind === 'evolved' ? -1 : 1));
  }, [s.discoveries, s.versions, show]);
  const months = useMemo(() => { const m = new Map<string, Event[]>(); for (const e of events) { const k = e.date.slice(0, 7); m.set(k, [...(m.get(k) ?? []), e]); } return [...m.entries()]; }, [events]);
  const current = s.discoveries.filter((d) => !d.archivedAt);
  const firstMonth = [...s.discoveries].map((d) => d.createdAt.slice(0, 7)).sort()[0];
  const evolvable = sortDiscoveries(current, 'recent');
  const wide = width >= 600, words = { fontFamily: fonts.editorial, fontSize: 16, lineHeight: 22, color: theme.c.text };
  return (
    <View style={{ gap: 14 }}>
      <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 22, padding: 1 }}><View style={{ borderRadius: 21, overflow: 'hidden', backgroundColor: theme.c.surface }}><CardSky />
        <Wash css={`radial-gradient(70% 100% at 100% 0%, ${mixColor(tone(2), 0.16)}, transparent 60%), radial-gradient(60% 80% at 0% 100%, ${mixColor(tone(6), 0.1)}, transparent 60%)`} style={{ padding: 17 }}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16, alignItems: 'center' }}>
            <View style={{ flex: wide ? 1.15 : undefined, alignSelf: 'stretch', gap: 10 }}>
              <Kicker><EvolvedRing color={theme.c.muted} /><KickerText>Personal evolution</KickerText></Kicker>
              <Text style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 33, letterSpacing: -0.4, color: theme.c.text }}>How I’ve been changing</Text>
              <Text style={{ fontSize: 14.5, lineHeight: 23, color: theme.c.muted }}>Each discovery as it arrived, and each time your understanding moved. Growth isn’t a straight line, so this isn’t one either.</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[['Discoveries', String(current.length)], ['Changes of heart', String(s.versions.length)], ['Since', firstMonth ? monthLabel(firstMonth) : 'Today']].map(([dt, dd]) => (
                  <View key={dt} style={{ flex: 1, gap: 2, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
                    <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.1, textTransform: 'uppercase', color: theme.c.muted }}>{dt}</Text>
                    {dd!.split(' ').length === 2 && dt === 'Since' ? dd!.split(' ').map((w) => <GradientText key={w} fit text={w} size={21} colors={[theme.c.text, theme.c.secondary]} family={fonts.editorial} />) : <GradientText fit text={dd!} size={21} colors={[theme.c.text, theme.c.secondary]} family={fonts.editorial} />}
                  </View>
                ))}
              </View>
              {evolvable.length ? <View style={{ gap: 6, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle, alignItems: 'flex-start' }}>
                <MenuButton label="Record an evolution" icon="sparkle" trigger="Record an evolution…" value={'' as string} options={evolvable.map((d) => ({ id: d.id, label: `${categoryInfo[d.category].title.replace('My ', '')} · ${d.title}` }))} onSelect={onEvolve} />
                <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }}>Choose what has changed. Your earlier words stay, exactly as written.</Text>
              </View> : <Text style={{ fontSize: 13.5, color: theme.c.muted }}>Your history begins with your first discovery.</Text>}
            </View>
            <TimeRings size={wide ? 300 : Math.min(280, width - 80)} />
          </View>
        </Wash>
      </View></LinearGradient>

      <Card pad={14}>
        <View style={{ gap: 16 }}>
          {/* Production on a phone: the Everything / Evolutions switch sits under the title (beside it, it wrapped into a circle). */}
          <View style={{ gap: 10, alignItems: 'flex-start' }}>
            <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: theme.c.text }}>The timeline</Text>
            <MuseSegmented label="Timeline" value={show} onChange={setShow} options={[{ id: 'all', label: 'Everything' }, { id: 'evolved', label: `Evolutions · ${s.versions.length}` }] as const} />
          </View>
          {!events.length ? <QuietBox>{show === 'evolved' ? 'When a belief, a value or a principle changes for you, use Record evolution on it. The earlier words will be kept here.' : 'Your history begins with your first discovery.'}</QuietBox>
            : months.map(([k, list], mi) => (
              <View key={k} style={{ gap: 10, ...(mi ? { marginTop: 10, paddingTop: 18, borderTopWidth: 1, borderColor: mixColor(theme.c.text, 0.08) } : null) }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><Text style={{ fontFamily: fonts.display, fontSize: 21, color: theme.c.text }}>{monthLabel(k)}</Text><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: theme.c.muted }}>{plural(list.length, 'moment')}</Text></View>
                <View style={{ paddingLeft: 28, gap: 20 }}>
                  <View style={{ position: 'absolute', left: 9, top: 4, bottom: 4, width: 1, backgroundColor: mixColor(theme.c.text, 0.13) }} />
                  {list.map((e) => { const ink = e.d ? inkOf(e.d.category).ink : theme.c.secondary, added = e.kind === 'added'; return (
                    <View key={e.id} style={{ marginTop: 0 }}>
                      <View style={{ position: 'absolute', left: -28, top: added ? 5 : 6, width: 19, height: 19, borderRadius: 10, borderWidth: 1.5, borderColor: ink, backgroundColor: theme.c.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}>{added ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: ink }} /> : <EvolvedRing color={ink} />}</View>
                      {added ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, rowGap: 2, paddingVertical: 6, paddingHorizontal: 12 }}>
                          <Meta e={e} />
                          {e.d ? <Pressable accessibilityRole="button" style={{ width: '100%' }} onPress={() => onOpen(e.d!.id)}><Text style={words}>{e.label}{e.d.archivedAt ? <Text style={{ fontSize: 13, color: theme.c.muted }}> · archived</Text> : null}</Text></Pressable> : <Text style={[words, { width: '100%' }]}>{e.label}</Text>}
                        </View>
                      ) : (
                        <View style={{ borderRadius: 14, overflow: 'hidden' }}>
                          <CssGradient css={`linear-gradient(100deg, ${mixColor(ink, 0.12)}, transparent 70%), ${theme.c.surfaceSubtle}`} style={{}}>
                            <View style={{ gap: 4, paddingVertical: 10, paddingHorizontal: 14 }}>
                              <Meta e={e} />
                              <Text style={[words, { color: mixColor(theme.c.text, 0.74) }]}>{e.v!.title}</Text>
                              <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 13, color: theme.c.muted }}>became</Text>
                              {e.d ? <Pressable accessibilityRole="button" onPress={() => onOpen(e.d!.id)}><Text style={words}>{e.v!.nextTitle}</Text></Pressable> : <Text style={words}>{e.v!.nextTitle}</Text>}
                              {e.v!.reason ? <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.text }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: theme.c.muted }}>What changed  </Text>{e.v!.reason}</Text> : null}
                            </View>
                          </CssGradient>
                        </View>
                      )}
                    </View>
                  ); })}
                </View>
              </View>
            ))}
        </View>
      </Card>
    </View>
  );
}
function Meta({ e }: { e: Event }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4 }}>
    {e.d ? <CategoryMark category={e.d.category} size="xs" /> : null}
    <Text style={{ fontSize: 12.48, color: theme.c.muted }}>{e.kind === 'evolved' ? 'Evolved' : 'Discovered'}</Text>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.48, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{shortDate(e.date)}</Text>
    {e.d ? <Text style={{ fontSize: 12.48, color: theme.c.muted }}>{categoryInfo[e.d.category].title}</Text> : null}
  </View>;
}

/** Rings of time: the last six months as concentric rings (newest outermost); discoveries and evolutions as stars. */
function TimeRings({ size }: { size: number }) {
  const s = useCompass();
  const { theme } = useTheme();
  const tone = useTone();
  const marks = useMemo(() => [
    ...s.discoveries.map((d) => ({ id: d.id, month: d.createdAt.slice(0, 7), evolved: false, tone: categoryInfo[d.category].tone as number })),
    ...s.versions.map((v) => { const d = s.discoveries.find((x) => x.id === v.discoveryId); return { id: v.id, month: v.evolvedOn.slice(0, 7), evolved: true, tone: d ? (categoryInfo[d.category].tone as number) : 2 }; }),
  ], [s.discoveries, s.versions]);
  const latest = [...marks.map((m) => m.month)].sort().at(-1) ?? new Date().toISOString().slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => { const [y, mo] = latest.split('-').map(Number), d = new Date(Date.UTC(y!, mo! - 1 - (5 - i), 1)); return d.toISOString().slice(0, 7); });
  const Cn = 160, inner = 40, step = 22, fg = theme.c.text, sec = theme.c.secondary;
  const r = (m: string) => inner + months.indexOf(m) * step;
  return (
    <Svg width={size} height={size} viewBox="0 0 320 320">
      <Defs>
        <RadialGradient id="evoglow"><Stop offset="0" stopColor={sec} stopOpacity={0.35} /><Stop offset="1" stopColor={sec} stopOpacity={0} /></RadialGradient>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((t) => <RadialGradient key={t} id={`evh${t}`}><Stop offset="0" stopColor={tone(t)} stopOpacity={0.35} /><Stop offset="1" stopColor={tone(t)} stopOpacity={0} /></RadialGradient>)}
      </Defs>
      <Circle cx={Cn} cy={Cn} r={158} fill="url(#evoglow)" />
      {months.map((m, i) => { const rad = r(m), busy = marks.some((x) => x.month === m), last = i === months.length - 1; return (
        <G key={m}>
          <Circle cx={Cn} cy={Cn} r={rad} fill="none" stroke={last ? mixColor(sec, 0.7) : busy ? mixColor(fg, 0.3) : mixColor(fg, 0.13)} strokeWidth={last ? 1.2 : 0.8} strokeDasharray={last || busy ? undefined : '1.5 3'} />
          <SvgText x={Cn} y={Cn - rad - 3} textAnchor="middle" fill={theme.c.muted} fontSize={7} fontFamily={fonts.uiBold} fontWeight="700" letterSpacing={1}>{monthLabel(m).slice(0, 3).toUpperCase()}</SvgText>
        </G>
      ); })}
      {marks.filter((m) => months.includes(m.month)).map((m) => { const a = -Math.PI / 2 + 0.45 + seeded(m.id) * (Math.PI * 2 - 0.9), rad = r(m.month), x = Cn + Math.cos(a) * rad, y = Cn + Math.sin(a) * rad, ink = tone(m.tone); return (
        <G key={m.id} transform={`translate(${x} ${y})`}>
          <Circle r={(m.evolved ? 7 : 4.5) * 1.8} fill={`url(#evh${m.tone})`} />
          <Path d={m.evolved ? 'M0-7C.8-.8.8-.8 7 0C.8.8.8.8 0 7C-.8.8-.8.8-7 0C-.8-.8-.8-.8 0-7Z' : 'M0-4.4C.5-.5.5-.5 4.4 0C.5.5.5.5 0 4.4C-.5.5-.5.5-4.4 0C-.5-.5-.5-.5 0-4.4Z'} fill={mixColor(ink, 0.8, '#ffffff')} />
          {m.evolved ? <Circle r={10.5} fill="none" stroke={ink} strokeWidth={0.8} strokeDasharray="1.6 1.6" /> : null}
        </G>
      ); })}
      <Path transform={`translate(${Cn} ${Cn})`} fill={mixColor(sec, 0.75, fg)} d="M0-16C1.4-2.4 2.4-1.4 16 0C2.4 1.4 1.4 2.4 0 16C-1.4 2.4-2.4 1.4-16 0C-2.4-1.4-1.4-2.4 0-16Z" />
    </Svg>
  );
}
