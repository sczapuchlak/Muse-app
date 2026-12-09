import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';
import { Icon } from './Icon';
import { tap } from './Controls';
import { rem, webRadius } from './MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';

/**
 * components/MuseDrawer.tsx on a phone: one calm full-width sheet on the floating surface (no atmosphere behind the
 * words), a header with the title at 1rem/600 and a close ×, a divider, then the content with a 16px gutter.
 */
export function MuseDrawer({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c;
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined} onRequestClose={onClose}>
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
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 32 + insets.bottom, gap: 12 }}>{children}</ScrollView>
          </KeyboardAvoidingView>
        </View>
      </View>
    </Modal>
  );
}
