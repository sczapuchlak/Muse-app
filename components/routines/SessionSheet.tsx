"use client";
import { useState } from "react";
import { isComplete, type StepResult } from "@/lib/routines/engine";
import { parseSpan, span } from "@/lib/routines/model";
import { addMark, practised, removeMark, type RitualMark, type Session, type SessionLink } from "@/lib/routines/stats";
import { deleteSession, saveLinks, updateSession, useRoutines } from "@/lib/routines/store";
import { MuseDrawer } from "../MuseDrawer";
import { MuseIcon } from "../MuseIcon";
import { useRituals } from "../rituals/RitualStore";
import { dayName, inks, RoutineTile, StepGlyph } from "./parts";
import { timeFacts } from "./Practice";
import { stepTitle } from "./RoutineRunner";

const word: Record<StepResult["status"], string> = { done: "Done", partial: "Started", skipped: "Skipped", todo: "Not reached" };
const marks = (s: Session) => s.links.filter((l): l is RitualMark => l.kind === "ritual");
const markWord = (m: RitualMark) => m.state === "applied" ? m.effect === "check" ? "checked off" : m.effect === "minutes" ? `${m.amount} min added` : "counted" : m.state === "already" ? "was already done" : m.state === "unavailable" ? "couldn’t be added that day" : m.state === "reversed" ? "taken back" : "not added yet";

/** A saved session, read first. Corrections change what happened that day, never the routine, and never other days. */
export function SessionSheet({ session, today, returnFocus, onClose }: { session: Session; today: string; returnFocus: HTMLElement | null; onClose: () => void }) {
  const s = useRoutines(), { state, status, dispatch } = useRituals(), [editing, setEditing] = useState(false), [confirm, setConfirm] = useState(false), [takeBack, setTakeBack] = useState(true), [busy, setBusy] = useState(false);
  const [times, setTimes] = useState<Record<string, string>>({}), [status2, setStatus2] = useState<Record<string, StepResult["status"]>>({}), [notes, setNotes] = useState(session.notes ?? ""), [date, setDate] = useState(session.date);
  const real = session.results.filter((r) => r.type !== "rest"), timed = (r: StepResult) => r.type === "countdown" || r.type === "stopwatch", value = (r: StepResult) => times[r.key] === undefined ? r.seconds : times[r.key].trim() === "" || times[r.key].trim() === "0" ? 0 : parseSpan(times[r.key], "m");
  const bad = real.some((r) => timed(r) && value(r) === null), canWrite = status.loaded && !status.error, undo = marks(session).filter((m) => m.state === "applied");
  const write = (m: RitualMark, on: string, v: number | null) => dispatch({ type: "entry/set", ritualId: m.id, date: on, value: v, today, now: new Date().toISOString() });
  /** Takes back what this session added, unless another session that day still stands behind it. */
  async function reverse(ms: RitualMark[]) {
    for (const m of ms) {
      const other = m.effect === "check" ? s.sessions.find((x) => x.id !== session.id && x.date === session.date && marks(x).some((y) => y.id === m.id && (y.state === "already" || y.state === "applied"))) : undefined;
      if (other) { await saveLinks(other.id, other.links.map((l) => l.kind === "ritual" && l.id === m.id ? { ...l, state: "applied" } : l)); continue; }
      const r = removeMark(m, session.date, state); if (r) write(m, session.date, r.value);
    }
  }
  async function save() {
    if (bad || busy) return; setBusy(true);
    const results = session.results.map((r) => ({ ...r, ...(r.type !== "rest" && timed(r) ? { seconds: value(r)! } : {}), ...(status2[r.key] ? { status: status2[r.key] } : {}) }));
    const before = practised(session), moved = date !== session.date, changed = { ...session, results, date, notes: notes.trim() || null, status: isComplete(results) ? "complete" as const : "partial" as const };
    if (await updateSession(session.id, { results, notes: changed.notes, date, status: changed.status })) {
      // A Ritual that counts this session's minutes follows the correction; a moved day moves its mark with it.
      const ms = marks(session).filter((m) => m.state === "applied"), follow = ms.filter((m) => moved || (m.effect === "minutes" && m.amount >= 1 && practised(changed) !== before));
      if (canWrite && follow.length) {
        if (moved) await reverse(follow);
        const links: SessionLink[] = session.links.map((l) => {
          if (l.kind !== "ritual" || !follow.includes(l)) return l;
          const ratio = before ? practised(changed) / before : 1, amount = l.effect === "minutes" ? Math.max(0, Math.round(l.amount * ratio)) : l.amount;
          if (moved) { const next = { ...l, amount, state: "pending" as const }, r = addMark(next, date, state); if (typeof r === "string") return { ...next, state: r }; write(l, date, r.value); return { ...next, state: "applied" as const }; }
          const now = state.entries.find((e) => e.ritualId === l.id && e.date === date); if (now && !now.outcome) { const v = Math.max(0, now.value - l.amount + amount); write(l, date, v || null); }
          return { ...l, amount };
        });
        await saveLinks(session.id, links);
      }
      onClose();
    }
    setBusy(false);
  }
  const addNow = async (m: RitualMark) => { const r = addMark(m, session.date, state); await saveLinks(session.id, session.links.map((l) => l === m ? { ...m, state: typeof r === "string" ? r : "applied" } : l)); if (typeof r !== "string") write(m, session.date, r.value); };
  return <MuseDrawer title={session.name} returnFocus={returnFocus} onClose={onClose}>
    <div className="muse-rt-sheet" style={inks(session.paint, session.routineId ?? session.name)}>
      <div className="muse-rt-sheet-head"><RoutineTile emoji={session.emoji} size={46} /><div><strong>{dayName(session.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</strong><small>{new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: session.timeZone }).formatRange(new Date(session.startedAt), new Date(session.endedAt))}</small></div><span data-status={session.status}>{session.status === "complete" ? "Complete" : "Partial"}</span></div>
      <dl className="muse-rt-facts">{timeFacts(session).filter((f, i) => i === 0 || f.value > 0).map((f) => <div key={f.label}><dd className="type-numeric">{span(f.value)}</dd><dt>{f.label}</dt></div>)}</dl>
      {editing ? <>
        <label className="editor-label">Day<input type="date" className="date-input" value={date} max={today} onChange={(e) => { if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && e.target.value <= today) setDate(e.target.value); }} /></label>
        <ol className="muse-rt-fix">{real.map((r) => <li key={r.key}><span>{stepTitle(r)}{r.set ? ` ${r.set}` : ""}</span>{timed(r) && <input aria-label={`Time for ${stepTitle(r)}`} aria-invalid={value(r) === null} value={times[r.key] ?? span(r.seconds)} onChange={(e) => setTimes({ ...times, [r.key]: e.target.value })} />}<select aria-label={`Status of ${stepTitle(r)}`} value={status2[r.key] ?? r.status} onChange={(e) => setStatus2({ ...status2, [r.key]: e.target.value as StepResult["status"] })}>{(Object.keys(word) as StepResult["status"][]).map((k) => <option key={k} value={k}>{word[k]}</option>)}</select></li>)}</ol>
        {bad && <p className="field-error" role="alert">Write times like 45s, 5 min or 1:30.</p>}
        <label className="editor-label">Note<textarea rows={4} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <div className="editor-actions"><button type="button" className="muse-button button-primary" disabled={bad || busy} onClick={() => void save()}>Save correction</button><button type="button" className="muse-button button-ghost" onClick={() => setEditing(false)}>Cancel</button></div>
      </> : <>
        {session.notes && <blockquote className="muse-rt-note">{session.notes}</blockquote>}
        <ol className="muse-rt-results">{real.map((r) => <li key={r.key} data-status={r.status}><StepGlyph step={{ type: r.type, emoji: r.emoji }} size={26} /><span>{stepTitle(r)}{r.set ? <small> {r.phase ? "round" : "hold"} {r.set}</small> : null}</span>{r.seconds > 0 && <strong className="type-numeric">{span(r.seconds)}{r.target ? <small> / {span(r.target)}</small> : null}</strong>}<em>{word[r.status]}</em></li>)}</ol>
        {session.links.length > 0 && <ul className="muse-rt-sheet-links">{session.links.map((l) => <li key={l.kind + l.id}><MuseIcon name="link" size={13} /><span>{l.name}</span>{l.kind === "ritual" ? <small>{markWord(l)}</small> : <small>practised toward</small>}{l.kind === "ritual" && l.state === "pending" && canWrite && <button type="button" className="text-button" onClick={() => void addNow(l)}>Add it now</button>}</li>)}</ul>}
        {confirm ? <div className="muse-rt-confirm" role="group" aria-label="Remove this session"><p>Remove this session from your history?</p>{undo.length > 0 && <label className="muse-check-row"><input type="checkbox" checked={takeBack} disabled={!canWrite} onChange={(e) => setTakeBack(e.target.checked)} />Also take back {undo.map((m) => m.effect === "minutes" ? `${m.amount} min from ${m.name}` : m.name).join(", ")}</label>}<div className="editor-actions"><button type="button" className="muse-button" onClick={() => setConfirm(false)}>Keep it</button><button type="button" className="muse-button button-danger" disabled={busy} onClick={() => { setBusy(true); void deleteSession(session.id).then(async (ok) => { if (ok && takeBack && canWrite) await reverse(undo); setBusy(false); if (ok) onClose(); }); }}>Remove session</button></div></div>
          : <div className="editor-actions"><button type="button" className="muse-button" onClick={() => setEditing(true)}><MuseIcon name="edit" size={14} /> Correct it</button><button type="button" className="muse-button button-ghost" onClick={() => setConfirm(true)}>Remove</button></div>}
      </>}
      {s.error && <p className="field-error" role="alert">{s.error}</p>}
    </div>
  </MuseDrawer>;
}
