import React from 'react';
import { Pressable, View } from 'react-native';
import { mealLabels, mealSlots, type MealSlot } from '@/lib/models';
import { createMealAssignment, dailyNutrition, mealsFor, nutritionFields, nutritionLabels } from '@/lib/nourish';
import { Text } from '@native/components/Text';
import { tap } from '@native/components/Controls';
import { rem } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { openModule } from '@native/navigation/openModule';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardHeading, DailyCard, GhostButton, ModuleBadge } from '../DailyCard';
import { EditableText } from '../controls';
import { useMealTotals } from '../mealTotals';

const DAILY_MEAL_PREVIEW = 2;
const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/**
 * components/MealsCard.tsx: Meals. The Wellness badge and Manage beside the title; one row per meal slot (.meal-item: the
 * 0.72rem pink-ink label, then up to two editable meals or an "Add …" field, and "+ N more" past two); the compact daily
 * nutrition total beneath when any meal has nutrition. Her Dec 18 calls: each label sits on the same line as its meal,
 * and the nutrition total shows only when switched on in Arrange (off by default). Same Wellness store and meal actions as Muse Web.
 */
export function MealsCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view, store] = useModule(stores.wellness);
  const state = view.state, totals = useMealTotals();
  const plan = `/wellness?tab=plan&date=${date}`;
  const meal = (action: Parameters<typeof store.dispatch>[0]) => store.dispatch(action);
  const add = (slot: MealSlot, title: string) => {
    if (!title.trim()) return;
    const order = mealsFor(state, date, slot).length;
    meal({ kind: 'meal', action: { type: 'assignment/save', assignment: { ...createMealAssignment(title, date, slot, crypto.randomUUID(), new Date().toISOString()), order } } });
  };
  return (
    <DailyCard>
      <CardHeading title="Meals" icon="meals" actions={<><ModuleBadge module="nourish" /><GhostButton tight label="Manage" accessibilityLabel="Manage meals" href={plan} /></>} />
      <View accessibilityRole="list" style={{ marginTop: 6 }}>
        {mealSlots.map((slot, i) => {
          const meals = mealsFor(state, date, slot);
          return (
            <View key={slot} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2, borderTopWidth: i ? 1 : 0, borderTopColor: c.divider }}>
              <Text style={{ width: 70, fontFamily: fonts.uiMedium, fontSize: rem(0.72), color: c.inkPop }}>{mealLabels[slot]}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                {meals.slice(0, DAILY_MEAL_PREVIEW).map((m) => (
                  <EditableText key={m.id} value={m.title} label={`Edit ${mealLabels[slot].toLowerCase()}`} allowEmpty placeholder={`Add ${slot}`} style={{ fontSize: rem(0.84) }}
                    onSave={(title) => { if (!title.trim()) meal({ kind: 'meal', action: { type: 'assignment/remove', id: m.id } }); else meal({ kind: 'meal', action: { type: 'assignment/save', assignment: { ...m, title, savedMealId: title === m.title ? m.savedMealId : undefined } } }); }} />
                ))}
                {!meals.length ? <EditableText value="" label={`Add ${slot}`} allowEmpty placeholder={`Add ${slot === 'snacks' ? 'snack' : slot}`} style={{ fontSize: rem(0.84) }} onSave={(title) => add(slot, title)} /> : null}
                {meals.length > DAILY_MEAL_PREVIEW ? (
                  <Pressable accessibilityRole="link" onPress={() => { tap(); openModule(plan); }} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
                    <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.72), color: c.muted }}>+ {meals.length - DAILY_MEAL_PREVIEW} more</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
      {totals ? <CompactNutrition date={date} /> : null}
    </DailyCard>
  );
}

/** components/nourish/DailyNutrition.tsx, compact: the first two known totals, only when a meal has nutrition. */
function CompactNutrition({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const [view] = useModule(stores.wellness);
  const meals = mealsFor(view.state, date);
  const total = dailyNutrition(meals);
  if (!total.trackedMeals) return null;
  const fields = nutritionFields.filter((f) => total.fields[f].value !== null).slice(0, 2);
  return (
    <View accessibilityLabel="Daily nutrition totals" style={{ marginTop: 'auto', paddingTop: 12, borderTopWidth: 1, borderTopColor: c.divider }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, rowGap: 4 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.72), color: c.text }}>{total.complete ? 'Daily total' : 'Known daily total'}</Text>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.65), color: c.muted }}>{total.trackedMeals} of {total.mealCount} meals with data{!total.complete ? ' · Incomplete' : ''}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
        {fields.map((f) => {
          const { value, trackedMeals } = total.fields[f];
          return (
            <View key={f} accessibilityLabel={`${nutritionLabels[f]} ${value === null ? 'unknown' : format.format(value)}, ${trackedMeals} of ${total.mealCount} meals tracked`} style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.62), color: c.muted }}>{nutritionLabels[f]}</Text>
              <Text style={{ marginTop: 4, fontFamily: fonts.uiSemibold, fontSize: rem(0.94), color: c.text, fontVariant: ['tabular-nums'] }}>
                {value === null ? '—' : format.format(value)}{value !== null ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.65), color: c.muted }}> {f === 'calories' ? 'kcal' : 'g'}</Text> : null}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
