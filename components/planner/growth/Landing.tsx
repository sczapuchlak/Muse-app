"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "@/components/design/MuseHeading";
import { GlassPopover } from "../../GlassPopover";
import { MuseIcon } from "../../MuseIcon";
import { MuseModal } from "../../MuseModal";
import { MuseStar } from "../../MuseStar";
import { intentionPeriods, intentionRange, intentionTitle, type IntentionPeriod } from "@/lib/intentions/periods";
import "./Growth.css";

type LayoutTile = { id: string; name: string; tagline: string; glyph: string; tone: number };
export type HistoryRow = { id: string; period: IntentionPeriod; start: string; line: string };

/** The picture card that opens a period: one question, one button. It keeps its own night or sunrise in every theme. */
export function GrowthHero({ art, eyebrow, title, text, action, icon, onAction, note }: { art: "reflections" | "intentions"; eyebrow: string; title: string; text: string; action: string; icon: "edit" | "openbook" | "seedling"; onAction: () => void; note?: ReactNode }) {
  return <section className="muse-growth-hero" data-art={art} aria-label={eyebrow}>
    <div className="muse-growth-hero-copy"><p>{eyebrow} <MuseStar size={13} /></p><h2>{title}</h2><span>{text}</span></div>
    <button type="button" className="muse-growth-cta" onClick={onAction}>{icon === "edit" ? <MuseIcon name="edit" size={19} /> : <MuseMark icon={icon} tone={1} size="sm" />}{action}</button>
    {note && <small>{note}</small>}
  </section>;
}

// ---------- Layout choice: remembered on this device, per kind of period ----------
type Saved = { remember: boolean; picks: Partial<Record<IntentionPeriod, string>> };
const listeners = new Set<() => void>(), fresh: Record<string, Saved> = {};
const read = (key: string): Saved => { if (fresh[key]) return fresh[key]; let v: Saved = { remember: true, picks: {} }; try { const j = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null; if (j && typeof j === "object") v = { remember: j.remember !== false, picks: j.picks && typeof j.picks === "object" ? j.picks : {} }; } catch { /* defaults */ } return fresh[key] = v; };
const blank: Saved = { remember: true, picks: {} };
/** Choosing a layout only decides what opens next; it never makes a record. "Remember" off means the choice ends with this visit. */
export function useLayoutChoice(kind: "reflections" | "intentions", period: IntentionPeriod, tiles: LayoutTile[]) {
  const key = `muse.${kind}.layout`, saved = useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => read(key), () => blank);
  const write = (next: Saved) => { fresh[key] = next; try { localStorage.setItem(key, JSON.stringify(next.remember ? next : { remember: false, picks: {} })); } catch { /* this visit */ } listeners.forEach((f) => f()); };
  const known = tiles.find((t) => t.id === saved.picks[period]);
  return { id: (known ?? tiles[0]).id, remember: saved.remember, choose: (id: string) => write({ ...saved, picks: { ...saved.picks, [period]: id } }), setRemember: (remember: boolean) => write({ ...saved, remember }) };
}
export function LayoutTiles({ featured, all, choice }: { featured: LayoutTile[]; all: LayoutTile[]; choice: ReturnType<typeof useLayoutChoice> }) {
  const [open, setOpen] = useState(false), anchor = useRef<HTMLButtonElement>(null), id = useId(), extra = all.length > featured.length, away = featured.every((l) => l.id !== choice.id) ? all.find((l) => l.id === choice.id) : null;
  // A layout from the full list takes the last tile while it's chosen, so what will open is always on show.
  const shown = away ? [...featured.slice(0, 3), away] : featured;
  return <section className="muse-growth-layouts" aria-label="Choose a layout">
    <header><h3>Choose a Layout <MuseStar size={14} /></h3>
      <label>Remember my choice<input type="checkbox" role="switch" checked={choice.remember} onChange={(e) => choice.setRemember(e.target.checked)} /><i aria-hidden="true" /></label></header>
    <ul>{shown.map((l) => <li key={l.id}><button type="button" aria-pressed={choice.id === l.id} title={l.tagline} onClick={() => choice.choose(l.id)}><MuseMark icon={l.glyph as MuseMarkIcon} tone={l.tone as MuseTone} size="sm" /><span>{l.name}</span></button></li>)}</ul>
    <p><span>{all.find((l) => l.id === choice.id)?.tagline}</span>{extra && <button ref={anchor} type="button" className="text-button" aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>All layouts</button>}</p>
    <GlassPopover id={id} label="All layouts" open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={340} align="end"><LayoutList layouts={all} current={choice.id} onPick={(l) => { choice.choose(l); setOpen(false); anchor.current?.focus(); }} /></GlassPopover>
  </section>;
}
export function LayoutList({ layouts, current, onPick }: { layouts: LayoutTile[]; current?: string; onPick: (id: string) => void }) {
  return <ul className="muse-growth-layoutlist">{layouts.map((l) => <li key={l.id}><button type="button" aria-pressed={current === l.id} onClick={() => onPick(l.id)}><MuseMark icon={l.glyph as MuseMarkIcon} tone={l.tone as MuseTone} size="sm" /><span><b>{l.name}</b><small>{l.tagline}</small></span>{current === l.id && <MuseIcon name="check" size={16} />}</button></li>)}</ul>;
}

// ---------- History ----------
const marks: Record<IntentionPeriod, [MuseMarkIcon, MuseTone]> = { week: ["calendar", 6], month: ["crescent", 7], quarter: ["layers", 3], year: ["sun", 4] };
function Rows({ rows, onOpen }: { rows: HistoryRow[]; onOpen: (r: HistoryRow) => void }) {
  return <ul className="muse-growth-rows">{rows.map((r) => <li key={r.id}><button type="button" onClick={() => onOpen(r)}><MuseMark icon={marks[r.period][0]} tone={marks[r.period][1]} size="md" /><span><b>{intentionTitle(intentionRange(r.period, r.start))}</b><small>{r.line}</small></span><MuseIcon name="chevron" size={18} /></button></li>)}</ul>;
}
/** The latest few saved periods, and every one of them a tap away. Rows are read from the records themselves. */
export function GrowthHistory({ kind, load, exclude, onOpen }: { kind: "reflections" | "intentions"; load: () => Promise<HistoryRow[]>; /** The period already on show. */ exclude: string; onOpen: (r: HistoryRow) => void }) {
  const [rows, setRows] = useState<HistoryRow[] | null>(null), [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0), [all, setAll] = useState<HTMLElement | null>(null), [only, setOnly] = useState<IntentionPeriod | null>(null);
  useEffect(() => { let live = true; load().then((r) => { if (live) { setRows(r); setFailed(false); } }, () => { if (live) setFailed(true); }); return () => { live = false; }; }, [load, attempt]);
  const others = useMemo(() => rows?.filter((r) => `${r.period}/${r.start}` !== exclude) ?? [], [rows, exclude]), one = kind === "reflections" ? "reflection" : "intention", name = kind === "reflections" ? "Your Reflection History" : "Your Intention History";
  const open = useCallback((r: HistoryRow) => { setAll(null); onOpen(r); }, [onOpen]), kinds = intentionPeriods.filter((p) => rows?.some((r) => r.period === p.id)), listed = (rows ?? []).filter((r) => !only || r.period === only);
  const years = [...new Set(listed.map((r) => intentionRange(r.period, r.start).end.slice(0, 4)))];
  return <section className="muse-growth-history" aria-label={name}>
    <header><h3>{name} <MuseStar size={14} /></h3></header>
    {failed ? <p role="alert">Your history couldn’t load. <button type="button" className="text-button" onClick={() => setAttempt((n) => n + 1)}>Try again</button></p>
      : !rows ? <p role="status">Turning back the pages…</p>
      : others.length ? <Rows rows={others.slice(0, 3)} onOpen={open} />
      : <p>{rows.length ? `This is the only ${one} so far. The next ones gather here.` : kind === "reflections" ? "Nothing here yet. Each reflection you write is kept here, ready to reread." : "Nothing here yet. Each intention you set is kept here, so you can come back to what mattered."}</p>}
    {others.length > 0 && <button type="button" className="muse-growth-all" onClick={(e) => setAll(e.currentTarget)}><MuseIcon name="calendar" size={18} />{kind === "reflections" ? "Browse All Reflections" : "View All Intentions"}</button>}
    {all && <MuseModal id={`${kind}-history`} label={name} title={name} returnFocus={all} onClose={() => setAll(null)}><div className="muse-growth-browse">
      {kinds.length > 1 && <div className="muse-segmented" role="group" aria-label="Show"><button type="button" aria-pressed={!only} onClick={() => setOnly(null)}>All</button>{kinds.map((p) => <button key={p.id} type="button" aria-pressed={only === p.id} onClick={() => setOnly(p.id)}>{p.label}s</button>)}</div>}
      {years.map((y) => <section key={y} aria-label={y}><h4 className="type-numeric">{y}</h4><Rows rows={listed.filter((r) => intentionRange(r.period, r.start).end.startsWith(y))} onOpen={open} /></section>)}
    </div></MuseModal>}
  </section>;
}

/** The row above a page: back, what's happening, and what you can do. */
export function EntryBar({ back, onBack, status, children }: { back: string; onBack: () => void; status: string; children: ReactNode }) {
  return <div className="muse-growth-bar"><button type="button" className="muse-growth-back" onClick={onBack} aria-label={`Back to ${back}`}><MuseIcon name="chevron" size={17} /><span>{back}</span></button><small role="status">{status}</small><div>{children}</div></div>;
}
