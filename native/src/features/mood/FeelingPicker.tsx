import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import type { Emotion, EmotionQuadrant } from '@/lib/models';
import { cleanFeelingName, customId, findFeelingByName, MAX_FEELING_NAME } from '@/lib/feelings';
import { useModule, stores } from '@native/data/stores';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { MuseButton, mixColor, rem, TOUCH, webRadius } from '@native/components/MusePrimitives';

const quadrants = ['red','yellow','blue','green'] as const;
const names = { red: 'Charged', yellow: 'Bright', blue: 'Low', green: 'Calm' };
type ViewMode = { kind: 'browse' } | { kind: 'create' } | { kind: 'manage' } | { kind: 'edit'; id: string } | { kind: 'interpret'; emotion: Emotion };
/** The web Mood Meter's energy × pleasantness control, with no inferred quadrant. */
function Quadrants({ value, onChange }: { value: EmotionQuadrant | null; onChange: (q: EmotionQuadrant) => void }) {
  const { theme: { c } } = useTheme();
  const colors = { red: c.moodRed, yellow: c.moodYellow, blue: c.moodBlue, green: c.moodGreen };
  return <View accessibilityRole="radiogroup" accessibilityLabel="How does it feel to you?" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    {quadrants.map(q => <Pressable key={q} accessibilityRole="radio" accessibilityState={{ checked: value === q }} accessibilityLabel={`${q === 'yellow' || q === 'green' ? 'Pleasant' : 'Unpleasant'}, ${q === 'red' || q === 'yellow' ? 'high' : 'low'} energy`} onPress={() => onChange(q)} style={{ width: '48%', padding: 12, gap: 4, borderRadius: 14, borderWidth: value === q ? 2 : 1, borderColor: colors[q], backgroundColor: mixColor(colors[q],value === q ? .22 : .08) }}>
      <Text variant="label">{q === 'yellow' || q === 'green' ? 'Pleasant' : 'Unpleasant'}</Text><Text variant="meta" tone="muted">{q === 'red' || q === 'yellow' ? 'High' : 'Low'} energy</Text>
    </Pressable>)}
  </View>;
}
export function FeelingPicker({ visible, onClose, selectedIds, selectedQuadrants, recentIds, onToggle, onSelect }: { visible: boolean; onClose: () => void; selectedIds: string[]; selectedQuadrants: Record<string,EmotionQuadrant>; recentIds: string[]; onToggle: (id: string) => void; onSelect: (e: Emotion, q: EmotionQuadrant) => void }) {
  const { theme: { c } } = useTheme();
  const [state,store] = useModule(stores.feelings);
  const [mode,setMode] = useState<ViewMode>({ kind: 'browse' });
  const [query,setQuery] = useState(''), [quadrant,setQuadrant] = useState<EmotionQuadrant | null>(null);
  const [favoritesOnly,setFavoritesOnly] = useState(false), [recentOnly,setRecentOnly] = useState(false);
  const [name,setName] = useState(''), [chosen,setChosen] = useState<EmotionQuadrant | null>(null), [localError,setError] = useState(''), [deleting,setDeleting] = useState<string | null>(null);
  const colors = { red: c.moodRed, yellow: c.moodYellow, blue: c.moodBlue, green: c.moodGreen };
  const all = store.all(), favorites = store.favoriteIds(), busy = state.pending > 0;
  const input = { minHeight: TOUCH, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontFamily: fonts.ui, fontSize: rem(1) };
  const back = () => { setMode({ kind: 'browse' }); setError(''); setDeleting(null); };
  const run = async (job: () => Promise<unknown>) => { setError(''); try { await job(); } catch (e) { setError(e instanceof Error ? e.message : 'That didn’t save. Please try again.'); } };
  const begin = (m: ViewMode) => { setMode(m); setError(''); if (m.kind === 'create') { setName(cleanFeelingName(query)); setChosen(null); } if (m.kind === 'edit') { const f = state.custom.find(c => c.id === m.id)!; setName(f.name); setChosen(f.quadrant); } if (m.kind === 'interpret') setChosen(selectedQuadrants[m.emotion.id] ?? m.emotion.quadrant); };
  const shown = all.filter(e => (!query.trim() || e.name.toLowerCase().includes(query.trim().toLowerCase())) && (!quadrant || e.quadrant === quadrant) && (!favoritesOnly || favorites.includes(e.id)) && (!recentOnly || recentIds.includes(e.id)));
  const existing = findFeelingByName(cleanFeelingName(name), all.filter(e => mode.kind !== 'edit' || e.id !== customId(mode.id)));
  return <Sheet visible={visible} title={mode.kind === 'manage' ? 'Your feelings' : mode.kind === 'create' ? 'Add your own feeling' : mode.kind === 'edit' ? 'Edit feeling' : mode.kind === 'interpret' ? mode.emotion.name : 'Find a feeling'} onClose={onClose} onDone={onClose} doneLabel="Done">
    {mode.kind !== 'browse' ? <MuseButton label="Back to feelings" onPress={back} /> : null}
    {state.error || localError ? <Text accessibilityRole="alert" variant="meta">{localError || state.error}</Text> : null}
    {state.phase === 'error' ? <MuseButton label="Retry feelings library" onPress={() => void store.load(true)} /> : null}
    {mode.kind === 'browse' ? <>
      <TextInput value={query} onChangeText={setQuery} placeholder="Search feelings" accessibilityLabel="Search feelings" placeholderTextColor={c.muted} style={input} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <MuseButton label="Favorites" selected={favoritesOnly} onPress={() => setFavoritesOnly(!favoritesOnly)} /><MuseButton label="Recent" selected={recentOnly} onPress={() => setRecentOnly(!recentOnly)} />
        <MuseButton label="Your feelings" disabled={state.phase !== 'ready'} onPress={() => begin({ kind: 'manage' })} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><MuseButton label="All" selected={!quadrant} onPress={() => { setQuadrant(null); setFavoritesOnly(false); setRecentOnly(false); }} />{quadrants.map(q => <MuseButton key={q} label={names[q]} selected={quadrant === q} onPress={() => setQuadrant(q)} />)}</View>
      <View style={{ gap: 6 }}>{shown.map(e => <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: selectedIds.includes(e.id) }} accessibilityLabel={e.name} onPress={() => e.ambiguous && !selectedIds.includes(e.id) ? begin({ kind: 'interpret', emotion: e }) : onToggle(e.id)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors[e.quadrant], backgroundColor: mixColor(colors[e.quadrant],selectedIds.includes(e.id) ? .22 : .06) }}>
          <Text style={{ fontSize: 15 }}>{e.emoji}</Text><Text style={{ flex: 1, fontFamily: fonts.uiMedium, fontSize: rem(.8), color: c.text }}>{e.name}</Text>{selectedIds.includes(e.id) ? <Icon name="check" size={12} /> : null}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`${favorites.includes(e.id) ? 'Unfavorite' : 'Favorite'} ${e.name}`} accessibilityState={{ selected: favorites.includes(e.id), disabled: busy || state.phase !== 'ready' }} disabled={busy || state.phase !== 'ready'} onPress={() => void run(() => store.toggleFavorite(e.id))} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="favorite" size={17} color={favorites.includes(e.id) ? c.primary : c.muted} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`About ${e.name}`} onPress={() => begin({ kind: 'interpret', emotion: e })} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="more" size={16} /></Pressable>
      </View>)}</View>
      {!shown.length ? <Text variant="meta" tone="muted">No feelings match these filters.</Text> : null}
      <MuseButton label="Add your own feeling" disabled={state.phase !== 'ready' || busy} onPress={() => begin({ kind: 'create' })} />
    </> : null}
    {mode.kind === 'create' || mode.kind === 'edit' ? <>
      <TextInput value={name} onChangeText={setName} maxLength={MAX_FEELING_NAME} accessibilityLabel="Feeling name" placeholder="Name your feeling" placeholderTextColor={c.muted} style={input} />
      <Text variant="label">How does it feel to you?</Text><Quadrants value={chosen} onChange={setChosen} />
      {existing ? <><Text variant="meta">“{existing.name}” is already in your library.</Text><MuseButton label={`Use ${existing.name}`} onPress={() => { onSelect(existing,chosen ?? existing.quadrant); back(); }} /></> : <MuseButton label={mode.kind === 'edit' ? 'Save feeling' : 'Add feeling'} primary disabled={!cleanFeelingName(name) || !chosen || busy} onPress={() => void run(async () => { if (!chosen) return; if (mode.kind === 'edit') await store.update(mode.id,{ name,quadrant: chosen }); else { const e = await store.create({ name,quadrant: chosen }); onSelect(e,chosen); } back(); })} />}
    </> : null}
    {mode.kind === 'manage' ? <>
      <Text variant="meta" tone="muted">Changes affect your library. Past entries keep the feeling and meaning you recorded.</Text>
      {!state.custom.length ? <Text variant="meta">Feelings you add will appear here.</Text> : state.custom.map(f => <View key={f.id} style={{ gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderColor: c.divider }}>
        <Text variant="label">{f.emoji} {f.name}</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}><MuseButton label="Edit" disabled={busy} onPress={() => begin({ kind: 'edit', id: f.id })} /><MuseButton label="Delete" disabled={busy} onPress={() => setDeleting(f.id)} /></View>
        {deleting === f.id ? <><Text variant="meta">Delete “{f.name}” from your library? Past entries stay unchanged.</Text><View style={{ flexDirection: 'row', gap: 6 }}><MuseButton label="Confirm delete" disabled={busy} onPress={() => void run(async () => { await store.remove(f.id); setDeleting(null); })} /><MuseButton label="Cancel" onPress={() => setDeleting(null)} /></View></> : null}
      </View>)}
    </> : null}
    {mode.kind === 'interpret' ? <>
      {mode.emotion.definition ? <Text variant="body">{mode.emotion.definition}</Text> : null}
      <Text variant="meta">There’s no single right way to feel a word. Choose what it means in this check-in.</Text>
      <Quadrants value={chosen} onChange={setChosen} /><MuseButton label="Use this feeling" primary onPress={() => { onSelect(mode.emotion,chosen ?? mode.emotion.quadrant); back(); }} />
    </> : null}
  </Sheet>;
}
