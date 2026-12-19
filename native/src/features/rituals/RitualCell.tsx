import { lockedByConnection } from '@/lib/ritual-connection-rules';
import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { SparkPressable } from '@native/components/NativeCelebrations';
import { CssGradient } from '@native/components/CssGradient';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { dateLabel } from '@/lib/dates';
import { entryFor, ritualCell, type RitualDefinition } from '@/lib/rituals';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { success, tap } from '@native/components/Controls';
import { MuseDrawer } from '@native/components/MuseDrawer';
import { MuseButton, MuseStar, TOUCH, mixColor, rem, webRadius } from '@native/components/MusePrimitives';
import { stores, useModule } from '@native/data/stores';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

type RitualsView = ReturnType<ReturnType<typeof stores.rituals>['getSnapshot']>;

/** components/MuseProgressRing.tsx: r=19 track in the divider, progress stroked start→end, value centred (.72rem). */
/** `color`: inside a ritual group the progress stroke is the group's accent (Rituals.css .muse-ring-progress). */
export function ProgressRing({ value, goal, size = 44, color, children }: { value: number; goal: number; size?: number; color?: string; children?: React.ReactNode }) {
  const { theme } = useTheme();
  const id = React.useId().replace(/:/g, '');
  const p = Number.isFinite(value) && goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 44 44" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs><SvgGradient id={id} x1="0" y1="1" x2="1" y2="0"><Stop offset="0" stopColor={theme.c.progress1} /><Stop offset="1" stopColor={theme.c.progress3} /></SvgGradient></Defs>
        <Circle cx={22} cy={22} r={19} fill="none" stroke={theme.c.divider} strokeWidth={2.2} />
        <Circle cx={22} cy={22} r={19} fill="none" stroke={color ?? `url(#${id})`} strokeWidth={2.2} strokeDasharray="119.38" strokeDashoffset={119.38 * (1 - p)} strokeLinecap="round" />
      </Svg>
      {children ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 1, maxWidth: size - 10 }}>{children}</View> : null}
    </View>
  );
}

/**
 * RitualWeekCell orbValue: 7,234 → "7.2K", 12,000 → "12K", 1,500,000 → "1.5M"; under 1,000 up to two decimals.
 * Written out by hand because the iPhone's JavaScript engine ignores Intl's `notation: 'compact'` and printed 7,234.
 */
export const orbValue = (v: number) => {
  const a = Math.abs(v), unit = a >= 1e6 ? ['M', 1e6] as const : a >= 1e3 ? ['K', 1e3] as const : null;
  if (!unit) return String(Math.round(v * 100) / 100);
  const n = Math.round((v / unit[1]) * 10) / 10;
  return n >= 1000 && unit[0] === 'K' ? `${Math.round((v / 1e6) * 10) / 10}M` : `${n}${unit[0]}`;
};

/**
 * components/rituals/RitualWeekCell.tsx: one ritual on one day as a round control. Complete = the completion orb
 * (group accent gradient with highlight and shadow, value + check badge for amounts), partial = progress ring,
 * missed = ×, upcoming = star (dashed), unknown = dashed, unlogged = a small ring. Checkboxes cycle on tap; other
 * types open the entry editor. Same reducer actions as the web.
 */
/**
 * `row`: a group row on the Rituals page (RitualsWeek.css .muse-rg .muse-rg-row): a complete value shows only its
 * check (value hidden, badge inline), the partial ring is 26px with no figures, upcoming is a plain 1.5px ring with
 * nothing inside, and the category dot is 18px. Without it the cell is the Daily Edit / full-size cell.
 */
export function RitualWeekCell({ ritual, date, today, accent, size = 44, view, onEdit, row }: { ritual: RitualDefinition; date: string; today: string; accent?: string; size?: number; view: RitualsView; onEdit: (ritual: RitualDefinition, date: string) => void; row?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const store = stores.rituals();
  const id = React.useId().replace(/:/g, '');
  const cell = ritualCell(view.state, ritual, date, today);
  const connected = lockedByConnection(ritual, date);
  const category = ritual.type === 'category' ? ritual.categories?.find((x) => x.id === view.state.entries.find((e) => e.ritualId === ritual.id && e.date === date)?.category) : undefined;
  const statusLabel = ritual.type === 'category' && cell.status === 'complete' ? (category?.label ?? 'logged') : cell.status === 'unscheduled' ? 'not scheduled' : cell.status === 'upcoming' ? 'upcoming' : cell.status === 'missed' ? 'explicitly missed' : cell.status === 'unknown' ? 'not logged; unknown' : cell.status === 'available' ? 'available to log; weekly goal' : cell.status === 'complete' ? `complete${ritual.type === 'checkbox' ? '' : `: ${cell.value} of ${ritual.goal} ${ritual.unit}`}` : cell.status === 'partial' ? `partial: ${cell.value} of ${ritual.goal} ${ritual.unit}` : cell.status === 'logged' ? `${cell.value} ${ritual.unit} logged toward the weekly goal` : 'not logged yet';
  if (cell.status === 'unscheduled') return <View accessibilityLabel={`${ritual.name}, ${dateLabel(date)}: not scheduled`} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: c.muted }}>—</Text></View>;
  const disabled = !view.loaded || !!view.error || connected || cell.status === 'upcoming';
  const edge = accent ?? c.primary;
  const complete = cell.status === 'complete';
  const inner = row && complete && ritual.type !== 'category' ? <Icon name="check" size={14} color={c.completionInk} strokeWidth={2.4} />
    : row && cell.status === 'partial' ? <ProgressRing value={cell.value!} goal={ritual.goal} size={26} color={accent} />
    : row && cell.status === 'upcoming' ? null
    : row && complete ? <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: category?.color ?? edge, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontFamily: fonts.uiBold, fontSize: rem(0.6) }}>{category?.label.slice(0, 1)}</Text></View>
    : complete ? (
    ritual.type === 'category' ? <View style={{ width: size * 0.6, height: size * 0.6, borderRadius: 99, backgroundColor: category?.color ?? edge, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontFamily: fonts.uiBold, fontSize: rem(0.72) }}>{category?.label.slice(0, 1)}</Text></View>
      : ritual.type === 'checkbox' ? <Icon name="check" size={Math.min(19, Math.round(size * 0.54))} color={c.completionInk} strokeWidth={2.2} />
        : <Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: rem(0.85), lineHeight: rem(0.85) * 1.2, color: c.completionInk, textShadowColor: c.completionShadow, textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>{orbValue(cell.value!)}</Text>
  ) : cell.status === 'partial' ? (
    <ProgressRing value={cell.value!} goal={ritual.goal} size={size} color={accent}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: rem(0.72) * Math.min(1, size / 44), color: c.text }}>{orbValue(cell.value!)}</Text><Text style={{ fontFamily: fonts.ui, fontSize: rem(0.55), color: c.text }}>{ritual.type === 'duration' ? 'm' : ritual.unit.length <= 3 ? ritual.unit : ''}</Text></ProgressRing>
  ) : cell.status === 'upcoming' ? <MuseStar size={15} />
    : cell.status === 'missed' ? <Icon name="close" size={16} color={c.muted} />
      // .muse-ritual-cell-control > span: clipped inside the orb (max-width 100%, ellipsis), never spilling past its edge.
      : cell.value !== null ? <Text numberOfLines={1} ellipsizeMode="tail" style={{ maxWidth: size - 6, fontFamily: fonts.uiSemibold, fontSize: rem(0.72), color: cell.status === 'logged' ? c.selectedText : c.text }}>{orbValue(cell.value)}</Text>
        : <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: c.muted }} />;
  const record = (value: number | null, cycle = false) => {
    if (cycle) store.dispatch({ type: 'entry/cycle', ritualId: ritual.id, date, value, today, now: new Date().toISOString() } as never);
    else store.dispatch({ type: 'entry/set', ritualId: ritual.id, date, value, today, now: new Date().toISOString() });
  };
  const dashed = cell.status === 'upcoming' || cell.status === 'unknown';
  return (
    <SparkPressable sparkWhen={ritual.type === 'checkbox' && !complete} accessibilityRole="button" accessibilityLabel={`${ritual.name}, ${dateLabel(date)}: ${statusLabel}${connected ? '. Connected — edit the source record to change it.' : ''}`} disabled={disabled}
      onPress={() => { if (ritual.type === 'checkbox') { if (cell.status !== 'complete') success(); else tap(); record(null, true); } else { tap(); onEdit(ritual, date); } }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', opacity: cell.status === 'upcoming' && !row ? 0.65 : 1,
        borderWidth: cell.status === 'partial' ? 0 : row ? 1.5 : 1, borderStyle: dashed && !(row && cell.status === 'upcoming') ? 'dashed' : 'solid',
        borderColor: complete ? edge : row && cell.status === 'upcoming' ? mixColor(c.text, 0.22) : cell.status === 'logged' ? c.selectedBorder : c.planningTaskBorder,
        backgroundColor: complete || cell.status === 'partial' || dashed ? 'transparent' : cell.status === 'missed' ? c.surfaceSubtle : c.surfaceControl,
        // Rituals.css complete: the outer glow is 0 0 10px var(--wash-purple) (a CSS box-shadow, not a square RN shadow).
        ...(complete ? { boxShadow: `0 0 10px ${c.washSecondary}` } : null) }}>
      {complete ? (
        // Inside a ritual group (Rituals.css :is(.muse-ritual-group,.muse-little-group)) --completion-gradient is the
        // group's accent: 140deg from accent 65% mixed with secondary to the accent, edged in the accent. Over it the
        // two radial layers exactly as Rituals.css stacks them: a soft shadow at 50% 55% fading by 88% and a highlight
        // at 27% 16% fading by 47% (CSS ellipses size to the farthest corner, hence the radii); inset edge light and
        // under-shadow on top.
        <View style={{ position: 'absolute', inset: 0, borderRadius: size / 2, overflow: 'hidden' }}>
          <LinearGradient colors={[mixColor(edge, 0.65, c.secondary), edge]} start={{ x: 0.18, y: 0 }} end={{ x: 0.82, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
          {/* Rituals.css complete, layer for layer (her Dec 10 Production screenshot: the orb glows and has depth):
              radial-gradient(ellipse at 50% 55%, --completion-shadow, transparent 88%),
              radial-gradient(ellipse at 27% 16%, --completion-highlight, transparent 47%), over the gradient. */}
          <CssGradient css={`radial-gradient(ellipse at 50% 55%, ${c.completionShadow}, transparent 88%)`} style={{ position: 'absolute', inset: 0 }} />
          <CssGradient css={`radial-gradient(ellipse at 27% 16%, ${c.completionHighlight}, transparent 47%)`} style={{ position: 'absolute', inset: 0 }} />
          {/* Badge (her Dec 10 call): 4px further up and right than Production's -2px so it clears the number; ring 1.5px in the group's colour. */}
          {/* box-shadow: inset 0 1px 2px --glass-edge, inset 0 -2px 4px --completion-shadow — drawn over the paint */}
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: size / 2, boxShadow: `inset 0 1px 2px rgba(255,255,255,.85), inset 0 -2px 4px ${c.completionShadow}` }} />
        </View>
      ) : null}
      <View style={{ zIndex: 1, alignItems: 'center', justifyContent: 'center' }}>{inner}</View>
      {complete && !row && ritual.type !== 'checkbox' && ritual.type !== 'category' ? (
        <View style={{ position: 'absolute', zIndex: 2, top: -6, right: -6, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: c.completionBadge, borderWidth: 1.5, borderColor: edge, boxShadow: `0 1px 3px ${c.completionShadow}` }}><Icon name="check" size={11} color={c.completionCheck} strokeWidth={2.4} /></View>
      ) : null}
    </SparkPressable>
  );
}

/** components/rituals/RitualEntryEditor.tsx as a native sheet: amount / sessions, category choices, Missed, Clear log. */
export function RitualEntryEditor({ ritual, date, today, onClose }: { ritual: RitualDefinition | null; date: string; today: string; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [view, store] = useModule(stores.rituals);
  const current = ritual ? entryFor(view.state, ritual.id, date)?.value ?? null : null;
  const [amount, setAmount] = useState('');
  React.useEffect(() => { setAmount(current === null ? '' : String(current)); }, [ritual?.id, date]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ritual) return null;
  const ok = view.loaded && !view.error;
  const apply = (value: number | null) => { if (!ok) return; store.dispatch({ type: 'entry/set', ritualId: ritual.id, date, value, today, now: new Date().toISOString() }); onClose(); };
  const actions = (primary: React.ReactNode) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {primary}
      <MuseButton label={ritual.type === 'weekly-target' ? 'No session on this day' : 'Mark missed'} onPress={() => apply(0)} />
      {current !== null ? <Pressable accessibilityRole="button" onPress={() => ritual.type === 'category' ? (store.dispatch({ type: 'entry/category', ritualId: ritual.id, date, category: null, today, now: new Date().toISOString() }), onClose()) : apply(null)} style={{ minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: c.link, fontFamily: fonts.uiMedium, fontSize: rem(0.8) }}>Clear log</Text></Pressable> : null}
    </View>
  );
  const small = (t: string) => <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{t}</Text>;
  if (ritual.type === 'category') {
    const chosen = entryFor(view.state, ritual.id, date)?.category ?? null;
    return (
      <MuseDrawer visible title={ritual.name} onClose={onClose}>
        {small(`${dateLabel(date)} · what was it?`)}
        <View accessibilityLabel="Category" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(ritual.categories ?? []).map((cat) => (
            <MuseButton key={cat.id} selected={chosen === cat.id} onPress={() => { if (!ok) return; store.dispatch({ type: 'entry/category', ritualId: ritual.id, date, category: cat.id, today, now: new Date().toISOString() }); onClose(); }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: cat.color }} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>{cat.label}</Text>
            </MuseButton>
          ))}
        </View>
        {actions(null)}
      </MuseDrawer>
    );
  }
  const checkbox = ritual.type === 'checkbox';
  const valid = amount !== '' && Number.isFinite(Number(amount)) && Number(amount) >= 0 && (ritual.type !== 'weekly-target' || Number.isInteger(Number(amount)));
  return (
    <MuseDrawer visible title={ritual.name} onClose={onClose}>
      {small(dateLabel(date))}
      {!checkbox ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>{ritual.type === 'duration' ? 'Minutes' : ritual.type === 'weekly-target' ? 'Sessions on this day' : `Quantity (${ritual.unit})`}</Text>
          <TextInput autoFocus keyboardType="decimal-pad" value={amount} onChangeText={setAmount} placeholder={String(ritual.goal)} placeholderTextColor={c.muted}
            style={{ minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: 16 }} />
        </View>
      ) : null}
      {small(checkbox ? 'Choose what happened. Leaving this unlogged keeps it unknown.' : `${ritual.goal} ${ritual.unit} ${ritual.type === 'weekly-target' ? 'for the week' : 'goal'}. Values below the goal stay partial. Saving zero explicitly records not done.`)}
      {actions(checkbox ? <MuseButton label="Complete" primary onPress={() => apply(1)} /> : <MuseButton label="Save progress" primary disabled={!ok || !valid} onPress={() => apply(Number(amount))} />)}
      {ritual.type === 'weekly-target' ? small('The success condition belongs to the week. A day without a session does not fail the weekly goal.') : null}
    </MuseDrawer>
  );
}
