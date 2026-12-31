import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { ModuleNav } from '@native/components/ModuleNav';
import { Screen } from '@native/components/Screen';
import { useSelectedDate, useToday } from '@native/data/hooks';
import { atlasPages, envisionTabs, envisionView, isAtlasPage, visibleEnvisionTabs, type EnvisionTab } from '@/lib/envision';
import { yearTitle } from '@/lib/life-atlas/insights';
import { Intentions } from '@native/features/planner/pages/Intentions';
import { Reflections } from '@native/features/planner/pages/Reflections';
import { BucketList } from './BucketList';
import { LifeAtlas } from './atlas/LifeAtlas';
import { Overview } from './overview/Overview';
import { Story } from './overview/Story';
import { InnerCompass } from './compass/InnerCompass';
import { Stories } from './compass/stories/Stories';
import { VisionBoards } from './vision/VisionBoards';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { registerEnvision } from './openEnvision';
import { parseEnvisionHref, placeName, remember, type EnvisionPlace } from './trail';

type Tab = EnvisionTab;
const icons: Record<string, string> = { overview: 'star', aspirations: 'constellation', 'vision-boards': 'palette', bucket: 'map', 'inner-compass': 'compass' };
const validDay = (d?: string): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);
const cleared = { realm: '', space: '', d: '', chapter: '', experience: '', collection: '', area: '', board: '', open: '', year: '', period: '', date: '', entry: '', spot: '' };

/**
 * Life Atlas (components/envision/Envision.tsx; "Envision" until Dec 30, 2026, its address stays): Overview, Level 10
 * Life, Visions and the Bucket List in one row of tabs. Intentions, Reflections and Your Story open from Overview as
 * pages of their own. Back closes an open page, then retraces the sections you came through, then leaves. Inner Compass
 * is hidden, not removed: a link still opens it. Every write goes through the web's revision-checked persistence.
 */
export function EnvisionScreen() {
  const params = useLocalSearchParams<{ view?: string; realm?: string; space?: string; d?: string; chapter?: string; experience?: string; collection?: string; area?: string; board?: string; period?: string; date?: string; open?: string; year?: string; entry?: string; spot?: string }>();
  const [tab, setTab] = useState<Tab>(() => envisionView(params.view, params.open || params.area));
  const sel = useSelectedDate(), today = useToday(), { width } = useWindowDimensions();
  // Links to a period arrive as ?view=…&period=…&date=….
  useEffect(() => { if (params.view || params.open || params.area) setTab(envisionView(params.view, params.open || params.area)); if (validDay(params.date)) sel.set(params.date); }, [params.view, params.open, params.area, params.date, params.period]); // eslint-disable-line react-hooks/exhaustive-deps
  // The way back (trail.ts). It ends when you leave for another tab, not when a page opens over Life Atlas.
  const [trail, setTrail] = useState<EnvisionPlace[]>([]), [insights, setInsights] = useState<number | null>(null), [openedHere, setOpenedHere] = useState(false);
  const navigation = useNavigation(), here = useRef<EnvisionPlace>({ view: tab }), setDate = useRef(sel.set);
  setDate.current = sel.set;
  const entry = params.view === tab ? params.entry || null : null, period = params.view === tab ? params.period || null : null;
  here.current = { view: tab, period: period ?? undefined, date: sel.date, year: params.year || undefined, entry: entry ? 'open' : undefined };
  const goTo = useCallback((view: Tab, next: Record<string, string> = {}, from?: { insights?: number }) => {
    const was = here.current; // read now: the updater below runs after the next render
    setTrail((t) => remember(t, { ...was, ...from }, view)); setInsights(null); setOpenedHere(false); setTab(view);
    router.setParams({ ...cleared, ...next, view });
    if (validDay(next.date)) setDate.current(next.date);
  }, []);
  useFocusEffect(useCallback(() => {
    registerEnvision((href, from) => { const to = parseEnvisionHref(href); if (!to) return false; goTo(to.view, to.params, from); return true; });
    return () => { registerEnvision(null); const s = navigation.getState(); if (s && !s.routes[s.index ?? 0]?.name.startsWith('envision')) { setTrail([]); setInsights(null); setOpenedHere(false); } };
  }, [goTo, navigation]));
  const last = trail[trail.length - 1], page = isAtlasPage(tab) ? atlasPages.find((p) => p.id === tab)! : null;
  /** Open a period's page (to write or read), or close it back to its card. */
  const onEntry = useCallback((to: { period: string; date: string } | null) => {
    setOpenedHere(!!to); if (to) setDate.current(to.date);
    router.setParams(to ? { view: here.current.view, period: to.period, date: to.date, entry: 'open' } : { view: here.current.view, entry: '' });
  }, []);
  const back = () => {
    // A page opened from its own card closes first; one opened by a link goes straight back to where the link was.
    if (entry && openedHere) { onEntry(null); return true; }
    if (!last) { if (!page) return false; goTo('overview'); setTrail([]); return true; }
    setTrail(trail.slice(0, -1)); setInsights(last.insights ?? null); setOpenedHere(false); setTab(last.view); if (last.date) sel.set(last.date);
    router.setParams({ ...cleared, year: last.year ?? '', period: last.period ?? '', date: last.date ?? '', entry: last.entry ?? '', view: last.view });
    return true;
  };
  const onDate = useCallback((d: string) => { setDate.current(d); }, []);
  const tabs = visibleEnvisionTabs.some((t) => t.id === tab) ? visibleEnvisionTabs : [...visibleEnvisionTabs, ...envisionTabs.filter((t) => t.id === tab)];
  const scroll = useRef<ScrollViewInstance>(null), dated = { date: sel.date, today: sel.today, onDate, requestedPeriod: period }, asked = Number(params.year) || 0, year = asked > 1900 && asked < 2200 ? asked : Number(today.slice(0, 4));
  // A new section, page or opened entry starts at its top.
  useEffect(() => { if (!params.area) scroll.current?.scrollTo({ y: 0, animated: false }); }, [tab, entry]); // eslint-disable-line react-hooks/exhaustive-deps
  const backTo = entry && openedHere ? page?.label ?? 'Life Atlas' : last ? placeName(last) : page ? 'Life Atlas' : null;
  return (
    <Screen compactMantra={width >= 375} title={tab === 'story' ? yearTitle(Number(sel.date.slice(0, 4)), today) : page?.label ?? 'Life Atlas'} scrollViewRef={scroll} back onBack={back} backLabel={backTo ? `Back to ${backTo}` : 'Back'} canvas nav={page ? undefined : <ModuleNav ns="envision" value={tab} onChange={(t) => goTo(t as Tab)} tabs={tabs.map((t) => ({ id: t.id, label: t.label, icon: icons[t.id]! }))} />}>
      {tab === 'overview' ? <Overview key={insights === null ? 'overview' : 'insights'} today={today} year={year} onYear={(y) => router.setParams({ view: 'overview', year: String(y) })} initialInsights={insights} />
        : tab === 'aspirations' ? <LifeAtlas today={today} openInsights={insights} openAspiration={params.open || undefined} openYear={asked || undefined} focusAreaId={params.area || undefined} onFocusArea={y=>scroll.current?.scrollTo({y:Math.max(0,y-8),animated:false})} onOpenStory={(kind, id) => goTo('inner-compass', { realm: kind === 'chapter' ? 'chapters' : 'experiences', chapter: kind === 'chapter' && id ? id : '', experience: kind === 'experience' && id ? id : '' })} />
        : tab === 'vision-boards' ? <VisionBoards today={today} openId={params.board || null} onOpen={(id) => router.setParams({ view: 'vision-boards', board: id ?? '' })} />
        : tab === 'bucket' ? <BucketList today={today} />
        : tab === 'story' ? <Story {...dated} spot={params.spot || null} onSpot={(y) => scroll.current?.scrollTo({ y: Math.max(0, y - 4), animated: true })} />
        : tab === 'intentions' ? <Intentions {...dated} entry={entry} onEntry={onEntry} />
        : tab === 'reflections' ? <Reflections {...dated} entry={entry} onEntry={onEntry} />
        : <InnerCompass key={`${params.realm ?? ''}|${params.chapter ?? ''}|${params.experience ?? ''}|${params.collection ?? ''}|${params.d ?? ''}`} today={today} initial={{ realm: params.realm, space: params.space, d: params.d }}
          stories={(realm, setRealm) => <Stories realm={realm} today={today} onRealm={setRealm} initial={{ chapter: params.chapter || null, experience: params.experience || null, collection: params.collection || null, area: params.area || null }} />} />}
    </Screen>
  );
}
