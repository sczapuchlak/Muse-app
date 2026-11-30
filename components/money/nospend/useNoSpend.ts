"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { defaultNoSpendSettings, type NoSpendDay, type NoSpendDays, type NoSpendOutcome, type NoSpendSettings } from "@/lib/no-spend";
import { noSpendUnavailable, readNoSpendDays, readNoSpendSettings, saveNoSpendDay, saveNoSpendSettings } from "@/lib/no-spend-store";

const reason = (e: unknown) => (e as { message?: string })?.message ? "That didn’t save. Check your connection and try again." : "That didn’t save.";
const without = (days: NoSpendDays, date: string) => Object.fromEntries(Object.entries(days).filter(([d]) => d !== date));

/**
 * The challenge's own records. Answers show at once and save in order; one that can't be saved goes back to what it was
 * and says so. Nothing here reads or writes a transaction.
 */
export function useNoSpend(timeZone: string) {
  const client = useMemo(() => createMuseBrowserClient(), []);
  const [phase, setPhase] = useState<"loading" | "ready" | "unavailable" | "error">("loading"), [days, setDays] = useState<NoSpendDays>({}), [settings, setSettings] = useState<NoSpendSettings>(defaultNoSpendSettings), [error, setError] = useState(""), [attempt, setAttempt] = useState(0);
  const queue = useRef<Promise<void>>(Promise.resolve()), busy = useRef(0);
  useEffect(() => {
    let live = true;
    const read = () => {
      if (busy.current) return; // what is on screen is newer than the server until the queue empties
      Promise.all([readNoSpendDays(client), readNoSpendSettings(client)]).then(([d, s]) => {
        if (!live || busy.current) return;
        setDays(d); setSettings(s); setPhase("ready");
      }).catch((e) => { if (live) setPhase((old) => old === "ready" ? old : noSpendUnavailable(e) ? "unavailable" : "error"); });
    };
    read();
    window.addEventListener("focus", read);
    return () => { live = false; window.removeEventListener("focus", read); };
  }, [client, attempt]);

  function enqueue(run: () => Promise<unknown>, undo: () => void) {
    busy.current += 1; setError("");
    queue.current = queue.current.then(async () => { try { await run(); } catch (e) { undo(); setError(reason(e)); } finally { busy.current -= 1; } });
    return queue.current;
  }
  /** Sets one day's answer and note. An empty answer with no note removes the row. */
  function saveDay(next: NoSpendDay) {
    const before = days[next.date], note = next.note?.trim() || null, day = { ...next, note };
    setDays((old) => day.outcome || day.note ? { ...old, [day.date]: day } : without(old, day.date));
    return enqueue(() => saveNoSpendDay(client, day, timeZone), () => setDays((old) => before ? { ...old, [day.date]: before } : without(old, day.date)));
  }
  const mark = (date: string, outcome: NoSpendOutcome | null) => saveDay({ date, outcome, note: days[date]?.note ?? null });
  function saveSettings(next: NoSpendSettings) {
    const before = settings;
    setSettings(next);
    return enqueue(() => saveNoSpendSettings(client, next), () => setSettings(before));
  }
  return { phase, days, settings, error, saveDay, mark, saveSettings, retry: () => { setPhase("loading"); setAttempt((n) => n + 1); } };
}
export type NoSpend = ReturnType<typeof useNoSpend>;
