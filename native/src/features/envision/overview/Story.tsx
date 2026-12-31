import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { growthHref } from '@/lib/envision';
import { intentionDetail, intentionHeadline, pageHasContent } from '@/lib/intentions/model';
import { intentionName, intentionTitle, type IntentionRange } from '@/lib/intentions/periods';
import { buildStory, homeYear, storyChapters, storyCounts, storyKind, type StoryItem, type StoryKind, type StorySources } from '@/lib/life-atlas/story';
import { reviewExcerpt, reviewHasWords } from '@/lib/reflections/model';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { mixColor } from '@native/components/MusePrimitives';
import { SkyColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { EdgeCard, GrowthHeading, PeriodNav, useGrowthInks, usePeriod } from '@native/features/planner/pages/growth';
import { go } from '@native/features/envision/compass/stories/parts';
import { useAtlasYear } from './useAtlasYear';

export const Quiet = ({ children }: { children: React.ReactNode }) => { const { theme } = useTheme(); return <Text style={{ fontSize: 14.5, lineHeight: 21.5, color: theme.c.muted }}>{children}</Text>; };
export function Alert({ message, onRetry }: { message: string; onRetry: () => void }) { const { theme } = useTheme(); return <Text accessibilityRole="alert" style={{ fontSize: 14.5, lineHeight: 21.5, color: theme.c.text }}>{message} <Text accessibilityRole="button" onPress={onRetry} style={{ color: theme.c.link ?? theme.c.primary, textDecorationLine: 'underline' }}>Try again</Text></Text>; }

/** One line of the story. The whole line opens the record it came from. `short`: as Overview's look back shows it. */
export function StoryLine({ item: i, short }: { item: StoryItem; short?: boolean }) {
  const { c, line, pop } = useGrowthInks(), k = storyKind(i.kind), lines = short ? 2 : undefined, notes = short ? i.notes?.slice(0, 1) : i.notes;
  return <Pressable accessibilityRole="link" onPress={() => { tap(); go(i.href); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 18, borderWidth: 1, borderColor: line, backgroundColor: mixColor(pop, 0.06, c.background), opacity: pressed ? 0.75 : 1 })}>
    <IconTile name={k.glyph as 'heart'} tone={k.tone as MuseTone} size={28} />
    <View style={{ flex: 1, gap: 3 }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.3, lineHeight: 16, color: c.muted }}>{k.one.replace(/^./, (x) => x.toUpperCase())} · {i.when}</Text>
      <Text numberOfLines={lines} style={{ fontFamily: fonts.uiSemibold, fontSize: 15.5, lineHeight: 20.5, color: c.text }}>{i.title}</Text>
      {i.text ? <Text numberOfLines={lines} style={{ fontFamily: fonts.editorialItalic, fontSize: 15.4, lineHeight: 22, color: c.muted }}>“{i.text}”</Text> : null}
      {notes?.map((n) => <View key={n.label} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ width: 70, fontSize: 14, lineHeight: 19.5, color: c.muted }}>{n.label}</Text><Text numberOfLines={lines} style={{ flex: 1, fontSize: 14, lineHeight: 19.5, color: c.text }}>{n.text}</Text></View>)}
      {i.meta ? <Text style={{ fontSize: 12.8, lineHeight: 17, color: c.muted }}>{i.meta}</Text> : null}
    </View>
    <View style={{ alignSelf: 'center', transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={16} color={c.muted} /></View>
  </Pressable>;
}

/** What you meant beside what happened, for the period itself: your own words from both pages, or a way to write them. */
function PeriodPair({ range, src, today }: { range: IntentionRange; src: StorySources; today: string }) {
  const { c } = useGrowthInks(), page = src.pages.find((p) => p.period === range.period && p.start === range.start && pageHasContent(p.sections)), review = src.reviews.find((r) => r.period === range.period && r.start === range.start && reviewHasWords(r)), ahead = range.start > today;
  const half = (kicker: string, words: [string, string] | null, empty: string, plus: boolean, href: string, second?: boolean) => <Pressable accessibilityRole="link" onPress={() => { tap(); go(href); }} style={({ pressed }) => ({ flex: 1, gap: 5, padding: 15, opacity: pressed ? 0.7 : 1, borderLeftWidth: second ? 1 : 0, borderColor: c.border })}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.muted }}>{kicker}</Text>
    {words ? <><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18.5, lineHeight: 23.5, color: c.text }}>{words[0]}</Text>{words[1] ? <Text style={{ fontSize: 14, lineHeight: 20, color: c.muted }}>{words[1]}</Text> : null}</>
      : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Text style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 14.5, lineHeight: 19, color: c.muted }}>{empty}</Text>{plus ? <Icon name="plus" size={15} color={c.muted} /> : null}</View>}
  </Pressable>;
  return <EdgeCard pad={0}><View style={{ flexDirection: 'row' }}>
    {half('What you intended', page ? [intentionHeadline(page.sections, 140), intentionDetail(page.sections, 180)] : null, ahead ? `Set an intention for ${intentionName(range)}` : 'No intention was set', true, growthHref('intentions', range.period, range.start, page ? 'open' : 'new'))}
    {half('How it turned out', review ? [review.title.trim() || reviewExcerpt(review.modules, 140), review.title.trim() ? reviewExcerpt(review.modules, 180) : ''] : null, ahead ? 'Still to come' : `Reflect on ${intentionName(range)}`, !ahead, growthHref('reflections', range.period, range.start, review ? 'open' : 'new'), true)}
  </View></EdgeCard>;
}

/** Your Story (web: overview/Story.tsx): a period read back from what you wrote and did, newest first. */
type StoryProps = { date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null };
export function Story(p: StoryProps) { return <SkyColors><Pages {...p} /></SkyColors>; }
function Pages({ date, today, onDate, requestedPeriod }: StoryProps) {
  const s = usePeriod({ storageKey: 'muse.story.period', fallback: 'month', date, today, onDate, requestedPeriod }), range = s.range;
  const a = useAtlasYear(homeYear(range.period, range.start), today), [only, setOnly] = useState<StoryKind | null>(null);
  const items = useMemo(() => (a.story ? buildStory(a.story, { period: range.period, start: range.start, end: range.end }) : []), [a.story, range.period, range.start, range.end]), counts = storyCounts(items), kind = counts.some((x) => x.id === only) ? only : null;
  // The period's own two pages lead, so they aren't repeated below.
  const own = new Set(items.filter((i) => i.href === growthHref('intentions', range.period, range.start, 'open') || i.href === growthHref('reflections', range.period, range.start, 'open')).map((i) => i.id));
  const chapters = storyChapters(items.filter((i) => (kind ? i.kind === kind : !own.has(i.id))), range.period), name = intentionTitle(range);
  return <View style={{ gap: 18 }}>
    <PeriodNav state={s} today={today} label="Story" />
    {a.error ? <SkyColors><Alert message={a.error} onRetry={a.retry} /></SkyColors> : null}
    {!a.loaded || !a.story ? (a.error ? null : <SkyColors><Quiet>Gathering {name}…</Quiet></SkyColors>) : <>
      <PeriodPair range={range} src={a.story} today={today} />
      {counts.length ? <SkyColors><Counts counts={counts} kind={kind} name={name} onKind={setOnly} /></SkyColors> : null}
      {chapters.length ? chapters.map((x) => <View key={x.key} style={{ gap: 10 }}>{x.label ? <SkyColors><GrowthHeading size={22}>{x.label}</GrowthHeading></SkyColors> : null}<View style={{ gap: 8 }}>{x.items.map((i) => <StoryLine key={i.id} item={i} />)}</View></View>)
        : <SkyColors><Quiet>{range.start > today ? `${name} hasn’t been written yet.` : items.length ? 'Finished milestones, lived experiences and shorter check-ins from this time will join these two.' : `Nothing was saved in ${name}. Intentions, reflections, finished milestones and lived experiences gather here on their own.`}</Quiet></SkyColors>}
    </>}
  </View>;
}
function Counts({ counts, kind, name, onKind }: { counts: ReturnType<typeof storyCounts>; kind: StoryKind | null; name: string; onKind: (k: StoryKind | null) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View accessibilityLabel={`What ${name} held`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{counts.map((x) => { const on = kind === x.id; return <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={{ top: 3, bottom: 3 }} onPress={() => { tap(); onKind(on ? null : x.id); }} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: on ? mixColor(c.primary, 0.24, c.background) : mixColor(c.primary, 0.06, c.background) }}>
    <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.4, color: on ? c.text : c.muted }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 13.4, color: c.text }}>{x.count}</Text> {x.count === 1 ? x.one : x.many}</Text></Pressable>; })}</View>;
}
