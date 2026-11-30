"use client";
import { useId, useRef, useState } from "react";
import { MuseChoiceMenu } from "@/components/MuseChoiceMenu";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseOverflowMenu, type OverflowAction } from "@/components/MuseOverflowMenu";
import { accentStyle } from "@/lib/appearance-values";
import { formatMoney, moneyError } from "@/lib/money";
import { occurrenceRecord, recurringEdits } from "@/lib/money-reconcile";
import { amountText, dueWords, linkable, recentDates, repeatsLabel, type BoardRow, type OccurrenceState } from "@/lib/recurring-board";
import { type RecurringKind, type RecurringPayment } from "@/lib/recurring";
import { useMoney } from "../MoneyStore";
import type { MoneyOpen } from "../MoneyEditors";
import { providers } from "../RecurringEditor";
import { RowMark, shortDay } from "./RecurringBoard";
import { useOccurrence } from "./useOccurrence";

export const stateLabel: Record<OccurrenceState, string> = { paid: "Paid", partial: "Partly paid", overdue: "Overdue", unconfirmed: "Not confirmed", due: "Due today", upcoming: "Upcoming", paused: "Paused", ended: "Ended" };
const stateIcon: Partial<Record<OccurrenceState, "check" | "timer" | "pause" | "info">> = { paid: "check", upcoming: "timer", due: "timer", partial: "timer", overdue: "info", unconfirmed: "info", paused: "pause" };
const kindLabel: Record<RecurringKind, string> = { bill: "Bill", subscription: "Subscription", other: "Other" };

/** Saves one change to the payment through the same validation as the full editor. */
export function useQuickSave(item: RecurringPayment, today: string) {
  const { state, dispatch, status } = useMoney(), [problem, setProblem] = useState("");
  const save = (changes: Partial<RecurringPayment>) => {
    if (!status.loaded || status.error) return;
    const action = { type: "save" as const, collection: "recurring" as const, record: { ...item, ...changes } }, message = moneyError(state, action);
    setProblem(message ?? ""); if (!message) for (const edit of recurringEdits(state, action.record, today)) dispatch(edit);
  };
  return { save, problem };
}

export function RecurringRow({ row, today, onOpen }: { row: BoardRow; today: string; onOpen: MoneyOpen }) {
  const { item, date, occurrence } = row, { state } = useMoney(), id = useId(), [open, setOpen] = useState(false), { save, problem } = useQuickSave(item, today), name = useRef<HTMLButtonElement>(null);
  const { setPaid, covered, spark } = useOccurrence(item, date ?? item.nextChargeDate);
  const edit = () => { if (name.current) onOpen({ kind: "recurring", initial: item, anchor: name.current }); };
  // This date's own amount, when one was saved for it; otherwise the schedule's.
  const own = occurrence?.billId && occurrence.amountCents && (occurrence.amountCents !== item.amountCents || row.state === "paid") ? occurrence.amountCents : undefined;
  const actionable = !!date && row.state !== "paid";
  const actions: OverflowAction[] = [
    ...(actionable ? [{ id: "paid", label: `Mark ${shortDay(date!)} paid`, onSelect: () => setPaid(true) }] : []),
    ...(date && row.state === "paid" && !covered ? [{ id: "undo", label: `Undo paid for ${shortDay(date)}`, onSelect: () => setPaid(false) }] : []),
    { id: "details", label: open ? "Hide details" : "View details", onSelect: () => setOpen(!open) },
    { id: "edit", label: "Edit recurring payment", onSelect: edit },
    ...(occurrence && date ? [{ id: "date", label: `Change only ${shortDay(date)}`, onSelect: () => { if (name.current) onOpen({ kind: "bill", initial: occurrenceRecord(occurrence, state), anchor: name.current }); } }] : []),
    ...(item.manageAt && /^https?:\/\//i.test(item.manageAt) ? [{ id: "manage", label: "Manage with the provider ↗", href: item.manageAt }] : []),
    ...(item.status === "active" ? [{ id: "pause", label: "Pause", onSelect: () => save({ status: "paused" }) }] : [{ id: "resume", label: item.status === "paused" ? "Resume" : "Make active again", onSelect: () => save({ status: "active", cancelledDate: undefined }) }]),
    ...(item.status !== "cancelled" ? [{ id: "cancel", label: "Record as canceled", destructive: true, onSelect: () => save({ status: "cancelled", cancelledDate: today }) }] : []),
  ];
  return <li className="muse-rec-row" data-state={row.state} data-open={open || undefined}>
    <div className="muse-rec-line">
      <button type="button" className="muse-rec-expand" aria-expanded={open} aria-controls={id} aria-label={`${open ? "Hide" : "Show"} details for ${item.name}`} onClick={() => setOpen(!open)}><RowMark item={item} /></button>
      <span className="muse-rec-name"><button ref={name} type="button" title={item.name} onClick={() => setOpen(!open)}>{item.name}</button>{item.autopay && <i className="muse-rec-chip" data-kind="autopay" title="Set up to pay itself. Not proof it was paid.">Autopay</i>}</span>
      <span className="muse-rec-type" data-kind={row.kind ?? "none"}><MuseChoiceMenu variant="chip" icon="chevron" label={`Type for ${item.name}`} valueLabel={row.kind ? kindLabel[row.kind] : "Set type"} options={(["bill", "subscription", "other"] as const).map((k) => ({ id: k, label: kindLabel[k] }))} selectedIds={row.kind ? [row.kind] : []} onSelect={(k) => { if (k !== item.kind) save({ kind: k as RecurringKind }); }} /></span>
      <span className="muse-rec-due">{date ? <><time dateTime={date}>{shortDay(date)}</time><small> · {shortDay(date, { weekday: "short" })}</small></> : <small>{row.state === "paused" ? "Paused" : item.cancelledDate ? `Canceled ${shortDay(item.cancelledDate)}` : "No more dates"}</small>}</span>
      <span className="muse-rec-repeats">{repeatsLabel(item.recurrence)}</span>
      <strong className="muse-rec-amount" data-unset={item.amountCents === undefined && !own || undefined} title={row.estimated && !own ? "Varies: an estimate" : undefined}>{amountText(own ?? item.amountCents, row.estimated && !own)}</strong>
      <span className="muse-rec-monthly">{row.monthlyCents === null ? "—" : <>{row.estimated ? "≈ " : ""}{formatMoney(row.monthlyCents)}{!(item.recurrence.unit === "month" && item.recurrence.interval === 1) && <small>/mo</small>}</>}</span>
      <span className="muse-rec-status"><span className="muse-rec-state" data-state={row.state} title={date ? `${dueWords(row.state, date, today)} (${shortDay(date)})` : undefined}>{stateIcon[row.state] && <MuseIcon name={stateIcon[row.state]!} size={13} />}{stateLabel[row.state]}</span>
        {actionable && (row.group === "Due soon" || row.state === "partial") ? <button type="button" className="muse-rec-check muse-feedback-anchor" title={`Mark ${shortDay(date!)} paid`} aria-label={`Mark ${item.name} paid for ${shortDay(date!)}`} onClick={() => setPaid(true)}><MuseIcon name="check" size={14} />{spark}</button>
          : row.settled && row.state !== "paid" ? <small className="muse-rec-settled" title={`${shortDay(row.settled)} is paid`}><MuseIcon name="check" size={11} />{shortDay(row.settled)}</small> : null}</span>
      <MuseOverflowMenu label={item.name} actions={actions} />
    </div>
    {problem && <p className="field-error muse-recurring-problem" role="alert">{problem}</p>}
    {open && <RecurringDetails id={id} row={row} today={today} onOpen={onOpen} onEdit={edit} save={save} />}
  </li>;
}

/** Everything else about one payment, in place: its quick menus, its recent dates and what paid them. */
function RecurringDetails({ id, row, today, onOpen, onEdit, save }: { id: string; row: BoardRow; today: string; onOpen: MoneyOpen; onEdit: () => void; save: (changes: Partial<RecurringPayment>) => void }) {
  const { item, date } = row, { state } = useMoney(), category = state.categories.find((c) => c.id === item.categoryId), focus = useOccurrence(item, date ?? item.nextChargeDate), recent = recentDates(state, item, today);
  const method = item.cardId ? state.cards.find((c) => c.id === item.cardId)?.name : state.paymentMethods.find((m) => m.id === item.paymentMethodId)?.name, methodId = item.cardId ? `card:${item.cardId}` : item.paymentMethodId ? `method:${item.paymentMethodId}` : "";
  const dot = (accent?: string) => <i className={`muse-money-color-dot${accent ? "" : " muse-recurring-dot-none"}`} data-money-accent={accent} style={accent ? accentStyle(accent as never) : undefined} />;
  const categories = [{ id: "", label: "Unassigned", leading: dot() }, ...state.categories.filter((c) => !c.archived || c.id === item.categoryId).map((c) => ({ id: c.id, label: c.name, leading: dot(c.accent) }))];
  const sources = [...new Set([...providers, ...state.recurring.map((r) => r.billingSource).filter(Boolean)])];
  const choices = date ? linkable(state, focus.occurrence) : [], linked = focus.occurrence.payments.filter((p) => p.kind === "transaction" && p.how === "bill");
  return <div className="muse-rec-details" id={id}>
    <dl className="muse-rec-facts">
      <div className="muse-rec-facts-narrow"><dt>Repeats</dt><dd>{repeatsLabel(item.recurrence)}</dd></div>
      <div className="muse-rec-facts-narrow"><dt>Monthly equivalent</dt><dd>{row.monthlyCents === null ? "Amount not set" : `≈ ${formatMoney(row.monthlyCents)}`}</dd></div>
      <div><dt>Category</dt><dd><MuseChoiceMenu variant="chip" icon="chevron" label={`Category for ${item.name}`} valueLabel={category?.name ?? "Unassigned"} options={categories} selectedIds={[item.categoryId ?? ""]} searchable={categories.length > 8} onSelect={(v) => { if (v !== (item.categoryId ?? "")) save({ categoryId: v || undefined }); }} /></dd></div>
      <div><dt>Billed through</dt><dd><MuseChoiceMenu variant="chip" icon="chevron" label={`Billed through for ${item.name}`} valueLabel={item.billingSource || "Not specified"} options={[...sources.map((label) => ({ id: label, label })), { id: "__other", label: "Other… (type your own)" }]} selectedIds={[item.billingSource]} searchable={sources.length > 7} onSelect={(v) => { if (v === "__other") onEdit(); else if (v !== item.billingSource) save({ billingSource: v }); }} /></dd></div>
      <div><dt>Paid with</dt><dd><MuseChoiceMenu variant="chip" icon="chevron" label={`Paid with for ${item.name}`} valueLabel={method ?? "Not specified"} options={[{ id: "", label: "Not specified" }, ...state.cards.map((c) => ({ id: `card:${c.id}`, label: c.name })), ...state.paymentMethods.map((m) => ({ id: `method:${m.id}`, label: m.name }))]} selectedIds={[methodId]} onSelect={(v) => { if (v !== methodId) save({ cardId: v.startsWith("card:") ? v.slice(5) : undefined, paymentMethodId: v.startsWith("method:") ? v.slice(7) : undefined }); }} /></dd></div>
      <div><dt>Autopay</dt><dd><button type="button" className="choice-button" aria-pressed={!!item.autopay} onClick={() => save({ autopay: item.autopay ? undefined : true })}>{item.autopay ? "On" : "Off"}</button></dd></div>
      <div><dt>Per year</dt><dd>{row.annualCents === null ? "Amount not set" : `${row.estimated ? "≈ " : ""}${formatMoney(row.annualCents)}`}</dd></div>
    </dl>
    <div className="muse-rec-history"><p className="small-label">Recent dates{recent.length ? " · tap to mark paid or undo" : ""}</p>{recent.length ? <ul>{recent.map((r) => <HistoryDate key={r.date} item={item} date={r.date} state={r.state} />)}</ul> : <p className="card-description">The first date is {shortDay(item.nextChargeDate)}.</p>}
      {date && <div className="muse-rec-links"><p className="small-label">Payment for {shortDay(date)}</p>{linked.map((p) => <span key={p.id} className="muse-rec-linked"><span>{p.name} · {shortDay(p.date)} · {formatMoney(p.amountCents)}</span><button type="button" className="text-button" onClick={() => focus.unlink(p.id)}>Unlink</button></span>)}{choices.length > 0 ? <MuseChoiceMenu variant="chip" icon="chevron" label={`Link a recorded transaction to ${item.name}`} valueLabel="Link a recorded transaction" options={choices.map((t) => ({ id: t.id, label: `${t.merchant} · ${formatMoney(t.amountCents)} · ${shortDay(t.date)}` }))} selectedIds={[]} onSelect={focus.link} /> : !linked.length && <p className="card-description">No recorded transactions near this date to link.</p>}</div>}</div>
    {item.note && <p className="muse-rec-note">{item.note}</p>}
    <div className="muse-rec-detail-actions"><button type="button" className="muse-button" onClick={onEdit}><MuseIcon name="edit" size={14} />Edit</button>{item.manageAt && /^https?:\/\//i.test(item.manageAt) && <a className="muse-button button-ghost" href={item.manageAt} target="_blank" rel="noreferrer">Manage ↗</a>}{item.status === "active" ? <button type="button" className="muse-button button-ghost" onClick={() => save({ status: "paused" })}>Pause</button> : <button type="button" className="muse-button button-ghost" onClick={() => save({ status: "active", cancelledDate: undefined })}>Resume</button>}{focus.occurrence.billId && date && <button type="button" className="muse-button button-ghost" onClick={(e) => onOpen({ kind: "bill", initial: occurrenceRecord(focus.occurrence, state), anchor: e.currentTarget })}>Change only {shortDay(date)}</button>}</div>
  </div>;
}
function HistoryDate({ item, date, state }: { item: RecurringPayment; date: string; state: OccurrenceState }) {
  const { setPaid, covered } = useOccurrence(item, date), paid = state === "paid";
  return <li><button type="button" className="muse-rec-state" data-state={state} aria-pressed={paid} disabled={covered} aria-label={`${shortDay(date, { month: "short", day: "numeric", year: "numeric" })}: ${stateLabel[state]}${covered ? ", covered by recorded payments" : ""}`} onClick={() => setPaid(!paid)}><MuseIcon name={paid ? "check" : "timer"} size={12} />{shortDay(date)}</button></li>;
}
