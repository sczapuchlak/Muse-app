/**
 * Read-only native mirror of components/google/GoogleCalendarStore.ts for the Daily Edit and Planner: the owner's
 * connections, visible calendars, mirror links and cached events (RLS). Tokens never reach the app; the server's
 * scheduled sync keeps the cache fresh. Same projection as useGoogleEvents (visible calendars, mirrored copies shown once).
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { DayEvent } from '@/lib/models';
import { toDayEvent, type GoogleEventRow } from '@/lib/google/events';
import { writableRole } from '@/lib/google/write-rules';
import { supabase } from '@native/lib/supabase';
import { PREVIEW } from './preview';

type Connection = { id: string; scopes: string[] };
type Calendar = { id: string; connection_id: string; calendar_id: string; name: string; color: string | null; visible: boolean; access_role: string };
type Link = { connection_id: string; calendar_id: string; google_event_id: string };
type Snap = { loaded: boolean; connections: Connection[]; calendars: Calendar[]; links: Link[]; rows: (GoogleEventRow & { connection_id: string })[]; window: string };
let snap: Snap = { loaded: false, connections: [], calendars: [], links: [], rows: [], window: '' };
const listeners = new Set<() => void>();
const emit = (p: Partial<Snap>) => { snap = { ...snap, ...p }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const WRITE = 'https://www.googleapis.com/auth/calendar.events';
let accountLoad: Promise<void> | null = null;

async function loadAccount() {
  if (PREVIEW) { emit({ loaded: true }); return; }
  const db = supabase();
  const [c, k, l] = await Promise.all([
    db.from('google_connections').select('id,scopes').order('created_at'),
    db.from('google_calendars').select('id,connection_id,calendar_id,name,color,visible,access_role'),
    db.from('google_event_links').select('connection_id,calendar_id,google_event_id'),
  ]);
  emit({ loaded: true, connections: (c.data ?? []) as Connection[], calendars: (k.data ?? []) as Calendar[], links: l.error ? [] : (l.data ?? []) as Link[] });
}
async function loadEvents(from: string, to: string) {
  if (!snap.connections.length) { emit({ rows: [], window: `${from}/${to}` }); return; }
  const { data, error } = await supabase().from('google_events')
    .select('connection_id,calendar_id,event_id,etag,title,location,start_date,start_time,end_date,end_time,all_day,time_zone,status,html_link,description,recurring_event_id')
    .lte('start_date', to).or(`end_date.gte.${from},and(end_date.is.null,start_date.gte.${from})`).order('start_date').limit(2000);
  if (error) throw error;
  emit({ rows: (data ?? []) as Snap['rows'], window: `${from}/${to}` });
}

export function useGoogleEvents(from: string, to: string): DayEvent[] {
  const s = useSyncExternalStore(subscribe, () => snap);
  useEffect(() => { if (!s.loaded) void (accountLoad ??= loadAccount().catch(() => undefined).finally(() => { accountLoad = null; })); }, [s.loaded]);
  const ready = s.loaded && s.connections.length > 0;
  useEffect(() => { if (ready) loadEvents(from, to).catch(() => undefined); }, [ready, from, to]);
  return useMemo(() => {
    const cals = new Map(s.calendars.filter((c) => c.visible).map((c) => [`${c.connection_id}|${c.calendar_id}`, c]));
    const editing = new Set(s.connections.filter((c) => c.scopes?.includes(WRITE)).map((c) => c.id));
    const mirrored = new Set(s.links.map((l) => `${l.connection_id}|${l.calendar_id}|${l.google_event_id}`));
    return s.rows.flatMap((r) => {
      const key = `${r.connection_id}|${r.calendar_id}`, c = cals.get(key);
      if (!c || mirrored.has(`${key}|${r.event_id}`)) return [];
      return [toDayEvent(r, { ...c, writable: editing.has(r.connection_id) && writableRole(c.access_role) })];
    }).filter((e) => e.date <= to && (e.endDate ?? e.date) >= from);
  }, [s.rows, s.calendars, s.connections, s.links, from, to]);
}
