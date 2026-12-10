import React, { useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { Pressable, View } from 'react-native';
import { LIMITS, type Reflection } from '@/lib/inner-compass/model';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { BucketPhoto } from '../BucketList';
import { C, useCompass } from './store';
import { ChipRow, CompassChip, LinedInput, shortDate } from './parts';
import type { BoardImage } from '@/lib/constellation-board';
import { ImagesInput, PhotoOwner } from './stories/Fields';

/** A handful of feeling words to tap, never required. The person can type their own instead. */
const feelings = ['calm', 'tender', 'hopeful', 'unsettled', 'proud', 'curious', 'grateful', 'heavy', 'light', 'clear'];
type About = { discoveryId?: string | null; discoveryTitle?: string | null; responseId?: string | null; chapterId?: string | null; chapterTitle?: string | null; experienceId?: string | null; experienceTitle?: string | null };

export function TextLink({ label, icon, onPress, danger, size = 13 }: { label: string; icon?: string; onPress: () => void; danger?: boolean; size?: number }) {
  const { theme } = useTheme();
  const color = danger ? theme.c.urgency : theme.c.link;
  return <Pressable accessibilityRole="button" hitSlop={6} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 30 }}>{icon ? <Icon name={icon} size={size} color={color} /> : null}<Text style={{ fontFamily: fonts.uiSemibold, fontSize: size, color }}>{label}</Text></Pressable>;
}

/**
 * Reflections.tsx "Reflect on this": a light note about a discovery, an exploration, a Chapter or an Experience. It
 * keeps the name as it was, so deleting the subject later never erases what was written.
 */
export function ReflectionComposer({ today, about, existing, onDone }: { today: string; about: About; existing?: Reflection; onDone: () => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const [body, setBody] = useState(existing?.body ?? ''), [feeling, setFeeling] = useState(existing?.feeling ?? ''), [on, setOn] = useState(existing?.writtenOn ?? today), [pics, setPics] = useState<BoardImage[]>(existing?.images ?? []);
  const owner = React.useContext(PhotoOwner);
  async function save() {
    if (!body.trim()) return;
    const r: Reflection = existing
      ? { ...existing, body, feeling: feeling || null, writtenOn: on, images: pics }
      : { id: crypto.randomUUID(), discoveryId: about.discoveryId ?? null, discoveryTitle: about.discoveryTitle ?? null, responseId: about.responseId ?? null, body, feeling: feeling || null, writtenOn: on, revision: 0, createdAt: '', updatedAt: '',
          chapterId: about.chapterId ?? null, chapterTitle: about.chapterTitle ?? null, experienceId: about.experienceId ?? null, experienceTitle: about.experienceTitle ?? null, images: pics };
    if (await C.saveReflection(r)) onDone();
  }
  return (
    <View style={{ gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle }}>
      <LinedInput label="Reflection" autoFocus maxLength={LIMITS.body} value={body} placeholder="Whatever comes. It can be a sentence." onChange={setBody} />
      <ChipRow>
        {feelings.map((f) => <MuseButton key={f} label={f} height={32} selected={feeling === f} onPress={() => setFeeling(feeling === f ? '' : f)} />)}
        <ItalicPlaceholderInput accessibilityLabel="Or your own word" maxLength={LIMITS.feeling} placeholder="or your word" placeholderTextColor={mixColor(theme.c.muted, 0.65)} value={feelings.includes(feeling) ? '' : feeling} onChangeText={setFeeling}
          style={{ fontFamily: fonts.ui, width: 120, height: 32, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, fontSize: 14 }} />
      </ChipRow>
      {owner ? <ImagesInput images={pics} max={6} label="Add photos" onChange={setPics} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <DateField label="Date" value={on} onChange={(d) => setOn(d && d <= today ? d : today)} />
        <View style={{ flexDirection: 'row', gap: 8 }}><MuseButton label="Cancel" height={38} onPress={onDone} /><MuseButton label="Save reflection" primary height={38} disabled={!body.trim() || s.saving} onPress={() => void save()} /></View>
      </View>
    </View>
  );
}

export function ReflectionList({ today, items, onSaveDiscovery, order = 'newest', ink }: { today: string; items: Reflection[]; onSaveDiscovery?: (text: string) => void; order?: 'newest' | 'oldest'; ink?: string }) {
  const { theme } = useTheme();
  const [editing, setEditing] = useState<string | null>(null), [confirm, setConfirm] = useState<string | null>(null);
  if (!items.length) return null;
  const sorted = [...items].sort((a, b) => { const d = a.writtenOn.localeCompare(b.writtenOn) || a.createdAt.localeCompare(b.createdAt); return order === 'oldest' ? d : -d; });
  return <View style={{ gap: 10 }}>{sorted.map((r) => (
    <View key={r.id} style={{ gap: 4, paddingVertical: 10, paddingHorizontal: 14, borderLeftWidth: 3, borderLeftColor: ink ?? theme.c.secondary, borderTopRightRadius: 12, borderBottomRightRadius: 12, backgroundColor: theme.c.surfaceSubtle }}>
      {editing === r.id ? <ReflectionComposer today={today} about={{}} existing={r} onDone={() => setEditing(null)} /> : <>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Text style={{ fontSize: 12.5, color: theme.c.muted, fontVariant: ['tabular-nums'] }}>{shortDate(r.writtenOn)}</Text>{r.feeling ? <CompassChip label={r.feeling} ink={ink} /> : null}</View>
        <Text style={{ fontFamily: fonts.editorial, fontSize: 16, lineHeight: 26, color: theme.c.text }}>{r.body}</Text>
        {r.images?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{r.images.map((i) => <BucketPhoto key={i.id} image={i} style={{ width: 96, height: 96, borderRadius: 10 }} />)}</View> : null}
        {confirm === r.id
          ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><Text style={{ fontSize: 13.5, color: theme.c.muted }}>Delete this reflection?</Text><TextLink label="Keep" onPress={() => setConfirm(null)} /><TextLink label="Delete" danger onPress={() => void C.removeReflection(r.id)} /></View>
          : <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}><TextLink icon="edit" size={12.5} label="Edit" onPress={() => setEditing(r.id)} /><TextLink icon="trash" size={12.5} label="Delete" onPress={() => setConfirm(r.id)} />{onSaveDiscovery ? <TextLink icon="sparkle" size={12.5} label="Save as discovery" onPress={() => onSaveDiscovery(r.body.split(/\n/)[0]!.slice(0, 300))} /> : null}</View>}
      </>}
    </View>
  ))}</View>;
}
