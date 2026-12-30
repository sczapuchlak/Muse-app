"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MusePageHeader } from "../MusePageHeader";
import { MuseSectionNav } from "../MuseSectionNav";
import { useDailyData } from "../daily/DailyData";
import { useMuseToday } from "../useMuseToday";
import { Aspirations } from "./aspirations/Aspirations";
import { BucketList } from "./bucket/BucketList";
import { VisionBoards } from "./vision/VisionBoards";
import { InnerCompass } from "./compass/InnerCompass";
import { Intentions } from "../planner/intentions/Intentions";
import { Reflections } from "../planner/reflections/Reflections";
import { PlannerCapture } from "../PlannerStore";
import { useMuseDate } from "../MuseSession";
import { validDate } from "@/lib/planner";
import { envisionTabs, parseEnvisionTab, visibleEnvisionTabs } from "@/lib/envision";
import "./Envision.css";

/**
 * Envision (#117): the home for Muse's future-facing experiences. Aspirations and the Bucket List moved here from
 * Rituals unchanged (same components, records and settings); Vision Boards (#118) lives in ./vision and Inner Compass
 * (#210) in ./compass. Intentions and Reflections joined as My Growth on Dec 30, unchanged: same components, records
 * and history (they still live in components/planner).
 */
function EnvisionView() {
  const { profile } = useDailyData();
  const today = useMuseToday(profile.timeZone);
  const query = useSearchParams(), router = useRouter(), view = parseEnvisionTab(query?.get("view"));
  // Intentions and Reflections follow the same day as Planner and the Daily Edit, as they did when they lived in Planner.
  const [date, setDate] = useMuseDate(today), requested = query?.get("date") ?? null, period = query?.get("period") ?? null;
  const growth = view === "intentions" || view === "reflections";
  // The address sets the day until you move; then the shared day leads, so quick taps on Next never wait for the address to catch up.
  const [applied, setApplied] = useState<string | null>(null);
  useEffect(() => { if (growth && validDate(requested)) setDate(requested); }, [growth, requested, setDate]);
  const changeDate = (next: string) => { setApplied(requested); setDate(next); router.replace(`/envision?view=${view}&date=${next}`, { scroll: false }); };
  const day = growth && validDate(requested) && applied !== requested ? requested : date || today, tabs = visibleEnvisionTabs.some((t) => t.id === view) ? visibleEnvisionTabs : [...visibleEnvisionTabs, ...envisionTabs.filter((t) => t.id === view)];
  return <main className="muse-page muse-envision-page">
    <MusePageHeader title="Envision" />
    <MuseSectionNav label="Envision views" current={view} items={tabs.map((t) => ({ id: t.id, label: t.label, group: t.group, href: t.id === "aspirations" ? "/envision" : `/envision?view=${t.id}` }))} />
    {view === "aspirations" && <Aspirations />}
    {view === "vision-boards" && (today ? <VisionBoards today={today} /> : <p className="small-label" role="status">Loading…</p>)}
    {view === "bucket" && (today ? <BucketList today={today} /> : <p className="small-label" role="status">Loading…</p>)}
    {growth && <PlannerCapture>{view === "intentions" ? <Intentions date={day} today={today} onDate={changeDate} requestedPeriod={period} /> : <Reflections date={day} today={today} onDate={changeDate} userId={profile.id} requestedPeriod={period} />}</PlannerCapture>}
    {view === "inner-compass" && (today ? <InnerCompass today={today} /> : <p className="small-label" role="status">Loading…</p>)}
    <footer className="muse-footer">Everything in Envision is private and saves to your account.</footer>
  </main>;
}

export function Envision() { return <Suspense fallback={<main className="muse-page muse-envision-page" aria-busy="true"><h1>Envision</h1></main>}><EnvisionView /></Suspense>; }
