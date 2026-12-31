import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { aspirationHref, growthHref } from '@/lib/envision';
import { intentionDetail, intentionHeadline, pageHasContent } from '@/lib/intentions/model';
import { intentionName, intentionTitle, type IntentionRange } from '@/lib/intentions/periods';
import { repeatWhere, yearInsights, type Insights, type Line, type Quote, type Repeat, type Source } from '@/lib/life-atlas/insights';
import { yearInMotion } from '@/lib/life-atlas/overview';
import { homeYear, storyChapters, storyCounts, storyKind, type StoryItem, type StoryKind, type StorySources } from '@/lib/life-atlas/story';
import { reviewExcerpt, reviewHasWords } from '@/lib/reflections/model';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { mixColor } from '@native/components/MusePrimitives';
import { SkyColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { GrowthHeading, PeriodNav, useGrowthInks, usePeriod } from '@native/features/planner/pages/growth';
import { go } from '@native/features/envision/compass/stories/parts';
import { useAtlasYear } from './useAtlasYear';
import { Themes } from './Themes';
import { YearRatings } from './YearRatings';

export const Quiet = ({ children }: { children: React.ReactNode }) => { const { theme } = useTheme(); return <Text style={{ fontSize: 14.5, lineHeight: 21.5, color: theme.c.muted }}>{children}</Text>; };
export function Alert({ message, onRetry }: { message: string; onRetry: () => void }) { const { theme } = useTheme(); return <Text accessibilityRole="alert" style={{ fontSize: 14.5, lineHeight: 21.5, color: theme.c.text }}>{message} <Text accessibilityRole="button" onPress={onRetry} style={{ color: theme.c.link ?? theme.c.primary, textDecorationLine: 'underline' }}>Try again</Text></Text>; }

/** One line of the story. The whole line opens the record it came from. `short`: a small card, as Overview's look back shows it. */
export function StoryLine({ item: i, short }: { item: StoryItem; short?: boolean }) {
  const { c, line, pop } = useGrowthInks(), k = storyKind(i.kind), lines = short ? 2 : undefined, notes = short ? i.notes?.slice(0, 1) : i.notes;
  return <Pressable accessibilityRole="link" onPress={() => { tap(); go(i.href); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 11, ...(short ? { paddingHorizontal: 13, borderRadius: 18, borderWidth: 1, borderColor: line, backgroundColor: mixColor(pop, 0.06, c.background) } : { paddingHorizontal: 2 }), opacity: pressed ? 0.75 : 1 })}>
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

type Go = (href: string) => () => void;
const open: Go = (href) => () => { tap(); go(href); };
const Down = ({ color, on }: { color: string; on?: boolean }) => <View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}><Icon name="chevron" size={15} color={color} /></View>;

/** What you meant beside what happened, for the period itself: your own words from both pages, or a way to write them. */
function Pair({ range, src, today }: { range: IntentionRange; src: StorySources; today: string }) {
  const { c, line } = useGrowthInks(), page = src.pages.find((p) => p.period === range.period && p.start === range.start && pageHasContent(p.sections)), review = src.reviews.find((r) => r.period === range.period && r.start === range.start && reviewHasWords(r)), ahead = range.start > today;
  const half = (kicker: string, words: [string, string] | null, empty: string, plus: boolean, href: string, second?: boolean) => <Pressable accessibilityRole="link" onPress={open(href)} style={({ pressed }) => ({ flex: 1, gap: 5, paddingVertical: 4, paddingRight: second ? 0 : 13, paddingLeft: second ? 13 : 0, opacity: pressed ? 0.7 : 1, borderLeftWidth: second ? 1 : 0, borderColor: line })}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.muted }}>{kicker}</Text>
    {words ? <><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 18.5, lineHeight: 23.5, color: c.text }}>{words[0]}</Text>{words[1] ? <Text style={{ fontSize: 14, lineHeight: 20, color: c.muted }}>{words[1]}</Text> : null}</>
      : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Text style={{ flexShrink: 1, fontFamily: fonts.uiSemibold, fontSize: 14.5, lineHeight: 19, color: c.muted }}>{empty}</Text>{plus ? <Icon name="plus" size={15} color={c.muted} /> : null}</View>}
  </Pressable>;
  return <View style={{ flexDirection: 'row' }}>
    {half('What you intended', page ? [intentionHeadline(page.sections, 140), intentionDetail(page.sections, 180)] : null, ahead ? `Set an intention for ${intentionName(range)}` : 'No intention was set', true, growthHref('intentions', range.period, range.start, page ? 'open' : 'new'))}
    {half('How it turned out', review ? [review.title.trim() || reviewExcerpt(review.modules, 140), review.title.trim() ? reviewExcerpt(review.modules, 180) : ''] : null, ahead ? 'Still to come' : `Reflect on ${intentionName(range)}`, !ahead, growthHref('reflections', range.period, range.start, review ? 'open' : 'new'), true)}
  </View>;
}

/** The year in a few sentences, each one leading to the records behind it. */
export function YearLines({ lines, onLine, most = 5, size = 18.5 }: { lines: Line[]; onLine: (id: Line['id']) => void; most?: number; size?: number }) {
  const { c } = useGrowthInks();
  return <View style={{ gap: 9 }}>{lines.slice(0, most).map((l) => <Pressable key={l.id} accessibilityRole="link" hitSlop={{ top: 4, bottom: 4 }} onPress={() => { tap(); onLine(l.id); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.7 : 1 })}><Text style={{ flex: 1, fontFamily: fonts.reading, fontSize: size, lineHeight: size * 1.42, color: c.text }}>{l.text}</Text><View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={14} color={c.muted} /></View></Pressable>)}</View>;
}

/**
 * Your Year in Motion, or in Review once a year is over (web: overview/Story.tsx, its phone values): what a month, quarter
 * or year adds up to, from the records other sections own. Plain counting and dates; only Themes uses AI, on a tap. Every line opens its source.
 */
type StoryProps = { date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null; /** Opens at one part, when a sentence on Overview was tapped. */ spot?: string | null; onSpot?: (y: number) => void };
export function Story(p: StoryProps) { return <SkyColors><Pages {...p} /></SkyColors>; }
function Pages({ date, today, onDate, requestedPeriod, spot, onSpot }: StoryProps) {
  const s = usePeriod({ storageKey: 'muse.year.period', fallback: 'year', date, today, onDate, requestedPeriod }), range = s.range, { period, start, end } = range, year = homeYear(period, start);
  const a = useAtlasYear(year, today), areas = a.atlas.areas, priorities = a.atlas.priorities, name = intentionTitle(range), top = useRef(0), spots = useRef<Partial<Record<Line['id'], number>>>({}), wanted = useRef(spot || null);
  useEffect(() => { if (spot) wanted.current = spot; }, [spot]);
  const found = useMemo(() => (a.story ? yearInsights(a.story, { period, start, end }, { today, areas, aspirations: yearInMotion(a.aspirations, priorities, year, a.progressOf).aspirations, progressOf: a.progressOf }) : null), [a.story, a.aspirations, a.progressOf, areas, priorities, period, start, end, year, today]);
  const place = (id: Line['id'], y: number) => { spots.current[id] = y; if (wanted.current === id) { wanted.current = null; setTimeout(() => onSpot?.(top.current + (spots.current[id] ?? y)), 60); } };
  return <View onLayout={(e) => { top.current = e.nativeEvent.layout.y; }} style={{ gap: 20 }}>
    <PeriodNav state={s} today={today} label="Year" />
    {a.error ? <Alert message={a.error} onRetry={a.retry} /> : null}
    {!a.loaded || !a.story || !found ? (a.error ? null : <Quiet>Gathering {name}…</Quiet>) : <Body key={`${period}${start}`} found={found} range={range} src={a.story} areas={areas} today={today} name={name} onPlace={place} onLine={(id) => { const y = spots.current[id]; if (y !== undefined) onSpot?.(top.current + y); }} />}
  </View>;
}

function Body({ found: f, range, src, areas, today, name, onPlace, onLine }: { found: Insights; range: IntentionRange; src: StorySources; areas: ReturnType<typeof useAtlasYear>['atlas']['areas']; today: string; name: string; onPlace: (id: Line['id'], y: number) => void; onLine: (id: Line['id']) => void }) {
  const { c } = useGrowthInks(), live = range.end >= today, empty = !f.story.length && !f.ratings.length, at = (id: Line['id']) => (y: number) => onPlace(id, y);
  return <>
    {f.lines.length ? <YearLines lines={f.lines} onLine={onLine} /> : null}
    {empty ? <Quiet>{range.start > today ? `${name} hasn’t been written yet.` : `Nothing was saved in ${name}. Intentions, reflections, ratings, finished milestones and lived experiences gather here on their own.`}</Quiet> : null}
    <Part title={live ? 'What you’re focusing on' : 'What you focused on'} onY={at('focus')}><Pair range={range} src={src} today={today} />{f.focus.length ? <Focus f={f} /> : null}</Part>
    {f.repeats.length ? <Part title="What keeps coming up" note="Counted when you use the same words or link the same record. Similar ideas in different words aren’t matched."><More noun="repeats" most={6} items={f.repeats.map((r) => <RepeatRow key={r.key} r={r} dots={range.period === 'year' || range.period === 'quarter'} />)} /></Part> : null}
    <Themes range={range} src={src} name={name} />
    {f.ratings.length && f.areas.length ? <Part title={live ? 'How life is feeling' : 'How life felt'} onY={at('areas')}><YearRatings insights={f} range={range} ratings={src.ratings} areas={areas} today={today} /></Part>
      : !empty && range.start <= today ? <Part title="How life felt" onY={at('areas')}><Text style={{ fontSize: 14.5, lineHeight: 21.5, color: c.muted }}>No Life Areas were rated in {name}. <Text accessibilityRole="link" onPress={open(growthHref('reflections', range.period === 'quarter' ? 'week' : range.period, range.period === 'quarter' ? today : range.start, 'new'))} style={{ color: c.link ?? c.primary, textDecorationLine: 'underline' }}>Rate them in a reflection</Text> and their lines are drawn here.</Text></Part> : null}
    {f.done.length ? <Part title="Finished and lived" onY={at('done')}><More noun="moments" most={5} items={f.done.map((i) => <StoryLine key={i.id} item={i} />)} /></Part> : null}
    {f.toward.length ? <Part title={live ? 'Still working toward' : 'Still open'} onY={at('toward')}><More noun="aspirations" most={5} items={f.toward.map((t) => <Toward key={t.aspiration.id} t={t} />)} /></Part> : null}
    {f.learned.length + f.wins.length ? <Part title="What you learned" onY={at('learned')}><Quotes list={f.learned.length ? f.learned : f.wins} />{f.learned.length && f.wins.length ? <><Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: 14.7, color: c.text }}>Wins you named</Text><Quotes list={f.wins} most={3} /></> : null}</Part> : null}
    {f.carried.length ? <Part title="Carried forward"><More noun="lines" most={4} items={f.carried.map((x) => <View key={x.id} style={{ gap: 6, paddingVertical: 11 }}><QuoteLine q={x} />{x.next ? <Pressable accessibilityRole="link" onPress={open(x.next.href)} style={{ flexDirection: 'row', gap: 8, minHeight: 32 }}><Icon name="arrow" size={13} color={c.muted} /><Text style={{ flex: 1, fontSize: 13.7, lineHeight: 19, color: c.muted }}>{x.kept ? 'Named again in' : 'What came next:'} {x.next.when}{x.kept ? null : <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.7, color: c.text }}>{'\n'}{x.next.text}</Text>}</Text></Pressable> : null}</View>)} /></Part> : null}
    {f.story.length ? <Part title={`Everything from ${name}`}><Timeline items={f.story} range={range} name={name} /></Part> : null}
  </>;
}

function Part({ title, note, onY, children }: { title: string; note?: string; onY?: (y: number) => void; children: React.ReactNode }) {
  const { c, line } = useGrowthInks();
  return <View onLayout={onY ? (e) => onY(e.nativeEvent.layout.y) : undefined} style={{ gap: 12, paddingTop: 18, borderTopWidth: 1, borderColor: line }}><Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontSize: 23, lineHeight: 28, color: c.text }}>{title}</Text>{note ? <Text style={{ marginTop: -5, fontSize: 13.4, lineHeight: 19, color: c.muted }}>{note}</Text> : null}{children}</View>;
}
/** A list that opens short, its rows parted by hairlines. */
function More({ items, most, noun }: { items: React.ReactNode[]; most: number; noun: string }) {
  const { c, line } = useGrowthInks(), [all, setAll] = useState(false);
  return <View>{(all ? items : items.slice(0, most)).map((x, i) => <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderColor: line }}>{x}</View>)}{items.length > most ? <Text accessibilityRole="button" onPress={() => { tap(); setAll(!all); }} style={{ alignSelf: 'flex-start', paddingVertical: 11, fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.link ?? c.primary }}>{all ? 'Show fewer' : `Show all ${items.length} ${noun}`}</Text> : null}</View>;
}
function QuoteLine({ q }: { q: Quote }) {
  const { c } = useGrowthInks();
  return <Pressable accessibilityRole="link" onPress={open(q.from.href)} style={({ pressed }) => ({ gap: 3, opacity: pressed ? 0.7 : 1 })}><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, lineHeight: 24.5, color: c.text }}>“{q.text}”</Text><Text style={{ fontSize: 12.8, color: c.muted }}>{q.from.when}</Text></Pressable>;
}
const Quotes = ({ list, most = 4 }: { list: Quote[]; most?: number }) => <More noun="lines" most={most} items={list.map((q) => <View key={q.id} style={{ paddingVertical: 11 }}><QuoteLine q={q} /></View>)} />;
function Toward({ t }: { t: Insights['toward'][number] }) {
  const { c, pop } = useGrowthInks();
  return <Pressable accessibilityRole="link" onPress={open(aspirationHref(t.aspiration.id))} style={({ pressed }) => ({ gap: 6, paddingVertical: 12, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ flexDirection: 'row', gap: 12 }}><Text style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: 15.5, lineHeight: 20.5, color: c.text }}>{t.aspiration.title}</Text>{t.percent !== null ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, color: c.text, fontVariant: ['tabular-nums'] }}>{Math.round(t.percent)}%</Text> : null}</View>
    {t.percent !== null ? <View style={{ height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.14, c.background) }}><View style={{ width: `${t.percent}%`, height: 7, borderRadius: 4, backgroundColor: pop }} /></View> : null}
    <Text style={{ fontSize: 13.4, lineHeight: 18.5, color: c.muted }}>{t.next ? `Next: ${t.next}${t.left > 1 ? ` · ${t.left} milestones to go` : ''}` : 'No open milestones'}</Text></Pressable>;
}

const Plain = ({ s }: { s: Source }) => { const { c } = useGrowthInks(); return <Text accessibilityRole="link" onPress={open(s.href)} style={{ paddingVertical: 3, fontFamily: fonts.uiSemibold, fontSize: 15.2, lineHeight: 21, color: c.text }}>{s.text}</Text>; };
/** How the focus moved: each month (or week) in its own words. A month with only weekly intentions shows those. */
function Focus({ f }: { f: Insights }) {
  const { c, line } = useGrowthInks(), [shown, setShown] = useState<string | null>(null);
  return <View>{f.focus.map((x, i) => { const on = shown === x.key, last = x.weeks[x.weeks.length - 1]; return <View key={x.key} style={{ gap: 2, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: line }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.4, color: c.muted }}>{x.label}</Text>
    {x.own ? <Plain s={x.own} /> : x.weeks.length === 1 ? <Plain s={x.weeks[0]!} /> : last ? <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => { tap(); setShown(on ? null : x.key); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 }}><View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15.2, lineHeight: 21, color: c.text }}>{last.text}</Text><Text style={{ fontSize: 13.1, lineHeight: 18, color: c.muted }}>{x.weeks.length} weekly intentions</Text></View><Down color={c.muted} on={on} /></Pressable>
      {on ? <View style={{ gap: 7, marginTop: 4, paddingLeft: 14, borderLeftWidth: 2, borderColor: line }}>{x.weeks.map((w) => <View key={w.id}><Text style={{ fontSize: 13.1, color: c.muted }}>{w.when.replace(/, \d{4}$/, '')}</Text><Plain s={w} /></View>)}</View> : null}</>
      : <Text style={{ fontSize: 14.7, lineHeight: 21, color: c.muted }}>No intention set</Text>}
    {x.felt ? <Pressable accessibilityRole="link" onPress={open(x.felt.href)} style={{ paddingVertical: 4 }}><Text style={{ fontSize: 14.7, lineHeight: 21, color: c.text }}><Text style={{ fontSize: 13.1, color: c.muted }}>Looking back  </Text>{x.felt.text}</Text></Pressable> : null}
  </View>; })}</View>;
}
function RepeatRow({ r, dots }: { r: Repeat; dots: boolean }) {
  const { c, line, pop } = useGrowthInks(), [on, setOn] = useState(false);
  return <View><Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${r.label}. ${r.times} times, ${repeatWhere(r)}`} onPress={() => { tap(); setOn(!on); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 }}>
    <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15.5, lineHeight: 20, color: c.text }}>{r.label}</Text><Text style={{ fontSize: 13.1, lineHeight: 18, color: c.muted }}>{r.times} times · {repeatWhere(r)}</Text></View>
    {dots && r.months.length ? <View style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: 12 }, (_, k) => <View key={k} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: r.months.includes(k + 1) ? pop : mixColor(c.text, 0.16, c.background) }} />)}</View> : null}<Down color={c.muted} on={on} /></Pressable>
    {on ? <View style={{ marginBottom: 10, paddingLeft: 14, borderLeftWidth: 2, borderColor: line }}>{r.sources.map((s) => <Pressable key={s.id} accessibilityRole="link" onPress={open(s.href)} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', gap: 1, paddingVertical: 5, opacity: pressed ? 0.7 : 1 })}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.text }}>{s.when}</Text><Text style={{ fontSize: 13.1, lineHeight: 18, color: c.muted }}>{s.text}</Text></Pressable>)}</View> : null}</View>;
}
function Timeline({ items, range, name }: { items: StoryItem[]; range: IntentionRange; name: string }) {
  const { c, line } = useGrowthInks(), [only, setOnly] = useState<StoryKind | null>(null), [all, setAll] = useState(false), counts = storyCounts(items), picked = items.filter((i) => !only || i.kind === only), shown = all ? picked : picked.slice(0, 8);
  return <View style={{ gap: 14 }}>
    {counts.length > 1 ? <Counts counts={counts} kind={only} name={name} onKind={setOnly} /> : null}
    {storyChapters(shown, range.period).map((x) => <View key={x.key} style={{ gap: 2 }}>{x.label ? <GrowthHeading size={19.5}>{x.label}</GrowthHeading> : null}{x.items.map((i, k) => <View key={i.id} style={{ borderTopWidth: k ? 1 : 0, borderColor: line }}><StoryLine item={i} /></View>)}</View>)}
    {picked.length > 8 ? <Text accessibilityRole="button" onPress={() => { tap(); setAll(!all); }} style={{ alignSelf: 'flex-start', paddingVertical: 8, fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.link ?? c.primary }}>{all ? 'Show fewer' : `Show all ${picked.length}`}</Text> : null}
  </View>;
}
function Counts({ counts, kind, name, onKind }: { counts: ReturnType<typeof storyCounts>; kind: StoryKind | null; name: string; onKind: (k: StoryKind | null) => void }) {
  const { theme } = useTheme(), c = theme.c;
  return <View accessibilityLabel={`What ${name} held`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{counts.map((x) => { const on = kind === x.id; return <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={{ top: 3, bottom: 3 }} onPress={() => { tap(); onKind(on ? null : x.id); }} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: on ? mixColor(c.primary, 0.24, c.background) : mixColor(c.primary, 0.06, c.background) }}>
    <Text style={{ fontFamily: fonts.uiMedium, fontSize: 13.4, color: on ? c.text : c.muted }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 13.4, color: c.text }}>{x.count}</Text> {x.count === 1 ? x.one : x.many}</Text></Pressable>; })}</View>;
}
