"use client";
import { useMemo } from "react";
import { useWellness } from "../WellnessStore";
import { useMuseSpark } from "../MuseSpark";
import { sampleMovementTypes } from "@/lib/sample-taxonomies";
import { movementNameError, normalizeMovementName } from "@/lib/selections";
import { isRestName } from "@/lib/wellness-week";
import type { DailyMovement, MovementType } from "@/lib/models";
import type { MovementCategory } from "@/lib/progress/movement";
import type { MovementStatus } from "@/lib/movement-status";

const starters = sampleMovementTypes.filter((t) => t.source === "starter");

/**
 * Plan, complete, move and remove workouts on any day, through the one Wellness store (the same records Daily Edit's
 * Movement card edits). Every change reads the latest state, so quick taps never overwrite each other.
 */
export function useMovementWeek() {
  const { store, state, dispatch } = useWellness();
  const { trigger } = useMuseSpark();
  const types = useMemo(() => state.types.length ? state.types : starters, [state.types]);
  const now = () => store.getSnapshot().state;
  const typesNow = () => now().types.length ? now().types : starters;
  const quickNow = () => now().types.length ? now().quickIds : starters.map((t) => t.id);
  const write = (date: string, change: (day: DailyMovement) => DailyMovement, nextTypes: MovementType[] = typesNow(), recent?: string) => {
    const s = now();
    dispatch({ kind: "movement", types: nextTypes, quickIds: quickNow(), recentIds: recent ? [recent, ...s.recentIds.filter((id) => id !== recent)].slice(0, 20) : s.recentIds, day: change(s.movement.find((d) => d.date === date) ?? { date, typeIds: [] }) });
  };
  const setStatus = (date: string, typeId: string, status: MovementStatus) => {
    // A completed record needs its movement type saved first (a brand-new account still has the starter list).
    if (!now().types.length) dispatch({ kind: "movement", types: typesNow(), quickIds: quickNow(), recentIds: [] });
    dispatch({ kind: "movement/status", date, typeId, status, id: crypto.randomUUID() });
    if (status === "completed") store.whenSaved(trigger);
  };
  const plan = (date: string, typeId: string, nextTypes?: MovementType[]) => {
    write(date, (d) => d.typeIds.includes(typeId) ? d : { ...d, typeIds: [...d.typeIds, typeId] }, nextTypes, typeId);
    const name = (nextTypes ?? typesNow()).find((t) => t.id === typeId)?.name ?? "";
    if (isRestName(name) && now().movementOutcomes) setStatus(date, typeId, "rest");
  };
  /** Adds by name: an existing workout is reused (an archived one comes back), a new one is created. */
  const planNamed = (date: string, raw: string, category?: MovementCategory): string => {
    const name = normalizeMovementName(raw); if (!name) return "Name the workout.";
    const list = typesNow(), match = list.find((t) => t.name.toLocaleLowerCase("en-US") === name.toLocaleLowerCase("en-US"));
    if (match) { plan(date, match.id, match.archived ? list.map((t) => t.id === match.id ? { ...t, archived: false } : t) : undefined); return ""; }
    const error = movementNameError(name, list); if (error) return error;
    const id = crypto.randomUUID();
    plan(date, id, [...list, { id, name, source: "custom", archived: false, ...(category && now().goals !== undefined ? { category } : {}) }]);
    return "";
  };
  const remove = (date: string, typeId: string) => {
    if (now().activities.some((a) => a.date === date && a.typeId === typeId)) dispatch({ kind: "movement/complete", date, typeId, complete: false, id: crypto.randomUUID() });
    write(date, (d) => ({ ...d, typeIds: d.typeIds.filter((id) => id !== typeId) }));
  };
  /** Moves a plan to another day; what was completed stays on the day it happened. */
  const move = (from: string, to: string, typeId: string) => {
    if (from === to || now().activities.some((a) => a.date === from && a.typeId === typeId)) return;
    write(from, (d) => ({ ...d, typeIds: d.typeIds.filter((id) => id !== typeId) }));
    plan(to, typeId);
  };
  const addMany = (list: { date: string; typeIds: string[]; rest: string[] }[]) => { for (const d of list) { write(d.date, (day) => ({ ...day, typeIds: [...new Set([...day.typeIds, ...d.typeIds])] })); for (const id of d.rest) if (now().movementOutcomes) setStatus(d.date, id, "rest"); } };
  const removeMany = (list: { date: string; typeIds: string[] }[]) => { for (const d of list) write(d.date, (day) => ({ ...day, typeIds: day.typeIds.filter((id) => !d.typeIds.includes(id) || now().activities.some((a) => a.date === d.date && a.typeId === id)) })); };
  return { types, setStatus, plan, planNamed, remove, move, addMany, removeMany,
    setDuration: (id: string, durationMinutes: number | null) => dispatch({ kind: "activity/duration", id, durationMinutes }),
    setCategory: (id: string, category: MovementCategory) => { if (!now().types.length) dispatch({ kind: "movement", types: typesNow(), quickIds: quickNow(), recentIds: [] }); dispatch({ kind: "type/category", id, category }); } };
}
export type MovementWeek = ReturnType<typeof useMovementWeek>;
