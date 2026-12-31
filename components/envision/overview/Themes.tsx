"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import type { IntentionRange } from "@/lib/intentions/periods";
import { aiStatus, type AiStatus } from "@/lib/journal/ai-client";
import { approxTokens } from "@/lib/journal/context";
import { costUsd } from "@/lib/journal/pricing";
import type { Source } from "@/lib/life-atlas/insights";
import type { StorySources } from "@/lib/life-atlas/story";
import { fingerprint, liveThemes, MAX_INPUT, MAX_OUTPUT, MIN_ENTRIES, themeEntries, themePeriod, THEME_RULES } from "@/lib/life-atlas/themes";
import { findThemes, forgetThemes, readThemeState, saveThemeSettings, type SavedThemes, type ThemeSettings } from "@/lib/life-atlas/themes-persistence";
import { MuseIcon } from "../../MuseIcon";

const said = (e: unknown) => e instanceof Error ? e.message : (e as { message?: string })?.message ?? "That didn’t work. Try again.";
const Sources = ({ list }: { list: Source[] }) => <ul>{list.map((s) => <li key={s.id}><Link href={s.href}><b>{s.text}</b><small>{s.kind === "intention" ? "Intention" : "Reflection"} · {s.when}</small></Link></li>)}</ul>;

/**
 * Themes across your words (Your Year in Motion): the one part of the page that uses AI. Nothing is sent until the person
 * agrees and taps, for one period at a time. Hidden for accounts without AI.
 */
export function Themes({ range, src, name }: { range: IntentionRange; src: StorySources; name: string }) {
  const { period, start, end } = range, client = useMemo(() => createMuseBrowserClient(), []), id = useId();
  const [ai, setAi] = useState<AiStatus | null>(null), [settings, setSettings] = useState<ThemeSettings | null>(null), [saved, setSaved] = useState<SavedThemes | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [picking, setPicking] = useState(false);
  useEffect(() => { if (!themePeriod(period)) return; let live = true;
    Promise.all([aiStatus(), readThemeState(client, period, start)]).then(([a, s]) => { if (live) { setAi(a); setSettings(s.settings); setSaved(s.saved); } }, () => undefined);
    return () => { live = false; }; }, [client, period, start]);
  const all = themeEntries(src, { period, start, end }), leftOut = settings?.leftOut, sent = all.filter((e) => !leftOut?.includes(e.id));
  const shown = saved && liveThemes(saved.data, sent), changed = !!saved && saved.fingerprint !== fingerprint(sent);
  if (!themePeriod(period) || !ai?.enabled || !settings || !all.length) return null;

  const enough = sent.length >= MIN_ENTRIES, most = Math.max(1, Math.ceil(100 * costUsd(ai.model ?? "", { inputTokens: approxTokens(THEME_RULES.length + Math.min(MAX_INPUT, sent.reduce((n, e) => n + e.words.length + 50, 0))), cachedTokens: 0, outputTokens: MAX_OUTPUT })));
  const cost = `up to ${most} ${most === 1 ? "cent" : "cents"}`;
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(""); try { await work(); } catch (e) { setError(said(e)); } finally { setBusy(false); } };
  const find = () => run(async () => { if (!settings.agreed) { const next = { ...settings, agreed: true }; await saveThemeSettings(client, next); setSettings(next); } setSaved(await findThemes(period, start)); setPicking(false); });
  const keep = (entry: string, on: boolean) => { const before = settings, next = { ...settings, leftOut: on ? settings.leftOut.filter((x) => x !== entry) : [...settings.leftOut, entry] }; setSettings(next); saveThemeSettings(client, next).catch((e) => { setSettings(before); setError(said(e)); }); };
  const off = () => run(async () => { await forgetThemes(client, settings.leftOut); setSettings({ ...settings, agreed: false }); setSaved(null); });

  return <section id="year-themes" className="muse-year-part muse-year-themes" aria-labelledby={`${id}-t`} aria-busy={busy}>
    <h3 id={`${id}-t`}>Themes across your words</h3>
    {shown ? <>
      {shown.themes.length > 0 ? <ul className="muse-year-repeats">{shown.themes.map((t) => <li key={t.title}><details><summary><span><b>{t.title}</b><small>{t.note}</small></span><em>{t.sources.length} entries</em><MuseIcon name="chevron" size={15} /></summary><Sources list={t.sources} /></details></li>)}</ul>
        : <p className="muse-lifeyear-quiet">Nothing clearly repeats across {name} yet.</p>}
      {shown.echoes.length > 0 && <><h4>What you meant, and what you wrote later</h4><ul className="muse-year-repeats">{shown.echoes.map((e) => <li key={e.text}><details><summary><span><b>{e.text}</b></span><MuseIcon name="chevron" size={15} /></summary><Sources list={e.sources} /></details></li>)}</ul></>}
      <p className="muse-year-note">Written by AI on {new Date(saved!.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric" })}. It can misread you, so every line opens the entries behind it.{changed ? " Your entries have changed since then." : ""}</p>
    </> : <>
      <p className="muse-year-note">{enough ? `AI can read your ${sent.length} intentions and reflections from ${name} together and find ideas that keep returning, even in different words.` : `Themes need at least ${MIN_ENTRIES} intentions or reflections. ${name} has ${sent.length} to read.`}</p>
      {enough && !settings.agreed && <p className="muse-year-note">Their words, and the names of anything linked in them, are sent to OpenAI. It doesn’t train on them by default and may keep logs for up to 30 days. Photos, ratings, hidden sections and your Journal aren’t sent.</p>}
      {enough && <p className="muse-year-note">It runs only when you tap, and costs {cost} from your AI budget{ai.allowance ? ` ($${ai.allowance.spentMonth.toFixed(2)} of $${ai.allowance.monthlyLimit.toFixed(2)} used this month)` : ""}.</p>}
    </>}
    {error && <p role="alert" className="muse-lifeyear-alert">{error}</p>}
    <div className="muse-year-actions">
      {enough && (!shown || changed) && <button type="button" className="button-primary" disabled={busy} onClick={() => void find()}>{busy ? "Reading…" : shown ? `Look again (${cost})` : settings.agreed ? "Find themes" : "Agree and find themes"}</button>}
      <button type="button" className="text-button" aria-expanded={picking} aria-controls={`${id}-p`} onClick={() => setPicking(!picking)}>{picking ? "Done choosing" : "Choose what’s read"}</button>
      {settings.agreed && <button type="button" className="text-button" disabled={busy} onClick={() => void off()}>Turn off and remove</button>}
    </div>
    <span role="status" className="sr-only">{busy ? "Reading your entries" : ""}</span>
    {picking && <ul id={`${id}-p`} className="muse-year-picks">{all.map((e) => <li key={e.id}><label><input type="checkbox" checked={!settings.leftOut.includes(e.id)} disabled={busy} onChange={(x) => keep(e.id, x.target.checked)} /><span><b>{e.source.text}</b><small>{e.kind === "intention" ? "Intention" : "Reflection"} · {e.when}</small></span></label></li>)}</ul>}
  </section>;
}
