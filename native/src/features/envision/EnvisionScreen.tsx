import React, { useEffect, useRef, useState } from 'react';
import {type ScrollViewInstance} from 'react-native';
import { ModuleNav } from '@native/components/ModuleNav';
import { Screen } from '@native/components/Screen';
import { useToday } from '@native/data/hooks';
import { BucketList } from './BucketList';
import { LifeAtlas } from './atlas/LifeAtlas';
import { InnerCompass } from './compass/InnerCompass';
import { Stories } from './compass/stories/Stories';
import { VisionBoards } from './vision/VisionBoards';
import { router, useLocalSearchParams } from 'expo-router';

type Tab = 'aspirations' | 'vision-boards' | 'bucket' | 'inner-compass';
const tabs: { value: Tab; label: string }[] = [{ value: 'aspirations', label: 'Life Atlas' }, { value: 'vision-boards', label: 'Visions' }, { value: 'bucket', label: 'Bucket List' }, { value: 'inner-compass', label: 'Inner Compass' }];

/**
 * Envision (components/envision/Envision.tsx): Life Atlas, Visions, Bucket List and Inner Compass, chosen by `?view=` like the
 * web. Every write goes through the web's revision-checked persistence modules.
 */
export function EnvisionScreen() {
  const params = useLocalSearchParams<{ view?: string; realm?: string; space?: string; d?: string; chapter?: string; experience?: string; collection?: string; area?: string; board?: string }>();
  const [tab, setTab] = useState<Tab>(tabs.find((t) => t.value === params.view)?.value ?? 'aspirations');
  useEffect(() => { const v = tabs.find((t) => t.value === params.view)?.value; if (v) setTab(v); }, [params.view]);
  const today = useToday();
  const scroll=useRef<ScrollViewInstance>(null);
  return (
    <Screen title="Envision" scrollViewRef={scroll} back toolbar={<ModuleNav ns="envision" value={tab} onChange={setTab} tabs={tabs.map((t) => ({ id: t.value, label: t.label, icon: t.value === 'aspirations' ? 'constellation' : t.value === 'vision-boards' ? 'palette' : t.value === 'bucket' ? 'map' : 'compass' }))} />}>
      {tab === 'aspirations' ? <LifeAtlas today={today} focusAreaId={params.area} onFocusArea={y=>scroll.current?.scrollTo({y:Math.max(0,y-8),animated:false})} onOpenStory={(kind, id) => { setTab('inner-compass'); router.setParams({ view: 'inner-compass', realm: kind === 'chapter' ? 'chapters' : 'experiences', chapter: kind === 'chapter' && id ? id : '', experience: kind === 'experience' && id ? id : '', collection: '', d: '' }); }} />
        : tab === 'vision-boards' ? <VisionBoards today={today} openId={params.board || null} onOpen={(id) => router.setParams({ view: 'vision-boards', board: id ?? '' })} />
        : tab === 'bucket' ? <BucketList today={today} />
        : <InnerCompass key={`${params.realm ?? ''}|${params.chapter ?? ''}|${params.experience ?? ''}|${params.collection ?? ''}|${params.d ?? ''}`} today={today} initial={{ realm: params.realm, space: params.space, d: params.d }}
          stories={(realm, setRealm) => <Stories realm={realm} today={today} onRealm={setRealm} initial={{ chapter: params.chapter || null, experience: params.experience || null, collection: params.collection || null, area: params.area || null }} />} />}
    </Screen>
  );
}
