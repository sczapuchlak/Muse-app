import React, { useRef, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { categories, categoryInfo, choiceLabel, type Category } from '@/lib/inner-compass/categories';
import { blankDiscovery, cleanTags, LIMITS, type Discovery, type Details } from '@/lib/inner-compass/model';
import { Text } from '@native/components/Text';
import { Icon, IconTile } from '@native/components/Icon';
import { Field, tap, type FieldRef } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { CssGradient } from '@native/components/CssGradient';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import type { MuseTone } from '@native/theme/mark';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { useTone } from '../atlas/parts';
import type { LifeAreaLite } from './store';
import { solidTag, solidTone } from '@native/features/mindspace/MindspaceArchive';

/** --compass-ink / --compass-ink-b for a collection: its chart tone and the next. */
export function useCompassInk() {
  const tone = useTone();
  return (c: Category) => ({ ink: tone(categoryInfo[c].tone), inkB: tone((categoryInfo[c].tone % 8) + 1) });
}
/** A calendar date (YYYY-MM-DD) reads as written; a timestamp reads in this device’s time zone. */
export const shortDate = (iso: string) => iso.length === 10
  ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))
  : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function CategoryMark({ category, size = 'sm' }: { category: Category; size?: 'xs' | 'sm' | 'md' | 'lg' }) {
  const info = categoryInfo[category];
  return <IconTile name={info.glyph} tone={info.tone as MuseTone} size={size === 'xs' ? 20 : size === 'sm' ? 26 : size === 'lg' ? 44 : 34} />;
}
export function stanceLabel(d: Discovery) {
  return choiceLabel(d.category, 'stance', d.details.stance) ?? choiceLabel(d.category, 'kind', d.details.kind) ?? choiceLabel(d.category, 'area', d.details.area);
}
/** .muse-compass-chip */
export function CompassChip({ label, ink, quiet }: { label: string; ink?: string; quiet?: boolean }) {
  const { theme } = useTheme();
  return <View style={{ minHeight: 20, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, justifyContent: 'center', backgroundColor: quiet ? theme.c.surfaceControl : mixColor(ink ?? theme.c.secondary, 0.16) }}>
    <Text numberOfLines={1} style={{ fontFamily: fonts.uiSemibold, fontSize: 11, letterSpacing: 0.2, color: quiet ? theme.c.muted : theme.c.text }}>{label}</Text>
  </View>;
}
export function Heart({ filled, color, size = 16 }: { filled: boolean; color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 20.3 4.6 13a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.5Z" fill={filled ? color : 'none'} stroke={color} strokeWidth={1.7} strokeLinejoin="round" /></Svg>;
}
export function EvolvedRing({ color }: { color: string }) {
  return <Svg width={12} height={12} viewBox="0 0 16 16"><Circle cx={8} cy={8} r={6} fill="none" stroke={color} strokeWidth={1.3} strokeDasharray="3 2" /><Path d="M8 4.2C8.4 7.3 8.7 7.6 11.8 8C8.7 8.4 8.4 8.7 8 11.8C7.6 8.7 7.3 8.4 4.2 8C7.3 7.6 7.6 7.3 8 4.2Z" fill={color} /></Svg>;
}
export const useFavInk = () => { const { theme } = useTheme(); return mixColor(theme.c.chart4, 0.85, theme.c.text); };

/** A compact entry (.muse-compass-card): tinted side-accent panel; short statements stay small, longer ones clamp. */
export function DiscoveryCard({ d, onOpen, onFavorite, connections = 0, showCategory = false, variant = 'card', minHeight }: { d: Discovery; onOpen: () => void; onFavorite?: () => void; connections?: number; showCategory?: boolean; variant?: 'card' | 'quote'; minHeight?: number }) {
  const { theme } = useTheme();
  const inkOf = useCompassInk(), favInk = useFavInk();
  const { ink } = inkOf(d.category);
  const stance = stanceLabel(d), quote = variant === 'quote' || d.details.kind === 'quote';
  // Production's narrow phone carousel cards let the text run under the heart instead of keeping a 40px gutter.
  const [narrow, setNarrow] = useState(false);
  return (
    <View onLayout={(e) => setNarrow(e.nativeEvent.layout.width < 140)} style={{ flexGrow: 1, minHeight, borderRadius: 14, borderWidth: 1, borderLeftWidth: 3, borderColor: theme.c.border, borderLeftColor: ink, borderStyle: d.archivedAt ? 'dashed' : 'solid', opacity: d.archivedAt ? 0.72 : 1, overflow: 'hidden' }}>
      <CssGradient css={`linear-gradient(100deg, ${mixColor(ink, 0.08)}, transparent 60%), ${theme.c.surfaceSubtle}`} style={{ flexGrow: 1 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${d.title}`} onPress={() => { tap(); onOpen(); }} style={{ flexGrow: 1, gap: 5, paddingTop: 11, paddingBottom: 11, paddingLeft: 12, paddingRight: onFavorite && !narrow ? 38 : 12 }}>
          {showCategory || stance || d.evolvedAt ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, minHeight: 20 }}>
            {showCategory ? <CategoryMark category={d.category} size="xs" /> : null}
            {showCategory ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 1.2, color: theme.c.muted, textTransform: 'uppercase' }}>{categoryInfo[d.category].noun}</Text> : null}
            {stance ? <CompassChip label={stance} ink={ink} /> : null}
            {d.evolvedAt ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><EvolvedRing color={mixColor(ink, 0.7, theme.c.text)} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, color: mixColor(ink, 0.7, theme.c.text) }}>Evolved</Text></View> : null}
          </View> : null}
          <Text numberOfLines={4} style={{ fontFamily: quote ? fonts.editorialItalic : fonts.editorial, fontSize: 16, lineHeight: 21, color: theme.c.text }}>{quote ? `“${d.title}”` : d.title}</Text>
          {quote && d.details.attribution ? <Text style={{ fontSize: 12, color: theme.c.muted }}>— {d.details.attribution}</Text> : null}
          {d.meaning.trim() ? <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 19, color: theme.c.muted }}>{d.meaning}</Text> : null}
          {d.tags.length > 0 || connections > 0 || d.archivedAt ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, marginTop: 2 }}>
            {d.archivedAt ? <CompassChip label="Archived" quiet /> : null}
            {d.tags.slice(0, 3).map((t) => <Text key={t} style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: theme.c.muted }}>#{t}</Text>)}
            {connections > 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Icon name="link" size={12} color={theme.c.muted} /><Text style={{ fontSize: 12, color: theme.c.muted }}>{connections}</Text></View> : null}
          </View> : null}
        </Pressable>
      </CssGradient>
      {onFavorite ? <Pressable accessibilityRole="button" accessibilityState={{ selected: d.favorite }} accessibilityLabel={d.favorite ? `Unmark ${d.title} as significant` : `Mark ${d.title} as significant`} hitSlop={6} onPress={() => { tap(); onFavorite(); }}
        style={{ position: 'absolute', top: 6, right: 6, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }}>
        <Heart filled={d.favorite} color={d.favorite ? favInk : theme.c.muted} />
      </Pressable> : null}
    </View>
  );
}

/** A scrolling chip row (.muse-chip-row[data-scroll]). */
export function ChipRow({ children }: { children: React.ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6, paddingRight: 4 }}>{children}</ScrollView>;
}
/** Chips for picking one collection. */
export function CategoryChips({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  const { theme } = useTheme();
  // .muse-chip-row>* in app/solid-tags.css: opaque tags whose tone rotates by position; the pressed one is primary at 62% with a ring.
  return <ChipRow>{categories.map((c, i) => { const on = value === c, tone = on ? theme.c.primary : solidTone(theme, i);
    return <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={categoryInfo[c].title} onPress={() => { tap(); onChange(c); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: on ? 2 : 1, ...solidTag(theme, tone, on), opacity: pressed ? 0.85 : 1 })}>
      <CategoryMark category={c} size="xs" /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, lineHeight: 15.36, color: theme.c.text }}>{categoryInfo[c].title.replace('My ', '')}</Text>
    </Pressable>; })}</ChipRow>;
}
const Opt = () => { const { theme } = useTheme(); return <Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text>; };
function Label({ children }: { children: React.ReactNode }) { const { theme } = useTheme(); return <Text style={{ fontSize: 14, color: theme.c.text }}>{children}</Text>; }

export function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const { theme } = useTheme();
  const [draft, setDraft] = useState('');
  const commit = () => { if (draft.trim()) { onChange(cleanTags([...tags, ...draft.split(',')])); setDraft(''); } };
  return (
    <View style={{ gap: 5 }}>
      <Label>Tags<Opt /></Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', minHeight: 42, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl }}>
        {tags.map((t) => <View key={t} style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 9, paddingRight: 2, paddingVertical: 2, borderRadius: 999, backgroundColor: theme.c.surfaceSubtle }}>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: theme.c.text }}>#{t}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove tag ${t}`} hitSlop={6} onPress={() => onChange(tags.filter((x) => x !== t))} style={{ paddingHorizontal: 5 }}><Text style={{ color: theme.c.muted, fontSize: 15 }}>×</Text></Pressable>
        </View>)}
        <ItalicPlaceholderInput accessibilityLabel="Tags" value={draft} maxLength={LIMITS.tag * 3} placeholder={tags.length ? '' : 'growth, family, work…'} placeholderTextColor={mixColor(theme.c.muted, 0.65)} onBlur={commit} onSubmitEditing={commit} blurOnSubmit={false}
          onChangeText={(v) => { if (v.endsWith(',')) { setDraft(v.slice(0, -1)); setTimeout(commit, 0); } else setDraft(v); }}
          onKeyPress={(e) => { if (e.nativeEvent.key === 'Backspace' && !draft && tags.length) onChange(tags.slice(0, -1)); }}
          style={{ fontFamily: fonts.ui, flexGrow: 1, flexBasis: 120, minHeight: 30, paddingHorizontal: 4, fontSize: 15, color: theme.c.text, fontStyle: draft ? 'normal' : 'italic' }} />
      </View>
    </View>
  );
}

/** Pick none, one or several of the person's Life Areas. Optional, and never a score. */
export function AreaPicker({ areas, value, onChange, legend = true }: { areas: LifeAreaLite[]; value: string[]; onChange: (ids: string[]) => void; legend?: boolean }) {
  const { theme } = useTheme();
  if (!areas.length) return <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }}>Life Areas come from your Life Atlas. Once you have some, you can connect discoveries to them here.</Text>;
  return <View style={{ gap: 6 }}>
    {legend ? <Label>Life Atlas areas<Opt /></Label> : null}
    <ChipRow>{areas.map((a) => <MuseButton key={a.id} height={34} selected={value.includes(a.id)} accessibilityLabel={a.label} onPress={() => onChange(value.includes(a.id) ? value.filter((x) => x !== a.id) : [...value, a.id])}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: a.color }} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>{a.label}</Text>
    </MuseButton>)}</ChipRow>
  </View>;
}
function Choices({ label, options, value, onChange }: { label: string; options: { id: string; label: string; line?: string }[]; value?: string; onChange: (v: string | undefined) => void }) {
  return <View style={{ gap: 6 }}><Label>{label}<Opt /></Label>
    <ChipRow>{options.map((o) => <MuseButton key={o.id} label={o.label} height={34} selected={value === o.id} accessibilityLabel={o.line ? `${o.label}: ${o.line}` : o.label} onPress={() => onChange(value === o.id ? undefined : o.id)} />)}</ChipRow>
  </View>;
}
const area = (theme: ReturnType<typeof useTheme>['theme'], editorial?: boolean, minHeight = 42) => ({ minHeight, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 16, lineHeight: 23, fontFamily: editorial ? fonts.editorial : fonts.ui, textAlignVertical: 'top' as const });

/**
 * Everything a discovery can hold (DiscoveryFields). Only the statement is required; the rest sits behind "Add more"
 * for new entries and is open when editing.
 */
export function DiscoveryFields({ draft, set, areas, areaIds, setAreaIds, lockCategory = false, expanded: startExpanded = false, statementRef, compact, onSubmit }: {
  draft: Discovery; set: (patch: Partial<Discovery>) => void; areas: LifeAreaLite[]; areaIds: string[]; setAreaIds: (ids: string[]) => void;
  lockCategory?: boolean; expanded?: boolean; statementRef?: React.Ref<FieldRef>; compact?: boolean; onSubmit?: () => void;
}) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const info = categoryInfo[draft.category], [expanded, setExpanded] = useState(startExpanded);
  const setDetail = (k: keyof Details, v: string | undefined) => set({ details: { ...draft.details, [k]: v } });
  return (
    <View style={{ gap: 12 }}>
      {!lockCategory ? <CategoryChips value={draft.category} onChange={(category) => set({ category })} /> : null}
      <View style={{ gap: 5 }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.1, color: theme.c.muted, textTransform: 'uppercase' }}>{info.statement}</Text>
        <ItalicPlaceholderInput ref={statementRef} accessibilityLabel={info.statement} multiline maxLength={LIMITS.title} value={draft.title} placeholder={info.statementPlaceholder} placeholderTextColor={mixColor(theme.c.muted, 0.65)}
          onChangeText={(title) => set({ title: title.replace(/\n/g, '') })} blurOnSubmit={!!onSubmit} returnKeyType={onSubmit ? 'done' : 'default'} onSubmitEditing={onSubmit}
          style={area(theme, false, compact ? 48 : 58)} />
      </View>
      {!expanded ? <Pressable accessibilityRole="button" onPress={() => setExpanded(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 8 }}><Icon name="plus" size={14} color={theme.c.link} /><Text style={{ fontFamily: fonts.ui, fontSize: 13.12, lineHeight: 19.68, color: theme.c.link, textDecorationLine: 'underline' }}>Add meaning, details, tags</Text></Pressable> : <>
        <View style={{ gap: 5 }}><Label>{info.meaning}<Opt /></Label><ItalicPlaceholderInput accessibilityLabel={info.meaning} multiline maxLength={LIMITS.meaning} value={draft.meaning} onChangeText={(meaning) => set({ meaning })} style={[area(theme), { minHeight: 76 }]} /></View>
        {info.stances ? <Choices label="Where it sits for me" options={info.stances} value={draft.details.stance} onChange={(v) => setDetail('stance', v)} /> : null}
        {info.kinds ? <Choices label={info.kinds.label} options={info.kinds.options} value={draft.details[info.kinds.key]} onChange={(v) => setDetail(info.kinds!.key, v)} /> : null}
        {info.fields.map((f) => <View key={f.key} style={{ gap: 5 }}><Label>{f.label}<Opt /></Label>
          <ItalicPlaceholderInput accessibilityLabel={f.label} multiline={!(f.key === 'attribution' || f.key === 'theme')} maxLength={f.key === 'attribution' || f.key === 'theme' ? 120 : LIMITS.detail} value={draft.details[f.key] ?? ''} placeholder={f.placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.65)}
            onChangeText={(v) => setDetail(f.key, v)} style={[area(theme), { minHeight: f.key === 'attribution' || f.key === 'theme' ? 42 : 22 + 23 * (f.rows ?? 2) }]} /></View>)}
        <TagInput tags={draft.tags} onChange={(tags) => set({ tags })} />
        <View style={{ flexDirection: width >= 640 ? 'row' : 'column', gap: 12, alignItems: width >= 640 ? 'flex-end' : 'stretch' }}>
          <View style={{ flex: width >= 640 ? 1 : undefined }}><DateField label="A date that matters · optional" optional value={draft.significanceDate ?? undefined} onChange={(v) => set({ significanceDate: v ?? null })} /></View>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: draft.favorite }} onPress={() => set({ favorite: !draft.favorite })} style={{ flex: width >= 640 ? 1 : undefined, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 42 }}>
            <View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: draft.favorite ? theme.c.primary : theme.c.muted, backgroundColor: draft.favorite ? theme.c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{draft.favorite ? <Icon name="check" size={12} color="#fff" /> : null}</View>
            <Text style={{ flex: 1, fontSize: 14, color: theme.c.text }}>Especially significant to me</Text>
          </Pressable>
        </View>
        <AreaPicker areas={areas} value={areaIds} onChange={setAreaIds} />
        <View style={{ gap: 5 }}><Label>A longer reflection<Opt /></Label><ItalicPlaceholderInput accessibilityLabel="A longer reflection" multiline maxLength={LIMITS.reflection} value={draft.reflection} onChangeText={(reflection) => set({ reflection })} style={[area(theme), { minHeight: 132 }]} /></View>
      </>}
    </View>
  );
}

/** Add Discovery in seconds (QuickAdd): a collection and a few words, then Return. "Add more" opens the full form. */
export function QuickAdd({ initial = 'values', areas, onSave, saving, compact = false, lockCategory = false, heading }: {
  initial?: Category; areas: LifeAreaLite[]; onSave: (d: Discovery, areaIds: string[]) => Promise<boolean>; saving: boolean; compact?: boolean; lockCategory?: boolean; heading?: React.ReactNode;
}) {
  const { theme } = useTheme();
  const [draft, setDraft] = useState(() => blankDiscovery(initial)), [areaIds, setAreaIds] = useState<string[]>([]), [key, setKey] = useState(0), [saved, setSaved] = useState('');
  const statement = useRef<FieldRef>(null);
  const set = (patch: Partial<Discovery>) => setDraft((d) => ({ ...d, ...patch }));
  async function submit() {
    if (!draft.title.trim() || saving) return;
    const ok = await onSave({ ...draft, title: draft.title.trim() }, areaIds);
    if (ok) { setSaved(draft.title.trim()); setDraft(blankDiscovery(draft.category)); setAreaIds([]); setKey((k) => k + 1); statement.current?.focus(); }
  }
  return (
    <View style={{ gap: 10, padding: compact ? 12 : 14, borderRadius: 18, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
      {heading}
      <DiscoveryFields key={key} draft={draft} set={set} areas={areas} areaIds={areaIds} setAreaIds={setAreaIds} lockCategory={lockCategory} statementRef={statement} compact={compact} onSubmit={() => void submit()} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Text accessibilityLiveRegion="polite" style={{ width: '100%', fontSize: 13.76, lineHeight: 20.64, color: theme.c.muted }}>{saved ? <>Added <Text style={{ fontFamily: fonts.uiSemibold, color: theme.c.text }}>{saved}</Text> to {categoryInfo[draft.category].title}.</> : 'Press Return to add. Everything but the words is optional.'}</Text>
        <MuseButton primary disabled={!draft.title.trim() || saving} onPress={() => void submit()} accessibilityLabel="Add discovery">
          <Icon name="sparkle" size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: theme.c.onAccent }}>Add discovery</Text>
        </MuseButton>
      </View>
    </View>
  );
}
export { Field };

/** MuseSearch as a pill: icon, field, optional count. */
export function SearchPill({ label, value, onChange, placeholder, count }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; count?: number }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl }}>
      <Icon name="search" size={15} color={theme.c.muted} />
      <ItalicPlaceholderInput accessibilityLabel={label} value={value} placeholder={placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={onChange} clearButtonMode="while-editing" style={{ fontFamily: fonts.ui, flex: 1, minWidth: 0, alignSelf: 'stretch', paddingVertical: 0, fontSize: 14, color: theme.c.text }} />
      {count !== undefined ? <Text style={{ fontSize: 12, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{count}</Text> : null}
    </View>
  );
}
/** .muse-compass-empty-quiet */
export function QuietBox({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ padding: 18, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}><Text style={{ textAlign: 'center', fontSize: 14, lineHeight: 20, color: theme.c.muted }}>{children}</Text></View>;
}
/** .muse-kicker: the shared eyebrow (--dl-kicker). */
/** design-language.css .muse-kicker: .72rem 600, .14em, in --dl-kicker (the secondary accent). Six themes deepen it:
 * oklch(from var(--dl-kicker) min(l,.46) max(c,.12) h). */
const deepKickerThemes = new Set(['iridescent', 'solstice', 'issya-bday', 'bubblegum-baby', 'nightbloom', 'all-american-girl']);
export function kickerInk(theme: ReturnType<typeof useTheme>['theme']) {
  const c = theme.c.secondary;
  const m = c.match(/^#([0-9a-f]{6})$/i);
  if (!deepKickerThemes.has(theme.id) || !m) return c;
  const n = parseInt(m[1]!, 16), lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)];
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_, A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_, B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const h = Math.atan2(B, A), C = Math.max(Math.hypot(A, B), 0.12), L2 = Math.min(L, 0.46), a2 = C * Math.cos(h), b2 = C * Math.sin(h);
  const l3 = (L2 + 0.3963377774 * a2 + 0.2158037573 * b2) ** 3, m3 = (L2 - 0.1055613458 * a2 - 0.0638541728 * b2) ** 3, s3 = (L2 - 0.0894841775 * a2 - 1.291485548 * b2) ** 3;
  const g8 = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
  return `rgb(${g8(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3)},${g8(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3)},${g8(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3)})`;
}
const kickerStyle = { fontFamily: fonts.uiSemibold, fontSize: 11.52, lineHeight: 18.43, letterSpacing: 1.61, textTransform: 'uppercase' as const };
export function Kicker({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>{typeof children === 'string' ? <Text style={[kickerStyle, { color: kickerInk(theme) }]}>{children}</Text> : children}</View>;
}
export function KickerText({ children }: { children: React.ReactNode }) { const { theme } = useTheme(); return <Text style={[kickerStyle, { flex: 1, color: kickerInk(theme) }]}>{children}</Text>; }

/** The ruled writing paper (.muse-compass-reflect textarea): faint lines every 1.65em; Production's .muse-compass input rule (font: inherit) makes the text Jakarta. */
export function LinedInput({ value, onChange, placeholder, label, minLines = 5, maxLength, autoFocus }: { value: string; onChange: (v: string) => void; placeholder?: string; label: string; minLines?: number; maxLength?: number; autoFocus?: boolean }) {
  const { theme } = useTheme();
  const [h, setH] = useState(0);
  const lh = 26, top = 9;
  return (
    <View onLayout={(e) => setH(e.nativeEvent.layout.height)} style={{ borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, overflow: 'hidden' }}>
      {Array.from({ length: Math.max(0, Math.floor((h - top) / lh)) }, (_, i) => <View key={i} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: top + (i + 1) * lh - 1, height: 1, backgroundColor: mixColor(theme.c.text, 0.07) }} />)}
      <ItalicPlaceholderInput accessibilityLabel={label} multiline autoFocus={autoFocus} maxLength={maxLength} value={value} placeholder={placeholder} placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={onChange}
        style={{ minHeight: top * 2 + lh * minLines, paddingHorizontal: 12, paddingTop: top, paddingBottom: top, fontFamily: fonts.ui, fontSize: 16, lineHeight: lh, color: theme.c.text, textAlignVertical: 'top' }} />
    </View>
  );
}

/** A CSS-gradient surface whose padding sits inside, so the painted layers always start at the edge. */
export function Wash({ css, style, radius, children }: { css: string; style?: import('react-native').ViewStyle; radius?: number; children?: React.ReactNode }) {
  return <CssGradient css={css} radius={radius} style={style?.flex !== undefined ? { flex: style.flex } : undefined}><View style={style}>{children}</View></CssGradient>;
}
