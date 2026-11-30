"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { celebrate } from "@/lib/celebrate";
import { playSound } from "@/lib/muse-sound";
import { activeSeconds, current, elapsed, hasStarted, isComplete, isDue, isPaused, isRunning, isTimed, longStretch, overdue, pausedSeconds, restSeconds, results, targetOf, track, type Run, type RunStep, type StepResult } from "@/lib/routines/engine";
import { clockText, parseSpan, span, stepTypeLabel } from "@/lib/routines/model";
import { planMarks, type Session } from "@/lib/routines/stats";
import { discardRun, dispatchRun, finishRun, openRun, runIsEmpty, saveRoutine, sessionOf, updateSession, useRoutines } from "@/lib/routines/store";
import { MuseIcon } from "../MuseIcon";
import { MuseStar } from "../MuseStar";
import { EmojiGlyph } from "../EmojiPicker";
import { SpaceImg } from "../lists/SpaceMedia";
import { useRituals } from "../rituals/RitualStore";
import { useMuseDialog } from "../useMuseDialog";
import { inks, RoutineTile, StepGlyph, useNow, useQuiet, useWakeLock } from "./parts";
import "./Runner.css";

const READY = 5;
export const stepTitle = (s: Pick<RunStep, "name" | "side" | "phase">) => s.side ? `${s.name} · ${s.side}` : s.name;
const detail = (s: RunStep) => [s.sets ? s.phase ? `Round ${s.set} of ${s.sets}` : `Hold ${s.set} of ${s.sets}` : "", s.reps ? `× ${s.reps}` : "", s.phase === "break" ? "" : ""].filter(Boolean).join(" · ");
const len = (s: RunStep) => s.type === "stopwatch" ? "open" : s.target !== undefined && isTimed(s) ? span(s.target) : "";
const buzz = (quiet: boolean, pattern: number | number[]) => { if (!quiet && document.visibilityState === "visible") try { navigator.vibrate?.(pattern); } catch { /* not on this device */ } };

/** The guided session, full screen. Closing it only tucks it away: nothing here is lost by leaving. */
export function RoutineRunner({ run, timeZone }: { run: Run; timeZone: string }) {
  const ref = useMuseDialog(null), s = useRoutines(), [quiet, setQuiet] = useQuiet(), live = isRunning(run), now = useNow(live), step = current(run);
  const due = isDue(run, now), paused = isPaused(run);
  useWakeLock(live && !due);
  // Cues belong to the moment they happen; returning to a timer that ended long ago is silent.
  const cue = useRef<string>(""), counted = useRef<number>(0);
  const left = step && targetOf(run, step) !== null && live && !due ? Math.ceil(targetOf(run, step)! - elapsed(run, step, now)) : null;
  useEffect(() => { if (left !== null && left <= 3 && left > 0 && counted.current !== left) { counted.current = left; if (!quiet) playSound("confirm"); buzz(quiet, 12); } if (left === null || left > 3) counted.current = 0; }, [left, quiet]);
  const dueKey = step && due ? `${step.key}/${track(run, step.key).segments.length}/${track(run, step.key).extra}` : "", late = overdue(run, now);
  useEffect(() => { if (!dueKey || cue.current === dueKey) return; cue.current = dueKey; if (late < 3) { if (!quiet) playSound("complete"); buzz(quiet, [60, 60, 120]); } }, [dueKey, late, quiet]);
  return createPortal(<dialog ref={ref} className="muse-rt-runner" aria-label={`${run.name}, session in progress`} style={inks(run.paint, run.routineId ?? run.name)} data-phase={step?.type === "rest" ? "rest" : undefined} data-due={due || undefined} onCancel={(e) => { e.preventDefault(); openRun(false); }}>
    <span className="muse-rt-runner-sky" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</span>
    <header className="muse-rt-runner-top">
      <button type="button" className="muse-rt-round" aria-label="Keep it running and go back to Muse" title="Keep it running" onClick={() => openRun(false)} data-dialog-autofocus><MuseIcon name="chevron" size={17} /></button>
      <div className="muse-rt-runner-name"><RoutineTile emoji={run.emoji} size={34} /><span><strong>{run.name}</strong><small>{run.endedAt !== null ? "Session ended" : run.steps.length > 1 ? `Step ${run.index + 1} of ${run.steps.length}` : "One activity"}{s.unsynced && !s.saving ? " · not synced yet" : ""}</small></span></div>
      <button type="button" className="muse-rt-round" aria-pressed={quiet} aria-label={quiet ? "Quiet mode is on" : "Turn on quiet mode"} title={quiet ? "Quiet: no cues or vibration" : "Cues on (sounds follow Muse’s Sound setting)"} onClick={() => setQuiet(!quiet)}><MuseIcon name={quiet ? "moon" : "music"} size={16} /></button>
      {run.endedAt === null && <button type="button" className="muse-button button-ghost" onClick={() => dispatchRun({ type: "end" })}>End</button>}
    </header>
    {run.endedAt !== null || !step ? <Summary key={run.endedAt} run={run} timeZone={timeZone} /> : <Stage run={run} step={step} now={now} due={due} paused={paused} live={live} late={late} />}
  </dialog>, document.body);
}

function Stage({ run, step, now, due, paused, live, late }: { run: Run; step: RunStep; now: number; due: boolean; paused: boolean; live: boolean; late: number }) {
  const target = targetOf(run, step), spent = elapsed(run, step, now), timed = isTimed(step), started = hasStarted(run), next = run.steps[run.index + 1], wasDone = track(run, step.key).outcome === "done";
  // Auto-advance: a visible, cancellable count of five, and only when the finish was seen. Back from a locked phone, it waits.
  const [ready, setReady] = useState<number | null>(null), [cancelled, setCancelled] = useState(""), key = `${step.key}/${track(run, step.key).extra}`;
  const eligible = run.autoAdvance && due && live && late < 3 && !!next && cancelled !== key;
  const armed = useRef("");
  useEffect(() => { if (eligible && armed.current !== key) { armed.current = key; const t = window.setTimeout(() => setReady(READY), 0); return () => window.clearTimeout(t); } }, [eligible, key]);
  useEffect(() => {
    if (ready === null) return;
    const t = window.setTimeout(() => { if (document.visibilityState !== "visible") { setReady(null); return; } if (ready > 1) setReady(ready - 1); else { setReady(null); dispatchRun({ type: "complete" }); if (next && isTimed(next) && next.type !== "rest") dispatchRun({ type: "start" }); } }, 1000);
    return () => window.clearTimeout(t);
  }, [ready, next]);
  const advance = () => { setReady(null); dispatchRun({ type: "complete" }); };
  const shown = timed ? target === null ? spent : Math.max(0, Math.ceil(target - spent - .02)) : 0, fill = target ? Math.min(1, spent / target) : step.type === "stopwatch" ? (spent % 60) / 60 : wasDone ? 1 : 0;
  const primary = !timed ? { label: step.type === "note" ? next ? "Continue" : "Finish" : "Done", icon: "check" as const, run: advance }
    : due ? { label: next ? "Next step" : "Finish", icon: "check" as const, run: advance }
      : live ? { label: "Pause", icon: "pause" as const, run: () => dispatchRun({ type: "pause" }) }
        : { label: started ? "Resume" : "Start", icon: "play" as const, run: () => dispatchRun({ type: "start" }) };
  return <div className="muse-rt-stage">
    <section className="muse-rt-focus" aria-label="Current step">
      <div className="muse-rt-dial" data-timed={timed || undefined} data-live={live || undefined}>
        <Dial run={run} fill={fill} due={due} />
        <div className="muse-rt-dial-in">
          {timed ? <><span className="muse-rt-dial-kicker">{due ? "Time’s up" : paused ? "Paused" : step.type === "rest" ? step.phase ? "Break" : "Rest" : step.phase ? "Focus" : live ? target === null ? "Time" : "Remaining" : "Ready when you are"}</span><strong className="muse-rt-digits type-numeric" data-long={shown >= 3600 || undefined} role="timer" aria-live="off">{clockText(shown)}</strong><span className="muse-rt-dial-sub">{target === null ? "counting up" : `of ${span(target)}`}</span></>
            : <><span className="muse-rt-dial-big" aria-hidden="true">{step.emoji ? <EmojiGlyph value={step.emoji} /> : <MuseStar size={74} prismatic />}</span><span className="muse-rt-dial-sub">{paused ? "Paused" : step.type === "note" ? "Read, then continue" : wasDone ? "Already done" : "Tap Done when it’s finished"}</span></>}
        </div>
      </div>
      <div className="muse-rt-now">
        <p className="muse-kicker">{detail(step) || (step.type === "rest" ? "Between steps" : stepTypeLabel(step.type))}</p>
        <h2>{stepTitle(step)}</h2>
        {step.instructions && <p className="muse-rt-instructions">{step.instructions}</p>}
        {step.image && <figure className="muse-rt-photo"><SpaceImg image={step.image} alt={`Reference for ${step.name}`} /></figure>}
      </div>
      <p className="sr-only" role="status">{due ? `Time’s up for ${stepTitle(step)}` : paused ? "Paused" : `${stepTitle(step)}, step ${run.index + 1} of ${run.steps.length}`}</p>
      {ready !== null && next ? <div className="muse-rt-ready" role="status"><strong className="type-numeric">{ready}</strong><span><small>Coming up</small>{stepTitle(next)}</span><button type="button" className="muse-button button-ghost" onClick={() => { setReady(null); setCancelled(key); }}>Wait</button><button type="button" className="muse-button button-primary" onClick={() => { setReady(null); dispatchRun({ type: "complete" }); if (isTimed(next) && next.type !== "rest") dispatchRun({ type: "start" }); }}>Go now</button></div>
        : <div className="muse-rt-controls">
          <button type="button" className="muse-rt-round" aria-label="Previous step" disabled={!run.index} onClick={() => dispatchRun({ type: "previous" })}><span className="chevron-left"><MuseIcon name="chevron" size={18} /></span></button>
          <button type="button" className="muse-rt-round" aria-label="Restart this step" title="Restart this step" disabled={!timed || !started} onClick={() => dispatchRun({ type: "restart" })}><MuseIcon name="undo" size={17} /></button>
          <button type="button" className="muse-rt-go" data-state={live && !due ? "pause" : undefined} onClick={primary.run}><MuseIcon name={primary.icon} size={20} />{primary.label}</button>
          <button type="button" className="muse-rt-round" aria-label="Skip this step" title="Skip" onClick={() => dispatchRun({ type: "skip" })}><MuseIcon name="arrow" size={17} /></button>
          <button type="button" className="muse-rt-round" aria-label="Next step without marking this one" disabled={!next} onClick={() => dispatchRun({ type: "goto", index: run.index + 1 })}><span className="chevron-right"><MuseIcon name="chevron" size={18} /></span></button>
        </div>}
      <div className="muse-rt-minor">
        {timed && !due && started && <button type="button" onClick={advance}>{step.type === "rest" ? "Skip the rest" : "Finish this step"}</button>}
        {timed && target !== null && started && <button type="button" onClick={() => dispatchRun({ type: "extend", seconds: 60 })}>+1 min</button>}
        {!timed && <button type="button" onClick={() => dispatchRun({ type: paused ? "resume" : "pause" })}>{paused ? "Resume" : "Pause"}</button>}
        {timed && !started && <button type="button" onClick={advance}>Mark done without timing</button>}
      </div>
    </section>
    {run.steps.length > 1 && <aside className="muse-rt-rail" aria-label="All steps"><div className="muse-rt-rail-head"><strong>{next ? "Up next" : "Last one"}</strong><span>{next ? stepTitle(next) : "You’re almost there"}</span></div>
      <ol>{run.steps.map((x, i) => { const o = track(run, x.key).outcome; return <li key={x.key} data-on={i === run.index || undefined} data-outcome={o} data-type={x.type}><button type="button" aria-current={i === run.index ? "step" : undefined} aria-label={`${stepTitle(x)}${o === "done" ? ", done" : o === "skipped" ? ", skipped" : ""}`} onClick={() => dispatchRun({ type: "goto", index: i })}><span className="muse-rt-dot">{o === "done" ? <MuseIcon name="check" size={12} /> : o === "skipped" ? <MuseIcon name="arrow" size={11} /> : null}</span><span>{stepTitle(x)}</span><small className="type-numeric">{len(x)}</small></button></li>; })}</ol></aside>}
  </div>;
}

/** The ring: an outer thread with one bead per step, and the current step's time filling inside, led by a star. */
function Dial({ run, fill, due }: { run: Run; fill: number; due: boolean }) {
  const n = run.steps.length, a = fill * Math.PI * 2 - Math.PI / 2, R = 132;
  return <svg className="muse-rt-ring" viewBox="0 0 320 320" aria-hidden="true">
    <defs><linearGradient id="rt-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: "var(--rt-a)" }} /><stop offset="1" style={{ stopColor: "var(--rt-b)" }} /></linearGradient><radialGradient id="rt-core"><stop offset=".55" style={{ stopColor: "var(--rt-a)", stopOpacity: 0 }} /><stop offset="1" style={{ stopColor: "var(--rt-a)", stopOpacity: .2 }} /></radialGradient></defs>
    <circle cx="160" cy="160" r={R} fill="url(#rt-core)" /><circle className="muse-rt-ring-track" cx="160" cy="160" r={R} />
    <circle className="muse-rt-ring-fill" cx="160" cy="160" r={R} pathLength={1000} strokeDasharray={`${Math.max(0, Math.min(1000, fill * 1000))} 1001`} transform="rotate(-90 160 160)" data-due={due || undefined} />
    {n > 1 && n <= 60 && run.steps.map((s, i) => { const t = (i / n) * Math.PI * 2 - Math.PI / 2, o = track(run, s.key).outcome; return <circle key={s.key} className="muse-rt-bead" data-outcome={o} data-on={i === run.index || undefined} data-rest={s.type === "rest" || undefined} cx={160 + Math.cos(t) * 152} cy={160 + Math.sin(t) * 152} r={i === run.index ? 5 : s.type === "rest" ? 2 : 3.4} />; })}
    {fill > 0 && <path className="muse-rt-ring-star" d="M0 -15Q2.6 -2.6 15 0Q2.6 2.6 0 15Q-2.6 2.6 -15 0Q-2.6 -2.6 0 -15Z" transform={`translate(${160 + Math.cos(a) * R} ${160 + Math.sin(a) * R})`} />}
  </svg>;
}

const statusWord: Record<StepResult["status"], string> = { done: "Done", partial: "Started", skipped: "Skipped", todo: "Not reached" };
/** Before anything is saved: what happened, what it will mark, and a place for a note. */
function Summary({ run, timeZone }: { run: Run; timeZone: string }) {
  const s = useRoutines(), { state } = useRituals(), [notes, setNotes] = useState(run.notes ?? ""), [busy, setBusy] = useState(false), [confirming, setConfirming] = useState(false), [minutes, setMinutes] = useState(""), [keepName, setKeepName] = useState(run.name);
  const at = run.endedAt ?? run.startedAt, rs = results(run, at), done = isComplete(rs), active = activeSeconds(rs), rest = restSeconds(rs), paused = pausedSeconds(run, at), long = longStretch(run, at), empty = runIsEmpty(run);
  const marks = planMarks({ results: rs, mode: run.mode, status: done ? "complete" : "partial" }, run.links, state.rituals), session = () => sessionOf(run, marks, notes);
  const groups = rs.filter((r) => r.type !== "rest"), count = (x: StepResult["status"]) => groups.filter((r) => r.status === x).length;
  const trimmed = parseSpan(minutes, "m");
  async function save(reuse: boolean) {
    if (busy) return; setBusy(true); const x: Session = { ...session(), ...(reuse ? { name: keepName.trim() || run.name } : {}) };
    const ok = await finishRun(x);
    if (ok && reuse) { const id = crypto.randomUUID(), stamp = new Date().toISOString(), timer = run.mode === "pomodoro" ? { mode: "pomodoro" as const, pomodoro: pomodoroOf(run) } : run.mode === "stopwatch" ? { mode: "stopwatch" as const } : { mode: "countdown" as const, seconds: run.steps[0].target };
      if (await saveRoutine({ id, kind: "activity", name: x.name, emoji: null, description: null, paint: null, timer, links: run.links, autoAdvance: false, position: s.routines.length, archivedAt: null, createdAt: stamp, updatedAt: stamp, steps: [] })) await updateSession(x.id, { routineId: id }); }
    if (ok && done) celebrate({ kind: "starburst", message: run.mode === "sequence" ? "Routine complete" : "Time well spent", detail: `${run.name}${active ? ` · ${span(active)}` : ""}`, tier: "small", sound: "celebrate", key: `routine:${run.id}` });
    setBusy(false);
  }
  return <div className="muse-rt-summary">
    <section className="muse-rt-summary-head"><span className="muse-rt-summary-art" aria-hidden="true"><Dial run={run} fill={done ? 1 : groups.length ? count("done") / groups.length : 0} due={done} /><MuseStar size={54} prismatic /></span>
      <div><p className="muse-kicker">{run.name}</p><h2>{empty ? "Nothing recorded yet" : done ? "Beautifully done" : "You made time for it"}</h2><p>{empty ? "There’s nothing to save. Go back to it, or let it go." : done ? "Everything you set out to do." : `${count("done")} of ${groups.length} step${groups.length === 1 ? "" : "s"} done. What you did still counts.`}</p></div></section>
    <dl className="muse-rt-facts"><div><dd className="type-numeric">{span(active)}</dd><dt>{run.mode === "pomodoro" ? "Focus" : "Practice"}</dt></div>{rest > 0 && <div><dd className="type-numeric">{span(rest)}</dd><dt>{run.mode === "pomodoro" ? "Breaks" : "Rest"}</dt></div>}{paused > 0 && <div><dd className="type-numeric">{span(paused)}</dd><dt>Paused</dt></div>}<div><dd className="type-numeric">{span((at - run.startedAt) / 1000)}</dd><dt>Start to finish</dt></div>{groups.length > 1 && <div><dd className="type-numeric">{count("done")}<small>/{groups.length}</small></dd><dt>Steps done</dt></div>}</dl>
    {long && <div className="muse-rt-long" role="group" aria-label="Check this stretch"><p><strong>Were you at it the whole time?</strong> This stopwatch ran for {span(long.seconds)} without a pause.</p><span><button type="button" className="muse-button button-primary" onClick={() => dispatchRun({ type: "keep" })}>Yes, keep {span(long.seconds)}</button><label>I stopped after<input value={minutes} inputMode="text" placeholder="45 min" aria-label="How long you were at it" onChange={(e) => setMinutes(e.target.value)} /></label><button type="button" className="muse-button" disabled={!trimmed || trimmed > long.seconds} onClick={() => trimmed && dispatchRun({ type: "trim", seconds: trimmed })}>Correct it</button></span></div>}
    <div className="muse-rt-summary-cols">
      {rs.length > 1 && <ol className="muse-rt-results" aria-label="What happened">{groups.map((r) => <li key={r.key} data-status={r.status}><StepGlyph step={{ type: r.type, emoji: r.emoji }} size={26} /><span>{stepTitle(r)}{r.set ? <small> {r.phase ? "round" : "hold"} {r.set}</small> : null}</span>{r.seconds > 0 && <strong className="type-numeric">{span(r.seconds)}{r.target ? <small> / {span(r.target)}</small> : null}</strong>}<em>{statusWord[r.status]}</em></li>)}</ol>}
      <div className="muse-rt-summary-side">
        {marks.length > 0 && <div className="muse-rt-marks"><strong>Saving this will also</strong>{marks.map((m) => <span key={m.id}><MuseIcon name="check" size={13} />{m.effect === "check" ? <>check off <b>{m.name}</b></> : m.effect === "minutes" ? <>add {m.amount} min to <b>{m.name}</b></> : <>count one toward <b>{m.name}</b></>}</span>)}</div>}
        <label className="editor-label">A note, if you like<textarea rows={3} maxLength={2000} value={notes} placeholder="How it felt, what to change next time…" onChange={(e) => setNotes(e.target.value)} onBlur={() => dispatchRun({ type: "notes", notes })} /></label>
        {!run.routineId && run.mode !== "sequence" && !empty && <label className="editor-label">Keep it for next time as<input type="text" maxLength={120} value={keepName} onChange={(e) => setKeepName(e.target.value)} /></label>}
      </div>
    </div>
    <footer className="muse-rt-summary-actions">
      {confirming ? <><span>Discard this session? It can’t be brought back.</span><button type="button" className="muse-button" onClick={() => setConfirming(false)}>Keep it</button><button type="button" className="muse-button button-danger" onClick={() => void discardRun()}>Discard session</button></> : <>
        <button type="button" className="muse-button button-ghost" onClick={() => empty ? void discardRun() : setConfirming(true)}>Discard</button>
        <button type="button" className="muse-button" onClick={() => dispatchRun({ type: "reopen" })}>Back to it</button>
        {!run.routineId && run.mode !== "sequence" && !empty && <button type="button" className="muse-button" disabled={busy || !!long || !keepName.trim()} onClick={() => void save(true)}>Save and keep “{(keepName.trim() || run.name).slice(0, 24)}”</button>}
        <button type="button" className="muse-button button-primary" disabled={busy || empty || !!long} onClick={() => void save(false)}>{busy ? "Saving…" : "Save session"}</button></>}
    </footer>
    <p className="small-label muse-rt-summary-foot">{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone }).format(new Date(run.startedAt))}</p>
  </div>;
}
const pomodoroOf = (run: Run) => { const f = run.steps.filter((x) => x.phase === "focus"), b = run.steps.filter((x) => x.phase === "break"), m = (x?: RunStep) => Math.round((x?.target ?? 300) / 60); return { focus: m(f[0]), short: f.length > 1 ? m(b[0]) : 5, long: m(b.at(-1)), rounds: f.length }; };
