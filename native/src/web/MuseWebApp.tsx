import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import { navigationAction, pageAppearance, recoveryOrigin } from './policy';
import { webBootstrap } from './bootstrap';
import { nativeViewportScript } from './viewport';
import { randomUUID } from 'expo-crypto';
import * as Sharing from 'expo-sharing';
import { shareBootstrap } from './share-bootstrap';
import { parseShareRequest } from './share-policy';
import { presentShare } from './native-share';
import { nativeGreetingScript } from './greeting';
import { nativeCalendarScript } from './calendar';
import { nativeMobileLayoutScript } from './mobile-layout';

/** One document owns all ordinary routes, immersive editors, web stores, and the actual Muse navigation. */
export function MuseWebApp() {
  const insets = useSafeAreaInsets();
  const configuration = useMemo(() => {
    try {
      return { origin: recoveryOrigin(process.env.EXPO_PUBLIC_MUSE_ENV, process.env.EXPO_PUBLIC_MUSE_WEB_URL), error: null };
    } catch (error) { return { origin: null, error: (error as Error).message }; }
  }, []);
  // WebView 14's default generic is undefined, which intersects its props to never in TS 6.
  const web = useRef<WebView<{}>>(null);
  const canGoBack = useRef(false);
  const currentUrl = useRef('');
  const sharing = useRef(false);
  const [shareToken] = useState(randomUUID);
  const [fileSharing, setFileSharing] = useState(false);
  const [appearance, setAppearance] = useState({ background: '#f8f5fd', dark: false });
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const origin = configuration.origin;
  // Stable source: theme/keyboard/message updates must never reload a document or reset unsaved work.
  const source = useMemo(() => origin ? { uri: `${origin}/` } : null, [origin]);
  const viewport = useMemo(() => origin ? nativeViewportScript(insets, origin) : '', [origin, insets.top, insets.bottom, insets.left, insets.right]);
  const shareScript = useMemo(() => origin ? shareBootstrap(origin, shareToken, fileSharing) : '', [origin, shareToken, fileSharing]);
  const greetingScript = useMemo(() => origin ? nativeGreetingScript(origin) : '', [origin]);
  const calendarScript = useMemo(() => origin ? nativeCalendarScript(origin) : '', [origin]);
  const mobileLayoutScript = useMemo(() => origin ? nativeMobileLayoutScript(origin) : '', [origin]);
  const bootstrap = useMemo(() => origin ? `${webBootstrap(origin)}\n${viewport}\n${shareScript}\n${greetingScript}\n${calendarScript}\n${mobileLayoutScript}` : '', [origin, viewport, shareScript, greetingScript, calendarScript, mobileLayoutScript]);
  useEffect(() => { if (mobileLayoutScript) web.current?.injectJavaScript(mobileLayoutScript); }, [mobileLayoutScript]);
  useEffect(() => { if (greetingScript) web.current?.injectJavaScript(greetingScript); }, [greetingScript]);
  useEffect(() => { if (calendarScript) web.current?.injectJavaScript(calendarScript); }, [calendarScript]);
  useEffect(() => { if (viewport) web.current?.injectJavaScript(viewport); }, [viewport]);
  useEffect(() => { if (shareScript) web.current?.injectJavaScript(shareScript); }, [shareScript]);
  useEffect(() => {
    let mounted = true;
    void Sharing.isAvailableAsync().then(available => { if (mounted) setFileSharing(available); }).catch(() => undefined);
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

  function openExternal(url: string) {
    void Linking.openURL(url).catch(() => Alert.alert('Couldn’t open this link', 'Please try again.'));
  }
  const ink = appearance.dark ? '#ffffff' : '#17141e';
  return (
    <View style={[styles.fill, { backgroundColor: appearance.background }]}>
      <StatusBar style={appearance.dark ? 'light' : 'dark'} />
      {source && origin ? <WebView<{}>
        ref={web}
        style={[styles.fill, { backgroundColor: appearance.background }]}
        source={source}
        // The wildcard prevents WebView's implicit OS-link handoff; our policy checks every top-level URL.
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(request) => {
          if (request.isTopFrame === false) return true;
          const action = navigationAction(request.url, origin);
          if (action === 'internal') return true;
          if (action === 'external' && request.navigationType === 'click') openExternal(request.url);
          return false;
        }}
        onOpenWindow={({ nativeEvent: { targetUrl } }) => {
          const action = navigationAction(targetUrl, origin);
          if (action === 'internal') web.current?.injectJavaScript(`window.location.assign(${JSON.stringify(targetUrl)}); true;`);
          else if (action === 'external') openExternal(targetUrl);
        }}
        injectedJavaScriptBeforeContentLoaded={bootstrap}
        injectedJavaScript={bootstrap}
        injectedJavaScriptBeforeContentLoadedForMainFrameOnly
        injectedJavaScriptForMainFrameOnly
        onMessage={({ nativeEvent }) => {
          const next = pageAppearance(nativeEvent.data, nativeEvent.url, origin);
          if (next) { setAppearance(previous => previous.background === next.background && previous.dark === next.dark ? previous : next); return; }
          const request = parseShareRequest(nativeEvent.data, nativeEvent.url, origin, shareToken);
          if (!request) return;
          const respond = (outcome: string) => web.current?.injectJavaScript(`window.__museNativeShareResult?.(${JSON.stringify(shareToken)}, ${JSON.stringify(request.id)}, ${JSON.stringify(outcome)}); true;`);
          if (sharing.current) { respond('error'); return; }
          sharing.current = true;
          void presentShare(request).then(respond).catch(() => respond('error')).finally(() => { sharing.current = false; });
        }}
        onNavigationStateChange={(state) => { canGoBack.current = state.canGoBack; currentUrl.current = state.url; }}
        onLoadStart={() => { setLoading(true); setFailure(null); }}
        onLoadEnd={() => setLoading(false)}
        onError={() => { setLoading(false); setFailure('Muse couldn’t connect. Check your connection, then try again.'); }}
        onHttpError={({ nativeEvent }) => {
          // Resource failures must not cover a functioning page (or its unsaved editor).
          if (nativeEvent.url === currentUrl.current && nativeEvent.statusCode >= 400) {
            setLoading(false); setFailure('This page couldn’t load. Please try again.');
          }
        }}
        onContentProcessDidTerminate={() => { setLoading(false); setFailure('Muse needs to reopen this page. Your last saved changes are kept.'); }}
        allowsBackForwardNavigationGestures
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        // WKWebView keeps the web app's own cookie session. Safari and native Keychain sessions stay separate.
        incognito={false}
        sharedCookiesEnabled={false}
        thirdPartyCookiesEnabled={false}
        mixedContentMode="never"
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        javaScriptCanOpenWindowsAutomatically={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        mediaCapturePermissionGrantType="prompt"
        textZoom={100}
      /> : null}
      {loading && !failure && !configuration.error ? <View pointerEvents="none" style={styles.loading} accessibilityLabel="Opening Muse" accessibilityRole="progressbar"><ActivityIndicator color={ink} /></View> : null}
      {failure || configuration.error ? <View style={[styles.recovery, { backgroundColor: appearance.background }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: ink }]}>Muse</Text>
        <Text accessibilityRole="alert" style={[styles.message, { color: ink }]}>{configuration.error ?? failure}</Text>
        {!configuration.error ? <Pressable accessibilityRole="button" onPress={() => { setFailure(null); setLoading(true); web.current?.reload(); }} style={[styles.retry, { borderColor: ink }]}><Text style={{ color: ink }}>Try again</Text></Pressable> : null}
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  loading: { position: 'absolute', top: '50%', alignSelf: 'center' },
  recovery: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 18 },
  title: { fontSize: 28 },
  message: { textAlign: 'center', fontSize: 16, lineHeight: 24 },
  retry: { minHeight: 48, minWidth: 120, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
});
