import { CardSky } from '@native/components/CardSky';
import React, { useState } from 'react';
import { CoverImage } from '@native/components/CoverImage';
import { Image, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import type { Book, ReadingGoal, ReadingSession } from '@/lib/whimsy/models';
import { challengeFor, challengeProgress, challengeYears, type ChallengeProgress } from '@/lib/whimsy/reading-challenge';
import { goalProgress, goalWindow } from '@/lib/whimsy/books';
import { dateLabel } from '@/lib/dates';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { ChoiceMenu, GradientText, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { AtlasMark } from './kit';

/**
 * ReadingAtlas's .muse-atlas-challengecard on a phone: ReadingChallenge variant="full" over the "Your goals" panel, one
 * 22-radius card. Sizes and colours are Production's computed values at 390px.
 */
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function paceLine(p: ChallengeProgress) {
  if (p.reached) return p.done > p.target ? `Goal reached, and ${plural(p.done - p.target, 'bonus read')} on top.` : 'Goal reached. Every one of them counted.';
  if (!p.pace) return p.done ? `${plural(p.remaining, 'book')} to go.` : 'Your first finish will start the shelf.';
  const gap = Math.round(Math.abs(p.pace.difference));
  return p.pace.status === 'on-pace' ? 'Right on pace for the year.' : p.pace.status === 'ahead' ? `About ${plural(Math.max(1, gap), 'book')} ahead of an even pace.` : `An even pace would be about ${plural(Math.max(1, gap), 'book')} further, plenty of year left to wander.`;
}
const PERIODS: Record<ReadingGoal['period'], string> = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' };

function Ring({ percent }: { percent: number }) {
  const { theme } = useTheme();
  const r = 34, c = 2 * Math.PI * r;
  return <Svg width={96} height={96} viewBox="0 0 80 80" style={{ transform: [{ rotate: '-90deg' }] }}>
    <Circle cx={40} cy={40} r={r} fill="none" stroke={mixColor(theme.c.cardInk, 0.1)} strokeWidth={7} />
    <Circle cx={40} cy={40} r={r} fill="none" stroke={theme.c.secondary} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - percent / 100)} />
  </Svg>;
}

function Ghost({ label, onPress, icon, round }: { label: string; onPress: () => void; icon?: string; round?: boolean }) {
  const { theme } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ height: round ? 30 : 32, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: round ? 999 : 10, borderWidth: 1, borderColor: theme.c.border, backgroundColor: round ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.32)', opacity: pressed ? 0.7 : 1 })}>
    {icon ? <Icon name={icon} size={13} color={theme.c.cardInk} /> : null}<Text style={{ fontFamily: fonts.ui, fontSize: 14, color: theme.c.cardInk }}>{label}</Text>
  </Pressable>;
}

export function ChallengeCard({ books, sessions, goals, today, onEditChallenge, onAddGoal, onRemoveGoal, onOpenBook }: { books: Book[]; sessions: ReadingSession[]; goals: ReadingGoal[]; today: string; onEditChallenge: (year: string) => void; onAddGoal: () => void; onRemoveGoal: (goal: ReadingGoal) => void; onOpenBook?: (id: string) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [year, setYear] = useState(today.slice(0, 4));
  const goal = challengeFor(goals, year), p = goal ? challengeProgress(goal, books, year, today) : null;
  const years = challengeYears(goals, books, today);
  const muted = c.cardMuted;
  const sorted = [...goals].sort((a, b) => ['year', 'month', 'week', 'day'].indexOf(a.period) - ['year', 'month', 'week', 'day'].indexOf(b.period));
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(sorted.length / 3)), at = Math.min(page, pages - 1);
  return (
    <View style={{ ...theme.lift, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}><CardSky />
      <View style={{ paddingVertical: 14, paddingHorizontal: 16, gap: 10 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <GradientText colors={[c.pop, c.primary, c.secondary]} fontFamily={fonts.editorial} fontSize={30.4} height={34}>{year}</GradientText>
            <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, color: muted, marginBottom: 3 }}>READING CHALLENGE</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 5 }}>
            <ChoiceMenu label="Year" value={year} options={years.map((y) => ({ id: y, label: y }))} onSelect={setYear} variant="tool" />
            <Ghost label={goal ? 'Edit' : '+ Set a challenge'} onPress={() => onEditChallenge(year)} />
          </View>
        </View>
        {!p ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: muted }}>{year < today.slice(0, 4) ? 'No challenge was set for this year. Your finished reads still live in the Atlas.' : 'Choose how many books you’d like to finish this year. It’s an invitation, not an obligation.'}</Text> : <>
          <View style={{ gap: 14, alignItems: 'center' }}>
            <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ position: 'absolute' }}><Ring percent={p.percent} /></View>
              <Text style={{ fontFamily: fonts.editorialBold, fontSize: 30.4, lineHeight: 32, color: c.cardInk, fontVariant: ['tabular-nums'] }}>{p.done}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 13, color: muted }}>of {p.target}</Text>
            </View>
            <View style={{ alignSelf: 'stretch', alignItems: 'center' }}>
              <Text style={{ fontFamily: fonts.editorial, fontSize: 18.4, lineHeight: 27.6, color: muted, textAlign: 'center', marginBottom: 3 }}>{p.reached ? '✦ Challenge complete' : `${p.percent}% of your goal`}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: muted, textAlign: 'center' }}>{paceLine(p)}</Text>
              {!p.reached ? <Text style={{ marginTop: 4, fontFamily: fonts.ui, fontSize: 11.52, lineHeight: 17.28, color: muted, textAlign: 'center' }}>{plural(p.remaining, 'book')} remaining{goal?.recurs ? ' · from your yearly goal' : ''}</Text> : null}
            </View>
          </View>
          <View accessibilityLabel={`${p.done} finished reads of ${p.target}`} style={{ flexDirection: 'row', gap: 8, paddingBottom: 4 }}>
            {Array.from({ length: Math.min(Math.min(Math.max(p.target, p.done), 60), p.done, 4) }, (_, i) => { const r = p.reads[p.reads.length - 1 - i]!; return (
              <Pressable key={r.readId} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${r.title}${r.reread ? ', reread' : ''}, finished ${r.finishedOn}`} onPress={() => onOpenBook?.(r.bookId)} style={{ flex: 1, aspectRatio: 54 / 80, borderRadius: 6, overflow: 'hidden' }}>
                <CoverImage uri={r.coverUrl} style={{ width: '100%', height: '100%' }}
                  fallback={<LinearGradient colors={[c.secondary, c.primary]} start={{ x: 0.33, y: 0.03 }} end={{ x: 0.67, y: 0.97 }} style={{ flex: 1, padding: 4, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: fonts.editorialBoldItalic, fontSize: 8.8, lineHeight: 10.56, color: '#fff', textAlign: 'center' }}>{r.title}</Text></LinearGradient>} />
              </Pressable>); })}
            {p.done > 4 || p.remaining > 0 ? <View accessibilityLabel={p.done > 4 ? `and ${p.done - 4} more finished` : `${p.remaining} still to come`} style={{ flex: 1, aspectRatio: 54 / 80, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(c.cardInk, 0.26), borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 7, borderBottomRightRadius: 7, backgroundColor: mixColor(c.cardInk, 0.04), alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.editorialSemibold, fontSize: 16, lineHeight: 16, color: c.cardInk, fontVariant: ['tabular-nums'] }}>+{p.done > 4 ? p.done - 4 : p.remaining}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: 9.28, lineHeight: 13.92, color: muted }}>{p.done > 4 ? 'more' : 'to go'}</Text>
            </View> : null}
            {Array.from({ length: Math.max(0, 4 - Math.min(p.done, 4)) }, (_, i) => <View key={`pad${i}`} style={{ flex: 1 }} />)}
          </View>
        </>}
      </View>
      <View style={{ paddingVertical: 14, paddingHorizontal: 16, gap: 10, borderTopWidth: 1, borderColor: mixColor(c.cardInk, 0.1) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <AtlasMark title="Your goals" />
          <Text style={{ flex: 1, fontFamily: fonts.editorialSemibold, fontSize: 18.24, lineHeight: 21, color: c.cardInk }}>Your goals</Text>
          <Ghost round icon="plus" label="Goal" onPress={onAddGoal} />
        </View>
        {!sorted.length ? <Text style={{ fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, color: muted }}>No goals yet. Reading counts without one, too.</Text> : sorted.slice(at * 3, at * 3 + 3).map((g) => {
          const progress = goalProgress(g, books, sessions, today), w = goalWindow(g, today), percent = Math.min(100, Math.round((progress / g.target) * 100));
          return <View key={g.id} style={{ paddingVertical: 8, paddingHorizontal: 10, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ flex: 1, fontFamily: fonts.uiBold, fontSize: 14.4, lineHeight: 21.6, color: c.cardInk }}>{PERIODS[g.period]} · {g.target} {g.unit}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <GradientText colors={[c.pop, c.secondary]} fontFamily={fonts.editorialBold} fontSize={20} height={25}>{String(Math.round(progress))}</GradientText>
                <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 12.8, color: muted }}> / {g.target}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove the ${PERIODS[g.period].toLowerCase()} goal`} hitSlop={8} onPress={() => onRemoveGoal(g)} style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={12} color={muted} /></Pressable>
            </View>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={{ height: 8, borderRadius: 999, backgroundColor: mixColor(c.cardInk, 0.1), overflow: 'hidden' }}>
              <LinearGradient colors={['#2aa58a', '#9bd36a', '#e8d86a', '#d0369a']} locations={[0, 0.45, 0.65, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 999, width: `${percent ? Math.max(percent, 3) : 0}%`, boxShadow: `0 0 10px ${mixColor(c.primary, 0.45)}` }} />
            </View>
            <Text style={{ fontFamily: fonts.ui, fontSize: 11.2, lineHeight: 16.8, color: muted }}>{percent >= 100 ? 'Goal reached ✦' : `${percent}%`} · {dateLabel(w.start)} – {dateLabel(w.end)}</Text>
          </View>;
        })}
        {pages > 1 ? <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
          <Pressable accessibilityLabel="Earlier goals" disabled={at === 0} onPress={() => setPage(at - 1)} style={{ opacity: at === 0 ? 0.4 : 1, padding: 6 }}><Text>‹</Text></Pressable>
          <Pressable accessibilityLabel="Later goals" disabled={at >= pages - 1} onPress={() => setPage(at + 1)} style={{ opacity: at >= pages - 1 ? 0.4 : 1, padding: 6 }}><Text>›</Text></Pressable>
        </View> : null}
      </View>
    </View>
  );
}
