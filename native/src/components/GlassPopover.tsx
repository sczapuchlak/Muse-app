import React, { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { MuseButton, rem, webRadius } from './MusePrimitives';
import { lastTouch, recordTouch } from './touchAnchor';
import { CardColors, PageColors, cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { placePopover, popoverBounds } from '@/lib/popover-layout';

/**
 * components/GlassPopover.tsx + GlassPopover.css on a phone: a glass panel (16px padding, floating radius 16, page
 * colour behind the glass) spanning the visible width less 12px gutters, placed by Production's placePopover() just
 * below its trigger, or above when there's more room there, up to 560px tall. The .muse-popover-close row is the
 * title at .72rem muted and a × close; `bare` choice lists have no header. Tapping outside closes it.
 * The trigger is the last tap (touchAnchor), so callers don't need to measure.
 * Her Dec 18 ask: every popover and dropdown blurs and dims the page behind it (the web's have no backdrop).
 */
export function GlassPopover({ visible, title, onClose, children, bare, onDone, doneLabel = 'Save', doneDisabled, scrollEnabled = true, blurBehind = true, placement = 'anchor', expected = 0 }: { /** Roughly how tall the content is, so a panel that wouldn't fit below its trigger opens above it instead of being squeezed. */ expected?: number; /** 'top': pinned under the status bar and kept above the keyboard (pickers with a search box). */ placement?: 'anchor' | 'top'; /** her Dec 10 ask for Notifications: blur and dim the page behind the panel so it doesn't blend in */ blurBehind?: boolean; visible: boolean; title?: string; onClose: () => void; children: React.ReactNode; bare?: boolean; onDone?: () => void; doneLabel?: string; doneDisabled?: boolean; scrollEnabled?: boolean }) {
  const { theme: page } = useTheme();
  const theme = cardColors(page.page ?? page), c = theme.c;
  const win = useWindowDimensions(), insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const [anchor, setAnchor] = useState<{ y: number } | null>(null);
  if (visible && !anchor) { const t = lastTouch(); setAnchor({ y: Date.now() - t.at < 4000 ? t.y : win.height / 3 }); }
  if (!visible && anchor) { setAnchor(null); setHeight(0); }
  const bounds = popoverBounds({ left: 0, right: win.width, top: insets.top, bottom: win.height - insets.bottom });
  // the tap sits mid-trigger: treat the trigger as a 40px row around it
  const y = anchor?.y ?? 0, box = { left: 12, right: win.width - 12, top: y - 20, bottom: y + 20 };
  const place = placePopover(box, bounds, win.width, Math.max(height, expected, 1), 'start'), above = expected > 0 && place.top < box.top;
  const [kb, setKb] = useState(0);
  useEffect(() => { if (placement !== 'top' || !visible) return; const a = Keyboard.addListener('keyboardWillShow', (e) => setKb(e.endCoordinates.height)), b = Keyboard.addListener('keyboardWillHide', () => setKb(0)); return () => { a.remove(); b.remove(); }; }, [placement, visible]);
  const top = placement === 'top' ? insets.top + 8 : above ? Math.max(bounds.top, box.top - 8 - height) : place.top;
  const maxHeight = placement === 'top' ? Math.max(200, win.height - top - (kb ? kb + 8 : insets.bottom + 12)) : Math.min(560, place.maxHeight);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {blurBehind ? <BlurView pointerEvents="none" intensity={28} tint={theme.dark ? 'dark' : 'light'} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.dark ? 'rgba(0,0,0,.28)' : 'rgba(30,20,40,.14)' }} /> : null}
        <Pressable accessibilityLabel={`Close ${title ?? 'menu'}`} onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <PageColors><CardColors>
        <View accessibilityViewIsModal onStartShouldSetResponderCapture={recordTouch} onLayout={(e) => { const h = e.nativeEvent.layout.height; if (Math.abs(h - height) > 1 && h < maxHeight + 2) setHeight(h); }}
          style={{ position: 'absolute', left: bounds.left, width: bounds.right - bounds.left, top: height || placement === 'top' ? top : -10000, maxHeight, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.45 : 0.16, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 8, overflow: 'hidden' }}>
          {!bare ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
              <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>{title}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title ?? 'menu'}`} hitSlop={8} onPress={() => { tap(); onClose(); }}
                style={({ pressed }) => ({ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, backgroundColor: pressed ? c.washSecondary : 'transparent' })}>
                <Icon name="close" size={16} color={c.muted} />
              </Pressable>
            </View>
          ) : null}
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} bounces={false} scrollEnabled={scrollEnabled} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>{children}</ScrollView>
          {onDone ? (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingTop: 12 }}>
              <MuseButton label="Cancel" onPress={onClose} style={{ paddingHorizontal: 16 }} />
              <MuseButton label={doneLabel} primary disabled={doneDisabled} onPress={onDone} style={{ paddingHorizontal: 16 }} />
            </View>
          ) : null}
        </View>
        </CardColors></PageColors>
      </KeyboardAvoidingView>
    </Modal>
  );
}
