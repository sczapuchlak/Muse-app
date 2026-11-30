"use client";
import { useState } from "react";
import { INTENTION_LIMIT, looksEssential } from "@/lib/no-spend";
import { MuseDrawer } from "@/components/MuseDrawer";
import { MoneyField } from "../MoneyFields";
import { useMoney } from "../MoneyStore";
import type { NoSpend } from "./useNoSpend";

const toggle = (ids: string[], id: string) => ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];

/** Light setup: what doesn't count, whether Muse suggests, and an optional intention. Everything can stay as it is. */
export function NoSpendSettingsDrawer({ noSpend, today, starting = false, returnFocus, onClose, onOff }: { onOff?: () => void; noSpend: NoSpend; today: string; starting?: boolean; returnFocus: HTMLElement | null; onClose: () => void }) {
  const { state } = useMoney(), { settings } = noSpend;
  const [cats, setCats] = useState(() => starting ? state.categories.filter((c) => !c.archived && looksEssential(c.name)).map((c) => c.id) : settings.excludedCategoryIds);
  const [subs, setSubs] = useState(() => starting ? state.categories.filter((c) => !c.archived && !looksEssential(c.name)).flatMap((c) => c.subcategories.filter((s) => looksEssential(s.name)).map((s) => s.id)) : settings.excludedSubcategoryIds);
  const [bills, setBills] = useState(settings.excludeBills), [suggestions, setSuggestions] = useState(settings.suggestions), [enabled, setEnabled] = useState(starting || settings.enabled), [intention, setIntention] = useState(settings.intention ?? "");
  const shown = state.categories.filter((c) => !c.archived || cats.includes(c.id)), partial = shown.filter((c) => c.subcategories.length && !cats.includes(c.id));
  return <MuseDrawer title={starting ? "Start your No-Spend Challenge" : "Challenge settings"} returnFocus={returnFocus} onClose={onClose}><form className="muse-money-form muse-ns-settings" onSubmit={(e) => {
    e.preventDefault();
    const known = new Set(state.categories.map((c) => c.id)), knownSubs = new Set(state.categories.flatMap((c) => c.subcategories.map((s) => s.id)));
    void noSpend.saveSettings({ enabled, startedOn: settings.startedOn ?? (enabled ? today : null), suggestions, excludeBills: bills, excludedCategoryIds: cats.filter((id) => known.has(id)), excludedSubcategoryIds: subs.filter((id) => knownSubs.has(id)), intention: intention.trim() || null });
    onClose();
    if (!enabled) onOff?.();
  }}>
    {!starting && <label className="muse-check-row"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /><span><strong>Challenge on</strong><small>Turning it off keeps every day you marked.</small></span></label>}
    <fieldset><legend>What doesn’t break a no-spend day</legend><div className="muse-ns-fields">
      <p className="small-label">{starting ? "Likely essentials are picked for you. Change anything, now or later." : "Purchases in these categories are treated as essentials."}</p>
      {shown.length ? <div className="muse-filter-options">{shown.map((c) => <button key={c.id} type="button" className="choice-button" aria-pressed={cats.includes(c.id)} onClick={() => setCats(toggle(cats, c.id))}>{c.name}</button>)}</div> : <p className="card-description">You have no spending categories yet. You can choose essentials here once you do.</p>}
      {partial.length > 0 && <details open={subs.length > 0}><summary>Only part of a category</summary><div className="muse-ns-partial">{partial.map((c) => <div key={c.id}><span className="small-label">{c.name}</span><div className="muse-filter-options">{c.subcategories.map((s) => <button key={s.id} type="button" className="choice-button" aria-pressed={subs.includes(s.id)} onClick={() => setSubs(toggle(subs, s.id))}>{s.name}</button>)}</div></div>)}</div></details>}
      <label className="muse-check-row"><input type="checkbox" checked={bills} onChange={(e) => setBills(e.target.checked)} /><span><strong>Bill payments</strong><small>Purchases you linked to a bill. Transfers and card payments never count.</small></span></label>
    </div></fieldset>
    <label className="muse-check-row"><input type="checkbox" checked={suggestions} onChange={(e) => setSuggestions(e.target.checked)} /><span><strong>Suggest from my transactions</strong><small>Muse points out what it sees. You decide every day.</small></span></label>
    <MoneyField label="My intention · optional"><textarea rows={3} maxLength={INTENTION_LIMIT} value={intention} onChange={(e) => setIntention(e.target.value)} placeholder="What am I making room for?" /></MoneyField>
    <div className="editor-actions"><button className="muse-button button-primary" type="submit">{starting ? "Start today" : "Save settings"}</button><button className="muse-button button-ghost" type="button" onClick={onClose}>Cancel</button></div>
  </form></MuseDrawer>;
}
