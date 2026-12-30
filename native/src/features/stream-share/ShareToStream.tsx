import { isHidden } from '@/lib/module-visibility';
import React, { useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import type { StreamCategory, StreamSourceKind } from '@/lib/stream/model';
import { Icon } from '@native/components/Icon';
import { MuseButton } from '@native/components/MusePrimitives';
import { Text } from '@native/components/Text';
import { fonts } from '@native/theme/tokens';
import { useTheme } from '@native/theme/ThemeProvider';

/**
 * Share to Stream, prepared for the native app. Muse Web's `components/stream/ShareToStream.tsx` opens the Stream
 * composer with `{ kind, id, category }` for a record that's already saved privately; the composer (lib/stream/adapters)
 * reads the record itself, so the request carries only that reference — never a copy of the record.
 *
 * Integration point: native Stream belongs to Codex's branch. When its composer exists, it calls
 * `registerStreamComposer(open)` once (for example from the Stream feature's module scope or the root layout), and
 * every button below appears and opens it. Until then the buttons render nothing, so no screen shows an action that
 * can't work.
 */
export type StreamShareRequest = { kind: StreamSourceKind; id: string; category?: StreamCategory };
type Composer = (request: StreamShareRequest) => void;

let composer: Composer | null = null;
const listeners = new Set<() => void>();
export function registerStreamComposer(open: Composer | null) { composer = open; listeners.forEach((l) => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** For menus (action sheets) that can't hold a component: offer the choice only when this returns true. */
// While Stream is hidden app-wide (lib/module-visibility), every Share to Stream button and menu choice stays away.
const streamOn = !isHidden('stream');
export const streamComposerReady = () => streamOn && !!composer;
export const openStreamShare = (request: StreamShareRequest) => (streamOn ? composer?.(request) : undefined);
export const useStreamComposerReady = () => useSyncExternalStore(subscribe, () => streamOn && !!composer, () => streamOn && !!composer);

/** The web's two looks: `.muse-button` (default) and `.text-button` (inline "Share" on cards). */
export function ShareToStream({ kind, id, category, label = 'Share to Stream', variant = 'button' }: StreamShareRequest & { label?: string; variant?: 'button' | 'ghost' | 'text' }) {
  const { theme } = useTheme(), c = theme.c;
  const ready = useStreamComposerReady();
  if (!ready || !id) return null;
  const open = () => composer?.({ kind, id, category });
  if (variant === 'text') return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32 }}>
    <Icon name="sparkle" size={15} color={c.action} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14, color: c.action }}>{label}</Text>
  </Pressable>;
  return <MuseButton height={38} accessibilityLabel={label} onPress={open} style={{ paddingHorizontal: 12, alignSelf: 'flex-start', ...(variant === 'ghost' ? { backgroundColor: 'transparent' } : null) }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="sparkle" size={15} color={c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: c.text }}>{label}</Text></View>
  </MuseButton>;
}
