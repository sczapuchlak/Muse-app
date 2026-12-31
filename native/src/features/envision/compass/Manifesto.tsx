import { CardSky } from '@native/components/CardSky';
import React, { useEffect, useMemo, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { categories, categoryInfo } from '@/lib/inner-compass/categories';
import { hasWords, lineFrom, move, sameContent, suggestedHeadings, type Block, type ManifestoVersion } from '@/lib/inner-compass/manifesto';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { MenuButton } from '@native/features/books/Library';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useTone } from '../atlas/parts';
import { C, useCompass } from './store';
import { Kicker, KickerText, shortDate, useCompassInk, Wash } from './parts';
import { TextLink } from './Reflections';

const uid = () => crypto.randomUUID();
const GOLD = '#d6a84c';

/** Text filled with a gradient (background-clip:text), drawn as SVG so it stays exact. */
export function GradientText({ text, size: wanted, colors, family = fonts.display, italic, align = 'left', width, fit }: { text: string; size: number; colors: string[]; family?: string; italic?: boolean; align?: 'left' | 'center'; width?: number; /** shrink to the width it is given */ fit?: boolean }) {
  const id = React.useId().replace(/[^a-z0-9]/gi, '');
  const [room, setRoom] = useState(0);
  if (fit && !room) return <View style={{ alignSelf: 'stretch', height: Math.ceil(wanted * 1.25) }} onLayout={(e) => setRoom(e.nativeEvent.layout.width)} />;
  const size = fit ? Math.min(wanted, room / (text.length * 0.56)) : wanted;
  if (fit) width = room;
  const w = width ?? Math.ceil(text.length * size * 0.56) + 6, h = Math.ceil(size * 1.25);
  return (
    <Svg width={w} height={h} accessibilityLabel={text}>
      <Defs><SvgLinearGradient id={id} x1="0" y1="0" x2="1" y2="0.2">{colors.map((c, i) => <Stop key={i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} stopColor={c} />)}</SvgLinearGradient></Defs>
      <SvgText x={align === 'center' ? w / 2 : 0} y={size * 0.95} textAnchor={align === 'center' ? 'middle' : 'start'} fontFamily={family} fontStyle={italic ? 'italic' : 'normal'} fontSize={size} fill={`url(#${id})`}>{text}</SvgText>
    </Svg>
  );
}
/** The page's gold, mixed with the theme's foreground: pale gold on dark themes, deep gold on light. */
function useGilt() {
  const { theme } = useTheme();
  const fg = theme.c.text;
  return {
    gilt: mixColor(GOLD, 0.8, fg), soft: mixColor(GOLD, 0.55),
    foil: [mixColor('#a97b2a', 0.75, fg), mixColor('#f4dc93', 0.85, fg), mixColor('#c9973a', 0.8, fg), mixColor('#fff1c2', 0.8, fg), mixColor('#a97b2a', 0.75, fg)],
  };
}

/** Manifesto.tsx: a beautifully set, living declaration. Muse offers the person's own discoveries as lines; never writes for them. */
export function Manifesto() {
  const s = useCompass();
  const { theme } = useTheme();
  const tone = useTone();
  const { width } = useWindowDimensions();
  const m = s.manifesto, [editing, setEditing] = useState(false), [viewing, setViewing] = useState<ManifestoVersion | null>(null);
  const started = m.revision > 0 && hasWords(m.blocks);
  if (editing) return <ManifestoEditor onDone={() => setEditing(false)} />;
  const lines = m.blocks.filter((b) => b.kind === 'line' && b.text.trim());
  const fromDiscoveries = lines.filter((b) => b.kind === 'line' && b.ref).length;
  const wide = width >= 700;
  return (
    <View style={{ gap: 14 }}>
<LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 22, padding: 1 }}><View style={{ borderRadius: 21, overflow: 'hidden', backgroundColor: theme.c.surface }}><CardSky />
        <Wash css={`radial-gradient(60% 90% at 85% 40%, ${mixColor(GOLD, 0.14)}, transparent 65%), radial-gradient(50% 80% at 0% 100%, ${mixColor(tone(7), 0.12)}, transparent 65%)`} style={{ padding: 17 }}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16, alignItems: 'center' }}>
            <View style={{ flex: wide ? 1.15 : undefined, alignSelf: 'stretch', gap: 10 }}>
              <Kicker><Icon name="sparkle" size={13} color={theme.c.muted} /><KickerText>Personal Manifesto</KickerText></Kicker>
              <Text style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 33, letterSpacing: -0.4, color: theme.c.text }}>{started ? m.title : 'A living declaration'}</Text>
              <Text style={{ fontSize: 14.5, lineHeight: 23, color: theme.c.muted }}>{started ? 'Your principles and your character, in your own words, set like a page worth keeping. Revise it whenever you change.' : 'The values you choose, the person you’re becoming, what you believe and how you mean to live. Optional, and entirely yours: begin from your own discoveries or a blank page.'}</Text>
              {started ? <View style={{ flexDirection: 'row', gap: 8 }}>{[['Lines', lines.length], ['From my discoveries', fromDiscoveries], ['Kept versions', s.manifestoVersions.length]].map(([dt, dd]) => (
                <View key={String(dt)} style={{ flex: 1, gap: 2, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1.1, textTransform: 'uppercase', color: theme.c.muted }}>{dt}</Text>
                  <Text style={{ fontFamily: fonts.editorial, fontSize: 21.6, lineHeight: 23.76, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{String(dd)}</Text>
                </View>
              ))}</View> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <MuseButton primary height={44} style={{ borderRadius: 10, paddingHorizontal: 12 }} onPress={() => setEditing(true)} accessibilityLabel={started ? 'Edit' : 'Begin my manifesto'}><Icon name="edit" size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: theme.c.onAccent }}>{started ? 'Edit' : 'Begin my manifesto'}</Text></MuseButton>
                {started && m.updatedAt ? <Text style={{ fontSize: 13, color: theme.c.muted }}>Revised {shortDate(m.updatedAt)}</Text> : null}
              </View>
            </View>
            {wide ? <Folio lines={started ? lines.slice(0, 4).map((l) => l.text) : []} title={started ? m.title : 'My Manifesto'} /> : null}
          </View>
        </Wash>
      </View></LinearGradient>

      {started || viewing ? <>
        {viewing ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: theme.c.surfaceSubtle }}>
          <Text style={{ fontSize: 13.5, color: theme.c.text }}>A kept version from {shortDate(viewing.savedAt)}{viewing.note ? `: “${viewing.note}”` : ''}.</Text><TextLink label="Back to today’s" onPress={() => setViewing(null)} />
        </View> : null}
        <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 22, padding: 1 }}><View style={{ borderRadius: 21, padding: 13, backgroundColor: theme.c.surface }}><CardSky radius={21} /><Page title={viewing ? viewing.title : m.title} blocks={viewing ? viewing.blocks : m.blocks} sealed={viewing ? viewing.savedAt : m.updatedAt} kept={!!viewing} /></View></LinearGradient>
      </> : null}
      {s.manifestoVersions.length ? <Versions viewing={viewing} onView={setViewing} /> : null}
    </View>
  );
}

const STAR = 'M20 0C21.7 15.8 24.2 18.3 40 20C24.2 21.7 21.7 24.2 20 40C18.3 24.2 15.8 21.7 0 20C15.8 18.3 18.3 15.8 20 0Z';
const SEAL = (() => { const n = 24, c = 40, pts: string[] = []; for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = ((k + 0.5) / n) * Math.PI * 2, a2 = ((k + 1) / n) * Math.PI * 2, p = (r: number, a: number) => `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`; if (k === 0) pts.push(`M${p(35, a0)}`); pts.push(`Q${p(40.5, a1)} ${p(35, a2)}`); } return `${pts.join('')}Z`; })();

function Flourish({ c, size }: { c: 'tl' | 'tr' | 'bl' | 'br'; size: number }) {
  const { gilt } = useGilt();
  const pos = { tl: { top: 8, left: 8 }, tr: { top: 8, right: 8, transform: [{ scaleX: -1 }] }, bl: { bottom: 8, left: 8, transform: [{ scaleY: -1 }] }, br: { bottom: 8, right: 8, transform: [{ scale: -1 }] } }[c];
  return <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, pos]}>
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M4 60V16Q4 4 16 4H60" fill="none" stroke={gilt} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M12 52V22Q12 12 22 12H52" fill="none" stroke={gilt} strokeWidth={0.8} strokeLinecap="round" opacity={0.6} />
      <Path d="M20 44C20 28 28 20 44 20" fill="none" stroke={gilt} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M18 18C27 19 32 25 33 33C25 32 19 27 18 18Z" fill={gilt} />
      <Circle cx={60} cy={4} r={2} fill={gilt} /><Circle cx={4} cy={60} r={2} fill={gilt} /><Circle cx={44} cy={20} r={1.6} fill={gilt} /><Circle cx={20} cy={44} r={1.6} fill={gilt} />
    </Svg>
  </View>;
}
function Rule({ width = 220 }: { width?: number }) {
  const { gilt } = useGilt();
  return <Svg width={width} height={(width * 14) / 220} viewBox="0 0 220 14">
    <Path d="M6 7H84M136 7H214" fill="none" stroke={gilt} strokeWidth={1.4} strokeLinecap="round" /><Circle cx={90} cy={7} r={1.8} fill={gilt} /><Circle cx={130} cy={7} r={1.8} fill={gilt} />
    <Path d="M110 0C110.7 5.6 111.4 6.3 117 7C111.4 7.7 110.7 8.4 110 14C109.3 8.4 108.6 7.7 103 7C108.6 6.3 109.3 5.6 110 0Z" fill={gilt} />
  </Svg>;
}
function Seal({ date, size = 84 }: { date?: string; size?: number }) {
  const { theme } = useTheme();
  const tone = useTone(), ink = tone(7);
  return <View style={{ width: size, height: size, alignItems: 'center', transform: [{ rotate: '-12deg' }], shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 8 } }}>
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Defs><SvgLinearGradient id="sealsheen" x1="0.2" y1="0.1" x2="0.6" y2="0.6"><Stop offset="0" stopColor="#ffffff" stopOpacity={0.32} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0} /></SvgLinearGradient></Defs>
      <Path d={SEAL} fill={mixColor(ink, 0.78, '#5a0f2a')} />
      <Circle cx={40} cy={40} r={34} fill="url(#sealsheen)" />
      <Circle cx={40} cy={40} r={26} fill="none" stroke={mixColor('#000000', 0.22)} strokeWidth={2.4} />
      <Path transform="translate(26 26) scale(.7)" d={STAR} fill={mixColor('#ffffff', 0.26, ink)} stroke={mixColor('#000000', 0.25)} strokeWidth={1.2} />
    </Svg>
    {date ? <Text style={{ position: 'absolute', bottom: -18, fontFamily: fonts.uiSemibold, fontSize: 8.8, letterSpacing: 1, textTransform: 'uppercase', color: theme.c.muted, transform: [{ rotate: '12deg' }] }}>{date}</Text> : null}
  </View>;
}
function Ribbon({ right, height, width = 22 }: { right: number; height: number; width?: number }) {
  const tone = useTone(), ink = tone(7);
  return <View pointerEvents="none" style={{ position: 'absolute', top: -4, right, width, height, zIndex: 2, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 6 } }}>
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs><SvgLinearGradient id="ribbon" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={mixColor(ink, 0.7, '#000000')} /><Stop offset="0.45" stopColor={ink} /><Stop offset="0.55" stopColor={mixColor(ink, 0.75, '#ffffff')} /><Stop offset="1" stopColor={mixColor(ink, 0.8, '#000000')} /></SvgLinearGradient></Defs>
      <Polygon points={`0,0 ${width},0 ${width},${height} ${width / 2},${height * 0.84} 0,${height}`} fill="url(#ribbon)" />
    </Svg>
  </View>;
}

/** The hero's folio (tablet and wider; hidden on phones as on the web). */
function Folio({ lines, title }: { lines: string[]; title: string }) {
  const { theme } = useTheme();
  const { soft, foil } = useGilt();
  const tone = useTone();
  const w = 200, h = (w * 4) / 3;
  return <View style={{ width: 280, minHeight: 320, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <View style={{ position: 'absolute', width: w, height: h, borderRadius: 4, borderWidth: 1, borderColor: soft, backgroundColor: mixColor(GOLD, 0.1, theme.c.surfaceRaised), opacity: 0.75, transform: [{ translateX: -24 }, { rotate: '-7deg' }] }} />
    <View style={{ width: w, height: h, borderRadius: 4, overflow: 'hidden', transform: [{ rotate: '3deg' }], shadowColor: GOLD, shadowOpacity: 0.4, shadowRadius: 20 }}>
      <Wash css={`radial-gradient(90% 60% at 50% 0%, ${mixColor(GOLD, 0.16)}, transparent 70%), radial-gradient(80% 50% at 50% 110%, ${mixColor(tone(7), 0.14)}, transparent 70%), ${theme.c.surfaceRaised}`} style={{ flex: 1, alignItems: 'center', paddingTop: 30, paddingHorizontal: 22, gap: 7 }}>
        <View pointerEvents="none" style={{ position: 'absolute', top: 7, left: 7, right: 7, bottom: 7, borderWidth: 1, borderColor: soft }} />
        <View pointerEvents="none" style={{ position: 'absolute', top: 11, left: 11, right: 11, bottom: 11, borderWidth: 0.6, borderColor: mixColor(GOLD, 0.35) }} />
        <Ribbon right={22} height={58} width={14} />
        <Flourish c="tl" size={30} /><Flourish c="tr" size={30} /><Flourish c="bl" size={30} /><Flourish c="br" size={30} />
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 8, letterSpacing: 2, textTransform: 'uppercase', color: mixColor(GOLD, 0.8, theme.c.text) }}>A living declaration</Text>
        <GradientText text={title} size={20} colors={foil} italic align="center" width={w - 44} />
        <Rule width={w * 0.72 - 30} />
        {(lines.length ? lines : ['I believe…', 'I choose…', 'I will…']).map((l, i) => <Text key={i} numberOfLines={2} style={{ textAlign: 'center', fontFamily: lines.length ? fonts.editorial : fonts.editorialItalic, fontSize: 11.8, lineHeight: 16.5, color: mixColor(theme.c.text, lines.length ? 0.85 : 0.45) }}>{l}</Text>)}
        <View style={{ position: 'absolute', right: 12, bottom: 10 }}><Seal size={42} /></View>
      </Wash>
    </View>
    <View pointerEvents="none" style={{ position: 'absolute', right: 6, top: 10, transform: [{ rotate: '18deg' }], shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 10 } }}><Quill /></View>
  </View>;
}
function Quill() {
  const { gilt } = useGilt();
  const tone = useTone();
  return <Svg width={74} height={136} viewBox="0 0 120 220">
    <Path d="M108 6C70 30 40 80 30 150C46 112 70 70 108 6Z" fill={mixColor('#fff8ea', 0.88, tone(7))} stroke={mixColor(GOLD, 0.5)} strokeWidth={0.8} />
    <Path d="M108 6C88 50 66 96 36 146C62 96 92 52 108 6Z" fill={mixColor('#fff8ea', 0.6, tone(7))} opacity={0.75} stroke={mixColor(GOLD, 0.5)} strokeWidth={0.8} />
    <Path d="M108 6L22 196" fill="none" stroke={gilt} strokeWidth={1.6} strokeLinecap="round" /><Path d="M26 186L18 212L30 192Z" fill={gilt} />
  </Svg>;
}

/** The typeset page (Sheet): gilded double frame, corner flourishes, ribbon, foil title, drop initial, sign-off and seal. */
function Page({ title, blocks, sealed, kept = false }: { title: string; blocks: Block[]; sealed?: string | null; kept?: boolean }) {
  const s = useCompass();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const { gilt, soft, foil } = useGilt();
  const tone = useTone(), inkOf = useCompassInk();
  const narrow = width < 640;
  const sections = useMemo(() => {
    const out: { heading?: Block; lines: Block[] }[] = [];
    for (const b of blocks.filter((x) => x.text.trim())) { if (b.kind === 'heading') out.push({ heading: b, lines: [] }); else { if (!out.length) out.push({ lines: [] }); out[out.length - 1]!.lines.push(b); } }
    return out;
  }, [blocks]);
  const pageW = Math.min(width - 24 - 28, 760);
  let first = true;
  return (
    <View style={{ borderRadius: 6, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: 24 } }}>
      <View style={{ borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: mixColor(GOLD, 0.22) }}>
        <Wash css={`radial-gradient(70% 45% at 50% 0%, ${mixColor(GOLD, 0.13)}, transparent 70%), radial-gradient(80% 50% at 50% 105%, ${mixColor(tone(7), 0.13)}, transparent 70%), radial-gradient(120% 120% at 50% 50%, transparent 60%, ${mixColor('#000000', 0.14)}), ${theme.c.surface}`} style={{ paddingTop: narrow ? 56 : 72, paddingBottom: narrow ? 84 : 96, paddingHorizontal: narrow ? 26 : 64, gap: 22, alignItems: 'center' }}>
          <View pointerEvents="none" style={{ position: 'absolute', top: 14, left: 14, right: 14, bottom: 14, borderWidth: 1.5, borderColor: soft, borderRadius: 2 }} />
          <View pointerEvents="none" style={{ position: 'absolute', top: 21, left: 21, right: 21, bottom: 21, borderWidth: 1, borderColor: mixColor(GOLD, 0.3), borderRadius: 1 }} />
          <Ribbon right={narrow ? 40 : 72} height={narrow ? 70 : 96} />
          {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <Flourish key={c} c={c} size={narrow ? 44 : 58} />)}
          <View style={{ alignItems: 'center', gap: 12 }}>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 3.2, textTransform: 'uppercase', color: gilt }}>A living declaration</Text>
            <GradientText text={title} size={narrow ? 36 : 52} colors={foil} italic align="center" width={pageW - (narrow ? 60 : 140)} />
            <Rule />
          </View>
          {sections.map((sec, i) => (
            <View key={sec.heading?.id ?? `s${i}`} style={{ gap: 12, alignSelf: 'stretch', alignItems: 'center' }}>
              {sec.heading ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, alignSelf: 'stretch' }}>
                <LinearGradient colors={['transparent', soft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, height: 1 }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
                  <View style={{ width: 5, height: 5, backgroundColor: gilt, transform: [{ rotate: '45deg' }] }} />
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: 11.5, letterSpacing: 2.8, textTransform: 'uppercase', color: gilt, textAlign: 'center', flexShrink: 1 }}>{sec.heading.text}</Text>
                  <View style={{ width: 5, height: 5, backgroundColor: gilt, transform: [{ rotate: '45deg' }] }} />
                </View>
                <LinearGradient colors={[soft, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, height: 1 }} />
              </View> : null}
              {sec.lines.map((l) => {
                const live = l.kind === 'line' && l.ref ? s.discoveries.find((d) => d.id === l.ref!.id) : undefined;
                const drop = first && i === 0; first = false;
                const t = l.text;
                return <Text key={l.id} style={{ maxWidth: 520, textAlign: 'center', fontFamily: fonts.editorial, fontSize: narrow ? 18.5 : 21, lineHeight: narrow ? 29.5 : 33.5, color: theme.c.text }}>
                  {drop ? <Text style={{ fontFamily: fonts.display, fontSize: (narrow ? 18.5 : 21) * 2.1, lineHeight: narrow ? 29.5 : 33.5, color: gilt }}>{t.slice(0, 1)}</Text> : null}{drop ? t.slice(1) : t}
                  {l.kind === 'line' && l.ref ? <Text>{'  '}<Text accessibilityLabel={live ? (live.title !== l.ref.label ? `From ${categoryInfo[l.ref.category].title}; now “${live.title}”` : `From ${categoryInfo[l.ref.category].title}`) : 'The discovery is no longer there'} style={{ fontSize: 9, color: live ? mixColor(inkOf(l.ref.category).ink, 0.8) : theme.c.muted }}>{live ? '●' : '○'}</Text></Text> : null}
                </Text>;
              })}
            </View>
          ))}
          <View style={{ alignItems: 'center', gap: 4, marginTop: 10, paddingTop: 18, alignSelf: 'stretch' }}>
            <LinearGradient colors={['transparent', soft, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 220, height: 1, marginBottom: 10 }} />
            <Text style={{ fontFamily: fonts.displayRegular, fontSize: 20, color: mixColor(theme.c.text, 0.8) }}>In my own words</Text>
            {sealed ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 1.9, textTransform: 'uppercase', color: theme.c.muted }}>{kept ? 'Kept' : 'Set down'} {shortDate(sealed)}</Text> : null}
            <View style={{ position: 'absolute', right: narrow ? -8 : -24, bottom: narrow ? -56 : -50 }}><Seal size={narrow ? 70 : 84} /></View>
          </View>
        </Wash>
      </View>
    </View>
  );
}

function Versions({ viewing, onView }: { viewing: ManifestoVersion | null; onView: (v: ManifestoVersion | null) => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const [restoring, setRestoring] = useState<string | null>(null);
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: theme.c.text }}>Kept versions</Text>
      <Text style={{ fontSize: 13.5, color: theme.c.muted }}>Dated copies you chose to keep. Read one, bring it back, or let it go.</Text>
      {s.manifestoVersions.map((v) => (
        <View key={v.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: viewing?.id === v.id ? 1 : 0, borderColor: theme.c.selectedBorder, backgroundColor: theme.c.surfaceSubtle }}>
          <Text style={{ fontSize: 13.5, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{shortDate(v.savedAt)}</Text>
          <Text style={{ flexGrow: 1, flexBasis: 140, fontFamily: fonts.editorialItalic, fontSize: 14.5, color: theme.c.text }}>{v.note || v.title}</Text>
          {restoring === v.id
            ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Text style={{ fontSize: 13, color: theme.c.muted }}>Make this today’s version? Today’s words stay in history only if you’ve kept them.</Text><TextLink label="Cancel" onPress={() => setRestoring(null)} /><TextLink label="Restore" onPress={async () => { if (await C.saveManifesto({ title: v.title, blocks: v.blocks })) { setRestoring(null); onView(null); } }} /></View>
            : <View style={{ flexDirection: 'row', gap: 10 }}><TextLink label={viewing?.id === v.id ? 'Close' : 'Read'} onPress={() => onView(viewing?.id === v.id ? null : v)} /><TextLink label="Restore…" onPress={() => setRestoring(v.id)} /><TextLink label="Delete" danger onPress={() => void C.removeManifestoVersion(v.id)} /></View>}
        </View>
      ))}
    </View>
  );
}

function ManifestoEditor({ onDone }: { onDone: () => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const inkOf = useCompassInk();
  const [title, setTitle] = useState(s.manifesto.title), [blocks, setBlocks] = useState<Block[]>(s.manifesto.blocks);
  const [note, setNote] = useState(''), [kept, setKept] = useState(false);
  const saved = sameContent({ title, blocks }, s.manifesto);
  const dirty = !saved && (s.manifesto.revision > 0 || hasWords(blocks));
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => void C.saveManifesto({ title, blocks }), 900);
    return () => clearTimeout(t);
  }, [title, blocks, dirty]);
  const put = (id: string, text: string) => setBlocks((list) => list.map((b) => (b.id === id ? { ...b, text } : b)));
  const usedRefs = new Set(blocks.flatMap((b) => (b.kind === 'line' && b.ref ? [b.ref.id] : [])));
  const pool = categories.flatMap((c) => s.discoveries.filter((d) => d.category === c && !d.archivedAt && !usedRefs.has(d.id)));
  const headings = suggestedHeadings.filter((h) => !blocks.some((b) => b.kind === 'heading' && b.text === h));
  async function finish() { if (dirty) await C.saveManifesto({ title, blocks }); onDone(); }
  async function keepVersion() { if (!saved) await C.saveManifesto({ title, blocks }); if (await C.keepVersion(note)) { setNote(''); setKept(true); setTimeout(() => setKept(false), 2400); } }
  const status = s.error ? s.error : s.saving ? 'Saving…' : dirty ? 'Unsaved changes' : 'Saved';
  const tool = (label: string, onPress: () => void, disabled?: boolean) => <MuseButton label={label} height={32} disabled={disabled} style={{ width: 32 }} onPress={onPress} accessibilityLabel={label === '↑' ? 'Move up' : label === '↓' ? 'Move down' : 'Remove'} />;
  return (
    <View style={{ gap: 16, padding: 14, borderRadius: 22, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceRaised }}>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.error ? theme.c.urgency : dirty || s.saving ? theme.c.warm : theme.c.success ?? theme.c.primary }} /><Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: s.error ? theme.c.urgency : theme.c.muted }}>{status}</Text></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <ItalicPlaceholderInput accessibilityLabel="A note for this version" maxLength={300} value={note} placeholder="A note for this version (optional)" placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={setNote} style={{ fontFamily: fonts.ui, flexGrow: 1, flexBasis: 200, minHeight: 38, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 15 }} />
          <MuseButton label={kept ? 'Kept ✓' : 'Keep this version'} height={38} disabled={!hasWords(blocks) || s.saving} onPress={() => void keepVersion()} />
          <MuseButton label="Done" primary height={38} onPress={() => void finish()} />
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <ItalicPlaceholderInput accessibilityLabel="Title" maxLength={120} value={title} onChangeText={setTitle} style={{ textAlign: 'center', fontFamily: fonts.display, fontSize: 30, color: theme.c.text, paddingVertical: 6 }} />
        {blocks.length === 0 ? <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted, textAlign: 'center' }}>Start with a heading, a line of your own, or one of your discoveries. You can rearrange everything later.</Text> : null}
        {blocks.map((b, i) => (
          <View key={b.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 8, borderRadius: 14, backgroundColor: theme.c.surfaceSubtle, borderLeftWidth: b.kind === 'line' ? 3 : 0, borderLeftColor: b.kind === 'line' && b.ref ? inkOf(b.ref.category).ink : mixColor(theme.c.text, 0.18) }}>
            <View style={{ flex: 1, gap: 4 }}>
              {b.kind === 'heading'
                ? <ItalicPlaceholderInput accessibilityLabel="Section heading" maxLength={120} value={b.text} onChangeText={(t) => put(b.id, t)} placeholder="Section heading" placeholderTextColor={mixColor(theme.c.muted, 0.65)} style={{ textAlign: 'center', minHeight: 40, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, fontFamily: fonts.uiBold, fontSize: 12.5, letterSpacing: 2.5, textTransform: 'uppercase', color: theme.c.text }} />
                : <>
                  <ItalicPlaceholderInput accessibilityLabel="Manifesto line" multiline maxLength={1200} value={b.text} onChangeText={(t) => put(b.id, t)} placeholder="I…" placeholderTextColor={mixColor(theme.c.muted, 0.65)} style={{ minHeight: 64, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, fontFamily: fonts.ui, fontSize: 16.8, lineHeight: 25, color: theme.c.text, textAlignVertical: 'top' }} />
                  {b.ref ? (() => { const live = s.discoveries.find((d) => d.id === b.ref!.id); return <Text style={{ fontSize: 12, color: theme.c.muted }}>From {categoryInfo[b.ref.category].title}: “{b.ref.label}”{!live ? ' · no longer there' : live.title !== b.ref.label ? ` · now “${live.title}”` : ''}</Text>; })() : null}
                </>}
            </View>
            <View style={{ flexDirection: 'row', gap: 2 }}>
              {tool('↑', () => setBlocks((l) => move(l, b.id, -1)), i === 0)}
              {tool('↓', () => setBlocks((l) => move(l, b.id, 1)), i === blocks.length - 1)}
              {tool('×', () => setBlocks((l) => l.filter((x) => x.id !== b.id)))}
            </View>
          </View>
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', paddingTop: 6 }}>
          <MuseButton height={38} onPress={() => setBlocks((l) => [...l, { id: uid(), kind: 'line', text: '' }])} accessibilityLabel="A line of my own"><Icon name="plus" size={14} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>A line of my own</Text></MuseButton>
          {pool.length ? <MenuButton label="Add from my discoveries" icon="sparkle" trigger="＋ From my discoveries" value={'' as string} options={pool.map((d) => ({ id: d.id, label: `${categoryInfo[d.category].title.replace('My ', '')} · ${d.title}` }))} onSelect={(id) => { const d = s.discoveries.find((x) => x.id === id); if (d) setBlocks((l) => [...l, lineFrom(d, uid())]); }} /> : null}
          <MenuButton label="Add a heading" icon="notes" trigger="＋ Heading" value={'' as string} options={[...headings.map((h) => ({ id: h, label: h })), { id: '__blank', label: 'A heading of my own' }]} onSelect={(id) => setBlocks((l) => [...l, { id: uid(), kind: 'heading', text: id === '__blank' ? '' : id }])} />
        </View>
      </View>
    </View>
  );
}
