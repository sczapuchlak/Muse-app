import { CardSky } from '@native/components/CardSky';
import { lockedByConnection } from '@/lib/ritual-connection-rules';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, Line, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import { habitState, monthDates, monthKeys, share, square, squareLabel, type Square } from '@/lib/ritual-tracker';
import { ritualStreak, type RitualDefinition, type RitualState } from '@/lib/rituals';
import { ChoiceMenu, GradientText, mixColor, rem } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '@native/components/Text';
import { accentColor } from '@native/theme/accent';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * components/rituals/RitualTracker.tsx + Rituals.css, ported for phones:
 * - Month (layout "grid"): the paper habit tracker (.muse-mgrid) — habits down a sticky name column, every day across
 *   in 24px columns, a four-point star per day in the habit's group accent (scaled by level), a slash for missed,
 *   hatching for unscheduled, shaded weekends, today's column of light with the rainbow ring, the "Done" row of
 *   numbered day-ink circles and the "Month" met/decided column.
 * - Year (layout "focus", one ritual): the YearSheet "night sky of days" (months across, days down, a dot per day),
 *   then the three glance numbers, the Key and the Month review — stacked, as Rituals.css intends below 900px.
 * Same records, no copies.
 */
const dayInk = ['#f06fa3', '#f59a4a', '#f2c93b', '#7cc95a', '#5fb7e6', '#45c2a6', '#b685e0'];
const weekdayLetters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
const monthLong = (d: string) => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d.slice(0, 7)}-15T12:00:00Z`));
const monthShort = (key: string) => new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(`${key}-15T12:00:00Z`));
const STAR = 'M50 0L58 36L100 50L58 64L50 100L42 64L0 50L42 36Z';
const NAME = 128, COL = 24, ROW = 30, HEAD = 34, TOTAL = 54;

type Props = { state: RitualState; period: 'month' | 'year'; date: string; today: string; rituals: RitualDefinition[]; habitId: string; onHabit: (id: string) => void; onDate: (d: string) => void; onMonth: (d: string) => void; onEntry: (r: RitualDefinition, d: string) => void; onEdit: (r: RitualDefinition) => void };

/** rgba(...) → the same colour fully opaque (the today ring is drawn from --hover-start/middle/end). */
const opaque = (c: string) => c.replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgb($1,$2,$3)');

/** Rituals.css .muse-mgrid-dot::after (round 3): a four-point star, 150° from day 55% white → day → day 75% black, glowing. */
function Star({ size, color }: { size: number; color: string }) {
  const id = React.useId().replace(/:/g, '');
  return <View pointerEvents="none" style={{ width: size, height: size, shadowColor: color, shadowOpacity: 0.7, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } }}>
    <Svg width={size} height={size} viewBox="0 0 100 100"><Defs><SvgGradient id={`s${id}`} x1="0.25" y1="0.07" x2="0.75" y2="0.93"><Stop offset="0" stopColor={mixColor(color, 0.55, '#ffffff')} /><Stop offset="0.6" stopColor={color} /><Stop offset="1" stopColor={mixColor(color, 0.75, '#000000')} /></SvgGradient></Defs><Path d={STAR} fill={`url(#s${id})`} /></Svg>
  </View>;
}
/** repeating-linear-gradient(45deg, ink 0 1px, transparent 1px gap): diagonal hatching. */
function Hatch({ w, h, color, gap = 4, width = 1, radius = 0 }: { w: number; h: number; color: string; gap?: number; width?: number; radius?: number }) {
  const lines: React.ReactNode[] = [];
  for (let x = -h; x < w; x += gap) lines.push(<Line key={x} x1={x} y1={h} x2={x + h} y2={0} stroke={color} strokeWidth={width} />);
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, borderRadius: radius, overflow: 'hidden' }}><Svg width={w} height={h}>{lines}</Svg></View>;
}
/** .muse-today-ring: the conic rainbow ring (hover start → middle → end), 2px on small cells. */
function TodayRing({ w, h, radius }: { w: number; h: number; radius: number }) {
  const { theme } = useTheme(), id = React.useId().replace(/:/g, '');
  const cs = (theme.selected?.colors ?? [theme.c.primary, theme.c.secondary]).map(opaque);
  return <Svg pointerEvents="none" width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}><Defs><SvgGradient id={`t${id}`} x1="0" y1="0" x2="1" y2="1">{cs.map((c, i) => <Stop key={i} offset={i / Math.max(1, cs.length - 1)} stopColor={c} />)}</SvgGradient></Defs><Rect x={1} y={1} width={w - 2} height={h - 2} rx={radius} fill="none" stroke={`url(#t${id})`} strokeWidth={2} /></Svg>;
}

export function RitualTracker({ state, period, date, today, rituals, habitId, onHabit, onDate, onMonth, onEntry, onEdit }: Props) {
  const { theme } = useTheme();
  const c = theme.c;
  const slices = useMemo(() => new Map(rituals.map((r) => [r.id, habitState(state, r)])), [state, rituals]);
  const slice = (r: RitualDefinition) => slices.get(r.id) ?? habitState(state, r);
  const accentOf = (r: RitualDefinition) => accentColor(theme, state.groups.find((g) => g.id === r.groupId)?.accent);
  // .muse-tracker: the planning container card; padding --space-3 on phones.
  const card = { gap: 12, padding: 12, borderRadius: webCard, borderWidth: 1, borderColor: c.border, borderTopColor: 'rgba(255,255,255,.85)', backgroundColor: c.planningContainer } as const;
  const sheetHead = (title: string, sub: string, tracker: string, chips: string[]) => <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
      <View style={{ width: 12, height: 12, borderRadius: 6, marginRight: 10, backgroundColor: tracker, shadowColor: tracker, shadowOpacity: 1, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } }} />
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: rem(1.8), lineHeight: rem(1.8) * 1.15, color: c.text }}>{title} </Text>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: rem(1.05), lineHeight: rem(1.8) * 1.15, color: c.muted, marginLeft: 4 }}>{sub}</Text>
    </View>
    {chips.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{chips.map((t) => <Text key={t} style={{ paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: mixColor(tracker, 0.4), backgroundColor: mixColor(tracker, 0.14), fontFamily: fonts.ui, fontSize: rem(0.76), color: c.selectedText }}>{t}</Text>)}</View> : null}
  </View>;

  if (!rituals.length) return <Text variant="meta" tone="muted">Add a ritual to start a tracker.</Text>;

  if (period === 'month') {
    const days = monthDates(date), daily = rituals.filter((r) => r.type !== 'weekly-target');
    const doneBy = new Map(days.map((d) => [d, d <= today ? daily.reduce((n, r) => n + (square(slice(r), r, d, today).level === 4 ? 1 : 0), 0) : 0]));
    const total = [...doneBy.values()].reduce((a, b) => a + b, 0), best = Math.max(0, ...doneBy.values()), maxDay = Math.max(1, daily.length);
    const chips = [`${total} done this month`, ...(days.includes(today) ? [`today ${doneBy.get(today)} of ${daily.length}`] : []), ...(best ? [`best day ${best}`] : [])];
    const line = mixColor(c.text, 0.18), weekend = mixColor(c.text, 0.05), todayCol = mixColor(c.selectedBorder, 0.11);
    const colBg = (d: string) => d === today ? todayCol : [0, 6].includes(weekday(d)) ? weekend : 'transparent';
    const nameCell = (key: string, h: number, children: React.ReactNode, last = false) => <View key={key} style={{ height: h, justifyContent: 'center', paddingHorizontal: 12, borderRightWidth: 1, borderBottomWidth: last ? 0 : 1, borderColor: line }}>{children}</View>;
    const capsLabel = (t: string) => <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.68), letterSpacing: rem(0.68) * 0.14, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
    const slot = (r: RitualDefinition, d: string) => {
      const s = square(slice(r), r, d, today), cat = r.categories?.find((x) => x.id === s.category), ink = accentOf(r);
      const disabled = lockedByConnection(r, d) || s.status === 'unscheduled' || s.status === 'upcoming';
      const scale = s.level === 1 ? 0.45 : s.level === 2 ? 0.6 : s.level === 3 ? 0.8 : 1, op = s.level === 1 ? 0.75 : s.level === 2 ? 0.85 : 1;
      return <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${r.name}, ${d}: ${squareLabel(r, s, cat?.label)}`} disabled={disabled} onPress={() => { onDate(d); onEntry(r, d); }}
        style={{ width: COL, height: ROW, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderBottomWidth: 1, borderColor: line, backgroundColor: colBg(d), opacity: s.status === 'upcoming' ? 0.5 : 1 }}>
        {s.status === 'unscheduled' ? <Hatch w={COL - 5} h={ROW - 5} color={mixColor(c.text, 0.1)} radius={6} />
          : s.status === 'missed' ? <View style={{ width: 14, height: 2, borderRadius: 2, backgroundColor: mixColor(c.text, 0.55), transform: [{ rotate: '-45deg' }] }} />
            : s.level > 0 || cat ? <View style={{ opacity: op, transform: [{ scale: cat ? 1 : scale }] }}><Star size={18} color={cat?.color ?? ink} /></View> : null}
      </Pressable>;
    };
    return <View style={card}><CardSky radius={webCard} />
      {sheetHead('Habit tracker', monthLong(date), c.primary, chips)}
      <View style={{ flexDirection: 'row', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: line, backgroundColor: mixColor(c.surfaceSubtle, 0.65) }}>
        {/* .muse-mgrid-name stays put (position:sticky on phones) while the days scroll. */}
        <View style={{ width: NAME, backgroundColor: c.planningContainer }}>
          {nameCell('h', HEAD, capsLabel('Habits'))}
          {rituals.map((r) => nameCell(r.id, ROW, <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${r.name}`} onPress={() => onEdit(r)} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, marginRight: 8, backgroundColor: accentOf(r) }} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: c.text }}>{r.name}</Text></Pressable>))}
          {nameCell('f', ROW, capsLabel('Done'), true)}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={`Habit tracker, ${monthLong(date)}; swipe for more days`} style={{ flex: 1 }}>
          <View>
            <View style={{ flexDirection: 'row' }}>
              {days.map((d) => <Pressable key={d} accessibilityRole="button" accessibilityLabel={`Select ${d}`} onPress={() => onDate(d)} style={{ width: COL, height: HEAD, alignItems: 'center', justifyContent: 'center', gap: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: line, backgroundColor: [0, 6].includes(weekday(d)) ? weekend : 'transparent' }}>
                <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.66), lineHeight: rem(0.66) * 1.2, color: c.text }}>{weekdayLetters[(weekday(d) + 6) % 7]}</Text>
                <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.7), lineHeight: rem(0.7) * 1.2, color: d === today ? c.text : c.muted, fontVariant: ['tabular-nums'] }}>{Number(d.slice(8))}</Text>
                {d === today ? <TodayRing w={COL} h={HEAD} radius={8} /> : null}
              </Pressable>)}
              <View style={{ width: TOTAL, height: HEAD, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderColor: line }}><Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.62), letterSpacing: rem(0.62) * 0.1, textTransform: 'uppercase', color: c.muted }}>Month</Text></View>
            </View>
            {rituals.map((r) => { const sh = share(slice(r), r, days, today);
              return <View key={r.id} style={{ flexDirection: 'row' }}>{days.map((d) => slot(r, d))}
                <View style={{ width: TOTAL, height: ROW, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderColor: line }}><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted, fontVariant: ['tabular-nums'] }}>{sh.decided ? `${sh.met}/${sh.decided}` : '—'}</Text></View>
              </View>; })}
            <View style={{ flexDirection: 'row' }}>
              {days.map((d) => { const n = doneBy.get(d) ?? 0, ink = dayInk[(Number(d.slice(8)) - 1) % dayInk.length]!, fill = n / maxDay;
                return <View key={d} style={{ width: COL, height: ROW, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderColor: line, backgroundColor: colBg(d) }}>
                  {d <= today ? <View accessibilityLabel={`${n} done on ${d}`} style={{ minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 999, alignItems: 'center', justifyContent: 'center', ...(n ? { backgroundColor: mixColor(ink, fill, mixColor(c.text, 0.14)), shadowColor: ink, shadowOpacity: 0.6, shadowRadius: Math.max(1, fill * 100 / 12), shadowOffset: { width: 0, height: 0 } } : { borderWidth: 1, borderColor: line }) }}>
                    <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.68), color: n ? '#ffffff' : c.muted, ...(n ? { textShadowColor: 'rgba(0,0,0,.35)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } } : null) }}>{n}</Text>
                  </View> : null}
                </View>; })}
              <View style={{ width: TOTAL, height: ROW }} />
            </View>
          </View>
        </ScrollView>
      </View>
      {/* .muse-mgrid-key */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 }}>
        {([['done', 'Done'], ['partial', 'Partial'], ['missed', 'Missed'], ['off', 'Not scheduled'], ['row', 'One colour per habit, so its rhythm shows']] as const).map(([k, label]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {k === 'done' ? <Star size={14} color="#f06fa3" />
            : k === 'partial' ? <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#f2c93b' }} /></View>
              : k === 'missed' ? <View style={{ width: 14, height: 2, backgroundColor: mixColor(c.text, 0.55), transform: [{ rotate: '-45deg' }] }} />
                : k === 'off' ? <View style={{ width: 12, height: 12 }}><Hatch w={12} h={12} color={mixColor(c.text, 0.22)} gap={3} radius={3} /></View>
                  : <View style={{ flexDirection: 'row', width: 44, height: 12, borderRadius: 999, overflow: 'hidden' }}><View style={{ flex: 1, backgroundColor: c.chart2 }} /><View style={{ flex: 1, backgroundColor: c.chart4 }} /><View style={{ flex: 1, backgroundColor: c.chart1 }} /></View>}
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>{label}</Text>
        </View>)}
      </View>
    </View>;
  }

  // Year: Production's focus layout — one ritual at a time (Rituals.tsx offers no "All rituals" here).
  const habit = rituals.find((r) => r.id === habitId) ?? rituals[0]!;
  return <View style={{ gap: 12 }}>
    <ChoiceMenu label="Ritual" searchable value={habit.id} options={rituals.map((r) => ({ id: r.id, label: r.name }))} onSelect={onHabit} />
    <YearSheet ritual={habit} sliceState={slice(habit)} tracker={accentOf(habit)} date={date} today={today} onMonth={onMonth} card={card} head={sheetHead} />
  </View>;
}
const webCard = 20;

/** YearSheet: months across, days down; a dot per day ("night sky of days"), then glance, Key and Month review. */
function YearSheet({ ritual, sliceState, tracker, date, today, onMonth, card, head }: { ritual: RitualDefinition; sliceState: RitualState; tracker: string; date: string; today: string; onMonth: (d: string) => void; card: object; head: (title: string, sub: string, tracker: string, chips: string[]) => React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  const months = monthKeys(date), year = date.slice(0, 4), todayMonth = today.slice(0, 7), todayDay = Number(today.slice(8)), thisYear = today.startsWith(year);
  const days = useMemo(() => months.flatMap((m) => monthDates(`${m}-01`)), [months]);
  const cell = (d: string): { level: Square['level']; status: string; color?: string; categoryId?: string; label: string } => {
    if (d < ritual.startDate) return { level: 0, status: 'before', label: 'before this ritual began' };
    const s = square(sliceState, ritual, d, today), cat = ritual.categories?.find((x) => x.id === s.category);
    return { level: s.level, status: s.status, color: cat?.color, categoryId: cat?.id, label: squareLabel(ritual, s, cat?.label) };
  };
  const cells = new Map(days.map((d) => [d, cell(d)]));
  const counts = new Map<string, number>(); for (const p of cells.values()) if (p.categoryId) counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
  const yearShare = share(sliceState, ritual, days, today), streak = ritualStreak(sliceState, ritual, today);
  const review = (m: string) => {
    const dates = monthDates(`${m}-01`).filter((d) => d <= today && d >= ritual.startDate);
    if (!dates.length) return null;
    if (ritual.type === 'category') {
      const tally = new Map<string, number>(); for (const d of dates) { const id = cells.get(d)?.categoryId; if (id) tally.set(id, (tally.get(id) ?? 0) + 1); }
      const total = [...tally.values()].reduce((x, y) => x + y, 0), top = [...tally].sort((x, y) => y[1] - x[1])[0], cat = top && ritual.categories?.find((x) => x.id === top[0]);
      return cat ? { color: cat.color, ratio: total / dates.length, short: `${total}d`, tag: cat.label } : null;
    }
    const sh = share(sliceState, ritual, dates, today);
    return sh.decided ? { ratio: sh.ratio ?? 0, short: `${sh.met}/${sh.decided}` } as { color?: string; ratio: number; short: string; tag?: string } : null;
  };
  const chips = ritual.type === 'category' ? [`${[...counts.values()].reduce((a, b) => a + b, 0)} days logged`, `${ritual.categories?.length ?? 0} categories`] : [`${yearShare.met} of ${yearShare.decided} met`, ...(yearShare.ratio !== null ? [`${Math.round(yearShare.ratio * 100)}%`] : [])];
  if (streak.count > 0) chips.push(`${streak.count}-${streak.unit === 'weeks' ? 'week' : 'day'} streak`);
  const reviews = months.map((m) => ({ m, r: review(m) })).filter((x) => x.r), best = [...reviews].sort((a, b) => b.r!.ratio - a.r!.ratio)[0];
  const line = mixColor(c.text, 0.16), pop = c.pop ?? c.primary, R = 18, DAYCOL = 32;
  const fill = (level: number) => level >= 4 ? tracker : mixColor(tracker, level === 3 ? 0.74 : level === 2 ? 0.52 : 0.3);
  const dot = (d: string, p: ReturnType<typeof cell>) => {
    const lit = p.level > 0 || !!p.color, base = 14;
    const size = p.status === 'unscheduled' ? 7 : p.status === 'upcoming' ? 9 : base;
    return <View accessible accessibilityLabel={`${d}: ${p.label}`} style={{ width: size, height: size, borderRadius: size / 2,
      backgroundColor: lit ? (p.color ?? fill(p.level)) : p.status === 'missed' ? 'transparent' : p.status === 'unscheduled' ? mixColor(c.text, 0.04) : p.status === 'upcoming' ? mixColor(c.text, 0.05) : mixColor(c.text, 0.09),
      ...(p.status === 'missed' ? { borderWidth: 1.5, borderColor: mixColor(c.text, 0.3) } : null),
      ...((p.level >= 4 || p.color) ? { shadowColor: p.color ?? tracker, shadowOpacity: 0.65, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } } : null),
      ...(d === today ? { shadowColor: pop, shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } } : null) }}>
      {lit ? <CssGradient css="radial-gradient(circle at 35% 30%, rgba(255,255,255,.6), transparent 45%)" style={{ position: 'absolute', inset: 0, borderRadius: size / 2 }} /> : null}
      {d === today ? <TodayRing w={size} h={size} radius={size / 2 - 1} /> : null}
    </View>;
  };
  const caps = (t: string, size = 0.68, spacing = 0.16) => <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(size), letterSpacing: rem(size) * spacing, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;
  const panel = { gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: mixColor(tracker, 0.22, c.border), backgroundColor: mixColor(c.surfaceSubtle, 0.8), overflow: 'hidden' } as const;
  const panelWash = <CssGradient css={`linear-gradient(160deg, ${mixColor(tracker, 0.1)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />;
  const swatch = (kind: 'done' | 'partial' | 'missed' | 'empty' | 'off', color?: string) => <View style={{ width: 16, height: 16, borderRadius: ritual.type === 'category' ? 8 : 5, overflow: 'hidden',
    ...(kind === 'done' ? { backgroundColor: color ?? tracker } : kind === 'missed' ? { backgroundColor: mixColor(c.text, 0.06), borderWidth: 1, borderColor: mixColor(c.text, 0.18) } : kind === 'empty' ? { borderWidth: 1.5, borderColor: mixColor(tracker, 0.35, c.border) } : null) }}>
    {kind === 'done' ? <CssGradient css="linear-gradient(150deg, rgba(255,255,255,.32), transparent 60%)" style={{ position: 'absolute', inset: 0 }} /> : null}
    {kind === 'partial' ? <CssGradient css={`linear-gradient(90deg, ${mixColor(tracker, 0.3)}, ${tracker})`} style={{ position: 'absolute', inset: 0 }} /> : null}
    {kind === 'missed' ? <View style={{ position: 'absolute', left: -2, right: -2, top: 7, height: 2.4, backgroundColor: mixColor(c.text, 0.55), transform: [{ rotate: '-45deg' }] }} /> : null}
    {kind === 'off' ? <Hatch w={16} h={16} color={mixColor(c.text, 0.22)} width={1.5} /> : null}
  </View>;

  return <View style={card}><CardSky radius={webCard} />
    {head(ritual.name, year, tracker, chips)}
    {/* .muse-sheet: phones stack the sheet over its side panel (the 900px rule); 31 × 18px rows + the month row. */}
    <LinearGradient colors={theme.border.colors} locations={theme.border.locations} start={theme.border.start} end={theme.border.end} style={{ ...theme.lift, borderRadius: 14, padding: 1 }}>
    <View accessibilityLabel={`${ritual.name}, ${year}: months across, days down`} style={{ borderRadius: 13, overflow: 'hidden', backgroundColor: c.planningContainer }}><CardSky />
      <View style={{ position: 'absolute', inset: 0, backgroundColor: mixColor(c.surfaceSubtle, 0.6) }} />
      <CssGradient css={`radial-gradient(80% 60% at 70% 0%, ${mixColor(tracker, 0.1)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: DAYCOL }} />
        {months.map((m) => { const current = thisYear && m === todayMonth;
          return <Pressable key={m} accessibilityRole="button" accessibilityLabel={`${monthShort(m)}: open the month`} onPress={() => onMonth(`${m}-01`)} style={{ flex: 1, paddingVertical: 6, alignItems: 'center', backgroundColor: current ? mixColor(tracker, 0.18) : 'transparent' }}>
            <Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.74), letterSpacing: rem(0.74) * 0.08, color: current ? c.text : c.muted }}>{monthShort(m).slice(0, 1)}</Text></Pressable>; })}
      </View>
      {Array.from({ length: 31 }, (_, i) => <View key={i} style={{ flexDirection: 'row', height: R }}>
        <View style={{ width: DAYCOL, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 7 }}><Text style={{ fontFamily: thisYear && i + 1 === todayDay ? fonts.uiBold : fonts.ui, fontSize: rem(0.62), color: thisYear && i + 1 === todayDay ? c.text : c.muted, fontVariant: ['tabular-nums'] }}>{i + 1}</Text></View>
        {months.map((m) => { const d = `${m}-${String(i + 1).padStart(2, '0')}`, p = cells.get(d), cross = thisYear && (m === todayMonth || i + 1 === todayDay);
          return <View key={m} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: p && cross ? mixColor(tracker, 0.07) : 'transparent' }}>{p ? dot(d, p) : null}</View>; })}
      </View>)}
    </View>
    </LinearGradient>
    {/* .muse-sheet-glance */}
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {([[ritual.type === 'category' ? 'Days logged' : 'Met', ritual.type === 'category' ? String([...counts.values()].reduce((a, b) => a + b, 0)) : yearShare.ratio != null ? `${Math.round(yearShare.ratio * 100)}%` : '—'], ['Best month', best ? monthShort(best.m) : '—'], ['Streak', streak.count ? `${streak.count}${streak.unit === 'weeks' ? 'w' : 'd'}` : '—']] as const).map(([label, value]) => <View key={label} style={{ flex: 1, gap: 2, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.text, 0.04), overflow: 'hidden' }}>
        <CssGradient css={`radial-gradient(120% 90% at 100% 0%, ${mixColor(tracker, 0.22)}, transparent 65%)`} style={{ position: 'absolute', inset: 0 }} />
        {caps(label, 0.6, 0.12)}
        <GradientText fullWidth colors={[pop, c.primary, c.secondary]} fontFamily={fonts.editorial} fontSize={rem(1.6)}>{value}</GradientText>
      </View>)}
    </View>
    {/* .muse-sheet-panel Key */}
    <View style={panel}>{panelWash}{caps('Key')}
      {ritual.type === 'category' ? <View style={{ gap: 6 }}>{ritual.categories!.map((cat) => <View key={cat.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 10, backgroundColor: mixColor(c.background, 0.35) }}>{swatch('done', cat.color)}<Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.86), color: c.text }}>{cat.label}</Text><Text style={{ fontFamily: fonts.uiBold, fontSize: rem(0.86), color: c.text }}>{counts.get(cat.id) ?? 0} <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.68), color: c.muted }}>days</Text></Text></View>)}</View>
        : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, columnGap: 8 }}>{([['done', 'Complete'], ['partial', 'Partial'], ['missed', 'Missed'], ['empty', 'Not logged'], ['off', 'Not scheduled']] as const).map(([k, label]) => <View key={k} style={{ width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 10, backgroundColor: mixColor(c.background, 0.35) }}>{swatch(k)}<Text style={{ flex: 1, fontFamily: fonts.ui, fontSize: rem(0.78), color: c.text }}>{label}</Text></View>)}</View>}
    </View>
    {/* .muse-sheet-panel Month review */}
    <View style={panel}>{panelWash}{caps('Month review')}
      <View style={{ gap: 3 }}>{months.map((m) => { const r = review(m), current = thisYear && m === todayMonth;
        return <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 22 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${monthShort(m)}`} onPress={() => onMonth(`${m}-01`)} style={{ width: 38 }}><Text style={{ fontFamily: current ? fonts.uiBold : fonts.ui, fontSize: rem(0.78), color: current ? pop : c.muted }}>{monthShort(m)}</Text></Pressable>
          <View accessibilityRole="image" accessibilityLabel={r ? `${monthShort(m)}: ${r.short}` : `${monthShort(m)}: nothing yet`} style={{ flex: 1, height: 14, borderRadius: 999, backgroundColor: mixColor(c.text, 0.07), overflow: 'hidden', ...(current ? { borderWidth: 1, borderColor: mixColor(tracker, 0.5) } : null) }}>
            {r ? <View style={{ width: r.color ? '100%' : `${Math.max(8, Math.round(r.ratio * 100))}%`, height: '100%', borderRadius: 999, overflow: 'hidden', justifyContent: 'center', paddingLeft: 8, shadowColor: r.color ?? tracker, shadowOpacity: 0.6, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } }}>
              <CssGradient css={r.color ? `linear-gradient(90deg, ${mixColor(r.color, 0.8)}, ${r.color})` : `linear-gradient(90deg, ${mixColor(tracker, 0.55)}, ${tracker})`} style={{ position: 'absolute', inset: 0 }} />
              {r.tag ? <Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: rem(0.62), color: '#ffffff', textShadowColor: 'rgba(0,0,0,.4)', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>{r.tag}</Text> : null}
            </View> : null}
          </View>
          <Text style={{ width: 42, textAlign: 'right', fontFamily: fonts.ui, fontSize: rem(0.7), color: c.muted, fontVariant: ['tabular-nums'] }}>{r?.short ?? ''}</Text>
        </View>; })}</View>
    </View>
  </View>;
}
