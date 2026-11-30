"use client";
import { EntryCarousel } from "@/components/design/EntryCarousel";
import { MuseHeading } from "@/components/design/MuseHeading";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseOverflowMenu } from "@/components/MuseOverflowMenu";
import { formatMoney } from "@/lib/money";
import { board, type BoardRow } from "@/lib/recurring-board";
import { useMoney } from "../MoneyStore";
import type { MoneyOpen } from "../MoneyEditors";
import { RowMark, shortDay } from "./RecurringBoard";
import { useQuickSave } from "./RecurringRow";

/** "Would I sign up for this again today?" A view of the subscriptions above: the answer is kept on the record itself. */
export function SubscriptionAudit({ today, onOpen }: { today: string; onOpen: MoneyOpen }) {
  const { state } = useMoney(), subs = board(state, today).filter((r) => r.kind === "subscription"), live = subs.filter((r) => r.item.status !== "cancelled" && r.group !== "Ended"), gone = subs.filter((r) => r.item.status === "cancelled");
  const rank = (r: BoardRow) => r.item.audit === "keep" ? 2 : r.item.audit === "later" ? 0 : 1, cards = [...live].sort((a, b) => rank(a) - rank(b) || (b.annualCents ?? -1) - (a.annualCents ?? -1) || a.item.name.localeCompare(b.item.name));
  const active = live.filter((r) => r.item.status === "active"), yearly = active.reduce((n, r) => n + (r.annualCents ?? 0), 0), freed = gone.reduce((n, r) => n + (r.annualCents ?? 0), 0), unknown = active.filter((r) => r.annualCents === null).length;
  return <section className="muse-money-panel muse-rec-audit"><MuseHeading icon="lightbulb" tone={4} title="Subscription audit" description="Would I sign up for this again today?" aside={active.length > 0 && <span className="muse-rec-audit-total"><strong>{formatMoney(yearly)}</strong> a year{unknown > 0 && ` · ${unknown} unknown`}</span>} />
    {cards.length ? <EntryCarousel items={cards} label="Subscriptions to review" minWidth={186} itemKey={(r) => r.item.id} describe={(r) => r.item.name} render={(r) => <AuditCard row={r} today={today} onOpen={onOpen} />} />
      : <p className="card-description muse-rec-audit-empty">Nothing is marked as a subscription yet. Choose Subscription in a payment’s Type and it shows up here with its yearly cost.</p>}
    <p className="small-label muse-rec-audit-foot">{gone.length > 0 && <>{gone.length} recorded as canceled{freed > 0 && <>, {formatMoney(freed)} a year you no longer pay</>}. </>}Recording a cancellation here doesn’t cancel it with the provider.</p>
  </section>;
}
function AuditCard({ row, today, onOpen }: { row: BoardRow; today: string; onOpen: MoneyOpen }) {
  const { item } = row, { save, problem } = useQuickSave(item, today), est = row.estimated ? "≈ " : "";
  const answer = (audit: "keep" | "later") => save(item.audit === audit ? { audit: undefined, auditedOn: undefined } : { audit, auditedOn: today });
  return <article className="muse-rec-audit-card" data-answer={item.audit} aria-label={item.name}>
    <header><RowMark item={item} /><button type="button" title={item.name} onClick={(e) => onOpen({ kind: "recurring", initial: item, anchor: e.currentTarget })}>{item.name}</button><MuseOverflowMenu label={item.name} actions={[
      { id: "edit", label: "Edit details", onSelect: () => onOpen({ kind: "recurring", initial: item, anchor: document.activeElement as HTMLElement }) },
      ...(item.manageAt && /^https?:\/\//i.test(item.manageAt) ? [{ id: "manage", label: "Manage with the provider ↗", href: item.manageAt }] : []),
      item.status === "paused" ? { id: "resume", label: "Resume", onSelect: () => save({ status: "active" }) } : { id: "pause", label: "Pause", onSelect: () => save({ status: "paused" }) },
      { id: "cancel", label: "Record as canceled", destructive: true, onSelect: () => save({ status: "cancelled", cancelledDate: today }) },
    ]} /></header>
    <p className="muse-rec-audit-cost"><strong>{row.annualCents === null ? "Amount not set" : `${est}${formatMoney(row.annualCents)}`}</strong>{row.annualCents !== null && <span>a year</span>}<small>{row.monthlyCents !== null && `${est}${formatMoney(row.monthlyCents)}/mo`}{item.status === "paused" && " · paused"}</small></p>
    <div className="muse-rec-audit-answers" role="group" aria-label={`Would you sign up for ${item.name} again?`}>{([["keep", "Keep"], ["later", "Review later"]] as const).map(([id, label]) => <button key={id} type="button" className="choice-button" aria-pressed={item.audit === id} title={item.audit === id && item.auditedOn ? `Answered ${shortDay(item.auditedOn)}` : undefined} onClick={() => answer(id)}>{item.audit === id && <MuseIcon name="check" size={12} />}{label}</button>)}</div>
    {problem && <p className="field-error" role="alert">{problem}</p>}
  </article>;
}
