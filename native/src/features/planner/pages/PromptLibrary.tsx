import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { intentionPeriods, type IntentionPeriod } from '@/lib/intentions/periods';
import { featuredPromptIds, filterPrompts, libraryPrompt, promptCategories, promptLibrary, type LibraryPrompt, type PromptCategory, type PromptKind } from '@/lib/intentions/prompts';
import { addFavorite, emptyPromptState, MAX_CUSTOM_PROMPTS, readPromptState, removeRow, saveCustom, setCustomFavorite, updateCustom, validCustom, type CustomInput, type CustomPrompt, type PromptState } from '@/lib/intentions/prompt-store';
import { missingTable } from '@/lib/intentions/persistence';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { Segmented, tap } from '@native/components/Controls';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { SearchPill } from '@native/features/envision/compass/parts';
import { openMenu } from '@native/features/envision/compass/stories/parts';
import { AddTrigger, IconBtn, Pill, Quiet } from './kit';

/**
 * Native port of components/planner/intentions/PromptLibrary (#130): the prompts drawer for an Intentions page.
 * Explore (featured, search, category chips), Favorites and My prompts. Adding a prompt copies its title and question
 * onto the page, so editing or deleting a saved prompt never rewrites a page that used it. In preview the favorites and
 * custom prompts live in memory.
 */
export type AddablePrompt = { kind: PromptKind; title: string; question: string };
type Tab = 'explore' | 'favorites' | 'mine';

const intro: Record<IntentionPeriod, string> = {
  week: 'Small, practical questions for the days just ahead.',
  month: 'Questions for a chapter: rhythms, projects and what to carry in.',
  quarter: 'Questions for a season: what to steer, finish and let go of.',
  year: 'Questions for who you are becoming, and the life you want to be living.',
};
const category = (id: PromptCategory | null) => promptCategories.find((c) => c.id === id);
const periodName = (id: IntentionPeriod) => intentionPeriods.find((p) => p.id === id)?.label ?? id;

// Preview keeps the same shape the server would return.
let mem: PromptState = { favorites: new Map([[featuredPromptIds.month[1], 'f0']]), custom: [] };
let seq = 0;
const api = PREVIEW ? {
  read: async () => ({ favorites: new Map(mem.favorites), custom: [...mem.custom] }),
  addFavorite: async (key: string) => { const id = `f${++seq}`; mem.favorites.set(key, id); return id; },
  removeRow: async (id: string) => { for (const [k, v] of mem.favorites) if (v === id) mem.favorites.delete(k); mem.custom = mem.custom.filter((c) => c.id !== id); },
  saveCustom: async (i: CustomInput) => { const c: CustomPrompt = { id: `c${++seq}`, title: i.title.trim(), question: i.question.trim(), kind: i.kind, category: i.category, periods: i.periods, favorite: false }; mem.custom = [c, ...mem.custom]; return c; },
  updateCustom: async (id: string, i: CustomInput) => { const old = mem.custom.find((c) => c.id === id)!; const c = { ...old, title: i.title.trim(), question: i.question.trim(), kind: i.kind, category: i.category, periods: i.periods }; mem.custom = mem.custom.map((x) => x.id === id ? c : x); return c; },
  setCustomFavorite: async (id: string, on: boolean) => { mem.custom = mem.custom.map((x) => x.id === id ? { ...x, favorite: on } : x); },
} : {
  read: () => readPromptState(supabase()),
  addFavorite: (key: string) => addFavorite(supabase(), key),
  removeRow: (id: string) => removeRow(supabase(), id),
  saveCustom: (i: CustomInput) => saveCustom(supabase(), i),
  updateCustom: (id: string, i: CustomInput) => updateCustom(supabase(), id, i),
  setCustomFavorite: (id: string, on: boolean) => setCustomFavorite(supabase(), id, on),
};

function usePromptState() {
  const [state, setState] = useState<PromptState>(emptyPromptState), [phase, setPhase] = useState<'loading' | 'ready' | 'unavailable'>('loading'), [error, setError] = useState('');
  useEffect(() => { let live = true;
    api.read().then((s) => { if (live) { setState(s); setPhase('ready'); } })
      .catch((e) => { if (live) { setPhase(missingTable(e) ? 'unavailable' : 'ready'); if (!missingTable(e)) setError('Your saved prompts couldn’t load. The library below still works.'); } });
    return () => { live = false; }; }, []);
  const run = useCallback(async (job: () => Promise<void>) => { setError(''); try { await job(); } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t save. Try again.'); } }, []);
  return { state, setState, phase, error, run };
}

export function PromptLibrary({ period, usedQuestions, onAdd, onClose }: { period: IntentionPeriod; usedQuestions: Set<string>; onAdd: (p: AddablePrompt) => void; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [tab, setTab] = useState<Tab>('explore'), [query, setQuery] = useState(''), [cat, setCat] = useState<PromptCategory | 'all'>('all'), [notice, setNotice] = useState('');
  const { state, setState, phase, error, run } = usePromptState();
  const canSave = phase === 'ready';
  const list = promptLibrary[period];
  const customForPeriod = useMemo(() => state.custom.filter((x) => !x.periods.length || x.periods.includes(period)), [state.custom, period]);
  const add = (p: AddablePrompt) => { onAdd(p); setNotice(`Added “${p.title}” to your page.`); };

  const toggleFavorite = (key: string) => void run(async () => {
    const existing = state.favorites.get(key);
    if (existing) { await api.removeRow(existing); setState((s) => { const favorites = new Map(s.favorites); favorites.delete(key); return { ...s, favorites }; }); }
    else { const id = await api.addFavorite(key); setState((s) => ({ ...s, favorites: new Map(s.favorites).set(key, id) })); }
  });
  const toggleCustomFavorite = (x: CustomPrompt) => void run(async () => { await api.setCustomFavorite(x.id, !x.favorite); setState((s) => ({ ...s, custom: s.custom.map((y) => y.id === x.id ? { ...y, favorite: !x.favorite } : y) })); });

  const searching = query.trim() !== '' || cat !== 'all';
  const results = useMemo(() => {
    const lib = filterPrompts(list, cat, query);
    const mine = customForPeriod.filter((x) => (cat === 'all' || x.category === cat) && query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => `${x.title} ${x.question}`.toLowerCase().includes(w)));
    return { lib, mine };
  }, [list, cat, query, customForPeriod]);
  const counts = useMemo(() => Object.fromEntries(promptCategories.map((x) => [x.id, list.filter((p) => p.category === x.id).length])) as Record<PromptCategory, number>, [list]);
  const featured = featuredPromptIds[period].map(libraryPrompt).filter((p): p is LibraryPrompt => !!p);
  const favoriteLibrary = [...state.favorites.keys()].map(libraryPrompt).filter((p): p is LibraryPrompt => !!p);
  const favoriteCustom = state.custom.filter((x) => x.favorite);
  const favCount = state.favorites.size + favoriteCustom.length;

  const libCard = (p: LibraryPrompt, withPeriod = false) => <PromptCard key={p.id} emoji={category(p.category)?.emoji ?? '✨'} title={p.title} question={p.question} kind={p.kind} tag={withPeriod ? periodName(p.period) : undefined}
    used={usedQuestions.has(p.question)} favorite={state.favorites.has(p.id)} canFavorite={canSave} onFavorite={() => toggleFavorite(p.id)} onAdd={() => add({ kind: p.kind, title: p.title, question: p.question })} />;
  const customCard = (x: CustomPrompt, extra?: React.ReactNode) => <PromptCard key={x.id} emoji={category(x.category)?.emoji ?? '✍️'} title={x.title} question={x.question} kind={x.kind} tag="Mine"
    used={usedQuestions.has(x.question)} favorite={x.favorite} canFavorite={canSave} onFavorite={() => toggleCustomFavorite(x)} onAdd={() => add({ kind: x.kind, title: x.title, question: x.question })} extra={extra} />;
  const heading = (t: string) => <Text style={{ marginTop: 2, fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase', color: c.muted }}>{t}</Text>;

  return <Sheet visible title={`Prompts for your ${period}`} onClose={onClose}>
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><MuseStar size={13} /><Text style={{ flex: 1, fontSize: 14, lineHeight: 19, color: c.muted }}>{intro[period]}</Text></View>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'explore', label: 'Explore' }, { value: 'favorites', label: `Favorites${favCount ? ` · ${favCount}` : ''}` }, { value: 'mine', label: `My prompts${state.custom.length ? ` · ${state.custom.length}` : ''}` }]} />
      {notice ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.primary }}>{notice}</Text> : null}
      {error ? <View accessibilityRole="alert" style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: mixColor(c.urgency, 0.55, c.border) }}><Text style={{ fontSize: 13.5, color: c.text }}>{error}</Text></View> : null}
      {phase === 'unavailable' && tab !== 'explore' ? <Quiet>Saving favorites and your own prompts isn’t available on this server yet. The library still works, and anything you add goes onto your page.</Quiet>
        : tab === 'explore' ? <>
          <View style={{ flexDirection: 'row' }}><SearchPill label="Search prompts" placeholder={`Search ${list.length} ${period} prompts`} value={query} onChange={setQuery} /></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
            <Chip on={cat === 'all'} onPress={() => setCat('all')} label="All" />
            {promptCategories.filter((x) => counts[x.id] > 0).map((x) => <Chip key={x.id} on={cat === x.id} onPress={() => setCat(cat === x.id ? 'all' : x.id)} emoji={x.emoji} label={x.label} count={counts[x.id]} />)}
          </ScrollView>
          {!searching ? <View style={{ gap: 10 }}>{heading('Good places to start')}{featured.map((p) => libCard(p))}<Quiet>Pick a category or search to see all {list.length} prompts for a {period}.</Quiet></View>
            : <View style={{ gap: 10 }}>{heading(`${results.lib.length + results.mine.length} ${results.lib.length + results.mine.length === 1 ? 'prompt' : 'prompts'}`)}
              {results.lib.length + results.mine.length === 0 ? <Quiet>Nothing matches. Try another word, or <Text onPress={() => setTab('mine')} style={{ color: c.primary, fontFamily: fonts.uiSemibold }}>write your own</Text>.</Quiet>
                : <>{results.mine.map((x) => customCard(x))}{results.lib.map((p) => libCard(p))}</>}</View>}
        </> : tab === 'favorites' ? <View style={{ gap: 10 }}>
          {!favoriteLibrary.length && !favoriteCustom.length ? <Quiet>No favorites yet. Tap the heart on any prompt to keep it here for next time.</Quiet>
            : <>{favoriteCustom.map((x) => customCard(x))}{favoriteLibrary.map((p) => libCard(p, p.period !== period))}</>}
        </View> : <MyPrompts period={period} state={state} setState={setState} canSave={canSave} run={run} renderCard={customCard} onAdd={add} />}
    </View>
  </Sheet>;
}

/** .muse-prompts-chips button: emoji, label and a muted count; pressed = selected surface + bold. */
function Chip({ on, onPress, emoji, label, count }: { on: boolean; onPress: () => void; emoji?: string; label: string; count?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden' }}>
    {on && theme.selected ? <LinearGradient colors={theme.selected.colors} locations={theme.selected.locations} start={theme.selected.start} end={theme.selected.end} style={{ position: 'absolute', inset: 0 }} /> : null}
    {emoji ? <Text style={{ fontSize: 13 }}>{emoji}</Text> : null}
    <Text style={{ fontFamily: on ? fonts.uiBold : fonts.uiMedium, fontSize: 13, color: c.text }}>{label}</Text>
    {count != null ? <Text style={{ fontSize: 11, color: c.muted }}>{count}</Text> : null}
  </Pressable>;
}

/** .muse-prompt-card: emoji + title + heart, the question in editorial italic, then meta and Add to page. */
function PromptCard({ emoji, title, question, kind, tag, used, favorite, canFavorite, onFavorite, onAdd, extra }: { emoji: string; title: string; question: string; kind: PromptKind; tag?: string; used: boolean; favorite: boolean; canFavorite: boolean; onFavorite: () => void; onAdd: () => void; extra?: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 8, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, opacity: used ? 0.7 : 1 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ fontSize: 17 }}>{emoji}</Text>
      <Text style={{ flex: 1, fontFamily: fonts.uiBold, fontSize: 15, lineHeight: 19, color: c.text }}>{title}</Text>
      {canFavorite && <Pressable accessibilityRole="button" accessibilityState={{ selected: favorite }} accessibilityLabel={favorite ? `Remove ${title} from favorites` : `Favorite ${title}`} hitSlop={4} onPress={() => { tap(); onFavorite(); }}
        style={{ width: 30, height: 30, borderRadius: 10, borderWidth: 1, borderColor: favorite ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceSubtle, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="heart" size={15} color={favorite ? c.pop ?? c.primary : c.text} fill={favorite ? c.pop ?? c.primary : undefined} /></Pressable>}
    </View>
    <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 15, lineHeight: 22, color: c.text }}>{question}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10, rowGap: 6 }}>
      <Text style={{ fontSize: 11.5, color: c.muted }}>{kind === 'list' ? 'A short list' : 'Free writing'}{tag ? ` · ${tag}` : ''}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>{extra}
        <Pill label={used ? 'On your page' : 'Add to page'} icon={used ? undefined : 'plus'} disabled={used} onPress={onAdd} /></View>
    </View>
  </View>;
}

function Field({ label, value, onChange, placeholder, max, rows }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; max: number; rows?: number }) {
  const { theme } = useTheme();
  const c = theme.c;
  return <View style={{ gap: 5 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.muted }}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.muted} maxLength={max} multiline={!!rows}
      style={{ minHeight: rows ? 84 : 42, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle, fontFamily: fonts.ui, fontSize: 15, color: c.text, textAlignVertical: 'top' }} /></View>;
}

function MyPrompts({ period, state, setState, canSave, run, renderCard, onAdd }: { period: IntentionPeriod; state: PromptState; setState: React.Dispatch<React.SetStateAction<PromptState>>; canSave: boolean; run: (job: () => Promise<void>) => Promise<void>; renderCard: (c: CustomPrompt, extra?: React.ReactNode) => React.ReactNode; onAdd: (p: AddablePrompt) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const blank = (): CustomInput => ({ title: '', question: '', kind: 'writing', category: null, periods: [period] });
  const [editing, setEditing] = useState<string | 'new' | null>(state.custom.length ? null : 'new'), [draft, setDraft] = useState<CustomInput>(blank), [confirm, setConfirm] = useState<string | null>(null);
  const open = (x?: CustomPrompt) => { setDraft(x ? { title: x.title, question: x.question, kind: x.kind, category: x.category, periods: x.periods } : blank()); setEditing(x?.id ?? 'new'); };
  const save = (addToPage: boolean) => void run(async () => {
    if (editing === 'new') { if (state.custom.length >= MAX_CUSTOM_PROMPTS) throw Error(`You can keep up to ${MAX_CUSTOM_PROMPTS} prompts of your own.`); const x = await api.saveCustom(draft); setState((s) => ({ ...s, custom: [x, ...s.custom] })); if (addToPage) onAdd({ kind: x.kind, title: x.title, question: x.question }); }
    else if (editing) { const x = await api.updateCustom(editing, draft); setState((s) => ({ ...s, custom: s.custom.map((y) => y.id === x.id ? x : y) })); }
    setEditing(null);
  });
  const remove = (id: string) => void run(async () => { await api.removeRow(id); setState((s) => ({ ...s, custom: s.custom.filter((x) => x.id !== id) })); setConfirm(null); });
  const togglePeriod = (p: IntentionPeriod) => setDraft((d) => ({ ...d, periods: d.periods.includes(p) ? d.periods.filter((x) => x !== p) : [...d.periods, p] }));
  const valid = validCustom(draft);
  const chooseCategory = () => openMenu('Category', [{ label: 'No category', run: () => setDraft((d) => ({ ...d, category: null })) }, ...promptCategories.map((x) => ({ label: `${x.emoji} ${x.label}`, run: () => setDraft((d) => ({ ...d, category: x.id })) }))]);

  if (editing) return <View style={{ gap: 12 }}>
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase', color: c.muted }}>{editing === 'new' ? 'Write your own prompt' : 'Edit prompt'}</Text>
    <Field label="Short title" max={60} value={draft.title} placeholder="e.g. What I’m grateful for" onChange={(title) => setDraft({ ...draft, title })} />
    <Field label="The question" max={280} rows={3} value={draft.question} placeholder="What do you want to ask yourself?" onChange={(question) => setDraft({ ...draft, question })} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
      <View style={{ flexGrow: 1 }}><Segmented value={draft.kind} onChange={(kind) => setDraft({ ...draft, kind })} options={[{ value: 'writing', label: 'Free writing' }, { value: 'list', label: 'A short list' }]} /></View>
      <MuseButton height={38} label={`Category: ${category(draft.category)?.label ?? 'No category'}`} onPress={chooseCategory} style={{ paddingHorizontal: 12 }} textStyle={{ fontSize: 13 }} />
    </View>
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.muted }}>Show it for</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        {intentionPeriods.map((p) => <Chip key={p.id} on={draft.periods.includes(p.id)} onPress={() => togglePeriod(p.id)} label={p.label} />)}
        {!draft.periods.length && <Text style={{ fontSize: 12, color: c.muted }}>Every period</Text>}
      </View>
    </View>
    {!canSave && <Quiet>Saving prompts isn’t available on this server yet.</Quiet>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      {editing === 'new' && <MuseButton primary height={38} label="Save and add to page" disabled={!canSave || !valid} onPress={() => save(true)} style={{ paddingHorizontal: 14 }} />}
      {editing === 'new' ? <Pill label="Just save it" disabled={!canSave || !valid} onPress={() => save(false)} />
        : <MuseButton primary height={38} label="Save changes" disabled={!canSave || !valid} onPress={() => save(false)} style={{ paddingHorizontal: 14 }} />}
      {(state.custom.length > 0 || editing !== 'new') && <Pressable accessibilityRole="button" onPress={() => setEditing(null)} style={{ paddingHorizontal: 8, paddingVertical: 6 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.muted }}>Cancel</Text></Pressable>}
    </View>
  </View>;

  return <View style={{ gap: 10 }}>
    <AddTrigger label="Write your own prompt" disabled={!canSave} onPress={() => open()} />
    {state.custom.map((x) => confirm === x.id
      ? <View key={x.id} accessibilityRole="alert" style={{ gap: 10, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        <Text style={{ fontSize: 14, lineHeight: 20, color: c.text }}><Text style={{ fontFamily: fonts.uiBold }}>Delete “{x.title}”?</Text> Pages that already used it keep their section.</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginLeft: 'auto' }}><MuseButton height={34} label="Delete prompt" onPress={() => remove(x.id)} textStyle={{ color: c.urgency, fontSize: 13 }} style={{ paddingHorizontal: 12 }} /><Pill label="Keep it" onPress={() => setConfirm(null)} /></View>
      </View>
      : renderCard(x, <><IconBtn label={`Edit ${x.title}`} icon="edit" onPress={() => open(x)} /><IconBtn label={`Delete ${x.title}`} icon="trash" onPress={() => setConfirm(x.id)} /></>))}
    {!state.custom.length && <Quiet>Your own prompts live here, ready to add to any page.</Quiet>}
  </View>;
}
