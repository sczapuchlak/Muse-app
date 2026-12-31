import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, View, type ScrollViewProps, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Atmosphere, AuraLine } from './Surfaces';
import { Text } from './Text';
import { Icon } from './Icon';
import { IconButton, tap } from './Controls';
import { LooseColors, SkyColors, skyTheme, useTheme } from '@native/theme/ThemeProvider';
import { StarCluster } from './StarCluster';
import { MuseModal } from './MuseModal';
import { GlassPopover } from './GlassPopover';
import { MuseSheet, sheet } from './MuseSheet';
import { pageMantra } from '@/lib/page-header';
import { fonts } from '@native/theme/tokens';
import { header as rhythm, layout, space } from '@native/theme/tokens';

type ScreenProps = {
  title: string;
  eyebrow?: string;
  /** The web page header's description line under the title (MusePageHeader description). */
  subtitle?: string;
  /** Show a back chevron (stack screens). Tab roots leave it off. */
  back?: boolean;
  actions?: React.ReactNode;
  /** Handles Back itself; return false to leave the screen as usual. */
  onBack?: () => boolean;
  backLabel?: string;
  /** Sits under the title row, e.g. a date stepper or segmented control. */
  toolbar?: React.ReactNode;
  /** The section's tabs. They sit at the top of the page's one container, which holds everything below the title. */
  nav?: React.ReactNode;
  /** The container without tabs (Planner, Insights, Spaces). */
  canvas?: boolean;
  /** Cards in the container keep the theme's gradient edge (Journal). */
  richCards?: boolean;
  /** Cards sit straight on the sky and wear the container colour (Daily Edit, Planner, Rituals). */
  loose?: boolean;
  children?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Render your own list (FlatList) instead of the default ScrollView. */
  scroll?: boolean;
  contentGap?: number;
  scrollViewRef?:React.RefObject<ScrollViewInstance|null>;
  /** No title row (the web's module pages lead with their section nav, not a page title). */
  bare?: boolean;
  /** Fit a long uppercase module mantra on one line, without changing body typography. */
  compactMantra?: boolean;
} & Pick<ScrollViewProps, 'keyboardShouldPersistTaps'>;

/** Every Muse screen: atmosphere, a compact editorial header, one scroll. No duplicate native header. */
export function Screen({ title, eyebrow, back, actions, toolbar, nav, canvas, richCards, loose, children, refreshing = false, onRefresh, scroll = true, contentGap = layout.sectionGap, keyboardShouldPersistTaps = 'handled', bare, subtitle, compactMantra,scrollViewRef, onBack, backLabel = 'Back' }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const theme = skyTheme(useTheme().theme);
  const split = title.includes('\n') ? (title.split('\n', 2) as [string, string]) : null, plainTitle = title.replace(/\n/g, ' ');
  const backButton = back ? (
    <Pressable accessibilityRole="button" accessibilityLabel={backLabel} hitSlop={12} onPress={() => { tap(); if (onBack?.()) return; if (router.canGoBack()) router.back(); else router.replace('/'); }} style={{ marginLeft: -6, transform: [{ rotate: '90deg' }] }}>
      <Icon name="chevron" size={24} color={theme.c.navText} />
    </Pressable>
  ) : null;
  const inSheet = !!nav || !!canvas, gutter = inSheet ? sheet.pad - 1 : layout.gutter;
  const header = (
    <View style={{ paddingTop: insets.top + (bare ? 12 : rhythm.top), paddingHorizontal: layout.gutter }}>
      <SkyColors>
      {bare ? null : split ? (
        // A title given as two lines ("The Cosmic\nObservatory"): the stars sit right after the first line, the page's
        // action sits across from that first line, and the second line has the row to itself (her Dec 18 layout).
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.xs }}>
          {backButton ? <View style={{ minHeight: 37, justifyContent: 'center' }}>{backButton}</View> : null}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 37 }}>
              <Text variant="display" accessibilityRole="header" accessibilityLabel={plainTitle} numberOfLines={1} style={{ fontSize: 35.2, lineHeight: 36.96, letterSpacing: -1.232, flexShrink: 1 }}>{split[0]}</Text>
              <StarCluster />
              <View style={{ flex: 1 }} />
              {actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>{actions}</View> : null}
            </View>
            <Text variant="display" numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no" adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: 35.2, lineHeight: 36.96, letterSpacing: -1.232 }}>{split[1]}</Text>
          </View>
        </View>
      ) : <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 36 }}>
        {backButton}
        <View style={{ flex: 1 }}>
          {eyebrow ? <Text variant="eyebrow" tone="muted" numberOfLines={1}>{eyebrow}</Text> : null}
          {/* The web's MusePageHeader: italic serif title + the prismatic star cluster, then the module mantra
              (lib/page-header.ts) or the page description in letterspaced uppercase. */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {/* A two-line title carries the cluster inline, right after its last word, as the web's h1 does. */}
            <Text variant="display" accessibilityRole="header" numberOfLines={title.length > 24 ? 2 : 1} adjustsFontSizeToFit={title.length <= 24} minimumFontScale={0.75} style={{ fontSize: 35.2, lineHeight: 36.96, letterSpacing:-1.232, flexShrink: 1 }}>{title}{title.length > 24 && (!back || subtitle || pageMantra(title)) ? <View style={{ width: 82, height: 26 }}><StarCluster /></View> : null}</Text>
            {/* Up to 24 characters stays on one line (shrinking a little if it must) with the stars on its right: her Dec 18 rule, every page title on one line. */}
            {title.length <= 24 && (!back || subtitle || pageMantra(title)) ? <StarCluster /> : null}
          </View>
        </View>
        {actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>{actions}</View> : null}
      </View>}
      {!bare&&(pageMantra(plainTitle)??subtitle)?<Text numberOfLines={compactMantra?1:3} adjustsFontSizeToFit={compactMantra} minimumFontScale={0.85} style={{fontFamily:fonts.uiMedium,fontSize:11.2,lineHeight:16.8,letterSpacing:1.232,textTransform:'uppercase',color:theme.c.muted,marginTop:rhythm.tagline}}>{pageMantra(plainTitle)??subtitle}</Text>:null}
      </SkyColors>
      {toolbar && !inSheet ? <View style={{ marginTop: bare ? 0 : rhythm.nav }}>{toolbar}</View> : null}
    </View>
  );
  // Theme background → title → one container → its tabs → a hairline → the content (web MuseCanvas).
  const frame = (body: React.ReactNode) => inSheet ? <><View style={{ height: rhythm.nav }} /><MuseSheet plain={!richCards}>{nav || toolbar ? <View style={{ paddingHorizontal: gutter, gap: 10, paddingTop: nav ? 0 : 10 }}>{nav}{toolbar}</View> : null}{body}</MuseSheet></> : loose ? <LooseColors>{body}</LooseColors> : body;
  return (
    <View style={{ flex: 1 }}>
      <Atmosphere />
      {scroll ? (
        // iOS: the scroll view moves its own content clear of the keyboard (automaticallyAdjustKeyboardInsets).
        // KeyboardAvoidingView 'padding' could stay stuck after an interactive keyboard dismiss, shrinking the whole
        // page into a short scrolling box with a blank keyboard-sized gap below (Today on a past day, 2026-12-19).
        <View style={{ flex: 1 }}>
          {header}
          {frame(<ScrollView ref={scrollViewRef}
            style={{ flex: 1 }}
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: bare ? 2 : inSheet ? 14 : rhythm.content, paddingBottom: back ? insets.bottom + 16 : 12, gap: contentGap }}
            keyboardShouldPersistTaps={keyboardShouldPersistTaps}
            keyboardDismissMode="interactive"
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.c.navIcon} /> : undefined}
          >
            {children}
          </ScrollView>)}
        </View>
      ) : (
        <View style={{ flex: 1 }}>{header}{frame(children)}</View>
      )}
    </View>
  );
}

/** Section heading inside a screen: italic editorial title, optional count/action on the right. */
export function Section({ title, detail, action, children, gap = layout.rowGap, sky }: { title: string; detail?: string; action?: React.ReactNode; children?: React.ReactNode; gap?: number; /** heading sits on the page sky (Astral: page inks) */ sky?: boolean }) {
  const heading = <><Text variant="section" accessibilityRole="header">{title}</Text>{detail ? <Text variant="meta" tone="muted">{detail}</Text> : null}</>;
  return (
    <View style={{ gap }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          {sky ? <SkyColors>{heading}</SkyColors> : heading}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

/** Production's dialogs (MuseModal) on a phone: a floating glass card with the title, a × close, and, with `onDone`,
 * the Cancel / primary footer. Not a full page. */
export function Sheet({ visible, title, onClose, onDone, doneLabel = 'Save', doneDisabled, children, scrollEnabled = true, size, popover }: { visible: boolean; title: string; onClose: () => void; onDone?: () => void; doneLabel?: string; doneDisabled?: boolean; children: React.ReactNode; scrollEnabled?: boolean; size?: 'auto' | 'tall'; /** Production opens this as a GlassPopover by its trigger, not a modal */ popover?: boolean | 'bare' }) {
  if (popover) return <GlassPopover visible={visible} title={title} bare={popover === 'bare'} onClose={onClose} onDone={onDone} doneLabel={doneLabel} doneDisabled={doneDisabled} scrollEnabled={scrollEnabled}>{children}</GlassPopover>;
  return <MuseModal visible={visible} title={title} onClose={onClose} onDone={onDone} doneLabel={doneLabel} doneDisabled={doneDisabled} scrollEnabled={scrollEnabled} size={size}>{children}</MuseModal>;
}

/** ‹ Today › stepper used by Today, Planner, Wellness. */
export function DateStepper({ label, onPrev, onNext, onToday, isToday, sky }: { label: string; onPrev: () => void; onNext: () => void; onToday: () => void; isToday: boolean; /** sits on the page sky (Astral: page inks) */ sky?: boolean }) {
  const base = useTheme().theme, theme = sky ? skyTheme(base) : base;
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <View style={{ transform: [{ rotate: '90deg' }] }}><IconButton icon="chevron" label="Previous day" onPress={onPrev} size={18} color={theme.c.navText} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Go to today" onPress={onToday} style={{ flex: 1, alignItems: 'center' }}>
        <Text variant="heading" color={theme.c.navText}>{label}</Text>
        {!isToday ? <Text variant="meta" tone="muted">Tap for today</Text> : null}
      </Pressable>
      <View style={{ transform: [{ rotate: '-90deg' }] }}><IconButton icon="chevron" label="Next day" onPress={onNext} size={18} color={theme.c.navText} /></View>
    </View>
  );
  return sky ? <SkyColors>{body}</SkyColors> : body;
}
