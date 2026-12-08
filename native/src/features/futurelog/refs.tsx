import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import { deleteFutureEntry, monthKey, readFutureReferences, saveFutureEntry, sourceKey, type FutureSource } from '@/lib/future-log';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * components/planner/FutureLogLink.tsx: "Show in Future Log" is explicit inclusion of a record that lives elsewhere.
 * The Future Log keeps a reference (kind, id and a name snapshot), never a copy and never a second done state.
 */
type Ref = { entryId: string; year: string };
let refs: Map<string, Ref> | null = null, supported = true, loading: Promise<void> | null = null, error = '', version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((l) => l()); };
const changes = new Set<(year: string) => void>();
/** The native Future Log listens so a toggle elsewhere refreshes the year it shows. */
export const onFutureLogChange = (fn: (year: string) => void) => { changes.add(fn); return () => { changes.delete(fn); }; };
const changed = (year: string) => changes.forEach((f) => f(year));
function load() {
  if (refs || loading) return loading;
  if (PREVIEW) { refs = new Map(); emit(); return null; }
  loading = readFutureReferences(supabase()).then((list) => { supported = list !== null; refs = new Map((list ?? []).map((r) => [r.key, { entryId: r.entryId, year: r.year }])); error = ''; },
    (e) => { error = e instanceof Error ? e.message : 'The Future Log couldn’t load.'; }).finally(() => { loading = null; emit(); });
  return loading;
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const thisMonth = () => new Date().toISOString().slice(0, 7);

export function useFutureReferences() {
  useSyncExternalStore(subscribe, () => version);
  useEffect(() => { void load(); }, []);
  return {
    ready: !!refs && supported, error,
    has: (source: FutureSource) => !!refs?.has(sourceKey(source)),
    async add(source: FutureSource, title: string, date: string | null, endDate: string | null = null, horizon?: string) {
      const month = date ? monthKey(date) : horizon && horizon > thisMonth() ? horizon : thisMonth();
      if (PREVIEW) { refs?.set(sourceKey(source), { entryId: crypto.randomUUID(), year: month.slice(0, 4) }); emit(); return; }
      const saved = await saveFutureEntry(supabase(), { id: crypto.randomUUID(), month, date, endDate: date && endDate && monthKey(endDate) >= month ? endDate : null, title: title.trim().slice(0, 160) || 'Untitled', note: null, icon: null, color: 'primary', done: false, position: 0, revision: 1, source }, true);
      refs?.set(sourceKey(source), { entryId: saved.id, year: saved.month.slice(0, 4) }); emit(); changed(saved.month.slice(0, 4));
    },
    async remove(source: FutureSource) {
      const ref = refs?.get(sourceKey(source)); if (!ref) return;
      if (!PREVIEW) await deleteFutureEntry(supabase(), ref.entryId);
      refs?.delete(sourceKey(source)); emit(); changed(ref.year);
    },
  };
}
export function forgetFutureReference(source: FutureSource) { if (refs?.delete(sourceKey(source))) emit(); }
export function invalidateFutureReferences() { refs = null; void load(); }

/** A quiet button for record details: "Show in Future Log" / "In Future Log · Remove". */
export function FutureLogToggle({ source, title, date, endDate, compact }: { source: FutureSource; title: string; date: string | null; endDate?: string | null; compact?: boolean }) {
  const { theme } = useTheme();
  const links = useFutureReferences(), on = links.has(source), [busy, setBusy] = useState(false), [failed, setFailed] = useState('');
  if (!links.ready) return null;
  async function toggle() {
    setBusy(true); setFailed('');
    try { await (on ? links.remove(source) : links.add(source, title, date, endDate ?? null)); } catch (e) { setFailed(e instanceof Error ? e.message : 'That didn’t save. Try again.'); } finally { setBusy(false); }
  }
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: on, disabled: busy }} accessibilityLabel={on ? `Remove ${title} from the Future Log` : `Show ${title} in the Future Log`} disabled={busy} hitSlop={6} onPress={() => void toggle()}
        style={{ flexDirection: 'row', gap: 5, alignItems: 'center', minHeight: 32 }}>
        <Icon name={on ? 'check' : 'calendar'} size={14} color={theme.c.link} />
        {!compact ? <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: theme.c.link }}>{on ? 'In Future Log · Remove' : 'Show in Future Log'}</Text> : null}
      </Pressable>
      {failed ? <Text variant="meta" accessibilityRole="alert" style={{ color: theme.c.urgency }}>{failed}</Text> : null}
    </View>
  );
}
