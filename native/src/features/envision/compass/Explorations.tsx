import { CardSky } from '@native/components/CardSky';
import React, { useMemo, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { categoryInfo, type Category } from '@/lib/inner-compass/categories';
import { explorations, exploration as find, themes, themeOrder, type Exploration, type ExplorationTheme } from '@/lib/inner-compass/library';
import { blankDiscovery, LIMITS, type Answer, type Discovery, type Response } from '@/lib/inner-compass/model';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { CssGradient } from '@native/components/CssGradient';
import { Card } from '@native/components/Surfaces';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import type { MuseTone } from '@native/theme/mark';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useTone } from '../atlas/parts';
import { C, useCompass } from './store';
import { LinearGradient } from 'expo-linear-gradient';
import { solidTag, solidTone } from '@native/features/mindspace/MindspaceArchive';
import { CategoryChips, ChipRow, CompassChip, Kicker, KickerText, LinedInput, plural, shortDate, useCompassInk, Wash } from './parts';
import { ReflectionComposer, ReflectionList, TextLink } from './Reflections';

export const themeArt = (t: ExplorationTheme) => (t === 'identity' ? { glyph: 'compass', tone: 2 } : { glyph: categoryInfo[t].glyph as string, tone: categoryInfo[t].tone as number });
export function useThemeInk() { const tone = useTone(); return (t: ExplorationTheme) => { const a = themeArt(t); return { ink: tone(a.tone), inkB: tone((a.tone % 8) + 1) }; }; }
export function ThemeMark({ theme, size = 20 }: { theme: ExplorationTheme; size?: number }) { const a = themeArt(theme); return <IconTile name={a.glyph} tone={a.tone as MuseTone} size={size} />; }

/** Explorations.tsx: the library of guided explorations; invitations, not assessments. */
export function Explorations({ featured, onBegin, onRevisit }: { featured: Exploration; onBegin: (key: string) => void; onRevisit: (id: string) => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const themeInk = useThemeInk();
  const [th, setTh] = useState<ExplorationTheme | 'all'>('all');
  const doneCount = useMemo(() => { const m = new Map<string, number>(); for (const r of s.responses) m.set(r.explorationKey, (m.get(r.explorationKey) ?? 0) + 1); return m; }, [s.responses]);
  const list = explorations.filter((e) => th === 'all' || e.category === th);
  const fi = themeInk(featured.category);
  const wide = width >= 600;
  return (
    <View style={{ gap: 14 }}>
      <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 26, padding: 1 }}><View style={{ borderRadius: 25, overflow: 'hidden', backgroundColor: theme.c.surface }}><CardSky />
        <Wash css={`radial-gradient(90% 120% at 100% 50%, ${mixColor(fi.ink, 0.22)}, transparent 60%)`} style={{ padding: 17 }}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16, alignItems: wide ? 'center' : 'stretch' }}>
            <View style={{ flex: 1, gap: 10 }}>
              <Kicker><ThemeMark theme={featured.category} /><KickerText>Today’s invitation · {themes[featured.category].label}</KickerText></Kicker>
              <Text style={{ fontFamily: fonts.display, fontSize: 28.8, lineHeight: 29.95, color: theme.c.text }}>{featured.title}</Text>
              <Text style={{ fontSize: 14, lineHeight: 21.7, color: theme.c.muted }}>{featured.intro}</Text>
              <View><Text style={{ fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1.3, textTransform: 'uppercase', color: theme.c.muted, marginBottom: 2 }}>First question</Text><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 16.5, lineHeight: 24, color: theme.c.text }}>{featured.prompts[0]!.text}</Text></View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <MuseButton primary height={44} style={{ borderRadius: 10, paddingHorizontal: 12 }} onPress={() => onBegin(featured.key)} accessibilityLabel="Begin"><Icon name="sparkle" size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: theme.c.onAccent }}>Begin</Text></MuseButton>
                <Text style={{ fontSize: 13, color: theme.c.muted }}>{plural(featured.prompts.length, 'question')} · answer as few as you like</Text>
              </View>
            </View>
            {wide ? <InviteArt ink={fi.ink} size={170} /> : null}
          </View>
        </Wash>
      </View></LinearGradient>

      {/* .muse-chip-row: solid tags by position; pressed = primary 62% with a ring */}
      <ChipRow>{(['all', ...themeOrder] as const).map((t, i) => { const on = th === t, tone = on ? theme.c.primary : solidTone(theme, i);
        return <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t === 'all' ? 'All' : themes[t].label} onPress={() => setTh(t)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: on ? 2 : 1, ...solidTag(theme, tone, on), opacity: pressed ? 0.85 : 1 })}>
          {t === 'all' ? null : <ThemeMark theme={t} />}<Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, lineHeight: 15.36, color: theme.c.text }}>{t === 'all' ? 'All' : themes[t].label}</Text>{t === 'all' ? <Text style={{ fontSize: 11.2, color: theme.c.muted }}>{explorations.length}</Text> : null}</Pressable>; })}
      </ChipRow>
      {th !== 'all' ? <Text style={{ fontSize: 14, lineHeight: 21, color: theme.c.muted }}>{themes[th].line}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{list.map((e) => { const n = doneCount.get(e.key) ?? 0, ink = themeInk(e.category).ink; return (
        <Pressable key={e.key} accessibilityRole="button" onPress={() => onBegin(e.key)} style={({ pressed }) => ({ width: wide ? '32%' : '48.5%', minHeight: 150, gap: 6, paddingVertical: 12, paddingHorizontal: 13, borderRadius: 16, borderWidth: 1, borderTopWidth: 3, borderColor: theme.c.border, borderTopColor: ink, backgroundColor: theme.c.surface, shadowColor: '#283c32', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, transform: [{ translateY: pressed ? -2 : 0 }] })}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}><ThemeMark theme={e.category} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 10.24, letterSpacing: 1.2, textTransform: 'uppercase', color: theme.c.muted }}>{themes[e.category].label}</Text>{n > 0 ? <CompassChip label={`Explored${n > 1 ? ` ×${n}` : ''}`} ink={ink} /> : null}</View>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 17.28, lineHeight: 22.8, color: theme.c.text }}>{e.title}</Text>
          <Text numberOfLines={3} style={{ flex: 1, fontSize: 13.44, lineHeight: 19.49, color: theme.c.muted }}>{e.intro}</Text>
          <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.16, lineHeight: 18.24, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{plural(e.prompts.length, 'question')}</Text>
        </Pressable>
      ); })}</View>

      <Card pad={14}>
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 18, color: theme.c.text }}>Explorations you’ve answered</Text>
          {s.responses.length ? s.responses.map((r) => { const e = find(r.explorationKey), t = e?.category ?? 'identity'; return (
            <Pressable key={r.id} accessibilityRole="button" onPress={() => onRevisit(r.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderLeftWidth: 3, borderColor: theme.c.border, borderLeftColor: themeInk(t).ink, backgroundColor: theme.c.surfaceSubtle }}>
              <ThemeMark theme={t} size={26} />
              <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 15.5, color: theme.c.text }}>{r.explorationTitle}</Text><Text style={{ fontSize: 12.5, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{shortDate(r.completedOn)} · {plural(r.answers.length, 'answer')}</Text></View>
            </Pressable>
          ); }) : <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }}>When you answer an exploration, it’s kept here to reread or continue. Leaving without saving keeps nothing.</Text>}
        </View>
      </Card>
    </View>
  );
}

function InviteArt({ ink, size }: { ink: string; size: number }) {
  const { theme } = useTheme();
  const ring = mixColor(ink, 0.45), dot = mixColor(theme.c.text, 0.55);
  return <Svg width={size} height={size} viewBox="0 0 200 200">
    <Circle cx={100} cy={100} r={86} fill="none" stroke={ring} strokeWidth={0.8} /><Circle cx={100} cy={100} r={62} fill="none" stroke={ring} strokeWidth={0.8} strokeDasharray="2 4" />
    <Path d="M100 30C103 88 112 97 170 100C112 103 103 112 100 170C97 112 88 103 30 100C88 97 97 88 100 30Z" fill={ink} opacity={0.92} />
    <Circle cx={150} cy={52} r={2.4} fill={dot} /><Circle cx={44} cy={146} r={1.8} fill={dot} /><Circle cx={160} cy={150} r={1.4} fill={dot} /><Circle cx={56} cy={58} r={1.6} fill={dot} />
    <Path d="M150 52 160 150M44 146 56 58" fill="none" stroke={mixColor(theme.c.text, 0.25)} strokeWidth={0.6} strokeDasharray="2 3" />
  </Svg>;
}

type Keep = { on: boolean; category: Category; title: string };
const firstSentence = (s: string) => (s.trim().match(/^[^.!?\n]{1,300}[.!?]?/)?.[0] ?? s.trim()).slice(0, LIMITS.title);

/** One exploration, start to finish (ExplorationSession): intro, prompts on one page, optional keeps, reflections. */
export function ExplorationSession({ explorationKey, responseId, today, onClose, onOpen }: { explorationKey?: string; responseId?: string; today: string; onClose: () => void; onOpen: (id: string) => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const themeInk = useThemeInk(), inkOf = useCompassInk();
  const { width } = useWindowDimensions();
  const existing = responseId ? s.responses.find((r) => r.id === responseId) : undefined;
  const e = find(existing?.explorationKey ?? explorationKey ?? '');
  const [stage, setStage] = useState<'intro' | 'write' | 'kept'>(existing ? 'write' : 'intro');
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries((existing?.answers ?? []).map((a) => [a.key, a.text])));
  const [keep, setKeep] = useState<Record<string, Keep>>({}), [reflection, setReflection] = useState(existing?.reflection ?? '');
  const [leaving, setLeaving] = useState(false), [saved, setSaved] = useState<{ response: Response; kept: Discovery[] } | null>(null), [reflecting, setReflecting] = useState(false), [deleting, setDeleting] = useState(false);
  const response = saved?.response ?? existing;
  const keptBefore = response ? s.discoveries.filter((d) => d.source?.kind === 'exploration' && d.source.id === response.id) : [];
  if (!e && !existing) return null;
  const title = e?.title ?? existing!.explorationTitle;
  const prompts = e ? e.prompts.map((p) => ({ key: p.key, text: existing?.answers.find((a) => a.key === p.key)?.prompt || p.text })) : existing!.answers.map((a) => ({ key: a.key, text: a.prompt }));
  const touched = Object.values(answers).some((v) => v.trim()) || reflection.trim() !== (existing?.reflection ?? '').trim();
  const dirty = existing ? touched && (prompts.some((p) => (answers[p.key] ?? '') !== (existing.answers.find((a) => a.key === p.key)?.text ?? '')) || reflection !== existing.reflection) : touched;
  const close = () => { if (dirty && !saved && !leaving) setLeaving(true); else onClose(); };
  const saveAs = e?.saveAs ?? 'patterns';
  const { ink, inkB } = themeInk(e?.category ?? 'identity');
  const indent = width >= 640 ? 38 : 0;

  async function save() {
    const list: Answer[] = prompts.map((p) => ({ key: p.key, prompt: p.text, text: answers[p.key] ?? '' })).filter((a) => a.text.trim());
    const r = await C.saveResponse(existing ? { ...existing, answers: list, reflection } : { id: crypto.randomUUID(), explorationKey: e!.key, explorationTitle: e!.title, answers: list, reflection, completedOn: today, revision: 0, createdAt: '', updatedAt: '' });
    if (!r) return;
    const now = new Date().toISOString();
    const discoveries = Object.entries(keep).filter(([k, v]) => v.on && v.title.trim() && answers[k]?.trim()).map(([k, v]) => ({ ...blankDiscovery(v.category, now), title: v.title.trim(), meaning: v.title.trim() === answers[k]!.trim() ? '' : answers[k]!.trim().slice(0, LIMITS.meaning), source: { kind: 'exploration' as const, id: r.id, label: r.explorationTitle } }));
    const kept = discoveries.length ? (await C.saveMany(discoveries)) ?? [] : [];
    setSaved({ response: r, kept }); setKeep({}); setStage('kept');
  }
  const h2 = { fontFamily: fonts.display, fontSize: 27, lineHeight: 30, color: theme.c.text };
  return (
    <Sheet visible title={title} onClose={close}>
      {leaving ? <View accessibilityRole="alert" style={{ gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: mixColor(theme.c.urgency, 0.35, theme.c.border), backgroundColor: theme.c.surfaceSubtle }}>
        <Text style={{ fontSize: 14.5, color: theme.c.text }}>Leave without saving? What you’ve written here will be let go.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}><MuseButton label="Keep writing" height={38} onPress={() => setLeaving(false)} /><MuseButton label="Leave" height={38} onPress={onClose} /></View>
      </View> : null}

      {stage === 'intro' && e ? <View style={{ gap: 14, paddingTop: 4 }}>
        <Kicker><ThemeMark theme={e.category} size={34} /><KickerText>{themes[e.category].label}</KickerText></Kicker>
        <Text style={h2}>{e.title}</Text>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 17.5, lineHeight: 29, color: theme.c.text }}>{e.intro}</Text>
        <View style={{ gap: 6, padding: 12, paddingLeft: 14, borderRadius: 14, backgroundColor: theme.c.surfaceSubtle }}>{e.prompts.map((p, i) => <View key={p.key} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ fontFamily: fonts.editorial, color: ink, width: 18 }}>{i + 1}.</Text><Text style={{ flex: 1, fontSize: 14.5, lineHeight: 22, color: theme.c.muted }}>{p.text}</Text></View>)}</View>
        <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }}>Answer as many as you like, in as few words as you like. Nothing is saved unless you choose to save it.</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}><MuseButton label="Not now" height={40} onPress={onClose} /><MuseButton label="Begin" primary height={40} onPress={() => setStage('write')} /></View>
      </View> : null}

      {stage === 'write' ? <View style={{ gap: 18 }}>
        <View style={{ gap: 6 }}>
          <Kicker>{e ? <><ThemeMark theme={e.category} /><KickerText>{themes[e.category].label}{existing ? ` · ${shortDate(existing.completedOn)}` : ''}</KickerText></> : <KickerText>Exploration{existing ? ` · ${shortDate(existing.completedOn)}` : ''}</KickerText>}</Kicker>
          <Text style={h2}>{title}</Text>
        </View>
        {prompts.map((p, i) => { const k = keep[p.key], text = answers[p.key] ?? ''; return (
          <View key={p.key} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <CssGradient css={`linear-gradient(135deg, ${ink}, ${inkB})`} radius={14} style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.editorialNumeric, fontSize: 13, color: '#fff' }}>{i + 1}</Text></CssGradient>
              <Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 16.5, lineHeight: 24, color: theme.c.text }}>{p.text}</Text>
            </View>
            <View style={{ marginLeft: indent }}><LinedInput label={p.text} minLines={3} maxLength={LIMITS.answer} value={text} onChange={(v) => setAnswers((a) => ({ ...a, [p.key]: v }))} /></View>
            {text.trim() ? (k?.on ? (
              <View style={{ marginLeft: indent, gap: 8, padding: 10, borderLeftWidth: 3, borderLeftColor: inkOf(k.category).ink, borderTopRightRadius: 12, borderBottomRightRadius: 12, backgroundColor: mixColor(inkOf(k.category).ink, 0.08, theme.c.surfaceSubtle) }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ fontSize: 13, color: theme.c.muted }}>Keep as a discovery in</Text><TextLink label="Don’t keep" onPress={() => setKeep((m) => ({ ...m, [p.key]: { ...k, on: false } }))} /></View>
                <CategoryChips value={k.category} onChange={(category) => setKeep((m) => ({ ...m, [p.key]: { ...k, category } }))} />
                <ItalicPlaceholderInput accessibilityLabel="Discovery statement" multiline maxLength={LIMITS.title} value={k.title} onChangeText={(t) => setKeep((m) => ({ ...m, [p.key]: { ...k, title: t } }))} style={{ minHeight: 58, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontFamily: fonts.ui, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' }} />
                <Text style={{ fontSize: 13, lineHeight: 19, color: theme.c.muted }}>Shorten it to the heart of it, if you like. Your full answer becomes its meaning.</Text>
              </View>
            ) : <View style={{ marginLeft: indent, alignSelf: 'flex-start' }}><TextLink icon="sparkle" label="Keep as a discovery" onPress={() => setKeep((m) => ({ ...m, [p.key]: { on: true, category: k?.category ?? saveAs, title: k?.title || firstSentence(text) } }))} /></View>) : null}
          </View>
        ); })}
        <View style={{ gap: 5 }}><Text style={{ fontSize: 14, color: theme.c.text }}>Anything else, in your own words<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></Text><LinedInput label="Anything else, in your own words" minLines={4} maxLength={LIMITS.reflection} value={reflection} onChange={setReflection} /></View>
        {keptBefore.length ? <KeptList kept={keptBefore} onOpen={onOpen} /> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>
          {existing ? (deleting
            ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Text style={{ fontSize: 13.5, color: theme.c.muted }}>Delete this response? Discoveries you kept from it stay.</Text><TextLink label="Keep" onPress={() => setDeleting(false)} /><TextLink label="Delete" danger onPress={async () => { if (await C.removeResponse(existing.id)) onClose(); }} /></View>
            : <TextLink icon="trash" danger label="Delete response" onPress={() => setDeleting(true)} />) : null}
          <MuseButton label={existing ? 'Close' : 'Leave without saving'} height={40} onPress={close} />
          <MuseButton label={existing ? 'Save changes' : 'Save exploration'} primary height={40} disabled={!Object.values(answers).some((v) => v.trim()) || s.saving} onPress={() => void save()} />
        </View>
      </View> : null}

      {stage === 'kept' && saved ? <View style={{ gap: 14 }}>
        <Kicker>{`Saved · ${shortDate(saved.response.completedOn)}`}</Kicker>
        <Text style={h2}>{title}</Text>
        <Text style={{ fontSize: 15, lineHeight: 24, color: theme.c.text }}>{plural(saved.response.answers.length, 'answer')} kept. {saved.kept.length ? `${plural(saved.kept.length, 'new discovery', 'new discoveries')} joined your Inner World.` : 'You can reread or continue it any time from Explorations.'}</Text>
        {saved.kept.length ? <KeptList kept={saved.kept} onOpen={onOpen} /> : null}
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: theme.c.text }}>Reflections</Text>
          {reflecting ? <ReflectionComposer today={today} about={{ responseId: saved.response.id }} onDone={() => setReflecting(false)} />
            : <MuseButton height={38} style={{ alignSelf: 'flex-start' }} onPress={() => setReflecting(true)} accessibilityLabel="Reflect on this"><Icon name="notes" size={15} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>Reflect on this</Text></MuseButton>}
          <ReflectionList today={today} items={s.reflections.filter((r) => r.responseId === saved.response.id)} ink={inkB} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}><MuseButton label="Reread my answers" height={40} onPress={() => setStage('write')} /><MuseButton label="Done" primary height={40} onPress={onClose} /></View>
      </View> : null}
      {s.error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.error}</Text> : null}
    </Sheet>
  );
}

function KeptList({ kept, onOpen }: { kept: Discovery[]; onOpen: (id: string) => void }) {
  const { theme } = useTheme();
  const inkOf = useCompassInk();
  return <View style={{ gap: 8 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: theme.c.text }}>Kept as discoveries</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{kept.map((d) => <MuseButton key={d.id} height={32} style={{ borderColor: mixColor(inkOf(d.category).ink, 0.4, theme.c.border) }} label={`${categoryInfo[d.category].title.replace('My ', '')} · ${d.title}`} onPress={() => onOpen(d.id)} />)}</View>
  </View>;
}
