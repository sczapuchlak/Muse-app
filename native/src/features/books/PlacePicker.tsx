import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { periodLabel, plansForBook, periodOf, shiftPeriod, shortPeriodLabel, type PlanKind } from '@/lib/books/reading-plans';
import type { Book } from '@/lib/whimsy/models';
import { addToPlan } from '@/lib/books/reading-plans';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Segmented, tap } from '@native/components/Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { useInk, withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { supabase } from '@native/lib/supabase';
import { usePlanEntries } from './BooksDashboard';

/**
 * components/whimsy/plans/PlacePicker.tsx: choose a month or a year. Periods that already hold the book are shown and
 * disabled with a reason, so a book is never added twice by accident. 12 months / 6 years in a 3-across grid.
 */
export function PlacePicker({ visible, title, kind: initialKind, lockKind, start, today, taken = new Set(), takenLabel = 'Already in this plan', counts, onPick, onClose, footer }: {
  visible: boolean; title: string; kind: PlanKind; lockKind?: boolean; start: string; today: string; taken?: ReadonlySet<string>; takenLabel?: string; counts?: ReadonlyMap<string, number>;
  onPick: (kind: PlanKind, period: string) => void; onClose: () => void; footer?: string | null;
}) {
  const { theme } = useTheme();
  const ink = useInk();
  const [kind, setKind] = useState<PlanKind>(initialKind);
  const [anchor, setAnchor] = useState(initialKind === 'month' ? start.slice(0, 4) : start);
  const year = Number(anchor.slice(0, 4));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const years = Array.from({ length: 6 }, (_, i) => String(Number(anchor) - 2 + i));
  const list = kind === 'month' ? months : years;
  const now = kind === 'month' ? today.slice(0, 7) : today.slice(0, 4);
  return (
    <Sheet visible={visible} title={title} onClose={onClose} doneLabel="Done" onDone={onClose}>
      {!lockKind ? <Segmented value={kind} options={[{ value: 'month', label: 'Monthly' }, { value: 'year', label: 'Yearly' }]} onChange={(k) => { setKind(k); setAnchor(today.slice(0, 4)); }} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Arrow label={kind === 'month' ? 'Previous year' : 'Earlier years'} glyph="‹" onPress={() => setAnchor(kind === 'month' ? shiftPeriod('year', anchor.slice(0, 4), -1) : shiftPeriod('year', anchor, -6))} />
        <Text variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{kind === 'month' ? year : `${years[0]}–${years.at(-1)}`}</Text>
        <Arrow label={kind === 'month' ? 'Next year' : 'Later years'} glyph="›" onPress={() => setAnchor(kind === 'month' ? shiftPeriod('year', anchor.slice(0, 4), 1) : shiftPeriod('year', anchor, 6))} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {list.map((p) => {
          const isTaken = taken.has(`${kind}:${p}`);
          const n = counts?.get(`${kind}:${p}`) ?? 0;
          return (
            <Pressable key={p} disabled={isTaken} accessibilityRole="button" accessibilityState={{ disabled: isTaken }} accessibilityLabel={`${periodLabel(kind, p)}${isTaken ? `, ${takenLabel}` : n ? `, ${n} ${n === 1 ? 'book' : 'books'}` : ''}`}
              onPress={() => { tap(); onPick(kind, p); }}
              style={({ pressed }) => ({ width: '31.5%', minHeight: 48, borderRadius: 12, borderWidth: p === now ? 1.5 : 1, borderColor: p === now ? theme.c.selectedBorder : ink.line, alignItems: 'center', justifyContent: 'center', gap: 1,
                backgroundColor: pressed ? withAlpha(theme.c.selectedBorder, 0.12) : ink.fill, opacity: isTaken ? 0.45 : 1 })}>
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: ink.text }}>{shortPeriodLabel(kind, p)}</Text>
              {isTaken ? <Text variant="meta" tone="muted" style={{ fontSize: 10 }}>Planned</Text> : n ? <Text variant="meta" tone="muted" style={{ fontSize: 10 }}>{n} {n === 1 ? 'book' : 'books'}</Text> : null}
            </Pressable>
          );
        })}
      </View>
      {footer ? <Text variant="meta" tone="muted" accessibilityLiveRegion="polite">{footer}</Text> : null}
      <Text variant="eyebrow" tone="muted">Plans never change a book’s reading status or history.</Text>
    </Sheet>
  );
}

/** components/whimsy/plans/AddToPlanModal.tsx: put a book (or several) in a monthly or yearly plan. */
export function AddToPlanSheet({ visible, books, today, onClose }: { visible: boolean; books: Pick<Book, 'id' | 'title'>[]; today: string; onClose: () => void }) {
  const plans = usePlanEntries();
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const single = books.length === 1 ? books[0] : null;
  const mine = single ? plansForBook(plans.entries, single.id) : [];
  const taken = new Set(mine.map((e) => `${e.kind}:${e.period}`));
  const footer = error || done || (mine.length ? `In ${mine.length} ${mine.length === 1 ? 'plan' : 'plans'}: ${mine.map((e) => periodLabel(e.kind, e.period)).join(', ')}` : null);
  const title = single ? `Plan “${single.title.length > 34 ? `${single.title.slice(0, 33)}…` : single.title}”` : `Plan ${books.length} books`;
  return <PlacePicker visible={visible} title={title} kind="month" start={periodOf('month', today)} today={today} taken={taken} takenLabel="Already planned here" footer={footer}
    onPick={(kind, period) => { setError(''); void addToPlan(supabase(), kind, period, books.map((b) => b.id)).then(() => { setDone(`Added to ${periodLabel(kind, period)}.`); void plans.reload(); }).catch((e) => setError(e instanceof Error ? e.message : 'That plan didn’t save.')); }}
    onClose={() => { setDone(''); setError(''); onClose(); }} />;
}

/** The web's ‹ / › ghost buttons (pager and picker arrows), 44pt targets. */
export function Arrow({ glyph, label, onPress, disabled }: { glyph: '‹' | '›'; label: string; onPress: () => void; disabled?: boolean }) {
  const ink = useInk();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={4} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ink.line, backgroundColor: pressed ? ink.fill : 'transparent', opacity: disabled ? 0.35 : 1 })}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 20, lineHeight: 22, color: ink.text }}>{glyph}</Text>
    </Pressable>
  );
}
