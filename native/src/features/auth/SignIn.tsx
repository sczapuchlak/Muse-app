import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Atmosphere } from '@native/components/Surfaces';
import { CssGradient } from '@native/components/CssGradient';
import { Text } from '@native/components/Text';
import Svg, { Path } from 'react-native-svg';
import { MUSE_STAR_PATH, MuseButton, MuseStar, rem, webRadius } from '@native/components/MusePrimitives';
import { LoginTheme, LOGIN_FALLBACK_THEME, useTheme } from '@native/theme/ThemeProvider';
import { withAlpha } from '@native/theme/ink';
import { fonts } from '@native/theme/tokens';
import { supabase, museEnv } from '@native/lib/supabase';
// Same rule as lib/auth/paths.ts validLoginEmail (not imported: that module pulls in web navigation).
const validLoginEmail = (v: string) => v.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
// lib/brand.ts museBrand (the web module is not imported into native).
const MANTRA = 'Be the muse of your own life.';
const SUPPORT = "Life isn't one thing. Neither are you.";

type View_ = 'email' | 'code';
type Status = 'idle' | 'sending' | 'sent' | 'verifying' | 'invalid' | 'error';

/**
 * Production's sign-in (components/auth/MuseLogin.tsx in MuseLoginFrame, components/LoginPreview.css at ≤720px):
 * the story (logo, mantra, support, invitation) above the glass card, on the login atmosphere. Same invite-only
 * email-code policy as /auth/link + /auth/verify: shouldCreateUser is false and a missing account is never revealed.
 * Google and passkey sign-in are not offered here yet: they need native capability setup (docs/MUSE_NATIVE_HANDOFF.md),
 * so the card opens on the email step instead of the web's three choices.
 */
export function SignIn() {
  return <LoginTheme><SignInScreen /></LoginTheme>;
}

function SignInScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [view, setView] = useState<View_>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [focus, setFocus] = useState<'email' | 'code' | null>(null);
  const emailField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const codeField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const inFlight = useRef(false);
  const busy = status === 'sending' || status === 'verifying';

  useEffect(() => { if (cooldown <= 0) return; const t = setTimeout(() => setCooldown((v) => Math.max(0, v - 1)), 1000); return () => clearTimeout(t); }, [cooldown]);
  useEffect(() => { const t = setTimeout(() => (view === 'code' ? codeField : emailField).current?.focus(), 250); return () => clearTimeout(t); }, [view]);

  async function requestCode() {
    if (inFlight.current || cooldown > 0) return;
    if (!validLoginEmail(email)) { setStatus('invalid'); emailField.current?.focus(); return; }
    inFlight.current = true; setStatus('sending'); setError('');
    try {
      const { error: e } = await supabase().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
      if (e && ['over_email_send_rate_limit', 'over_request_rate_limit'].includes(e.code ?? '')) { setError('Please wait a minute before requesting another link.'); setStatus('error'); setCooldown(60); return; }
      // Like /auth/link: an unknown address looks exactly like a sent code.
      if (e && !['otp_disabled', 'user_not_found', 'email_not_confirmed'].includes(e.code ?? '')) { setError('Sign-in is temporarily unavailable. Please try again.'); setStatus('error'); return; }
      setCode(''); setCooldown(60); setStatus('sent'); setView('code');
    } catch { setError('Couldn’t reach sign-in. Check your connection and try again.'); setStatus('error'); }
    finally { inFlight.current = false; }
  }

  async function verifyCode() {
    if (inFlight.current) return;
    if (!/^\d{6}$/.test(code)) { setError('Enter the six-digit code from your email.'); setStatus('error'); codeField.current?.focus(); return; }
    inFlight.current = true; setStatus('verifying'); setError('');
    try {
      const { error: e } = await supabase().auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
      if (e) {
        const limited = Number(e.status) === 429;
        setError(limited ? 'Too many attempts. Please wait a minute before trying again.' : 'That code is incorrect, expired, or already used. Check the latest email or request a new code.');
        setStatus('error'); if (limited) setCooldown(60);
      }
      // Success: the session gate opens Muse.
    } catch { setError('Couldn’t verify your code. Please try again.'); setStatus('error'); }
    finally { inFlight.current = false; }
  }

  const feedback = status === 'invalid' ? 'Enter a valid email address.' : status === 'error' ? error : status === 'sending' ? 'Sending your sign-in code…' : status === 'verifying' ? 'Verifying your code…' : status === 'sent' ? 'Enter the six digits from your latest email.' : '';
  // .muse-login-story h1 at ≤720px: clamp(2rem, 8vw, 2.5rem), line-height 1.14.
  const h1 = Math.min(rem(2.5), Math.max(rem(2), width * 0.08));
  // The field's focus ring (:focus-visible outline in --focus-ring, 2px), drawn as its border on iPhone.
  const ring = (f: 'email' | 'code') => (focus === f ? { borderColor: c.focus, borderWidth: 2, paddingHorizontal: 11 } : null);
  const input = { minHeight: 46, paddingVertical: 10, paddingHorizontal: 12, color: c.text, backgroundColor: c.surfaceControl, borderWidth: 1, borderColor: c.border, borderRadius: webRadius.control, fontFamily: fonts.ui, fontSize: rem(0.9) } as const;
  const editorLabel = { fontFamily: fonts.ui, fontSize: rem(0.78), color: c.muted, marginBottom: 8 } as const; // .editor-label margin-bottom space-2, added to the form's 10px gap
  const primaryLabel = (label: string) => <><Text style={{ fontFamily: fonts.uiMedium, fontSize: rem(0.8), color: c.onAccent }}>{label}</Text><Svg width={9} height={15} viewBox="0 0 24 40"><Path d={MUSE_STAR_PATH} fill={c.onAccent} /></Svg></>; // .button-primary .muse-star { color: inherit }

  return (
    <View style={{ flex: 1 }}>
      <LoginAtmosphere />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 28, paddingTop: Math.max(24, insets.top), paddingBottom: Math.max(24, insets.bottom), paddingHorizontal: 20 }}>
          {/* .muse-login-story (the star cluster is hidden at ≤720px) */}
          <View>
            <View accessibilityRole="header" accessibilityLabel="muse" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ fontFamily: fonts.uiHeading, fontSize: rem(1.9), letterSpacing: -0.07 * rem(1.9), color: c.text }}>muse</Text>
              <MuseStar size={32} />
            </View>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: h1, lineHeight: h1 * 1.14, color: c.text, marginVertical: 20, maxWidth: 450 }}>{MANTRA}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(1.05), lineHeight: rem(1.05) * 1.7, color: c.text, maxWidth: rem(1.05) * 34 * 0.55 }}>{SUPPORT}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.9), lineHeight: rem(0.9) * 1.7, color: c.text, maxWidth: 380 }}>You are the muse. You are the artist. Your life is the masterpiece.</Text>
          </View>

          {/* .muse-login-glass */}
          <View style={{ padding: 24, borderRadius: webRadius.card, borderWidth: 1, borderColor: c.border, borderTopColor: c.edge, backgroundColor: c.surface, shadowColor: '#000', shadowOpacity: theme.dark ? 0.4 : 0.08, shadowRadius: 13, shadowOffset: { width: 0, height: 8 } }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.67), lineHeight: rem(0.67) * 1.7, letterSpacing: rem(0.67) * 0.1, color: c.muted }}>YOUR OWN LITTLE CORNER OF THE UNIVERSE</Text>
              <MuseStar size={14} />
            </View>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.ui, fontSize: rem(1.5), lineHeight: rem(1.5) * 1.5, color: c.text, marginVertical: 10 }}>Welcome to Muse.</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.82), lineHeight: rem(0.82) * 1.5, color: c.muted, marginTop: 8 }}>For everything you are and everything you're becoming.</Text>

            {view === 'email' ? (
              <View style={{ gap: 10, marginTop: 24, marginBottom: 12 }}>
                <Text style={editorLabel}>Email address</Text>
                <TextInput ref={emailField} accessibilityLabel="Email address" value={email} editable={!busy} maxLength={254} placeholder="you@example.com" placeholderTextColor={c.muted}
                  autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="send" selectionColor={c.focus}
                  onChangeText={(t) => { setEmail(t); setStatus('idle'); setError(''); }} onSubmitEditing={() => void requestCode()} onFocus={() => setFocus('email')} onBlur={() => setFocus(null)} style={[input, ring('email')]} />
                <MuseButton primary disabled={busy || cooldown > 0} onPress={() => void requestCode()} accessibilityLabel="Send me a code" height={44}>
                  {primaryLabel(status === 'sending' ? 'Sending…' : cooldown > 0 ? `Try again in ${cooldown}s` : 'Send me a code')}
                </MuseButton>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 24, marginBottom: 12 }}>
                <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Code for {email.trim()}</Text>
                <Text style={editorLabel}>Six-digit verification code</Text>
                <TextInput ref={codeField} accessibilityLabel="Six-digit verification code" value={code} editable={!busy} maxLength={6} placeholder="000000" placeholderTextColor={c.muted}
                  keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" returnKeyType="done" selectionColor={c.focus}
                  onChangeText={(t) => { setCode(t.replace(/\D/g, '').slice(0, 6)); setStatus('idle'); setError(''); }} onSubmitEditing={() => void verifyCode()} onFocus={() => setFocus('code')} onBlur={() => setFocus(null)} style={[input, ring('code')]} />
                <MuseButton primary disabled={busy} onPress={() => void verifyCode()} accessibilityLabel="Verify and enter Muse" height={44}>
                  {primaryLabel(status === 'verifying' ? 'Verifying…' : 'Verify & enter Muse')}
                </MuseButton>
                {/* .editor-actions: margin-top space-3, gap space-2 */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  <MuseButton label={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'} disabled={busy || cooldown > 0} onPress={() => void requestCode()} />
                  <MuseButton label="Change email" disabled={busy} onPress={() => { setView('email'); setCode(''); setStatus('idle'); setError(''); }} />
                </View>
              </View>
            )}

            <Text accessibilityLiveRegion="polite" accessibilityRole={status === 'error' || status === 'invalid' ? 'alert' : undefined}
              style={{ fontFamily: fonts.ui, fontSize: rem(0.78), lineHeight: rem(0.78) * 1.6, minHeight: rem(0.78) * 4.8, color: c.text }}>{feedback}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: rem(0.72), color: c.muted }}>Private, invite-only access.</Text>
          </View>

          {museEnv !== 'production' ? <Text variant="meta" tone="muted" center>{museEnv === 'staging' ? 'Staging' : 'Development'} · uses the {museEnv} database</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/**
 * components/auth/LoginAtmosphere.tsx + .css: the theme's atmosphere with the login starfield (84 points: dots, and
 * a Muse star every seventh); with the Disco Damage fallback, the neon pools over #050507 instead of Disco's artwork.
 */
function LoginAtmosphere() {
  const { theme } = useTheme();
  const { height } = useWindowDimensions();
  const c = theme.c;
  const neon = theme.id === LOGIN_FALLBACK_THEME;
  const mix = (color: string, p: number) => withAlpha(color, p / 100);
  const pink = c.pop, aqua = c.primary, purple = c.secondary;
  const before = [
    `radial-gradient(ellipse 42% 35% at -6% 12%, ${mix(pink, 42)}, transparent 76%)`,
    `radial-gradient(ellipse 37% 30% at 103% 8%, ${mix(aqua, 40)}, transparent 79%)`,
    `radial-gradient(ellipse 27% 37% at 100% 80%, ${mix(purple, 40)}, transparent 80%)`,
    `radial-gradient(ellipse 34% 28% at 8% 104%, ${mix(aqua, 32)}, transparent 80%)`,
    `radial-gradient(ellipse 24% 23% at 73% 108%, ${mix(pink, 40)}, transparent 82%)`,
    `radial-gradient(ellipse 19% 17% at 104% 47%, ${mix(c.star1, 20)}, transparent 85%)`,
  ].join(', ');
  const after = [
    `radial-gradient(ellipse 24% 20% at 0% 59%, ${mix(purple, 24)}, transparent 83%)`,
    `radial-gradient(ellipse 22% 16% at 68% -7%, ${mix(pink, 22)}, transparent 83%)`,
  ].join(', ');
  const stars = [c.star1, c.star2, c.star3];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {neon ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#050507' }]}>
          <CssGradient css={before} vh={height} style={StyleSheet.absoluteFill} />
          <CssGradient css={after} vh={height} style={StyleSheet.absoluteFill} />
        </View>
      ) : <Atmosphere />}
      {Array.from({ length: 84 }, (_, i) => {
        const x = (i * 37 + 3) % 100, y = (i * 29 + 7) % 100, color = stars[i % 3]!, opacity = 0.2 + (i % 4) * 0.12;
        const sparkle = i % 7 === 0;
        return (
          <View key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, opacity, alignItems: 'center', justifyContent: 'center', shadowColor: color, shadowOpacity: 1, shadowRadius: sparkle ? 3 : 4 }}>
            {sparkle ? <MuseStar size={i % 21 === 0 ? 10 : 5} color={i % 3 === 0 ? 'aqua' : i % 3 === 1 ? 'pink' : 'purple'} />
              : <View style={{ width: 1.5, height: 1.5, borderRadius: 1, backgroundColor: color }} />}
          </View>
        );
      })}
    </View>
  );
}
