"use client";
import { useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import { duplicateRoutine, routinePlan, span, type Routine } from "@/lib/routines/model";
import { holds, practised, rested, total, weekSummary, type Session } from "@/lib/routines/stats";
import { archiveRoutine, beginRoutine, deleteRoutine, loadRoutines, openRun, orderRoutines, saveRoutine, useRoutineLibrary } from "@/lib/routines/store";
import { PagedList } from "../whimsy/atlas/PagedList";
import { DailyArt } from "../daily/DailyArt";
import { useDailyData } from "../daily/DailyData";
import { MuseHeading } from "../design/MuseHeading";
import { MuseSegmented } from "../design/MuseSegmented";
import { GlassPopover } from "../GlassPopover";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { MuseOverflowMenu } from "../MuseOverflowMenu";
import { MuseStar } from "../MuseStar";
import { SpaceImg } from "../lists/SpaceMedia";
import { useMuseToday } from "../useMuseToday";
import { ago, inks, RoutineTile, StepGlyph, StepStrip, summaryLine } from "./parts";
import { Movements, Practice, SessionRow } from "./Practice";
import { QuickTimer } from "./QuickTimer";
import { blankRoutine, lineFor, RoutineEditor } from "./RoutineEditor";
import { SessionSheet } from "./SessionSheet";
import "../whimsy/Bookshelf.css";
import "../whimsy/atlas/AtlasV2.css";
import "./Routines.css";

type Filter = "all" | "sequence" | "activity" | "archived";
/** Rituals → Routines: start something, keep what you return to, and see where the time went. */
export function Routines({ head }: { /** The page's top panel: the library's heading, filters and buttons sit in it, under the tabs. */ head: HTMLElement | null }) {
  const s = useRoutineLibrary(), { profile } = useDailyData(), today = useMuseToday(profile.timeZone), q = useSearchParams(), router = useRouter();
  const [draft, setDraft] = useState<Routine | null>(null), [sheet, setSheet] = useState<{ id: string; el: HTMLElement | null } | null>(null);
  const openId = q.get("routine"), editing = q.get("edit") === "1", routine = draft?.id === openId ? draft : s.routines.find((r) => r.id === openId) ?? null, isNew = !!draft && !s.routines.some((r) => r.id === draft.id);
  const go = (id: string | null, edit = false) => { router.push(`/rituals?view=routines${id ? `&routine=${id}${edit ? "&edit=1" : ""}` : ""}`, { scroll: false }); window.scrollTo({ top: 0 }); };
  const create = (kind: Routine["kind"]) => { const r = blankRoutine(kind, s.routines.length); setDraft(r); go(r.id, true); };
  const start = (r: Routine) => { if (s.run || s.finishing) { openRun(); return; } if (r.kind === "activity" && r.timer.books) { router.push("/collections"); return; } if (r.kind === "sequence" && !r.steps.length) { go(r.id, true); return; } beginRoutine(r, profile.timeZone); };
  const session = sheet ? s.sessions.find((x) => x.id === sheet.id) : undefined, openSession = (x: Session, el: HTMLElement) => setSheet({ id: x.id, el });
  const body = !s.loaded ? <p className="small-label" role="status">Opening your routines…</p>
    : !s.available ? <section className="muse-rt-panel muse-planner-surface"><p>{s.error || "Routines isn’t available on this server yet."}</p></section>
      : routine && (editing || isNew) ? <RoutineEditor key={routine.id} initial={routine} isNew={isNew} onDone={(r) => { setDraft(null); go(r ? r.id : isNew ? null : routine.id); }} />
        : routine ? <Detail routine={routine} today={today} onBack={() => go(null)} onEdit={() => go(routine.id, true)} onStart={() => start(routine)} onSession={openSession} onDuplicate={async () => { const c = duplicateRoutine(routine, new Date().toISOString(), s.routines.length); if (await saveRoutine(c)) go(c.id, true); }} onGone={() => go(null)} />
          : <Library head={head} today={today} timeZone={profile.timeZone} onOpen={go} onCreate={create} onStart={start} onSession={openSession} />;
  return <div className="muse-rt">{s.error && s.available && <p className="field-error" role="alert">{s.error} <button type="button" className="text-button" onClick={() => void loadRoutines(true)}>Reload</button></p>}{body}
    {session && <SessionSheet key={session.id} session={session} today={today} returnFocus={sheet?.el ?? null} onClose={() => setSheet(null)} />}</div>;
}

function Library({ head, today, timeZone, onOpen, onCreate, onStart, onSession }: { head: HTMLElement | null; today: string; timeZone: string; onOpen: (id: string, edit?: boolean) => void; onCreate: (k: Routine["kind"]) => void; onStart: (r: Routine) => void; onSession: (s: Session, el: HTMLElement) => void }) {
  const s = useRoutineLibrary(), [filter, setFilter] = useState<Filter>("all"), [making, setMaking] = useState(false), make = useRef<HTMLButtonElement>(null), [quick, setQuick] = useState(false);
  const live = s.routines.filter((r) => !r.archivedAt), shown = s.routines.filter((r) => filter === "archived" ? !!r.archivedAt : !r.archivedAt && (filter === "all" || r.kind === filter)), counts = { all: live.length, sequence: live.filter((r) => r.kind === "sequence").length, activity: live.filter((r) => r.kind === "activity").length, archived: s.routines.length - live.length };
  const options = ([["all", "All"], ["sequence", "Routines"], ["activity", "Activities"], ...(counts.archived ? [["archived", "Archived"]] : [])] as [Filter, string][]).map(([id, label]) => ({ id, label: <>{label}<small className="muse-rt-count">{counts[id]}</small></> }));
  const move = (r: Routine, by: number) => { const ids = live.map((x) => x.id), i = ids.indexOf(r.id), to = i + by; if (to < 0 || to >= ids.length) return; [ids[i], ids[to]] = [ids[to], ids[i]]; void orderRoutines(ids); };
  return <>
    <section className="muse-rt-library" aria-labelledby="rt-mine">
      {head && createPortal(<div className="muse-rt-library-head"><MuseHeading icon="layers" tone={2} id="rt-mine" title="My routines" aside={live.length + counts.archived > 0 ? <MuseSegmented label="Show" value={filter} onChange={setFilter} options={options} /> : undefined} />
        {/* Dec 4: Quick start drops the timer open right here and it stays open until closed; no pop-up. */}
        <button type="button" className="muse-button muse-rt-quickstart" aria-expanded={quick} aria-controls="muse-rt-quick-panel" onClick={() => { if (s.run || s.finishing) openRun(); else setQuick((v) => !v); }}><MuseIcon name="timer" size={16} />{s.run || s.finishing ? "Return to session" : "Quick start"}{!s.run && !s.finishing && <MuseIcon name="chevron" size={14} />}</button>
        {s.routines.length > 0 && <button ref={make} type="button" className="muse-button button-primary muse-rt-add" aria-label="New routine or activity" title="New routine or activity" aria-haspopup="dialog" aria-expanded={making} onClick={() => setMaking((v) => !v)}><MuseIcon name="plus" size={16} /></button>}</div>, head)}
      {quick && !s.run && !s.finishing && <div id="muse-rt-quick-panel" className="muse-rt-quick-panel muse-planner-surface"><QuickTimer timeZone={timeZone} bare /></div>}
      <GlassPopover id="muse-rt-create" label="Create" open={making} anchorRef={make} onClose={() => { setMaking(false); make.current?.focus(); }} width={340} align="end"><div className="muse-rt-kinds">
        <button type="button" data-popover-autofocus onClick={() => { setMaking(false); onCreate("sequence"); }}><RoutineTile kind="sequence" size={40} /><span><strong>A sequence</strong><small>Several steps in order: a morning reset, hip mobility, a wind-down.</small></span></button>
        <button type="button" onClick={() => { setMaking(false); onCreate("activity"); }}><RoutineTile kind="activity" size={40} /><span><strong>A single activity</strong><small>One thing you return to: knitting, studying, meditation.</small></span></button></div></GlassPopover>
      {shown.length ? <ul className="muse-rt-grid">{shown.map((r) => <Card key={r.id} r={r} today={today} sessions={s.sessions.filter((x) => x.routineId === r.id)} running={s.run?.routineId === r.id} first={live[0]?.id === r.id} last={live.at(-1)?.id === r.id} onOpen={() => onOpen(r.id)} onEdit={() => onOpen(r.id, true)} onStart={() => onStart(r)} onMove={(by) => move(r, by)} onDuplicate={async () => { const c = duplicateRoutine(r, new Date().toISOString(), s.routines.length); if (await saveRoutine(c)) onOpen(c.id, true); }} />)}
        {filter !== "archived" && <li className="muse-rt-ghost" style={{ "--g3": 3 - shown.length % 3, "--g2": 2 - shown.length % 2 } as CSSProperties} data-full3={shown.length % 3 === 0 || undefined} data-full2={shown.length % 2 === 0 || undefined}><button type="button" onClick={() => setMaking(true)}><MuseStar size={22} prismatic /><span><strong>Something else you love?</strong><small>Make a routine or keep an activity.</small></span></button></li>}</ul>
        : <div className="muse-rt-first muse-planner-surface"><div><h3>{filter === "archived" ? "Nothing archived" : live.length ? `No ${filter === "sequence" ? "routines" : "activities"} yet` : "Save something you come back to"}</h3><p>{live.length ? "Add one with + whenever you like." : "Pick one to start. You can add the other later."}</p>
          {!live.length && filter !== "archived" && <span className="muse-rt-kinds muse-rt-first-choices">
            <button type="button" onClick={() => onCreate("sequence")}><RoutineTile kind="sequence" size={36} /><span><strong>A routine</strong><small>Steps in order, like a morning reset or a stretch.</small></span></button>
            <button type="button" onClick={() => onCreate("activity")}><RoutineTile kind="activity" size={36} /><span><strong>An activity</strong><small>One thing you time, like knitting or studying.</small></span></button>
          </span>}</div></div>}
    </section>
    {s.sessions.length > 0 && today && <Practice sessions={s.sessions} today={today} onSession={onSession} />}
  </>;
}

function Card({ r, today, sessions, running, first, last, onOpen, onEdit, onStart, onMove, onDuplicate }: { r: Routine; today: string; sessions: Session[]; running: boolean; first: boolean; last: boolean; onOpen: () => void; onEdit: () => void; onStart: () => void; onMove: (by: number) => void; onDuplicate: () => void }) {
  const latest = sessions[0], sum = total(sessions);
  return <li className="muse-rt-card muse-planner-surface" style={inks(r.paint, r.id)} data-kind={r.kind} data-running={running || undefined}><i className="muse-rt-edge" aria-hidden="true" />
    <div className="muse-rt-card-top"><RoutineTile emoji={r.emoji} kind={r.kind} size={44} /><div className="muse-rt-card-copy"><h4><button type="button" onClick={onOpen}>{r.name}</button></h4><p>{summaryLine(r)}</p></div>
      <MuseOverflowMenu label={r.name} actions={[{ id: "open", label: "Open", onSelect: onOpen }, { id: "edit", label: "Edit", onSelect: onEdit }, { id: "dup", label: "Duplicate", onSelect: onDuplicate }, ...(r.archivedAt || first ? [] : [{ id: "earlier", label: "Move earlier", onSelect: () => onMove(-1) }]), ...(r.archivedAt || last ? [] : [{ id: "later", label: "Move later", onSelect: () => onMove(1) }]), { id: "archive", label: r.archivedAt ? "Bring back" : "Archive", onSelect: () => void archiveRoutine(r.id, !r.archivedAt) }]} /></div>
    {r.kind === "sequence" ? <StepStrip steps={r.steps} /> : <span className="muse-rt-strip" aria-hidden="true"><i data-type={r.timer.mode} style={{ flexGrow: 1 }} /></span>}
    <div className="muse-rt-card-foot"><span>{latest ? <><b className="type-numeric">{sum ? span(sum) : `${sessions.length}×`}</b> in all · {ago(latest.date, today)}</> : r.description || (r.kind === "sequence" ? "Not started yet" : "Ready when you are")}</span><button type="button" className="muse-rt-play" onClick={onStart} aria-label={running ? `Return to ${r.name}` : r.timer.books && r.kind === "activity" ? `Open Books for ${r.name}` : `Start ${r.name}`}><MuseIcon name={running ? "timer" : "play"} size={15} />{running ? "Return" : "Start"}</button></div></li>;
}

/** One routine, read first: what it is, its steps, and everything practised with it. */
function Detail({ routine: r, today, onBack, onEdit, onStart, onSession, onDuplicate, onGone }: { routine: Routine; today: string; onBack: () => void; onEdit: () => void; onStart: () => void; onSession: (s: Session, el: HTMLElement) => void; onDuplicate: () => void; onGone: () => void }) {
  const s = useRoutineLibrary(), mine = s.sessions.filter((x) => x.routineId === r.id), plan = routinePlan(r), week = weekSummary(mine, today || "2026-01-01"), [removing, setRemoving] = useState(false), running = s.run?.routineId === r.id, hasHolds = holds(mine).length > 0;
  return <div className="muse-rt-detail" style={inks(r.paint, r.id)}>
    <button type="button" className="text-button muse-rt-back" onClick={onBack}>← All routines</button>
    <header className="muse-rt-hero muse-planner-surface"><i className="muse-rt-edge" aria-hidden="true" /><RoutineTile emoji={r.emoji} kind={r.kind} size={68} />
      <div className="muse-rt-hero-copy"><p className="muse-kicker">{r.kind === "sequence" ? "Routine" : "Activity"}{r.archivedAt ? " · archived" : ""}</p><h2>{r.name}</h2>{r.description && <p>{r.description}</p>}<p className="muse-rt-hero-line">{summaryLine(r)}{plan.rest > 0 && r.kind === "sequence" ? ` (${span(plan.rest)} rest)` : ""}</p>{r.links.length > 0 && <p className="muse-rt-chips">{r.links.map((l) => <span key={l.kind + l.id}><MuseIcon name="link" size={12} />{l.name}</span>)}</p>}</div>
      <dl className="muse-rt-hero-stats"><div><dd className="type-numeric">{span(total(mine))}</dd><dt>practised</dt></div><div><dd className="type-numeric">{mine.length}</dd><dt>session{mine.length === 1 ? "" : "s"}</dt></div><div><dd className="type-numeric">{span(week.seconds)}</dd><dt>this week</dt></div></dl>
      <div className="muse-rt-hero-go"><button type="button" className="muse-rt-start" onClick={onStart}><MuseIcon name={running ? "timer" : "play"} size={17} />{running ? "Return to it" : r.kind === "activity" && r.timer.books ? "Open Books" : "Start"}</button><button type="button" className="muse-button" onClick={onEdit}><MuseIcon name="edit" size={14} /> Edit</button><MuseOverflowMenu label={r.name} actions={[{ id: "dup", label: "Duplicate", onSelect: onDuplicate }, { id: "archive", label: r.archivedAt ? "Bring back" : "Archive", onSelect: () => void archiveRoutine(r.id, !r.archivedAt) }, { id: "delete", label: "Delete…", onSelect: () => setRemoving(true) }]} /></div></header>
    <div className="muse-rt-row" data-row={r.kind === "sequence" ? "detail" : "one"}>
      {r.kind === "sequence" && <section className="muse-rt-panel muse-planner-surface" aria-labelledby="rt-detail-steps"><MuseHeading icon="list" tone={2} size="sm" id="rt-detail-steps" title="The steps" aside={<StepStrip steps={r.steps} />} />
        {r.steps.length ? <PagedList items={r.steps.map((x, i) => ({ x, i }))} size={12} label="Steps" tag="ol" className="muse-rt-read" render={({ x, i }) => <li key={x.id} data-type={x.type}><span className="muse-rt-no type-numeric">{i + 1}</span><StepGlyph step={{ type: x.type, emoji: x.config.emoji }} size={32} /><span className="muse-rt-read-copy"><strong>{x.name}</strong><small>{lineFor(x.type, x.config)}</small>{x.config.instructions && <em>{x.config.instructions}</em>}</span>{x.config.image && <SpaceImg image={x.config.image} thumb alt="" />}</li>} /> : <p className="muse-rt-none">No steps yet. Edit to add the first one.</p>}</section>}
      <section className="muse-rt-panel muse-planner-surface" aria-labelledby="rt-detail-log"><MuseHeading icon="scroll" tone={5} size="sm" id="rt-detail-log" title="Every time you’ve done it" aside={mine.length ? <small className="small-label">{span(Math.round(mine.reduce((n, x) => n + practised(x), 0) / mine.length))} on average{mine.some((x) => rested(x)) ? ", rest aside" : ""}</small> : undefined} />
        {mine.length ? <PagedList items={mine} size={7} label="Sessions" tag="ul" className="muse-rt-sessions" render={(x) => <SessionRow key={x.id} s={x} today={today} onOpen={onSession} dated />} /> : <div className="muse-rt-quiet"><DailyArt kind="three" /><p>Your sessions will gather here, each one kept just as it happened.</p></div>}</section></div>
    {hasHolds && <div className="muse-rt-row" data-row="one"><Movements sessions={mine} today={today} /></div>}
    {removing && <MuseModal id="muse-rt-delete" label="Delete routine" title={`Delete ${r.name}?`} returnFocus={null} onClose={() => setRemoving(false)}><div className="muse-rt-confirm"><p>{mine.length ? `Its ${mine.length} session${mine.length === 1 ? " stays" : "s stay"} in your history and totals. Only the routine and its steps are removed.` : "The routine and its steps are removed."} Archive keeps everything.</p><div className="editor-actions"><button type="button" className="muse-button" onClick={() => setRemoving(false)}>Keep it</button><button type="button" className="muse-button button-danger" onClick={() => { setRemoving(false); onGone(); void deleteRoutine(r.id); }}>Delete routine</button></div></div></MuseModal>}
  </div>;
}
