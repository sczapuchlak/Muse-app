"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MusePageHeader } from "../MusePageHeader";
import { MuseSectionNav } from "../MuseSectionNav";
import { useDailyData } from "../daily/DailyData";
import { useMuseToday } from "../useMuseToday";
import { Aspirations } from "./aspirations/Aspirations";
import { BucketList } from "./bucket/BucketList";
import { VisionBoards } from "./vision/VisionBoards";
import { InnerCompass } from "./compass/InnerCompass";
import { Overview } from "./overview/Overview";
import { Story } from "./overview/Story";
import { Intentions } from "../planner/intentions/Intentions";
import { Reflections } from "../planner/reflections/Reflections";
import { PlannerCapture } from "../PlannerStore";
import { useMuseDate } from "../MuseSession";
import { validDate } from "@/lib/planner";
import { atlasPages, envisionTabs, envisionView, isAtlasPage, tabHref, visibleEnvisionTabs } from "@/lib/envision";
import { yearTitle } from "@/lib/life-atlas/insights";
import { MuseCanvas } from "../design/MuseCanvas";
import "./Envision.css";

/**
 * Life Atlas (called Envision until Dec 30, 2026; its address stays /envision). Four tabs: Overview, Level 10 Life, Visions
 * and the Bucket List. Intentions, Reflections and Your Story open from Overview as pages of their own, with a way back.
 * Every section keeps its own records; Overview and Your Story only read them.
 */
function LifeAtlasView() {
  const { profile } = useDailyData();
  const today = useMuseToday(profile.timeZone);
  const query = useSearchParams(), router = useRouter(), view = envisionView(query?.get("view"), query?.get("open"));
  // Intentions and Reflections follow the same day as Planner and the Daily Edit, as they did when they lived in Planner.
  const [date, setDate] = useMuseDate(today), requested = query?.get("date") ?? null, period = query?.get("period") ?? null, entry = query?.get("entry") ?? null;
  const page = isAtlasPage(view) ? atlasPages.find((p) => p.id === view)! : null, dated = !!page;
  // An area's link from before Overview existed (#atlas-area-…) still finds its area.
  useEffect(() => { if (window.location.hash.startsWith("#atlas-area-") && !new URLSearchParams(window.location.search).get("view")) router.replace(`/envision?view=aspirations${window.location.hash}`); }, [router]);
  // The address sets the day until you move; then the shared day leads, so quick taps on Next never wait for the address to catch up.
  const [applied, setApplied] = useState<string | null>(null);
  useEffect(() => { if (dated && validDate(requested)) setDate(requested); }, [dated, requested, setDate]);
  const changeDate = useCallback((next: string) => { setApplied(requested); setDate(next); router.replace(`/envision?view=${view}&date=${next}${entry ? "&entry=open" : ""}`, { scroll: false }); }, [entry, requested, router, setDate, view]);
  // Opening a page is a step, so the browser's Back returns to the period's card; closing it replaces that step.
  const changeEntry = useCallback((to: { period: string; date: string } | null) => { if (to) { setApplied(null); setDate(to.date); router.push(`/envision?view=${view}&period=${to.period}&date=${to.date}&entry=open`); } else router.replace(`/envision?view=${view}&date=${date || today}`, { scroll: false }); }, [date, router, setDate, today, view]);
  const day = dated && validDate(requested) && applied !== requested ? requested : date || today, tabs = page || visibleEnvisionTabs.some((t) => t.id === view) ? visibleEnvisionTabs : [...visibleEnvisionTabs, ...envisionTabs.filter((t) => t.id === view)];
  const loading = <p className="small-label" role="status">Loading…</p>;
  return <main className="muse-page muse-envision-page" data-view={view}>
    <MusePageHeader title={view === "story" && day ? yearTitle(Number(day.slice(0, 4)), today) : page?.label ?? "Life Atlas"} back={page ? { href: "/envision", label: "Life Atlas" } : undefined} />
    <MuseCanvas nav={!page && <MuseSectionNav label="Life Atlas views" ns="envision" current={view} items={tabs.map((t) => ({ id: t.id, label: t.label, href: tabHref(t.id) }))} />}>
    {view === "overview" && (today ? <Overview today={today} /> : loading)}
    {view === "aspirations" && <Aspirations />}
    {view === "vision-boards" && (today ? <VisionBoards today={today} /> : loading)}
    {view === "bucket" && (today ? <BucketList today={today} /> : loading)}
    {view === "story" && (today ? <Story date={day} today={today} onDate={changeDate} requestedPeriod={period} /> : loading)}
    {(view === "intentions" || view === "reflections") && <PlannerCapture>{view === "intentions" ? <Intentions date={day} today={today} onDate={changeDate} requestedPeriod={period} entry={entry} onEntry={changeEntry} /> : <Reflections date={day} today={today} onDate={changeDate} userId={profile.id} requestedPeriod={period} entry={entry} onEntry={changeEntry} />}</PlannerCapture>}
    {view === "inner-compass" && (today ? <InnerCompass today={today} /> : loading)}
    </MuseCanvas>
    <footer className="muse-footer">Everything in Life Atlas is private and saves to your account.</footer>
  </main>;
}

export function Envision() { return <Suspense fallback={<main className="muse-page muse-envision-page" aria-busy="true"><h1>Life Atlas</h1></main>}><LifeAtlasView /></Suspense>; }
