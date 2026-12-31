"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { intentionRange, isIntentionPeriod, landingDay, shiftIntention, type IntentionPeriod, type SubPeriod } from "@/lib/intentions/periods";

/** What Life Atlas hands each period page: the day, how to move it, and whether the saved page itself was asked for. */
export type PeriodPageProps = { date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null; /** "open": show the saved page. "new": start one if there is none. */ entry?: string | null; onEntry: (to: { period: IntentionPeriod; date: string } | null) => void };

/**
 * One period choice for Intentions, Reflections and Your Story: which period, which day, and (inside a quarter or a year)
 * which of its months or quarters is showing. A link's ?period= wins; otherwise the last one used on this device.
 */
export function usePeriod({ storageKey, fallback, date, today, onDate, requestedPeriod }: { storageKey: string; fallback: IntentionPeriod; date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null }) {
  const [period, setPeriodState] = useState<IntentionPeriod>(isIntentionPeriod(requestedPeriod) ? requestedPeriod : fallback), [part, setPart] = useState<SubPeriod | null>(null);
  useEffect(() => { const t = window.setTimeout(() => { try { if (isIntentionPeriod(requestedPeriod)) { setPeriodState(requestedPeriod); localStorage.setItem(storageKey, requestedPeriod); return; } const v = localStorage.getItem(storageKey); if (isIntentionPeriod(v)) setPeriodState(v); } catch { /* defaults */ } }, 0); return () => window.clearTimeout(t); }, [requestedPeriod, storageKey]);
  const anchor = date || today, whole = useMemo(() => anchor ? intentionRange(period, anchor) : null, [period, anchor]);
  // A part only counts while it's inside the period on show, so moving to another quarter always opens on the whole season.
  const within = part && whole && part.start >= whole.start && part.start <= whole.end && (whole.period === "quarter" || whole.period === "year") ? part : null;
  const range = useMemo(() => within ? intentionRange(within.period, within.start) : whole, [within, whole]);
  const setPeriod = useCallback((p: IntentionPeriod) => {
    // From a month inside a quarter, "Month" opens that month rather than the day last looked at.
    if (within) onDate(landingDay(intentionRange(within.period, within.start), today));
    setPart(null); setPeriodState(p); try { localStorage.setItem(storageKey, p); } catch { /* this device */ }
  }, [storageKey, within, onDate, today]);
  const jump = useCallback((d: string) => { setPart(null); onDate(landingDay(intentionRange(period, d), today)); }, [onDate, period, today]);
  const step = (by: number) => jump(shiftIntention(period, anchor, by));
  return { period, setPeriod, whole, range, part: within, setPart, jump, step, anchor };
}
export type PeriodState = ReturnType<typeof usePeriod>;
