"use client";
import {useDailyData} from "../daily/DailyData";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { dailyEditSample } from "@/lib/daily-edit-data";
import { weekDates } from "@/lib/dates";
import { entryFor, type RitualDefinition } from "@/lib/rituals";
import { MusePageHeader } from "../MusePageHeader";
import { RitualWeekGlance } from "./RitualWeekGlance";
import { MuseSectionNav } from "../MuseSectionNav";
import { Routines } from "../routines/Routines";
import "../wellness/WellnessWeek.css";
import { MuseOverflowMenu } from "../MuseOverflowMenu";
import { MuseIcon } from "../MuseIcon";
import { useMuseDate } from "../MuseSession";
import { useMuseToday } from "../useMuseToday";
import {RitualSaveStatus,RitualCapture} from "./RitualStore";
import { useRitualView } from "./ConnectedRituals";
import { RitualGroup } from "./RitualGroup";
import { RitualEditor } from "./RitualEditor";
import { RitualGroupManager } from "./RitualGroupManager";
import { RitualEntryEditor } from "./RitualEntryEditor";
import { RitualTracker } from "./RitualTracker";
import { MuseChoiceMenu } from "../MuseChoiceMenu";
import { relativePeriod, shiftPeriod, type TrackerLayout, type TrackerPeriod } from "@/lib/ritual-tracker";
import { MuseCanvas } from "../design/MuseCanvas";
import "./Rituals.css";
import "./RitualsWeek.css";

type Editor = { kind: "ritual"; ritual?: RitualDefinition; groupId?: string; anchor: HTMLElement } | { kind: "groups"; anchor: HTMLElement } | { kind: "entry"; ritual: RitualDefinition; date: string; anchor: HTMLElement; apply: (value: number | null) => void };
/** Rituals = did I do it? Routines = help me do it. One destination, two views. */
function RitualSections({ current }: { current: "rituals" | "routines" }) { return <MuseSectionNav label="Rituals views" current={current} items={[{ id: "rituals", label: "Rituals", href: "/rituals" }, { id: "routines", label: "Routines", href: "/rituals?view=routines" }]} />; }
function RitualsPage() { const routines = useSearchParams()?.get("view") === "routines", [head, setHead] = useState<HTMLElement | null>(null); return routines ? <main className="muse-page muse-rituals-page muse-routines-page"><MusePageHeader title="Rituals" /><MuseCanvas top nav={<RitualSections current="routines" />}><div className="muse-rt-headslot" ref={setHead} /></MuseCanvas><Routines head={head} /><footer className="muse-footer">Routines and sessions save to your account.</footer></main> : <RitualsView />; }
function RitualsView() {
  const {profile}=useDailyData();
  // Envision (#117): Aspirations and the Bucket List moved to /envision; old ?view= links redirect there (next.config).
  const requested = useSearchParams()?.get("view"), router = useRouter();
  useEffect(() => { if (requested === "aspirations" || requested === "bucket") router.replace(`/envision?${new URLSearchParams(window.location.search)}`); }, [requested, router]);
  const { state } = useRitualView();
  const [date, setDate] = useMuseDate(dailyEditSample.date.iso);
  const [archived,setArchived]=useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  // Tracker view (#85): period and focused ritual, remembered per device. Nov 30: no Grid | Focus choice any more; Week and
  // Month are grids, Year is the one-ritual year sheet.
  const [tracker, setTracker] = useState<{ period: TrackerPeriod; layout: TrackerLayout; habitId: string }>({ period: "week", layout: "grid", habitId: "all" });
  useEffect(() => { const t = window.setTimeout(() => { try { const v = JSON.parse(window.localStorage.getItem("muse.rituals.tracker") ?? "{}"); setTracker({ period: ["week", "month", "year"].includes(v.period) ? v.period : "week", layout: v.layout === "grid" ? "grid" : v.layout ? "focus" : "grid", habitId: typeof v.habitId === "string" ? v.habitId : "all" }); } catch { /* per device only */ } }, 0); return () => window.clearTimeout(t); }, []);
  const changeTracker = (patch: Partial<typeof tracker>) => setTracker((v) => { const next = { ...v, ...patch }; try { window.localStorage.setItem("muse.rituals.tracker", JSON.stringify(next)); } catch { /* per device only */ } return next; });
  const today = useMuseToday(profile.timeZone);
  const week = weekDates(date);
  // Year is always the year sheet (Focus); a year "grid" isn't a view.
  const period = tracker.period, layout: TrackerLayout = period === "year" ? "focus" : "grid", classic = period === "week" && layout === "grid";
  const trackable = state.rituals.filter((r) => archived ? r.status === "archived" : r.status !== "archived");
  const focusId = layout === "focus" ? (trackable.some((r) => r.id === tracker.habitId) ? tracker.habitId : trackable[0]?.id ?? "all") : "all";
  const noun = period === "week" ? "week" : period === "month" ? "month" : "year";
  return <main className="muse-page muse-rituals-page">
    {/* Rituals V2 (Nov 30): one way through time again. ‹ This week › moves the period and the days of the week at a
        glance pick the day, so the header has no date picker (it replaces the week strip and Today's sky). */}
    <MusePageHeader title="Rituals" />
    <RitualCapture>
    {/* One panel: the tabs, the period and actions, the week at a glance. The groups stand on their own below it. */}
    <MuseCanvas top nav={<RitualSections current="rituals" />}>
    <div className="muse-rituals-toolbar"><nav className="muse-rituals-period" aria-label={`Ritual ${noun} navigation`}><button className="muse-ww-round" type="button" aria-label={`Previous ${noun}`} onClick={() => setDate(shiftPeriod(period, date, -1))}><MuseIcon name="chevron" size={16} /></button>
      <MuseChoiceMenu label="Period" icon="calendar" valueLabel={relativePeriod(period, date, today)} options={[{ id: "week", label: "This week" }, { id: "month", label: "This month" }, { id: "year", label: "This year" }]} selectedIds={[]} onSelect={(id) => { changeTracker({ period: id as TrackerPeriod }); if (today) setDate(today); }} />
      <button className="muse-ww-round" data-next type="button" aria-label={`Next ${noun}`} onClick={() => setDate(shiftPeriod(period, date, 1))}><MuseIcon name="chevron" size={16} /></button></nav>
    <div className="muse-tracker-controls">
      {layout !== "grid" && trackable.length > 0 && <MuseChoiceMenu label="Ritual" searchable valueLabel={trackable.find((r) => r.id === focusId)?.name ?? "All rituals"} options={[...trackable.map((r) => ({ id: r.id, label: r.name, accent: state.groups.find((g) => g.id === r.groupId)?.accent }))]} selectedIds={[focusId]} onSelect={(id) => changeTracker({ habitId: id })} />}
    </div><div className="muse-rituals-actions muse-wide-only"><button className="muse-button button-ghost" type="button" aria-pressed={archived} onClick={()=>setArchived(value=>!value)}>{archived?"Back to tracking":"View archived"}</button><button className="muse-button" type="button" onClick={(event) => setEditor({ kind: "groups", anchor: event.currentTarget })}>Manage groups</button><button className="muse-button button-primary" type="button" onClick={(event) => setEditor({ kind: state.groups.length?"ritual":"groups", anchor: event.currentTarget })}>+ Add ritual</button></div>
    {/* #101 Phones: the less frequent management actions live in one ⋯ menu beside a compact + Add. */}
    <div className="muse-rituals-phone-actions muse-phone-only"><MuseOverflowMenu label="Rituals" actions={[{ id: "archived", label: archived ? "Back to tracking" : "View archived", onSelect: () => setArchived((value) => !value) }, { id: "groups", label: "Manage groups", onSelect: () => setEditor({ kind: "groups", anchor: document.activeElement as HTMLElement }) }]} /><button className="muse-button button-primary muse-search-add" type="button" aria-label="Add ritual" onClick={(event) => setEditor({ kind: state.groups.length ? "ritual" : "groups", anchor: event.currentTarget })}><MuseIcon name="plus" size={16} /></button></div></div>
    {classic && <RitualWeekGlance week={week} date={date} today={today} archived={archived} onDate={setDate} />}
    </MuseCanvas>
    {!classic && <RitualTracker period={period} layout={layout} habitId={focusId} date={date} today={today} rituals={trackable} onDate={(d, p, l) => { setDate(d); changeTracker({ ...(p ? { period: p } : {}), ...(l ? { layout: l } : {}) }); }} onEditEntry={(ritual, entryDate, anchor, apply) => setEditor({ kind: "entry", ritual, date: entryDate, anchor, apply })} />}
    {classic && <><div className="muse-ritual-groups">{state.groups.map((group) => <RitualGroup key={group.id} group={group} archived={archived} week={week} selectedDate={date} today={today} onEdit={(ritual, anchor) => setEditor({ kind: "ritual", ritual, anchor })} onAdd={(groupId, anchor) => setEditor({ kind: "ritual", groupId, anchor })} onEditEntry={(ritual, entryDate, anchor, apply) => setEditor({ kind: "entry", ritual, date: entryDate, anchor, apply })} />)}</div>
    <div className="muse-ritual-legend" aria-label="Week status legend"><span><i data-status="complete" />Complete</span><span><i data-status="partial" />Partial progress</span><span>× Explicitly missed</span><span>○ Not logged / unknown</span><span><i data-status="upcoming" />Upcoming</span><span>— Not scheduled</span></div>
    <p className="small-label muse-ritual-semantics" data-classic>Partial progress is its own state. Past blanks stay unknown until you log them. Weekly targets accumulate across available days; unscheduled days never count against a streak.</p></>}
    {editor?.kind === "ritual" && <RitualEditor key={editor.ritual?.id ?? `new-${editor.groupId ?? ""}`} initial={editor.ritual} groupId={editor.groupId} date={date} returnFocus={editor.anchor} onClose={() => setEditor(null)} />}
    {editor?.kind === "groups" && <RitualGroupManager returnFocus={editor.anchor} onClose={() => setEditor(null)} />}
    {editor?.kind === "entry" && <RitualEntryEditor ritual={editor.ritual} date={editor.date} current={entryFor(state, editor.ritual.id, editor.date)?.value ?? null} returnFocus={editor.anchor} onApply={editor.apply} onClose={() => setEditor(null)} />}
    </RitualCapture><footer className="muse-footer"><RitualSaveStatus/>Rituals and your recorded progress save to your account.</footer>
  </main>;
}
export function Rituals() { return <Suspense fallback={<main className="muse-page muse-rituals-page" aria-busy="true"><h1>Rituals</h1></main>}><RitualsPage /></Suspense>; }
