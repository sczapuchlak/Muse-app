import { PREVIEW, SAMPLE_TOOLS, SAMPLE_MODE_KEY, initializeSampleMode } from './previewMode';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SampleDataTools} from './SampleDataTools';
import {SafeAreaInsetsContext,useSafeAreaInsets} from 'react-native-safe-area-context';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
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
export function applySavedProfile(p:Profile){startRegistry({id:p.id,firstName:p.firstName,timeZone:p.timeZone});cacheProfile(p);for(const listener of profileListeners)listener(p);}

/**
 * The last confirmed profile on this device, so a returning reader opens straight into Muse; the row is still read
 * from Supabase on every launch and replaces it. Only identity fields (name, time zone, email), never tokens.
 */
const PROFILE_KEY='muse.profile';
async function readCachedProfile(userId:string):Promise<Profile|null>{try{const raw=await AsyncStorage.getItem(PROFILE_KEY);const p=raw?JSON.parse(raw) as Profile:null;return p&&p.id===userId&&typeof p.timeZone==='string'?p:null;}catch{return null;}}
function cacheProfile(p:Profile){void AsyncStorage.setItem(PROFILE_KEY,JSON.stringify(p)).catch(()=>undefined);}
const forgetProfile=()=>AsyncStorage.removeItem(PROFILE_KEY).catch(()=>undefined);

/** The launch splash stays up until Muse can show a real screen (Today, sign-in or an error), never a spinner page. */
const revealApp=()=>void SplashScreen.hideAsync().catch(()=>undefined);
function useReveal(settled:boolean){useEffect(()=>{if(settled)revealApp();},[settled]);}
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
  // A slow or stalled network never holds the splash forever: after a few seconds the loading screen shows instead.
  useEffect(()=>{const t=setTimeout(revealApp,6000);return()=>clearTimeout(t);},[]);
  useEffect(()=>{if(!SAMPLE_TOOLS)return;void AsyncStorage.getItem(SAMPLE_MODE_KEY).then(initializeSampleMode).finally(()=>setReady(true));},[]);
  if(!ready)return <Centered><Loading label="Opening Muse…"/></Centered>;
  const content=PREVIEW?<PreviewGate>{children}</PreviewGate>:<LiveSessionGate>{children}</LiveSessionGate>;
  return <View style={{flex:1,paddingTop:SAMPLE_TOOLS?insets.top:0}}>{SAMPLE_TOOLS?<SampleDataTools/>:null}<View style={{flex:1}}>{SAMPLE_TOOLS?<SafeAreaInsetsContext.Provider value={{...insets,top:0}}>{content}</SafeAreaInsetsContext.Provider>:content}</View></View>;
}

/** Development preview only: a local profile and in-memory stores (src/data/preview.ts). */
function PreviewGate({ children }: { children: React.ReactNode }) {
  const [profile,setProfile] = useState<Profile>(() => { const p = { id: 'preview', firstName: 'Stephanie', timeZone: deviceZone(), email: '' }; startRegistry({ id: p.id, firstName: p.firstName, timeZone: p.timeZone }); return p; });
  useReveal(true);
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
    if (!userId || !session) { setProfile(null); clearRegistry(); stopHealth(); if (session === null) void forgetProfile(); return; }
    let alive = true;
    setError('');
    // Never await other Supabase calls inside the auth callback; this effect runs after it.
    void (async () => {
      // The profile this device last confirmed opens Muse at once; the fresh row below replaces it if it changed.
      const cached = await readCachedProfile(userId);
      if (!alive) return;
      if (cached) { startRegistry({ id: cached.id, firstName: cached.firstName, timeZone: cached.timeZone }); void startHealth(cached.id); setProfile(cached); }
      const { data, error: e } = await supabase().from('profiles').select('*').eq('id', userId).single();
      if (!alive) return;
      // Offline with a remembered profile: keep going; each screen shows its own connection state.
      if (e || !data) { if (!cached) setError('Your private profile could not be loaded. Check your connection and try again.'); return; }
      const row = data as { first_name?: string | null; time_zone?: string | null };
      const p: Profile = { id: userId, firstName: row.first_name ?? '', timeZone: row.time_zone || deviceZone(), email: session.user.email ?? '' };
      cacheProfile(p);
      if (!cached) void startHealth(p.id);
      if (cached && cached.firstName === p.firstName && cached.timeZone === p.timeZone && cached.email === p.email) return;
      startRegistry({ id: p.id, firstName: p.firstName, timeZone: p.timeZone });
      setProfile(p);
    })();
    return () => { alive = false; };
  }, [userId, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(()=>{const update=(p:Profile)=>setProfile(old=>old?.id===p.id?p:old);profileListeners.add(update);return()=>{profileListeners.delete(update);};},[]);
  useReveal(!backendConfigured() || session === null || !!error || (!!profile && !!session && profile.id === session.user.id));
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

export async function signOut() { await forgetProfile(); await supabase().auth.signOut(); }
