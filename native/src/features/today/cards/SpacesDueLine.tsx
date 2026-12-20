import React, { useEffect, useMemo, useState } from 'react';
import { Pressable } from 'react-native';
import { itemFromRow, listFromRow, type ListItem, type MuseList } from '@/lib/lists/model';
import { scheduleState, type ListEvent } from '@/lib/lists/schedule';
import { shiftDate } from '@/lib/dates';
import { effectiveEvents } from '@/components/lists/taskLink';
import { Text } from '@native/components/Text';
import { rem } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { supabase } from '@native/lib/supabase';
import { PREVIEW } from '@native/data/preview';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { openModule } from '@native/navigation/openModule';

/** The three tables the due line needs, read the way components/lists/ListsStore.ts loadLists reads them. */
function useListsForDue() {
  const [data, setData] = useState<{ lists: MuseList[]; items: ListItem[]; events: ListEvent[] }>({ lists: [], items: [], events: [] });
  useEffect(() => {
    if (PREVIEW) return;
    let live = true;
    const db = supabase(), since = shiftDate(new Date().toISOString().slice(0, 10), -800);
    void Promise.all([db.from('lists').select('*').order('position'), db.from('list_items').select('*').order('position'), db.from('list_item_events').select('*').gte('period_end', since).order('period_start', { ascending: false }).limit(5000)])
      .then(([l, i, e]) => {
        if (!live || l.error || i.error || e.error) return;
        const ev = (r: Record<string, unknown>): ListEvent => ({ id: String(r.id), itemId: String(r.item_id), listId: String(r.list_id), kind: r.kind as ListEvent['kind'], periodStart: String(r.period_start), periodEnd: String(r.period_end), movedTo: (r.moved_to as string) ?? undefined, occurredOn: (r.occurred_on as string) ?? undefined, recordedAt: String(r.recorded_at), source: (r.source as ListEvent['source']) ?? 'list' });
        setData({ lists: (l.data ?? []).map(listFromRow as never), items: (i.data ?? []).map(itemFromRow as never), events: (e.data ?? []).map(ev as never) });
      }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return data;
}

/**
 * components/lists/ListsSurfaces.tsx ListsDailyLine: one dashed line in Today's plan — "✦ Spaces · n due" with the first
 * two lists — never a list of items. Items linked to a Planner task are left out (the task already shows there).
 */
export function SpacesDueLine({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const s = useListsForDue();
  const [view] = useModule(stores.planner);
  const due = useMemo(() => s.lists.filter((l) => l.showInDaily && !l.archivedAt && !l.isTemplate).map((l) => {
    const items = s.items.filter((i) => i.listId === l.id && i.linkKind !== 'task');
    const n = items.filter((i) => (!i.schedule ? !i.completedAt && !!i.dueDate && i.dueDate <= date : scheduleState(i.schedule, effectiveEvents(i, s.events, view.state), date).due)).length;
    return { list: l, count: n };
  }).filter((x) => x.count > 0), [s, view.state, date]);
  if (!due.length) return null;
  const total = due.reduce((n, d) => n + d.count, 0);
  return (
    <Pressable accessibilityRole="link" onPress={() => openModule('/mindspace')} style={({ pressed }) => ({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 6, marginTop: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, backgroundColor: pressed ? c.surfaceSubtle : 'transparent' })}>
      <Text style={{ color: c.primary, fontSize: rem(0.8) }}>✦</Text>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.8), color: c.text }}>Spaces · {total} due</Text>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{due.slice(0, 2).map((d) => `${d.list.title} ${d.count}`).join(' · ')}{due.length > 2 ? ` · +${due.length - 2}` : ''}</Text>
    </Pressable>
  );
}
