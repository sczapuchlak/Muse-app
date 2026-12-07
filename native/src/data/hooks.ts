import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { todayInTimeZone, shiftDate } from '@/lib/dates';
import { emptyDay, type DailyPatch } from '@/lib/data/daily';
import { stores } from './stores';
import { useProfile } from './session';

/** Local "today" in the profile's saved time zone (the web's rule); rolls over at midnight and on resume. */
export function useToday(): string {
  const { timeZone } = useProfile();
  const [today, setToday] = useState(() => todayInTimeZone(timeZone));
  useEffect(() => {
    const tick = () => setToday(todayInTimeZone(timeZone));
    tick();
    const id = setInterval(tick, 60_000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') tick(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [timeZone]);
  return today;
}

/** A selected day that follows "today" until the person moves away from it. */
export function useSelectedDate() {
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  return {
    date, today, isToday: date === today,
    prev: () => setPicked(shiftDate(date, -1)), next: () => setPicked(shiftDate(date, 1)), goToday: () => setPicked(null), set: (d: string) => setPicked(d === today ? null : d),
  };
}

/** One day's Daily record, priorities and check-ins (lib/data/daily-store.ts), refreshed on resume. */
export function useDay(date: string) {
  const store = stores.daily();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  useEffect(() => {
    void store.load(date);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void store.load(date, true); });
    return () => sub.remove();
  }, [store, date]);
  return {
    store, day: snapshot.days[date] ?? emptyDay(), status: snapshot.statuses[date],
    patch: (p: DailyPatch) => store.edit(date, { kind: 'daily', patch: p }),
  };
}

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
export const shortDate = (iso: string) => fmt(iso, { weekday: 'short', month: 'short', day: 'numeric' });
export const longDate = (iso: string) => fmt(iso, { weekday: 'long', month: 'long', day: 'numeric' });
export const monthDay = (iso: string) => fmt(iso, { month: 'short', day: 'numeric' });
export function relativeDay(date: string, today: string) {
  if (date === today) return 'Today';
  if (date === shiftDate(today, -1)) return 'Yesterday';
  if (date === shiftDate(today, 1)) return 'Tomorrow';
  return shortDate(date);
}
export function greeting(timeZone: string) {
  const h = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date()));
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
