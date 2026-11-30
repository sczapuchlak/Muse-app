"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { accentCss } from "@/lib/appearance-values";
import type { Paint } from "@/lib/planner-customization";
import { museNow } from "@/lib/routines/clock";
import { routinePlan, span, stepMark, stepPlan, type Routine, type RoutineLink, type Step } from "@/lib/routines/model";
import { linkable } from "@/lib/routines/stats";
import { goalMetricInfo } from "@/lib/wellness-goals";
import { loadAspirations } from "@/lib/aspirations/persistence";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { MuseGlyph } from "../design/MuseGlyph";
import { EmojiGlyph } from "../EmojiPicker";
import { MuseChoiceMenu } from "../MuseChoiceMenu";
import { MuseIcon } from "../MuseIcon";
import { useRituals } from "../rituals/RitualStore";
import { useWellness } from "../WellnessStore";

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** A routine's two inks: its own paint, else a pair of theme chart inks that stays put for that routine. */
export function inks(paint: Paint | null | undefined, seed: string): CSSProperties {
  const n = hash(seed) % 3 + 1;
  const [a, b] = !paint ? [`var(--chart-${n})`, `var(--chart-${n % 3 + 1})`] : paint.kind === "solid" ? [accentCss(paint.color), `color-mix(in srgb, ${accentCss(paint.color)} 55%, var(--accent-secondary))`] : [paint.gradient.colors[0], paint.gradient.colors.filter(Boolean).at(-1)!];
  return { "--rt-a": a, "--rt-b": b } as CSSProperties;
}
/** The routine's tile: its emoji or glyph on its own gradient (the app's one icon style). */
export function RoutineTile({ emoji, kind, size = 40 }: { emoji?: string | null; kind?: "sequence" | "activity"; size?: number }) {
  return <span className="muse-rt-tile" data-emoji={emoji ? true : undefined} style={{ "--tile": `${size}px` } as CSSProperties} aria-hidden="true">{emoji ? <EmojiGlyph value={emoji} /> : <MuseGlyph name={kind === "activity" ? "clock" : "hourglass"} size={Math.round(size * .48)} />}</span>;
}
/** A re-render every half second while something runs. Only the display: time itself comes from saved instants. */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => museNow());
  useEffect(() => { const tick = () => setNow(museNow()); const first = window.setTimeout(tick, 0); if (!active) return () => window.clearTimeout(first); const t = window.setInterval(tick, 250); document.addEventListener("visibilitychange", tick); return () => { window.clearTimeout(first); window.clearInterval(t); document.removeEventListener("visibilitychange", tick); }; }, [active]);
  return now;
}
/** The shape of a routine at a glance: one stripe per step, as wide as it is long. */
export function StepStrip({ steps }: { steps: Step[] }) {
  return <span className="muse-rt-strip" aria-hidden="true">{steps.slice(0, 40).map((s) => { const p = stepPlan(s); return <i key={s.id} data-type={s.type} style={{ flexGrow: Math.max(18, Math.min(600, p.active || p.rest || 30)) }} />; })}</span>;
}
export const modeLabel = (r: Routine) => r.timer.books ? "Timed in Books" : r.timer.mode === "countdown" ? span(r.timer.seconds ?? 0) : r.timer.mode === "pomodoro" && r.timer.pomodoro ? `${r.timer.pomodoro.focus} / ${r.timer.pomodoro.short} × ${r.timer.pomodoro.rounds}` : "Stopwatch";
export function summaryLine(r: Routine) {
  if (r.kind === "activity") return r.timer.books ? "Reading, timed in Books" : `${r.timer.mode === "countdown" ? "Countdown" : r.timer.mode === "pomodoro" ? "Pomodoro" : "Stopwatch"}${r.timer.mode === "stopwatch" ? "" : ` · ${modeLabel(r)}`}`;
  const n = r.steps.length, p = routinePlan(r), open = r.steps.some((s) => s.type === "stopwatch");
  return n ? `${n} step${n === 1 ? "" : "s"}${p.active + p.rest ? ` · ${span(p.active + p.rest)}${open ? "+" : ""}` : ""}` : "No steps yet";
}
export function StepGlyph({ step, size = 28 }: { step: Pick<Step, "type"> & { emoji?: string }; size?: number }) {
  const m = stepMark[step.type];
  return <span className="muse-rt-glyph" data-type={step.type} style={{ "--tile": `${size}px`, "--g-a": `var(--chart-${m.tone})`, "--g-b": `var(--chart-${m.tone % 8 + 1})` } as CSSProperties} aria-hidden="true">{step.emoji ? <EmojiGlyph value={step.emoji} /> : <MuseGlyph name={m.icon} size={Math.round(size * .5)} />}</span>;
}
export const ago = (date: string, today: string) => { const n = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${date}T12:00:00Z`)) / 86400000); return n <= 0 ? "today" : n === 1 ? "yesterday" : n < 7 ? `${n} days ago` : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)); };
export const dayName = (date: string, o: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/** Rituals you can tick, time or count; connected Rituals read their own source, so they aren't offered. */
export function useLinkTargets() {
  const { state } = useRituals(), wellness = useWellness(), [aspirations, setAspirations] = useState<{ id: string; title: string }[]>([]);
  const [wanted, want] = useState(false);
  useEffect(() => { if (!wanted) return; let live = true; const client = createMuseBrowserClient(); void client.auth.getUser().then(({ data }) => data.user ? loadAspirations(client, data.user.id) : null).then((a) => { if (live && a) setAspirations(a.aspirations.map((x) => ({ id: x.id, title: x.title }))); }).catch(() => undefined); return () => { live = false; }; }, [wanted]);
  const rituals = state.rituals.filter(linkable).map((r) => ({ id: r.id, name: r.name }));
  const goals = (wellness.state.goals ?? []).map((g) => ({ id: g.id, name: `${goalMetricInfo[g.metric].label} (${g.period === "day" ? "daily" : "weekly"})` }));
  return { rituals, goals, aspirations, load: () => want(true) };
}
const kindWord = { ritual: "Ritual", goal: "Wellness goal", aspiration: "Aspiration" } as const;
/** Optional connections, several at a time. A link is an id and a name; nothing is copied or written until a session is saved. */
export function LinkPicker({ links, onChange, label = "Connect" }: { links: RoutineLink[]; onChange: (l: RoutineLink[]) => void; label?: string }) {
  const t = useLinkTargets(), load = t.load; useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const all: RoutineLink[] = [...t.rituals.map((r) => ({ kind: "ritual" as const, ...r })), ...t.goals.map((g) => ({ kind: "goal" as const, ...g })), ...t.aspirations.map((a) => ({ kind: "aspiration" as const, id: a.id, name: a.title }))];
  const gone = links.filter((l) => !all.some((x) => x.kind === l.kind && x.id === l.id)), options = [...all, ...gone];
  return <div className="muse-rt-links">
    {links.map((l) => <span key={l.kind + l.id} className="muse-rt-link"><MuseIcon name="link" size={12} /><small>{kindWord[l.kind]}</small>{l.name}<button type="button" aria-label={`Disconnect ${l.name}`} onClick={() => onChange(links.filter((x) => x !== l))}>×</button></span>)}
    <MuseChoiceMenu label={label} icon="link" valueLabel={links.length ? "Connect more" : label} searchable multiple emptyLabel="No rituals or goals to connect yet." options={options.map((o) => ({ id: `${o.kind}/${o.id}`, label: `${o.name} · ${kindWord[o.kind]}` }))} selectedIds={links.map((l) => `${l.kind}/${l.id}`)}
      onSelect={(id) => { const has = links.find((l) => `${l.kind}/${l.id}` === id), o = options.find((x) => `${x.kind}/${x.id}` === id); if (has) onChange(links.filter((l) => l !== has)); else if (o && links.length < 20) onChange([...links, o]); }} />
  </div>;
}
// ── device preferences: cues and haptics (sounds follow Muse's own Sound effects setting too) ──
const prefKey = "muse.routines.quiet", prefListeners = new Set<() => void>();
export const readQuiet = () => { try { return localStorage.getItem(prefKey) === "1"; } catch { return false; } };
export function useQuiet(): [boolean, (v: boolean) => void] {
  const quiet = useSyncExternalStore((l) => { prefListeners.add(l); return () => { prefListeners.delete(l); }; }, readQuiet, () => false);
  return [quiet, (v) => { try { localStorage.setItem(prefKey, v ? "1" : "0"); } catch { /* this visit only */ } prefListeners.forEach((l) => l()); }];
}
/** Keeps the screen on while a timer is showing, where the browser allows it; released on pause, hide or close. */
export function useWakeLock(on: boolean) {
  const lock = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return; let live = true;
    const ask = () => { if (document.visibilityState === "visible") void navigator.wakeLock.request("screen").then((l) => { if (live) lock.current = l; else void l.release(); }).catch(() => undefined); };
    ask(); document.addEventListener("visibilitychange", ask);
    return () => { live = false; document.removeEventListener("visibilitychange", ask); void lock.current?.release().catch(() => undefined); lock.current = null; };
  }, [on]);
}
