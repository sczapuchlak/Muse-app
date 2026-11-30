"use client";
import { moneyError } from "@/lib/money";
import { occurrenceFor, occurrenceRecord } from "@/lib/money-reconcile";
import type { RecurringPayment } from "@/lib/recurring";
import { useMuseSpark } from "@/components/MuseSpark";
import { useMoney } from "../MoneyStore";

/** One due date of one payment. Marking it paid saves only that date (the same record Bills uses): never the series,
 *  never a transaction, never a card balance. */
export function useOccurrence(item: RecurringPayment, date: string) {
  const { state, dispatch, status } = useMoney(), { trigger, spark } = useMuseSpark(), occurrence = occurrenceFor(state, item, date), ready = status.loaded && !status.error;
  /** Recorded payments already cover it: there is nothing to undo here. */
  const covered = occurrence.amountCents > 0 && occurrence.paidCents >= occurrence.amountCents && !occurrence.confirmed;
  const setPaid = (paid: boolean) => {
    if (!ready) return;
    const action = { type: "save" as const, collection: "bills" as const, record: { ...occurrenceRecord(occurrence, state), paid } };
    if (moneyError(state, action)) return;
    dispatch(action); if (paid) trigger();
  };
  /** A recorded transaction pays this date: it is linked, not copied. */
  const link = (transactionId: string) => {
    const tx = state.transactions.find((t) => t.id === transactionId); if (!tx || !ready) return;
    const record = occurrenceRecord(occurrence, state);
    if (!occurrence.billId) dispatch({ type: "save", collection: "bills", record });
    dispatch({ type: "save", collection: "transactions", record: { ...tx, billId: record.id } });
  };
  const unlink = (transactionId: string) => { const tx = state.transactions.find((t) => t.id === transactionId); if (tx && ready) dispatch({ type: "save", collection: "transactions", record: { ...tx, billId: undefined } }); };
  return { occurrence, covered, setPaid, link, unlink, spark, ready };
}
