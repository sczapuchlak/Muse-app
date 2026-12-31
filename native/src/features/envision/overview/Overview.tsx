import React, { useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { growthHref, storyHref } from '@/lib/envision';
import { knownYears } from '@/lib/aspirations/atlas';
import { intentionHeadline, intentionTheme, pageHasContent } from '@/lib/intentions/model';
import { intentionName, intentionRange, intentionTitle, quarterOf, type IntentionPeriod } from '@/lib/intentions/periods';
import { boardsInYear, dreamsInYear, reviewsInYear, weekNearlyOver, yearInMotion } from '@/lib/life-atlas/overview';
import { yearInsights } from '@/lib/life-atlas/insights';
import { buildStory } from '@/lib/life-atlas/story';
import { level10Year, overallPoints } from '@/lib/reflections/level10';
import { reviewExcerpt, reviewHasWords } from '@/lib/reflections/model';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { ChoiceMenu, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { SkyColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import type { MuseTone } from '@native/theme/mark';
import { EdgeCard, GrowthHeading, MeltedArt, useGrowthInks } from '@native/features/planner/pages/growth';
import { go } from '@native/features/envision/compass/stories/parts';
import { Level10Insights } from '../atlas/Level10Insights';
import { useAtlas } from '../atlas/store';
import { useVisionBoards } from '../vision/store';
import { Alert, Quiet, StoryLine, YearLines } from './Story';
import { useAtlasYear } from './useAtlasYear';

// The year's banner: night, and the same sky by day on every light theme (web Overview.css, "Light themes").
const NIGHT = { art: require('../../../../../public/life-atlas/overview.webp') as number, ground: '#0d0613', title: '#ffb3d6', text: '#efe3f2', ink: '#fff', small: '#e6d7ea', tile: 'rgba(26,10,30,0.86)', tileLine: 'rgba(255,170,220,0.34)', year: 'rgba(18,6,22,0.82)', yearLine: 'rgba(255,180,225,0.5)', cta: 'linear-gradient(100deg, #ffd3e8, #ffd3e8)', ctaInk: '#2a0a24' };
const DAY: typeof NIGHT = { art: require('../../../../../public/life-atlas/overview-day.webp') as number, ground: '#fff3e6', title: '#8d1e6d', text: '#4a3656', ink: '#2a1838', small: '#57435f', tile: 'rgba(255,255,255,0.76)', tileLine: 'rgba(140,80,180,0.26)', year: 'rgba(255,255,255,0.84)', yearLine: 'rgba(122,60,160,0.38)', cta: 'linear-gradient(100deg, #b3176f, #7a35c9)', ctaInk: '#fff' };
const DAY_SKY = 'linear-gradient(100deg, #ffdcec, #ffe6cf 27%, #fff6c9 43%, #d9f6dd 58%, #cdecff 76%, #e4d8ff)';
const num = { fontVariant: ['tabular-nums' as const] };
const open = (href: string) => () => { tap(); go(href); };

/**
 * Life Atlas → Overview (web: components/envision/overview/Overview.tsx, its phone values): this week's intention and
 * reflection, how the year is moving, and a short look back. Every number is read from the section that owns it.
 */
export function Overview({ initialInsights, ...p }: { today: string; year: number; onYear: (y: number) => void; /** Back from a rating made through Insights reopens it. */ initialInsights?: number | null }) {
  const [insights, setInsights] = useState<number | null>(initialInsights ?? null), { areas } = useAtlas();
  return <><SkyColors><Dashboard {...p} setInsights={setInsights} /></SkyColors>
    {insights !== null ? <Level10Insights initialYear={insights} today={p.today} areas={areas} onClose={() => setInsights(null)} /> : null}</>;
}
function Dashboard({ today, year, onYear, setInsights }: { today: string; year: number; onYear: (y: number) => void; setInsights: (y: number) => void }) {
  const { theme: muse } = useTheme(), day = !muse.dark, hero = day ? DAY : NIGHT, current = Number(today.slice(0, 4)), { width } = useWindowDimensions(), narrow = width < 375, { c, pop, line } = useGrowthInks(), [w, setW] = useState(0);
  const a = useAtlasYear(year, today), vision = useVisionBoards(), { priorities, plans } = a.atlas;
  const areas = useMemo(() => a.atlas.areas.filter((x) => !(x as { archived?: boolean }).archived && !(x as { archived_at?: string | null }).archived_at), [a.atlas.areas]);
  const motion = useMemo(() => yearInMotion(a.aspirations, priorities, year, a.progressOf), [a.aspirations, priorities, year, a.progressOf]);
  const now = year === current, dreams = dreamsInYear(a.dreams, year), boards = boardsInYear(vision.boards, year), reflections = a.data ? reviewsInYear(a.data.reviews, year) : 0, plan = plans.find((p) => p.year === year);
  const years = [...new Set([...knownYears(a.aspirations, priorities, plans, today), ...a.writtenYears, year])].sort((x, y) => y - x);
  const l10 = useMemo(() => { if (!a.data) return null; const y = level10Year(a.data.ratings, areas.map((x) => x.id), year); return { latest: y.latest, points: overallPoints(y, a.data.ratings, year) }; }, [a.data, areas, year]);
  // A few things the year is already saying, each leading to where it's explained in full.
  const said = useMemo(() => (a.story ? yearInsights(a.story, intentionRange('year', `${year}-01-01`), { today, areas: a.atlas.areas, aspirations: motion.aspirations, progressOf: a.progressOf }).lines : []), [a.story, a.progressOf, a.atlas.areas, motion.aspirations, year, today]);
  const whole = storyHref('year', `${year}-01-01`), over = year < current;
  // Looking back: this month (or, in another year, the whole of it), newest first.
  const back = now ? intentionRange('month', today) : intentionRange('year', `${year}-01-01`);
  const recent = useMemo(() => (a.story ? buildStory(a.story, { period: back.period, start: back.start, end: back.end < today ? back.end : today }) : []), [a.story, back.period, back.start, back.end, today]);
  const held = (k: string) => recent.filter((i) => i.kind === k).length, lived = [[held('reflection'), 'reflection', 'reflections'], [held('milestone') + held('aspiration'), 'milestone', 'milestones'], [held('experience'), 'experience', 'experiences']] as const;
  const page = (p: IntentionPeriod, d: string) => a.data?.pages.find((x) => x.period === p && x.start === intentionRange(p, d).start && pageHasContent(x.sections)), review = (p: IntentionPeriod, d: string) => a.data?.reviews.find((x) => x.period === p && x.start === intentionRange(p, d).start && reviewHasWords(x));
  const week = intentionRange('week', today), weekPage = page('week', today), weekReview = review('week', today), theme = [page('month', today), page('quarter', today)].map((p) => p && { p, word: intentionTheme(p.sections) }).find((x) => x?.word);
  const nudge = !weekReview && weekNearlyOver(today, week.end), checks: [IntentionPeriod, string][] = now ? [['month', today], ['quarter', today], ['year', today]] : [['year', `${year}-01-01`], ...['01', '04', '07', '10'].map((m): [IntentionPeriod, string] => ['quarter', `${year}-${m}-01`])];
  const stats: [string, number, string, MuseTone, string][] = [['Life Areas', areas.length, 'target', 2, '/envision?view=aspirations'], ['Aspirations', motion.aspirations.length, 'sparkle', 4, `/envision?view=aspirations&year=${year}`], ['Visions', boards, 'palette', 7, '/envision?view=vision-boards'], ['Bucket List', dreams.total, 'map', 6, '/envision?view=bucket'], ['Reflections', reflections, 'openbook', 5, storyHref('year', `${year}-01-01`)]];
  const soft = mixColor(c.text, 0.05), link = { minHeight: 44, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, alignItems: 'center' as const, justifyContent: 'center' as const };
  const row = (icon: string, tone: MuseTone, title: string, text: string, href: string, action: string, done?: boolean, second?: boolean) => <Pressable accessibilityRole="link" accessibilityLabel={`${title}. ${text} ${action}`} onPress={open(href)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 66, paddingHorizontal: 11, paddingVertical: 10, borderTopWidth: second ? 1 : 0, borderColor: c.border, opacity: pressed ? 0.7 : 1 })}>
    <IconTile name={icon as 'heart'} tone={tone} size={34} /><View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15.5, lineHeight: 19.5, color: c.text }}>{title}</Text><Text numberOfLines={2} style={{ fontSize: 13.7, lineHeight: 19, color: c.muted }}>{text}</Text></View>
    <View style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: done ? c.success ?? pop : pop, backgroundColor: done ? mixColor(c.success ?? pop, 0.2, c.background) : 'transparent' }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{action}</Text></View></Pressable>;
  const check = (label: string, done: boolean, href: string, spoken: string) => <Pressable accessibilityRole="link" accessibilityLabel={spoken} hitSlop={{ top: 2, bottom: 2 }} onPress={open(href)} style={({ pressed }) => ({ width: narrow ? 86 : 98, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12, borderWidth: 1, borderColor: done ? mixColor(c.success ?? pop, 0.6, c.background) : c.border, backgroundColor: c.surfaceSubtle, opacity: pressed ? 0.7 : 1 })}>{done ? <Icon name="check" size={13} color={c.text} /> : null}<Text style={{ fontFamily: fonts.uiSemibold, fontSize: narrow ? 12.2 : 13.2, color: done ? c.text : c.muted }}>{label}</Text></Pressable>;
  const step = (kind: 'done' | 'now' | 'later', n: number, word: string) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><View style={{ width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: kind === 'done' ? 0 : 1.5, borderColor: kind === 'now' ? pop : c.muted, backgroundColor: kind === 'done' ? c.success ?? pop : 'transparent' }}>{kind === 'done' ? <Icon name="check" size={12} color={c.background} /> : kind === 'now' ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: pop }} /> : null}</View><Text style={{ flexShrink: 1, fontSize: 13.4, lineHeight: 17, color: c.text }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 13.4, color: c.text, ...num }}>{n}</Text> {word}</Text></View>;
  const door = (icon: string, tone: MuseTone, title: string, text: string, href: string) => <Pressable accessibilityRole="link" onPress={open(href)} style={({ pressed }) => ({ flex: 1, gap: 8, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: line, backgroundColor: soft, opacity: pressed ? 0.7 : 1 })}><IconTile name={icon as 'heart'} tone={tone} size={34} /><View style={{ gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.7, lineHeight: 18.5, color: c.text }}>{title}</Text><Text style={{ fontSize: 12.8, lineHeight: 17.3, color: c.muted }}>{text}</Text></View></Pressable>;

  return <View style={{ gap: 16 }}>
    {a.error ? <SkyColors><Alert message={a.error} onRetry={a.retry} /></SkyColors> : null}
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}><EdgeCard ground={hero.ground} radius={26} pad={0}>
      {day ? <CssGradient css={DAY_SKY} style={{ position: 'absolute', inset: 0 }} /> : null}
      {w ? (day ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, width: w * 0.74, aspectRatio: 356 / 206 }}><Image source={hero.art} contentFit="cover" accessible={false} style={{ position: 'absolute', inset: 0 }} /></View> : <MeltedArt source={hero.art} ground={hero.ground} ratio={356 / 206} width={w * 0.74} rightFade />) : null}
      <View style={{ gap: 7, padding: narrow ? 13 : 15 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flexShrink: 1, fontFamily: fonts.editorialItalic, fontSize: narrow ? 23 : 27, lineHeight: 34, color: hero.title }}>{year} in {over ? 'Review' : 'Motion'}</Text><MuseStar size={14} /></View>
          <ChoiceMenu label="Year" icon="calendar" value={String(year)} options={years.map((y) => ({ id: String(y), label: String(y) }))} searchable={false} onSelect={(y) => onYear(Number(y))} triggerInk={hero.ink} style={{ width: 108 }} triggerStyle={{ height: 44, borderRadius: 999, borderColor: hero.yearLine, backgroundColor: hero.year }} /></View>
        <Text style={{ maxWidth: '64%', fontSize: 14.6, lineHeight: 20.5, color: hero.text }}>{plan?.theme ? `“${plan.theme}”` : 'Your aspirations, experiences, and progress.'}</Text>
        <Pressable accessibilityRole="link" hitSlop={{ top: 2, bottom: 2 }} onPress={open(whole)} style={({ pressed }) => ({ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 42, marginTop: 3, paddingHorizontal: 16, borderRadius: 999, overflow: 'hidden', opacity: pressed ? 0.8 : 1 })}><CssGradient css={hero.cta} style={{ position: 'absolute', inset: 0 }} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.2, color: hero.ctaInk }}>{over ? 'Open your year in review' : 'See your year in motion'}</Text><Icon name="arrow" size={15} color={hero.ctaInk} /></Pressable>
        <View style={{ flexDirection: 'row', gap: narrow ? 4 : 5, marginTop: 8 }}>{stats.map(([label, n, icon, tone, href]) => <Pressable key={label} accessibilityRole="link" accessibilityLabel={`${n} ${label}`} onPress={open(href)} style={({ pressed }) => ({ flex: 1, minHeight: 62, alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 13, borderWidth: 1, borderColor: hero.tileLine, backgroundColor: hero.tile, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>{narrow ? null : <IconTile name={icon as 'heart'} tone={tone} size={20} />}<Text style={{ fontFamily: fonts.uiBold, fontSize: 17.5, lineHeight: 21, color: hero.ink, ...num }}>{a.loaded ? n : '–'}</Text></View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: narrow ? 8.9 : 10.5, letterSpacing: narrow ? -0.15 : 0, lineHeight: 13, color: hero.small }}>{label}</Text></Pressable>)}</View>
      </View>
    </EdgeCard></View>

    {!a.loaded ? (a.error ? null : <SkyColors><Quiet>Opening your {year}…</Quiet></SkyColors>) : <>
      <Card title={now ? 'This Week' : `Your ${year} check-ins`} aside={now ? <Aside>{intentionTitle(week).replace(/, \d{4}$/, '')}</Aside> : null}>
        {now ? <View style={{ borderRadius: 18, borderWidth: 1, borderColor: line, backgroundColor: soft }}>
          {row('seedling', 3, 'Making space for', weekPage ? intentionHeadline(weekPage.sections, 110) : 'Set a small intention for the days ahead.', growthHref('intentions', 'week', today, weekPage ? 'open' : 'new'), weekPage ? 'View' : 'Set')}
          {row('quill', 7, nudge ? 'Your week is nearly over' : 'Weekly reflection', weekReview ? weekReview.title.trim() || reviewExcerpt(weekReview.modules, 110) : nudge ? 'What worked? What surprised you? What will you carry forward?' : 'Wins, lessons, and what’s next.', growthHref('reflections', 'week', today, weekReview ? 'open' : 'new'), weekReview ? (weekReview.status === 'complete' ? '✓ Complete' : 'Continue') : 'Start', weekReview?.status === 'complete', true)}
        </View> : null}
        {theme && now ? <Pressable accessibilityRole="link" onPress={open(growthHref('intentions', theme.p.period, theme.p.start, 'open'))} style={{ paddingHorizontal: 3, gap: 1 }}><Text style={{ fontSize: 13.4, color: c.muted }}>{intentionName(intentionRange(theme.p.period, theme.p.start))}’s theme</Text><Text style={{ fontFamily: fonts.editorialItalic, fontSize: 19.5, lineHeight: 24.5, color: c.text }}>{theme.word}</Text></Pressable> : null}
        <View style={{ gap: 7 }}>{checks.map(([p, d]) => { const r = intentionRange(p, d), i = page(p, d), v = review(p, d), name = p === 'quarter' ? `Q${quarterOf(d)}` : intentionName(r);
          return <View key={`${p}${r.start}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 3 }}><Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: narrow ? 13.4 : 14.7, color: c.text }}>{name}</Text>{check('Intention', !!i, growthHref('intentions', p, r.start, i ? 'open' : undefined), `${name} intention${i ? ', set' : ''}`)}{check('Reflection', !!v, growthHref('reflections', p, r.start, v ? 'open' : undefined), `${name} reflection${v ? ', written' : ''}`)}</View>; })}</View>
      </Card>

      <Card title={over ? 'What grew' : 'Growing this year'} aside={motion.percent === null ? null : <Aside><Text style={{ fontFamily: fonts.uiBold, fontSize: 13.8, color: c.text, ...num }}>{motion.percent}%</Text> overall</Aside>}>
        {motion.percent !== null ? <View accessible accessibilityLabel={`${motion.percent}% overall, the average of ${motion.measured} ${motion.measured === 1 ? 'aspiration' : 'aspirations'}`} style={{ height: 12, borderRadius: 999, overflow: 'hidden', backgroundColor: mixColor(c.text, 0.14, c.background) }}><View style={{ width: `${motion.percent}%`, minWidth: 6, height: 12, borderRadius: 999, overflow: 'hidden' }}><CssGradient css="linear-gradient(90deg,#ff3d9a,#c267ee 55%,#4aa8ff)" style={{ position: 'absolute', inset: 0 }} /></View></View> : null}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable accessibilityRole="link" onPress={open(`/envision?view=aspirations&year=${year}`)} style={{ flex: 1, justifyContent: 'center', gap: 8 }}>{motion.aspirations.length ? <>{step('done', motion.milestones.done, motion.milestones.done === 1 ? 'milestone done' : 'milestones done')}{step('now', motion.milestones.inProgress, 'in progress')}{step('later', motion.milestones.upcoming, 'upcoming')}</>
            : <><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, lineHeight: 19, color: c.text }}>No aspirations for {year} yet</Text><Text style={{ fontSize: 13.4, lineHeight: 18, color: c.muted }}>Choose what you want this year to grow.</Text></>}</Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={l10?.latest ? `Level 10 Life, ${l10.latest.average} latest average. Open Insights` : 'Level 10 Life. How is each area feeling?'} onPress={() => { tap(); setInsights(Math.min(year, current)); }} style={({ pressed }) => ({ flex: 1, minHeight: 96, justifyContent: 'center', gap: 4, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.5, color: c.muted }}>Level 10 Life</Text>{l10?.latest ? <><Trend points={l10.points} ink={pop} ground={c.background} /><Text style={{ fontSize: 12.8, color: c.muted }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 15, color: c.text, ...num }}>{l10.latest.average}</Text> latest average</Text></>
              : <><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.5, lineHeight: 18.5, color: c.text }}>How is each area feeling?</Text><Text style={{ fontSize: 12.8, lineHeight: 17, color: c.muted }}>Your ratings draw a line here.</Text></>}</Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {door('palette', 4, plan?.vision_board_name || (boards ? `${boards} ${boards === 1 ? 'Vision' : 'Visions'} for ${year}` : 'Vision board'), boards || plan?.vision_board_id ? 'See what you’re calling in.' : 'Picture the year you want.', plan?.vision_board_id ? `/envision?view=vision-boards&board=${plan.vision_board_id}` : '/envision?view=vision-boards')}
          {a.space !== undefined ? door('gem', 2, a.space?.title ?? 'The Year Ahead Space', a.space ? 'Wishes, ins and outs, travel and weekly wins.' : `Optional: a notebook for ${year}’s wishes and plans.`, a.space ? `/spaces/${a.space.id}` : `/spaces?new=year-ahead&year=${year}`) : null}
        </View>
      </Card>

      <Card title="Looking Back" aside={<Pressable accessibilityRole="link" hitSlop={10} onPress={open(whole)} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.8, color: c.text }}>Your year in {over ? 'review' : 'motion'}</Text><View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="chevron" size={14} color={c.text} /></View></Pressable>}>
        {said.length ? <YearLines lines={said} most={3} size={16.4} onLine={(id) => go(`${whole}&spot=${id}`)} /> : null}
        <Text style={{ fontSize: 14.2, lineHeight: 20, color: c.muted }}>{now ? 'This month' : `In ${year}`}: {lived.map(([n, one, many], i) => <Text key={one} style={{ fontSize: 14.2, color: c.muted }}>{i ? ' · ' : ''}<Text style={{ fontFamily: fonts.uiBold, fontSize: 14.2, color: c.text, ...num }}>{n}</Text>{'\u00a0'}{n === 1 ? one : many}</Text>)}</Text>
        {recent.length ? <View style={{ gap: 8 }}>{recent.slice(0, 3).map((i) => <StoryLine key={i.id} item={i} short />)}</View> : <Quiet>What you write, finish and live this {back.period} gathers here on its own.</Quiet>}
        <View style={{ flexDirection: 'row', gap: 10 }}>{([['Past intentions', 'intentions'], ['Past reflections', 'reflections']] as const).map(([label, v]) => <Pressable key={v} accessibilityRole="link" onPress={open(growthHref(v))} style={({ pressed }) => [link, { flex: 1, opacity: pressed ? 0.7 : 1 }]}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.text }}>{label}</Text></Pressable>)}</View>
      </Card>
    </>}
  </View>;
}

function Aside({ children }: { children: React.ReactNode }) { const { c } = useGrowthInks(); return <Text style={{ fontSize: 13.8, color: c.muted }}>{children}</Text>; }
function Card({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return <EdgeCard radius={26} pad={14}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><GrowthHeading star={false} size={useWindowDimensions().width < 375 ? 19.5 : 22.5}>{title}</GrowthHeading><View style={{ flexShrink: 0 }}>{aside}</View></View>{children}</EdgeCard>;
}
/** The year's Level 10 average on its real 1–10 scale. One rating is a single dot; the words beside it say the number. */
function Trend({ points, ink, ground }: { points: { at: number; value: number }[]; ink: string; ground: string }) {
  const [w, setW] = useState(0), H = 38, from = points[0]!.at, span = points[points.length - 1]!.at - from, x = (p: { at: number }) => (span ? ((p.at - from) / span) * (w - 10) + 5 : w / 2), y = (v: number) => H * (0.92 - ((v - 1) / 9) * 0.84), last = points[points.length - 1]!;
  return <View accessible={false} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>{w ? <><Svg width={w} height={H}><Path d={points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')} fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /></Svg><View style={{ position: 'absolute', left: x(last) - 4.5, top: y(last.value) - 4.5, width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: ground, backgroundColor: ink }} /></> : null}</View>;
}
