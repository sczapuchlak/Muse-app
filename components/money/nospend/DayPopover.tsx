"use client";
import { useState, type RefObject } from "react";
import { dateLabel } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { conflictFor, NOTE_LIMIT, suggestionFor, type DayPurchase, type DaySpending, type NoSpendDay, type NoSpendOutcome } from "@/lib/no-spend";
import { GlassPopover } from "@/components/GlassPopover";
import { Paged } from "../MoneyHero";
import { MuseStar } from "@/components/MuseStar";

function Purchases({ label, rows }: { label: string; rows: DayPurchase[] }) {
  if (!rows.length) return null;
  return <div className="muse-ns-purchases"><p className="small-label">{label}</p><Paged items={rows} size={Math.min(3, rows.length)} label={label.toLowerCase()} render={(r) => <li key={r.id}><span>{r.merchant}<small>{r.category}</small></span><strong>{formatMoney(r.amountCents)}</strong></li>} /></div>;
}

/** One day: the answer first, what the ledger shows under it, and an optional note. Choosing saves; nothing toggles. */
export function DayPopover({ date, day, spending, today, suggestions, anchorRef, onClose, onSave }: { date: string; day?: NoSpendDay; spending: DaySpending; today: string; suggestions: boolean; anchorRef: RefObject<HTMLElement | null>; onClose: () => void; onSave: (day: NoSpendDay) => void }) {
  const [note, setNote] = useState(day?.note ?? ""), outcome = day?.outcome ?? null, changed = note.trim() !== (day?.note ?? "");
  const suggestion = suggestions ? suggestionFor(day, spending, date, today) : null, conflict = conflictFor(day, spending);
  const finish = (next: NoSpendOutcome | null, text = note) => { onSave({ date, outcome: next, note: text }); onClose(); anchorRef.current?.focus(); };
  return <GlassPopover id="no-spend-day" label={dateLabel(date)} open anchorRef={anchorRef} onClose={onClose} width={330}><div className="muse-ns-day">
    <div className="muse-ns-choice" data-size="lg" role="group" aria-label={`Answer for ${dateLabel(date)}`}>
      <button type="button" data-popover-autofocus data-outcome="no_spend" aria-pressed={outcome === "no_spend"} onClick={() => finish("no_spend")}><MuseStar size={16} />No-spend</button>
      <button type="button" data-outcome="spent" aria-pressed={outcome === "spent"} onClick={() => finish("spent")}>Spending day</button>
    </div>
    {suggestion === "spent" && <p className="muse-ns-say">Spending detected{date === today ? " today" : ""}. Mark as a spending day?</p>}
    {suggestion === "no_spend" && <p className="muse-ns-say">No discretionary purchases recorded. Confirm no-spend?</p>}
    {conflict && <p className="muse-ns-say" data-conflict>You marked this no-spend, and {formatMoney(spending.countedCents)} of purchases is recorded. Your answer stands.</p>}
    {outcome === "spent" && !spending.counted.length && <p className="muse-ns-say">No purchase is recorded for this day. That’s fine: your answer stands.</p>}
    <Purchases label="Recorded purchases" rows={spending.counted} />
    <Purchases label="Essentials, not counted" rows={spending.essential} />
    <label className="muse-ns-note"><span className="small-label">Note · optional</span><textarea rows={2} maxLength={NOTE_LIMIT} value={note} onChange={(e) => setNote(e.target.value)} /></label>
    <div className="muse-ns-day-actions">{outcome && <button type="button" className="text-button" onClick={() => finish(null)}>Clear answer</button>}{changed && <button type="button" className="muse-button" onClick={() => finish(outcome)}>Save note</button>}</div>
  </div></GlassPopover>;
}
