"use client";
import { useEffect, useState } from "react";
import { todayInTimeZone } from "@/lib/dates";
import { current, elapsed, isDue, isPaused, isRunning, progress, targetOf } from "@/lib/routines/engine";
import { clockText } from "@/lib/routines/model";
import { connectRoutines, dismissNotice, dispatchRun, getRoutines, openRun, saveLinks, setMarkWriter, useRoutines } from "@/lib/routines/store";
import { addMark, type SessionLink } from "@/lib/routines/stats";
import { MuseIcon } from "../MuseIcon";
import { useRituals } from "../rituals/RitualStore";
import { inks, RoutineTile, useNow } from "./parts";
import { RoutineRunner } from "./RoutineRunner";
import "./Routines.css";

/** App-wide: restores the running session, lends Rituals' own writer to saved sessions, and shows the small indicator. */
export function RoutineDock({ userId, timeZone }: { userId: string; timeZone: string }) {
  const s = useRoutines(), { state, status, dispatch } = useRituals(), [small, setSmall] = useState(false);
  useEffect(() => connectRoutines(userId), [userId]);
  // Rituals stay the only writer of Ritual entries: a saved session asks, and the Rituals store records.
  useEffect(() => {
    if (!status.loaded || status.error) { setMarkWriter(null); return; }
    setMarkWriter(async (session) => {
      const links: SessionLink[] = [], writes: { id: string; value: number }[] = [];
      for (const l of session.links) { if (l.kind !== "ritual" || l.state !== "pending") { links.push(l); continue; } const r = addMark(l, session.date, state); if (typeof r === "string") links.push({ ...l, state: r }); else { writes.push({ id: l.id, value: r.value }); links.push({ ...l, state: "applied" }); } }
      try { await saveLinks(session.id, links); } catch { return null; }
      for (const w of writes) dispatch({ type: "entry/set", ritualId: w.id, date: session.date, value: w.value, today: todayInTimeZone(timeZone), now: new Date().toISOString() });
      return links;
    });
    return () => setMarkWriter(null);
  }, [status.loaded, status.error, state, dispatch, timeZone]);
  const run = s.run, live = !!run && isRunning(run), now = useNow(live), step = run ? current(run) : null;
  // The tab's own title carries the time, so a background tab still says how it's going.
  if (!run || s.userId !== userId) return s.notice && s.userId === userId ? <div className="muse-rt-dock" data-notice role="status"><span>{s.notice}</span><button type="button" aria-label="Dismiss" onClick={dismissNotice}>×</button></div> : null;
  const target = step ? targetOf(run, step) : null, spent = step ? elapsed(run, step, now) : 0, due = isDue(run, now), ended = run.endedAt !== null;
  const text = ended ? "Ready to save" : due ? "Time’s up" : step && (step.type === "check" || step.type === "note") ? `${run.index + 1} of ${run.steps.length}` : clockText(target === null ? spent : Math.ceil(target - spent - .05));
  if (s.open) return <RoutineRunner run={run} timeZone={timeZone} />;
  return <aside className="muse-rt-dock" style={inks(run.paint, run.routineId ?? run.name)} data-small={small || undefined} data-due={(due || ended) || undefined} aria-label={`Session in progress: ${run.name}`}>
    <button type="button" className="muse-rt-dock-open" onClick={() => openRun()} aria-label={`Return to ${run.name}`}><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" /><circle data-on cx="20" cy="20" r="18" pathLength={100} strokeDasharray={`${Math.max(1, 100 * (run.steps.length > 1 || target === null ? Math.max(progress(run), .02) : Math.min(1, spent / Math.max(1, target))))} 100`} /></svg><RoutineTile emoji={run.emoji} size={30} /></button>
    {!small && <button type="button" className="muse-rt-dock-text" onClick={() => openRun()}><span>{run.name}{step && run.steps.length > 1 && !ended ? ` · ${step.name}` : ""}</span><strong className="type-numeric">{text}</strong>{s.unsynced && !s.saving && <small>Not synced yet</small>}</button>}
    {!small && !ended && step && step.type !== "check" && step.type !== "note" && !due && <button type="button" className="muse-rt-dock-btn" aria-label={live ? "Pause" : "Resume"} onClick={() => dispatchRun({ type: live ? "pause" : isPaused(run) ? "resume" : "start" })}><MuseIcon name={live ? "pause" : "play"} size={16} /></button>}
    <button type="button" className="muse-rt-dock-btn" data-quiet aria-label={small ? "Show the timer" : "Make the timer smaller"} onClick={() => setSmall((v) => !v)}><MuseIcon name="chevron" size={14} /></button>
  </aside>;
}
export const runningNow = () => getRoutines().run;
