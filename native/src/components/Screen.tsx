import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Atmosphere, AuraLine } from './Surfaces';
import { Text } from './Text';
import { Icon } from './Icon';
import { IconButton, tap } from './Controls';
import { useTheme } from '@native/theme/ThemeProvider';
import { StarCluster } from './StarCluster';
import Svg, { Path } from 'react-native-svg';
const MUSE_STAR = 'M12 0C13.7 15.8 15.5 17.8 24 20C15.5 22.2 13.7 24.2 12 40C10.3 24.2 8.5 22.2 0 20C8.5 17.8 10.3 15.8 12 0Z';
import { pageMantra } from '@/lib/page-header';
import { fonts } from '@native/theme/tokens';
import { layout, space } from '@native/theme/tokens';

type ScreenProps = {
  title: string;
  eyebrow?: string;
  /** The web page header's description line under the title (MusePageHeader description). */
  subtitle?: string;
  /** Show a back chevron (stack screens). Tab roots leave it off. */
  back?: boolean;
  actions?: React.ReactNode;
  /** Sits under the title row, e.g. a date stepper or segmented control. */
  toolbar?: React.ReactNode;
  children?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Render your own list (FlatList) instead of the default ScrollView. */
  scroll?: boolean;
  contentGap?: number;
  /** No title row (the web's module pages lead with their section nav, not a page title). */
  bare?: boolean;
} & Pick<ScrollViewProps, 'keyboardShouldPersistTaps'>;

/** Every Muse screen: atmosphere, a compact editorial header, one scroll. No duplicate native header. */
export function Screen({ title, eyebrow, back, actions, toolbar, children, refreshing = false, onRefresh, scroll = true, contentGap = layout.sectionGap, keyboardShouldPersistTaps = 'handled', bare, subtitle }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const header = (
    <View style={{ paddingTop: insets.top + 2, paddingHorizontal: layout.gutter, paddingBottom: toolbar ? space.xs + 2 : 2, gap: space.xs + 2 }}>
      {/* The web's phone brand (AppShell .muse-mobile-brand.muse-logo): "muse" + a star in --star-color-1 */}
      {back ? null : <View accessibilityRole="header" accessibilityLabel="Muse" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginBottom: 6 }}>
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 30, lineHeight: 34, letterSpacing: -1.95, color: theme.c.text }}>muse</Text>
        <Svg width={14.4} height={24} viewBox="0 0 24 40"><Path d={MUSE_STAR} fill={theme.c.star1} /></Svg>
      </View>}
      {bare ? null : <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 36 }}>
        {back ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => { tap(); if (router.canGoBack()) router.back(); else router.replace('/'); }} style={{ marginLeft: -6, transform: [{ rotate: '90deg' }] }}>
            <Icon name="chevron" size={24} color={theme.c.navText} />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          {eyebrow ? <Text variant="eyebrow" tone="muted" numberOfLines={1}>{eyebrow}</Text> : null}
          {/* The web's MusePageHeader: italic serif title + the prismatic star cluster, then the module mantra
              (lib/page-header.ts) or the page description in letterspaced uppercase. */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text variant="display" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: 32, lineHeight: 38, flexShrink: 1 }}>{title}</Text>
            {!back || subtitle || pageMantra(title) ? <StarCluster /> : null}
          </View>
          {pageMantra(title) ?? subtitle ? <Text numberOfLines={2} style={{ fontFamily: fonts.uiMedium, fontSize: 12.5, letterSpacing: 1.8, textTransform: 'uppercase', color: theme.c.muted, marginTop: 2 }}>{pageMantra(title) ?? subtitle}</Text> : null}
        </View>
        {actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>{actions}</View> : null}
      </View>}
      {toolbar}
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <Atmosphere />
      {scroll ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {header}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: layout.gutter, paddingTop: 2, paddingBottom: insets.bottom + 72, gap: contentGap }}
            keyboardShouldPersistTaps={keyboardShouldPersistTaps}
            keyboardDismissMode="interactive"
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.c.navIcon} /> : undefined}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={{ flex: 1 }}>{header}{children}</View>
      )}
    </View>
  );
}

/** Section heading inside a screen: italic editorial title, optional count/action on the right. */
export function Section({ title, detail, action, children, gap = layout.rowGap }: { title: string; detail?: string; action?: React.ReactNode; children?: React.ReactNode; gap?: number }) {
  return (
    <View style={{ gap }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Text variant="section" accessibilityRole="header">{title}</Text>
          {detail ? <Text variant="meta" tone="muted">{detail}</Text> : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Native iOS page sheet with a Cancel / title / Done bar. */
export function Sheet({ visible, title, onClose, onDone, doneLabel = 'Save', doneDisabled, children }: { visible: boolean; title: string; onClose: () => void; onDone?: () => void; doneLabel?: string; doneDisabled?: boolean; children: React.ReactNode }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.c.background }}>
        <Atmosphere />
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.gutter, paddingTop: 14, paddingBottom: 8 }}>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} style={{ minWidth: 70 }}><Text variant="body" tone="link">Cancel</Text></Pressable>
          <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <Text variant="heading" numberOfLines={1}>{title}</Text>
            <AuraLine width={24} height={2} />
          </View>
          <View style={{ minWidth: 70, alignItems: 'flex-end' }}>
            {onDone ? <Pressable accessibilityRole="button" disabled={doneDisabled} onPress={onDone} hitSlop={10}><Text variant="heading" tone="link" style={{ opacity: doneDisabled ? 0.4 : 1 }}>{doneLabel}</Text></Pressable> : null}
          </View>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ padding: layout.gutter, gap: space.md, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/** ‹ Today › stepper used by Today, Planner, Wellness. */
export function DateStepper({ label, onPrev, onNext, onToday, isToday }: { label: string; onPrev: () => void; onNext: () => void; onToday: () => void; isToday: boolean }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <View style={{ transform: [{ rotate: '90deg' }] }}><IconButton icon="chevron" label="Previous day" onPress={onPrev} size={18} color={theme.c.navText} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={onToday} style={{ flex: 1, alignItems: 'center' }}>
        <Text variant="heading" color={theme.c.navText}>{label}</Text>
        {!isToday ? <Text variant="meta" tone="muted">Tap for today</Text> : null}
      </Pressable>
      <View style={{ transform: [{ rotate: '-90deg' }] }}><IconButton icon="chevron" label="Next day" onPress={onNext} size={18} color={theme.c.navText} /></View>
    </View>
  );
}
