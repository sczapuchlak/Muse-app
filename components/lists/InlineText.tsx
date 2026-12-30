"use client";
import { useState, type KeyboardEvent } from "react";

/** Click to edit; Enter or blur saves; Escape cancels. */
export function InlineText({ value, onSave, label, max, className, placeholder, editing, onDone }: { value: string; onSave: (v: string) => unknown; label: string; max: number; className?: string; placeholder?: string; /** Open straight into editing (e.g. "Add a description" from a menu). */ editing?: boolean; onDone?: () => void }) {
  const [draft, setDraft] = useState<string | null>(editing ? value : null);
  const [wasEditing, setWasEditing] = useState(editing);
  if (editing !== wasEditing) { setWasEditing(editing); if (editing && draft === null) setDraft(value); }
  const commit = () => { if (draft === null) return; const v = draft.trim(); setDraft(null); onDone?.(); if (v !== value && (v || placeholder)) void onSave(v); };
  if (draft === null) return <button type="button" className={`muse-inline-text ${className ?? ""}`} data-empty={!value || undefined} onClick={() => setDraft(value)} aria-label={`${label}: ${value || "empty"}. Edit`}>{value || placeholder}</button>;
  return <input className={`muse-inline-input ${className ?? ""}`} autoFocus value={draft} maxLength={max} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
    onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(null); onDone?.(); } }} />;
}

