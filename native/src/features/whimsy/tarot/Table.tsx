import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, Pressable, Switch, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { shuffleTarotDeck, spreadById, tarotById, tarotDeck, tarotSpreads, type Spread, type TarotOrientation } from '@/lib/whimsy/tarot';
import { interpretCard, readSpread } from '@/lib/whimsy/tarot-interpretation';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { Sheet } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardArt, CardBack, CardBackPicker, CardFacePicker } from './CardArt';
import { saveDaily, saveReading, setReversals, uuid, type Extras } from './store';

/**
 * The Reading Table (TarotExperience "table" + tarot/ReadingTable.css + tarot/InterpretationDesk): set the table,
 * choose face-down cards from the fan, turn them one at a time, then read and reflect at the desk. Nothing is saved
 * until "Save to Reading Journal" (except the Daily Draw, which is fixed for the day the moment it is chosen).
 */
type Drawn = { cardId: string; orientation: TarotOrientation; revealed: boolean };
type Phase = 'choose' | 'shuffle' | 'draw';
type Draft = { spreadId: string; question: string; drawn: Drawn[]; fan: { cardId: string; orientation: TarotOrientation }[]; picked: number[]; phase: Phase; reflection: string; mood: string; tags: string; saveIdentity: { id: string; commandId: string } | null };
const blank = (spreadId = 'daily'): Draft => ({ spreadId, question: '', drawn: [], fan: [], picked: [], phase: 'choose', reflection: '', mood: '', tags: '', saveIdentity: null });
/** The web keeps the unsaved table in sessionStorage; here it lives for the app session, so leaving the tab keeps it. */
let kept: Draft = blank();

function useTable() {
  const { theme } = useTheme();
  const c = theme.c;
  return { a: c.secondary, b: c.primary, c3: c.warm ?? c.pop ?? c.primary };
}
function useReducedMotion() { const [r, setR] = useState(false); useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then(setR); const s = AccessibilityInfo.addEventListener('reduceMotionChanged', setR); return () => s.remove(); }, []); return r; }

export function ReadingTable({ extras, date, timeZone, busy, setBusy, onError, onSaved }: { extras: Extras; date: string; timeZone: string; busy: boolean; setBusy: (b: boolean) => void; onError: (m: string) => void; onSaved: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c, t = useTable(), { width } = useWindowDimensions(), reduced = useReducedMotion();
  const [d, setD] = useState<Draft>(kept);
  const patch = (p: Partial<Draft>) => setD((x) => { const n = { ...x, ...p }; kept = n; return n; });
  const [spreadOpen, setSpreadOpen] = useState(false), [optionsOpen, setOptionsOpen] = useState(false), [focused, setFocused] = useState<number | null>(null), [fanW, setFanW] = useState(0), [deskW, setDeskW] = useState(0);
  const spread = spreadById(d.spreadId) ?? tarotSpreads[0]!, daily = extras.daily.find((x) => x.activity_date === date);
  const allRevealed = d.drawn.length > 0 && d.drawn.every((x) => x.revealed);
  const step = d.phase === 'choose' ? 0 : d.phase === 'shuffle' ? 1 : allRevealed ? 3 : 2;
  const active = focused !== null && d.drawn[focused]?.revealed ? focused : d.drawn.findIndex((x) => x.revealed);
  const n = spread.positions.length, plural = (k: number) => `${k} ${k === 1 ? 'card' : 'cards'}`;

  function chooseSpread(id: string) { patch(blank(id)); onError(''); }
  function requestSpread(id: string) {
    setSpreadOpen(false); if (id === d.spreadId) return;
    if (d.phase !== 'choose' || d.drawn.length || d.fan.length) { Alert.alert('Change this reading?', 'Your current unsaved cards and reflection will be discarded. Saved readings in your Journal are unchanged.', [{ text: 'Keep this reading', style: 'cancel' }, { text: 'Discard and change', style: 'destructive', onPress: () => chooseSpread(id) }]); return; }
    chooseSpread(id);
  }
  function begin() {
    if (busy) return; onError('');
    if (d.spreadId === 'daily' && daily) { patch({ drawn: [{ cardId: daily.card_id, orientation: daily.orientation, revealed: false }], fan: [], picked: [], phase: 'draw', saveIdentity: null }); return; }
    tap(); patch({ fan: shuffleTarotDeck(extras.includeReversed).slice(0, 8), drawn: [], picked: [], phase: 'shuffle', saveIdentity: null });
  }
  async function pick(i: number) {
    if (d.phase !== 'shuffle' || d.picked.includes(i) || busy) return;
    const item = d.fan[i]; if (!item) return; tap();
    const next = [...d.picked, i];
    if (d.spreadId === 'daily') {
      setBusy(true); onError('');
      try { const saved = await saveDaily(date, timeZone, item.cardId, item.orientation); patch({ picked: next, drawn: [{ cardId: saved.card_id, orientation: saved.orientation, revealed: false }], phase: 'draw' }); }
      catch (e) { onError(e instanceof Error ? e.message : 'Daily draw could not be saved. Your choice remains here so you can try again.'); }
      finally { setBusy(false); }
      return;
    }
    const drawn = [...d.drawn, { ...item, revealed: false }];
    patch({ picked: next, drawn, phase: next.length === n ? 'draw' : 'shuffle' });
  }
  function reveal(i: number) { tap(); patch({ drawn: d.drawn.map((x, k) => k === i ? { ...x, revealed: true } : x) }); setFocused(i); }
  async function save() {
    if (!allRevealed || busy) return;
    const identity = d.saveIdentity ?? { id: uuid(), commandId: uuid() }; patch({ saveIdentity: identity }); setBusy(true); onError('');
    try {
      await saveReading({ id: identity.id, date, timeZone, readAt: new Date().toISOString(), deckId: tarotDeck.id, spreadId: d.spreadId, cards: d.drawn.map((x, position) => ({ position, card: { contentId: x.cardId, version: 1 }, orientation: x.orientation })), reflection: d.reflection, question: d.question.trim(), mood: d.mood.trim(), tags: d.tags.split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean).slice(0, 12) } as never, 0, identity.commandId);
      patch({ ...blank(d.spreadId) }); onSaved(identity.id);
    } catch (e) { onError(e instanceof Error ? e.message : 'Reading was not saved. Your draft remains here.'); }
    finally { setBusy(false); }
  }
  const discard = () => Alert.alert('Discard this reading?', 'Your unsaved cards and reflection will be lost. Saved Journal entries are unchanged.', [{ text: 'Keep reading', style: 'cancel' }, { text: 'Discard reading', style: 'destructive', onPress: () => patch({ ...blank(d.spreadId) }) }]);

  const inner = width - 32 - 36; // screen padding and the ritual's own padding
  // .muse-tarot-ritual: the theme's solid card (never see-through) with three soft washes and Muse's thin gradient ring.
  return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ borderRadius: 28, padding: 1 }}><View style={{ borderRadius: 27, overflow: 'hidden', backgroundColor: c.surface }}>
    <CssGradient css={`radial-gradient(90% 70% at 50% 0%, ${mixColor(t.a, 0.16)}, transparent 70%), radial-gradient(60% 55% at 6% 100%, ${mixColor(t.c3, 0.11)}, transparent 70%), radial-gradient(55% 50% at 96% 92%, ${mixColor(t.b, 0.11)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
    <Cloth />
    <View style={{ padding: 18, gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <Steps step={step} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <MuseButton height={36} accessibilityLabel={`Choose a reading, currently ${spread.name}`} onPress={() => setSpreadOpen(true)} style={{ paddingHorizontal: 12, backgroundColor: c.surfaceControl }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Text numberOfLines={1} style={{ maxWidth: inner - 120, fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{spread.name} · {plural(n)}</Text><Icon name="chevron" size={14} color={c.text} /></View>
          </MuseButton>
          <MuseButton height={36} accessibilityLabel="Reading options" onPress={() => setOptionsOpen(true)} style={{ width: 36, paddingHorizontal: 0, backgroundColor: c.surfaceControl }}><Icon name="settings" size={17} color={c.text} /></MuseButton>
        </View>
      </View>
      {d.phase !== 'choose' && d.question.trim() ? <View style={{ alignItems: 'center', gap: 4 }}>
        {/* .muse-tarot-question-banner: a gold label between two short rules, then the question in italic Fraunces. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 28, height: 1, backgroundColor: mixColor('#f2c46a', 0.55) }} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.24, lineHeight: 12.3, letterSpacing: 2.05, textTransform: 'uppercase', color: mixColor('#f2c46a', 0.75, c.text) }}>Your question</Text><View style={{ width: 28, height: 1, backgroundColor: mixColor('#f2c46a', 0.55) }} /></View>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18.4, lineHeight: 24.84, textAlign: 'center', color: c.text }}>“{d.question.trim()}”</Text></View> : null}

      {d.phase === 'choose' && <View style={{ alignItems: 'center', gap: 22 }}>
        <View style={{ width: 118, height: 201, marginTop: 6 }}>
          {[[-9, -0.12, 0.03], [6, 0.1, 0.02], [0, 0, 0]].map(([rot, tx, ty], i) => <View key={i} style={{ position: 'absolute', inset: 0, transform: [{ translateX: tx! * 118 }, { translateY: ty! * 201 }, { rotate: `${rot}deg` }], borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: mixColor(t.a, 0.45, c.border), shadowColor: i === 2 ? t.a : '#000', shadowOpacity: 0.38, shadowRadius: 20, shadowOffset: { width: 0, height: 16 } }}>
            <CardBack width={118} label={i === 2 ? 'Face-down Rider–Waite–Smith tarot card' : undefined} /></View>)}
        </View>
        <View style={{ alignItems: 'center', gap: 8, width: '100%' }}>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: c.muted }}>{d.spreadId === 'daily' && daily ? 'Today’s card is waiting' : `Your reading · ${spread.name}`}</Text>
          <Text style={{ fontFamily: fonts.display, fontSize: 27, lineHeight: 31, textAlign: 'center', color: c.text }}>{d.spreadId === 'daily' && daily ? 'Your card is ready to revisit.' : 'Shuffle, choose, and see what speaks.'}</Text>
          <Text style={{ fontSize: 14.5, lineHeight: 21, textAlign: 'center', color: c.muted }}>{spread.description} Each card is a symbol to consider, not a fixed prediction.</Text>
          <View style={{ alignSelf: 'stretch', gap: 5, marginTop: 4 }}>
            {/* .muse-tarot-question: a small uppercase label, an italic Fraunces field edged in the table's colour, a quiet note. */}
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.2, lineHeight: 13.44, letterSpacing: 1.57, textTransform: 'uppercase', color: c.text }}>Bring a question<Text style={{ fontFamily: fonts.uiMedium, fontSize: 9.3, letterSpacing: 0.37, textTransform: 'none', color: c.muted }}>{'  '}optional</Text></Text>
            <TextInput accessibilityLabel="Bring a question" multiline value={d.question} maxLength={500} onChangeText={(q) => patch({ question: q })} placeholder="What would you like to sit with?" placeholderTextColor={c.muted}
              style={{ minHeight: 64, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: mixColor(t.a, 0.45, c.border), backgroundColor: mixColor(c.surfaceSubtle, 0.8), fontFamily: fonts.editorialItalic, fontSize: 17.92, lineHeight: 26, color: c.text, textAlignVertical: 'top' }} />
            <Text style={{ fontSize: 12.48, lineHeight: 17.47, color: c.muted }}>It stays with this reading: above the cards while you draw, beside them while you reflect, and as its title in your Reading Journal.</Text>
          </View>
          <MuseButton primary height={46} disabled={busy} onPress={begin} style={{ paddingHorizontal: 20, borderRadius: 999, marginTop: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="sparkle" size={17} color={c.onAccent} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: c.onAccent }}>{d.spreadId === 'daily' && daily ? 'Revisit today’s card' : 'Shuffle the deck'}</Text></View>
          </MuseButton>
          <View accessibilityLabel={`${spread.name} positions`} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 10 }}>
            {spread.positions.map((p, i) => <View key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingLeft: 5, paddingRight: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(t.a, 0.22, c.surfaceControl ?? c.surfaceSubtle) }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 10, color: c.text }}>{i + 1}</Text></View>
              <Text style={{ fontSize: 12, color: c.muted }}>{p}</Text></View>)}
          </View>
        </View>
      </View>}

      {d.phase === 'shuffle' && <View style={{ alignItems: 'center', gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 21, color: c.text }}>Choose {plural(n)}</Text>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase', color: c.muted }}>{d.picked.length} of {n} chosen</Text>
        </View>
        <View onLayout={(e) => setFanW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 8, rowGap: 10, maxWidth: 380, width: '100%' }}>
          {fanW > 0 && d.fan.map((item, i) => { const o = i - (d.fan.length - 1) / 2, picked = d.picked.includes(i), w = Math.floor(Math.min(84, (fanW - 24) / 4));
            return <FanCard key={`${item.cardId}-${i}`} width={w} rotate={o * 1.2} picked={picked} disabled={picked || busy} index={i} reduced={reduced} onPress={() => void pick(i)} />; })}
        </View>
        <View accessibilityLabel="Cards chosen for your spread" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14 }}>
          {spread.positions.map((p, i) => { const filled = i < d.drawn.length, next = i === d.drawn.length;
            return <View key={p} style={{ alignItems: 'center', gap: 6, maxWidth: 92 }}>
              <View style={{ width: 50, height: 85, borderRadius: 7, borderWidth: 1, borderStyle: filled ? 'solid' : 'dashed', borderColor: next ? t.a : mixColor(t.a, filled ? 0.6 : 0.45, c.border), backgroundColor: mixColor(t.a, 0.06), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {filled ? <CardBack width={50} /> : <Text style={{ fontSize: 13, color: c.muted }}>{i + 1}</Text>}</View>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, lineHeight: 14, textAlign: 'center', color: filled ? c.text : c.muted }}>{p}</Text>
            </View>; })}
        </View>
      </View>}

      {d.phase === 'draw' && d.drawn.length > 0 && <View style={{ gap: 18 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 21, textAlign: 'center', color: c.text }}>{allRevealed ? (d.spreadId === 'daily' ? 'Today’s card' : 'Your spread, laid out') : 'Turn each card to reveal its story'}</Text>
        <View onLayout={(e) => setDeskW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
          {deskW > 0 && d.drawn.map((entry, i) => { const w = Math.floor(d.drawn.length === 1 ? Math.min(deskW * 0.62, 220) : (deskW - 20) / 3);
            return <DrawnCard key={`${entry.cardId}-${i}`} entry={entry} seat={spread.positions[i] ?? `Card ${i + 1}`} index={i} width={w} focused={entry.revealed && active === i} reduced={reduced} onPress={() => entry.revealed ? setFocused(i) : reveal(i)} />; })}
        </View>
        {d.drawn.some((x) => x.revealed) && <Desk spread={spread} drawn={d.drawn} question={d.question} active={active} onActive={setFocused} onReveal={reveal}
          reflection={d.reflection} onReflection={(v) => patch({ reflection: v })} mood={d.mood} onMood={(v) => patch({ mood: v })} tags={d.tags} onTags={(v) => patch({ tags: v })} busy={busy} onSave={() => void save()} onDiscard={discard} />}
      </View>}
    </View>

    <Sheet popover visible={spreadOpen} title="Choose a reading" onClose={() => setSpreadOpen(false)}>
      <View style={{ gap: 8 }}>{tarotSpreads.map((s) => { const on = s.id === d.spreadId;
        return <Pressable key={s.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => requestSpread(s.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: on ? mixColor(c.primary, 0.1, c.surfaceSubtle) : c.surfaceSubtle }}>
          <View style={{ flexDirection: 'row', gap: 3, width: 56, justifyContent: 'center' }}>{s.positions.map((_, k) => <View key={k} style={{ width: 9, height: 15, borderRadius: 2, borderWidth: 1, borderColor: mixColor(t.a, 0.7), backgroundColor: mixColor(t.a, 0.18) }} />)}</View>
          <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 14.5, color: c.text }}>{s.name} · {plural(s.positions.length)}</Text><Text style={{ fontSize: 12.5, lineHeight: 17, color: c.muted }}>{s.description}</Text></View>
        </Pressable>; })}</View>
    </Sheet>
    <Sheet popover visible={optionsOpen} title="Reading options" onClose={() => setOptionsOpen(false)}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 14.5, color: c.text }}>Include reversed cards</Text><Text style={{ fontSize: 12.5, lineHeight: 17, color: c.muted }}>Allow cards to appear upside down, adding another layer of interpretation. Future draws only.</Text></View>
          <Switch value={extras.includeReversed} disabled={busy} onValueChange={(v) => { setBusy(true); setReversals(v).catch((e) => onError(e instanceof Error ? e.message : 'Tarot preference was not saved.')).finally(() => setBusy(false)); }} />
        </View>
        <CardFacePicker /><CardBackPicker />
      </View>
    </Sheet>
  </View></LinearGradient>;
}

/** .muse-tarot-cloth: two fine orbit rings, a candle pool and a dusting of stars. */
function Cloth() {
  const { theme } = useTheme();
  const t = useTable(), { width } = useWindowDimensions(), w = width - 32;
  const stars = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (i * 97 + 13) % w, y: (i * 113 + 41) % 900, r: i % 2 ? 0.9 : 0.7, c: i % 2 ? t.b : theme.c.text })), [w, t.b, theme.c.text]);
  return <View pointerEvents="none" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
    <View style={{ position: 'absolute', left: w / 2 - w * 0.59, top: 120 - w * 0.59, width: w * 1.18, height: w * 1.18, borderRadius: w, borderWidth: 1, borderColor: mixColor(t.a, 0.26) }} />
    <View style={{ position: 'absolute', left: w / 2 - w * 0.39, top: 120 - w * 0.39, width: w * 0.78, height: w * 0.78, borderRadius: w, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(t.b, 0.24) }} />
    <CssGradient css={`radial-gradient(50% 50% at 50% 50%, ${mixColor(t.a, 0.2)}, transparent 100%)`} style={{ position: 'absolute', left: w * 0.15, top: 90 - w * 0.18, width: w * 0.7, height: w * 0.37 }} />
    <Svg width={w} height={900} style={{ position: 'absolute', opacity: 0.5 }}>{stars.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={mixColor(s.c, 0.6)} />)}</Svg>
  </View>;
}

/** .muse-tarot-steps: Set the table · Choose · Reveal · Reflect. On a phone only the current step keeps its words. */
function Steps({ step }: { step: number }) {
  const { theme } = useTheme();
  const c = theme.c, t = useTable(), labels = ['Set the table', 'Choose', 'Reveal', 'Reflect'];
  return <View accessibilityLabel="Reading progress" style={{ flexDirection: 'row', alignItems: 'center' }}>
    {labels.map((l, i) => { const state = i < step ? 'done' : i === step ? 'current' : 'ahead';
      return <View key={l} accessibilityLabel={`${l}${state === 'current' ? ', current step' : state === 'done' ? ', done' : ''}`} style={{ flexDirection: 'row', alignItems: 'center' }}>
        {i > 0 && <LinearGradient colors={[mixColor(t.a, 0.55), c.border]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 12, height: 1, marginHorizontal: 5 }} />}
        {/* 20pt numeral, 1px glass border; current = 140° table gradient with a 4px table-a 20% halo (plain LinearGradient:
            CssGradient rendered these small shapes as a smudged box on iOS). */}
        <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginHorizontal: -4, backgroundColor: state === 'current' ? mixColor(t.a, 0.2) : 'transparent' }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: state === 'ahead' ? 1 : 0, borderColor: c.border, backgroundColor: state === 'done' ? c.success ?? c.secondary : 'transparent' }}>
          {state === 'current' && <LinearGradient colors={[t.a, t.b]} start={{ x: 0.17, y: 0 }} end={{ x: 0.83, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />}
          {state === 'done' ? <Icon name="check" size={11} color="#fff" /> : <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.56, lineHeight: 13, color: state === 'current' ? '#170f24' : c.muted, fontVariant: ['tabular-nums'] }}>{i + 1}</Text>}
        </View></View>
        {state === 'current' && <Text style={{ marginLeft: 7, fontFamily: fonts.uiSemibold, fontSize: 11.52, letterSpacing: 1.04, textTransform: 'uppercase', color: c.text }}>{l}</Text>}
      </View>; })}
  </View>;
}

function FanCard({ width, rotate, picked, disabled, index, reduced, onPress }: { width: number; rotate: number; picked: boolean; disabled: boolean; index: number; reduced: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  const t = useTable(), arrive = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => { if (!reduced) Animated.timing(arrive, { toValue: 1, duration: 420, delay: index * 45, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [arrive, index, reduced]);
  return <Pressable accessibilityRole="button" accessibilityLabel={picked ? `Card ${index + 1}, chosen` : `Choose face-down card ${index + 1}`} disabled={disabled} onPress={onPress}>
    {({ pressed }) => <Animated.View style={{ opacity: Animated.multiply(arrive, picked ? 0.16 : 1), transform: [{ translateY: arrive.interpolate({ inputRange: [0, 1], outputRange: [-30, pressed ? -6 : 0] }) }, { rotate: `${rotate}deg` }, { scale: picked ? 0.94 : 1 }],
      borderRadius: 11, overflow: 'hidden', borderWidth: 1, borderColor: mixColor(t.a, 0.4, theme.c.border), shadowColor: pressed ? t.a : '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: -3, height: 8 } }}>
      <CardBack width={width} /></Animated.View>}
  </Pressable>;
}

/** A card on the table: the seat plaque, the card (turning over when revealed), its name and orientation. */
function DrawnCard({ entry, seat, index, width, focused, reduced, onPress }: { entry: Drawn; seat: string; index: number; width: number; focused: boolean; reduced: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, t = useTable(), card = tarotById(entry.cardId);
  const turn = useRef(new Animated.Value(entry.revealed ? 1 : 0)).current, [face, setFace] = useState(entry.revealed);
  useEffect(() => {
    if (!entry.revealed) { turn.setValue(0); setFace(false); return; }
    if (face) return;
    if (reduced) { setFace(true); turn.setValue(1); return; }
    Animated.timing(turn, { toValue: 0.5, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => { setFace(true); Animated.timing(turn, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(); });
  }, [entry.revealed]); // eslint-disable-line react-hooks/exhaustive-deps
  const scaleX = turn.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] }), h = Math.round(width * 375 / 220);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${seat}: ${entry.revealed ? `${card?.name}, ${entry.orientation}. Read its meaning` : 'Turn this card'}`} onPress={onPress} style={{ width, alignItems: 'center', gap: 8 }}>
    {({ pressed }) => <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: width + 10, paddingVertical: 3, paddingLeft: 4, paddingRight: 10, borderRadius: 999, overflow: 'hidden' }}>
        <CssGradient css={`linear-gradient(120deg, ${t.a}, ${t.c3}, ${t.b})`} style={{ position: 'absolute', inset: 0, borderRadius: 999 }} />
        <View style={{ position: 'absolute', inset: 1, borderRadius: 999, backgroundColor: c.surface }} />
        <View style={{ width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><CssGradient css={`linear-gradient(140deg, ${mixColor(t.a, 0.8, '#ffffff')}, ${t.a} 50%, ${t.b})`} style={{ position: 'absolute', inset: 0 }} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 10, color: '#170f24' }}>{index + 1}</Text></View>
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 11, color: c.text }}>{seat}</Text>
      </View>
      <Animated.View style={{ width, height: h, borderRadius: 12, transform: [{ translateY: pressed ? -5 : 0 }, { scaleX }], shadowColor: focused ? t.a : '#000', shadowOpacity: focused ? 0.6 : 0.36, shadowRadius: focused ? 18 : 20, shadowOffset: { width: 0, height: focused ? 0 : 14 } }}>
        <View style={{ flex: 1, borderRadius: 12, overflow: 'hidden', borderWidth: focused ? 2 : 1, borderColor: focused ? t.a : mixColor(t.a, 0.45, c.border) }}>
          {face && card ? <CardArt card={card} orientation={entry.orientation} width={width - (focused ? 4 : 2)} radius={0} style={{ height: h - (focused ? 4 : 2) }} /> : <CardBack width={width} label="Face-down tarot card" />}
        </View>
      </Animated.View>
      <Text style={entry.revealed ? { fontFamily: fonts.editorial, fontSize: 15.5, lineHeight: 19, textAlign: 'center', color: c.text } : { fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1.4, textTransform: 'uppercase', color: c.muted }}>{entry.revealed ? card?.name : 'Turn card'}</Text>
      {entry.revealed && <Text style={{ marginTop: -4, fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: entry.orientation === 'reversed' ? mixColor(chartOf(theme, 6), 0.7, c.text) : c.muted }}>{entry.orientation === 'reversed' ? 'Reversed' : 'Upright'}</Text>}
    </>}
  </Pressable>;
}
const chartOf = (theme: { c: unknown }, n: number) => (theme.c as Record<string, string>)[`chart${n}`] ?? '#b57cff';

/** MuseHeading: tile, title, description and an aside. */
export function Heading({ icon, tone, title, description, aside }: { icon: string; tone: number; title: string; description?: string; aside?: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><IconTile name={icon as 'quill'} size={32} glyph={16} tone={tone as 1} /><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 20, color: theme.c.text }}>{title}</Text>{aside}</View>
    {description ? <Text style={{ fontSize: 13.5, lineHeight: 19, color: theme.c.muted }}>{description}</Text> : null}
  </View>;
}

/** tarot/InterpretationDesk: the reading on one card, the journal on another (stacked on a phone, the reading foldable). */
function Desk({ spread, drawn, question, active, onActive, onReveal, reflection, onReflection, mood, onMood, tags, onTags, busy, onSave, onDiscard }: {
  spread: Spread; drawn: Drawn[]; question: string; active: number; onActive: (i: number) => void; onReveal: (i: number) => void; reflection: string; onReflection: (v: string) => void; mood: string; onMood: (v: string) => void; tags: string; onTags: (v: string) => void; busy: boolean; onSave: () => void; onDiscard: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, chart = (n: number) => chartOf(theme, n);
  const [open, setOpen] = useState(false), [deeper, setDeeper] = useState(false), [whole, setWhole] = useState(false), field = useRef<React.ComponentRef<typeof TextInput>>(null);
  const revealedCount = drawn.filter((x) => x.revealed).length, allRevealed = revealedCount === drawn.length;
  const current = drawn[active]?.revealed ? active : drawn.findIndex((x) => x.revealed);
  const reading = useMemo(() => current >= 0 ? interpretCard(drawn[current]!.cardId, drawn[current]!.orientation, spread.positions[current] ?? '') : null, [current, drawn, spread.positions]);
  const overall = useMemo(() => readSpread(drawn.filter((x) => x.revealed), spread.positions.filter((_, i) => drawn[i]?.revealed), question), [drawn, spread.positions, question]);
  const showWhole = whole && drawn.length > 1 && revealedCount > 1;
  const addPrompt = (p: string) => { onReflection(reflection.trim() ? `${reflection.replace(/\s+$/, '')}\n\n${p}\n` : `${p}\n`); setTimeout(() => field.current?.focus(), 50); };
  const label = (t: string, col = c.secondary) => <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: col }}>{t}</Text>;
  const chipW = '48.5%';
  return <View style={{ gap: 14 }}>
    <Card pad={16}><View style={{ gap: 12 }}>
      <Heading icon="spread" tone={1} title="Your reading" description={allRevealed ? (drawn.length > 1 ? 'Choose a card to read it while you write.' : 'Read it while you write.') : `${revealedCount} of ${drawn.length} turned. Turn the rest when you are ready.`}
        aside={<Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, color: c.text }}>{open ? 'Hide meaning' : 'Show meaning'}</Text><View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="chevron" size={13} color={c.text} /></View></Pressable>} />
      {question.trim() ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 15.5, color: c.text }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: c.muted }}>YOU ASKED  </Text>“{question.trim()}”</Text> : null}
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {drawn.map((item, i) => { const info = item.revealed ? interpretCard(item.cardId, item.orientation, spread.positions[i] ?? '') : null, selected = !showWhole && i === current;
          return <Pressable key={`${item.cardId}-${i}`} accessibilityRole={info ? 'tab' : 'button'} accessibilityState={{ selected }} accessibilityLabel={info ? undefined : `${spread.positions[i]}: turn this card`} onPress={() => { if (!info) { onReveal(i); return; } setWhole(false); setOpen(true); onActive(i); }}
            style={{ width: drawn.length === 1 ? '100%' : chipW, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 7, paddingRight: 10, borderRadius: 14, borderWidth: 1, borderColor: selected ? c.selectedBorder ?? c.primary : c.border, backgroundColor: selected ? mixColor(c.primary, 0.1, c.surfaceControl ?? c.surfaceSubtle) : c.surfaceControl ?? c.surfaceSubtle }}>
            <View style={{ width: 34, borderRadius: 4, overflow: 'hidden' }}>{info ? <CardArt card={info.card} orientation={item.orientation} width={34} radius={4} /> : <CardBack width={34} />}</View>
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}><Text numberOfLines={1} style={{ fontSize: 10.5, color: c.muted }}>{spread.positions[i]}</Text><Text numberOfLines={2} style={{ fontFamily: fonts.uiBold, fontSize: 13, lineHeight: 16, color: c.text }}>{info ? info.card.name : 'Turn card'}</Text>
              {info && item.orientation === 'reversed' ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 11.5, color: mixColor(chart(6), 0.7, c.text) }}>Reversed</Text> : null}</View>
          </Pressable>; })}
        {drawn.length > 1 && revealedCount > 1 && <Pressable accessibilityRole="tab" accessibilityState={{ selected: showWhole }} onPress={() => { setWhole(true); setOpen(true); }} style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 9, padding: 7, borderRadius: 14, borderWidth: 1, borderColor: showWhole ? c.selectedBorder ?? c.primary : c.border, overflow: 'hidden' }}>
          <CssGradient css={`linear-gradient(100deg, ${mixColor(chart(4), 0.14, c.surfaceControl ?? c.surfaceSubtle)}, ${c.surfaceControl ?? c.surfaceSubtle})`} style={{ position: 'absolute', inset: 0 }} />
          <IconTile name={'constellation' as 'quill'} size={30} glyph={15} tone={4} /><View><Text style={{ fontSize: 10.5, color: c.muted }}>Together</Text><Text style={{ fontFamily: fonts.uiBold, fontSize: 13, color: c.text }}>The whole spread</Text></View></Pressable>}
      </View>
      {open && (showWhole ? <View style={{ gap: 12 }}>
          <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, lineHeight: 25, color: c.text }}>{overall.sentence}</Text>
          {overall.threads.length ? overall.threads.map((th) => <View key={th.title} style={{ gap: 3 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: c.text }}>{th.title}</Text><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{th.body}</Text></View>)
            : <Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>No suit, number or arcana repeats here, so each card stands on its own. Read them in order and notice where they agree.</Text>}
          <Text style={{ fontSize: 12.5, fontStyle: 'italic', color: c.muted }}>Patterns are a way of looking, not a verdict. Keep what is useful.</Text>
        </View>
        : reading ? <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <CardArt card={reading.card} orientation={reading.orientation} width={74} radius={6} />
            <View style={{ flex: 1, gap: 4 }}>
              {label(reading.position)}
              <Text style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 26, color: c.text }}>{reading.card.name}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <Tag text={reading.orientation === 'reversed' ? 'Reversed' : 'Upright'} tint={reading.orientation === 'reversed' ? chart(6) : undefined} />
                <Tag text={`${reading.card.section}${reading.element ? ` · ${reading.element}` : ''}`} />
              </View>
              <Text style={{ fontSize: 12.5, lineHeight: 18, color: c.muted }}>{reading.keywords.join('   ')}</Text>
            </View>
          </View>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 17.5, lineHeight: 26, color: c.text }}>{reading.essence}</Text>
          {reading.summary ? <Text style={{ marginTop: -4, fontSize: 14, lineHeight: 22, color: c.muted }}>{reading.summary}</Text> : null}
          <Fact icon="compass" tone={2} title="In this position"><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{reading.positionLine}</Text><Text style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>{reading.positionAngle}</Text></Fact>
          <Fact icon={reading.orientation === 'reversed' ? 'reversed' : 'card'} tone={6} title={reading.orientation === 'reversed' ? 'Why reversed matters' : 'Upright'}><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{reading.orientationNote}</Text></Fact>
          <View style={{ borderRadius: 14, borderWidth: 1, borderColor: mixColor(chart(3), 0.4, c.border), backgroundColor: mixColor(chart(3), 0.05, c.surfaceControl ?? c.surfaceSubtle), overflow: 'hidden' }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: deeper }} onPress={() => setDeeper(!deeper)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 14, paddingVertical: 8 }}>
              <IconTile name={'lightbulb' as 'quill'} size={28} glyph={14} tone={3} /><Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 17, color: c.text }}>What might this mean for me?</Text><View style={{ transform: [{ rotate: deeper ? '180deg' : '0deg' }] }}><Icon name="chevron" size={15} color={c.text} /></View>
            </Pressable>
            {deeper && <View style={{ gap: 14, paddingHorizontal: 14, paddingBottom: 16, paddingTop: 4 }}>
              {reading.everyday ? <Sub title="In everyday life"><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{reading.everyday}</Text></Sub> : null}
              <Sub title="Questions to consider">{reading.questions.map((q) => <Pressable key={q} accessibilityRole="button" accessibilityHint="Adds this question to your reflection" onPress={() => addPrompt(q)} style={{ flexDirection: 'row', gap: 8, paddingVertical: 4 }}>
                <Text style={{ flex: 1, fontSize: 14, lineHeight: 21, color: c.text }}>{q}</Text><Text style={{ fontSize: 15, color: c.primary }}>＋</Text></Pressable>)}</Sub>
              <Sub title="In the artwork"><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{reading.symbolism}</Text></Sub>
              {reading.misconception ? <Sub title="A common misreading"><Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{reading.misconception}</Text></Sub> : null}
            </View>}
          </View>
        </View>
        : <Text style={{ fontSize: 14, color: c.muted }}>Turn a card to read it here.</Text>)}
    </View></Card>

    <Card pad={16}><View style={{ gap: 12 }}>
      <Heading icon="quill" tone={3} title="Your reflection" description="Write while the cards are in front of you. Nothing is saved until you choose." />
      <RuledPage inputRef={field} value={reflection} onChange={onReflection} />
      {overall.prompts.length > 0 && <View style={{ gap: 7 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: c.muted }}>From this reading</Text>
        {overall.prompts.map((p) => <Pressable key={p} accessibilityRole="button" onPress={() => addPrompt(p)} style={{ paddingVertical: 7, paddingHorizontal: 11, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 14.5, lineHeight: 20, color: c.text }}>{p}</Text></Pressable>)}
      </View>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <MetaField label="Mood" hint="optional" value={mood} max={80} onChange={onMood} placeholder="curious, tender, restless…" />
        <MetaField label="Tags" hint="comma separated" value={tags} max={300} onChange={onTags} placeholder="work, new moon" />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 12, borderTopWidth: 1, borderColor: c.border }}>
        <Pressable accessibilityRole="button" onPress={onDiscard}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.muted }}>Discard reading</Text></Pressable>
        <View style={{ alignItems: 'flex-end', gap: 4, marginLeft: 'auto' }}>
          {!allRevealed && <Text style={{ fontSize: 11.5, color: c.muted }}>Turn every card to save this reading.</Text>}
          <MuseButton primary height={40} label={busy ? 'Saving…' : 'Save to Reading Journal'} disabled={busy || !allRevealed} onPress={onSave} style={{ paddingHorizontal: 14 }} />
        </View>
      </View>
    </View></Card>
  </View>;
}
function Tag({ text, tint }: { text: string; tint?: string }) {
  const { theme } = useTheme();
  return <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: tint ? mixColor(tint, 0.45, theme.c.border) : theme.c.border, backgroundColor: tint ? mixColor(tint, 0.1) : theme.c.surfaceSubtle }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: theme.c.text }}>{text}</Text></View>;
}
function Fact({ icon, tone, title, children }: { icon: string; tone: number; title: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><IconTile name={icon as 'quill'} size={26} glyph={13} tone={tone as 1} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 13.5, color: theme.c.text }}>{title}</Text></View>{children}</View>;
}
function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ gap: 4 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 13.5, color: theme.c.text }}>{title}</Text>{children}</View>;
}
function MetaField({ label, hint, value, max, onChange, placeholder }: { label: string; hint: string; value: string; max: number; onChange: (v: string) => void; placeholder: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ flex: 1, gap: 4 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.text }}>{label} <Text style={{ fontSize: 11, color: c.muted }}>{hint}</Text></Text>
    <TextInput accessibilityLabel={label} value={value} maxLength={max} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted} style={{ fontFamily: fonts.ui, minHeight: 40, paddingHorizontal: 11, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 14, color: c.text }} /></View>;
}
/** .muse-idesk-page: writing on faint ruled lines (1.9em), no box. */
function RuledPage({ value, onChange, inputRef }: { value: string; onChange: (v: string) => void; inputRef: React.RefObject<React.ComponentRef<typeof TextInput> | null> }) {
  const { theme } = useTheme();
  const lh = 29, [h, setH] = useState(0), lines = Math.max(8, Math.floor(h / lh));
  return <View onLayout={(e) => setH(e.nativeEvent.layout.height)}>
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 10 }}>{Array.from({ length: lines }, (_, i) => <View key={i} style={{ height: lh, borderBottomWidth: 1, borderColor: mixColor(theme.c.border, 0.9) }} />)}</View>
    <TextInput ref={inputRef} accessibilityLabel="Your reflection" multiline value={value} maxLength={10000} onChangeText={onChange} placeholder="What does this bring up for you?" placeholderTextColor={theme.c.muted}
      style={{ minHeight: lh * 8 + 20, paddingHorizontal: 4, paddingTop: 10, paddingBottom: 10, fontFamily: fonts.editorial, fontSize: 16.5, lineHeight: lh, color: theme.c.text, textAlignVertical: 'top' }} />
  </View>;
}
