import type { ReactNode } from "react";

/** A header's numbers at a glance (Rituals' week score style): big editorial figures, small labels, thin dividers. */
export function MindspaceGlance({ label, items }: { label: string; items: { value: ReactNode; label: string }[] }) {
  return <dl className="muse-ms-glance" aria-label={label}>{items.map((item) => <div key={item.label}><dt>{item.label}</dt><dd className="type-numeric">{item.value}</dd></div>)}</dl>;
}
