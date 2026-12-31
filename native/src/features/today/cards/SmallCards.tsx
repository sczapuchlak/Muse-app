import { isHidden } from '@/lib/module-visibility';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { dateLabel } from '@/lib/dates';
import { featuredMantras, parseContent } from '@/lib/inner-compass/modules';
import { rangeLabel } from '@/lib/inner-compass/stories';
import { addDays, streak, weekDays, weekStart } from '@/lib/journal/stats';
import { fortuneById } from '@/lib/whimsy/fortunes';
import { hiddenWhimsyExperiences } from '@/lib/module-visibility';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MUSE_STAR_PATH, MuseButton, MuseStar, mixColor, rem } from '@native/components/MusePrimitives';
import { supabase } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/preview';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { openModule } from '@native/navigation/openModule';
import { useBooks } from '@native/features/books/shared';
import { CardDescription, CardHeading, DailyCard, GhostButton } from '../DailyCard';

/** Dreamscapes / Daily Fortune use a plain .muse-card-header: the title with a small prismatic star. */
function StarTitle({ title }: { title: string }) {
  const theme = cardColors(useTheme().theme);
  return <View accessibilityRole="header" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.18), color: theme.c.text }}>{title}</Text><MuseStar size={15} /></View>;
}

/** components/whimsy/DreamDayviewWidget.tsx: opt-in; the day's dream count or an invitation. Never copies an entry. */
export function DreamsCard({ date }: { date: string }) {
  const { records } = useBooks();
  if (!records?.widgets.some((w) => w.experience === 'dreamscapes' && w.enabled)) return null;
  const count = records.dreams.filter((d) => d.date === date).length;
  return (
    <DailyCard>
      <StarTitle title="Dreamscapes" />
      <CardDescription>{count ? `${count} ${count === 1 ? 'dream' : 'dreams'} recorded for ${dateLabel(date)}.` : 'A place for what you remember from sleep.'}</CardDescription>
      <View style={{ marginTop: 8 }}><GhostButton label={`${count ? 'Open Dream Diary' : 'Capture a Dream'} →`} href="/dreams" /></View>
    </DailyCard>
  );
}

/** components/whimsy/FortuneDayviewWidget.tsx: the day's fortune cookie, if assigned. */
export function FortuneCard({ date }: { date: string }) {
  const { records } = useBooks();
  if (hiddenWhimsyExperiences.has('fortunes') || !records?.widgets.some((w) => w.experience === 'fortunes' && w.enabled)) return null;
  const a = records.fortunes.find((f) => f.date === date && f.kind === 'cookie' && (!f.slot || f.slot === 'daily'));
  const content = fortuneById((a?.content as { contentId?: string } | undefined)?.contentId ?? '');
  return (
    <DailyCard>
      <StarTitle title="Daily Fortune" />
      <CardDescription>{content?.body ?? 'A little mystery is waiting in Whimsy.'}</CardDescription>
      <View style={{ marginTop: 8 }}><GhostButton label={`${content ? 'Visit the cabinet' : 'Open your fortune'} →`} href="/dreams" /></View>
    </DailyCard>
  );
}

type Chapter = { id: string; title: string; word: string; startsOn: string | null; endsOn: string | null; mantras: string[] } | null;
/** components/envision/compass/stories/ChapterDayviewWidget.tsx: opt-in primary Chapter — title, word, a featured mantra. */
export function ChapterCard() {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view, setView] = useState<Chapter>(null);
  useEffect(() => {
    // supabase() is the isolated local adapter in sample mode, so the same query reads the sample Chapter.
    let live = true;
    if (isHidden('inner-compass')) return;
    (async () => {
      const client = supabase();
      const ch = await client.from('inner_chapters').select('id,title,word,starts_on,ends_on').eq('is_primary', true).eq('show_on_daily', true).is('archived_at', null).is('closed_at', null).limit(1).maybeSingle();
      const d = ch.data as { id: string; title: string; word: string; starts_on: string | null; ends_on: string | null } | null;
      if (!live || ch.error || !d) return;
      const m = await client.from('inner_modules').select('type,content').eq('chapter_id', d.id).eq('type', 'mantras');
      const mantras = m.error ? [] : featuredMantras(((m.data ?? []) as { content: unknown }[]).map((x) => parseContent('mantras', x.content as never))).map((i) => i.text as string);
      if (live) setView({ id: d.id, title: d.title, word: d.word, startsOn: d.starts_on, endsOn: d.ends_on, mantras });
    })().catch(() => undefined);
    return () => { live = false; };
  }, []);
  if (!view) return null;
  const mantra = view.mantras.length ? view.mantras[new Date().getDate() % view.mantras.length] : '';
  return (
    <DailyCard tone={1}>
      <CardHeading title="My chapter" icon="envision" />
      <Text style={{ fontFamily: fonts.displayRegular, fontSize: rem(1.45), lineHeight: rem(1.45) * 1.1, color: c.text }}>{view.title}</Text>
      {view.word && view.word !== view.title ? <Text style={{ marginTop: 4, fontFamily: fonts.uiSemibold, fontSize: rem(0.85), letterSpacing: rem(0.85) * 0.38, textTransform: 'uppercase', color: c.secondary }}>{view.word}</Text> : null}
      {mantra ? <Text style={{ marginTop: 10, marginBottom: 2, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: c.secondary, fontFamily: fonts.displayRegular, fontSize: rem(1), lineHeight: rem(1) * 1.5, color: c.text }}>“{mantra}”</Text> : null}
      <CardDescription>{rangeLabel(view.startsOn, view.endsOn)}</CardDescription>
      <View style={{ marginTop: 8 }}><GhostButton label="Open the chapter →" href="/envision?view=inner-compass&realm=chapters" /></View>
    </DailyCard>
  );
}

const weekdayLetter = (d: string) => new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`)).slice(0, 1);
/** components/journal/JournalArt.tsx WeekConstellation: the week as a rising arc of stars, lit on written days. */
export function WeekConstellation({ days, written, today, width }: { days: string[]; written: ReadonlySet<string>; today: string; width?: number }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const pts = days.map((_, i) => ({ x: 14 + i * 32, y: 40 - Math.sin((i / 6) * Math.PI) * 22 + (i % 2 ? 4 : -2) }));
  const lit = days.map((d) => written.has(d));
  const inks = [c.chart1, c.chart2, c.chart3, c.chart4, c.chart5, c.chart6, c.chart7];
  return (
    <View style={{ width: width ?? '100%', aspectRatio: 220 / 64 }}><Svg width="100%" height="100%" viewBox="0 0 220 64" accessibilityLabel={`This week: ${lit.filter(Boolean).length} of 7 days written`}>
      {pts.slice(1).map((p, i) => <Line key={i} x1={pts[i]!.x} y1={pts[i]!.y} x2={p.x} y2={p.y} stroke={lit[i] && lit[i + 1] ? mixColor(c.secondary, 0.7) : mixColor(c.text, 0.18)} strokeWidth={lit[i] && lit[i + 1] ? 1.2 : 0.8} strokeDasharray={lit[i] && lit[i + 1] ? undefined : '2 3'} />)}
      {days.map((d, i) => {
        const { x, y } = pts[i]!, on = lit[i], h = on ? 15 : 7;
        return (
          <G key={d}>
            {d === today ? <Circle cx={x} cy={y} r={9} fill="none" stroke={mixColor(c.primary, 0.6)} strokeWidth={1} /> : null}
            <Path d={MUSE_STAR_PATH} transform={`translate(${x - h * 0.3} ${y - h / 2}) scale(${h / 40})`} fill={on ? inks[i]! : mixColor(c.text, 0.28)} />
            <SvgText x={x} y={62} textAnchor="middle" fontSize={7} fill={d === today ? c.text : c.muted} fontFamily={fonts.uiSemibold}>{weekdayLetter(d)}</SvgText>
          </G>
        );
      })}
    </Svg></View>
  );
}

/**
 * components/journal/JournalDayviewWidget.tsx: opt-in door to the Journal — Written today / Not yet today, the streak
 * with its flame, the week constellation, and Keep writing / Open entry / New entry / Start writing. Never shows words.
 */
export function JournalCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view, setView] = useState<{ today: { id: string; status: string }[]; written: Set<string> } | null>(null);
  useEffect(() => {
    if (PREVIEW) { setView({ today: [], written: new Set([addDays(date, -1), addDays(date, -2)]) }); return; }
    let live = true;
    (async () => {
      const client = supabase();
      const p = await client.from('journal_preferences').select('show_on_daily').maybeSingle();
      if (!live || p.error || !(p.data as { show_on_daily?: boolean } | null)?.show_on_daily) return;
      const [t, d] = await Promise.all([
        client.from('journal_conversations').select('id,status').eq('local_date', date).gt('user_words', 0).neq('status', 'draft').order('last_message_at', { ascending: false }).limit(6),
        client.rpc('journal_days' as never, { p_from: addDays(date, -90) } as never),
      ]);
      const written = new Set(((d.data ?? []) as { local_date: string }[]).map((x) => x.local_date));
      if (live) setView({ today: ((t.data ?? []) as { id: string; status: string }[]), written });
    })().catch(() => undefined);
    return () => { live = false; };
  }, [date]);
  if (!view) return null;
  const days = weekDays(weekStart(date)), run = streak(view.written, date);
  const done = view.today.length > 0, open = view.today.find((e) => e.status === 'active'), latest = open ?? view.today[0];
  const success = c.success;
  const go = (id?: string) => (id ? router.push({ pathname: '/journal/[id]', params: { id } }) : openModule('/journal'));
  return (
    <DailyCard tone={5}>
      <CardHeading title="Journal" icon="journal" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 5, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: done ? mixColor(success, 0.5) : c.border, backgroundColor: done ? mixColor(success, 0.14) : mixColor(c.text, 0.04) }}>
          {done ? <Icon name="check" size={14} color={success} /> : <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: c.muted }} />}
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.84), color: done ? c.text : c.muted }}>{done ? 'Written today' : 'Not yet today'}</Text>
        </View>
        {run > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Svg width={12} height={16} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d="M50 0L72 30L92 55L85 85L50 100L15 85L8 55L30 32Z" fill="#ff9a3d" /></Svg>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.84), color: c.muted }}><Text style={{ fontFamily: fonts.editorial, fontSize: rem(1.3), color: c.text }}>{run}</Text> {run === 1 ? 'day' : 'days'} in a row</Text>
          </View>
        ) : null}
      </View>
      <View style={{ alignSelf: 'stretch', marginTop: 8 }}><WeekConstellation days={days} written={view.written} today={date} /></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {done && latest ? <>
          <MuseButton primary onPress={() => go(latest.id)} style={{ height: 42, minHeight: 42 }}><Icon name={open ? 'edit' : 'journal'} size={15} color={c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.onAccent }}>{open ? 'Keep writing' : 'Open entry'}</Text></MuseButton>
          <MuseButton onPress={() => go()} style={{ height: 42, minHeight: 42 }}><Icon name="plus" size={14} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>New entry</Text></MuseButton>
        </> : <MuseButton primary onPress={() => go()} style={{ height: 42, minHeight: 42 }}><Icon name="edit" size={15} color={c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.onAccent }}>Start writing</Text></MuseButton>}
      </View>
    </DailyCard>
  );
}
