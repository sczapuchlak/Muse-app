import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { ReadingGoal, ReadingSession } from '@/lib/whimsy/models';
import { shiftDate } from '@/lib/dates';
import { endOfPeriod } from '@/lib/whimsy/books';
import { streakDetail } from '@/lib/whimsy/reading-streak';
import { activeDailyGoal, goalStreak, minutesOn, monthlyConsistency, secondsByDay, targetOn } from '@/lib/whimsy/daily-goal';
import { readingDates } from '@/lib/whimsy/reading-stats';
import { Text } from '@native/components/Text';
import { GradientText, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { DailyGoalSheet } from './BooksEditors';

/**
 * Reading Atlas › Streaks (components/whimsy/atlas/Streaks.tsx + Streaks.css + GoalHistory), from Production's computed
 * styles at 390px: the streak hero, the month of hearts, milestones (four to a row, conic rings), longest runs, the year in
 * hearts, reading days by weekday, the daily goal history and the closing note.
 */
const HEART = 'M12 20.6s-7.3-4.5-9.4-9.1C1.1 8.1 3.2 4.6 6.7 4.6c2 0 3.5 1.1 4.3 2.5.8-1.4 2.3-2.5 4.3-2.5 3.5 0 5.6 3.5 4.1 6.9-2.1 4.6-9.4 9.1-9.4 9.1z';
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
const short = (d: string) => fmt(d, { month: 'short', day: 'numeric' });
const shortYear = (d: string) => fmt(d, { month: 'short', day: 'numeric', year: 'numeric' });
const monthName = (m: string) => fmt(`${m}-01`, { month: 'long', year: 'numeric' });
const shortMonth = (m: string) => fmt(`${m}-01`, { month: 'short' });
const shiftMonth = (month: string, by: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(Date.UTC(y!, m! - 1 + by, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };

/** ReadingStreak StreakHeart: pop → primary → secondary when filled, a muted outline when not. */
export function StreakHeart({ filled, size }: { filled: boolean; size: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  const id = React.useId().replace(/:/g, '');
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    <Defs><SvgLinear id={`h${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={c.pop} /><Stop offset="0.55" stopColor={c.primary} /><Stop offset="1" stopColor={c.secondary} /></SvgLinear></Defs>
    <Path d={HEART} fill={filled ? `url(#h${id})` : 'none'} stroke={filled ? 'none' : c.cardMuted} strokeWidth={1.5} />
    {filled ? <Path d="M7.2 7.4c-.9.4-1.5 1.3-1.6 2.4" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={1.3} strokeLinecap="round" /> : null}
  </Svg>;
}

/** A glass panel with the theme's gradient edge (the Atlas panels' 1px border-image). */
function Panel({ children, radius = 20, pad = [14, 16], gap = 8 }: { children: React.ReactNode; radius?: number; pad?: [number, number]; gap?: number }) {
  const { theme } = useTheme();
  return <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ borderRadius: radius, padding: 1 }}>
    <View style={{ borderRadius: radius - 1, backgroundColor: theme.c.surface, paddingVertical: pad[0], paddingHorizontal: pad[1], gap }}>{children}</View>
  </LinearGradient>;
}

/** The hero's two washes: primary 22% from the top-left (70% × 90%), secondary 18% from the bottom-right (60% × 80%). */
function Wash({ w, h, primary, secondary }: { w: number; h: number; primary: string; secondary: string }) {
  return <Svg width={w} height={h} style={{ position: 'absolute', top: 0, left: 0 }}>
    <Defs>
      <RadialGradient id="swA" gradientUnits="userSpaceOnUse" cx={0} cy={0} fx={0} fy={0} r={w * 0.7} rx={w * 0.7} ry={h * 0.9}><Stop offset="0" stopColor={primary} stopOpacity={0.22} /><Stop offset="0.7" stopColor={primary} stopOpacity={0} /></RadialGradient>
      <RadialGradient id="swB" gradientUnits="userSpaceOnUse" cx={w} cy={h} fx={w} fy={h} r={w * 0.6} rx={w * 0.6} ry={h * 0.8}><Stop offset="0" stopColor={secondary} stopOpacity={0.18} /><Stop offset="0.75" stopColor={secondary} stopOpacity={0} /></RadialGradient>
    </Defs>
    <Rect x={0} y={0} width={w} height={h} rx={19} fill="url(#swA)" /><Rect x={0} y={0} width={w} height={h} rx={19} fill="url(#swB)" />
  </Svg>;
}

function NavBtn({ label, glyph, disabled, onPress, height = 44 }: { label: string; glyph: string; disabled?: boolean; onPress: () => void; height?: number }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ width: 32, height, borderRadius: 10, borderWidth: 1, borderColor: theme.c.border, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
    <Text style={{ fontFamily: fonts.ui, fontSize: 17.6, lineHeight: 26.4, color: theme.c.cardInk }}>{glyph}</Text>
  </Pressable>;
}

const factLabel = { fontFamily: fonts.ui, fontSize: 10.88, lineHeight: 16.32, letterSpacing: 1, textTransform: 'uppercase' } as const;

export function AtlasStreaks({ sessions, goals = [], today, onSaved }: { sessions: ReadingSession[]; goals?: ReadingGoal[]; today: string; onSaved?: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const ink = c.cardInk, muted = c.cardMuted;
  const detail = streakDetail(sessions, today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [hero, setHero] = useState({ w: 0, h: 0 });
  const first = `${month}-01`, last = endOfPeriod(first, 'month'), length = Number(last.slice(-2)), offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const cells = Array.from({ length }, (_, i) => shiftDate(first, i)), readInMonth = cells.filter((d) => detail.days.has(d)).length;
  const next = detail.nextMilestone, toNext = next ? Math.round((100 * detail.current) / next) : 100;
  const runs = [...detail.runs].sort((a, b) => b.length - a.length || b.end.localeCompare(a.end)).slice(0, 5), topRun = Math.max(1, ...runs.map((r) => r.length));
  const thisMonth = [...detail.days].filter((d) => d.startsWith(today.slice(0, 7))).length;
  const yearStart = shiftDate(today, -364), lead = (new Date(`${yearStart}T12:00:00Z`).getUTCDay() + 6) % 7, heatStart = shiftDate(yearStart, -lead), weeks = Math.ceil((lead + 365) / 7);
  const monthAt = (w: number) => { const d = shiftDate(heatStart, w * 7); return d.slice(8) <= '07' && d >= yearStart ? fmt(d, { month: 'short' }) : ''; };
  const byDay = Array(7).fill(0) as number[]; for (const d of detail.days) byDay[(new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7]++;
  const bestDay = byDay.indexOf(Math.max(...byDay)), topDay = Math.max(1, ...byDay);
  const grid: (string | null)[] = [...Array.from({ length: offset }, () => null), ...cells]; while (grid.length % 7) grid.push(null);
  const rows = Array.from({ length: grid.length / 7 }, (_, i) => grid.slice(i * 7, i * 7 + 7));
  const yearDays = [...detail.days].filter((d) => d >= yearStart).length;
  const [heatW, setHeatW] = useState(308);
  const cell = Math.max(4, (heatW - 2 * (weeks - 1)) / weeks);
  return (
    <View style={{ gap: 12 }}>
      {/* .muse-streaks-hero */}
      <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ borderRadius: 20, padding: 1, boxShadow: `0 10px 30px ${mixColor(c.primary, 0.14)}` }}>
        <View onLayout={(e) => setHero({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ borderRadius: 19, backgroundColor: c.surface, paddingVertical: 12, paddingHorizontal: 14, gap: 8, overflow: 'hidden' }}>
          {hero.w ? <Wash w={hero.w} h={hero.h} primary={c.primary} secondary={c.secondary} /> : null}
          <View style={{ gap: 2 }}>
            <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, color: muted }}>Current streak</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 8 }}>
              <View style={{ width: '47%' }}><GradientText colors={[c.pop, c.primary, c.secondary]} fontFamily={fonts.editorialSemibold} fontSize={41.6} height={40}>{String(detail.current)}</GradientText></View>
              <Text style={{ flex: 1, paddingBottom: 6, fontFamily: fonts.ui, fontSize: 13.76, lineHeight: 20.64, color: muted }}>{detail.current === 1 ? 'day' : 'days'}{detail.current > 0 && !detail.readToday ? ' · read today to keep it' : ''}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessibilityLabel="The last seven days">
            {detail.week.map((d) => <View key={d.date} style={{ width: 27, alignItems: 'center', gap: 4 }} accessibilityLabel={`${fmt(d.date, { weekday: 'long' })}: ${d.read ? 'read' : 'no reading'}`}>
              <StreakHeart filled={d.read} size={26} />
              <Text style={{ ...factLabel, letterSpacing: 0.5, color: muted }}>{fmt(d.date, { weekday: 'short' })}</Text>
            </View>)}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 6 }}>
            <View style={{ width: 113 }}>
              <Text style={{ ...factLabel, color: muted }}>Personal best</Text>
              <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 21.6, lineHeight: 23.76, color: ink }}>{detail.longest}<Text style={{ fontSize: 11.84, color: muted }}> {detail.longest === 1 ? 'day' : 'days'}</Text></Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...factLabel, color: muted }}>Reading days</Text>
              <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 21.6, lineHeight: 23.76, color: ink }}>{detail.totalDays}<Text style={{ fontSize: 11.84, color: muted }}> all time · {thisMonth} this month</Text></Text>
            </View>
            <View style={{ width: '100%', gap: 4 }}>
              <Text style={{ ...factLabel, color: muted }}>{next ? `Next: ${next} days` : 'Every milestone'}</Text>
              {next ? <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: next, now: detail.current }} style={{ height: 9, borderRadius: 999, backgroundColor: 'rgba(42,165,138,0.16)', boxShadow: 'inset 0 0 0 1px rgba(69,160,141,0.26)' }}>
                <LinearGradient colors={[c.pop, c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(toNext, 4)}%`, height: 9, borderRadius: 999, boxShadow: `0 0 12px ${mixColor(c.primary, 0.45)}` }} />
              </View> : <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 16, color: ink }}>reached ✦</Text>}
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* .muse-streaks-calendar */}
      <Panel radius={22} gap={8}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <NavBtn label="Previous month" glyph="‹" onPress={() => setMonth(shiftMonth(month, -1))} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialBold, fontSize: 18.4, lineHeight: 27.6, color: ink }}>{monthName(month)}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: 12.8, lineHeight: 16, color: muted }}>{readInMonth} reading {readInMonth === 1 ? 'day' : 'days'}</Text>
          </View>
          <NavBtn label="Next month" glyph="›" disabled={month >= today.slice(0, 7)} onPress={() => setMonth(shiftMonth(month, 1))} />
        </View>
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 14 }}>{WEEKDAYS.map((d, i) => <Text key={i} style={{ flex: 1, paddingVertical: 4, textAlign: 'center', fontFamily: fonts.uiSemibold, fontSize: 10.88, lineHeight: 16.32, color: muted }}>{d}</Text>)}</View>
          {rows.map((row, ri) => <View key={ri} style={{ flexDirection: 'row', gap: 14 }}>{row.map((date, i) => {
            if (!date) return <View key={`e${i}`} style={{ flex: 1 }} />;
            const read = detail.days.has(date), prev = detail.days.has(shiftDate(date, -1)), nxt = detail.days.has(shiftDate(date, 1));
            const startCap = read && (!prev || i === 0), endCap = read && (!nxt || i === 6);
            const isToday = date === today;
            return <View key={date} accessibilityLabel={`${fmt(date, { month: 'long', day: 'numeric' })}${read ? ', read' : ''}`} style={{ flex: 1, minHeight: 44, paddingVertical: 4, alignItems: 'center', opacity: date > today ? 0.35 : 1 }}>
              {read ? <View style={{ position: 'absolute', top: 4, bottom: 4, left: startCap ? 4 : 0, right: endCap ? 4 : 0, backgroundColor: mixColor(c.primary, 0.13), borderTopLeftRadius: startCap ? 14 : 0, borderBottomLeftRadius: startCap ? 14 : 0, borderTopRightRadius: endCap ? 14 : 0, borderBottomRightRadius: endCap ? 14 : 0 }} /> : null}
              <View style={isToday ? { width: 22, height: 22, borderRadius: 11, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' } : undefined}>
                <Text style={{ fontFamily: isToday ? fonts.uiBold : fonts.uiSemibold, fontSize: 12.16, lineHeight: 18.24, color: isToday ? c.background : read ? ink : muted, fontVariant: ['tabular-nums'] }}>{Number(date.slice(-2))}</Text>
              </View>
              {read ? <StreakHeart filled size={18} /> : null}
            </View>;
          })}</View>)}
        </View>
      </Panel>

      {/* .muse-streaks-milestones: four to a row, a conic ring filling toward the next */}
      <Panel gap={12}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.uiBold, fontSize: 14, lineHeight: 21, color: ink, marginTop: 4, marginBottom: 14 }}>Milestones</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
          {detail.milestones.map((m) => { const reached = !!m.reachedOn, isNext = next === m.days, ring = isNext ? detail.current / m.days : 0; const r = 21.5, circ = 2 * Math.PI * r; return (
            <View key={m.days} style={{ width: '25%', alignItems: 'center', gap: 1, paddingHorizontal: 3 }} accessibilityLabel={reached ? `${m.days} days, reached ${shortYear(m.reachedOn!)}` : isNext ? `${m.days} days, ${m.days - detail.current} to go` : `${m.days} days, ahead of you`}>
              <View style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
                {reached ? <LinearGradient colors={[c.pop, c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', width: 46, height: 46, borderRadius: 23, boxShadow: `0 0 14px ${mixColor(c.primary, 0.45)}` }} /> : <>
                  <Svg width={46} height={46} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
                    <Circle cx={23} cy={23} r={r} stroke={mixColor(ink, 0.1)} strokeWidth={3} fill="none" />
                    {ring > 0 ? <Circle cx={23} cy={23} r={r} stroke={c.pop} strokeWidth={3} fill="none" strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - ring)} /> : null}
                  </Svg>
                  <View style={{ position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface }} />
                </>}
                <Text style={{ fontFamily: fonts.editorialBold, fontSize: 15.2, lineHeight: 22.8, color: reached ? '#fff' : mixColor(ink, 0.35) }}>{reached ? '✦' : '✧'}</Text>
              </View>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.8, lineHeight: 19.2, color: ink, fontVariant: ['tabular-nums'] }}>{m.days}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: 10.56, lineHeight: 15.84, color: muted }}>{reached ? short(m.reachedOn!) : isNext ? `${m.days - detail.current} to go` : 'ahead'}</Text>
            </View>); })}
        </View>
      </Panel>

      {/* .muse-streaks-runs */}
      <Panel gap={12}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.uiBold, fontSize: 14, lineHeight: 21, color: ink, marginTop: 4, marginBottom: 14 }}>Longest runs</Text>
        {runs.length ? <View style={{ gap: 7 }}>{runs.map((r, i) => (
          <View key={r.start} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: mixColor(c.primary, 0.16), alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 12.48, color: ink }}>{i + 1}</Text></View>
            <View style={{ width: 55, height: 10, borderRadius: 999, backgroundColor: mixColor(ink, 0.09), overflow: 'hidden' }}>
              <LinearGradient colors={[c.pop, c.primary, c.secondary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(8, Math.round((100 * r.length) / topRun))}%`, height: 10, borderRadius: 999 }} />
            </View>
            <Text style={{ width: 34, fontFamily: fonts.editorialSemibold, fontSize: 14.4, lineHeight: 21.6, color: ink, fontVariant: ['tabular-nums'] }}>{r.length}d</Text>
            <Text style={{ flex: 1, textAlign: 'right', fontFamily: fonts.ui, fontSize: 11.2, lineHeight: 16.8, color: muted }}>{r.length === 1 ? short(r.start) : `${short(r.start)} – ${shortYear(r.end)}`}{r.end === today || r.end === shiftDate(today, -1) ? ' · ongoing' : ''}</Text>
          </View>))}</View> : <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, color: muted }}>Your first saved session starts the count.</Text>}
      </Panel>

      {/* .muse-streaks-heat: Monday-first week columns of tiny rounded cells, 2px apart */}
      <Panel radius={22} pad={[12, 12]}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialBold, fontSize: 18.4, lineHeight: 27.6, color: ink }}>Your year in hearts</Text>
        <View accessibilityLabel="Reading days over the last year" onLayout={(e) => setHeatW(e.nativeEvent.layout.width)}>
          <View style={{ height: 14 }}>{Array.from({ length: weeks }, (_, w) => monthAt(w) ? <Text key={w} numberOfLines={1} style={{ position: 'absolute', left: w * (cell + 2), width: 30, fontFamily: fonts.ui, fontSize: 8.96, lineHeight: 13.44, color: muted }}>{monthAt(w)}</Text> : null)}</View>
          <View style={{ flexDirection: 'row', gap: 2 }}>{Array.from({ length: weeks }, (_, w) => <View key={w} style={{ gap: 2 }}>{Array.from({ length: 7 }, (_, k) => { const d = shiftDate(heatStart, w * 7 + k), on = detail.days.has(d), out = d < yearStart || d > today; return on && !out
            ? <LinearGradient key={k} colors={[c.pop, c.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: cell, height: cell, borderRadius: 4, boxShadow: `0 0 6px ${mixColor(c.primary, 0.4)}` }} />
            : <View key={k} style={{ width: cell, height: cell, borderRadius: 4, backgroundColor: out ? 'transparent' : mixColor(ink, 0.09) }} />; })}</View>)}</View>
        </View>
        <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, color: muted }}>{yearDays} reading {yearDays === 1 ? 'day' : 'days'} in the last 12 months</Text>
      </Panel>

      {/* .muse-streaks-weekdays */}
      <Panel radius={22} pad={[12, 12]}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialBold, fontSize: 18.4, lineHeight: 27.6, color: ink }}>Your reading days</Text>
        <View accessibilityLabel="Reading days by weekday" style={{ flexDirection: 'row', gap: 6, height: 92 }}>
          {byDay.map((n, i) => { const best = n > 0 && i === bestDay; return <View key={i} accessibilityLabel={`${DAY_NAMES[i]}: ${n}`} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
            <LinearGradient colors={best ? [c.pop, c.primary] : [c.secondary, c.primary]} style={{ width: 26, height: Math.max(2, Math.round((72 * n) / topDay)), borderTopLeftRadius: 7, borderTopRightRadius: 7, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, ...(best ? { boxShadow: `0 0 12px ${mixColor(c.primary, 0.5)}` } : null) }} />
            <Text style={{ fontFamily: fonts.ui, fontSize: 10.56, lineHeight: 15.84, color: muted }}>{WEEKDAYS[i]}</Text>
          </View>; })}
        </View>
        <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, color: muted }}>{detail.totalDays ? `You read most on ${DAY_NAMES[bestDay]}s` : 'Your pattern appears after your first sitting'}</Text>
      </Panel>

      <GoalHistory sessions={sessions} goals={goals} today={today} onSaved={onSaved} />
      <Text style={{ fontFamily: fonts.ui, fontSize: 12.48, lineHeight: 18.72, color: muted }}>A day counts when at least one reading session is saved for it, timed or logged by hand. Today never breaks a streak before midnight.</Text>
    </View>
  );
}

/** GoalHistory: the daily minutes goal's calendar, goal streaks and month bars, or its invitation when there is no goal. */
function GoalHistory({ sessions, goals, today, onSaved }: { sessions: ReadingSession[]; goals: ReadingGoal[]; today: string; onSaved?: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, ink = c.cardInk, muted = c.cardMuted;
  const goal = activeDailyGoal(goals);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [sheet, setSheet] = useState(false);
  const seconds = useMemo(() => secondsByDay(sessions), [sessions]);
  const read = useMemo(() => { try { return new Set(readingDates(sessions)); } catch { return new Set(sessions.filter((s) => (s.pages ?? 0) > 0 || s.activeSegments.length > 0).map((s) => s.date)); } }, [sessions]);
  const detail = useMemo(() => goalStreak(goal, seconds, read, today), [goal, seconds, read, today]);
  const months = useMemo(() => monthlyConsistency(goal, seconds, read, today, 12), [goal, seconds, read, today]);
  const box = { borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: 'rgba(251,250,245,0.9)', padding: 14 } as const;
  const sheetEl = sheet ? <DailyGoalSheet goals={goals} today={today} onClose={() => setSheet(false)} onSaved={() => { setSheet(false); onSaved?.(); }} /> : null;
  if (!goal) return (
    <View style={{ ...box, flexDirection: 'row', gap: 12 }}>
      <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ flex: 1.34, borderRadius: 22, padding: 1 }}>
        <View style={{ flex: 1, borderRadius: 21, backgroundColor: 'rgba(251,250,245,0.9)', padding: 12, gap: 10 }}>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialBold, fontSize: 20, lineHeight: 30, color: ink }}>Daily goal history</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: 13.76, lineHeight: 20.64, color: muted }}>Set a daily minutes goal and this page fills with the days you met it, your goal streaks and how steady each month was.</Text>
        </View>
      </LinearGradient>
      <Pressable accessibilityRole="button" onPress={() => setSheet(true)} style={({ pressed }) => ({ flex: 1, borderRadius: 22, padding: 12, backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 })}>
        <Text style={{ fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: '#fff' }}>Set a daily goal</Text>
      </Pressable>
      {sheetEl}
    </View>
  );
  const first = `${month}-01`, last = endOfPeriod(first, 'month'), length = Number(last.slice(-2)), offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7, cells = Array.from({ length }, (_, i) => shiftDate(first, i));
  const metInMonth = cells.filter((d) => detail.metDays.has(d)).length, readInMonth = cells.filter((d) => read.has(d)).length, top = Math.max(1, ...months.map((m) => m.read));
  const grid: (string | null)[] = [...Array.from({ length: offset }, () => null), ...cells]; while (grid.length % 7) grid.push(null);
  // Production (GoalHistory.css, phone): two glass cards with the theme's gradient edge — the calendar with its key,
  // then the four stats (3px primary top edge) over the twelve month bars.
  const card = (children: React.ReactNode, key: string) => (
    <LinearGradient key={key} colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ borderRadius: 22, padding: 1 }}>
      <View style={{ borderRadius: 21, backgroundColor: 'rgba(251,250,245,0.9)', padding: 12, gap: 10 }}>{children}</View>
    </LinearGradient>
  );
  const stat = (label: string, value: number, unit: string) => <View key={label} style={{ width: '48.5%', gap: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderTopWidth: 3, borderColor: c.border, borderTopColor: c.primary, backgroundColor: mixColor(ink, 0.04) }}>
    <Text numberOfLines={1} style={{ fontFamily: fonts.ui, fontSize: 9.6, letterSpacing: 0.77, textTransform: 'uppercase', color: muted }}>{label}</Text>
    <Text style={{ fontFamily: fonts.editorialBold, fontSize: 21.6, lineHeight: 23.8, color: ink, fontVariant: ['tabular-nums'] }}>{value}<Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 10.9, color: muted }}> {unit}</Text></Text>
  </View>;
  const keyDot = (k: 'met' | 'read' | 'none') => <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, overflow: 'hidden', borderColor: k === 'met' ? '#120c1f' : k === 'read' ? c.primary : 'transparent', backgroundColor: k === 'met' ? c.primary : k === 'none' ? mixColor(ink, 0.1) : 'transparent' }}>
    {k === 'read' ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', backgroundColor: mixColor(c.primary, 0.38) }} /> : null}
  </View>;
  const keyItem = (k: 'met' | 'read' | 'none', label: string) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>{keyDot(k)}<Text style={{ fontFamily: fonts.ui, fontSize: 11.52, color: muted }}>{label}</Text></View>;
  const CELL = 38, GAP = 5;
  return (
    <View style={{ gap: 12 }}>
      {card(<>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialBold, fontSize: 20, lineHeight: 26, color: ink }}>Daily goal</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <NavBtn label="Previous month" glyph="‹" height={30} onPress={() => setMonth(shiftMonth(month, -1))} />
            <Text style={{ fontFamily: fonts.uiBold, fontSize: 13.76, color: ink }}>{monthName(month)}</Text>
            <NavBtn label="Next month" glyph="›" height={30} disabled={month >= today.slice(0, 7)} onPress={() => setMonth(shiftMonth(month, 1))} />
          </View>
        </View>
        <View style={{ alignSelf: 'center', width: 7 * CELL + 6 * GAP, flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
          {WEEKDAYS.map((d, i) => <Text key={`w${i}`} style={{ width: CELL, textAlign: 'center', fontFamily: fonts.ui, fontSize: 10.56, color: muted }}>{d}</Text>)}
          {grid.map((date, i) => { if (!date) return <View key={`e${i}`} style={{ width: CELL, height: CELL, borderRadius: CELL / 2, backgroundColor: i < offset ? mixColor(ink, 0.06) : 'transparent' }} />; const t = targetOn(goal, date), met = detail.metDays.has(date), did = read.has(date), state = date > today ? 'future' : met ? 'met' : did ? 'read' : 'none'; return (
            <View key={date} style={{ width: CELL, height: CELL, borderRadius: CELL / 2, padding: date === today ? 0 : 0, opacity: state === 'future' ? 0.35 : t === null ? 0.55 : 1,
              // today: the pop outline 2px outside the day (outline-offset:2px)
              ...(date === today ? { boxShadow: `0 0 0 2px rgba(251,250,245,0.95), 0 0 0 4px ${c.pop}` } : state === 'met' ? { boxShadow: `0 0 0 1px rgba(255,255,255,0.6), 0 0 8px ${mixColor(c.primary, 0.5)}` } : null) }}>
              <View accessibilityLabel={`${date}: ${Math.floor(minutesOn(seconds, date))} min${t ? ` of ${t}` : ''}`} style={{ flex: 1, borderRadius: CELL / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
                borderColor: state === 'met' ? '#120c1f' : state === 'read' ? c.primary : 'transparent', backgroundColor: state === 'met' ? c.primary : mixColor(ink, 0.06) }}>
                {state === 'read' ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', backgroundColor: mixColor(c.primary, 0.38) }} /> : null}
                <Text style={{ fontFamily: state === 'met' ? fonts.uiBold : fonts.ui, fontSize: 11.2, color: state === 'met' ? '#fff' : state === 'read' ? ink : muted }}>{Number(date.slice(-2))}</Text>
              </View>
            </View>); })}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, alignItems: 'center' }}>{keyItem('met', 'goal met')}{keyItem('read', 'read, under goal')}{keyItem('none', 'no reading')}</View>
      </>, 'cal')}
      {card(<>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 }}>
          {stat('Goal streak', detail.current, detail.current === 1 ? 'day' : 'days')}{stat('Longest', detail.longest, detail.longest === 1 ? 'day' : 'days')}{stat(`${shortMonth(month)} read`, readInMonth, 'days')}{stat(`${shortMonth(month)} met`, metInMonth, `of ${readInMonth || 0}`)}
        </View>
        <View accessibilityLabel="Days read and days meeting the goal, by month" style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 4 }}>
          {months.map((m) => <View key={m.month} style={{ flex: 1, height: '100%', alignItems: 'center', gap: 4 }}>
            <View style={{ flex: 1, width: '100%', maxWidth: 22 }}>
              <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${Math.round((100 * m.read) / top)}%`, minHeight: 2, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: mixColor(c.primary, 0.28) }} />
              {m.read && m.met ? <LinearGradient colors={[c.pop, c.primary]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${Math.round((100 * m.met) / top)}%`, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} /> : null}
            </View>
            <Text style={{ fontFamily: fonts.ui, fontSize: 9.6, color: muted }}>{shortMonth(m.month)}</Text>
          </View>)}
        </View>
        <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17, color: muted }}>Lighter bar: days read. Bright bar: days that met that day’s goal. Past days keep the goal they had.</Text>
      </>, 'side')}
      {sheetEl}
    </View>
  );
}
