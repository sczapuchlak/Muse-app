"use client";
import { useSyncExternalStore } from "react";
import type { PageView } from "@/lib/lists/model";

/** How the Spaces library shows (Grid, List or Compact), remembered on this device. */
const KEY = "muse-spaces-view", listeners = new Set<() => void>();
const read = (): PageView => { try { const v = localStorage.getItem(KEY); return v === "list" || v === "compact" ? v : "grid"; } catch { return "grid"; } };
export const setLibraryView = (v: PageView) => { try { localStorage.setItem(KEY, v); } catch { /* private window: it still changes for now */ } listeners.forEach((l) => l()); };
export const useLibraryView = () => useSyncExternalStore((l) => { listeners.add(l); window.addEventListener("storage", l); return () => { listeners.delete(l); window.removeEventListener("storage", l); }; }, read, () => "grid" as PageView);
