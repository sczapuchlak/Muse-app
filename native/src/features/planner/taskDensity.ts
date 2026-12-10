import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TASK_DENSITY_KEY, parseTaskDensity, type TaskDensity } from '@/lib/task-density-preference';

/** lib/task-density-preference on the phone: Compact by default, Spacious optional; one preference for every planner task view. */
let current: TaskDensity = 'compact';
const listeners = new Set<() => void>();
void AsyncStorage.getItem(TASK_DENSITY_KEY).then((v) => { current = parseTaskDensity(v); listeners.forEach((l) => l()); }).catch(() => undefined);
export function selectTaskDensity(d: TaskDensity) { current = d; listeners.forEach((l) => l()); void AsyncStorage.setItem(TASK_DENSITY_KEY, d).catch(() => undefined); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useTaskDensity = () => useSyncExternalStore(subscribe, () => current, () => current);
