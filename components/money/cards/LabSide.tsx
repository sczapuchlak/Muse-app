"use client";
import { useState } from "react";
import { MuseHeading } from "@/components/design/MuseHeading";
import { MuseGlyph } from "@/components/design/MuseGlyph";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseOverflowMenu } from "@/components/MuseOverflowMenu";
import { formatMoney, moneyError, parseMoney, type CreditCard } from "@/lib/money";
import { monthlyInterest, monthText, simulate, type Missing, type Progress, type Scenario } from "@/lib/debt-lab";
import { useMoney } from "../MoneyStore";
import { debtStyle, monthsText, type LabView } from "./DebtLab";

const Arrows = ({ page, pages, go, label }: { page: number; pages: number; go: (n: number) => void; label: string }) => pages > 1 ? <span className="muse-entry-carousel-arrows"><button type="button" aria-label={`Previous ${label}`} disabled={page === 0} onClick={() => go(page - 1)}><MuseIcon name="chevron" size={14} /></button><button type="button" aria-label={`Next ${label}`} disabled={page === pages - 1} onClick={() => go(page + 1)}><MuseIcon name="chevron" size={14} /></button></span> : null;
/** Pages of a fixed size; a list that shrinks falls back to its last page. */
function usePages<T>(items: T[], size: number) { const [page, setPage] = useState(0), pages = Math.max(1, Math.ceil(items.length / size)), p = Math.min(page, pages - 1); return { shown: items.slice(p * size, p * size + size), from: p * size, page: p, pages, go: setPage }; }

/** Only what a projection needs and doesn't have, filled in on the spot. */
export function Setup({ missing }: { missing: Missing[] }) {
  const { shown, page, pages, go } = usePages(missing, 3), needs = missing.filter((m) => m.apr).length;
  return <section className="muse-money-panel muse-debt-setup" aria-label="Complete your payoff setup"><MuseHeading icon="checklist" tone={4} title="Complete your payoff setup" description={needs ? `${needs === 1 ? "1 card needs" : `${needs} cards need`} an APR to be included` : "Minimums are estimated until you add them"} aside={<Arrows page={page} pages={pages} go={go} label="cards to complete" />} /><ul style={{ "--n": shown.length } as React.CSSProperties} data-n={shown.length}>{shown.map((m) => <SetupCard key={m.cardId} missing={m} />)}</ul></section>;
}
function SetupCard({ missing }: { missing: Missing }) {
  const { state, dispatch, status } = useMoney(), card = state.cards.find((c) => c.id === missing.cardId), [apr, setApr] = useState(""), [minimum, setMinimum] = useState(""), [error, setError] = useState("");
  if (!card) return null;
  const save = () => {
    const rate = apr.trim() ? Number(apr) : undefined, min = minimum.trim() ? parseMoney(minimum) : undefined;
    if (rate !== undefined && !(Number.isFinite(rate) && rate >= 0) || minimum.trim() && (min === undefined || min < 0)) { setError("Enter a rate like 22.9 and an amount like 35.00."); return; }
    if (rate === undefined && min === undefined) { setError("Enter the missing number."); return; }
    const record: CreditCard = { ...card, ...(rate !== undefined ? { apr: rate } : {}), ...(min !== undefined ? { minimumCents: min } : {}) }, action = { type: "save" as const, collection: "cards" as const, record }, message = moneyError(state, action);
    setError(message ?? ""); if (!message && status.loaded && !status.error) dispatch(action);
  };
  return <li style={debtStyle(state, card.id)}><form onSubmit={(e) => { e.preventDefault(); save(); }}><strong title={card.name}><i className="muse-debt-dot-ink" />{card.name}</strong>{missing.apr && <label>APR %<input type="text" inputMode="decimal" value={apr} onChange={(e) => setApr(e.target.value)} placeholder="e.g. 22.9" /></label>}{missing.minimum && <label>Minimum $<input type="text" inputMode="decimal" value={minimum} onChange={(e) => setMinimum(e.target.value)} placeholder="e.g. 35.00" /></label>}<button type="submit" className="muse-button">Save</button></form>{error && <p className="field-error" role="alert">{error}</p>}</li>;
}

export function PayoffOrder({ view, left, onReorder, onExclude }: { view: LabView; left: CreditCard[]; onReorder: (ids: string[]) => void; onExclude: (id: string, out: boolean) => void }) {
  const { state } = useMoney(), { projection: p, debts, scenario } = view, order = p.order, [editing, setEditing] = useState(false), [dragged, setDragged] = useState<string | null>(null), { shown, from, page, pages, go } = usePages(order, 6);
  const move = (id: string, to: number) => { const i = order.indexOf(id); if (i < 0 || to < 0 || to >= order.length || i === to) return; const next = order.filter((x) => x !== id); next.splice(to, 0, id); onReorder(next); };
  // Priority is where extra money goes first; it isn't always the order balances reach zero.
  const differs = order.some((id, i) => p.cards[id]?.payoffRank != null && p.cards[id].payoffRank !== i + 1);
  return <section className="muse-money-panel muse-debt-order" aria-label="Payoff order"><MuseHeading icon="list" tone={6} title="Payoff order" description={scenario.strategy === "custom" ? "Your order" : "In priority order"} aside={<><Arrows page={page} pages={pages} go={go} label="cards in the payoff order" />{order.length > 1 && <button type="button" className="text-button" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Reorder"}</button>}</>} />
    <ol start={from + 1} style={{ "--rows": Math.min(6, Math.max(4, order.length)) } as React.CSSProperties}>{shown.map((id, n) => { const d = debts.find((x) => x.id === id)!, out = p.cards[id], i = from + n; return <li key={id} style={debtStyle(state, id)} data-dragging={dragged === id || undefined} draggable={editing} onDragStart={() => setDragged(id)} onDragEnd={() => setDragged(null)} onDragOver={(e) => { if (dragged) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (dragged) move(dragged, i); setDragged(null); }}>
      <b className="muse-debt-rank">{i + 1}</b><span className="muse-debt-order-name"><strong title={d.name}>{d.name}</strong><small>{out?.payoffMonth ? `Paid off ${monthText(out.payoffMonth)}` : "No payoff date"}</small></span><span className="muse-debt-order-figures"><strong>{formatMoney(d.balanceCents)}</strong><small>{d.apr}% APR</small></span>
      {editing ? <span className="muse-debt-moves"><button type="button" aria-label={`Move ${d.name} up`} disabled={i === 0} onClick={() => move(id, i - 1)}><MuseIcon name="chevron" size={13} /></button><button type="button" aria-label={`Move ${d.name} down`} disabled={i === order.length - 1} onClick={() => move(id, i + 1)}><MuseIcon name="chevron" size={13} /></button></span> : <MuseOverflowMenu label={d.name} actions={[...(i > 0 ? [{ id: "first", label: "Pay this first", onSelect: () => move(id, 0) }] : []), { id: "out", label: "Leave out of the plan", onSelect: () => onExclude(id, true) }]} />}
    </li>; })}</ol>
    {differs && !editing && <p className="muse-debt-left">Finish dates can come in a different order: minimums clear small cards too.</p>}
    {left.length > 0 ? <p className="muse-debt-left">Left out: {left.map((c) => <button key={c.id} type="button" className="text-button" title={`Put ${c.name} back in the plan`} onClick={() => onExclude(c.id, false)}>+ {c.name}</button>)}</p> : editing && <p className="muse-debt-left">Drag a card or use the arrows. This becomes your Custom order.</p>}
  </section>;
}

function Donut({ parts, children, label }: { parts: { id: string; share: number; style?: React.CSSProperties }[]; children: React.ReactNode; label: string }) {
  const R = 52, C = 2 * Math.PI * R, shown = parts.filter((p) => p.share > 0), arcs = shown.map((p, i) => ({ ...p, len: Math.max(0.5, p.share * C - (shown.length > 1 ? 4 : 0)), at: shown.slice(0, i).reduce((n, q) => n + q.share, 0) * C }));
  return <div className="muse-debt-donut" role="img" aria-label={label}><svg viewBox="0 0 128 128" aria-hidden="true"><circle className="muse-debt-donut-track" cx="64" cy="64" r={R} />{arcs.map((p) => <circle key={p.id} className="muse-debt-donut-arc" cx="64" cy="64" r={R} style={{ ...p.style, strokeDasharray: `${p.len.toFixed(2)} ${C.toFixed(2)}`, strokeDashoffset: (-p.at).toFixed(2) }} />)}</svg><span>{children}</span></div>;
}
/** With a plan: how far it has come. Without one there's no honest starting point, so: what the debt is made of. */
export function AtAGlance({ view, progress }: { view: LabView; progress: Progress | null }) {
  const { state } = useMoney(), { debts, projection } = view, interest = debts.reduce((n, d) => n + monthlyInterest(d.balanceCents, d.apr), 0);
  if (progress) { const up = progress.downCents < 0, pct = progress.percent; return <section className="muse-money-panel muse-debt-glance"><MuseHeading icon="pie" tone={5} title="At a glance" description="Since you saved this plan" /><div><Donut parts={[{ id: "paid", share: (pct ?? 0) / 100 }]} label={pct === null ? "Debt is up since the plan began" : `${Math.round(pct)}% paid off`}>{pct === null ? <><strong>Up</strong><small>{formatMoney(-progress.downCents)}</small></> : <><strong>{Math.round(pct)}%</strong><small>paid off</small></>}</Donut><dl><div><dt>{up ? "more owed" : "paid down"}</dt><dd>{formatMoney(Math.abs(progress.downCents))}</dd></div><div><dt>remaining</dt><dd>{formatMoney(progress.currentCents)}</dd></div><div><dt>when the plan began</dt><dd>{formatMoney(progress.baselineCents)}</dd></div></dl></div></section>; }
  const total = projection.startCents || 1, top = [...debts].sort((a, b) => b.balanceCents - a.balanceCents);
  return <section className="muse-money-panel muse-debt-glance"><MuseHeading icon="pie" tone={5} title="At a glance" description="What the balance is made of" /><div><Donut parts={top.map((d) => ({ id: d.id, share: d.balanceCents / total, style: debtStyle(state, d.id) }))} label={top.map((d) => `${d.name} ${Math.round((d.balanceCents / total) * 100)}%`).join(", ")}><strong>{debts.length}</strong><small>{debts.length === 1 ? "card" : "cards"}</small></Donut><dl><div><dt>total in the plan</dt><dd>{formatMoney(projection.startCents)}</dd></div><div><dt>interest a month, about</dt><dd>{formatMoney(interest)}</dd></div><div><dt>largest: {top[0].name}</dt><dd>{Math.round((top[0].balanceCents / total) * 100)}%</dd></div></dl></div><p className="small-label">Save a plan to track how much you’ve paid off.</p></section>;
}

export function WhatIf({ view, today, change }: { view: LabView; today: string; change: (s: Partial<Scenario>) => void }) {
  const { debts, scenario } = view, none = simulate(debts, { ...scenario, extraCents: 0 }, today);
  return <section className="muse-money-panel muse-debt-whatif"><MuseHeading icon="crystal" tone={4} title="What if…" description="More each month, same strategy" /><ul>{[5000, 10000, 25000, 50000].map((extra) => { const p = simulate(debts, { ...scenario, extraCents: extra }, today), ok = p.problem === "none", sooner = ok && none.problem === "none" ? none.months! - p.months! : null; return <li key={extra}><button type="button" aria-pressed={scenario.extraCents === extra} onClick={() => change({ extraCents: extra })}><strong>+{formatMoney(extra).replace(".00", "")}/mo</strong><small>Debt-free</small><b>{ok ? monthText(p.debtFreeMonth!) : "No date"}</b><small>{!ok ? "still not enough" : sooner === null ? `${formatMoney(p.interestCents)} interest` : `${monthsText(sooner)} sooner, ${formatMoney(none.interestCents - p.interestCents)} less`}</small></button></li>; })}</ul><p className="small-label">Compared with no extra. Choosing one is an experiment until you save it.</p></section>;
}

/** Each card's projected finish on one line to zero. A card the plan has already cleared keeps its place. */
export function RoadToZero({ view }: { view: LabView }) {
  const { state } = useMoney(), { projection: p, plan, debts } = view;
  const cleared = plan?.cards.filter((c) => c.balanceCents > 0 && (state.cards.find((x) => x.id === c.cardId)?.balanceCents ?? 1) <= 0) ?? [];
  const steps = [...cleared.map((c) => ({ id: c.cardId, name: c.name, when: "Paid off", note: `${formatMoney(c.balanceCents)} when the plan began`, done: true })), ...debts.map((d) => ({ id: d.id, name: d.name, months: p.cards[d.id]?.months ?? Infinity, when: p.cards[d.id]?.payoffMonth ? monthText(p.cards[d.id].payoffMonth!) : "No date yet", note: p.cards[d.id]?.payoffMonth ? `${formatMoney(p.cards[d.id].interestCents)} interest` : "at these payments", done: false })).sort((a, b) => a.months - b.months)], { shown, page, pages, go, from } = usePages(steps, 6), last = page === pages - 1;
  return <section className="muse-money-panel muse-debt-road" aria-label="Road to zero"><MuseHeading icon="milestone" tone={3} title="Road to zero" description={p.problem === "none" ? <>Estimated debt-free by <strong>{monthText(p.debtFreeMonth!, "long")}</strong></> : "No finish line at these payments yet"} aside={<Arrows page={page} pages={pages} go={go} label="milestones" />} />
    <ol style={{ "--stops": shown.length + (last && p.problem === "none" ? 1 : 0) } as React.CSSProperties}>{shown.map((s, i) => <li key={s.id} data-done={s.done || undefined} style={debtStyle(state, s.id)}><i aria-hidden="true">{s.done ? <MuseIcon name="check" size={13} /> : from + i + 1}</i><strong title={s.name}>{s.name}</strong><span>{s.when}</span><small>{s.note}</small></li>)}{last && p.problem === "none" && <li data-finish><i aria-hidden="true"><MuseGlyph name="trophy" size={17} /></i><strong>Debt-free</strong><span>{monthText(p.debtFreeMonth!)}</span><small>{formatMoney(p.interestCents)} interest in all</small></li>}</ol></section>;
}
