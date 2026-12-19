import { PREVIEW, SAMPLE_TOOLS, SAMPLE_MODE_KEY, initializeSampleMode } from './previewMode';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SampleDataTools} from './SampleDataTools';
import {SafeAreaInsetsContext,useSafeAreaInsets} from 'react-native-safe-area-context';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { backendConfigured, supabase } from '@native/lib/supabase';
import { startRegistry, clearRegistry } from './stores';
import { startHealth, stopHealth } from '@native/health/sync';
import { Loading, ErrorState } from '@native/components/Feedback';
import { Text } from '@native/components/Text';
import { Atmosphere } from '@native/components/Surfaces';
import { SignIn } from '@native/features/auth/SignIn';

export type Profile = { id: string; firstName: string; timeZone: string; email: string };
const profileListeners=new Set<(p:Profile)=>void>();
/** Apply only a confirmed save from the account owner; existing records keep their capture timezone. */
export function applySavedProfile(p:Profile){startRegistry({id:p.id,firstName:p.firstName,timeZone:p.timeZone});for(const listener of profileListeners)listener(p);}
const ProfileContext = createContext<Profile | null>(null);
export function useProfile(): Profile {
  const p = useContext(ProfileContext);
  if (!p) throw new Error('useProfile outside the signed-in app');
  return p;
}

const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

/** Signed out → Sign in. Signed in → load the same private profile row the web layout loads. */
export function SessionGate({ children }: { children: React.ReactNode }) {
  const insets=useSafeAreaInsets();
  const [ready,setReady]=useState(!SAMPLE_TOOLS);
  useEffect(()=>{if(!SAMPLE_TOOLS)return;void AsyncStorage.getItem(SAMPLE_MODE_KEY).then(initializeSampleMode).finally(()=>setReady(true));},[]);
  if(!ready)return <Centered><Loading label="Opening Muse…"/></Centered>;
  const content=PREVIEW?<PreviewGate>{children}</PreviewGate>:<LiveSessionGate>{children}</LiveSessionGate>;
  return <View style={{flex:1,paddingTop:SAMPLE_TOOLS?insets.top:0}}>{SAMPLE_TOOLS?<SampleDataTools/>:null}<View style={{flex:1}}>{SAMPLE_TOOLS?<SafeAreaInsetsContext.Provider value={{...insets,top:0}}>{content}</SafeAreaInsetsContext.Provider>:content}</View></View>;
}

/** Development preview only: a local profile and in-memory stores (src/data/preview.ts). */
function PreviewGate({ children }: { children: React.ReactNode }) {
  const [profile,setProfile] = useState<Profile>(() => { const p = { id: 'preview', firstName: 'Stephanie', timeZone: deviceZone(), email: '' }; startRegistry({ id: p.id, firstName: p.firstName, timeZone: p.timeZone }); return p; });
  useEffect(()=>{const update=(p:Profile)=>setProfile(old=>old?.id===p.id?p:old);profileListeners.add(update);return()=>{profileListeners.delete(update);};},[]);
  return <ProfileContext.Provider value={profile}>{children}</ProfileContext.Provider>;
}

function LiveSessionGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!backendConfigured()) return;
    const sb = supabase();
    void sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_event, next) => setSession(next));
    // Token refresh only while the app is in front (Supabase's React Native guidance).
    sb.auth.startAutoRefresh();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') sb.auth.startAutoRefresh(); else sb.auth.stopAutoRefresh(); });
    return () => { data.subscription.unsubscribe(); sub.remove(); sb.auth.stopAutoRefresh(); };
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId || !session) { setProfile(null); clearRegistry(); stopHealth(); return; }
    let alive = true;
    setError('');
    // Never await other Supabase calls inside the auth callback; this effect runs after it.
    void supabase().from('profiles').select('*').eq('id', userId).single().then(({ data, error: e }) => {
      if (!alive) return;
      if (e || !data) { setError('Your private profile could not be loaded. Check your connection and try again.'); return; }
      const row = data as { first_name?: string | null; time_zone?: string | null };
      const p: Profile = { id: userId, firstName: row.first_name ?? '', timeZone: row.time_zone || deviceZone(), email: session.user.email ?? '' };
      startRegistry({ id: p.id, firstName: p.firstName, timeZone: p.timeZone });
      void startHealth(p.id);
      setProfile(p);
    });
    return () => { alive = false; };
  }, [userId, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{const update=(p:Profile)=>setProfile(old=>old?.id===p.id?p:old);profileListeners.add(update);return()=>{profileListeners.delete(update);};},[]);
  if (!backendConfigured()) return <Centered><Text variant="title" center>Muse isn’t configured</Text><Text variant="body" tone="muted" center>Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to native/.env.local (see .env.example), then restart Expo.</Text></Centered>;
  if (session === undefined) return <Centered><Loading label="Opening Muse…" /></Centered>;
  if (!session) return <SignIn />;
  if (error) return <Centered><ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} /></Centered>;
  if (!profile || profile.id !== session.user.id) return <Centered><Loading label="Opening your space…" /></Centered>;

  return <ProfileContext.Provider value={profile}>{children}</ProfileContext.Provider>;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}><Atmosphere />{children}</View>;
}

export async function signOut() { await supabase().auth.signOut(); }
