import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { DreamEntry } from '@/lib/whimsy/models';
import type { DreamMeaning } from '@/lib/whimsy/dream-persistence';
import { dreamDisplayTitle, type DreamSymbol } from '@/lib/whimsy/dreams';
import { dateLabel } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { InviteCard, JournalHeroCopy, JournalPanel, RingPanel, Twinkles } from '../JournalKit';
import { DreamChip, DreamTypeBadge, Quiet, categoryGlyph, dreamTypes, emotionName, symbolGlyph, useDreamInk } from './parts';

type Props = { dream: DreamEntry | undefined; dreams: DreamEntry[]; symbols: DreamSymbol[]; meanings: DreamMeaning[]; symbolCounts: Map<string, number>; onSymbol: (id: string, dreamId: string) => void; onChoose: () => void; onEdit: (d: DreamEntry) => void; onOpen: (d: DreamEntry) => void; onDecode: (d: DreamEntry) => void; reflection: string; setReflection: (v: string) => void; onSaveReflection: () => void; busy: boolean };

/**
 * Dream Decoder, the Interpretation Studio: the dream, its atmosphere, the symbols found in it, their meanings and your
 * own reflection. Meanings are possibilities, never predictions.
 */
export function DreamDecoder(p: Props) {
  const { theme } = useTheme();
  const c = theme.c, ink = useDreamInk();
  const [chosen, setChosen] = useState<{ dream: string; symbol: string } | null>(null);
  // journals.css hides .muse-journal-art below a 640px content width; only the Diary keeps its art on phones (her ask).
  const wide = useWindowDimensions().width >= 700;
  if (!p.dream) {
    const recent = [...p.dreams].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4), withSymbols = p.dreams.filter((d) => d.symbolIds.length > 0).length, met = new Set(p.dreams.flatMap((d) => d.symbolIds)).size;
    return <View style={{ gap: 16 }}>
      <JournalPanel glow={[ink.chart(6), ink.chart(5)]}>
        <JournalHeroCopy kicker="The Interpretation Studio" title={p.dreams.length ? 'Choose a dream. Let’s see what followed you out of sleep.' : 'Capture a dream in the Diary first, then bring it here to explore.'}
          body="The Decoder sets your own details beside each symbol’s possible meanings. It offers reflection, never prediction."
          stats={p.dreams.length ? [{ label: 'Dreams', value: String(p.dreams.length) }, { label: 'With symbols', value: String(withSymbols) }, { label: 'Symbols met', value: String(met) }] : undefined}
          action={p.dreams.length ? 'Choose a dream' : undefined} onAction={p.onChoose} />
        {wide ? <DecoderScene /> : null}
      </JournalPanel>
      {recent.length > 0 && <JournalPanel pad={14}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 22.4, lineHeight: 33.6, color: c.text }}>Your latest dreams</Text>
          {p.dreams.length > 4 && <MuseButton height={36} label="Choose another dream" onPress={p.onChoose} style={{ paddingHorizontal: 12 }} />}
        </View>
        {/* Her call (Dec 9): two per row with the theme's gradient ring, not Production's single phone column. */}
        <View style={{ gap: 10 }}>{[0, 2].filter((i) => recent[i]).map((i) => <View key={i} style={{ flexDirection: 'row', gap: 10 }}>{[recent[i], recent[i + 1]].map((d, k) => !d ? <View key={k} style={{ flex: 1 }} /> : <View key={d.id} style={{ flex: 1, minWidth: 0 }}><RingPanel radius={20} bg={c.surface}><Pressable accessibilityRole="button" onPress={() => p.onDecode(d)} style={({ pressed }) => ({ minHeight: 170, gap: 4, paddingVertical: 12, paddingHorizontal: 12, backgroundColor: pressed ? mixColor(ink.chart(6), 0.08, c.surface) : 'transparent' })}>
          {/* .muse-decoder-dream: radial-gradient(100% 80% at 100% 0%, chart-6 18%, transparent 65%) over white 47% */}
          <CssGradient css={`radial-gradient(100% 80% at 100% 0%, ${mixColor(ink.chart(6), 0.18)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
          <Text style={{ fontSize: 11.52, lineHeight: 17.28, color: c.muted }}>{dateLabel(d.date)}</Text>
          <Text numberOfLines={3} style={{ fontFamily: fonts.editorial, fontSize: 16.5, lineHeight: 20.5, color: c.text }}>{dreamDisplayTitle(d)}</Text>
          <View accessibilityLabel={`${d.symbolIds.length} symbols`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, minHeight: 30, alignItems: 'center' }}>{d.symbolIds.slice(0, 4).map((id) => <View key={id} style={{ width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: mixColor(ink.chart(6), 0.35), backgroundColor: mixColor(ink.chart(6), 0.18) }}><Text style={{ fontSize: 15.2 }}>{symbolGlyph(p.symbols.find((s) => s.id === id))}</Text></View>)}
            {!d.symbolIds.length && <Text style={{ fontStyle: 'italic', fontSize: 12.8, lineHeight: 19.2, color: c.muted }}>No symbols yet</Text>}</View>
          <Text style={{ marginTop: 'auto', paddingTop: 4, fontFamily: fonts.uiSemibold, fontSize: 13.44, lineHeight: 20.16, color: mixColor(ink.chart(6), 0.75, c.text) }}>Decode this dream →</Text>
        </Pressable></RingPanel></View>)}</View>)}</View>
        {recent.length < 2 && <InviteCard title="Decode any dream" note="Every dream in your Diary can come into the studio." cta="Choose" ink={ink.chart(6)} art={<KeyArt />} onPress={p.onChoose} />}
      </JournalPanel>}
    </View>;
  }
  const dream = p.dream, types = dreamTypes(dream);
  const active = chosen?.dream === dream.id && dream.symbolIds.includes(chosen.symbol) ? chosen.symbol : dream.symbolIds[0] ?? '';
  const symbol = p.symbols.find((s) => s.id === active), meaning = p.meanings.find((m) => m.symbol_id === active)?.meaning;
  const alsoIn = p.dreams.filter((d) => d.id !== dream.id && d.symbolIds.includes(active)).sort((a, b) => b.date.localeCompare(a.date));
  const sharedSymbols = p.dreams.filter((d) => d.id !== dream.id && d.symbolIds.some((id) => dream.symbolIds.includes(id))).length, sharedFeelings = p.dreams.filter((d) => d.id !== dream.id && d.emotions.some((id) => dream.emotions.includes(id))).length;
  const h4 = (t: string) => <Text style={{ fontFamily: fonts.uiBold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
  const link = (t: string, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.primary }}>{t}</Text></Pressable>;
  return <View style={{ gap: 16 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>Prompts for reflection, never fixed predictions.</Text>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><MuseButton height={36} label="Choose another dream" onPress={p.onChoose} style={{ paddingHorizontal: 12 }} />{link('Edit dream', () => p.onEdit(dream))}</View>
    </View>
    <View style={{ gap: 10, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}>
      <CssGradient css={`radial-gradient(circle at 100% 0%, ${mixColor(c.secondary, 0.09)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><Text style={{ fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{dateLabel(dream.date)}, {dream.date.slice(0, 4)}</Text>{types.map((t) => <DreamTypeBadge key={t} type={t} />)}</View>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 25, lineHeight: 30, color: c.text }}>{dreamDisplayTitle(dream)}</Text>
      <Story text={dream.text} />
      {link('Read the full entry', () => p.onOpen(dream))}
    </View>
    <View style={{ gap: 8 }}>{h4('Atmosphere')}
      {dream.emotions.length || dream.intensity != null || dream.overallFeeling ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {dream.emotions.map((id) => <DreamChip key={id} label={emotionName(id)} />)}
        {dream.overallFeeling ? <Text style={{ fontSize: 12.5, color: c.muted }}>Woke feeling {dream.overallFeeling.toLowerCase()}</Text> : null}
        {dream.intensity != null && <View accessibilityLabel={`Intensity ${dream.intensity} of 5`} style={{ width: 110, height: 6, marginLeft: 6, borderRadius: 999, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, overflow: 'hidden' }}><CssGradient css={`linear-gradient(90deg, ${c.secondary}, ${c.primary})`} style={{ width: `${dream.intensity * 20}%`, height: '100%', borderRadius: 999 }} /></View>}
      </View> : <Quiet>No feelings were recorded for this dream.</Quiet>}
    </View>
    <View style={{ gap: 8 }}>{h4('Symbols in this dream')}
      {dream.symbolIds.length ? <>
        <View accessibilityLabel="Choose a symbol to examine" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {dream.symbolIds.map((id) => { const s = p.symbols.find((x) => x.id === id), n = p.symbolCounts.get(id) ?? 0, on = id === active;
            return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setChosen({ dream: dream.id, symbol: id })}
              style={{ width: '48.5%', gap: 2, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: on ? mixColor(c.secondary, 0.1, c.surfaceSubtle) : c.surfaceSubtle, shadowColor: c.secondary, shadowOpacity: on ? 0.4 : 0, shadowRadius: 11 }}>
              <Text style={{ fontSize: 17.5, color: c.secondary }}>{symbolGlyph(s)}</Text>
              <Text numberOfLines={1} style={{ fontFamily: fonts.editorial, fontSize: 16, color: c.text }}>{s?.name ?? 'Unavailable symbol'}</Text>
              <Text style={{ fontSize: 11.5, color: c.muted }}>{n > 1 ? `in ${n} of your dreams` : 'first appearance'}</Text>
            </Pressable>; })}
        </View>
        {symbol ? <View accessibilityLiveRegion="polite" style={{ gap: 10, marginTop: 4, paddingVertical: 18, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1, borderColor: mixColor(c.secondary, 0.35, c.border), overflow: 'hidden' }}>
          <CssGradient css={`linear-gradient(160deg, ${mixColor(c.secondary, 0.08)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
          <View style={{ gap: 2 }}>
            <Text style={{ fontSize: 26, color: c.secondary }}>{symbolGlyph(symbol)}</Text>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>{categoryGlyph[symbol.category] ?? '✧'} {symbol.category} · {symbol.provider === 'muse' ? 'Muse' : symbol.provider === 'personal' ? 'Your symbol' : 'HeartYearning'}</Text>
            <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 24, color: c.text }}>{symbol.name}</Text>
          </View>
          {symbol.description ? <Text style={{ fontSize: 16, lineHeight: 24.5, color: c.text }}>{symbol.description}</Text> : null}
          {symbol.associations.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{symbol.associations.map((a) => <View key={a} style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: c.border }}><Text style={{ fontSize: 12.5, color: c.text }}>{a}</Text></View>)}</View>}
          {symbol.context ? <Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{symbol.context}</Text> : null}
          {symbol.interpretations.filter((i) => i.text !== symbol.description).map((i) => <View key={i.url} style={{ paddingVertical: 10, paddingHorizontal: 14, borderLeftWidth: 2, borderColor: c.secondary, borderTopRightRadius: 12, borderBottomRightRadius: 12, backgroundColor: mixColor(c.secondary, 0.06) }}>
            <Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{i.text}</Text>
            <Text style={{ marginTop: 4, fontSize: 12, color: c.muted }}>{i.title} · <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(i.url)}>{i.source}</Text></Text></View>)}
          {symbol.provider === 'heartyearning' && symbol.sourceUrl ? <Text style={{ fontSize: 12, color: c.muted }}>Interpretation from the <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(symbol.sourceUrl!)}>{symbol.source}</Text>.</Text> : null}
          {symbol.question ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 16, lineHeight: 24, color: c.text }}>{symbol.question}</Text> : null}
          {meaning ? <View style={{ gap: 3, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: mixColor(c.primary, 0.07) }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: c.muted }}>Your meaning</Text><Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{meaning}</Text></View> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, alignItems: 'center', paddingTop: 8, borderTopWidth: 1, borderColor: c.border }}>
            {alsoIn.length > 0 ? <Text style={{ fontSize: 12.5, color: c.muted }}>Also in {alsoIn.length} {alsoIn.length === 1 ? 'dream' : 'dreams'}: {alsoIn.slice(0, 3).map((d, i) => <Text key={d.id}>{i ? ', ' : ''}<Text style={{ color: c.primary }} onPress={() => p.onOpen(d)}>{dateLabel(d.date)}</Text></Text>)}{alsoIn.length > 3 ? '…' : ''}</Text>
              : <Text style={{ fontSize: 12.5, color: c.muted }}>This is the only dream with {symbol.name.toLowerCase()} so far.</Text>}
            {link('Open in the Encyclopedia →', () => p.onSymbol(active, dream.id))}
          </View>
        </View> : <Quiet>This symbol is no longer in your encyclopedia.</Quiet>}
      </> : <Quiet><Text style={{ textAlign: 'center', fontStyle: 'italic', fontSize: 14, color: c.muted }}>Every dream has its own language. <Text style={{ color: c.primary, fontStyle: 'normal' }} onPress={() => p.onEdit(dream)}>Add a symbol</Text> to begin exploring yours.</Text></Quiet>}
    </View>
    <View style={{ gap: 18, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
      <View style={{ gap: 8 }}>{h4('Your reflection')}
        <TextInput accessibilityLabel="Your reflection on this dream" multiline value={p.reflection} maxLength={10000} onChangeText={p.setReflection} placeholder="What feels meaningful to you?" placeholderTextColor={c.muted}
          style={{ fontFamily: fonts.ui, minHeight: 130, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surface, fontSize: 15, lineHeight: 22, color: c.text, textAlignVertical: 'top' }} />
        <MuseButton primary height={40} label="Save reflection" disabled={p.busy || p.reflection.trim() === dream.interpretation.trim()} onPress={p.onSaveReflection} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} />
      </View>
      <View style={{ gap: 6 }}>{h4('Questions to sit with')}{['What part of this dream stayed with you?', 'Did anything feel familiar?', 'What might these symbols mean to you?', 'What feeling followed you into the day?'].map((q) => <Text key={q} style={{ fontFamily: fonts.editorialItalic, fontSize: 15.5, lineHeight: 22, color: c.text }}>•  {q}</Text>)}</View>
      <View style={{ gap: 6 }}>{h4('In your diary')}<Text style={{ fontSize: 13, lineHeight: 19, color: c.muted }}>{sharedSymbols} other {sharedSymbols === 1 ? 'dream shares' : 'dreams share'} a symbol · {sharedFeelings} {sharedFeelings === 1 ? 'shares' : 'share'} a feeling. Counts from your own entries only.</Text></View>
    </View>
  </View>;
}

/** .muse-dream-journal-story: the dream in reading type beside a soft rule. */
export function Story({ text }: { text: string }) {
  const { theme } = useTheme();
  return <View style={{ paddingVertical: 4, paddingLeft: 16, borderLeftWidth: 2, borderColor: mixColor(theme.c.secondary, 0.55) }}><Text style={{ fontFamily: fonts.editorial, fontSize: 17, lineHeight: 27, color: theme.c.text }}>{text}</Text></View>;
}

/** .muse-decoder-scene: a glowing moon, two soft clouds and seven dream glyphs scattered around it, bobbing gently. */
function DecoderScene() {
  const { theme } = useTheme();
  const ink = useDreamInk(), glyphs = ['♞', '≈', '⌂', '✿', '◇', '♡', '☾'], bob = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(bob, { toValue: 1, duration: 3000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(bob, { toValue: 0, duration: 3000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })])); l.start(); return () => l.stop(); }, [bob]);
  const cloud = (style: object) => <CssGradient css={`linear-gradient(180deg, ${mixColor(theme.c.text, 0.22)}, ${mixColor(theme.c.text, 0.08)})`} style={[{ position: 'absolute', height: 22, borderRadius: 999 }, style]} />;
  return <View importantForAccessibility="no-hide-descendants" style={{ height: 150, alignSelf: 'center', width: '100%', maxWidth: 520 }}>
    <View style={{ position: 'absolute', left: '50%', top: 18, marginLeft: -42, width: 84, height: 84, borderRadius: 42, shadowColor: '#ffd98a', shadowOpacity: 0.6, shadowRadius: 30 }}>
      <CssGradient css="radial-gradient(circle at 36% 34%, #fffbe6 0%, #fffbe6 22%, #ffe7a6 46%, #f2c46a 72%, #d9984a)" style={{ flex: 1, borderRadius: 42 }} /></View>
    {cloud({ left: '22%', top: 86, width: 150 })}{cloud({ right: '18%', top: 62, width: 110, opacity: 0.7 })}
    {glyphs.map((g, i) => { const tone = i % 2 ? ink.chart(6) : ink.chart(3);
      return <Animated.Text key={i} style={{ position: 'absolute', left: `${6 + i * 14}%`, top: 20 + (i * 37) % 110, fontSize: 21, lineHeight: 21, color: mixColor(tone, 0.55, theme.c.text), opacity: 0.8, textShadowColor: tone, textShadowRadius: 12, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, i % 2 ? -5 : 5] }) }] }}>{g}</Animated.Text>; })}
  </View>;
}
/** The Decoder invite's drawing: a key turning beneath a few drifting symbols. */
function KeyArt() {
  const { theme } = useTheme();
  const a = useDreamInk().chart(6);
  return <Svg viewBox="0 0 220 112" width={220} height={112}><G>
    <Circle cx={86} cy={62} r={20} fill={mixColor(a, 0.26, theme.c.surface)} stroke={mixColor(a, 0.55, theme.c.text)} strokeWidth={1.2} />
    <Circle cx={86} cy={62} r={8} fill="#fbf1cf" />
    <Path d="M104 60h60v8h-8v12h-8v-12h-8v8h-8v-8h-28Z" fill={mixColor(a, 0.26, theme.c.surface)} stroke={mixColor(a, 0.55, theme.c.text)} strokeWidth={1.2} strokeLinejoin="round" /></G>
    <Twinkles points={[[40, 30, 6], [176, 28, 5], [190, 84, 3.5], [30, 86, 3.5]]} color={mixColor('#fff6d8', 0.8, a)} />
  </Svg>;
}
