import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { changeEmojiDraft } from '@/lib/daily-expression';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { MuseButton, rem } from '@native/components/MusePrimitives';
import { useDay } from '@native/data/hooks';
import { cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { CardHeading, DailyCard, chartOf } from '../DailyCard';
import { DailyArt } from '../DailyArt';

const graphemes = (s: string) => { const Seg = (Intl as unknown as { Segmenter?: new () => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter; return Seg ? Array.from(new Seg().segment(s), (x) => x.segment) : Array.from(s); };

/**
 * components/DayInThree.tsx (DayInThreeCard): three emojis to sum up the day — large 60px emoji tiles each with a ×,
 * Edit / Add emojis, the drawn bubbles when empty. The picker keeps an isolated draft (lib/daily-expression rules:
 * up to three, picking one already chosen removes it, a tapped tile is replaced) and saves only on Done.
 */
export function DayInThreeCard({ date }: { date: string }) {
  const theme = cardColors(useTheme().theme);
  const c = theme.c;
  const { day, patch } = useDay(date);
  const values = day.record?.day_in_three ?? [];
  const [open, setOpen] = useState(false), [draft, setDraft] = useState<string[]>([]), [replace, setReplace] = useState<number | null>(null), [typed, setTyped] = useState('');
  const edit = (index?: number) => { tap(); setDraft([...values]); setReplace(index ?? null); setTyped(''); setOpen(true); };
  const small = <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Three emojis to sum up your day.</Text>;
  return (
    <DailyCard tone={8}>
      <CardHeading title="Day in Three" icon="mood" />
      <View accessibilityLabel="Day in Three" style={{ marginTop: 4 }}>
        {values.length ? small : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><DailyArt kind="three" ink={chartOf(theme, 8)} /><View style={{ flex: 1 }}>{small}</View></View>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8 }}>
          {values.map((emoji, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit Day in Three emoji ${i + 1}: ${emoji}`} onPress={() => edit(i)} style={({ pressed }) => ({ minWidth: 60, minHeight: 60, padding: 6, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pressed ? c.border : 'transparent' })}>
                <Text style={{ fontSize: rem(2.4), lineHeight: rem(2.4) * 1.05 }}>{emoji}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove Day in Three emoji ${i + 1}`} onPress={() => { tap(); patch({ day_in_three: values.filter((_, x) => x !== i) }); }} style={{ minWidth: 28, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={12} color={c.muted} /></Pressable>
            </View>
          ))}
          <MuseButton accessibilityLabel="Edit Day in Three" onPress={() => edit()}>
            <Icon name={values.length ? 'edit' : 'plus'} size={14} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.text }}>{values.length ? 'Edit' : 'Add emojis'}</Text>
          </MuseButton>
        </View>
      </View>
      <Sheet visible={open} title="Day in Three" onClose={() => setOpen(false)} doneLabel="Done" onDone={() => { patch({ day_in_three: [...draft] }); setOpen(false); }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={draft[i] ? `Replace ${draft[i]}` : `Emoji ${i + 1}`} onPress={() => setReplace(draft[i] ? i : null)}
              style={{ width: 68, height: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: draft[i] ? 'solid' : 'dashed', borderColor: replace === i ? c.selectedBorder : c.border, backgroundColor: c.surfaceControl }}>
              <Text style={{ fontSize: 34 }}>{draft[i] ?? ''}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput autoFocus value={typed} accessibilityLabel="Choose emojis from your keyboard" placeholder="Tap emojis on your keyboard" placeholderTextColor={c.muted}
          onChangeText={(t) => { const added = graphemes(t).slice(graphemes(typed).length); let next = draft; for (const e of added) { next = changeEmojiDraft(next, e, replace); } setDraft(next); setReplace(null); setTyped(t); }}
          style={{ fontFamily: fonts.ui, minHeight: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: c.divider, backgroundColor: c.surfaceSubtle, color: c.text, fontSize: 20, textAlign: 'center' }} />
        <Text center variant="meta" tone="muted">Up to three. Choosing one again removes it; tap a tile first to replace it.</Text>
      </Sheet>
    </DailyCard>
  );
}
