import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { recordTouch } from './touchAnchor';
import { Backdrop } from './Backdrop';
import { MuseButton, rem, webRadius } from './MusePrimitives';
import { CardColors, PageColors, cardColors, useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';

/**
 * components/MuseModal.tsx + MuseModal.css on a phone (max-width 680): a floating glass card, not a page. It is
 * calc(100vw - 16px) wide, sizes to its content up to the viewport less 24px and the safe areas, and is centred on a
 * backdrop of the background at 40%. 16px padding, card radius, glass border, floating surface and shadow. The
 * .muse-modal-universal-close row holds the title (1.05rem/600) and a × close. `size="tall"` is the editor/picker
 * shell: 90% of the height, anchored 8px from the bottom. With `onDone`, the modal ends in the .modal-actions
 * footer: Cancel and the primary action.
 */
export function MuseModal({ visible, title, onClose, children, onDone, doneLabel = 'Save', doneDisabled, cancelLabel = 'Cancel', scrollEnabled = true, size = 'auto', fill, footer, extraAction }: { visible: boolean; title?: string; onClose: () => void; children: React.ReactNode; onDone?: () => void; doneLabel?: string; doneDisabled?: boolean; cancelLabel?: string; scrollEnabled?: boolean; size?: 'auto' | 'tall'; /** With `tall`: the content fills the shell and scrolls its own list, so the shell never changes size. */ fill?: boolean; /** a secondary button between Cancel and the primary action */ extraAction?: { label: string; onPress: () => void }; footer?: React.ReactNode }) {
  const { theme: page } = useTheme();
  const theme = cardColors(page.page ?? page), c = theme.c;
  const win = useWindowDimensions(), insets = useSafeAreaInsets();
  const maxHeight = win.height - 24 - insets.top - insets.bottom;
  const tall = size === 'tall';
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1, paddingTop: insets.top + 12, paddingBottom: tall ? 8 + insets.bottom : insets.bottom + 12, paddingHorizontal: 8, justifyContent: tall ? 'flex-end' : 'center' }}>
          <Backdrop label={`Close ${title ?? 'dialog'}`} onPress={onClose} />
          <PageColors><CardColors>
          <View accessibilityViewIsModal onStartShouldSetResponderCapture={recordTouch} style={{ width: '100%', maxHeight: tall ? undefined : maxHeight, height: tall ? Math.min(win.height * 0.9, maxHeight) : undefined, ...(tall ? { flexShrink: 1, minHeight: 0 } : null), padding: 16, borderRadius: webRadius.card, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceRaised, shadowColor: '#000', shadowOpacity: theme.dark ? 0.45 : 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 16, marginBottom: 16 }}>
              {title ? <Text accessibilityRole="header" numberOfLines={2} style={{ flex: 1, minWidth: 0, fontFamily: fonts.uiSemibold, fontSize: rem(1.05), color: c.text }}>{title}</Text> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title ?? 'dialog'}`} hitSlop={6} onPress={() => { tap(); onClose(); }}
                style={({ pressed }) => ({ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.border : 'transparent', backgroundColor: pressed ? c.washSecondary : 'transparent' })}>
                <Icon name="close" size={18} color={c.muted} />
              </Pressable>
            </View>
            {fill ? <View style={{ flex: 1, minHeight: 0 }}>{children}</View> : <ScrollView style={{ flexGrow: tall ? 1 : 0, flexShrink: 1 }} bounces={false} scrollEnabled={scrollEnabled} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>}
            {onDone ? (
              <View style={{ gap: 10, paddingTop: 16 }}>
                {footer}
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                  <MuseButton label={cancelLabel} onPress={onClose} style={{ paddingHorizontal: 18 }} />
                  {extraAction ? <MuseButton label={extraAction.label} onPress={extraAction.onPress} style={{ paddingHorizontal: 18 }} /> : null}
                  <MuseButton label={doneLabel} primary disabled={doneDisabled} onPress={onDone} style={{ paddingHorizontal: 18 }} />
                </View>
              </View>
            ) : footer ? <View style={{ paddingTop: 16 }}>{footer}</View> : null}
          </View>
          </CardColors></PageColors>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
