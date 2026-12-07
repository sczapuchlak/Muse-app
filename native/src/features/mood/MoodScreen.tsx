import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import { emotionalRecords } from '@/lib/data/daily-store';
import { emptyCheckIn, type MoodPeriod, type MoodPatch } from '@/lib/mood';
import { emotionCatalog } from '@/lib/emotions';
import { quadrantKeys, quadrantEmoji, selectFeeling, deselectFeeling, recordedFeelings } from '@/lib/feelings';
import type { EmotionQuadrant } from '@/lib/models';
import { shiftDate } from '@/lib/dates';
import { dailyTextDisplay } from '@/lib/data/daily-projections';
import { Screen, Section, DateStepper } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Chip, Field, IconButton, Segmented } from '@native/components/Controls';
import { ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { stores } from '@native/data/stores';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { useDay, useSelectedDate, relativeDay, shortDate } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { radius } from '@native/theme/tokens';

const quadrantName: Record<EmotionQuadrant, string> = { yellow: 'Bright', red: 'Charged', blue: 'Low', green: 'Calm' };

/**
 * Mood: morning and evening check-ins, influences, reflection, and the day's pulse (energy, stress, overall) and
 * Day in Three. Everything goes through the web's DailyStore lanes, so check-ins match Muse Web exactly.
 */
export function MoodScreen() {
  const profile = useProfile();
  const sel = useSelectedDate();
  const daily = useDay(sel.date);
  const store = daily.store;
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [period, setPeriod] = useState<MoodPeriod>(() => store.period(sel.date));
  const [quadrant, setQuadrant] = useState<EmotionQuadrant>('yellow');
  const [reflection, setReflection] = useState<string | null>(null);
  const [newInfluence, setNewInfluence] = useState('');
  const { theme } = useTheme();
  useEffect(() => { void store.loadInfluences(); void store.loadRange(shiftDate(sel.today, -13), sel.today); }, [store, sel.today]);
  useEffect(() => { setPeriod(store.period(sel.date)); setReflection(null); }, [sel.date, store]);
  const records = useMemo(() => emotionalRecords(snapshot.days), [snapshot.days]);
  const record = records.find((r) => r.date === sel.date && r.period === period) ?? { ...emptyCheckIn(sel.date, period), timeZone: profile.timeZone };
  const status = daily.status;
  const ready = !!status?.loaded && !status.error;
  const edit = (patch: MoodPatch) => store.edit(sel.date, { kind: period, patch });
  const chosen = recordedFeelings(record, emotionCatalog);
  const influences = snapshot.influences.filter((i) => !i.archived);
  const qColor: Record<EmotionQuadrant, string> = { red: theme.c.moodRed, yellow: theme.c.moodYellow, blue: theme.c.moodBlue, green: theme.c.moodGreen };
  const rec = daily.day.record;
  const recent = records.filter((r) => r.date < sel.date || (r.date === sel.date && r.period !== period)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return (
    <Screen title="Wellness" back actions={<SaveStatus view={status ?? {}} />}
      toolbar={<View style={{ gap: 6 }}>
        <ModuleTabs tabs={moduleTabs.wellness} current="mood" />
        <DateStepper label={relativeDay(sel.date, sel.today)} isToday={sel.isToday} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday} />
        <Segmented value={period} onChange={setPeriod} options={[{ value: 'morning', label: 'Morning' }, { value: 'evening', label: 'Evening' }]} />
      </View>}>
      {!status?.loaded && !status?.error ? <Loading /> : null}
      {status?.error ? <ErrorState message={status.error} onRetry={() => store.retry(sel.date)} onDiscard={status.conflict ? () => void store.discard(sel.date) : undefined} /> : null}
      <Card>
        <Section title="How are you feeling?" detail={chosen.length ? chosen.map((e) => `${e.emoji ?? ''} ${e.name}`).join(' · ') : 'Choose any that fit'}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {quadrantKeys.map((q) => (
              <Pressable key={q} accessibilityRole="tab" accessibilityState={{ selected: q === quadrant }} onPress={() => setQuadrant(q)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: radius.md, borderWidth: q === quadrant ? 2 : 1, borderColor: q === quadrant ? qColor[q] : withAlpha(qColor[q], 0.35), backgroundColor: withAlpha(qColor[q], q === quadrant ? 0.16 : 0.06) }}>
                <Text variant="heading">{quadrantEmoji[q]}</Text>
                <Text variant="meta" color={qColor[q]}>{quadrantName[q]}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {emotionCatalog.filter((e) => e.quadrant === quadrant).map((e) => {
              const on = record.emotionIds.includes(e.id);
              return <Chip key={e.id} label={`${e.emoji ?? ''} ${e.name}`} selected={on} onPress={() => { if (!ready) return; edit(on ? deselectFeeling(record, e.id) : selectFeeling(record, e, e.quadrant, emotionCatalog)); }} />;
            })}
          </View>
        </Section>
      </Card>
      <Card>
        <Section title="What’s shaping it?" detail="Up to three">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {influences.map((i) => {
              const on = record.causeTagIds.includes(i.id);
              return <Chip key={i.id} label={i.name} selected={on} onPress={() => { if (!ready) return; if (on) edit({ causeTagIds: record.causeTagIds.filter((x) => x !== i.id) }); else if (record.causeTagIds.length < 3) edit({ causeTagIds: [...record.causeTagIds, i.id] }); }} />;
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Field placeholder="New influence" value={newInfluence} onChangeText={setNewInfluence} maxLength={50} /></View>
            <IconButton icon="plus" filled label="Add influence" onPress={() => { const name = newInfluence.trim(); if (!name) return; void store.createInfluence(name).then(() => setNewInfluence('')).catch(() => undefined); }} />
          </View>
        </Section>
      </Card>
      <Card>
        <Section title="Reflection">
          <Field multiline placeholder="Anything you want to remember about this…" editable={ready} value={dailyTextDisplay(record.reflection, reflection)}
            onChangeText={(t) => { setReflection(t); edit({ reflection: t }); }} onBlur={() => setReflection(null)} maxLength={20000} />
        </Section>
      </Card>
      <Card>
        <Section title="The day’s pulse">
          {(['energy', 'stress', 'overall_day'] as const).map((k, i) => (
            <View key={k} style={{ gap: 4 }}>
              {i ? <Divider /> : null}
              <Text variant="label" tone="muted">{k === 'overall_day' ? 'Overall day' : k === 'energy' ? 'Energy' : 'Stress'}</Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {Array.from({ length: 10 }, (_, n) => n + 1).map((n) => {
                  const on = rec?.[k] === n;
                  return <Pressable key={n} accessibilityLabel={`${k} ${n}`} accessibilityState={{ selected: on }} onPress={() => ready && daily.patch({ [k]: on ? null : n })}
                    style={{ flex: 1, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? theme.c.cardIcon2 : withAlpha(theme.c.cardMuted, 0.1) }}>
                    <Text variant="meta" color={on ? '#fff' : theme.c.cardInk}>{n}</Text>
                  </Pressable>;
                })}
              </View>
            </View>
          ))}
        </Section>
      </Card>
      <Card>
        <Section title="Day in three" detail="Three emoji for the day">
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={{ flex: 1 }}>
                <Field value={rec?.day_in_three?.[i] ?? ''} editable={ready} style={{ textAlign: 'center', fontSize: 24, minHeight: 50 }} accessibilityLabel={`Emoji ${i + 1}`}
                  onChangeText={(t) => {
                    const one = Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' } as never).segment(t) as unknown as { segment: string }[]).map((x) => x.segment).pop() ?? '';
                    const next = [...(rec?.day_in_three ?? [])]; if (one) next[i] = one; else next.splice(i, 1);
                    daily.patch({ day_in_three: next.filter(Boolean).slice(0, 3) });
                  }} />
              </View>
            ))}
          </View>
        </Section>
      </Card>
      {recent.length ? (
        <Section title="Lately">
          <Card pad={10}>
            {recent.map((r, i) => <View key={`${r.date}-${r.period}`}>{i ? <Divider /> : null}<View style={{ paddingVertical: 8 }}><Text variant="label">{shortDate(r.date)} · {r.period === 'morning' ? 'Morning' : 'Evening'}</Text><Text variant="meta" tone="muted" numberOfLines={2}>{recordedFeelings(r, emotionCatalog).map((e) => `${e.emoji ?? ''} ${e.name}`).join(' · ') || r.reflection || '—'}</Text></View></View>)}
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}
