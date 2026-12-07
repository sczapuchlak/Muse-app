import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { ReadingSession } from '@/lib/whimsy/models';
import { shiftDate } from '@/lib/dates';
import { streakDetail } from '@/lib/whimsy/reading-streak';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { GlowBar } from './BooksDashboard';

const HEART = 'M12 20.6s-7.3-4.5-9.4-9.1C1.1 8.1 3.2 4.6 6.7 4.6c2 0 3.5 1.1 4.3 2.5.8-1.4 2.3-2.5 4.3-2.5 3.5 0 5.6 3.5 4.1 6.9-2.1 4.6-9.4 9.1-9.4 9.1z';
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
const shiftMonth = (month: string, by: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(Date.UTC(y!, m! - 1 + by, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const monthEnd = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y!, mo!, 0)).toISOString().slice(0, 10); };

function Heart({ filled, size }: { filled: boolean; size: number }) {
  const { theme } = useTheme();
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={HEART} fill={filled ? theme.c.cardIcon1 : 'none'} stroke={filled ? 'none' : withAlpha(theme.c.cardMuted, 0.4)} strokeWidth={1.5} /></Svg>;
}

/** Reading Atlas › Streaks (components/whimsy/atlas/Streaks.tsx), same data and sections, phone layout. */
export function AtlasStreaks({ sessions, today }: { sessions: ReadingSession[]; today: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const detail = streakDetail(sessions, today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = `${month}-01`, last = monthEnd(month), length = Number(last.slice(-2)), offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const cells = Array.from({ length }, (_, i) => shiftDate(first, i)), readInMonth = cells.filter((d) => detail.days.has(d)).length;
  const next = detail.nextMilestone, toNext = next ? detail.current / next : 1;
  const runs = [...detail.runs].sort((a, b) => b.length - a.length || b.end.localeCompare(a.end)).slice(0, 5), topRun = Math.max(1, ...runs.map((r) => r.length));
  const thisMonth = [...detail.days].filter((d) => d.startsWith(today.slice(0, 7))).length;
  const yearStart = shiftDate(today, -364), lead = (new Date(`${yearStart}T12:00:00Z`).getUTCDay() + 6) % 7, heatStart = shiftDate(yearStart, -lead), weeks = Math.ceil((lead + 365) / 7);
  const byDay = Array(7).fill(0) as number[]; for (const d of detail.days) byDay[(new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7]++;
  const bestDay = byDay.indexOf(Math.max(...byDay)), topDay = Math.max(1, ...byDay);
  return (
    <View style={{ gap: 10 }}>
      <Card>
        <Text variant="eyebrow" tone="muted">Current streak</Text>
        <Text><Text style={{ fontFamily: fonts.display, fontSize: 40, color: c.cardInk }}>{detail.current}</Text><Text variant="label" tone="muted"> {detail.current === 1 ? 'day' : 'days'}{detail.current > 0 && !detail.readToday ? ' · read today to keep it' : ''}</Text></Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 8 }}>
          {detail.week.map((d) => <View key={d.date} style={{ alignItems: 'center', gap: 2 }}><Heart filled={d.read} size={28} /><Text variant="meta" tone={d.today ? 'card' : 'muted'} style={{ fontSize: 10 }}>{fmt(d.date, { weekday: 'short' })}</Text></View>)}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Text variant="meta" tone="muted">Personal best</Text><Text variant="heading">{detail.longest} <Text variant="meta" tone="muted">{detail.longest === 1 ? 'day' : 'days'}</Text></Text></View>
          <View style={{ flex: 1 }}><Text variant="meta" tone="muted">Reading days</Text><Text variant="heading">{detail.totalDays} <Text variant="meta" tone="muted">all time · {thisMonth} this month</Text></Text></View>
        </View>
        <View style={{ marginTop: 8, gap: 4 }}><Text variant="meta" tone="muted">{next ? `Next: ${next} days` : 'Every milestone reached'}</Text>{next ? <GlowBar value={toNext} /> : null}</View>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable accessibilityLabel="Previous month" hitSlop={10} onPress={() => setMonth(shiftMonth(month, -1))}><Text variant="title">‹</Text></Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}><Text variant="section">{fmt(first, { month: 'long', year: 'numeric' })}</Text><Text variant="meta" tone="muted">{readInMonth} reading {readInMonth === 1 ? 'day' : 'days'}</Text></View>
          <Pressable accessibilityLabel="Next month" hitSlop={10} onPress={() => setMonth(shiftMonth(month, 1))}><Text variant="title">›</Text></Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
          {WEEKDAYS.map((d, i) => <Text key={`w${i}`} variant="meta" tone="muted" center style={{ width: `${100 / 7}%` }}>{d}</Text>)}
          {Array.from({ length: offset }, (_, i) => <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 40 }} />)}
          {cells.map((d) => { const read = detail.days.has(d); return (
            <View key={d} style={{ width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center', opacity: d > today ? 0.35 : 1 }}>
              <Text variant="meta" style={{ fontSize: 10, fontFamily: d === today ? fonts.uiBold : fonts.uiMedium }} tone={d === today ? 'accent' : 'muted'}>{Number(d.slice(-2))}</Text>
              {read ? <Heart filled size={16} /> : <View style={{ height: 16 }} />}
            </View>); })}
        </View>
      </Card>

      <Card>
        <Text variant="section">Milestones</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {detail.milestones.map((m) => (
            <View key={m.days} style={{ alignItems: 'center', width: 58, paddingVertical: 6, borderRadius: 14, borderWidth: next === m.days ? 1.5 : 1, borderColor: m.reachedOn ? c.cardIcon2 : next === m.days ? c.cardAccent : withAlpha(c.cardMuted, 0.25), backgroundColor: m.reachedOn ? withAlpha(c.cardIcon2, 0.12) : 'transparent' }}>
              <Text variant="heading">{m.days}</Text>
              <Text variant="meta" tone="muted" style={{ fontSize: 9.5 }}>{m.reachedOn ? fmt(m.reachedOn, { month: 'short', day: 'numeric' }) : next === m.days ? `${m.days - detail.current} to go` : 'ahead'}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text variant="section">Longest runs</Text>
        {runs.length ? runs.map((r, i) => (
          <View key={r.start} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
            <Text variant="label" tone="muted" style={{ width: 14 }}>{i + 1}</Text>
            <View style={{ flex: 1 }}><View style={{ width: `${Math.max(8, Math.round((100 * r.length) / topRun))}%`, height: 10, borderRadius: 5, backgroundColor: c.cardIcon2 }} /></View>
            <Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>{r.length}d</Text>
            <Text variant="meta" tone="muted" style={{ width: 96, textAlign: 'right' }}>{r.length === 1 ? fmt(r.start, { month: 'short', day: 'numeric' }) : `${fmt(r.start, { month: 'short', day: 'numeric' })} – ${fmt(r.end, { month: 'short', day: 'numeric' })}`}</Text>
          </View>
        )) : <Text variant="meta" tone="muted">Your runs appear after your first sittings.</Text>}
      </Card>

      <Card>
        <Text variant="section">Your year in hearts</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 6 }}>
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {Array.from({ length: weeks }, (_, w) => (
              <View key={w} style={{ gap: 2 }}>
                {Array.from({ length: 7 }, (_, d) => { const date = shiftDate(heatStart, w * 7 + d), out = date < yearStart || date > today, read = detail.days.has(date); return <View key={d} style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: out ? 'transparent' : read ? c.cardIcon1 : withAlpha(c.cardMuted, 0.13) }} />; })}
              </View>
            ))}
          </View>
        </ScrollView>
        <Text variant="meta" tone="muted">{[...detail.days].filter((d) => d >= yearStart).length} reading days in the last 12 months</Text>
      </Card>

      <Card>
        <Text variant="section">Your reading days</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 60, marginTop: 6 }}>
          {byDay.map((n, i) => <View key={i} style={{ flex: 1, alignItems: 'center', gap: 2 }}><View style={{ width: '70%', height: Math.max(3, (n / topDay) * 44), borderRadius: 3, backgroundColor: n > 0 && i === bestDay ? c.cardIcon1 : withAlpha(c.cardIcon2, 0.55) }} /><Text variant="meta" tone="muted" style={{ fontSize: 10 }}>{WEEKDAYS[i]}</Text></View>)}
        </View>
        <Text variant="meta" tone="muted">{detail.totalDays ? `You read most on ${DAY_NAMES[bestDay]}s` : 'Your pattern appears after your first sitting'}</Text>
      </Card>
      <Text variant="meta" tone="muted" center>A day counts when at least one reading session is saved for it, timed or logged by hand. Today never breaks a streak before midnight.</Text>
    </View>
  );
}
