// The shared Muse emoji picker in "multiple" mode (components/EmojiPicker.tsx EmojiResults + BookEmojiPicker): your
// three at the top (tap one to replace it, × to remove it), search, a category menu and a grid of 44pt emoji from the
// same emojibase vocabulary as the web, 120 at a time with "Show more". Opened as the web's GlassPopover twin.
import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { changeEmojiDraft } from '@/lib/daily-expression';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { GlassPopover } from './GlassPopover';
import { ChoiceMenu, rem, webRadius } from './MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

type Emoji = { unicode: string; label: string; group?: number; tags?: string[]; skins?: Emoji[] };
type Vocabulary = { items: Emoji[]; groups: { id: number; label: string }[] };
let vocabulary: Vocabulary | undefined;
/** Loaded on first open (the JSON is large); group 2 (skin-tone components) is left out, as on the web. */
function loadVocabulary(): Vocabulary {
  if (vocabulary) return vocabulary;
  const data = require('emojibase-data/en/compact.json') as Emoji[];
  const messages = require('emojibase-data/en/messages.json') as { groups: { order: number; message: string }[] };
  vocabulary = {
    items: data.flatMap((item) => (item.group === undefined || item.group === 2 ? [] : [item, ...(item.skins ?? [])])),
    groups: messages.groups.filter((g) => g.order !== 2).map((g) => ({ id: g.order, label: g.message })),
  };
  return vocabulary;
}

/** Book in Three Emojis (BookEmojiPicker): the field with its trigger, and the picker it opens. */
export function ThreeEmojiField({ values, onChange, onDone, label = 'Book in Three Emojis', hint = 'Tell the story in up to three little symbols.' }: { values: string[]; onChange: (v: string[]) => void; /** Done in the picker also saves (read history). */ onDone?: (v: string[]) => void; label?: string; hint?: string }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 5 }}>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), color: c.text }}>{label} <Text style={{ fontSize: rem(0.72), color: c.muted }}>optional</Text></Text>
      <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{hint}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={values.length ? `${label}: ${values.join(' ')}` : 'Choose up to three emojis'} onPress={() => { tap(); setOpen(true); }}
        style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.selectedBorder : c.border, backgroundColor: c.surfaceControl })}>
        {values.length ? values.map((v, i) => <Text key={i} style={{ fontSize: 24, lineHeight: 30 }}>{v}</Text>) : <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.86), color: c.text }}>Choose up to three emojis</Text>}
      </Pressable>
      {/* Pinned to the top so the search keyboard never covers it (her Dec 20 ask). */}
      <GlassPopover placement="top" visible={open} title={label} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onDone?.(values); }} doneLabel={onDone ? 'Save' : 'Done'}>
        {open ? <EmojiResults values={values} onChange={onChange} /> : null}
      </GlassPopover>
    </View>
  );
}

function EmojiResults({ values, onChange }: { values: string[]; onChange: (v: string[]) => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const data = useMemo(loadVocabulary, []);
  const [query, setQuery] = useState(''), [group, setGroup] = useState('all'), [limit, setLimit] = useState(120), [replacing, setReplacing] = useState<number | null>(null);
  const filtered = useMemo(() => { const q = query.trim().toLocaleLowerCase(); return data.items.filter((item) => (group === 'all' || String(item.group) === group) && (!q || `${item.label} ${(item.tags ?? []).join(' ')} ${item.unicode}`.toLocaleLowerCase().includes(q))); }, [data, group, query]);
  const shown = filtered.slice(0, limit);
  const available = (e: string) => replacing !== null || values.length < 3 || values.includes(e);
  const select = (e: string) => { tap(); onChange(changeEmojiDraft(values, e, replacing)); setReplacing(null); };
  const cell = { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: 8, borderWidth: 1 };
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>Your three</Text>
          <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{values.length}/3 selected</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, minHeight: 44 }}>
          {values.map((e, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Replace selected emoji ${i + 1}: ${e}`} accessibilityState={{ selected: replacing === i }} onPress={() => { tap(); setReplacing(replacing === i ? null : i); }}
                style={{ ...cell, borderColor: replacing === i ? c.selectedBorder : c.border, backgroundColor: replacing === i ? c.surfaceControl : 'transparent' }}>
                <Text style={{ fontSize: 26, lineHeight: 32 }}>{e}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove selected emoji ${i + 1}`} hitSlop={6} onPress={() => { tap(); onChange(values.filter((_, j) => j !== i)); setReplacing(null); }} style={{ width: 22, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={12} color={c.muted} />
              </Pressable>
            </View>
          ))}
        </View>
        <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{replacing !== null ? `Choose a replacement for emoji ${replacing + 1}.` : values.length === 3 ? 'Choose a selected emoji to replace, or remove one.' : 'Choose up to three. Tap Done when you’re happy.'}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <TextInput accessibilityLabel="Search emojis" value={query} onChangeText={(t) => { setQuery(t); setLimit(120); }} placeholder="Search emojis" placeholderTextColor={c.muted} autoCorrect={false} clearButtonMode="while-editing"
          style={{ flex: 1, minHeight: 40, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: rem(0.86) }} />
        <ChoiceMenu label="Emoji category" value={group} small valueLabel={group === 'all' ? 'All categories' : data.groups.find((g) => String(g.id) === group)?.label ?? 'Category'}
          options={[{ id: 'all', label: 'All categories' }, ...data.groups.map((g) => ({ id: String(g.id), label: g.label }))]} onSelect={(v) => { setGroup(v); setLimit(120); }} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        {shown.map((item) => { const on = values.includes(item.unicode), ok = available(item.unicode); return (
          <Pressable key={item.unicode} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: on, disabled: !ok }} disabled={!ok} onPress={() => select(item.unicode)}
            style={({ pressed }) => ({ ...cell, opacity: ok ? 1 : 0.35, borderColor: on || pressed ? c.selectedBorder : 'transparent', backgroundColor: on ? c.surfaceControl : 'transparent' })}>
            <Text style={{ fontSize: 26, lineHeight: 32 }}>{item.unicode}</Text>
          </Pressable>
        ); })}
      </View>
      {!filtered.length ? <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted }}>No matching emojis. Try another name.</Text> : null}
      {filtered.length > limit ? <Pressable accessibilityRole="button" onPress={() => setLimit((v) => v + 120)} style={{ alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.82), color: c.primary }}>Show more ({filtered.length - limit} remaining)</Text>
      </Pressable> : null}
    </View>
  );
}
