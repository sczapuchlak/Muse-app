import React, { useMemo, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { View } from 'react-native';
import { categoryInfo } from '@/lib/inner-compass/categories';
import { families, wordLibrary } from '@/lib/inner-compass/library';
import { blankDiscovery, type Discovery } from '@/lib/inner-compass/model';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { Pressable } from 'react-native';
import { C, useCompass } from './store';
import { CategoryMark, ChipRow, Kicker, KickerText, SearchPill, plural, useCompassInk } from './parts';
import { TextLink } from './Reflections';

type Pick = { word: string; gloss: string; stance?: string; meaning: string };
type Step = 'explore' | 'narrow' | 'define';
const label = { values: 'Values garden', character: 'Character garden' } as const;

/**
 * WordGarden.tsx: explore a curated library, gather the words that resonate, sort them loosely, define them in your
 * own words, keep them. No ranking and no limit; words you already hold show as yours and aren't added twice.
 */
export function WordGarden({ kind, onClose }: { kind: 'values' | 'character'; onClose: () => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const { ink, inkB } = useCompassInk()(kind);
  const info = categoryInfo[kind], library = wordLibrary[kind];
  const owned = useMemo(() => new Set(s.discoveries.filter((d) => d.category === kind).map((d) => d.title.trim().toLowerCase())), [s.discoveries, kind]);
  const [step, setStep] = useState<Step>('explore'), [query, setQuery] = useState(''), [family, setFamily] = useState<string | null>(null);
  const [picks, setPicks] = useState<Pick[]>([]), [own, setOwn] = useState(''), [leaving, setLeaving] = useState(false), [done, setDone] = useState<number | null>(null);
  const has = (w: string) => picks.some((p) => p.word.toLowerCase() === w.toLowerCase());
  const toggle = (word: string, gloss: string) => setPicks((list) => (has(word) ? list.filter((p) => p.word.toLowerCase() !== word.toLowerCase()) : [...list, { word, gloss, meaning: '' }]));
  const shown = library.filter((w) => (!family || w.family === family) && (!query.trim() || `${w.word} ${w.gloss}`.toLowerCase().includes(query.trim().toLowerCase())));
  const patch = (word: string, p: Partial<Pick>) => setPicks((list) => list.map((x) => (x.word === word ? { ...x, ...p } : x)));
  const close = () => { if (picks.length && done === null && !leaving) setLeaving(true); else onClose(); };
  const addOwn = () => { const w = own.trim(); if (w && !has(w) && !owned.has(w.toLowerCase())) toggle(w.slice(0, 60), 'Your own word'); setOwn(''); };
  async function keep() {
    const now = new Date().toISOString();
    const list: Discovery[] = picks.filter((p) => !owned.has(p.word.toLowerCase())).map((p) => ({ ...blankDiscovery(kind, now), title: p.word, meaning: p.meaning.trim(), details: p.stance ? { stance: p.stance } : {}, source: { kind: 'garden', id: null, label: label[kind].toLowerCase() } }));
    const saved = await C.saveMany(list);
    if (saved) setDone(saved.length);
  }
  const quiet = { fontSize: 13.5, lineHeight: 20, color: theme.c.muted };
  return (
    <Sheet visible title={label[kind]} onClose={close}>
      <View style={{ gap: 8 }}>
        <Kicker><CategoryMark category={kind} size="xs" /><KickerText>{label[kind]}</KickerText></Kicker>
        <Text style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 29, color: theme.c.text }}>{done !== null ? 'Planted.' : step === 'explore' ? (kind === 'values' ? 'Which words feel true?' : 'Which qualities are yours, or calling to you?') : step === 'narrow' ? 'Gather them loosely' : 'In your own words'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(['explore', 'narrow', 'define'] as Step[]).map((st, i) => { const cur = step === st && done === null; return (
          <View key={st} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: cur ? mixColor(ink, 0.14, theme.c.surfaceSubtle) : theme.c.surfaceSubtle }}>
            {cur ? <CssGradient css={`linear-gradient(135deg, ${ink}, ${inkB})`} radius={10} style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 11, color: '#fff' }}>{i + 1}</Text></CssGradient>
              : <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: theme.c.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 11, color: theme.c.muted }}>{i + 1}</Text></View>}
            <Text style={{ fontSize: 12.5, color: cur ? theme.c.text : theme.c.muted }}>{st === 'explore' ? 'Explore' : st === 'narrow' ? 'Gather' : 'Define'}</Text>
          </View>
        ); })}</View>
      </View>

      {leaving ? <View accessibilityRole="alert" style={{ gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: mixColor(theme.c.urgency, 0.35, theme.c.border), backgroundColor: theme.c.surfaceSubtle }}>
        <Text style={{ fontSize: 14.5, color: theme.c.text }}>Leave without keeping these {plural(picks.length, 'word')}? Nothing has been saved.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}><MuseButton label="Stay" height={38} onPress={() => setLeaving(false)} /><MuseButton label="Leave" height={38} onPress={onClose} /></View>
      </View> : null}

      {done !== null ? <View style={{ gap: 14, alignItems: 'flex-start' }}>
        <Text style={{ fontSize: 15, lineHeight: 24, color: theme.c.text }}>{done ? `${plural(done, info.noun, info.noun === 'quality' ? 'qualities' : `${info.noun}s`)} added to ${info.title}. You can define, connect or evolve each one there, and come back to the garden whenever you like.` : 'Those words were already in your collection, so nothing new was added.'}</Text>
        <MuseButton label={`Back to ${info.title}`} primary height={40} onPress={onClose} />
      </View>
      : step === 'explore' ? <>
        <Text style={quiet}>{kind === 'values' ? 'Tap any that resonate, even a little. You’re not choosing forever, and there is no limit.' : 'Choose qualities you recognize in yourself, want to cultivate, are curious about, or have rediscovered.'}</Text>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row' }}><SearchPill label="Search words" value={query} onChange={setQuery} placeholder={kind === 'values' ? 'Freedom, depth, play…' : 'Patience, wit, courage…'} /></View>
          <ChipRow><MuseButton label="All" height={32} selected={!family} onPress={() => setFamily(null)} />{families(kind).map((f) => <MuseButton key={f} label={f} height={32} selected={family === f} onPress={() => setFamily(family === f ? null : f)} />)}</ChipRow>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{shown.map((w) => { const mine = owned.has(w.word.toLowerCase()), on = has(w.word) || mine; return (
          <Pressable key={`${w.family}-${w.word}`} accessibilityRole="button" accessibilityState={{ selected: on, disabled: mine }} disabled={mine} onPress={() => toggle(w.word, w.gloss)}
            style={({ pressed }) => ({ width: '48.6%', minHeight: 64, borderRadius: 14, borderWidth: 1, borderColor: on ? ink : theme.c.border, overflow: 'hidden', opacity: mine ? 0.7 : 1, transform: [{ translateY: pressed ? -1 : 0 }] })}>
            <CssGradient css={on ? `linear-gradient(135deg, ${mixColor(ink, 0.22)}, ${mixColor(inkB, 0.12)}), ${theme.c.surfaceSubtle}` : theme.c.surfaceSubtle} style={{ flex: 1 }}>
              <View style={{ paddingVertical: 9, paddingHorizontal: 11, gap: 2 }}>
                <Text style={{ fontFamily: fonts.editorial, fontSize: 15.5, color: theme.c.text }}>{w.word}</Text>
                <Text numberOfLines={2} style={{ fontSize: 11.5, lineHeight: 15.5, color: theme.c.muted }}>{mine ? 'Already yours' : w.gloss}</Text>
              </View>
            </CssGradient>
          </Pressable>
        ); })}</View>
        {!shown.length ? <Text style={quiet}>No word in the library matches. Add it as your own below.</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 13.5, color: theme.c.text }}>A word that isn’t here</Text>
          <ItalicPlaceholderInput accessibilityLabel="A word that isn’t here" maxLength={60} value={own} onChangeText={setOwn} onSubmitEditing={addOwn} placeholder="Your own word" placeholderTextColor={mixColor(theme.c.muted, 0.65)} style={{ fontFamily: fonts.ui, flex: 1, minHeight: 40, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 15 }} />
          <MuseButton label="Add" height={40} disabled={!own.trim()} onPress={addOwn} />
        </View>
      </>
      : step === 'narrow' ? <>
        <Text style={quiet}>Keep as many as feel true. If it helps, say where each one sits for you; you can leave it blank.</Text>
        <View style={{ gap: 8 }}>{picks.map((p) => (
          <View key={p.word} style={{ gap: 6, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, backgroundColor: theme.c.surfaceSubtle }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: theme.c.text }}>{p.word}</Text><TextLink label="×" size={18} onPress={() => setPicks((l) => l.filter((x) => x.word !== p.word))} /></View>
            <ChipRow>{info.stances!.map((st) => <MuseButton key={st.id} label={st.label} height={32} selected={p.stance === st.id} onPress={() => patch(p.word, { stance: p.stance === st.id ? undefined : st.id })} />)}</ChipRow>
          </View>
        ))}</View>
      </>
      : <>
        <Text style={quiet}>What does each word mean to you? A phrase is plenty, and you can skip any.</Text>
        <View style={{ gap: 10 }}>{picks.map((p) => (
          <View key={p.word} style={{ gap: 5 }}>
            <Text style={{ fontSize: 14, color: theme.c.text }}><Text style={{ fontFamily: fonts.editorial, fontSize: 16 }}>{p.word}</Text> means, to me…</Text>
            <ItalicPlaceholderInput accessibilityLabel={`${p.word} means, to me`} multiline maxLength={4000} value={p.meaning} placeholder={p.gloss === 'Your own word' ? '' : p.gloss} placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={(meaning) => patch(p.word, { meaning })}
              style={{ fontFamily: fonts.ui, minHeight: 64, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' }} />
          </View>
        ))}</View>
      </>}

      {done === null ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: mixColor(theme.c.text, 0.13) }}>
        <Text style={{ fontSize: 13.5, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{plural(picks.length, 'word')} gathered</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {step !== 'explore' ? <MuseButton label="Back" height={40} onPress={() => setStep(step === 'define' ? 'narrow' : 'explore')} /> : null}
          {step === 'explore' ? <MuseButton label={`Gather ${picks.length || ''}`.trim()} primary height={40} disabled={!picks.length} onPress={() => setStep('narrow')} /> : null}
          {step === 'narrow' ? <MuseButton label="Define them" primary height={40} disabled={!picks.length} onPress={() => setStep('define')} /> : null}
          {step === 'define' ? <MuseButton primary height={40} disabled={!picks.length || s.saving} onPress={() => void keep()} accessibilityLabel={`Keep ${plural(picks.length, 'word')}`}><Icon name="sparkle" size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: theme.c.onAccent }}>Keep {plural(picks.length, 'word')}</Text></MuseButton> : null}
        </View>
      </View> : null}
      {s.error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.error}</Text> : null}
    </Sheet>
  );
}
