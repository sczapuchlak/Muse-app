"use client";
import { useEffect, useRef, useState } from "react";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import type { DebtPlan } from "@/lib/debt-lab";
import { debtLabUnavailable, endDebtPlan, readDebtPlans, readDebtSettings, saveDebtPlan, saveDebtSettings, type DebtSettings } from "@/lib/debt-lab-store";

/**
 * Debt Lab's own records: the order and left-out cards, and saved plans. Changes show at once and save in order; one that
 * can't be saved goes back and says so. Trying things out saves nothing.
 */
export function useDebtLab() {
  // Opened on first use, never while rendering (the page also renders on the server).
  const made = useRef<ReturnType<typeof createMuseBrowserClient> | null>(null), client = () => (made.current ??= createMuseBrowserClient());
  const [phase, setPhase] = useState<"loading" | "ready" | "unavailable" | "error">("loading"), [settings, setSettings] = useState<DebtSettings>({ customOrder: [], excluded: [] }), [plans, setPlans] = useState<DebtPlan[]>([]), [error, setError] = useState(""), [attempt, setAttempt] = useState(0);
  const queue = useRef<Promise<void>>(Promise.resolve()), busy = useRef(0);
  useEffect(() => {
    let live = true;
    const read = () => {
      if (busy.current) return; // what is on screen is newer than the server until the queue empties
      Promise.all([readDebtSettings(client()), readDebtPlans(client())]).then(([s, p]) => {
        if (!live || busy.current) return;
        setSettings(s); setPlans(p); setPhase("ready");
      }).catch((e) => { if (live) setPhase((old) => old === "ready" ? old : debtLabUnavailable(e) ? "unavailable" : "error"); });
    };
    read();
    window.addEventListener("focus", read);
    return () => { live = false; window.removeEventListener("focus", read); };
  }, [attempt]);
  function enqueue(run: () => Promise<unknown>, undo: () => void) {
    busy.current += 1; setError("");
    queue.current = queue.current.then(async () => { try { await run(); } catch { undo(); setError("That didn’t save. Check your connection and try again."); } finally { busy.current -= 1; } });
    return queue.current;
  }
  const changeSettings = (next: DebtSettings) => { const before = settings; setSettings(next); return enqueue(() => saveDebtSettings(client(), next), () => setSettings(before)); };
  /** The new plan becomes the one being followed; the last one ends and is kept. */
  const savePlan = (plan: DebtPlan) => {
    const before = plans;
    setPlans([plan, ...plans.map((p) => p.endedOn ? p : { ...p, endedOn: plan.startedOn > p.startedOn ? plan.startedOn : p.startedOn })]);
    return enqueue(() => saveDebtPlan(client(), plan), () => setPlans(before));
  };
  const endPlan = (plan: DebtPlan, today: string) => { const before = plans, on = today > plan.startedOn ? today : plan.startedOn; setPlans(plans.map((p) => p.id === plan.id ? { ...p, endedOn: on } : p)); return enqueue(() => endDebtPlan(client(), plan.id, on), () => setPlans(before)); };
  return { phase, settings, plans, active: plans.find((p) => !p.endedOn), error, changeSettings, savePlan, endPlan, retry: () => { setPhase("loading"); setAttempt((n) => n + 1); } };
}
export type DebtLabStore = ReturnType<typeof useDebtLab>;
