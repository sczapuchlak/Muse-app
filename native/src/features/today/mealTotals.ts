import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Her Dec 18 call: the Meals card's daily calorie/protein total is optional and off by default, to save space. */
const KEY = 'muse.daily.mealTotals.v1';
let on = false;
const listeners = new Set<() => void>();
void AsyncStorage.getItem(KEY).then((v) => { if (v === '1') { on = true; listeners.forEach((l) => l()); } });
export function useMealTotals() { return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => on, () => on); }
export function setMealTotals(next: boolean) { on = next; listeners.forEach((l) => l()); void AsyncStorage.setItem(KEY, next ? '1' : '0').catch(() => undefined); }
