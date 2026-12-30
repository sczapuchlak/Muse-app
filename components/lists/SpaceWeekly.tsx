"use client";
/**
 * Weekly highlights (Dec 30): One Win, One Memory, One Gratitude, written here or in Reflections. There is one record,
 * the weekly Reflection itself (lib/reflections/weekly-notes.ts); this is a quick way in and a year's overview of it.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { dayLabel } from "@/lib/lists/blocks";
import { reflectionHref } from "@/lib/lists/connect";
import { shiftDate } from "@/lib/dates";
import { readWeeklyReviews, saveWeeklyNote, type Review } from "@/lib/reflections/persistence";
import { emptyNote, moreInReview, noteIsEmpty, openingWeek, weekStart, weeklyNote, weeklyPrompts, weeksOf, type WeeklyKey, type WeeklyNote } from "@/lib/reflections/weekly-notes";
import { AutoText } from "./AutoText";
import { MuseIcon } from "../MuseIcon";

const range = (start: string) => { const end = shiftDate(start, 6), m = { month: "short", day: "numeric" } as const; return `${dayLabel(start, m)} – ${dayLabel(end, start.slice(5, 7) === end.slice(5, 7) ? { day: "numeric" } : m)}`; };

export function WeeklyHighlights({ year, today }: { year: number; today: string }) {
  const client = useMemo(() => createMuseBrowserClient(), []), weeks = useMemo(() => weeksOf(year), [year]);
  const [reviews, setReviews] = useState<Review[] | null>(null), [error, setError] = useState(""), [saved, setSaved] = useState("");
  const [week, setWeek] = useState(() => openingWeek(year, today)), [drafts, setDrafts] = useState<Record<string, WeeklyNote>>({}), [busy, setBusy] = useState(false);
  const load = useCallback(() => readWeeklyReviews(client, year).then((r) => { setReviews(r); setError(""); }).catch(() => setError("Your weekly highlights couldn’t load. Try again in a moment.")), [client, year]);
  // Read again when you come back, so what was written in Reflections in the meantime is here.
  useEffect(() => { const t = window.setTimeout(() => void load(), 0), again = () => { if (document.visibilityState === "visible") void load(); }; window.addEventListener("focus", again); return () => { window.clearTimeout(t); window.removeEventListener("focus", again); }; }, [load]);
  const at = weeks.includes(week) ? week : openingWeek(year, today), noteOf = (w: string) => { const r = reviews?.find((x) => x.start === w); return r ? weeklyNote(r.modules) : emptyNote(); };
  const kept = noteOf(at), draft = drafts[at] ?? kept, changed = weeklyPrompts.some((p) => draft[p.key] !== kept[p.key]), i = weeks.indexOf(at);
  const write = async (w: string, patch: Partial<WeeklyNote>) => {
    try { const r = await saveWeeklyNote(client, w, patch); setReviews((rs) => [r, ...(rs ?? []).filter((x) => x.start !== w)].sort((a, b) => b.start.localeCompare(a.start))); setError(""); return true; }
    catch (e) { setError(e instanceof Error && e.message ? e.message : "That didn’t save. Please try again."); return false; }
  };
  const submit = async () => {
    const patch = Object.fromEntries(weeklyPrompts.filter((p) => draft[p.key] !== kept[p.key]).map((p) => [p.key, draft[p.key].trim()])) as Partial<WeeklyNote>;
    setBusy(true); const ok = await write(at, patch); setBusy(false); if (!ok) return;
    setDrafts((d) => { const n = { ...d }; delete n[at]; return n; }); setSaved(at);
  };
  const history = (reviews ?? []).filter((r) => weeks.includes(r.start) && !noteIsEmpty(weeklyNote(r.modules)));
  return <div className="muse-weekly">
    <form className="muse-weekly-entry" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <div className="muse-weekly-week">
        <button type="button" className="muse-lists-mini" aria-label="Week before" disabled={i <= 0} onClick={() => setWeek(weeks[i - 1])}><span className="muse-list-icon-left"><MuseIcon name="arrow" size={14} /></span></button>
        <label><span className="sr-only">Week</span><select value={at} onChange={(e) => setWeek(e.target.value)}>{weeks.map((w) => <option key={w} value={w}>{w === weekStart(today) ? `This week · ${range(w)}` : `Week of ${range(w)}`}</option>)}</select></label>
        <button type="button" className="muse-lists-mini" aria-label="Week after" disabled={i >= weeks.length - 1} onClick={() => setWeek(weeks[i + 1])}><MuseIcon name="arrow" size={14} /></button>
      </div>
      <div className="muse-weekly-prompts">{weeklyPrompts.map((p) => <label key={p.key} data-prompt={p.key}><b>{p.label}</b><small>{p.hint}</small>
        <textarea rows={2} maxLength={p.max} value={draft[p.key]} disabled={!reviews} onChange={(e) => { setSaved(""); setDrafts((d) => ({ ...d, [at]: { ...draft, [p.key]: e.target.value } })); }} /></label>)}</div>
      <footer><button type="submit" className="muse-button button-primary" disabled={busy || !changed || !reviews}>{busy ? "Saving…" : noteIsEmpty(kept) ? "Save entry" : "Update entry"}</button>
        <span className="small-label" role="status">{saved === at && !changed ? "Saved, in Reflections too." : ""}</span>
        <Link className="text-button" href={reflectionHref(at)}>Open this week in Reflections</Link></footer>
    </form>
    {error && <p className="field-error" role="alert">{error} {!reviews && <button type="button" className="text-button" onClick={() => void load()}>Try again</button>}</p>}
    {history.length > 0 ? <div className="muse-coll-scroll"><table className="muse-card-table muse-coll-table muse-weekly-table"><thead><tr><th scope="col">Week</th>{weeklyPrompts.map((p) => <th key={p.key} scope="col">{p.label}</th>)}</tr></thead>
      <tbody>{history.map((r) => { const n = weeklyNote(r.modules), more = moreInReview(r.modules); return <tr key={r.start} data-current={r.start === at || undefined}>
        <th scope="row"><button type="button" className="muse-coll-open" title="Show this week in the form" onClick={() => setWeek(r.start)}>{range(r.start)}</button>{more > 0 && <Link className="muse-weekly-more" href={reflectionHref(r.start)}>+{more} in Reflections</Link>}</th>
        {weeklyPrompts.map((p) => <td key={p.key} data-label={p.label}><NoteCell value={n[p.key]} max={p.max} label={`${p.label}, ${range(r.start)}`} onSave={(v) => void write(r.start, { [p.key]: v } as Record<WeeklyKey, string>)} /></td>)}
      </tr>; })}</tbody></table></div>
      : reviews && <p className="muse-space-widget-empty">Your year collects here, week by week, as you save entries.</p>}
  </div>;
}
function NoteCell({ value, max, label, onSave }: { value: string; max: number; label: string; onSave: (v: string) => void }) {
  return <AutoText key={value} className="muse-coll-input" rows={1} defaultValue={value} maxLength={max} aria-label={label} placeholder="–" onBlur={(e) => { const v = e.target.value.trim(); if (v !== value) onSave(v); }} onKeyDown={(e) => { if (e.key === "Escape") { e.currentTarget.value = value; e.currentTarget.blur(); } }} />;
}
