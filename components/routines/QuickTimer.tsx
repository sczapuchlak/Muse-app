"use client";
import { useRef, useState } from "react";
import { clockText, defaultPomodoro, LIMITS, parseSpan, span, type Pomodoro, type RoutineLink, type TimerMode } from "@/lib/routines/model";
import { beginTimer, openRun, saveSettings, useRoutines } from "@/lib/routines/store";
import { MuseMark } from "../design/MuseHeading";
import { MuseSegmented } from "../design/MuseSegmented";
import { GlassPopover } from "../GlassPopover";
import { MuseIcon } from "../MuseIcon";
import { LinkPicker } from "./parts";

export function PomodoroFields({ value, onChange }: { value: Pomodoro; onChange: (p: Pomodoro) => void }) {
  const field = (k: keyof Pomodoro, label: string, max: number) => <label>{label}<input type="number" inputMode="numeric" min={1} max={max} value={value[k] || ""} onChange={(e) => onChange({ ...value, [k]: Math.min(max, Math.max(0, Math.round(Number(e.target.value)))) })} onBlur={() => { if (!value[k]) onChange({ ...value, [k]: defaultPomodoro[k] }); }} /></label>;
  return <div className="muse-rt-pomo">{field("focus", "Focus, min", 240)}{field("short", "Short break", 120)}{field("long", "Long break", 240)}{field("rounds", "Rounds before it", 12)}</div>;
}
/** Start something within seconds: nothing has to be saved, named or connected first. */
export function QuickTimer({ timeZone, bare }: { timeZone: string; bare?: boolean }) {
  const s = useRoutines(), [mode, setMode] = useState<TimerMode>("countdown"), [name, setName] = useState(""), [seconds, setSeconds] = useState<number | null>(null), [custom, setCustom] = useState(""), [links, setLinks] = useState<RoutineLink[]>([]), [open, setOpen] = useState(false), gear = useRef<HTMLButtonElement>(null);
  const presets = s.settings.presets, pomo = s.settings.pomodoro, typed = custom.trim() ? parseSpan(custom, "m") : null, target = custom.trim() ? typed : seconds ?? (presets.includes(25) ? 25 : presets[0]) * 60;
  const activities = s.routines.filter((r) => r.kind === "activity" && !r.archivedAt && !r.timer.books), match = activities.find((r) => r.name.trim().toLocaleLowerCase("en-US") === name.trim().toLocaleLowerCase("en-US")) ?? null;
  const blocked = mode === "countdown" && !target, ready = s.available && s.ready;
  function start() { if (blocked || !ready) return; if (s.run || s.finishing) { openRun(); return; }
    beginTimer({ name: (match?.name ?? name.trim()) || (mode === "pomodoro" ? "Focus" : mode === "stopwatch" ? "Stopwatch" : "Quick timer"), mode, ...(mode === "countdown" ? { seconds: target! } : {}), ...(mode === "pomodoro" ? { pomodoro: pomo } : {}), routine: match, ...(links.length ? { links } : {}) }, timeZone); setName(""); setCustom(""); setLinks([]); }
  return <form className={`muse-rt-quick${bare ? "" : " muse-planner-surface"}`} data-bare={bare || undefined} aria-label="Quick timer" onSubmit={(e) => { e.preventDefault(); start(); }}>
    {!bare && <div className="muse-rt-quick-head"><MuseMark icon="hourglass" tone={1} /><span><strong>Quick timer</strong><small>Start now. Decide later if you keep it.</small></span></div>}
    <MuseSegmented label="Timer mode" value={mode} onChange={setMode} options={[{ id: "countdown", label: "Countdown" }, { id: "stopwatch", label: "Stopwatch" }, { id: "pomodoro", label: "Pomodoro" }]} />
    <label className="muse-rt-quick-name"><span className="sr-only">Activity name, optional</span><input type="text" list="muse-rt-activities" maxLength={LIMITS.name} value={name} placeholder="What are you doing? (optional)" autoComplete="off" onChange={(e) => setName(e.target.value)} /><datalist id="muse-rt-activities">{activities.map((a) => <option key={a.id} value={a.name} />)}</datalist></label>
    <div className="muse-rt-quick-len">{mode === "countdown" ? <><div className="muse-rt-presets" role="group" aria-label="Length">{presets.map((m) => <button key={m} type="button" aria-pressed={!custom.trim() && target === m * 60} onClick={() => { setSeconds(m * 60); setCustom(""); }}>{m >= 60 && m % 60 === 0 ? `${m / 60}h` : m}<small>{m >= 60 && m % 60 === 0 ? "" : " min"}</small></button>)}</div><input className="muse-rt-custom" aria-label="Custom length" aria-invalid={!!custom.trim() && !typed} placeholder="1:30, 45m…" value={custom} onChange={(e) => setCustom(e.target.value)} /></>
      : <button type="button" className="muse-rt-quick-note" onClick={() => { if (mode === "pomodoro") setOpen(true); }} data-static={mode === "stopwatch" || undefined} tabIndex={mode === "stopwatch" ? -1 : undefined}>{mode === "pomodoro" ? <><b>{pomo.focus}</b> focus · <b>{pomo.short}</b> break · <b>{pomo.rounds}</b> round{pomo.rounds === 1 ? "" : "s"}, then <b>{pomo.long}</b></> : "Counts up until you stop"}</button>}</div>
    <span className="muse-rt-quick-go"><button ref={gear} type="button" className="muse-rt-round" aria-label="Timer options" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}><MuseIcon name="settings" size={16} /></button>
      <button type="submit" className="muse-rt-start" disabled={blocked || !ready}><MuseIcon name="play" size={16} />{s.run || s.finishing ? "Return to session" : "Start"}{!s.run && !s.finishing && <small className="type-numeric">{mode === "countdown" ? target ? clockText(target) : "" : mode === "pomodoro" ? span(pomo.focus * pomo.rounds * 60) : ""}</small>}</button></span>
    <GlassPopover id="muse-rt-options" label="Timer options" open={open} anchorRef={gear} onClose={() => { setOpen(false); gear.current?.focus(); }} width={340} align="end"><Options onLinks={setLinks} links={links} /></GlassPopover>
  </form>;
}
function Options({ links, onLinks }: { links: RoutineLink[]; onLinks: (l: RoutineLink[]) => void }) {
  const s = useRoutines(), [presets, setPresets] = useState(s.settings.presets.join(", ")), [pomo, setPomo] = useState(s.settings.pomodoro);
  const parsed = [...new Set(presets.split(/[,\s]+/).filter(Boolean).map(Number))], ok = parsed.length > 0 && parsed.length <= LIMITS.presets && parsed.every((n) => Number.isInteger(n) && n > 0 && n <= 1440);
  return <div className="muse-rt-options">
    <label className="editor-label">Quick lengths, in minutes<input type="text" inputMode="numeric" value={presets} aria-invalid={!ok} onChange={(e) => setPresets(e.target.value)} /></label>{!ok && <p className="field-error">Up to eight whole minutes, such as 5, 15, 25.</p>}
    <p className="editor-label">Pomodoro</p><PomodoroFields value={pomo} onChange={setPomo} />
    <button type="button" className="muse-button button-primary" disabled={!ok || Object.values(pomo).some((v) => !v)} onClick={() => void saveSettings({ presets: parsed, pomodoro: pomo })}>{JSON.stringify(s.settings) === JSON.stringify({ presets: parsed, pomodoro: pomo }) ? "Saved" : "Save these"}</button>
    <p className="editor-label">Connect this timer</p><LinkPicker links={links} onChange={onLinks} />
  </div>;
}
