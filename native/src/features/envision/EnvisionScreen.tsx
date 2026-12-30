import React, { useEffect, useRef, useState } from 'react';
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
import { router, useLocalSearchParams } from 'expo-router';

type Tab = EnvisionTab;
const icons: Record<Tab, string> = { aspirations: 'constellation', 'vision-boards': 'palette', bucket: 'map', intentions: 'envision', reflections: 'journal', 'inner-compass': 'compass' };
const isTab = (v?: string): v is Tab => envisionTabs.some((t) => t.id === v);

/**
 * Envision (components/envision/Envision.tsx): My Vision (Life Atlas, Visions, Bucket List) and My Growth (Intentions,
 * Reflections, moved whole from Planner), chosen by `?view=` like the web. Inner Compass is hidden, not removed: a link still opens it. Every write goes through the web's revision-checked persistence modules.
 */
export function EnvisionScreen() {
  const params = useLocalSearchParams<{ view?: string; realm?: string; space?: string; d?: string; chapter?: string; experience?: string; collection?: string; area?: string; board?: string; period?: string; date?: string }>();
  const [tab, setTab] = useState<Tab>(isTab(params.view) ? params.view : 'aspirations');
  const sel = useSelectedDate(), today = useToday();
  // Links to a period (Intentions ↔ Reflections, Life Atlas) arrive as ?view=…&period=…&date=….
  useEffect(() => { if (isTab(params.view)) setTab(params.view); if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) sel.set(params.date); }, [params.view, params.date, params.period]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabs = visibleEnvisionTabs.some((t) => t.id === tab) ? visibleEnvisionTabs : [...visibleEnvisionTabs, ...envisionTabs.filter((t) => t.id === tab)];
  const scroll=useRef<ScrollViewInstance>(null);
  return (
    <Screen title="Envision" scrollViewRef={scroll} back toolbar={<ModuleNav ns="envision" value={tab} onChange={setTab} tabs={tabs.map((t) => ({ id: t.id, label: t.label, group: t.group, icon: icons[t.id] }))} />}>
      {tab === 'aspirations' ? <LifeAtlas today={today} focusAreaId={params.area} onFocusArea={y=>scroll.current?.scrollTo({y:Math.max(0,y-8),animated:false})} onOpenStory={(kind, id) => { setTab('inner-compass'); router.setParams({ view: 'inner-compass', realm: kind === 'chapter' ? 'chapters' : 'experiences', chapter: kind === 'chapter' && id ? id : '', experience: kind === 'experience' && id ? id : '', collection: '', d: '' }); }} />
        : tab === 'vision-boards' ? <VisionBoards today={today} openId={params.board || null} onOpen={(id) => router.setParams({ view: 'vision-boards', board: id ?? '' })} />
        : tab === 'bucket' ? <BucketList today={today} />
        : tab === 'intentions' ? <Intentions date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.view === 'intentions' ? params.period : null} />
        : tab === 'reflections' ? <Reflections date={sel.date} today={sel.today} onDate={sel.set} requestedPeriod={params.view === 'reflections' ? params.period : null} />
        : <InnerCompass key={`${params.realm ?? ''}|${params.chapter ?? ''}|${params.experience ?? ''}|${params.collection ?? ''}|${params.d ?? ''}`} today={today} initial={{ realm: params.realm, space: params.space, d: params.d }}
          stories={(realm, setRealm) => <Stories realm={realm} today={today} onRealm={setRealm} initial={{ chapter: params.chapter || null, experience: params.experience || null, collection: params.collection || null, area: params.area || null }} />} />}
    </Screen>
  );
}
