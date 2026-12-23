"use client";
import { useState } from "react";
import { MuseIcon } from "../MuseIcon";
import { formatMoney, type Paycheck } from "@/lib/money";
import { expectedOccurrences, fundingActions, namesMatch, occurrenceStatus, paycheckFor, planRows, type PlanRow } from "@/lib/money-reconcile";
import { linkable } from "@/lib/recurring-board";
import { occurrenceRecord } from "@/lib/money-reconcile";
import { shortDate } from "@/lib/display-date";
import { useMoney } from "./MoneyStore";
import { MoneyAllocationRow } from "./MoneyAllocationRow";
import type { MoneyOpen } from "./MoneyEditors";
import "./recurring/RecurringBoard.css";
import "./PlanFromPaycheck.css";

const list = (parts: (string | false)[]) => parts.filter(Boolean).join(" · ");
/** A recorded purchase that reads like this bill: the name fits, and the amount does (a varying bill gets some room). */
export function looksRecorded(state: Parameters<typeof linkable>[0], row: PlanRow) {
  const o = row.occurrence; if (!o || o.payments.length || row.expectedCents === undefined) return undefined;
  return linkable(state, o).find((t) => !t.allocationId && namesMatch(t.merchant, o.name) && Math.abs(t.amountCents - row.expectedCents!) <= row.expectedCents! * (row.estimated ? 0.3 : 0.02));
}

/** Plan from this paycheck: what the person planned, and what Recurring expects in these dates, in one list. */
export function PlanFromPaycheck({ paycheck, today, onOpen, onRecurring }: { paycheck: Paycheck; today: string; onOpen: MoneyOpen; onRecurring: () => void }) {
  const { state, dispatch } = useMoney(), { rows, leftOut, standIns } = planRows(state, paycheck), ids = () => ({ bill: crypto.randomUUID(), allocation: crypto.randomUUID() });
  // Due dates first, in order, then everything else as it was planned.
  const ordered = [...rows].sort((a, b) => Number(!a.occurrence) - Number(!b.occurrence) || (a.occurrence && b.occurrence ? a.occurrence.dueDate.localeCompare(b.occurrence.dueDate) || a.name.localeCompare(b.name) : 0));
  const due = expectedOccurrences(state, paycheck.periodStart, paycheck.periodEnd).filter((o) => paycheckFor(state, o.dueDate)?.id === paycheck.id), count = (s: string) => due.filter((o) => occurrenceStatus(o, today) === s).length;
  const statuses = list([`${due.length} expected`, count("upcoming") + count("due") > 0 && `${count("upcoming") + count("due")} upcoming`, count("partial") > 0 && `${count("partial")} partly paid`, count("paid") > 0 && `${count("paid")} paid`, count("overdue") > 0 && `${count("overdue")} overdue`]);
  const found = rows.flatMap((row) => { const tx = looksRecorded(state, row); return tx ? [{ row, tx }] : []; }).filter((x, i, all) => all.findIndex((y) => y.tx.id === x.tx.id) === i);
  const linkAll = () => { for (const { row, tx } of found) { const record = occurrenceRecord(row.occurrence!, state); if (!row.occurrence!.billId) dispatch({ type: "save", collection: "bills", record }); dispatch({ type: "save", collection: "transactions", record: { ...tx, billId: record.id } }); } };
  return <div className="muse-plan">
    <p className="muse-plan-strip"><strong>Bills in this paycheck</strong><span>{due.length ? statuses : "None expected in these dates"}</span><button type="button" className="text-button" onClick={onRecurring}>View in Recurring →</button></p>
    {standIns.length > 0 && <div className="muse-plan-ask" role="status"><p><strong>Already in your plan?</strong> {standIns.length === 1 ? "This row looks like a recurring payment, so it wasn’t added twice." : "These rows look like recurring payments, so they weren’t added twice."}</p><ul>{standIns.slice(0, 4).map((s) => <li key={s.occurrence.key}><span>“{s.row.name}” {formatMoney(s.row.plannedCents)} <small>and {s.occurrence.name}{s.expectedCents !== undefined && `, ${formatMoney(s.expectedCents)}`}, due {shortDate(s.occurrence.dueDate)}</small></span><button type="button" className="text-button" onClick={() => { const record = occurrenceRecord(s.occurrence, state); if (!s.occurrence.billId) dispatch({ type: "save", collection: "bills", record }); dispatch({ type: "save", collection: "allocations", record: { ...s.row, billId: record.id, dueDate: s.row.dueDate ?? s.occurrence.dueDate } }); }}>Same, link them</button><button type="button" className="text-button" onClick={() => { for (const a of fundingActions(state, s.occurrence, paycheck.id, s.expectedCents ?? 0, ids())) dispatch(a); }}>Different, plan both</button></li>)}</ul>{standIns.length > 4 && <small>and {standIns.length - 4} more after these</small>}</div>}
    {found.length > 0 && <p className="muse-plan-strip" data-found><span>{found.length === 1 ? <>“{found[0].tx.merchant}” {formatMoney(found[0].tx.amountCents)} on {shortDate(found[0].tx.date)} looks like the payment for {found[0].row.name}.</> : <>{found.length} recorded purchases look like payments for {found.slice(0, 3).map((f) => f.row.name).join(", ")}{found.length > 3 && ` and ${found.length - 3} more`}.</>}</span><button type="button" className="text-button" onClick={linkAll}>{found.length === 1 ? "Link it" : "Link all"}</button></p>}
    {ordered.length > 0 && <PlanTable key={paycheck.id} rows={ordered} today={today} onOpen={onOpen} />}
    <div className="muse-plan-foot"><button className="muse-button button-ghost" type="button" onClick={(e) => onOpen({ kind: "allocation", anchor: e.currentTarget })}>+ Plan from this paycheck</button><button className="muse-button button-ghost" type="button" onClick={(e) => onOpen({ kind: "bill", anchor: e.currentTarget })}>+ Bill</button>
      {leftOut.length > 0 && <span className="muse-plan-left">Left out: {leftOut.map((row) => <button key={row.id} type="button" className="text-button" title="Put it back in this paycheck" onClick={() => dispatch({ type: "remove", collection: "allocations", id: row.id })}>+ {row.name}</button>)}</span>}</div>
  </div>;
}

/** The paycheck's plan as one table, styled like Recurring's: a column header, one full-width row per bill, 10 to a page. */
const PLAN_PAGE = 10;
function PlanTable({ rows, today, onOpen }: { rows: PlanRow[]; today: string; onOpen: MoneyOpen }) {
  const [page, setPage] = useState(0), pages = Math.max(1, Math.ceil(rows.length / PLAN_PAGE)), p = Math.min(page, pages - 1), shown = rows.slice(p * PLAN_PAGE, p * PLAN_PAGE + PLAN_PAGE);
  return <div className="muse-plan-table" role="region" aria-roledescription={pages > 1 ? "carousel" : undefined} aria-label="Planned from this paycheck">
    {pages > 1 && <div className="muse-entry-carousel-bar"><span className="muse-entry-carousel-where"><small>{p * PLAN_PAGE + 1}–{p * PLAN_PAGE + shown.length} of {rows.length}</small></span><span className="muse-entry-carousel-arrows"><button type="button" aria-label="Previous bills" disabled={p === 0} onClick={() => setPage(p - 1)}><MuseIcon name="chevron" size={14} /></button><button type="button" aria-label="Next bills" disabled={p === pages - 1} onClick={() => setPage(p + 1)}><MuseIcon name="chevron" size={14} /></button></span></div>}
    <div className="muse-plan-columns" aria-hidden="true"><span>Name</span><span>Category</span><span>Due</span><span>Status</span><span data-num>Planned</span><span data-num>Actual</span><span data-num>Vs plan</span><span /></div>
    <ul className="muse-plan-rows">{shown.map((row) => <MoneyAllocationRow key={row.id} allocation={row} today={today} onOpen={onOpen} />)}</ul>
  </div>;
}
