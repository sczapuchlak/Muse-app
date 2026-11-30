"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { uploadBoardImage } from "@/lib/data/constellation-images";
import { activityToSequence, cleanConfig, cleanTimer, defaultPomodoro, LIMITS, newStep, parseSpan, parseStepLine, span, stepTypes, type Routine, type Step, type StepConfig, type StepType, type TimerMode } from "@/lib/routines/model";
import { deleteTemplate, saveRoutine, saveTemplate, useRoutines } from "@/lib/routines/store";
import { EmojiButton } from "../EmojiPicker";
import { MuseSegmented } from "../design/MuseSegmented";
import { MuseHeading } from "../design/MuseHeading";
import { GlassPopover } from "../GlassPopover";
import { MuseIcon } from "../MuseIcon";
import { MuseOverflowMenu } from "../MuseOverflowMenu";
import { MusePaintPicker } from "../MusePaintPicker";
import { MuseChoiceMenu } from "../MuseChoiceMenu";
import { SpaceImg } from "../lists/SpaceMedia";
import { inks, LinkPicker, StepGlyph, useLinkTargets } from "./parts";
import { PomodoroFields } from "./QuickTimer";

export const blankRoutine = (kind: Routine["kind"], position: number): Routine => { const at = new Date().toISOString(); return { id: crypto.randomUUID(), kind, name: "", emoji: null, description: null, paint: null, timer: kind === "activity" ? { mode: "countdown", seconds: 1800 } : { mode: "stopwatch" }, links: [], autoAdvance: false, position, archivedAt: null, createdAt: at, updatedAt: at, steps: [] }; };
const draftKey = (id: string) => `muse.routines.draft.${id}`;

/** The builder. Type a line, press Enter, and it's a step; details open only when asked for. Nothing changes until Save. */
export function RoutineEditor({ initial, isNew, onDone }: { initial: Routine; isNew: boolean; onDone: (saved: Routine | null) => void }) {
  const s = useRoutines();
  const [r, setR] = useState<Routine>(() => { try { const d = JSON.parse(sessionStorage.getItem(draftKey(initial.id)) ?? "null") as Routine | null; if (d && d.id === initial.id && Array.isArray(d.steps) && d.updatedAt === initial.updatedAt) return d; } catch { /* start from what's saved */ } return initial; });
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [look, setLook] = useState(false), [leaving, setLeaving] = useState(false), lookRef = useRef<HTMLButtonElement>(null), nameRef = useRef<HTMLInputElement>(null);
  const changed = JSON.stringify(r) !== JSON.stringify(initial), set = (p: Partial<Routine>) => { setError(""); setR((x) => ({ ...x, ...p })); };
  // An unsaved draft survives a reload or a wrong turn; it is cleared by Save or Cancel.
  useEffect(() => { try { if (changed) sessionStorage.setItem(draftKey(r.id), JSON.stringify(r)); else sessionStorage.removeItem(draftKey(r.id)); } catch { /* this visit only */ } }, [r, changed]);
  useEffect(() => { if (isNew && !initial.name) nameRef.current?.focus(); }, [isNew, initial.name]);
  const done = (x: Routine | null) => { try { sessionStorage.removeItem(draftKey(r.id)); } catch { /* nothing to clear */ } onDone(x); };
  async function save() {
    if (!r.name.trim()) { setError("Give it a name first."); nameRef.current?.focus(); return; }
    const steps = r.steps.filter((x) => x.name.trim()); if (r.kind === "sequence" && !steps.length) { setError("Add at least one step."); return; }
    setBusy(true); setError(""); const next = { ...r, name: r.name.trim(), steps }; const ok = await saveRoutine(next); setBusy(false); if (ok) done(next); else setError("That didn’t save. Your changes are still here; try again.");
  }
  return <section className="muse-rt-editor" aria-label={isNew ? "New routine" : `Edit ${initial.name}`} style={inks(r.paint, r.id)}>
    <header className="muse-rt-editor-head muse-planner-surface">
      <i className="muse-rt-edge" aria-hidden="true" />
      <div className="muse-rt-editor-icon"><EmojiButton value={r.emoji} onChange={(emoji) => set({ emoji })} label="Routine icon" /></div>
      <div className="muse-rt-editor-names"><input ref={nameRef} className="muse-rt-title-input" type="text" maxLength={LIMITS.name} value={r.name} placeholder={r.kind === "activity" ? "Knitting, studying, meditation…" : "Morning reset, hip mobility…"} aria-label="Name" onChange={(e) => set({ name: e.target.value })} /><input type="text" className="muse-rt-desc-input" maxLength={LIMITS.description} value={r.description ?? ""} placeholder="What it’s for (optional)" aria-label="Description" onChange={(e) => set({ description: e.target.value || null })} /></div>
      <div className="muse-rt-editor-tools"><button ref={lookRef} type="button" className="muse-rt-swatch" aria-label="Colours" title="Colours" aria-expanded={look} onClick={() => setLook((v) => !v)}><i /></button>
        {leaving ? <><span className="small-label">Leave without saving?</span><button type="button" className="muse-button button-ghost" onClick={() => setLeaving(false)}>Stay</button><button type="button" className="muse-button" onClick={() => done(null)}>Leave</button></> : <><button type="button" className="muse-button button-ghost" onClick={() => changed ? setLeaving(true) : done(null)}>Cancel</button><button type="button" className="muse-button button-primary" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</button></>}</div>
      <GlassPopover id="muse-rt-look" label="Colours" open={look} anchorRef={lookRef} onClose={() => { setLook(false); lookRef.current?.focus(); }} width={360} align="end"><MusePaintPicker label="Border and accents" value={r.paint ?? undefined} allowDefault defaultLabel="Theme" onChange={(paint) => set({ paint: paint ?? null })} /></GlassPopover>
    </header>
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="muse-rt-editor-cols">
      {r.kind === "sequence" ? <Steps steps={r.steps} onChange={(steps) => set({ steps })} /> : <ActivityTimer r={r} onChange={set} onGrow={() => setR(activityToSequence)} />}
      <aside className="muse-rt-editor-side">
        <section className="muse-rt-panel muse-planner-surface"><MuseHeading icon="wheel" tone={5} size="sm" level={3} title="How it runs" />
          {r.kind === "sequence" && <label className="muse-check-row"><input type="checkbox" checked={r.autoAdvance} onChange={(e) => set({ autoAdvance: e.target.checked })} /><span>Move on by itself<small>When a timer finishes, the next step begins after a five second count you can stop.</small></span></label>}
          <p className="editor-label">Connections, all optional</p><LinkPicker links={r.links} onChange={(links) => set({ links })} />
          <p className="small-label">A Ritual is marked when you save a {r.kind === "sequence" ? "completed session" : "session"}. Goals and aspirations are only named beside your practice; their progress is never changed.</p></section>
      </aside>
    </div>
    {s.error && <p className="field-error" role="alert">{s.error}</p>}
  </section>;
}

function ActivityTimer({ r, onChange, onGrow }: { r: Routine; onChange: (p: Partial<Routine>) => void; onGrow: () => void }) {
  const [text, setText] = useState(span(r.timer.seconds ?? 1800)), t = r.timer, ok = parseSpan(text, "m");
  const mode = (m: TimerMode) => onChange({ timer: cleanTimer({ ...t, mode: m, seconds: t.seconds ?? 1800, pomodoro: t.pomodoro ?? defaultPomodoro }) });
  return <section className="muse-rt-panel muse-planner-surface"><MuseHeading icon="hourglass" tone={1} size="sm" level={3} title="How you usually time it" description="A starting point. Any session can run longer or shorter, and they all add up here." />
    <label className="muse-check-row"><input type="checkbox" checked={!!t.books} onChange={(e) => onChange({ timer: { ...t, books: e.target.checked || undefined } })} /><span>This is reading a book<small>Start opens Books, whose reading timer keeps the pages and time. Nothing is timed twice.</small></span></label>
    {!t.books && <><MuseSegmented label="Timer" value={t.mode} onChange={mode} options={[{ id: "countdown", label: "Countdown" }, { id: "stopwatch", label: "Stopwatch" }, { id: "pomodoro", label: "Pomodoro" }]} />
      {t.mode === "countdown" && <label className="editor-label">Length<input type="text" value={text} aria-invalid={!ok} placeholder="30 min" onChange={(e) => { setText(e.target.value); const v = parseSpan(e.target.value, "m"); if (v) onChange({ timer: { ...t, seconds: v } }); }} onBlur={() => setText(span(t.seconds ?? 1800))} /></label>}
      {t.mode === "pomodoro" && <PomodoroFields value={t.pomodoro ?? defaultPomodoro} onChange={(pomodoro) => onChange({ timer: { ...t, pomodoro } })} />}
      {t.mode === "stopwatch" && <p className="small-label">Counts up until you stop.</p>}</>}
    {!t.books && <div className="muse-rt-grow"><span>Want more than one step?<small>It keeps its history and becomes a routine.</small></span><button type="button" className="muse-button" onClick={onGrow}><MuseIcon name="plus" size={14} /> Turn into a routine</button></div>}
  </section>;
}

function Steps({ steps, onChange }: { steps: Step[]; onChange: (s: Step[]) => void }) {
  const s = useRoutines(), [line, setLine] = useState(""), [open, setOpen] = useState<string | null>(null), [library, setLibrary] = useState(false), libRef = useRef<HTMLButtonElement>(null), list = useRef<HTMLOListElement>(null), add = useRef<HTMLInputElement>(null), [said, setSaid] = useState("");
  const preview = parseStepLine(line), full = steps.length >= LIMITS.steps;
  const move = (from: number, to: number) => { if (to < 0 || to >= steps.length || from === to) return; const next = [...steps]; const [x] = next.splice(from, 1); next.splice(to, 0, x); onChange(next); setSaid(`${x.name}, now step ${to + 1} of ${next.length}`); };
  const patch = (id: string, p: Partial<Step>) => onChange(steps.map((x) => x.id === id ? { ...x, ...p } : x));
  const addLine = (text: string) => { const fresh = text.split(/\r?\n/).map((l) => parseStepLine(l.replace(/^\s*(?:\d+[.)]|[-*•])\s+/, ""))).filter((x): x is Step => !!x).slice(0, LIMITS.steps - steps.length); if (fresh.length) { onChange([...steps, ...fresh]); setSaid(`${fresh.map((f) => f.name).join(", ")} added`); } setLine(""); };
  // ── reordering: one pointer for mouse, pen and touch; the handle captures it, so a list can still be scrolled elsewhere ──
  const [drag, setDrag] = useState<{ id: string; from: number; to: number; y: number; dy: number; rows: { mid: number; h: number }[] } | null>(null), dragId = drag?.id ?? null;
  useEffect(() => { if (!dragId) return; const stop = (e: Event) => e.preventDefault(); document.addEventListener("touchmove", stop, { passive: false }); return () => document.removeEventListener("touchmove", stop); }, [dragId]);
  const down = (id: string, from: number) => (e: ReactPointerEvent) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setOpen(null); setDrag({ id, from, to: from, y: e.clientY + window.scrollY, dy: 0, rows: [...list.current!.children].map((el) => { const b = el.getBoundingClientRect(); return { mid: b.top + window.scrollY + b.height / 2, h: b.height }; }) }); };
  // Where the pointer is, from the event itself: a quick drop lands where it was let go, not where it was last painted.
  const place = (d: NonNullable<typeof drag>, clientY: number) => { const { from, rows } = d, dy = clientY + window.scrollY - d.y, at = rows[from].mid + dy; let to = from; for (let i = 0; i < rows.length; i++) if (i < from ? at < rows[i].mid : i > from && at > rows[i].mid) to = i < from ? Math.min(to, i) : i; return { dy, to }; };
  const moving = (e: ReactPointerEvent) => { if (!drag) return; if (e.clientY < 90) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 110) window.scrollBy(0, 14); setDrag({ ...drag, ...place(drag, e.clientY) }); };
  const drop = (e: ReactPointerEvent) => { if (drag) move(drag.from, place(drag, e.clientY).to); setDrag(null); };
  const shift = (i: number) => { if (!drag) return undefined; const { from, rows } = drag, gap = (rows[from]?.h ?? 0) + 8; return i === from ? drag.dy : from < drag.to && i > from && i <= drag.to ? -gap : from > drag.to && i < from && i >= drag.to ? gap : 0; };
  const keys = (id: string, i: number) => (e: KeyboardEvent) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); move(i, i + (e.key === "ArrowUp" ? -1 : 1)); requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-step="${id}"] .muse-rt-handle`)?.focus()); } };
  return <section className="muse-rt-panel muse-planner-surface muse-rt-steps" aria-labelledby="rt-steps"><MuseHeading icon="list" tone={2} size="sm" id="rt-steps" title="Steps" aside={<span className="small-label">{steps.length ? `${steps.length} step${steps.length === 1 ? "" : "s"}` : ""}</span>} />
    <ol ref={list} data-dragging={!!drag || undefined}>{steps.map((x, i) => <StepRow key={x.id} step={x} index={i} count={steps.length} open={open === x.id} shift={shift(i)} dragging={drag?.id === x.id} onOpen={() => setOpen(open === x.id ? null : x.id)} onPatch={(p) => patch(x.id, p)} onMove={(to) => move(i, to)} onRemove={() => { onChange(steps.filter((y) => y.id !== x.id)); setSaid(`${x.name} removed`); }} onDuplicate={() => { if (full) return; const copy = { ...x, id: crypto.randomUUID(), config: structuredClone(x.config) }; onChange([...steps.slice(0, i + 1), copy, ...steps.slice(i + 1)]); }}
      handle={{ onPointerDown: down(x.id, i), onPointerMove: moving, onPointerUp: drop, onPointerCancel: () => setDrag(null), onKeyDown: keys(x.id, i) }} />)}</ol>
    <p className="sr-only" role="status">{said}</p>
    <form className="muse-rt-add" onSubmit={(e) => { e.preventDefault(); if (line.trim()) addLine(line); }}><MuseIcon name="plus" size={16} /><input ref={add} type="text" maxLength={LIMITS.step} value={line} disabled={full} placeholder={steps.length ? "Add another step…" : "Brush teeth · Pigeon 60s each side · Read 20 min · Rest 15s"} aria-label="Add a step. End with a length to make it a timer" onChange={(e) => setLine(e.target.value)} onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/\n/.test(t.trim())) { e.preventDefault(); addLine(t); } }} />
      {preview && <span className="muse-rt-add-hint"><StepGlyph step={preview} size={20} />{preview.config.seconds ? `${span(preview.config.seconds)}${preview.config.bothSides ? " each side" : ""}${preview.config.reps ? ` × ${preview.config.reps}` : ""}` : preview.config.reps ? `× ${preview.config.reps}` : "Checkbox"}</span>}<button type="submit" className="muse-button" disabled={!line.trim() || full}>Add</button></form>
    <div className="muse-rt-add-types">{stepTypes.map((t) => <button key={t.id} type="button" title={t.hint} disabled={full} onClick={() => { const st = newStep(t.id, line.trim() || (t.id === "rest" ? "Rest" : "")); onChange([...steps, st]); setLine(""); setOpen(st.id); }}><StepGlyph step={{ type: t.id }} size={20} />{t.label}</button>)}
      <button ref={libRef} type="button" data-library aria-expanded={library} aria-haspopup="dialog" onClick={() => setLibrary((v) => !v)}><MuseIcon name="bookmark" size={14} />My steps{s.templates.length ? ` (${s.templates.length})` : ""}</button></div>
    <GlassPopover id="muse-rt-library" label="My steps" open={library} anchorRef={libRef} onClose={() => { setLibrary(false); libRef.current?.focus(); }} width={340}><div className="muse-rt-mysteps">{s.templates.length ? <ul>{s.templates.map((t) => <li key={t.id}><button type="button" disabled={full} onClick={() => { onChange([...steps, { id: crypto.randomUUID(), type: t.type, name: t.name, config: structuredClone(t.config) }]); setSaid(`${t.name} added`); }}><StepGlyph step={{ type: t.type, emoji: t.config.emoji }} size={26} /><span><strong>{t.name}</strong><small>{lineFor(t.type, t.config)}</small></span><MuseIcon name="plus" size={14} /></button><button type="button" className="muse-rt-x" aria-label={`Remove ${t.name} from my steps`} onClick={() => void deleteTemplate(t.id)}>×</button></li>)}</ul> : <p className="small-label">Keep a step here from its ⋯ menu and reuse it in any routine. Each routine gets its own copy.</p>}</div></GlassPopover>
  </section>;
}
export const lineFor = (type: StepType, c: StepConfig) => [type === "countdown" || type === "rest" ? span(c.seconds ?? 0) : type === "stopwatch" ? "Stopwatch" : type === "note" ? "Instruction" : "Checkbox", c.bothSides ? "each side" : "", c.reps ? `× ${c.reps}` : "", c.restSeconds ? `${span(c.restSeconds)} rest between` : "", c.optional ? "optional" : "", c.ritual ? `marks ${c.ritual.name}` : ""].filter(Boolean).join(" · ");

type Handle = { onPointerDown: (e: ReactPointerEvent) => void; onPointerMove: (e: ReactPointerEvent) => void; onPointerUp: (e: ReactPointerEvent) => void; onPointerCancel: () => void; onKeyDown: (e: KeyboardEvent) => void };
function StepRow({ step, index, count, open, shift, dragging, onOpen, onPatch, onMove, onRemove, onDuplicate, handle }: { step: Step; index: number; count: number; open: boolean; shift?: number; dragging: boolean; onOpen: () => void; onPatch: (p: Partial<Step>) => void; onMove: (to: number) => void; onRemove: () => void; onDuplicate: () => void; handle: Handle }) {
  const s = useRoutines(), c = step.config, set = (p: Partial<StepConfig>) => onPatch({ config: { ...c, ...p } }), timed = step.type === "countdown" || step.type === "rest", name = useRef<HTMLInputElement>(null);
  const [len, setLen] = useState<string | null>(null), parsed = len === null ? c.seconds ?? null : parseSpan(len, "s"), [kind, setKind] = useState(false), kindRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open && !step.name) name.current?.focus(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return <li data-step={step.id} data-type={step.type} data-open={open || undefined} data-dragging={dragging || undefined} style={shift !== undefined ? { transform: `translateY(${shift}px)` } : undefined}>
    <div className="muse-rt-step">
      <button type="button" className="muse-rt-handle" aria-label={`Move ${step.name || "step"}, step ${index + 1} of ${count}. Drag, or use the up and down arrow keys`} {...handle}><MuseIcon name="grip" size={16} /></button>
      <button ref={kindRef} type="button" className="muse-rt-kind" aria-label={`Type: ${stepTypes.find((t) => t.id === step.type)!.label}. Change`} aria-expanded={kind} onClick={() => setKind((v) => !v)}><StepGlyph step={{ type: step.type, emoji: c.emoji }} size={30} /></button>
      <input ref={name} className="muse-rt-step-name" type="text" maxLength={LIMITS.step} value={step.name} placeholder="Name this step" aria-label={`Step ${index + 1} name`} onChange={(e) => onPatch({ name: e.target.value })} />
      {timed ? <input className="muse-rt-step-len type-numeric" aria-label="Length" aria-invalid={parsed === null} value={len ?? span(c.seconds ?? 0)} onFocus={(e) => e.currentTarget.select()} onChange={(e) => { setLen(e.target.value); const v = parseSpan(e.target.value, "s"); if (v) set({ seconds: v }); }} onBlur={() => setLen(null)} /> : <span className="muse-rt-step-len">{step.type === "stopwatch" ? "open" : ""}</span>}
      <button type="button" className="muse-rt-more" aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} details for ${step.name || "this step"}`} title="Details" onClick={onOpen}><MuseIcon name="chevron" size={15} /></button>
      <MuseOverflowMenu label={step.name || "step"} actions={[...(index ? [{ id: "up", label: "Move up", onSelect: () => onMove(index - 1) }] : []), ...(index < count - 1 ? [{ id: "down", label: "Move down", onSelect: () => onMove(index + 1) }] : []), { id: "dup", label: "Duplicate step", onSelect: onDuplicate },
        ...(step.name.trim() ? [{ id: "keep", label: s.templates.some((t) => t.name === step.name.trim() && t.type === step.type) ? "Update it in my steps" : "Keep in my steps", onSelect: () => { const old = s.templates.find((t) => t.name === step.name.trim() && t.type === step.type); void saveTemplate({ id: old?.id ?? crypto.randomUUID(), type: step.type, name: step.name.trim(), config: structuredClone(cleanConfig(step.type, c)) }); } }] : []), { id: "remove", label: "Remove step", onSelect: onRemove }]} />
      {!open && (c.bothSides || c.reps || c.restSeconds || c.optional || c.ritual || c.instructions || c.image) && <p className="muse-rt-step-facts">{[c.bothSides && "Each side", c.reps && `× ${c.reps}`, c.restSeconds && `${span(c.restSeconds)} rest between`, c.optional && "Optional", c.ritual && `Marks ${c.ritual.name}`].filter(Boolean).map((f) => <span key={String(f)}>{f}</span>)}{c.instructions && <em>{c.instructions}</em>}{c.image && <SpaceImg image={c.image} thumb alt="" />}</p>}
      <GlassPopover id={`muse-rt-kind-${step.id}`} label="Step type" open={kind} anchorRef={kindRef} onClose={() => { setKind(false); kindRef.current?.focus(); }} width={280}><div className="muse-rt-kinds">{stepTypes.map((t) => <button key={t.id} type="button" aria-pressed={t.id === step.type} onClick={() => { onPatch({ type: t.id, config: { ...cleanConfig(t.id, { ...c, seconds: c.seconds }) } }); setKind(false); kindRef.current?.focus(); }}><StepGlyph step={{ type: t.id }} size={28} /><span><strong>{t.label}</strong><small>{t.hint}</small></span></button>)}</div></GlassPopover>
    </div>
    {open && <StepDetails step={step} set={set} />}
  </li>;
}
function StepDetails({ step, set }: { step: Step; set: (p: Partial<StepConfig>) => void }) {
  const c = step.config, s = useRoutines(), { rituals } = useLinkTargets(), file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [rest, setRest] = useState(c.restSeconds ? span(c.restSeconds) : "");
  async function photo(f: File | undefined) { if (!f) return; setBusy(true); setError(""); try { const i = await uploadBoardImage(s.userId, step.id, f, { allowJpeg: true }); set({ image: { id: i.id, path: i.path, thumbnailPath: i.thumbnailPath, width: i.width, height: i.height, mime: i.mime as "image/webp" } }); } catch (e) { setError(e instanceof Error ? e.message : "That photo couldn’t be added."); } setBusy(false); if (file.current) file.current.value = ""; }
  return <div className="muse-rt-details">
    <label className="editor-label" data-wide>Instructions<textarea rows={2} maxLength={LIMITS.instructions} value={c.instructions ?? ""} placeholder="Anything you’ll want to see while you do it" onChange={(e) => set({ instructions: e.target.value || undefined })} /></label>
    <div className="muse-rt-details-row"><span className="editor-label">Icon</span><EmojiButton value={c.emoji ?? null} onChange={(emoji) => set({ emoji: emoji ?? undefined })} label={`Icon for ${step.name || "this step"}`} /></div>
    {step.type === "countdown" && <label className="muse-check-row"><input type="checkbox" checked={!!c.bothSides} onChange={(e) => set({ bothSides: e.target.checked || undefined })} /><span>Left, then right</span></label>}
    {step.type !== "rest" && step.type !== "stopwatch" && <label className="editor-label">Repeat<input type="number" inputMode="numeric" min={1} max={LIMITS.reps} value={c.reps ?? 1} onChange={(e) => { const n = Math.round(Number(e.target.value)); set({ reps: n >= 2 ? Math.min(LIMITS.reps, n) : undefined }); }} /></label>}
    {step.type === "countdown" && <label className="editor-label">Rest between<input type="text" value={rest} placeholder="none" aria-invalid={!!rest.trim() && !parseSpan(rest, "s")} onChange={(e) => { setRest(e.target.value); const v = parseSpan(e.target.value, "s"); set({ restSeconds: v && v <= 3600 ? v : undefined }); }} /></label>}
    {step.type !== "note" && step.type !== "rest" && <label className="muse-check-row"><input type="checkbox" checked={!!c.optional} onChange={(e) => set({ optional: e.target.checked || undefined })} /><span>Optional</span></label>}
    {step.type !== "rest" && <div className="muse-rt-details-row"><span className="editor-label">Ritual</span><MuseChoiceMenu label="Ritual this step marks" icon="link" searchable={rituals.length > 8} valueLabel={c.ritual?.name ?? "None"} emptyLabel="No rituals to connect yet." options={[{ id: "", label: "None" }, ...rituals.map((r) => ({ id: r.id, label: r.name })), ...(c.ritual && !rituals.some((r) => r.id === c.ritual!.id) ? [{ id: c.ritual.id, label: c.ritual.name }] : [])]} selectedIds={[c.ritual?.id ?? ""]} onSelect={(id) => { const r = rituals.find((x) => x.id === id); set({ ritual: r ? { id: r.id, name: r.name } : id && c.ritual?.id === id ? c.ritual : undefined }); }} /></div>}
    <div className="muse-rt-details-row muse-rt-details-photo"><input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => void photo(e.target.files?.[0])} />{c.image ? <><SpaceImg image={c.image} thumb alt={`Reference for ${step.name}`} /><button type="button" className="text-button" onClick={() => file.current?.click()}>Change photo</button><button type="button" className="text-button" onClick={() => set({ image: undefined })}>Remove photo</button></> : <button type="button" className="muse-button button-ghost" disabled={busy || !s.userId} onClick={() => file.current?.click()}><MuseIcon name="photo" size={14} /> {busy ? "Adding…" : "Add a reference photo"}</button>}</div>
    {error && <p className="field-error" role="alert">{error}</p>}
  </div>;
}
