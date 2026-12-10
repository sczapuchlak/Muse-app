import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { placePopover, popoverBounds } from '@/lib/popover-layout';
import { useBarHeight } from '@native/navigation/barHeight';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { MuseButton, TOUCH, rem, webRadius } from './MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

export type OverflowAction = { id: string; label: string; onSelect: () => void; destructive?: boolean; disabled?: boolean; icon?: string; /** degrees, e.g. the arrow turned up/down for Move up/down */ iconRotate?: number };

/**
 * components/MuseOverflowMenu.tsx: a ⋯ trigger that opens a small glass popover (230 wide, aligned to the trigger's
 * end) listing .popover-choice rows. A destructive action asks "Label?" inline with Keep it / Label, as on the web.
 * `trigger` lets a caller supply its own button look (it receives `open`).
 */
export function OverflowMenu({ label, actions, trigger, width = 230, slot }: { label: string; actions: OverflowAction[]; trigger?: (open: () => void, isOpen: boolean) => React.ReactNode; width?: number; /** extra content (e.g. a swatch row) placed after the action with this id; `close` dismisses the menu */ slot?: { after: string; render: (close: () => void) => React.ReactNode } }) {
  const { theme } = useTheme();
  const c = theme.c;
  const win = useWindowDimensions(), insets = useSafeAreaInsets(), barHeight = useBarHeight();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [pending, setPending] = useState<OverflowAction | null>(null);
  const open = () => ref.current?.measureInWindow((x, y, w, h) => { tap(); setPending(null); setAnchor({ x, y, w, h }); });
  const close = () => { setAnchor(null); setPending(null); };
  const w = Math.min(width, win.width - 24);
  const estimate = pending ? 130 : actions.length * (TOUCH + 4) + 32 + (slot ? 44 : 0);
  // Production's own placement (lib/popover-layout.ts): open on the roomier side, cap the height to the visible
  // space (above the tab bar) and scroll the choices inside, so a long menu never runs off the screen.
  const bounds = popoverBounds({ left: 0, right: win.width, top: insets.top, bottom: win.height - Math.max(insets.bottom, barHeight) });
  const place = anchor ? placePopover({ left: anchor.x, right: anchor.x + anchor.w, top: anchor.y, bottom: anchor.y + anchor.h }, bounds, w, estimate, 'end') : null;
  const top = place?.top ?? 0, left = place?.left ?? 0, maxHeight = place?.maxHeight ?? win.height;
  const choice = (a: OverflowAction, onPress: () => void, labelText = a.label) => (
    <Pressable key={a.id} accessibilityRole="menuitem" disabled={a.disabled} onPress={onPress}
      style={({ pressed }) => ({ minHeight: TOUCH, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.border : 'transparent', backgroundColor: pressed ? c.washSecondary : c.surfaceSubtle, opacity: a.disabled ? 0.5 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {a.icon ? <View style={a.iconRotate ? { transform: [{ rotate: `${a.iconRotate}deg` }] } : undefined}><Icon name={a.icon} size={15} color={a.destructive ? c.urgency : c.text} /></View> : null}
        <Text style={{ flexShrink: 1, fontFamily: fonts.uiMedium, fontSize: rem(0.82), color: a.destructive ? c.urgency : c.text }}>{labelText}</Text>
      </View>
    </Pressable>
  );
  return (
    <View ref={ref} collapsable={false}>
      {trigger ? trigger(open, !!anchor) : (
        <MuseButton accessibilityLabel={`More options for ${label}`} selected={!!anchor} style={{ width: TOUCH }} onPress={open}><Icon name="more" size={18} color={anchor ? c.selectedText : c.muted} /></MuseButton>
      )}
      <Modal visible={!!anchor} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel="Close menu">
          {anchor ? (
            <Pressable accessibilityRole="menu" accessibilityLabel={`Options for ${label}`} onPress={() => {}}
              style={{ position: 'absolute', left, top, width: w, maxHeight, overflow: 'hidden', borderRadius: webRadius.card, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.45 : 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 8 }}>
              <ScrollView bounces={false} showsVerticalScrollIndicator style={{ maxHeight }} contentContainerStyle={{ padding: 16, gap: 4 }}>
              {pending ? (
                <View style={{ gap: 12 }}>
                  <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), color: c.text }}>{pending.label}?</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <MuseButton label="Keep it" onPress={() => setPending(null)} />
                    <MuseButton label={pending.label} onPress={() => { const a = pending; close(); a.onSelect(); }} />
                  </View>
                </View>
              ) : actions.map((a) => <React.Fragment key={a.id}>{choice(a, () => { if (a.destructive) { setPending(a); return; } close(); a.onSelect(); })}{slot && slot.after === a.id ? slot.render(close) : null}</React.Fragment>)}
              </ScrollView>
            </Pressable>
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}
