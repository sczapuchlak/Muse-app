import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Aspiration } from '@/lib/aspirations/models';
import { areaTone, areaVoice, carryCandidates, focusNudge, inLens, primaryAreaOf, resumeIndex, ritualSteps, roman, stepKey, trackingLabels, trackingOf, trackingPatch, type Tracking } from '@/lib/aspirations/atlas';
import type { LifeArea } from '@/lib/reflections/model';
import { loadBoards } from '@/lib/vision-boards/persistence';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { Button, tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { MenuButton } from '@native/features/books/Library';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { A, Atlas, useAtlas } from './store';
import { AtlasConstellation, useTone, type StarState } from './parts';
import { blankAspiration, connectable, connectionId } from './AspirationEditor';

const GOLD = '#f4c85e';
const sparklePoly = 'M12 0 14.6 9.4 24 12 14.6 14.6 12 24 9.4 14.6 0 12 9.4 9.4Z';
/** The ritual's eight-point star (clip-path polygon in DesignMyYear.css), optionally with the golden "current" fill. */
function RitualStar({ size, fill, gold, glow }: { size: number; fill: string; gold?: boolean; glow?: boolean }) {
  const id = React.useId().replace(/[^a-z0-9]/gi, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={glow ? { shadowColor: '#ffd56b', shadowOpacity: 0.9, shadowRadius: 6 } : undefined}>
      {gold ? <Defs><RadialGradient id={id} cx="50%" cy="45%" r="50%"><Stop offset="0.18" stopColor="#fffbe8" /><Stop offset="0.34" stopColor="#ffe08a" /><Stop offset="0.7" stopColor="#f4b63c" /><Stop offset="1" stopColor="#d98e1f" /></RadialGradient></Defs> : null}
      <Path d={sparklePoly} fill={gold ? `url(#${id})` : fill} />
    </Svg>
  );
}

/**
 * Design My Year (components/envision/aspirations/DesignMyYear.tsx): a ceremony in three movements (Imagine, Become,
 * Declare) and a reveal. It edits the same records the Atlas shows: each aspiration saves the moment it's written,
 * the ritual only remembers where you were, and revisiting a year loads what's already there.
 */
export function DesignMyYear({ year, years, onYear, today, onClose, onRevealed }: { year: number; years: number[]; onYear: (y: number) => void; today: string; onClose: () => void; onRevealed: () => void }) {
  const s = useAtlas();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const plan = s.plans.find((p) => p.year === year);
  const activeAreas = useMemo(() => s.areas.filter((a) => !a.archived), [s.areas]);
  const [hasCarry] = useState(() => carryCandidates(year, s.aspirations, s.priorities).length > 0);
  const steps = useMemo(() => ritualSteps(activeAreas.map((a) => a.id), hasCarry), [activeAreas, hasCarry]);
  const [index, setIndex] = useState(() => (plan?.ritual_completed_at ? 0 : resumeIndex(steps, plan?.ritual_step)));
  const [revealing, setRevealing] = useState(false);
  const [created] = useState(() => new Set<string>());
  const step = steps[Math.min(index, steps.length - 1)]!;
  const inYear = (a: Aspiration) => inLens(a, { kind: 'year', year }, s.priorities);
  const areaCount = (id: string) => s.aspirations.filter((a) => primaryAreaOf(a.id, s.links) === id && inYear(a)).length;
  const stars: StarState[] = activeAreas.map((a) => ({ id: a.id, label: a.label, count: areaCount(a.id), achieved: 0, tone: areaTone(a.position) }));
  const toneOf = useTone();

  async function go(to: number) {
    const next = Math.max(0, Math.min(steps.length - 1, to)); setIndex(next); scroll.current?.scrollTo({ y: 0, animated: false });
    await Atlas.updatePlan(year, { ritual_step: stepKey(steps[next]!), ...(plan?.ritual_started_at ? {} : { ritual_started_at: new Date().toISOString() }) });
  }
  const started = useRef(false);
  useEffect(() => { if (started.current || plan?.ritual_started_at) return; started.current = true; void Atlas.updatePlan(year, { ritual_started_at: new Date().toISOString(), ritual_step: stepKey(steps[index]!) }); }, [plan, year, steps, index]);

  const position = typeof step === 'object' ? activeAreas.findIndex((a) => a.id === step.area) : -1;
  const movement = step === 'imagine' || step === 'carry' ? 'Imagine' : step === 'declare' ? 'Declare' : 'Become';
  const bg = movement === 'Declare'
    ? `radial-gradient(70% 60% at 85% 10%, ${mixColor(theme.c.warm, 0.24)}, transparent 70%), radial-gradient(60% 60% at 10% 90%, ${mixColor(theme.c.chart4, 0.2)}, transparent 70%), ${theme.c.background}`
    : `radial-gradient(70% 60% at 15% 10%, ${mixColor(theme.c.chart2, 0.26)}, transparent 70%), radial-gradient(60% 60% at 90% 85%, ${mixColor(theme.c.chart5, 0.22)}, transparent 70%), radial-gradient(40% 40% at 70% 20%, ${mixColor(theme.c.chart7, 0.14)}, transparent 70%), ${theme.c.background}`;
  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <CssGradient css={bg} style={{ flex: 1 }}>
        {revealing ? <RitualReveal year={year} stars={stars} mantra={plan?.theme ?? ''} feelings={plan?.feelings ?? []} onDone={onRevealed} /> : (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 14, paddingBottom: 8, gap: 6, borderBottomWidth: 1, borderBottomColor: mixColor(theme.c.border, 0.7) }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="sparkle" size={15} color={theme.c.text} />
                <Text style={{ flex: 1, fontFamily: fonts.editorialItalic, fontSize: 17, color: theme.c.text }}>Design My {year}</Text>
                <MuseButton label="Save & close" height={34} onPress={onClose} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', alignSelf: 'center', flexGrow: 1, justifyContent: 'center' }}>
                {steps.map((st, i) => {
                  const area = typeof st === 'object' ? activeAreas.find((a) => a.id === st.area) : undefined;
                  const label = area ? area.label : st === 'imagine' ? 'Prologue' : st === 'carry' ? 'Carry forward' : 'The Year in Your Own Words';
                  const count = area ? areaCount(area.id) : 0, state = i < index ? 'done' : i === index ? 'current' : 'ahead';
                  const star = area ? toneOf(areaTone(area.position)) : GOLD, big = !area && st !== 'carry';
                  return (
                    <View key={stepKey(st)} style={{ flexDirection: 'row', alignItems: 'center' }}>
                      {i ? <View style={{ width: 8, height: 1.5, borderRadius: 2, backgroundColor: i <= index ? GOLD : mixColor(theme.c.text, 0.18) }} /> : null}
                      <Pressable accessibilityRole="button" accessibilityState={{ selected: state === 'current' }} accessibilityLabel={`${area ? `${roman(activeAreas.indexOf(area))}. ` : ''}${label}${count ? `, ${count} aspiration${count === 1 ? '' : 's'}` : ''}${state === 'done' ? ', visited' : ''}`}
                        onPress={() => void go(i)} style={{ width: 26, height: 28, alignItems: 'center', justifyContent: 'center' }}>
                        {state === 'current' ? <RitualStar size={(big ? 15 : 12) * 1.9} fill={GOLD} gold glow /> : <RitualStar size={big ? 15 : 12} fill={state === 'done' ? star : count ? mixColor(star, 0.7) : mixColor(theme.c.text, 0.26)} glow={state === 'done'} />}
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
            <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 14 }}>
              {step === 'imagine' ? <Imagine year={year} years={years} onYear={onYear} revisit={!!plan?.ritual_completed_at} count={s.aspirations.filter(inYear).length} stars={stars} /> : null}
              {step === 'carry' ? <Carry year={year} /> : null}
              {typeof step === 'object' ? <Chapter key={step.area} area={activeAreas[position]!} index={position} year={year} today={today} created={created} /> : null}
              {step === 'declare' ? <Declare year={year} /> : null}
              {s.atlasError ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.atlasError}</Text> : null}
            </ScrollView>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 14, paddingTop: 10, paddingBottom: insets.bottom + 10, borderTopWidth: 1, borderTopColor: mixColor(theme.c.border, 0.7), backgroundColor: mixColor(theme.c.surface, 0.7) }}>
              <MuseButton height={40} disabled={index === 0} onPress={() => void go(index - 1)} accessibilityLabel="Back"><View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="chevron" size={15} color={theme.c.text} /></View><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.text }}>Back</Text></View></MuseButton>
              <View style={{ alignItems: 'center', flexShrink: 1 }}>
                <Text variant="meta" tone="muted" style={{ fontVariant: ['tabular-nums'] }}>{typeof step === 'object' ? `Chapter ${position + 1} of ${activeAreas.length}` : step === 'declare' ? 'The final chapter' : step === 'carry' ? 'Before we begin' : 'Prologue'}</Text>
                {typeof step === 'object' ? <Text variant="meta" style={{ color: theme.c.link }} onPress={() => void go(index + 1)}>Skip this area</Text> : null}
              </View>
              {step === 'declare'
                ? <Button compact icon="sparkle" label="Bring My Year to Life" disabled={s.busy} onPress={() => void Atlas.updatePlan(year, { ritual_completed_at: new Date().toISOString(), established_at: plan?.established_at ?? new Date().toISOString(), ritual_step: 'declare' }).then((p) => { if (p) setRevealing(true); })} />
                : <Button compact label={step === 'imagine' ? (plan?.ritual_completed_at ? 'Revisit my chapters' : 'Begin') : 'Next ›'} onPress={() => void go(index + 1)} />}
            </View>
          </KeyboardAvoidingView>
        )}
      </CssGradient>
    </Modal>
  );
}

function Lede({ children, center }: { children: React.ReactNode; center?: boolean }) {
  const { theme } = useTheme();
  return <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 21, lineHeight: 27, color: theme.c.text, textAlign: center ? 'center' : 'left' }}>{children}</Text>;
}

function Imagine({ year, years, onYear, revisit, count, stars }: { year: number; years: number[]; onYear: (y: number) => void; revisit: boolean; count: number; stars: StarState[] }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      <AtlasConstellation stars={stars.map((x) => ({ ...x, count: Math.max(1, x.count) }))} width={width - 32} />
      <Text variant="eyebrow" tone="muted">Movement I · Imagine</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: 84, lineHeight: 86, color: theme.c.text, fontVariant: ['lining-nums'] }}>{year}</Text>
      {revisit ? <><Lede center>Welcome back to your {year}.</Lede><Text variant="body" tone="muted" center>{count ? `${count} aspiration${count === 1 ? ' is' : 's are'} already here.` : 'Your chapters are waiting.'} Change anything: add, rethink, set something down. It all updates the same Atlas, with nothing doubled.</Text></>
        : <><Lede center>Who would you love to become this year?</Lede>
          <Text style={{ fontSize: 16, lineHeight: 25, color: theme.c.muted, textAlign: 'center' }}>Picture the end of {year}. What did you try for the first time? What grew? Who did you become a little more of?</Text>
          <Text style={{ fontSize: 16, lineHeight: 25, color: theme.c.muted, textAlign: 'center' }}>This isn’t a contract. Life changes, and your Atlas changes with it. Write one aspiration or fifty, skip any chapter, and leave whenever you like: everything saves as you go.</Text></>}
      <View accessibilityRole="radiogroup" accessibilityLabel="Year to design" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, alignItems: 'center', marginTop: 6 }}>
        <Text variant="eyebrow" tone="muted">Designing</Text>
        {years.map((y) => { const on = y === year; return (
          <Pressable key={y} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tap(); onYear(y); }}
            style={{ minHeight: 38, minWidth: 66, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 999, borderWidth: on ? 2 : 1, borderColor: on ? GOLD : theme.c.border, backgroundColor: on ? mixColor(GOLD, 0.16) : mixColor(theme.c.surfaceControl, 0.8), shadowColor: GOLD, shadowOpacity: on ? 0.6 : 0, shadowRadius: 9 }}>
            <Text style={{ fontSize: 15, color: theme.c.text, fontVariant: ['tabular-nums'] }}>{y}</Text>
          </Pressable>
        ); })}
      </View>
    </View>
  );
}

function Carry({ year }: { year: number }) {
  const s = useAtlas();
  const { theme } = useTheme();
  const list = carryCandidates(year, s.aspirations, s.priorities);
  const [picked, setPicked] = useState<string[]>([]), [done, setDone] = useState<string[]>([]);
  async function carry() { for (const id of picked) { const a = s.aspirations.find((x) => x.id === id); if (!a) continue; if (await Atlas.chooseForYear(a, year, primaryAreaOf(a.id, s.links))) setDone((d) => [...d, id]); } setPicked([]); }
  return (
    <View style={{ gap: 10 }}>
      <Text variant="eyebrow" tone="muted">Before we begin</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: theme.c.text }}>Carry anything forward?</Text>
      <Lede>These were still unfolding when last year closed. Choose any you want to keep nurturing in {year}. The rest stay where they are, with their history.</Lede>
      {list.map(({ a, from }) => { const on = picked.includes(a.id); return (
        <Pressable key={a.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setPicked((p) => (on ? p.filter((x) => x !== a.id) : [...p, a.id]))} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 10, borderRadius: 14, borderWidth: 1, borderColor: on ? theme.c.selectedBorder : theme.c.border, backgroundColor: mixColor(theme.c.surfaceRaised, 0.75) }}>
          <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: on ? theme.c.selectedBorder : theme.c.muted, backgroundColor: on ? theme.c.selectedBorder : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={13} color="#fff" /> : null}</View>
          <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: theme.c.text }}>{a.title}</Text><Text variant="meta" tone="muted">From {from}</Text></View>
        </Pressable>
      ); })}
      {done.map((id) => { const a = s.aspirations.find((x) => x.id === id); return a ? <View key={id} style={{ padding: 10, borderRadius: 14, borderWidth: 1, borderColor: GOLD }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15, color: theme.c.text }}>{a.title}</Text><Text variant="meta" tone="muted">Carried into {year}</Text></View> : null; })}
      {!list.length && !done.length ? <Text variant="meta" tone="muted">Nothing left to carry.</Text> : null}
      {picked.length ? <Button label={`Carry ${picked.length} into ${year}`} disabled={s.busy} onPress={() => void carry()} /> : null}
    </View>
  );
}

function Field({ value, onChange, onBlur, placeholder, rows = 2, max, label }: { value: string; onChange: (v: string) => void; onBlur?: () => void; placeholder?: string; rows?: number; max: number; label?: string }) {
  const { theme } = useTheme();
  return <TextInput accessibilityLabel={label} multiline={rows > 1} maxLength={max} value={value} onChangeText={onChange} onBlur={onBlur} placeholder={placeholder} placeholderTextColor={theme.c.muted}
    style={{ fontFamily: fonts.ui, minHeight: rows > 1 ? 22 * rows + 20 : 42, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: mixColor(theme.c.surfaceControl, 0.85), color: theme.c.text, fontSize: 15, textAlignVertical: 'top' }} />;
}

function Chapter({ area, index, year, today, created }: { area: LifeArea; index: number; year: number; today: string; created: Set<string> }) {
  const s = useAtlas();
  const { theme } = useTheme();
  const toneOf = useTone();
  const voice = areaVoice(area.label), tone = areaTone(area.position), markA = toneOf(tone);
  const [title, setTitle] = useState(''), [note, setNote] = useState(''), [showElse, setShowElse] = useState(false);
  const here = s.aspirations.filter((a) => primaryAreaOf(a.id, s.links) === area.id && inLens(a, { kind: 'year', year }, s.priorities)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const elsewhere = s.aspirations.filter((a) => a.status !== 'archived' && a.status !== 'completed' && !here.includes(a) && (primaryAreaOf(a.id, s.links) === area.id || !primaryAreaOf(a.id, s.links)));
  const vision = s.visions.find((v) => v.year === year && v.area_id === area.id);
  const [visionText, setVisionText] = useState(vision?.vision ?? '');
  async function add() {
    const t = title.trim(); if (!t) return; setNote('');
    const base = blankAspiration(today);
    const saved = await A.save({ ...base, title: t, ...trackingPatch('later', base), startDate: today < `${year}-01-01` ? `${year}-01-01` : today });
    if (!saved) return; created.add(saved.id); setTitle('');
    if (!(await Atlas.setArea(saved.id, area.id, year))) { setNote('Saved, but its Life Area didn’t attach. It’s waiting in your Atlas.'); return; }
    if (!(await Atlas.chooseForYear(saved, year, area.id))) setNote(`Saved, but it wasn’t added to ${year}. Try once more from the Atlas.`);
  }
  async function include(a: Aspiration) { if (!primaryAreaOf(a.id, s.links)) await Atlas.setArea(a.id, area.id, year); await Atlas.chooseForYear(a, year, area.id); }
  async function takeOut(a: Aspiration) {
    const fresh = created.has(a.id) && !a.milestones.length && !s.updates.some((u) => u.aspirationId === a.id);
    if (fresh) { if (await A.remove(a)) created.delete(a.id); return; }
    if (await Atlas.unchooseForYear(a.id, year)) setNote(`“${a.title}” is out of ${year}, and still safe in your Atlas.`);
  }
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 10 }}>
        <Text variant="eyebrow" tone="muted">Movement II · Become</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <IconTile name={voice.glyph} tone={tone as MuseTone} size={50} />
          <Text style={{ fontFamily: fonts.display, fontSize: 27, lineHeight: 32, color: mixColor(markA, 0.7, theme.c.text) }}>{roman(index)}</Text>
          <Text style={{ fontFamily: fonts.display, fontSize: 31, lineHeight: 35, color: theme.c.text, flexShrink: 1 }}>{area.label}</Text>
        </View>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 20, lineHeight: 27, color: theme.c.text }}>{voice.prompt}</Text>
        <Text variant="label" tone="muted">In a sentence, what would you love this part of life to feel like? <Text style={{ fontSize: 11.5, opacity: 0.8 }}>Optional</Text></Text>
        <Field value={visionText} onChange={setVisionText} max={2000} label="How you'd love this area to feel" onBlur={() => { if (visionText !== (vision?.vision ?? '')) void Atlas.writeVision(year, area.id, visionText); }} />
      </View>
      <View style={{ gap: 12, padding: 14, borderRadius: 22, borderWidth: 1, borderColor: theme.c.border, borderTopColor: theme.c.edge, backgroundColor: mixColor(theme.c.surface, 0.85) }}>
        <Text variant="label">An aspiration for {area.label}</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: mixColor(markA, 0.55, theme.c.border), paddingBottom: 6 }}>
          <TextInput accessibilityLabel={`An aspiration for ${area.label}`} maxLength={120} value={title} onChangeText={setTitle} onSubmitEditing={() => void add()} returnKeyType="done" blurOnSubmit={false}
            placeholder={here.length ? 'And another…' : `${voice.example}…`} placeholderTextColor={mixColor(theme.c.text, 0.45)} style={{ flex: 1, minHeight: 44, fontFamily: fonts.editorial, fontSize: 19, color: theme.c.text }} />
          <Button compact label="Add" disabled={!title.trim()} onPress={() => void add()} />
        </View>
        <Text variant="meta" tone="muted">Press Return to add, then keep going. Milestones, notes and dates can come later.</Text>
        {note ? <Text variant="meta" accessibilityLiveRegion="polite">{note}</Text> : null}
        {here.map((a) => <RitualItem key={a.id} a={a} year={year} markA={markA} markB={toneOf((tone % 8) + 1)} fresh={created.has(a.id)} onTakeOut={() => void takeOut(a)} />)}
        {!here.length ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 15, color: theme.c.muted }}>An open page. Write something, choose from your Atlas, or skip this chapter. Every one is optional.</Text> : null}
        {focusNudge(here.length) ? <View style={{ flexDirection: 'row', gap: 6 }}><Icon name="sparkle" size={14} color={theme.c.primary} /><Text variant="meta" style={{ flex: 1 }}>That’s a full chapter. Which of these feel most important to nurture this year? Anything can wait for another year; it stays in your Atlas.</Text></View> : null}
        {elsewhere.length ? <View style={{ gap: 6 }}>
          <Text variant="label" style={{ color: theme.c.link }} onPress={() => setShowElse(!showElse)}>{showElse ? '▾' : '▸'} Choose from your Atlas ({elsewhere.length})</Text>
          {showElse ? elsewhere.map((a) => <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text variant="body" style={{ flex: 1 }}>{a.title}{!primaryAreaOf(a.id, s.links) ? <Text variant="meta" tone="muted"> · no Life Area yet</Text> : null}</Text><Text variant="meta" style={{ color: theme.c.link }} onPress={s.busy ? undefined : () => void include(a)}>Add to {year}</Text></View>) : null}
        </View> : null}
      </View>
    </View>
  );
}

function RitualItem({ a, year, markA, markB, fresh, onTakeOut }: { a: Aspiration; year: number; markA: string; markB: string; fresh: boolean; onTakeOut: () => void }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false), [target, setTarget] = useState(a.target ? String(a.target) : ''), [unit, setUnit] = useState(a.unit ?? ''), [steps, setSteps] = useState('');
  const t = trackingOf(a);
  const choose = (next: Tracking) => void A.save({ ...a, ...trackingPatch(next, a) });
  async function saveTarget() { const n = Number(target); if (!(n > 0)) return; await A.save({ ...a, progressKind: a.progressKind === 'connected' ? 'connected' : 'numeric', target: n, unit: unit.trim() || null }); }
  async function addSteps() { const lines = steps.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 20); if (!lines.length) return; if (await A.save({ ...a, progressKind: 'milestones', milestones: [...a.milestones, ...lines.map((title) => ({ id: crypto.randomUUID(), title: title.slice(0, 120) }))] })) setSteps(''); }
  const small = (v: string, set: (x: string) => void, ph: string, w?: number, numeric?: boolean) => <TextInput value={v} onChangeText={set} placeholder={ph} placeholderTextColor={theme.c.muted} keyboardType={numeric ? 'decimal-pad' : 'default'} style={{ fontFamily: fonts.ui, width: w, flex: w ? undefined : 1, minHeight: 40, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: mixColor(theme.c.surfaceControl, 0.85), color: theme.c.text }} />;
  return (
    <View style={{ gap: 8, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: mixColor(theme.c.surfaceRaised, 0.75) }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <CssGradient css={`linear-gradient(135deg, ${markA}, ${markB})`} style={{ width: 12, height: 12, transform: [{ rotate: '45deg' }], borderRadius: 2 }} />
        <Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 15, color: theme.c.text }}>{a.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={fresh ? `Remove ${a.title}` : `Take ${a.title} out of ${year}`} hitSlop={8} onPress={onTakeOut}><Icon name="close" size={15} color={theme.c.muted} /></Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ alignSelf: 'flex-start', marginLeft: 22, minHeight: 30, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: theme.c.border }}>
        <Text numberOfLines={1} style={{ fontSize: 12, color: theme.c.muted, maxWidth: 220 }}>{trackingLabels[t].label}</Text>
      </Pressable>
      {open ? <View style={{ gap: 8 }}>
        <Text variant="meta" tone="muted">How would you like to recognize your progress? Entirely optional, and easy to change later.</Text>
        {(Object.keys(trackingLabels) as Tracking[]).map((k) => { const on = t === k; return (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => choose(k)} style={{ padding: 9, borderRadius: 12, borderWidth: on ? 1.5 : 1, borderColor: on ? theme.c.selectedBorder : theme.c.border, backgroundColor: on ? mixColor(theme.c.selectedBorder, 0.1) : 'transparent' }}>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: theme.c.text }}>{trackingLabels[k].label}</Text><Text variant="meta" tone="muted">{trackingLabels[k].detail}</Text>
          </Pressable>
        ); })}
        {t === 'milestones' ? <View style={{ gap: 6 }}><Text variant="label">Steps along the way <Text variant="meta" tone="muted">· one per line</Text></Text>
          <Field value={steps} onChange={setSteps} rows={3} max={2400} placeholder={'Learn the machine\nA small first project\nSomething wearable'} />
          {a.milestones.length ? <Text variant="meta" tone="muted">{a.milestones.length} milestone{a.milestones.length === 1 ? '' : 's'} so far.</Text> : null}
          <MuseButton label="Add steps" height={38} disabled={!steps.trim()} onPress={() => void addSteps()} /></View> : null}
        {t === 'target' ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>{small(target, setTarget, 'Target', 90, true)}{small(unit, setUnit, 'pull-ups, dollars…')}<MuseButton label="Save target" height={40} disabled={!(Number(target) > 0)} onPress={() => void saveTarget()} /></View> : null}
        {t === 'connected' ? <View style={{ gap: 6 }}>
          <MenuButton label="Count from" trigger={connectable.find((c) => c.id === connectionId(a.connection))?.label ?? 'Choose…'} value={connectionId(a.connection)} options={connectable.map((c) => ({ id: c.id, label: c.label }))}
            onSelect={(id) => { const c = connectable.find((x) => x.id === id); if (c) void A.save({ ...a, progressKind: 'connected', connection: c.connection(String(year)), targetDate: a.targetDate ?? `${year}-12-31` }); }} />
          {a.connection?.kind === 'reading-challenge' ? <Text variant="meta" tone="muted">Progress and the goal come from your {year} Reading Challenge in Books. Nothing is copied.</Text>
            : a.connection ? <View style={{ flexDirection: 'row', gap: 6 }}>{small(target, setTarget, 'Target', 110, true)}<MuseButton label="Save target" height={40} disabled={!(Number(target) > 0)} onPress={() => void saveTarget()} /></View> : null}
        </View> : null}
      </View> : null}
    </View>
  );
}

/** The four letters to yourself on the final page: one tile, one tone, one question each. */
const letters: { key: 'focus' | 'extraordinary' | 'proud' | 'letting_go'; glyph: string; tone: MuseTone; max: number; question: (y: number) => string; hint: string }[] = [
  { key: 'focus', glyph: 'seedling', tone: 3, max: 500, question: () => 'The one thing I most want to nurture', hint: 'My health, my marriage, my art…' },
  { key: 'extraordinary', glyph: 'sparkle', tone: 6, max: 2000, question: (y) => `What would make ${y} feel extraordinary?`, hint: 'If I look back in December and…' },
  { key: 'proud', glyph: 'trophy', tone: 4, max: 2000, question: (y) => `At the end of ${y}, what would I be most proud to say I did?`, hint: 'I finally…' },
  { key: 'letting_go', glyph: 'leaf', tone: 1, max: 2000, question: () => 'What am I ready to let go of, to make room?', hint: 'Saying yes to everything, the old story that…' },
];

function Declare({ year }: { year: number }) {
  const s = useAtlas();
  const { theme } = useTheme();
  const plan = s.plans.find((p) => p.year === year);
  const [mantra, setMantra] = useState(plan?.theme ?? ''), [feelings, setFeelings] = useState<string[]>(() => [0, 1, 2].map((i) => plan?.feelings?.[i] ?? ''));
  const [words, setWords] = useState(() => ({ focus: plan?.focus ?? '', extraordinary: plan?.extraordinary ?? '', proud: plan?.proud ?? '', letting_go: plan?.letting_go ?? '' }));
  const [boards, setBoards] = useState<{ id: string; title: string }[] | null>(null);
  useEffect(() => { let live = true; if (PREVIEW) { setBoards([]); return; } loadBoards(supabase()).then((list) => { if (live) setBoards(list.map(({ id, title }) => ({ id, title }))); }).catch(() => { if (live) setBoards([]); }); return () => { live = false; }; }, []);
  const persist = (patch: Parameters<typeof Atlas.updatePlan>[1]) => void Atlas.updatePlan(year, patch);
  const clean = (list: string[]) => list.map((f) => f.trim().slice(0, 60)).filter(Boolean);
  return (
    <View style={{ gap: 16, alignItems: 'center' }}>
      <Text variant="eyebrow" tone="muted">Movement III · Declare</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 40, color: theme.c.text, textAlign: 'center' }}>The Year in Your Own Words</Text>
      <Lede center>The character of {year}, in a few words that are entirely yours.</Lede>
      <View style={{ width: '100%', gap: 8, alignItems: 'center', paddingHorizontal: 14, paddingTop: 16, paddingBottom: 12, borderRadius: 26, borderWidth: 1, borderColor: mixColor(GOLD, 0.4, theme.c.border), backgroundColor: mixColor(GOLD, 0.06) }}>
        <Text variant="eyebrow" style={{ color: mixColor(GOLD, 0.8, theme.c.text) }}>My word or mantra for {year}</Text>
        <TextInput accessibilityLabel={`My word or mantra for ${year}`} maxLength={500} value={mantra} onChangeText={setMantra} onBlur={() => { if (mantra !== (plan?.theme ?? '')) persist({ theme: mantra }); }} placeholder="Courage. Say yes. Softly, steadily." placeholderTextColor={theme.c.muted}
          style={{ width: '100%', minHeight: 54, textAlign: 'center', fontFamily: fonts.editorialItalic, fontSize: 24, color: theme.c.text, borderBottomWidth: 2, borderStyle: 'dashed', borderBottomColor: mixColor(GOLD, 0.45) }} />
      </View>
      <Text variant="eyebrow" style={{ color: mixColor(GOLD, 0.8, theme.c.text) }}>Three feelings I want more of</Text>
      <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
        {feelings.map((f, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
            <View style={{ transform: f.trim() ? [{ scale: 1.08 }, { rotate: '8deg' }] : [] }}><RitualStar size={40} fill={mixColor(theme.c.text, 0.2)} gold={!!f.trim()} glow={!!f.trim()} /></View>
            <TextInput accessibilityLabel={`Feeling ${i + 1}`} maxLength={60} value={f} placeholder={['wonder', 'courage', 'peace'][i]} placeholderTextColor={theme.c.muted} onChangeText={(v) => setFeelings((list) => list.map((x, j) => (j === i ? v : x)))}
              onBlur={() => { const next = clean(feelings); if (next.join('|') !== (plan?.feelings ?? []).join('|')) persist({ feelings: next }); }}
              style={{ width: '100%', textAlign: 'center', fontFamily: fonts.editorialItalic, fontSize: 17, color: theme.c.text, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: theme.c.border }} />
          </View>
        ))}
      </View>
      {letters.map((l) => (
        <View key={l.key} style={{ width: '100%', gap: 10, padding: 14, borderRadius: 22, borderWidth: 1, borderColor: theme.c.border, borderTopColor: theme.c.edge, backgroundColor: mixColor(theme.c.surface, 0.85) }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}><IconTile name={l.glyph} tone={l.tone} size={34} /><Text style={{ flex: 1, fontFamily: fonts.editorial, fontSize: 17, lineHeight: 22, color: theme.c.text }}>{l.question(year)}</Text></View>
          <Field rows={3} max={l.max} value={words[l.key]} placeholder={l.hint} label={l.question(year)} onChange={(v) => setWords((w) => ({ ...w, [l.key]: v }))} onBlur={() => { if (words[l.key] !== (plan?.[l.key] ?? '')) persist({ [l.key]: words[l.key] }); }} />
        </View>
      ))}
      <View style={{ width: '100%', gap: 8 }}>
        <Text variant="eyebrow" style={{ color: mixColor(GOLD, 0.8, theme.c.text) }}>A vision board for {year} <Text variant="meta" tone="muted" style={{ textTransform: 'none' }}>optional</Text></Text>
        {boards === null ? <Text variant="meta" tone="muted">Looking for your boards…</Text> : !boards.length && !plan?.vision_board_name ? <Text variant="meta" tone="muted">No vision boards yet. You can make one in Envision → Vision Boards and link it here any time.</Text> : (
          <View accessibilityRole="radiogroup" style={{ gap: 6 }}>
            {boards.map((b) => { const on = plan?.vision_board_id === b.id; return (
              <Pressable key={b.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => persist(on ? { vision_board_id: null, vision_board_name: null } : { vision_board_id: b.id, vision_board_name: b.title.slice(0, 120) })}
                style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 9, borderRadius: 14, borderWidth: on ? 1.5 : 1, borderColor: on ? GOLD : theme.c.border, backgroundColor: on ? mixColor(GOLD, 0.12) : 'transparent' }}>
                <IconTile name="envision" tone={6} size={28} /><Text variant="body" style={{ flex: 1 }}>{b.title}</Text>
              </Pressable>
            ); })}
            {plan?.vision_board_name && !plan.vision_board_id ? <Text variant="meta" tone="muted">{plan.vision_board_name} is no longer available.</Text> : null}
          </View>
        )}
      </View>
    </View>
  );
}

/** The reveal: points of light, threads between them, then the year and its words. */
function RitualReveal({ year, stars, mantra, feelings, onDone }: { year: number; stars: StarState[]; mantra: string; feelings: string[]; onDone: () => void }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const lit = stars.filter((x) => x.count);
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 10, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: 16 }}>
      <AtlasConstellation stars={stars} labelled width={width - 32} />
      <Text variant="eyebrow" tone="muted">Your Level 10 Life</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: 72, lineHeight: 76, color: theme.c.text, fontVariant: ['lining-nums'] }}>{year}</Text>
      {mantra ? <Lede center>“{mantra}”</Lede> : null}
      {feelings.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>{feelings.map((f) => (
        <CssGradient key={f} css={`linear-gradient(110deg, ${theme.c.primary}, ${theme.c.secondary}, ${theme.c.pop})`} radius={999}><View style={{ margin: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 3, backgroundColor: theme.c.surfaceRaised }}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 14, color: theme.c.text }}>{f}</Text></View></CssGradient>
      ))}</View> : null}
      <Text variant="body" tone="muted" center>{lit.length ? `${stars.reduce((n, x) => n + x.count, 0)} aspirations across ${lit.length} Life Areas. Here’s to the year ahead.` : 'A year with room for anything. Here’s to it.'}</Text>
      <Button label="Enter my Atlas" onPress={onDone} />
      <Text variant="meta" style={{ color: theme.c.link, marginTop: 6 }} onPress={onDone}>Skip</Text>
    </ScrollView>
  );
}
