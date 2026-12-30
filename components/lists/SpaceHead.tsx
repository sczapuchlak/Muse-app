"use client";
import type { ReactNode } from "react";
import { MuseIcon, type MuseIconName } from "../MuseIcon";
import type { PageView } from "@/lib/lists/model";

/**
 * The compact header every space, page and folder shares: its own picture, scene or colour behind an icon tile, the
 * name and one line about it. Everything else lives in `actions` (one ⋯ button).
 */
export function SpaceHead({ art, icon, title, description, chips, progress, actions, children, className = "" }: { art?: ReactNode; icon?: ReactNode; title: ReactNode; description?: ReactNode; chips?: ReactNode; progress?: { done: number; total: number; pct: number } | null; actions?: ReactNode; children?: ReactNode; className?: string }) {
  return <div className={`muse-space-head muse-ring ${className}`.trim()} data-art={art ? "" : undefined}>
    {art && <div className="muse-space-head-art" aria-hidden="true">{art}</div>}
    {icon}
    <div className="muse-space-head-text">{title}{description}{(chips || (progress && progress.total > 0)) && <p className="muse-space-chips">{chips}{progress && progress.total > 0 && <span className="type-numeric">{progress.done} of {progress.total} done</span>}</p>}</div>
    {actions && <div className="muse-space-head-actions">{actions}</div>}
    {progress && progress.total > 0 && <div className="muse-space-head-progress" role="progressbar" aria-valuenow={Math.round(progress.pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Space progress"><span style={{ width: `${progress.pct}%` }} /></div>}
    {children}
  </div>;
}

const views: { id: PageView; label: string; icon: MuseIconName }[] = [{ id: "grid", label: "Grid", icon: "grid" }, { id: "list", label: "List", icon: "rows" }, { id: "compact", label: "Compact", icon: "dense" }];
/** Grid, List or Compact: one small switch for the library, folders and pages. `children` adds a button on its end. */
export function ViewSwitch({ value, onChange, label, children }: { value: PageView; onChange: (v: PageView) => void; label: string; children?: ReactNode }) {
  return <div className="muse-view-switch" role="group" aria-label={label}>
    {views.map((v) => <button key={v.id} type="button" title={v.label} aria-label={v.label} aria-pressed={value === v.id} onClick={() => onChange(v.id)}><MuseIcon name={v.icon} size={17} /></button>)}{children}
  </div>;
}
