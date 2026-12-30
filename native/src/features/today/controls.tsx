import React, { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View, type StyleProp, type TextStyle } from 'react-native';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { tap } from '@native/components/Controls';
import { Sheet } from '@native/components/Screen';
import { TOUCH, rem, webRadius } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/** The last grapheme typed (one emoji), using the platform segmenter (polyfilled on Hermes). */
function lastGrapheme(s: string) {
  const Seg = (Intl as unknown as { Segmenter?: new () => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
  const parts = Seg ? Array.from(new Seg().segment(s), (x) => x.segment) : Array.from(s);
  return parts[parts.length - 1] ?? '';
}

/**
 * EmojiButton (components/EmojiPicker.tsx): a 36px (44 on touch) transparent trigger showing the emoji or +, with ×
 * to clear. On iPhone the system emoji keyboard is the picker: the sheet takes the one emoji chosen there.
 */
export function EmojiButton({ value, onChange, label, size = 'small', hideClear }: { value: string | null; onChange: (v: string | null) => void; label: string; size?: 'small' | 'large'; /** inside a tile: clearing lives in the menu instead */ hideClear?: boolean }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const big = size === 'large';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value}` : label} onPress={() => { tap(); setDraft(''); setOpen(true); }}
        style={({ pressed }) => ({ minWidth: big ? 60 : 36, minHeight: big ? 60 : TOUCH, alignItems: 'center', justifyContent: 'center', padding: big ? 6 : 2, borderRadius: big ? 18 : 8, borderWidth: 1, borderColor: pressed ? theme.c.border : 'transparent' })}>
        {value ? <Text style={{ fontSize: big ? rem(2.4) : rem(1.4), lineHeight: big ? rem(2.4) * 1.1 : rem(1.4) * 1.1 }}>{value}</Text> : <Icon name="plus" size={15} color={theme.c.muted} />}
      </Pressable>
      {value && !hideClear ? <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label.toLowerCase()}`} onPress={() => { tap(); onChange(null); }} hitSlop={6} style={{ minWidth: 22, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: theme.c.muted, fontSize: 16 }}>×</Text></Pressable> : null}
      <Sheet popover visible={open} title={label} onClose={() => setOpen(false)} doneLabel="Done" doneDisabled={!draft} onDone={() => { if (draft) onChange(draft); setOpen(false); }}>
        <TextInput autoFocus value={draft} onChangeText={(t) => setDraft(lastGrapheme(t))} placeholder="🙂" placeholderTextColor={theme.c.muted} accessibilityLabel={label}
          style={{ fontFamily: fonts.ui, alignSelf: 'center', width: 120, height: 96, textAlign: 'center', fontSize: 56, borderRadius: 24, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text }} />
        <Text center variant="meta" tone="muted">Choose an emoji from your keyboard.</Text>
      </Sheet>
    </View>
  );
}

/**
 * EditableText (components/EditableText.tsx): the value reads as text (.inline-edit-value, 44px tall, transparent edge)
 * until tapped; then it is an input that saves on return or when focus leaves, and cancels nothing silently.
 */
export function EditableText({ value, label, onSave, placeholder = 'Add a value', maxLength = 120, allowEmpty = false, disabled = false, style, strike }: { value: string; label: string; onSave: (v: string) => void; placeholder?: string; maxLength?: number; allowEmpty?: boolean; disabled?: boolean; style?: StyleProp<TextStyle>; strike?: boolean }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const done = useRef(false);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);
  const finish = () => { if (done.current) return; done.current = true; setEditing(false); const next = draft.trim(); if ((next || allowEmpty) && next !== value) onSave(next); };
  if (editing) return (
    <TextInput autoFocus value={draft} onChangeText={setDraft} maxLength={maxLength} accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={c.muted} onBlur={finish} onSubmitEditing={finish} returnKeyType="done"
      style={[{ minHeight: TOUCH, paddingHorizontal: 8, paddingVertical: 8, borderRadius: webRadius.control, borderWidth: 1, borderColor: c.selectedBorder, backgroundColor: c.surfaceControl, color: c.text, fontFamily: fonts.ui, fontSize: rem(0.88) }, style]} />
  );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value || placeholder}`} disabled={disabled} onPress={() => { done.current = false; setEditing(true); }}
      style={{ minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: 8, borderRadius: webRadius.control }}>
      <Text style={[{ fontFamily: fonts.ui, fontSize: rem(0.88), color: value ? c.text : c.muted }, strike ? { color: c.muted, textDecorationLine: 'line-through', textDecorationColor: c.border } : null, style]}>{value || placeholder}</Text>
    </Pressable>
  );
}

/** .text-button: a quiet glyph/word action. */
export function TextButton({ label, children, onPress, disabled, minWidth = 32 }: { label: string; children: React.ReactNode; onPress: () => void; disabled?: boolean; minWidth?: number }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ minWidth, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.6 : 1 })}>
      {typeof children === 'string' ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.9), color: theme.c.muted }}>{children}</Text> : children}
    </Pressable>
  );
}
