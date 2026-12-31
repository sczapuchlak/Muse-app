import { setMealTotals, useMealTotals } from './mealTotals';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, Switch } from 'react-native';
import { Screen, Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { DraggableList, moved } from '@native/components/DraggableList';
import { rem, webRadius } from '@native/components/MusePrimitives';
import { stores, useModule, refresh } from '@native/data/stores';
import { useDay, useSelectedDate } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { skyTheme, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { DailyEditHeader } from './DailyEditHeader';
import { dailyCards, defaultPhoneOrder, phoneHidden, phoneList, useDailyLayout, type DailyCardKey, type DailyLayout } from './layout';
import { PrioritiesCard } from './cards/PrioritiesCard';
import { ScheduleCard } from './cards/ScheduleCard';
import { LittleRitualsCard } from './cards/LittleRitualsCard';
import { WaterCard } from './cards/WaterCard';
import { MovementCard } from './cards/MovementCard';
import { GoalsGlanceCard } from './cards/GoalsGlanceCard';
import { MealsCard } from './cards/MealsCard';
import { MoodCard } from './cards/MoodCard';
import { DayPulseCard } from './cards/DayPulseCard';
import { DayInThreeCard } from './cards/DayInThreeCard';
import { CosmicForecastCard } from './cards/CosmicForecastCard';
import { BookshelfCard } from './cards/BookshelfCard';
import { ChapterCard, DreamsCard, FortuneCard, JournalCard } from './cards/SmallCards';

/**
 * components/DailyEdit.tsx on a phone: the header, "The Daily Edit" with Arrange, then every card in the account's saved
 * one-column order with phone-hidden cards left out. Each card owns its data and saving, exactly as on the web.
 */
export function DailyEditScreen() {
  const theme = skyTheme(useTheme().theme);
  const c = theme.c;
  const profile = useProfile();
  const sel = useSelectedDate();
  const date = sel.date;
  const [plannerView, planner] = useModule(stores.planner);
  const [, rituals] = useModule(stores.rituals);
  const [, wellness] = useModule(stores.wellness);
  const daily = useDay(date);
  const { layout, save, error } = useDailyLayout();
  const [arranging, setArranging] = useState(false);
  const priorityTaskIds = daily.day.priorities.flatMap((p) => (p.task_id ? [p.task_id] : []));
  const cards: Partial<Record<DailyCardKey, React.ReactNode>> = {
    forecast: <CosmicForecastCard date={date} today={sel.today} />,
    books: <BookshelfCard date={date} />,
    dreams: <DreamsCard date={date} />,
    fortune: <FortuneCard date={date} />,
    chapter: <ChapterCard />,
    journal: <JournalCard date={date} />,
    priorities: <PrioritiesCard date={date} />,
    schedule: <ScheduleCard date={date} priorityTaskIds={priorityTaskIds} />,
    rituals: <LittleRitualsCard date={date} today={sel.today} />,
    water: <WaterCard date={date} />,
    movement: <MovementCard date={date} />,
    goals: <GoalsGlanceCard date={date} today={sel.today} />,
    meals: <MealsCard date={date} />,
    mood: <MoodCard date={date} />,
    pulse: <DayPulseCard date={date} />,
    dayInThree: <DayInThreeCard date={date} />,
  };
  const hidden = phoneHidden(layout);
  return (
    <Screen bare loose title="Today" refreshing={!!plannerView.refreshing} contentGap={8}
      onRefresh={() => { refresh(planner); refresh(rituals); refresh(wellness); void daily.store.load(date, true); }}>
      <DailyEditHeader date={date} today={sel.today} firstName={profile.firstName} timeZone={profile.timeZone} onChange={sel.set} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: rem(1.35), letterSpacing: -0.2, color: c.text }}>The Daily Edit</Text>
        <Pressable accessibilityRole="button" onPress={() => { tap(); setArranging(true); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 10, borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.border : 'transparent' })}>
          <Icon name="grip" size={15} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>Arrange</Text>
        </Pressable>
      </View>
      {error ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{error}</Text> : null}
      {phoneList(layout).filter((k) => !hidden.includes(k)).map((k) => cards[k] ? <React.Fragment key={k}>{cards[k]}</React.Fragment> : null)}
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted, textAlign: 'center', paddingTop: 4 }}>Your daily entries, plan, meals, hydration and movement save to your account.</Text>
      <ArrangeSheet visible={arranging} layout={layout} onCancel={() => setArranging(false)} onDone={(next) => { setArranging(false); void save(next); }} />
    </Screen>
  );
}

/** DailyArrange in phone mode: one column, drag by the handle or use the arrows; the eye hides a card on the phone only. */
function ArrangeSheet({ visible, layout, onCancel, onDone }: { visible: boolean; layout: DailyLayout; onCancel: () => void; onDone: (l: DailyLayout) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [order, setOrder] = useState<DailyCardKey[]>(phoneList(layout));
  const [hidden, setHidden] = useState<DailyCardKey[]>(phoneHidden(layout));
  const [holding, setHolding] = useState(false);
  const mealTotals = useMealTotals();
  React.useEffect(() => { if (visible) { setOrder(phoneList(layout)); setHidden(phoneHidden(layout)); } }, [visible, layout]);
  const isDefault = useMemo(() => order.join() === defaultPhoneOrder.join() && !hidden.length, [order, hidden]);
  const move = (from: number, to: number) => { if (to < 0 || to >= order.length) return; setOrder(moved(order, from, to)); };
  return (
    <Sheet visible={visible} scrollEnabled={!holding} title="Arrange the Daily Edit" onClose={onCancel} onDone={() => onDone({ ...layout, phone: order, phoneHidden: hidden })} doneLabel="Done">
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), lineHeight: rem(0.8) * 1.5, color: c.muted }}>Arranging your phone view: one column, top to bottom. Drag a card by its handle or use the arrows; the eye hides a card on your phone only. Your computer keeps its own two-column layout.</Text>
      <Pressable accessibilityRole="button" disabled={isDefault} onPress={() => { setOrder(defaultPhoneOrder); setHidden([]); }} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', opacity: isDefault ? 0.4 : 1 }}><Text style={{ fontFamily: fonts.uiMedium, color: c.link }}>Reset</Text></Pressable>
      <DraggableList items={order} keyOf={(k) => k} onMove={move} onDragging={setHolding} render={(k, i) => {
        const card = dailyCards.find((x) => x.key === k)!;
        const off = hidden.includes(k);
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 10, marginVertical: 3, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, opacity: off ? 0.55 : 1 }}>
            <Icon name={card.icon} size={16} color={c.text} />
            <Text style={{ flex: 1, fontFamily: fonts.uiMedium, fontSize: rem(0.88), color: c.text }}>{card.label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Move ${card.label} up`} disabled={i === 0} onPress={() => move(i, i - 1)} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center', opacity: i === 0 ? 0.3 : 1 }}><Text style={{ color: c.muted }}>↑</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Move ${card.label} down`} disabled={i === order.length - 1} onPress={() => move(i, i + 1)} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center', opacity: i === order.length - 1 ? 0.3 : 1 }}><Text style={{ color: c.muted }}>↓</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${off ? 'Show' : 'Hide'} ${card.label} on your phone`} onPress={() => setHidden(off ? hidden.filter((x) => x !== k) : [...hidden, k])} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={off ? 'eye-off' : 'eye'} size={17} color={off ? c.muted : c.text} />
            </Pressable>
          </View>
        );
      }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingTop: 6 }}>
        <Text style={{ flex: 1, fontFamily: fonts.uiMedium, fontSize: rem(0.84), color: c.text }}>Show calories and protein on Meals</Text>
        <Switch accessibilityLabel="Show calories and protein on Meals" value={mealTotals} onValueChange={setMealTotals} trackColor={{ true: theme.c.selectedBorder }} />
      </View>
    </Sheet>
  );
}
