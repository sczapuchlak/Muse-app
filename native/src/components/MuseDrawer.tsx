import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { Backdrop } from './Backdrop';
import { MuseButton, rem, webRadius } from './MusePrimitives';
import { CardColors, PageColors, cardColors, useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * components/MuseDrawer.tsx on a phone: one calm full-width sheet on the floating surface (no atmosphere behind the
 * words), a header with the title at 1rem/600 and a close ×, a divider, then the content with a 16px gutter. With
 * `onDone`, the drawer ends in the web's .modal-actions footer: Cancel and the primary action.
 */
export function MuseDrawer({ visible, title, onClose, children, onDone, doneLabel = 'Save', doneDisabled, scrollEnabled = true, cancelLabel = 'Cancel', footer, extraAction, compact }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode; onDone?: () => void; doneLabel?: string; doneDisabled?: boolean; scrollEnabled?: boolean; cancelLabel?: string; /** shown above the footer buttons (a summary or a problem) */ footer?: React.ReactNode; /** a secondary button between Cancel and the primary action */ extraAction?: { label: string; onPress: () => void }; /** a bottom panel sized to its content (short choices), not a full page */ compact?: boolean }) {
  const { theme: page } = useTheme();
  const theme = cardColors(page.page ?? page), c = theme.c;
  const insets = useSafeAreaInsets();
  if (compact) return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}><PageColors><CardColors>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1 }}><Backdrop label={`Close ${title}`} onPress={onClose} amount={0.45} /></View>
        <View style={{ maxHeight: '85%', backgroundColor: c.surfaceRaised, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderBottomWidth: 0, borderColor: c.border, overflow: 'hidden', paddingBottom: onDone ? 0 : insets.bottom }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderBottomWidth: 1, borderColor: c.divider }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: rem(1), color: c.text }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title}`} hitSlop={6} onPress={() => { tap(); onClose(); }}
              style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.border : 'transparent', backgroundColor: pressed ? c.washSecondary : 'transparent' })}>
              <Icon name="close" size={18} color={c.muted} />
            </Pressable>
          </View>
          <ScrollView bounces={false} scrollEnabled={scrollEnabled} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: onDone ? 16 : 20, gap: 12 }}>{children}</ScrollView>
            {onDone ? (
              <View style={{ gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderColor: c.divider }}>
                {footer}
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                  <MuseButton label={cancelLabel} onPress={onClose} style={{ paddingHorizontal: 18, flexGrow: footer ? 1 : 0 }} />
                  {extraAction ? <MuseButton label={extraAction.label} onPress={extraAction.onPress} style={{ paddingHorizontal: 18, flexGrow: footer ? 1 : 0 }} /> : null}
                  <MuseButton label={doneLabel} primary disabled={doneDisabled} onPress={onDone} style={{ paddingHorizontal: 18, flexGrow: footer ? 1 : 0 }} />
                </View>
              </View>
            ) : null}
        </View>
      </KeyboardAvoidingView></CardColors></PageColors>
    </Modal>
  );
  return (
    <Modal visible={visible} animationType="slide" presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined} onRequestClose={onClose}><PageColors><CardColors>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={{ flex: 1, backgroundColor: c.surfaceRaised }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 14 : 12 + insets.top, paddingBottom: 12, borderBottomWidth: 1, borderColor: c.divider }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontFamily: fonts.uiSemibold, fontSize: rem(1), color: c.text }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title}`} hitSlop={6} onPress={() => { tap(); onClose(); }}
              style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: webRadius.control, borderWidth: 1, borderColor: pressed ? c.border : 'transparent', backgroundColor: pressed ? c.washSecondary : 'transparent' })}>
              <Icon name="close" size={18} color={c.muted} />
            </Pressable>
          </View>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView scrollEnabled={scrollEnabled} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: onDone ? 20 : 32 + insets.bottom, gap: 12 }}>{children}</ScrollView>
            {onDone ? (
              <View style={{ gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderColor: c.divider }}>
                {footer}
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                  <MuseButton label={cancelLabel} onPress={onClose} style={{ paddingHorizontal: 18, flexGrow: footer ? 1 : 0 }} />
                  {extraAction ? <MuseButton label={extraAction.label} onPress={extraAction.onPress} style={{ paddingHorizontal: 18, flexGrow: footer ? 1 : 0 }} /> : null}
                  <MuseButton label={doneLabel} primary disabled={doneDisabled} onPress={onDone} style={{ paddingHorizontal: 18, flexGrow: footer ? 1 : 0 }} />
                </View>
              </View>
            ) : null}
          </KeyboardAvoidingView>
        </View>
      </View></CardColors></PageColors>
    </Modal>
  );
}
