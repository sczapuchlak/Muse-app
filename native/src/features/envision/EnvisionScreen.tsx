import React, { useCallback, useEffect, useRef, useState } from 'react';
import {type ScrollViewInstance} from 'react-native';
import { ModuleNav } from '@native/components/ModuleNav';
import { Screen } from '@native/components/Screen';
import { useSelectedDate, useToday } from '@native/data/hooks';
import { envisionTabs, visibleEnvisionTabs, type EnvisionTab } from '@/lib/envision';
import { Intentions } from '@native/features/planner/pages/Intentions';
import { Reflections } from '@native/features/planner/pages/Reflections';
import { BucketList } from './BucketList';
import { LifeAtlas } from './atlas/LifeAtlas';
import { InnerCompass } from './compass/InnerCompass';
import { Stories } from './compass/stories/Stories';
import { VisionBoards } from './vision/VisionBoards';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { registerEnvision } from './openEnvision';
import { parseEnvisionHref, placeName, remember, type EnvisionPlace } from './trail';

type Tab = EnvisionTab;
const icons: Record<Tab, string> = { aspirations: 'constellation', 'vision-boards': 'palette', bucket: 'map', intentions: 'envision', reflections: 'journal', 'inner-compass': 'compass' };
const isTab = (v?: string): v is Tab => envisionTabs.some((t) => t.id === v);

/**
 * Envision (components/envision/Envision.tsx): Life Atlas, Visions, Bucket List, Intentions and Reflections in the same
 * one-row nav as every other module (her Dec 30 ask: no group headings), chosen by `?view=` like the web. Back retraces
 * the sections you came through, then leaves. Inner Compass is hidden, not removed: a link still opens it. Every write goes through the web's revision-checked persistence modules.
 */
export function EnvisionScreen() {
  const params = useLocalSearchParams<{ view?: string; realm?: string; space?: string; d?: string; chapter?: string; experience?: string; collection?: string; area?: string; board?: string; period?: string; date?: string; open?: string; year?: string }>();
  const [tab, setTab] = useState<Tab>(isTab(params.view) ? params.view : 'aspirations');
  const sel = useSelectedDate(), today = useToday();
  // Links to a period (Intentions ↔ Reflections, Life Atlas) arrive as ?view=…&period=…&date=….
  useEffect(() => { if (isTab(params.view)) setTab(params.view); if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) sel.set(params.date); }, [params.view, params.date, params.period]); // eslint-disable-line react-hooks/exhaustive-deps
  // The way back (trail.ts). It ends when you leave for another tab, not when a page opens over Envision.
  const [trail, setTrail] = useState<EnvisionPlace[]>([]), [insights, setInsights] = useState<number | null>(null);
  const navigation = useNavigation(), here = useRef<EnvisionPlace>({ view: tab }), setDate = useRef(sel.set);
  setDate.current = sel.set;
  here.current = { view: tab, period: params.view === tab ? params.period || undefined : undefined, date: sel.date };
  const goTo = useCallback((view: Tab, next: Record<string, string> = {}, from?: { insights?: number }) => {
    const was = here.current; // read now: the updater below runs after the next render
    setTrail((t) => remember(t, { ...was, ...from }, view)); setInsights(null); setTab(view);
    router.setParams({ realm: '', space: '', d: '', chapter: '', experience: '', collection: '', area: '', board: '', open: '', year: '', period: '', date: '', ...next, view });
    if (/^\d{4}-\d{2}-\d{2}$/.test(next.date ?? '')) setDate.current(next.date!);
  }, []);
  useFocusEffect(useCallback(() => {
    registerEnvision((href, from) => { const to = parseEnvisionHref(href); if (!to) return false; goTo(to.view, to.params, from); return true; });
    return () => { registerEnvision(null); const s = navigation.getState(); if (s && !s.routes[s.index ?? 0]?.name.startsWith('envision')) { setTrail([]); setInsights(null); } };
  }, [goTo, navigation]));
  const last = trail[trail.length - 1];
  const back = () => {
    if (!last) return false;
    setTrail(trail.slice(0, -1)); setInsights(last.insights ?? null); setTab(last.view); if (last.date) sel.set(last.date);
    router.setParams({ realm: '', space: '', d: '', chapter: '', experience: '', collection: '', area: '', board: '', open: '', year: '', period: last.period ?? '', date: last.date ?? '', view: last.view });
    return true;
  };
  const tabs = visibleEnvisionTabs.some((t) => t.id === tab) ? visibleEnvisionTabs : [...visibleEnvisionTabs, ...envisionTabs.filter((t) => t.id === tab)];
  const scroll=useRef<ScrollViewInstance>(null);
  return (
    <Screen title="Envision" scrollViewRef={scroll} back onBack={back} backLabel={last ? `Back to ${placeName(last)}` : 'Back'} toolbar={<ModuleNav ns="envision" value={tab} onChange={(t) => goTo(t)} tabs={tabs.map((t) => ({ id: t.id, label: t.label, icon: icons[t.id] }))} />}>
      {tab === 'aspirations' ? <LifeAtlas today={today} openInsights={insights} openAspiration={params.open || undefined} openYear={Number(params.year) || undefined} focusAreaId={params.area || undefined} onFocusArea={y=>scroll.current?.scrollTo({y:Math.max(0,y-8),animated:false})} onOpenStory={(kind, id) => goTo('inner-compass', { realm: kind === 'chapter' ? 'chapters' : 'experiences', chapter: kind === 'chapter' && id ? id : '', experience: kind === 'experience' && id ? id : '' })} />
        : tab === 'vision-boards' ? <VisionBoards today={today} openId={params.board || null} onOpen={(id) => router.setParams({ view: 'vision-boards', board: id ?? '' })} />
        : tab === 'bucket' ? <BucketList today={today} />
        : tab === 'intentions' ? <Intentions date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.view === 'intentions' ? params.period : null} />
        : tab === 'reflections' ? <Reflections date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.view === 'reflections' ? params.period : null} />
        : <InnerCompass key={`${params.realm ?? ''}|${params.chapter ?? ''}|${params.experience ?? ''}|${params.collection ?? ''}|${params.d ?? ''}`} today={today} initial={{ realm: params.realm, space: params.space, d: params.d }}
          stories={(realm, setRealm) => <Stories realm={realm} today={today} onRealm={setRealm} initial={{ chapter: params.chapter || null, experience: params.experience || null, collection: params.collection || null, area: params.area || null }} />} />}
    </Screen>
  );
}
