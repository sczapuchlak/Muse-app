import { openModule } from '@native/navigation/openModule';
import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ModuleTabs, moduleTabs } from '@native/navigation/moduleTabs';
import { Alert, View } from 'react-native';
import { defaultWaterSettings, formatWaterAmount, parseWaterAmount } from '@/lib/water';
import { mealSlots, mealLabels, type MealSlot, type DailyMealAssignment } from '@/lib/models';
import { movementStatus, movementStatuses, type MovementStatus } from '@/lib/movement-status';
import { createGroceryItem, groceryItemsFor } from '@/lib/nourish';
import { Screen, Section, Sheet, DateStepper } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Check, Chip, Field, IconButton, Progress, Row, Segmented } from '@native/components/Controls';
import { Empty, ErrorState, Loading, SaveStatus } from '@native/components/Feedback';
import { IconTile } from '@native/components/Icon';
import { stores, useModule, refresh } from '@native/data/stores';
import { useToday, useSelectedDate, relativeDay } from '@native/data/hooks';

import { Goals } from './Goals';
import { WellnessWeek } from './Week';
import { WellnessTrends } from './Trends';
import { MealLibrary } from './MealLibrary';
import { MealOccurrence } from './MealOccurrence';
import { GroceryEditor } from './GroceryEditor';
import type { GroceryItem } from '@/lib/nourish';

type WStore = ReturnType<typeof stores.wellness>;
type WView = ReturnType<WStore['getSnapshot']>;
type Tab = 'goals' | 'plan' | 'grocery';

/** Wellness: water, movement and meals for a day, plus the grocery list. One store, one revision. */
export function WellnessScreen() {
  const sel = useSelectedDate();
  const { tab: raw } = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = raw === 'plan' || raw === 'grocery' ? raw : 'goals';
  const [view, store] = useModule(stores.wellness);
  return (
    <Screen title="Wellness" back actions={<><SaveStatus view={view} /><IconButton icon="mood" label="Mood" onPress={() => openModule('/mood')} /></>}
      toolbar={<View style={{ gap: 8 }}>
        <ModuleTabs tabs={moduleTabs.wellness} current={tab} />
        {tab === 'plan' ? <DateStepper label={relativeDay(sel.date, sel.today)} isToday={sel.isToday} onPrev={sel.prev} onNext={sel.next} onToday={sel.goToday} /> : null}
      </View>}
      onRefresh={() => refresh(store)}>
      {!view.loaded && !view.error ? <Loading /> : null}
      {view.error ? <ErrorState message={view.error} onRetry={() => store.retry()} onDiscard={view.conflict ? () => void store.discard() : undefined} /> : null}
      {view.loaded && tab === 'goals' ? <><Goals state={view.state} store={store} date={sel.date} today={sel.today}/><WellnessWeek state={view.state} store={store} date={sel.date} today={sel.today} onDate={sel.set} renderDay={date=><><Water date={date} view={view} store={store}/><Movement date={date} view={view} store={store}/></>}/><WellnessTrends state={view.state} today={sel.today}/></> : null}
      {view.loaded && tab === 'plan' ? <><Meals date={sel.date} view={view} store={store}/><MealLibrary state={view.state} store={store}/></> : null}
      {view.loaded && tab === 'grocery' ? <Grocery view={view} store={store} /> : null}
    </Screen>
  );
}

function Water({ date, view, store }: { date: string; view: WView; store: WStore }) {
  const settings = view.state.waterSettings ?? defaultWaterSettings;
  const day = view.state.water.find((d) => d.date === date);
  const total = day?.total ?? 0, goal = day?.goal ?? settings.goal, unit = day?.unit ?? settings.unit;
  const [custom, setCustom] = useState('');
  const [editGoal, setEditGoal] = useState<string | null>(null);
  return (
    <Card>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <IconTile name="water" tone={1} />
          <View style={{ flex: 1 }}><Text variant="section">Water</Text><Text variant="meta" tone="muted">{formatWaterAmount(total)} of {formatWaterAmount(goal)} {unit}</Text></View>
          <Text variant="numeric">{goal ? Math.round((total / goal) * 100) : 0}%</Text>
        </View>
        <Progress value={goal ? total / goal : 0} height={8} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {settings.quickAdds.map((a) => <Chip key={a} label={`+${formatWaterAmount(a)} ${unit}`} onPress={() => store.dispatch({ kind: 'water', date, mode: 'add', amount: a, settings })} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}><Field label={`Set the day’s total (${unit})`} keyboardType="decimal-pad" value={custom} onChangeText={setCustom} placeholder={formatWaterAmount(total)} /></View>
          <Button compact kind="secondary" label="Set" onPress={() => { const v = parseWaterAmount(custom, true); if (v !== null) { store.dispatch({ kind: 'water', date, mode: 'set', amount: v, settings }); setCustom(''); } }} />
          {day ? <IconButton icon="trash" label="Clear water for this day" onPress={() => store.dispatch({ kind: 'water/remove', date })} /> : null}
        </View>
        {editGoal === null ? <Button compact kind="ghost" label={`Daily goal: ${formatWaterAmount(settings.goal)} ${settings.unit}`} onPress={() => setEditGoal(String(settings.goal))} /> : (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Field label={`Daily goal (${settings.unit})`} keyboardType="decimal-pad" value={editGoal} onChangeText={setEditGoal} /></View>
            <Button compact label="Save" onPress={() => { const v = parseWaterAmount(editGoal); if (v) store.dispatch({ kind: 'water/settings', settings: { ...settings, goal: v }, date }); setEditGoal(null); }} />
          </View>
        )}
      </View>
    </Card>
  );
}

function Movement({ date, view, store }: { date: string; view: WView; store: WStore }) {
  const day = view.state.movement.find((d) => d.date === date);
  const records = view.state.activities.filter((a) => a.date === date);
  const planned = day?.typeIds ?? [];
  const completedOnly = records.map((r) => r.typeId).filter((id) => !planned.includes(id));
  const shown = [...planned, ...new Set(completedOnly)];
  const quick = (view.state.quickIds.length ? view.state.quickIds : view.state.types.filter((t) => !t.archived).slice(0, 6).map((t) => t.id)).filter((id) => !shown.includes(id));
  const typeName = (id: string) => view.state.types.find((t) => t.id === id)?.name ?? 'Movement';
  const today=useToday();
  const setStatus = (typeId: string, status: MovementStatus) => {
    if(status==='completed'&&date>today)return;
    if (!view.state.movementOutcomes && status !== 'planned' && status !== 'completed') return;
    store.dispatch({ kind: 'movement/status', date, typeId, status, id: crypto.randomUUID() });
  };
  const plan = (typeId:string) => {const s=store.getSnapshot().state,d=s.movement.find(x=>x.date===date);store.dispatch({kind:'movement',day:{...d,date,typeIds:[...new Set([...(d?.typeIds??[]),typeId])]},types:s.types,quickIds:s.quickIds,recentIds:s.recentIds});};
  return (
    <Card>
      <Section title="Movement" detail={records.length ? `${new Set(records.map((r) => r.typeId)).size} completed` : undefined}>
        {shown.map((id, i) => {
          const status = movementStatus(day, view.state.activities, id);
          return (
            <View key={id}>
              {i ? <Divider inset={34} /> : null}
              <Row title={typeName(id)} detail={movementStatuses.find((s) => s.id === status)?.label}
                leading={<Check checked={status === 'completed'} label={typeName(id)} onPress={() => {if(date<=today)store.dispatch({ kind: 'movement/complete', date, typeId: id, complete: status !== 'completed', id: crypto.randomUUID() });}} />}
                onLongPress={view.state.movementOutcomes ? () => Alert.alert(typeName(id), 'How did it go?', [...movementStatuses.filter(s=>s.id!=='completed'||date<=today).map((s) => ({ text: s.label, onPress: () => setStatus(id, s.id) })), { text: 'Cancel', style: 'cancel' as const }]) : undefined} />
            </View>
          );
        })}
        {!shown.length ? <Text variant="meta" tone="muted">Nothing planned. Add a movement below.</Text> : null}
        {quick.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{quick.map((id) => <Chip key={id} icon="plus" label={typeName(id)} onPress={() => plan(id)} />)}</View> : null}
        {view.state.movementOutcomes ? <Text variant="meta" tone="muted">Press and hold a movement to mark it skipped, rest or sick.</Text> : null}
      </Section>
    </Card>
  );
}

function Meals({ date, view, store }: { date: string; view: WView; store: WStore }) {
  const [adding, setAdding] = useState<MealSlot | null>(null);
  const [editing,setEditing]=useState<DailyMealAssignment|null>(null);
  const [title, setTitle] = useState('');
  const meals = view.state.assignments.filter((a) => a.date === date);
  function add(slot: MealSlot, name: string, savedMealId?: string) {
    if (!name.trim()) return;
    const saved = savedMealId ? view.state.savedMeals.find((m) => m.id === savedMealId) : undefined;
    const assignment: DailyMealAssignment = { id: crypto.randomUUID(), date, slot, title: name.trim(), recipeId: null, ...(saved ? { savedMealId: saved.id, ...(saved.nutrition ? { nutrition: saved.nutrition } : {}) } : {}), order: meals.filter((m) => m.slot === slot).length };
    store.dispatch({ kind: 'meal', action: { type: 'assignment/save', assignment } });
    setAdding(null); setTitle('');
  }
  return (
    <Card>
      <Section title="Meals">
        {mealSlots.map((slot, i) => {
          const list = meals.filter((m) => m.slot === slot).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          return (
            <View key={slot} style={{ gap: 2 }}>
              {i ? <Divider /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 6 }}>
                <Text variant="eyebrow" tone="muted" style={{ flex: 1 }}>{mealLabels[slot]}</Text>
                <IconButton icon="plus" size={15} label={`Add ${mealLabels[slot]}`} onPress={() => setAdding(slot)} />
              </View>
              {list.map((m) => <Row key={m.id} title={m.title} onPress={()=>setEditing(m)} detail={m.nutrition?.calories !== undefined ? `${m.nutrition.calories} cal` : m.note}
                trailing={<IconButton icon="close" size={13} label={`Remove ${m.title}`} onPress={() => store.dispatch({ kind: 'meal', action: { type: 'assignment/remove', id: m.id } })} />} />)}
            </View>
          );
        })}
      </Section>
      {editing?<MealOccurrence key={editing.id} meal={editing} store={store} onClose={()=>setEditing(null)}/>:null}
      <Sheet visible={!!adding} title={adding ? `Add ${mealLabels[adding]}` : ''} onClose={() => setAdding(null)} onDone={() => adding && add(adding, title)} doneLabel="Add" doneDisabled={!title.trim()}>
        <Field label="What did you have?" value={title} onChangeText={setTitle} autoFocus maxLength={160} returnKeyType="done" onSubmitEditing={() => adding && add(adding, title)} />
        {view.state.savedMeals.length ? (
          <Section title="Saved meals">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {view.state.savedMeals.filter((m) => !adding || !m.mealTypes.length || m.mealTypes.includes(adding)).slice(0, 30).map((m) => <Chip key={m.id} label={m.name} onPress={() => adding && add(adding, m.name, m.id)} />)}
            </View>
          </Section>
        ) : null}
      </Sheet>
    </Card>
  );
}

function Grocery({ view, store }: { view: WView; store: WStore }) {
  const [editing,setEditing]=useState<GroceryItem|null>(null),[removed,setRemoved]=useState<GroceryItem[]>([]);
  const [name, setName] = useState('');
  const nourish = { assignments: view.state.assignments, savedMeals: view.state.savedMeals, groceryItems: view.state.groceryItems, grocerySections: view.state.grocerySections };
  const remaining = view.state.groceryItems.filter((i) => !i.complete).length;
  const add = () => { if (!name.trim()) return; const item = createGroceryItem(name, crypto.randomUUID(), new Date().toISOString()); store.dispatch({ kind: 'meal', action: { type: 'grocery/save', item } }); setName(''); };
  const done = view.state.groceryItems.filter((i) => i.complete);
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Field placeholder="Add to the list…" value={name} onChangeText={setName} returnKeyType="done" onSubmitEditing={add} blurOnSubmit={false} maxLength={160} /></View>
        <IconButton icon="plus" filled label="Add item" onPress={add} />
      </View>
      <Text variant="meta" tone="muted">{remaining} to get</Text>
      {view.state.grocerySections.map((section) => {
        const items = groceryItemsFor(nourish, section.id);
        if (!items.length) return null;
        return (
          <Card key={section.id} pad={12}>
            <Section title={section.name}>
              {items.map((item, i) => (
                <View key={item.id}>{i ? <Divider inset={34} /> : null}
                  <Row title={item.name} onLongPress={()=>setEditing(item)} trailing={<IconButton icon="edit" label={`Edit ${item.name}`} onPress={()=>setEditing(item)}/>} detail={[item.quantity, item.note].filter(Boolean).join(' · ') || undefined} strike={item.complete}
                    leading={<Check size={22} checked={item.complete} label={item.name} onPress={() => store.dispatch({ kind: 'meal', action: { type: 'grocery/complete', id: item.id, complete: !item.complete } })} />} />
                </View>
              ))}
            </Section>
          </Card>
        );
      })}
      {!view.state.groceryItems.length ? <Card><Empty icon="meals" title="Your list is empty" detail="Add what you need; it shows up on Muse Web too." /></Card> : null}
      {editing?<GroceryEditor key={editing.id} item={editing} sections={view.state.grocerySections} store={store} onClose={()=>setEditing(null)}/>:null}
      {removed.length?<Button kind="ghost" label="Undo clear" onPress={()=>{store.dispatch({kind:'meal',action:{type:'grocery/restore',items:removed}});setRemoved([]);}}/>:null}
      {done.length ? <Button kind="secondary" label={`Clear ${done.length} checked`} onPress={() => {setRemoved(done);store.dispatch({kind:'meal',action:{type:'grocery/clear-completed'}});}} /> : null}
    </>
  );
}
