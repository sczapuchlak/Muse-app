import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Atmosphere, Card, AuraLine } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Field, type FieldRef } from '@native/components/Controls';
import { supabase, museEnv } from '@native/lib/supabase';
// Same rule as lib/auth/paths.ts validLoginEmail (not imported: that module pulls in web navigation).
const validLoginEmail = (v: string) => v.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/**
 * Invite-only email code, the same policy as Muse Web's /auth/link + /auth/verify:
 * shouldCreateUser is false, and a missing account is never revealed.
 * Passkeys and Google need native capability setup (see docs/MUSE_NATIVE_HANDOFF.md).
 */
export function SignIn() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const codeRef = useRef<FieldRef>(null);

  async function send() {
    if (!validLoginEmail(email)) { setError('Enter a valid email address.'); return; }
    setBusy(true); setError('');
    const { error: e } = await supabase().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    setBusy(false);
    if (e && ['over_email_send_rate_limit', 'over_request_rate_limit'].includes(e.code ?? '')) { setError('Please wait a minute before requesting another code.'); return; }
    // Like the web: an unknown address looks exactly like a sent code.
    if (e && !['otp_disabled', 'user_not_found', 'email_not_confirmed'].includes(e.code ?? '')) { setError('Sign-in is temporarily unavailable. Please try again.'); return; }
    setStep('code');
    setTimeout(() => codeRef.current?.focus(), 250);
  }
  async function verify() {
    if (!/^\d{6}$/.test(code)) { setError('Enter the six-digit code from your email.'); return; }
    setBusy(true); setError('');
    const { error: e } = await supabase().auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    setBusy(false);
    if (e) setError(Number(e.status) === 429 ? 'Too many attempts. Please wait a minute.' : 'That code is incorrect, expired, or already used. Check the latest email or request a new code.');
  }

  return (
    <View style={{ flex: 1 }}>
      <Atmosphere />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: 20, paddingTop: insets.top }}>
        <View style={{ alignItems: 'center', gap: 6, marginBottom: 22 }}>
          <Text variant="display" style={{ fontSize: 44, lineHeight: 50 }}>Muse</Text>
          <AuraLine width={48} />
          <Text variant="quote" tone="muted" center>Your life, thoughtfully together.</Text>
        </View>
        <Card pad={18}>
          <View style={{ gap: 12 }}>
            {step === 'email' ? (
              <>
                <Text variant="heading">Sign in</Text>
                <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={send} error={error || undefined} />
                <Button label="Email me a code" onPress={send} busy={busy} />
              </>
            ) : (
              <>
                <Text variant="heading">Check your email</Text>
                <Text variant="meta" tone="muted">We sent a six-digit code to {email.trim()}.</Text>
                <Field ref={codeRef} label="Code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" returnKeyType="done" onSubmitEditing={verify} error={error || undefined} style={{ letterSpacing: 6, fontSize: 20 }} />
                <Button label="Sign in" onPress={verify} busy={busy} />
                <Button kind="ghost" compact label="Use a different email" onPress={() => { setStep('email'); setCode(''); setError(''); }} />
              </>
            )}
          </View>
        </Card>
        {museEnv !== 'production' ? <Text variant="meta" tone="muted" center style={{ marginTop: 14 }}>{museEnv === 'staging' ? 'Staging' : 'Development'} · uses the {museEnv} database</Text> : null}
      </KeyboardAvoidingView>
    </View>
  );
}
