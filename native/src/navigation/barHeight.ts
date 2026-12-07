import { useSyncExternalStore } from 'react';

/** The bottom navigation's measured height (bar + routine dock), so full-height cards stop exactly above it. */
let height = 76;
const listeners = new Set<() => void>();
export function setBarHeight(next: number) { if (Math.abs(next - height) < 1) return; height = next; listeners.forEach((l) => l()); }
export const useBarHeight = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => height);
